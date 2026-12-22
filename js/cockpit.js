(function () {
  'use strict';

  const VF6 = window.VF6;
  if (!VF6) return;

  // === Hằng số cấu hình & vật lý ===
  const SCREEN_INDEX = 1;
  const HUD_STORAGE_KEY = 'vf6_hud';
  const DEFAULT_SPEED_LIMIT = 60;

  // Vật lý ly nước (tỉ lệ chuẩn hóa theo chiều cao lòng ly = 1.0)
  const SPRING_K = 40;
  const SPRING_DAMP = 4;
  const TILT_GAIN = 1.55;         // rad mỗi 1G ngang
  const MAX_TARGET_ANGLE = 0.88;  // ~50 deg
  const MAX_ANGLE = 1.02;         // ~58 deg
  const INNER_BOT_HW = 0.261;     // nửa đáy trong / innerH
  const INNER_TOP_HW = 0.391;     // nửa miệng trong / innerH
  const TRAP_SLOPE = INNER_TOP_HW - INNER_BOT_HW;
  const MAX_FILL_H = 0.82;        // 100% nước = 82% chiều cao lòng ly
  const MAX_VOL_FRAC = (MAX_FILL_H * (2 * INNER_BOT_HW + TRAP_SLOPE * MAX_FILL_H)) / (INNER_BOT_HW + INNER_TOP_HW);
  const SPILL_DRAIN_RATE = 0.56;  // tỉ lệ giảm level/giây trên 1 đơn vị độ vượt
  const SPILL_EPS = 0.002;
  const MAX_DROPS = 40;
  const DROP_GRAVITY = 3.2;       // chiều cao lòng ly / s^2
  const POUR_DURATION = 1.0;      // animation rót 1 giây
  const LOW_WATER_RATIO = 0.30;
  const SMOOTH_XP_INTERVAL = 60;  // 60 giây chạy > 10 km/h không đổ giọt
  const SMOOTH_SPEED_MIN = 10;    // km/h
  const SMOOTH_XP_REWARD = 5;
  const SUB_DT = 0.01;            // bước tích phân con đảm bảo ổn định lò xo ở 10Hz

  // G-Ball
  const GBALL_MAX_G = 0.54;
  const GBALL_TRAIL_MAX = 20;

  // Tiện ích toán học
  function clamp(v, min, max) {
    return v < min ? min : (v > max ? max : v);
  }

  function isNum(v) {
    return typeof v === 'number' && Number.isFinite(v);
  }

  function num(v, fallback) {
    return isNum(v) ? v : fallback;
  }

  function perfNow() {
    return (window.performance && typeof window.performance.now === 'function')
      ? window.performance.now()
      : Date.now();
  }

  function levelToHeight(lvl) {
    const u = clamp(lvl, 0, 1) * MAX_VOL_FRAC;
    if (u <= 0) return 0;
    const sumR = INNER_BOT_HW + INNER_TOP_HW;
    const disc = INNER_BOT_HW * INNER_BOT_HW + TRAP_SLOPE * u * sumR;
    return clamp((-INNER_BOT_HW + Math.sqrt(Math.max(0, disc))) / TRAP_SLOPE, 0, 1);
  }

  function halfWidthAtH(h) {
    return INNER_BOT_HW + TRAP_SLOPE * clamp(h, 0, 1);
  }

  function formatTripTime(startTs) {
    if (!isNum(startTs) || startTs <= 0) return '--';
    const elapsedSec = Math.max(0, Math.floor((Date.now() - startTs) / 1000));
    const hours = Math.floor(elapsedSec / 3600);
    const mins = Math.floor((elapsedSec % 3600) / 60);
    return hours + ':' + (mins < 10 ? '0' + mins : String(mins));
  }

  // === Biến trạng thái module ===
  let initialized = false;
  let isScreenActive = false;
  let rafId = null;
  let bgTimerId = null;
  let hudTimerId = null;
  let resizeTimerId = null;
  let resizeObserver = null;

  let lastFrameTs = 0;
  let lastPhysicsTs = 0;

  // Tham chiếu DOM
  const dom = {
    scr: null,
    speed: null,
    unit: null,
    limit: null,
    gforce: null,
    smooth: null,
    xp: null,
    tripTime: null,
    waterCanvas: null,
    gballCanvas: null,
    btnHud: null,
    btnCupReset: null
  };

  // Cache text để hạn chế ghi DOM thừa trên Safari
  const domCache = {
    speed: '',
    warn: null,
    danger: null,
    limit: '',
    gforce: '',
    smooth: '',
    xp: '',
    tripTime: ''
  };

  // Ngữ cảnh canvas & kích thước logic (CSS px)
  const waterView = { ctx: null, w: 0, h: 0, dpr: 1 };
  const gballView = { ctx: null, w: 0, h: 0, dpr: 1 };

  // Dữ liệu cảm biến / GPS mới nhất
  let speedKmh = 0;
  let speedLimit = DEFAULT_SPEED_LIMIT;
  let motionGx = 0;
  let motionGy = 0;
  let motionGMag = 0;
  let hasPrevGy = false;
  let prevGy = 0;

  // HUD Mirror
  let hudMirrorOn = false;

  // G-Ball state
  let dispGx = 0;
  let dispGy = 0;
  const gTrail = [];
  const peakG = { gx: 0, gy: 0, mag: 0 };

  // Trạng thái ly nước & mini-game
  let simTime = 0;
  let waterLevel = 1.0;
  let angle = 0;
  let angleVel = 0;
  let surge = 0;
  let surgeVel = 0;
  let waveEnergy = 0;

  let pouring = false;
  let pourElapsed = 0;
  let pourStartLevel = 0;
  let pourDropAccum = 0;

  let lowWaterWarned = false;
  let smoothRunSec = 0;
  let cupSessionXP = 0;
  let xpFlashTimer = 0;
  let spillFlashL = 0;
  let spillFlashR = 0;
  let dropSpawnAccumL = 0;
  let dropSpawnAccumR = 0;

  // Hạt giọt nước bắn ra (tối đa 40)
  const droplets = [];

  // Bong bóng khí nhỏ bên trong nước
  const bubbles = [];
  function initBubbles() {
    bubbles.length = 0;
    for (let i = 0; i < 14; i++) {
      bubbles.push({
        u: (Math.random() - 0.5) * 1.7,      // tỉ lệ ngang tương đối trong lòng ly
        nh: Math.random() * 0.72,
        speed: 0.08 + Math.random() * 0.14,
        r: 0.008 + Math.random() * 0.013,
        wobblePhase: Math.random() * Math.PI * 2,
        wobbleSpeed: 2.0 + Math.random() * 2.5
      });
    }
  }

  // 2 viên đá lắc lư theo mặt nước
  const iceCubes = [
    { slot: -1, size: 0.148, xOff: 0, yOff: 0, ang: 0, angVel: 0, phase: 0.4 },
    { slot: 1, size: 0.136, xOff: 0, yOff: 0, ang: 0, angVel: 0, phase: 2.1 }
  ];

  // === Lưu/đọc HUD mirror ===
  function loadHudPreference() {
    try {
      const saved = window.localStorage.getItem(HUD_STORAGE_KEY);
      if (saved === '1' || saved === 'true') return true;
      if (saved === '0' || saved === 'false') return false;
    } catch (_e) {
      // Safari chế độ riêng tư có thể chặn localStorage
    }
    return dom.scr ? dom.scr.classList.contains('hud-mirror') : false;
  }

  function saveHudPreference(on) {
    try {
      window.localStorage.setItem(HUD_STORAGE_KEY, on ? '1' : '0');
    } catch (_e) {
      // Bỏ qua lỗi quota/private mode
    }
  }

  function applyHudMirror(on) {
    hudMirrorOn = Boolean(on);
    if (dom.scr) dom.scr.classList.toggle('hud-mirror', hudMirrorOn);
    if (dom.btnHud) {
      dom.btnHud.classList.toggle('on', hudMirrorOn);
      dom.btnHud.setAttribute('aria-pressed', hudMirrorOn ? 'true' : 'false');
    }
  }

  // === Gọi API an toàn ===
  function safeToast(msg) {
    if (typeof VF6.toast === 'function') VF6.toast(msg);
  }

  function safeSfx(name) {
    if (typeof VF6.sfx === 'function') VF6.sfx(name);
  }

  function safeSpeak(text, opts) {
    if (typeof VF6.speak === 'function') VF6.speak(text, opts);
  }

  function safeAddXP(n) {
    if (typeof VF6.addXP === 'function') VF6.addXP(n);
  }

  // === Cập nhật DOM HUD ===
  function readStateSpeed() {
    const st = VF6.state;
    if (st && isNum(st.speedKmh)) return Math.max(0, st.speedKmh);
    return Math.max(0, speedKmh);
  }

  function readStateLimit() {
    const st = VF6.state;
    if (st && isNum(st.speedLimit) && st.speedLimit > 0) return st.speedLimit;
    return speedLimit > 0 ? speedLimit : DEFAULT_SPEED_LIMIT;
  }

  function readStateGMag() {
    const st = VF6.state;
    if (st && isNum(st.gMag)) return Math.max(0, st.gMag);
    if (isNum(motionGMag)) return Math.max(0, motionGMag);
    return Math.hypot(motionGx, motionGy);
  }

  function updateSpeedDOM() {
    const curSpeed = readStateSpeed();
    const curLimit = readStateLimit();
    speedKmh = curSpeed;
    speedLimit = curLimit;

    const rounded = Math.round(curSpeed);
    const speedTxt = String(rounded);
    if (dom.speed) {
      if (domCache.speed !== speedTxt) {
        dom.speed.textContent = speedTxt;
        domCache.speed = speedTxt;
      }
      const isDanger = rounded > curLimit;
      const isWarn = !isDanger && rounded > (curLimit - 5);
      if (domCache.danger !== isDanger) {
        dom.speed.classList.toggle('danger', isDanger);
        domCache.danger = isDanger;
      }
      if (domCache.warn !== isWarn) {
        dom.speed.classList.toggle('warn', isWarn);
        domCache.warn = isWarn;
      }
    }

    if (dom.limit) {
      const limTxt = String(Math.round(curLimit));
      if (domCache.limit !== limTxt) {
        dom.limit.textContent = limTxt;
        domCache.limit = limTxt;
      }
    }
  }

  function updateHudText() {
    updateSpeedDOM();

    if (dom.gforce) {
      const gTxt = readStateGMag().toFixed(2) + ' G';
      if (domCache.gforce !== gTxt) {
        dom.gforce.textContent = gTxt;
        domCache.gforce = gTxt;
      }
    }

    if (dom.smooth) {
      const smTxt = Math.round(clamp(waterLevel, 0, 1) * 100) + '%';
      if (domCache.smooth !== smTxt) {
        dom.smooth.textContent = smTxt;
        domCache.smooth = smTxt;
      }
    }

    if (dom.xp) {
      const xpTxt = '+' + cupSessionXP + ' XP';
      if (domCache.xp !== xpTxt) {
        dom.xp.textContent = xpTxt;
        domCache.xp = xpTxt;
      }
    }

    if (dom.tripTime) {
      const ts = VF6.state ? VF6.state.driveStartTs : 0;
      const tripTxt = formatTripTime(ts);
      if (domCache.tripTime !== tripTxt) {
        dom.tripTime.textContent = tripTxt;
        domCache.tripTime = tripTxt;
      }
    }
  }

  // === Tính toán mặt nước & sóng ===
  function waveOffsetAt(nx, t) {
    const w1 = Math.sin(nx * 9.6 + t * 2.15);
    const w2 = Math.sin(nx * 16.2 - t * 3.45 + 1.1);
    const w3 = Math.sin(nx * 24.8 + t * 4.9 + 2.3);
    const amp = 0.011 + waveEnergy * 0.068 + (pouring ? 0.025 : 0);
    let y = amp * (0.55 * w1 + 0.30 * w2 + 0.15 * w3);

    if (pouring) {
      const absX = Math.abs(nx);
      y += -Math.exp(-nx * nx * 52) * 0.022
        + Math.sin(absX * 34 - t * 15) * Math.exp(-absX * 5.2) * 0.019;
    }
    return y;
  }

  function surfaceHeightAt(nx, baseH, tiltTan, t, surgeNow) {
    const surgeProfile = surgeNow * (0.72 + 0.28 * Math.cos(nx * 4.1));
    return baseH + (-nx) * tiltTan + surgeProfile + waveOffsetAt(nx, t);
  }

  function pushDroplet(drop) {
    if (droplets.length >= MAX_DROPS) {
      droplets.shift();
    }
    droplets.push(drop);
  }

  function spawnRimDrop(side, overflow) {
    // side: -1 (trái), +1 (phải)
    const intensity = clamp(overflow * 6.5, 0.2, 1.8);
    const dir = side;
    pushDroplet({
      nx: dir * (INNER_TOP_HW + 0.008),
      nh: 1.005 + Math.random() * 0.025,
      vx: dir * (0.28 + Math.random() * 0.36) * (0.7 + 0.5 * intensity) + angleVel * 0.06,
      vy: (0.42 + Math.random() * 0.45) * (0.65 + 0.55 * intensity),
      r: 0.016 + Math.random() * 0.018,
      life: 0,
      maxLife: 0.65 + Math.random() * 0.45,
      alpha: 0.92,
      pourSplash: false
    });
  }

  function spawnPourSplash(baseH) {
    const dir = Math.random() < 0.5 ? -1 : 1;
    pushDroplet({
      nx: dir * (0.01 + Math.random() * 0.03),
      nh: clamp(baseH + 0.02, 0.05, 0.98),
      vx: dir * (0.18 + Math.random() * 0.28),
      vy: 0.55 + Math.random() * 0.45,
      r: 0.012 + Math.random() * 0.012,
      life: 0,
      maxLife: 0.38 + Math.random() * 0.22,
      alpha: 0.85,
      pourSplash: true
    });
  }

  function checkLowWaterWarning() {
    if (!pouring && !lowWaterWarned && waterLevel < LOW_WATER_RATIO) {
      lowWaterWarned = true;
      safeSpeak('Ui đổ hết nước rồi bác tài ơi, chạy êm thôi nào!', {
        priority: 1,
        mood: 'sad'
      });
    }
  }

  function awardSmoothBonus() {
    cupSessionXP += SMOOTH_XP_REWARD;
    safeAddXP(SMOOTH_XP_REWARD);
    safeToast('Lái êm như ru! +' + SMOOTH_XP_REWARD + ' XP');
    safeSfx('chime');
    xpFlashTimer = 1.85;
    updateHudText();
  }

  // === Tích phân vật lý (chạy cả 60Hz khi xem và 10Hz khi ở màn khác) ===
  function stepPhysics(dt, renderVisuals) {
    dt = clamp(dt, 0.001, 0.25);

    const st = VF6.state;
    const gx = isNum(motionGx) ? motionGx : num(st && st.gx, 0);
    const gy = isNum(motionGy) ? motionGy : num(st && st.gy, 0);
    const curSpeed = readStateSpeed();

    // Đáp ứng đột biến tăng tốc/phanh (độc lập tần số khung hình)
    if (!hasPrevGy) {
      prevGy = gy;
      hasPrevGy = true;
    }
    const deltaGy = clamp(gy - prevGy, -0.8, 0.8);
    prevGy = gy;
    const absDeltaGy = Math.abs(deltaGy);
    if (absDeltaGy > 0.004) {
      waveEnergy = clamp(waveEnergy + absDeltaGy * 0.72, 0, 1);
      surgeVel = clamp(surgeVel + absDeltaGy * 1.35, -0.8, 1.0);
      angleVel = clamp(angleVel + deltaGy * 1.15, -6, 6);
    }

    // Xử lý animation rót nước 1 giây
    if (pouring) {
      pourElapsed += dt;
      const p = clamp(pourElapsed / POUR_DURATION, 0, 1);
      const fillP = clamp(p / 0.90, 0, 1);
      waterLevel = pourStartLevel + (1.0 - pourStartLevel) * fillP;
      waveEnergy = Math.max(waveEnergy, 0.28 * (1 - 0.5 * p));
      if (p >= 1) {
        pouring = false;
        waterLevel = 1.0;
        pourDropAccum = 0;
      }
    }

    // Tích phân lò xo tắt dần theo substep nhỏ để đảm bảo ổn định tuyệt đối ở 10Hz
    const steps = Math.max(1, Math.ceil(dt / SUB_DT));
    const h = dt / steps;
    let spilledThisTick = false;

    for (let s = 0; s < steps; s++) {
      simTime += h;

      // Nhịp dập dềnh nhẹ ngay cả khi xe đứng yên
      const idleTilt = 0.020 * Math.sin(simTime * 1.15) + 0.011 * Math.sin(simTime * 2.35 + 1.2);
      const rawTarget = (-gx * TILT_GAIN) + idleTilt;
      const targetAngle = pouring
        ? clamp(rawTarget * 0.28, -0.22, 0.22)
        : clamp(rawTarget, -MAX_TARGET_ANGLE, MAX_TARGET_ANGLE);

      // Lò xo góc mặt nước (k=40, damping=4), semi-implicit Euler
      const accel = SPRING_K * (targetAngle - angle) - SPRING_DAMP * angleVel;
      angleVel += accel * h;
      angle += angleVel * h;
      if (angle > MAX_ANGLE) {
        angle = MAX_ANGLE;
        if (angleVel > 0) angleVel = 0;
      } else if (angle < -MAX_ANGLE) {
        angle = -MAX_ANGLE;
        if (angleVel < 0) angleVel = 0;
      }

      // Nước dồn & sóng do phanh/tăng tốc (gy)
      const surgeTarget = pouring ? 0 : clamp(Math.abs(gy) * 0.24, 0, 0.28);
      const surgeAccel = 28 * (surgeTarget - surge) - 5.5 * surgeVel;
      surgeVel += surgeAccel * h;
      surge = clamp(surge + surgeVel * h, 0, 0.34);

      const sustainedExc = Math.max(0, Math.abs(gy) - 0.06) * 0.55;
      waveEnergy = clamp(waveEnergy + (sustainedExc + Math.abs(angleVel) * 0.08) * h, 0, 1);
      waveEnergy *= Math.exp(-h * 1.8);

      // Kiểm tra tràn miệng ly
      if (!pouring && waterLevel > 0) {
        const baseH = levelToHeight(waterLevel);
        const tiltTan = Math.tan(angle);
        const hLeft = surfaceHeightAt(-INNER_TOP_HW, baseH, tiltTan, simTime, surge);
        const hRight = surfaceHeightAt(INNER_TOP_HW, baseH, tiltTan, simTime, surge);
        const overL = hLeft > 1.0 + SPILL_EPS ? (hLeft - 1.0) : 0;
        const overR = hRight > 1.0 + SPILL_EPS ? (hRight - 1.0) : 0;
        const totalOver = overL + overR;

        if (totalOver > 0) {
          spilledThisTick = true;
          const drain = Math.min(waterLevel, totalOver * SPILL_DRAIN_RATE * h);
          waterLevel = Math.max(0, waterLevel - drain);
          smoothRunSec = 0;

          if (renderVisuals) {
            if (overL > 0) {
              spillFlashL = Math.min(1, spillFlashL + h * 7);
              dropSpawnAccumL += h * (10 + overL * 42);
              while (dropSpawnAccumL >= 1) {
                dropSpawnAccumL -= 1;
                spawnRimDrop(-1, overL);
              }
            }
            if (overR > 0) {
              spillFlashR = Math.min(1, spillFlashR + h * 7);
              dropSpawnAccumR += h * (10 + overR * 42);
              while (dropSpawnAccumR >= 1) {
                dropSpawnAccumR -= 1;
                spawnRimDrop(1, overR);
              }
            }
          }
        }
      }
    }

    // Kiểm tra cảnh báo mực nước < 30% (1 lần mỗi lần rót)
    checkLowWaterWarning();

    // Tích luỹ thưởng 60s chạy êm (> 10 km/h) không đổ giọt nào
    if (!pouring && !spilledThisTick && curSpeed > SMOOTH_SPEED_MIN && waterLevel > 0) {
      smoothRunSec += dt;
      if (smoothRunSec >= SMOOTH_XP_INTERVAL) {
        smoothRunSec -= SMOOTH_XP_INTERVAL;
        awardSmoothBonus();
      }
    }

    // Chỉ cập nhật hạt/đá/bóng khí khi đang mở màn cockpit
    if (!renderVisuals) return;

    if (xpFlashTimer > 0) xpFlashTimer = Math.max(0, xpFlashTimer - dt);
    if (spillFlashL > 0) spillFlashL = Math.max(0, spillFlashL - dt * 2.6);
    if (spillFlashR > 0) spillFlashR = Math.max(0, spillFlashR - dt * 2.6);

    const curBaseH = levelToHeight(waterLevel);
    const curTiltTan = Math.tan(angle);

    // Tia bắn khi đang rót nước
    if (pouring && pourElapsed < POUR_DURATION * 0.90) {
      pourDropAccum += dt * 16;
      while (pourDropAccum >= 1) {
        pourDropAccum -= 1;
        spawnPourSplash(curBaseH);
      }
    }

    // Cập nhật giọt nước bắn ra
    for (let i = droplets.length - 1; i >= 0; i--) {
      const p = droplets[i];
      p.life += dt;
      p.vy -= DROP_GRAVITY * dt;
      p.nx += p.vx * dt;
      p.nh += p.vy * dt;
      if (p.life >= p.maxLife || p.nh < -0.55) {
        droplets.splice(i, 1);
      }
    }

    // Cập nhật bong bóng khí bay lên
    for (let i = 0; i < bubbles.length; i++) {
      const b = bubbles[i];
      const boost = pouring ? 2.4 : (1 + waveEnergy * 1.4);
      b.nh += b.speed * boost * dt;
      b.wobblePhase += b.wobbleSpeed * dt;
      const bHalfW = halfWidthAtH(b.nh) * 0.86;
      const bNx = b.u * bHalfW;
      const topH = surfaceHeightAt(bNx, curBaseH, curTiltTan, simTime, surge);
      if (b.nh >= topH - 0.025 || waterLevel <= 0.02) {
        b.nh = 0.02 + Math.random() * 0.08;
        b.u = pouring ? (Math.random() - 0.5) * 0.9 : (Math.random() - 0.5) * 1.65;
        b.speed = 0.08 + Math.random() * 0.14;
      }
    }

    // Cập nhật 2 viên đá lắc lư theo mặt nước
    for (let i = 0; i < iceCubes.length; i++) {
      const c = iceCubes[i];
      const halfC = c.size * 0.5;
      const targetXOff = clamp(-Math.sin(angle) * 0.055 + Math.sin(simTime * 0.9 + c.phase) * 0.015, -0.07, 0.07);
      c.xOff += (targetXOff - c.xOff) * (1 - Math.exp(-dt * 3.5));

      const restHW = halfWidthAtH(Math.max(curBaseH, halfC + 0.03));
      const maxCenterX = Math.max(0.02, restHW - halfC * 1.25);
      let cxN = clamp(c.slot * Math.min(0.145, restHW * 0.46) + c.xOff, -maxCenterX, maxCenterX);

      // Chiều cao mặt nước tại vị trí viên đá & độ dốc cục bộ
      const hC = surfaceHeightAt(cxN, curBaseH, curTiltTan, simTime, surge);
      const hL = surfaceHeightAt(cxN - 0.04, curBaseH, curTiltTan, simTime, surge);
      const hR = surfaceHeightAt(cxN + 0.04, curBaseH, curTiltTan, simTime, surge);
      const localSlope = Math.atan2(-(hR - hL), 0.08);
      const bob = Math.sin(simTime * 2.7 + c.phase) * (0.008 + waveEnergy * 0.016);
      const targetAngle = clamp(localSlope + Math.sin(simTime * 1.9 + c.phase) * 0.08, -0.85, 0.85);

      const iceAccel = 26 * (targetAngle - c.ang) - 4.2 * c.angVel;
      c.angVel += iceAccel * dt;
      c.ang += c.angVel * dt;
      c.yOff = clamp(hC - c.size * 0.12 + bob, halfC * 1.05, 0.97 - halfC * 0.5);
      c.nx = cxN;
    }

    // Làm mượt vị trí chấm G-Ball & lưu vệt đuôi mờ
    const alpha = 1 - Math.exp(-dt * 18);
    dispGx += (gx - dispGx) * alpha;
    dispGy += (gy - dispGy) * alpha;

    const last = gTrail.length > 0 ? gTrail[gTrail.length - 1] : null;
    if (!last || Math.hypot(dispGx - last.gx, dispGy - last.gy) > 0.003 || Math.random() < 0.35) {
      gTrail.push({ gx: dispGx, gy: dispGy });
      if (gTrail.length > GBALL_TRAIL_MAX) gTrail.shift();
    }
  }

  // === Vẽ ly nước 'Initial D' trên #water-canvas ===
  function traceRoundedTrapezoid(ctx, cx, topY, botY, topHW, botHW, br) {
    const r = Math.min(br, botHW * 0.45, (botY - topY) * 0.25);
    ctx.beginPath();
    ctx.moveTo(cx - topHW, topY);
    ctx.lineTo(cx + topHW, topY);
    ctx.lineTo(cx + botHW, botY - r);
    ctx.arcTo(cx + botHW, botY, cx + botHW - r, botY, r);
    ctx.lineTo(cx - botHW + r, botY);
    ctx.arcTo(cx - botHW, botY, cx - botHW, botY - r, r);
    ctx.closePath();
  }

  function renderWater() {
    const ctx = waterView.ctx;
    const w = waterView.w;
    const h = waterView.h;
    if (!ctx || w < 4 || h < 4) return;

    ctx.setTransform(waterView.dpr, 0, 0, waterView.dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Tính khung ly thủy tinh co giãn đẹp cả ngang lẫn dọc
    const glassH = Math.max(44, Math.min(h * 0.62, w * 0.76));
    const cx = w * 0.5;
    const rimY = (h - glassH) * 0.58;
    const botY = rimY + glassH;
    const wall = Math.max(2, glassH * 0.028);
    const baseH = Math.max(4, glassH * 0.056);
    const innerTopY = rimY + wall * 0.45;
    const innerBotY = botY - baseH;
    const innerH = Math.max(12, innerBotY - innerTopY);
    const innerTopHW = INNER_TOP_HW * innerH;
    const innerBotHW = INNER_BOT_HW * innerH;
    const outerTopHW = innerTopHW + wall;
    const outerBotHW = innerBotHW + wall;
    const cornerR = Math.max(3, glassH * 0.045);

    const nxToX = function (nx) { return cx + nx * innerH; };
    const nhToY = function (nh) { return innerBotY - nh * innerH; };

    const curBaseH = levelToHeight(waterLevel);
    const tiltTan = Math.tan(angle);

    // 1) Ánh phản quang nhẹ dưới đáy ly (đẹp trên OLED #000)
    const auraBoost = xpFlashTimer > 0 ? Math.sin((xpFlashTimer / 1.85) * Math.PI) * 0.25 : 0;
    const glowGrad = ctx.createRadialGradient(
      cx, botY + 2, 2,
      cx, botY + 2, outerTopHW * 1.45
    );
    glowGrad.addColorStop(0, 'rgba(14, 165, 233, ' + (0.24 + auraBoost).toFixed(3) + ')');
    glowGrad.addColorStop(0.55, 'rgba(94, 234, 212, ' + (0.09 + auraBoost * 0.5).toFixed(3) + ')');
    glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.ellipse(cx, botY + 4, outerTopHW * 1.35, Math.max(8, glassH * 0.11), 0, 0, Math.PI * 2);
    ctx.fill();

    // Hào quang thưởng +5 XP
    if (xpFlashTimer > 0) {
      const p = xpFlashTimer / 1.85;
      const halo = ctx.createRadialGradient(cx, (rimY + botY) * 0.5, innerBotHW * 0.5, cx, (rimY + botY) * 0.5, glassH * 0.85);
      halo.addColorStop(0, 'rgba(94, 234, 212, ' + (0.22 * p).toFixed(3) + ')');
      halo.addColorStop(1, 'rgba(94, 234, 212, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, h);
    }

    // 2) Nền lòng ly thủy tinh mờ
    traceRoundedTrapezoid(ctx, cx, innerTopY, innerBotY, innerTopHW, innerBotHW, cornerR * 0.72);
    ctx.fillStyle = 'rgba(226, 232, 240, 0.035)';
    ctx.fill();

    // 3) Lớp nước, bóng khí & 2 viên đá cắt gọn trong lòng ly
    ctx.save();
    traceRoundedTrapezoid(ctx, cx, innerTopY, innerBotY, innerTopHW, innerBotHW, cornerR * 0.72);
    ctx.clip();

    if (waterLevel > 0.005) {
      const sampleCount = 26;
      const xStart = -INNER_TOP_HW * 1.18;
      const xEnd = INNER_TOP_HW * 1.18;

      // Lớp sóng sau mờ tạo chiều sâu 3D
      ctx.beginPath();
      for (let i = 0; i <= sampleCount; i++) {
        const nx = xStart + (xEnd - xStart) * (i / sampleCount);
        const nh = surfaceHeightAt(nx, curBaseH + 0.015, tiltTan * 0.82, simTime - 0.55, surge * 0.85);
        const px = nxToX(nx);
        const py = nhToY(nh);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.lineTo(nxToX(xEnd), innerBotY + 4);
      ctx.lineTo(nxToX(xStart), innerBotY + 4);
      ctx.closePath();
      ctx.fillStyle = 'rgba(14, 165, 233, 0.34)';
      ctx.fill();

      // Vẽ 2 viên đá nằm nửa nổi nửa chìm trước khi phủ vệt sáng mặt trước
      for (let i = 0; i < iceCubes.length; i++) {
        const c = iceCubes[i];
        const sz = c.size * innerH;
        const x = nxToX(c.nx);
        const y = nhToY(c.yOff);
        const hs = sz * 0.5;
        const cr = Math.max(2, sz * 0.22);

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(c.ang);
        ctx.beginPath();
        ctx.moveTo(-hs + cr, -hs);
        ctx.lineTo(hs - cr, -hs);
        ctx.arcTo(hs, -hs, hs, -hs + cr, cr);
        ctx.lineTo(hs, hs - cr);
        ctx.arcTo(hs, hs, hs - cr, hs, cr);
        ctx.lineTo(-hs + cr, hs);
        ctx.arcTo(-hs, hs, -hs, hs - cr, cr);
        ctx.lineTo(-hs, -hs + cr);
        ctx.arcTo(-hs, -hs, -hs + cr, -hs, cr);
        ctx.closePath();

        const iceGrad = ctx.createLinearGradient(-hs, -hs, hs, hs);
        iceGrad.addColorStop(0, 'rgba(240, 253, 255, 0.56)');
        iceGrad.addColorStop(0.55, 'rgba(186, 230, 253, 0.26)');
        iceGrad.addColorStop(1, 'rgba(125, 211, 252, 0.16)');
        ctx.fillStyle = iceGrad;
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.50)';
        ctx.stroke();

        // Điểm bóng cạnh trên viên đá
        ctx.beginPath();
        ctx.moveTo(-hs + cr, -hs + 1.8);
        ctx.lineTo(hs - cr - 1, -hs + 1.8);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();
      }

      // Lớp nước chính gradient xanh ngọc (#5EEAD4 -> #0EA5E9)
      const topSurfaceY = nhToY(curBaseH + 0.06);
      const waterGrad = ctx.createLinearGradient(cx, topSurfaceY, cx, innerBotY);
      waterGrad.addColorStop(0, 'rgba(94, 234, 212, 0.88)');
      waterGrad.addColorStop(0.45, 'rgba(45, 212, 191, 0.78)');
      waterGrad.addColorStop(1, 'rgba(14, 165, 233, 0.90)');

      ctx.beginPath();
      for (let i = 0; i <= sampleCount; i++) {
        const nx = xStart + (xEnd - xStart) * (i / sampleCount);
        const nh = surfaceHeightAt(nx, curBaseH, tiltTan, simTime, surge);
        const px = nxToX(nx);
        const py = nhToY(nh);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.lineTo(nxToX(xEnd), innerBotY + 4);
      ctx.lineTo(nxToX(xStart), innerBotY + 4);
      ctx.closePath();
      ctx.fillStyle = waterGrad;
      ctx.fill();

      // Đường sáng mặt thoáng (meniscus)
      ctx.beginPath();
      for (let i = 0; i <= sampleCount; i++) {
        const nx = xStart + (xEnd - xStart) * (i / sampleCount);
        const nh = surfaceHeightAt(nx, curBaseH, tiltTan, simTime, surge);
        const px = nxToX(nx);
        const py = nhToY(nh);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = 'rgba(204, 251, 241, 0.92)';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Bong bóng khí nhỏ bay lên
      ctx.lineWidth = 0.85;
      for (let i = 0; i < bubbles.length; i++) {
        const b = bubbles[i];
        const bHalfW = halfWidthAtH(b.nh) * 0.86;
        const bNx = b.u * bHalfW + Math.sin(b.wobblePhase) * 0.014;
        const surfHere = surfaceHeightAt(bNx, curBaseH, tiltTan, simTime, surge);
        if (b.nh > surfHere - 0.015) continue;
        const bx = nxToX(bNx);
        const by = nhToY(b.nh);
        const br = Math.max(1.1, b.r * innerH);
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(240, 253, 255, 0.24)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(204, 251, 241, 0.55)';
        ctx.stroke();
      }
    }

    // Vạch cảnh báo mờ 30% trên thành trong
    const warnY = nhToY(levelToHeight(LOW_WATER_RATIO));
    const warnHW = halfWidthAtH(levelToHeight(LOW_WATER_RATIO)) * innerH;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(cx - warnHW + 2, warnY);
    ctx.lineTo(cx + warnHW - 2, warnY);
    ctx.strokeStyle = waterLevel < LOW_WATER_RATIO
      ? 'rgba(251, 146, 60, 0.55)'
      : 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.restore();

    // 4) Đế thủy tinh dày & vệt khúc xạ cyan
    ctx.beginPath();
    ctx.moveTo(cx - innerBotHW, innerBotY);
    ctx.lineTo(cx + innerBotHW, innerBotY);
    ctx.lineTo(cx + outerBotHW - cornerR * 0.5, botY);
    ctx.lineTo(cx - outerBotHW + cornerR * 0.5, botY);
    ctx.closePath();
    const baseGrad = ctx.createLinearGradient(cx, innerBotY, cx, botY);
    baseGrad.addColorStop(0, waterLevel > 0.01 ? 'rgba(94, 234, 212, 0.34)' : 'rgba(255, 255, 255, 0.10)');
    baseGrad.addColorStop(1, 'rgba(255, 255, 255, 0.14)');
    ctx.fillStyle = baseGrad;
    ctx.fill();

    // 5) Dòng nước rót từ trên xuống (1 giây khi bấm #btn-cup-reset)
    if (pouring) {
      const p = clamp(pourElapsed / POUR_DURATION, 0, 1);
      const impactNH = surfaceHeightAt(0, curBaseH, tiltTan, simTime, surge);
      const impactY = nhToY(impactNH);
      const streamTopY = p < 0.86 ? 0 : (impactY * ((p - 0.86) / 0.14));
      const streamW = Math.max(4, innerTopHW * 0.22 * (1 - 0.35 * Math.max(0, (p - 0.75) / 0.25)));

      const sGrad = ctx.createLinearGradient(cx - streamW, 0, cx + streamW, 0);
      sGrad.addColorStop(0, 'rgba(14, 165, 233, 0.35)');
      sGrad.addColorStop(0.5, 'rgba(204, 251, 241, 0.92)');
      sGrad.addColorStop(1, 'rgba(14, 165, 233, 0.35)');

      ctx.beginPath();
      const wobbleTop = Math.sin(simTime * 18) * 1.4;
      const wobbleBot = Math.sin(simTime * 22 + 1.2) * 1.8;
      ctx.moveTo(cx - streamW * 0.65 + wobbleTop, streamTopY);
      ctx.lineTo(cx + streamW * 0.65 + wobbleTop, streamTopY);
      ctx.lineTo(cx + streamW * 0.48 + wobbleBot, impactY + 2);
      ctx.lineTo(cx - streamW * 0.48 + wobbleBot, impactY + 2);
      ctx.closePath();
      ctx.fillStyle = sGrad;
      ctx.fill();

      // Vòng bọt nơi dòng nước chạm mặt
      const ripR = streamW * (1.2 + (simTime * 5 % 1) * 1.4);
      ctx.beginPath();
      ctx.ellipse(cx, impactY, ripR, Math.max(2, ripR * 0.28), 0, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(240, 253, 255, 0.75)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    // 6) Thành ngoài ly thủy tinh, viền sáng & vệt phản chiếu
    traceRoundedTrapezoid(ctx, cx, rimY, botY, outerTopHW, outerBotHW, cornerR);
    const rimGrad = ctx.createLinearGradient(cx - outerTopHW, rimY, cx + outerTopHW, botY);
    rimGrad.addColorStop(0, 'rgba(255, 255, 255, 0.78)');
    rimGrad.addColorStop(0.42, 'rgba(186, 230, 253, 0.28)');
    rimGrad.addColorStop(0.75, 'rgba(94, 234, 212, 0.36)');
    rimGrad.addColorStop(1, 'rgba(255, 255, 255, 0.56)');
    ctx.strokeStyle = rimGrad;
    ctx.lineWidth = 1.9;
    ctx.stroke();

    // Vệt phản chiếu chéo trên mặt kính trái
    ctx.beginPath();
    ctx.moveTo(cx - outerTopHW + wall * 2.2, rimY + glassH * 0.08);
    ctx.lineTo(cx - outerTopHW + wall * 4.5, rimY + glassH * 0.08);
    ctx.lineTo(cx - outerBotHW + wall * 3.1, botY - glassH * 0.14);
    ctx.lineTo(cx - outerBotHW + wall * 1.5, botY - glassH * 0.14);
    ctx.closePath();
    const specGrad = ctx.createLinearGradient(cx - outerTopHW, rimY, cx - outerBotHW, botY);
    specGrad.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
    specGrad.addColorStop(0.6, 'rgba(255, 255, 255, 0.08)');
    specGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = specGrad;
    ctx.fill();

    // Vệt bóng mảnh cạnh phải
    ctx.beginPath();
    ctx.moveTo(cx + outerTopHW - wall * 1.6, rimY + glassH * 0.10);
    ctx.lineTo(cx + outerBotHW - wall * 1.4, botY - glassH * 0.18);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Miệng ly ellipse 3D sáng
    ctx.beginPath();
    ctx.ellipse(cx, rimY, outerTopHW, Math.max(3.5, glassH * 0.042), 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(240, 253, 255, 0.62)';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Điểm sáng viền miệng khi tràn nước
    if (spillFlashL > 0.01) {
      ctx.beginPath();
      ctx.arc(cx - outerTopHW, rimY, 5 + spillFlashL * 6, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(94, 234, 212, ' + (0.45 * spillFlashL).toFixed(3) + ')';
      ctx.fill();
    }
    if (spillFlashR > 0.01) {
      ctx.beginPath();
      ctx.arc(cx + outerTopHW, rimY, 5 + spillFlashR * 6, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(94, 234, 212, ' + (0.45 * spillFlashR).toFixed(3) + ')';
      ctx.fill();
    }

    // 7) Giọt nước bắn ra ngoài ly
    for (let i = 0; i < droplets.length; i++) {
      const p = droplets[i];
      const fade = 1 - p.life / p.maxLife;
      const px = nxToX(p.nx);
      const py = nhToY(p.nh);
      const pr = Math.max(1.6, p.r * innerH);
      const speedAng = Math.atan2(-p.vy, p.vx);

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(speedAng);
      ctx.beginPath();
      ctx.ellipse(0, 0, pr * 1.25, pr * 0.85, 0, 0, Math.PI * 2);
      ctx.fillStyle = p.pourSplash
        ? 'rgba(204, 251, 241, ' + (p.alpha * fade).toFixed(3) + ')'
        : 'rgba(56, 189, 248, ' + (p.alpha * fade).toFixed(3) + ')';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(pr * 0.25, -pr * 0.18, pr * 0.35, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, ' + (0.8 * fade).toFixed(3) + ')';
      ctx.fill();
      ctx.restore();
    }

    // 8) Nhãn '+5 XP' nổi lên khi thưởng lái êm
    if (xpFlashTimer > 0) {
      const progress = 1 - xpFlashTimer / 1.85;
      const alpha = progress < 0.2 ? (progress / 0.2) : (1 - (progress - 0.2) / 0.8);
      ctx.save();
      ctx.font = '700 ' + Math.max(12, Math.round(glassH * 0.115)) + 'px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(94, 234, 212, ' + clamp(alpha, 0, 1).toFixed(3) + ')';
      ctx.fillText('+' + SMOOTH_XP_REWARD + ' XP', cx, Math.max(12, rimY - 10 - progress * 22));
      ctx.restore();
    }
  }

  // === Vẽ G-Ball trên #ck-gball ===
  function renderGBall() {
    const ctx = gballView.ctx;
    const w = gballView.w;
    const h = gballView.h;
    if (!ctx || w < 4 || h < 4) return;

    ctx.setTransform(gballView.dpr, 0, 0, gballView.dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.5;
    const pad = Math.max(8, Math.min(w, h) * 0.08);
    const maxR = Math.max(16, Math.min(w, h) * 0.5 - pad);
    const pxPerG = maxR / GBALL_MAX_G;
    const r025 = 0.25 * pxPerG;
    const r050 = 0.50 * pxPerG;

    // Nền tròn OLED dịu
    const bgGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxR);
    bgGrad.addColorStop(0, 'rgba(94, 234, 212, 0.05)');
    bgGrad.addColorStop(0.75, 'rgba(15, 23, 42, 0.18)');
    bgGrad.addColorStop(1, 'rgba(255, 255, 255, 0.02)');
    ctx.beginPath();
    ctx.arc(cx, cy, maxR, 0, Math.PI * 2);
    ctx.fillStyle = bgGrad;
    ctx.fill();

    // Vòng đồng tâm 0.25G và 0.5G
    ctx.beginPath();
    ctx.arc(cx, cy, r025, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, r050, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.30)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Viền ngoài mờ
    ctx.beginPath();
    ctx.arc(cx, cy, maxR, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.16)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Chữ thập mờ
    ctx.beginPath();
    ctx.moveTo(cx - maxR, cy);
    ctx.lineTo(cx + maxR, cy);
    ctx.moveTo(cx, cy - maxR);
    ctx.lineTo(cx, cy + maxR);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Nhãn nhỏ 0.25 / 0.5G
    ctx.font = '600 ' + Math.max(8, Math.round(maxR * 0.145)) + 'px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.30)';
    ctx.fillText('0.25', cx, cy + r025 - 2);
    ctx.fillText('0.5G', cx, cy + r050 - 2);

    // Chuyển đổi vector G sang toạ độ canvas:
    // gx > 0 -> sang phải; phanh (gy < 0) -> chấm đi LÊN TRÊN (về trước, cy + gy * pxPerG < cy)
    function gToXY(gxVal, gyVal) {
      let rx = gxVal;
      let ry = gyVal;
      const mag = Math.hypot(rx, ry);
      if (mag > GBALL_MAX_G) {
        const s = GBALL_MAX_G / mag;
        rx *= s;
        ry *= s;
      }
      return {
        x: cx + rx * pxPerG,
        y: cy + ry * pxPerG
      };
    }

    // Chấm peach mờ đánh dấu G lớn nhất phiên
    if (peakG.mag > 0.02) {
      const pp = gToXY(peakG.gx, peakG.gy);
      const peakR = Math.max(4, maxR * 0.082);
      const peakGlow = ctx.createRadialGradient(pp.x, pp.y, 0, pp.x, pp.y, peakR * 2.1);
      peakGlow.addColorStop(0, 'rgba(253, 186, 116, 0.55)');
      peakGlow.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.beginPath();
      ctx.arc(pp.x, pp.y, peakR * 2.1, 0, Math.PI * 2);
      ctx.fillStyle = peakGlow;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(pp.x, pp.y, peakR * 0.72, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(253, 186, 116, 0.58)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 237, 213, 0.55)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Vệt đuôi mờ
    const trailLen = gTrail.length;
    if (trailLen > 1) {
      for (let i = 0; i < trailLen - 1; i++) {
        const frac = (i + 1) / trailLen;
        const pt = gToXY(gTrail[i].gx, gTrail[i].gy);
        const tr = Math.max(1.5, maxR * 0.085 * frac);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, tr, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(94, 234, 212, ' + (frac * 0.30).toFixed(3) + ')';
        ctx.fill();
      }
    }

    // Đường nối mờ từ tâm tới chấm hiện tại
    const cur = gToXY(dispGx, dispGy);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cur.x, cur.y);
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.32)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Chấm tròn mint chính
    const dotR = Math.max(5.5, maxR * 0.115);
    const dotGlow = ctx.createRadialGradient(cur.x, cur.y, 0, cur.x, cur.y, dotR * 2.4);
    dotGlow.addColorStop(0, 'rgba(94, 234, 212, 0.55)');
    dotGlow.addColorStop(0.5, 'rgba(94, 234, 212, 0.16)');
    dotGlow.addColorStop(1, 'rgba(94, 234, 212, 0)');
    ctx.beginPath();
    ctx.arc(cur.x, cur.y, dotR * 2.4, 0, Math.PI * 2);
    ctx.fillStyle = dotGlow;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cur.x, cur.y, dotR, 0, Math.PI * 2);
    ctx.fillStyle = '#5EEAD4';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cur.x - dotR * 0.25, cur.y - dotR * 0.25, dotR * 0.32, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fill();
  }

  // === Quản lý kích thước Canvas & DPI (tối đa 2) ===
  function resizeOneCanvas(canvas, view) {
    if (!canvas) return false;
    const rect = canvas.getBoundingClientRect();
    const w = Math.floor(rect.width);
    const h = Math.floor(rect.height);
    if (w < 2 || h < 2) return false;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(w * dpr);
    const targetH = Math.round(h * dpr);

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    if (!view.ctx) {
      view.ctx = canvas.getContext('2d');
    }
    view.w = w;
    view.h = h;
    view.dpr = dpr;
    return Boolean(view.ctx);
  }

  function resizeAllCanvases() {
    resizeOneCanvas(dom.waterCanvas, waterView);
    resizeOneCanvas(dom.gballCanvas, gballView);
  }

  function scheduleResize() {
    resizeAllCanvases();
    if (resizeTimerId !== null) clearTimeout(resizeTimerId);
    // Đợi Safari iOS hoàn tất xoay ngang/dọc
    resizeTimerId = setTimeout(function () {
      resizeTimerId = null;
      resizeAllCanvases();
      if (isScreenActive) {
        renderWater();
        renderGBall();
      }
    }, 150);
  }

  // === Vòng lặp render rAF duy nhất & tích phân nền 10Hz ===
  function renderFrame(now) {
    rafId = null;
    if (!isScreenActive) return;

    const ts = isNum(now) ? now : perfNow();
    const dt = lastFrameTs > 0 ? clamp((ts - lastFrameTs) / 1000, 0.001, 0.05) : 0.016;
    lastFrameTs = ts;
    lastPhysicsTs = ts;

    if (waterView.w < 2 || gballView.w < 2) {
      resizeAllCanvases();
    }

    stepPhysics(dt, true);
    renderWater();
    renderGBall();

    if (dom.smooth) {
      const smTxt = Math.round(clamp(waterLevel, 0, 1) * 100) + '%';
      if (domCache.smooth !== smTxt) {
        dom.smooth.textContent = smTxt;
        domCache.smooth = smTxt;
      }
    }
    if (dom.gforce) {
      const gTxt = readStateGMag().toFixed(2) + ' G';
      if (domCache.gforce !== gTxt) {
        dom.gforce.textContent = gTxt;
        domCache.gforce = gTxt;
      }
    }

    rafId = window.requestAnimationFrame(renderFrame);
  }

  function startRenderLoop() {
    if (rafId !== null) return;
    resizeAllCanvases();
    lastFrameTs = perfNow();
    lastPhysicsTs = lastFrameTs;
    rafId = window.requestAnimationFrame(renderFrame);
  }

  function stopRenderLoop() {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function onBgPhysicsTick() {
    const now = perfNow();
    const elapsed = (now - lastPhysicsTs) / 1000;
    // Nếu rAF vừa chạy trong vòng 80ms qua thì không tích phân kép
    if (isScreenActive && elapsed < 0.08) return;
    lastPhysicsTs = now;
    const dt = clamp(elapsed > 0 ? elapsed : 0.1, 0.02, 0.25);
    stepPhysics(dt, false);
  }

  // === Bộ xử lý sự kiện từ VF6.bus ===
  function onEngineStart() {
    peakG.gx = 0;
    peakG.gy = 0;
    peakG.mag = 0;
    gTrail.length = 0;
    smoothRunSec = 0;
    updateHudText();
    if (isScreenActive && rafId === null) startRenderLoop();
  }

  function onGps(data) {
    if (data && isNum(data.speedKmh)) {
      speedKmh = Math.max(0, data.speedKmh);
    } else if (VF6.state && isNum(VF6.state.speedKmh)) {
      speedKmh = Math.max(0, VF6.state.speedKmh);
    }
    updateSpeedDOM();
  }

  function onMotion(data) {
    const st = VF6.state;
    motionGx = (data && isNum(data.gx)) ? data.gx : num(st && st.gx, 0);
    motionGy = (data && isNum(data.gy)) ? data.gy : num(st && st.gy, 0);
    motionGMag = (data && isNum(data.gMag))
      ? Math.max(0, data.gMag)
      : (st && isNum(st.gMag) ? Math.max(0, st.gMag) : Math.hypot(motionGx, motionGy));

    const planarMag = Math.hypot(motionGx, motionGy);
    if (planarMag > peakG.mag) {
      peakG.gx = motionGx;
      peakG.gy = motionGy;
      peakG.mag = planarMag;
    }

    if (dom.gforce && isScreenActive) {
      const gTxt = motionGMag.toFixed(2) + ' G';
      if (domCache.gforce !== gTxt) {
        dom.gforce.textContent = gTxt;
        domCache.gforce = gTxt;
      }
    }
  }

  function onScreen(data) {
    const idx = (data && isNum(data.index))
      ? data.index
      : (VF6.state && isNum(VF6.state.activeScreen) ? VF6.state.activeScreen : 0);
    const activeId = (data && data.id) || (VF6.state && VF6.state.activeScreenId) || '';
    const active = activeId ? activeId === 'cockpit' : idx === SCREEN_INDEX;
    isScreenActive = active;

    if (active) {
      updateHudText();
      resizeAllCanvases();
      startRenderLoop();
    } else {
      stopRenderLoop();
    }
  }

  function onSettings(data) {
    const s = (data && data.state) ? data.state : VF6.state;
    if (s && isNum(s.speedLimit) && s.speedLimit > 0) {
      speedLimit = s.speedLimit;
    }
    updateHudText();
  }

  // === Nút điều khiển ===
  function onHudToggle() {
    applyHudMirror(!hudMirrorOn);
    saveHudPreference(hudMirrorOn);
    safeSfx('pop');
    scheduleResize();
  }

  function onCupReset() {
    pourStartLevel = waterLevel;
    pouring = true;
    pourElapsed = 0;
    pourDropAccum = 0;
    dropSpawnAccumL = 0;
    dropSpawnAccumR = 0;
    droplets.length = 0;
    lowWaterWarned = false;
    smoothRunSec = 0;
    cupSessionXP = 0;
    xpFlashTimer = 0;
    waveEnergy = Math.max(waveEnergy, 0.3);
    safeSfx('pop');
    updateHudText();
  }

  // === Khởi tạo ===
  function cacheDom() {
    dom.scr = document.getElementById('scr-1');
    dom.speed = document.getElementById('ck-speed');
    dom.unit = document.getElementById('ck-unit');
    dom.limit = document.getElementById('ck-limit');
    dom.gforce = document.getElementById('ck-gforce');
    dom.smooth = document.getElementById('ck-smooth');
    dom.xp = document.getElementById('ck-xp');
    dom.tripTime = document.getElementById('ck-trip-time');
    dom.waterCanvas = document.getElementById('water-canvas');
    dom.gballCanvas = document.getElementById('ck-gball');
    dom.btnHud = document.getElementById('btn-hud');
    dom.btnCupReset = document.getElementById('btn-cup-reset');
  }

  function initObservers() {
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(function () {
        resizeAllCanvases();
      });
      if (dom.waterCanvas) resizeObserver.observe(dom.waterCanvas);
      if (dom.gballCanvas) resizeObserver.observe(dom.gballCanvas);
      if (dom.scr) resizeObserver.observe(dom.scr);
    }
    window.addEventListener('resize', scheduleResize, { passive: true });
    window.addEventListener('orientationchange', scheduleResize, { passive: true });
  }

  function init() {
    if (initialized) return;
    if (!VF6.state || !VF6.bus || typeof VF6.bus.on !== 'function') return;
    initialized = true;

    cacheDom();
    initBubbles();

    // Đồng bộ trạng thái ban đầu từ VF6.state
    speedKmh = num(VF6.state.speedKmh, 0);
    speedLimit = (isNum(VF6.state.speedLimit) && VF6.state.speedLimit > 0)
      ? VF6.state.speedLimit
      : DEFAULT_SPEED_LIMIT;
    motionGx = num(VF6.state.gx, 0);
    motionGy = num(VF6.state.gy, 0);
    motionGMag = isNum(VF6.state.gMag) ? Math.max(0, VF6.state.gMag) : Math.hypot(motionGx, motionGy);
    dispGx = motionGx;
    dispGy = motionGy;
    prevGy = motionGy;
    hasPrevGy = true;

    applyHudMirror(loadHudPreference());

    if (dom.btnHud) dom.btnHud.addEventListener('click', onHudToggle);
    if (dom.btnCupReset) dom.btnCupReset.addEventListener('click', onCupReset);

    // Lắng nghe đúng hợp đồng sự kiện VF6 v2
    VF6.bus.on('engine:start', onEngineStart);
    VF6.bus.on('gps', onGps);
    VF6.bus.on('motion', onMotion);
    VF6.bus.on('screen', onScreen);
    VF6.bus.on('settings', onSettings);

    initObservers();
    updateHudText();

    // Vật lý nền 10Hz + cập nhật HUD định kỳ 500ms
    lastPhysicsTs = perfNow();
    bgTimerId = window.setInterval(onBgPhysicsTick, 100);
    hudTimerId = window.setInterval(updateHudText, 500);

    // Khởi động ngay nếu màn hình hiện tại là index 1
    isScreenActive = VF6.state.activeScreenId ? VF6.state.activeScreenId === 'cockpit' : VF6.state.activeScreen === SCREEN_INDEX;
    if (isScreenActive) {
      resizeAllCanvases();
      startRenderLoop();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
