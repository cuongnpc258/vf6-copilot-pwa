/**
 * js/cockpit.js
 * Màn 2: Cockpit HUD & Mini-game Vật lý Ly nước không đổ (Initial D Tofu Cup)
 * Tối ưu cho Safari iOS (iPhone 12 Pro - Retina 3x, tiết kiệm pin theo activeScreen)
 */
(function () {
  'use strict';

  const VF6 = (window.VF6 = window.VF6 || {});

  // Tham chiếu DOM
  let screenEl, speedEl, gforceEl, smoothScoreEl, xpGainEl;
  let btnHudMirror, btnResetCup, canvas, ctx;

  // Trạng thái vòng lặp & kích thước Retina
  let rafId = null;
  let lastTime = 0;
  let cssWidth = 0;
  let cssHeight = 0;
  let dpr = 1;

  // Biến tích lũy XP khi lái êm
  let smoothDriveTimer = 0;
  let sessionXpGained = 0;
  let lastSpillToastTime = 0;

  // Hệ thống vật lý chất lỏng (1D Spring-Wave Surface + G-force tilt)
  const NUM_NODES = 24;
  const cup = {
    waterLevel: 0.78,       // Tỷ lệ đầy ban đầu (78% chiều cao ly)
    minLevel: 0.05,         // Cạn đáy
    smoothScore: 100,       // Điểm êm ái (%)
    isEmptyNotified: false,

    // Góc nghiêng mặt nước (rad) & vận tốc góc (lò xo tắt dần)
    tiltAngle: 0,
    tiltVel: 0,

    // Mảng sóng bề mặt (nhiễu động cục bộ trên mặt nước)
    heights: new Float32Array(NUM_NODES),
    velocities: new Float32Array(NUM_NODES),

    // Hệ thống hạt giọt nước bắn ra ngoài
    droplets: [],
  };

  // Tham số vật lý tinh chỉnh cho cảm giác chất lỏng thật
  const PHYS = {
    stiffness: 28.0,        // Độ cứng lò xo hồi về cân bằng
    damping: 3.4,           // Độ tắt dần dao động nước
    gxSensitivity: 0.88,    // Độ nhạy ôm cua ngang (gx)
    gySensitivity: 0.42,    // Độ nhạy phanh/ga dọc (gy)
    waveSpread: 0.22,       // Độ lan truyền sóng giữa các điểm mặt nước
    maxDroplets: 65,        // Giới hạn hạt để giữ 60fps ổn định
    spillThresholdRatio: 0.94, // Ngưỡng chạm miệng ly bắt đầu tràn
  };

  function init() {
    screenEl = document.getElementById('screen-2');
    speedEl = document.getElementById('cockpit-speed');
    gforceEl = document.getElementById('cockpit-gforce');
    smoothScoreEl = document.getElementById('cockpit-smooth-score');
    xpGainEl = document.getElementById('cockpit-xp-gain');
    btnHudMirror = document.getElementById('btn-hud-mirror');
    btnResetCup = document.getElementById('btn-reset-cup');
    canvas = document.getElementById('water-canvas');

    if (!canvas) return;
    ctx = canvas.getContext('2d', { alpha: true, desynchronized: true });

    bindEvents();
    resizeCanvas();
    resetCup(false);
    updateTelemetryUI();

    // Kiểm tra nếu màn 2 đang active sẵn lúc khởi tạo
    if (VF6.state && VF6.state.activeScreen === 1) {
      startLoop();
    }
  }

  function bindEvents() {
    window.addEventListener('resize', resizeCanvas, { passive: true });
    window.addEventListener('orientationchange', () => setTimeout(resizeCanvas, 120), { passive: true });

    // Nút chiếu ngược HUD lên kính lái
    if (btnHudMirror && screenEl) {
      btnHudMirror.addEventListener('click', () => {
        const isMirrored = screenEl.classList.toggle('hud-mirror');
        btnHudMirror.classList.toggle('active', isMirrored);
        btnHudMirror.setAttribute('aria-pressed', String(isMirrored));
        if (VF6.toast) {
          VF6.toast(isMirrored ? 'Đã bật chế độ chiếu kính lái (HUD Mirror)' : 'Đã tắt chiếu kính lái');
        }
      });
    }

    // Nút đổ đầy lại ly nước
    if (btnResetCup) {
      btnResetCup.addEventListener('click', () => resetCup(true));
    }

    // Lắng nghe sự kiện từ Event Bus của VF6
    if (VF6.bus && typeof VF6.bus.on === 'function') {
      VF6.bus.on('gps', () => {
        if (VF6.state && VF6.state.activeScreen === 1) {
          updateSpeedUI();
        }
      });

      VF6.bus.on('motion', (data) => {
        onMotionUpdate(data);
      });

      VF6.bus.on('engine:start', () => {
        resetCup(false);
        updateTelemetryUI();
      });

      VF6.bus.on('screen:change', (payload) => {
        const idx = typeof payload === 'number' ? payload : payload?.index ?? VF6.state?.activeScreen;
        if (idx === 1) {
          resizeCanvas();
          updateTelemetryUI();
          startLoop();
        } else {
          stopLoop();
        }
      });
    }
  }

  function resizeCanvas() {
    if (!canvas || !ctx) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    // Giới hạn DPR tối đa 3 (chuẩn Super Retina XDR của iPhone 12 Pro)
    dpr = Math.min(window.devicePixelRatio || 1, 3);
    cssWidth = rect.width;
    cssHeight = rect.height;

    canvas.width = Math.round(cssWidth * dpr);
    canvas.height = Math.round(cssHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function resetCup(notify = true) {
    cup.waterLevel = 0.78;
    cup.smoothScore = 100;
    cup.isEmptyNotified = false;
    cup.tiltAngle = 0;
    cup.tiltVel = 0;
    cup.droplets.length = 0;
    cup.heights.fill(0);
    cup.velocities.fill(0);
    smoothDriveTimer = 0;

    updateSmoothUI();
    if (notify && VF6.toast) {
      VF6.toast('🥤 Đã châm đầy ly nước Tofu! Lái êm nhé bác tài.');
    }
  }

  /**
   * Nhận xung lực từ cảm biến gia tốc (gx: ngang, gy: dọc)
   */
  function onMotionUpdate(motionData) {
    const state = VF6.state || {};
    const gx = motionData?.gx ?? state.gx ?? 0;
    const gy = motionData?.gy ?? state.gy ?? 0;

    if (state.activeScreen === 1 && gforceEl) {
      const totalG = Math.hypot(gx, gy);
      gforceEl.textContent = `${totalG.toFixed(2)} G`;
      gforceEl.style.color = totalG > 0.45 ? '#ff2a6d' : totalG > 0.25 ? '#ffd166' : '#00f5d4';
    }

    // Tạo gợn sóng đột ngột khi phanh gấp hoặc đánh lái gắt (jerk)
    const impulse = gx * 12 + gy * 8;
    if (Math.abs(impulse) > 1.2) {
      const edgeIdx = impulse > 0 ? NUM_NODES - 2 : 1;
      cup.velocities[edgeIdx] += impulse * 0.65;
    }
  }

  function updateTelemetryUI() {
    updateSpeedUI();
    updateSmoothUI();
    if (xpGainEl) {
      xpGainEl.textContent = `+${sessionXpGained} XP`;
    }
  }

  function updateSpeedUI() {
    if (!speedEl) return;
    const speed = Math.max(0, Math.round(VF6.state?.speedKmh || 0));
    speedEl.textContent = String(speed);

    // Đổi màu tốc độ theo ngưỡng yêu cầu:
    // < 60: xanh cyan | 60-80: vàng | > 80: đỏ neon
    if (speed < 60) {
      speedEl.style.color = '#00f5d4';
      speedEl.style.textShadow = '0 0 24px rgba(0, 245, 212, 0.55)';
    } else if (speed <= 80) {
      speedEl.style.color = '#ffd166';
      speedEl.style.textShadow = '0 0 24px rgba(255, 209, 102, 0.55)';
    } else {
      speedEl.style.color = '#ff1e56';
      speedEl.style.textShadow = '0 0 28px rgba(255, 30, 86, 0.75)';
    }
  }

  function updateSmoothUI() {
    if (!smoothScoreEl) return;
    const score = Math.max(0, Math.round(cup.smoothScore));
    smoothScoreEl.textContent = `${score}%`;

    if (score >= 80) {
      smoothScoreEl.style.color = '#00f5d4';
    } else if (score >= 45) {
      smoothScoreEl.style.color = '#ffd166';
    } else {
      smoothScoreEl.style.color = '#ff1e56';
    }
  }

  function startLoop() {
    if (rafId !== null) return;
    lastTime = performance.now();
    rafId = requestAnimationFrame(loop);
  }

  function stopLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function loop(now) {
    // Dừng ngay nếu người dùng đã chuyển sang màn khác để tiết kiệm pin iPhone
    if (!VF6.state || VF6.state.activeScreen !== 1) {
      stopLoop();
      return;
    }

    const dt = Math.min((now - lastTime) / 1000, 0.05); // Clamp dt <= 50ms tránh nhảy vật lý
    lastTime = now;

    updatePhysics(dt, now);
    renderCup();

    rafId = requestAnimationFrame(loop);
  }

  function updatePhysics(dt, now) {
    const state = VF6.state || {};
    const gx = state.gx || 0;
    const gy = state.gy || 0;
    const speedKmh = state.speedKmh || 0;

    // 1. Tính góc nghiêng mục tiêu từ lực G ngang (gx) & dọc (gy)
    // Khi ôm cua phải (gx > 0), quán tính đẩy nước dồn sang trái
    const dynamicSwell = Math.sin(now * 0.008) * Math.min(Math.abs(gy) * 0.22, 0.16);
    const targetAngle = Math.max(
      -0.85,
      Math.min(0.85, -gx * PHYS.gxSensitivity + gy * PHYS.gySensitivity * 0.5 + dynamicSwell)
    );

    // Lò xo góc nghiêng tắt dần (Damped Harmonic Oscillator)
    const angularAccel = (targetAngle - cup.tiltAngle) * PHYS.stiffness - cup.tiltVel * PHYS.damping;
    cup.tiltVel += angularAccel * dt;
    cup.tiltAngle += cup.tiltVel * dt;

    // 2. Cập nhật sóng 1D trên bề mặt chất lỏng
    for (let i = 0; i < NUM_NODES; i++) {
      const force = -PHYS.stiffness * 1.6 * cup.heights[i] - PHYS.damping * 1.2 * cup.velocities[i];
      cup.velocities[i] += force * dt;
      cup.heights[i] += cup.velocities[i] * dt;
    }

    // Lan truyền sóng sang các điểm lân cận
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < NUM_NODES; i++) {
        if (i > 0) {
          const dL = PHYS.waveSpread * (cup.heights[i] - cup.heights[i - 1]);
          cup.velocities[i - 1] += dL;
        }
        if (i < NUM_NODES - 1) {
          const dR = PHYS.waveSpread * (cup.heights[i] - cup.heights[i + 1]);
          cup.velocities[i + 1] += dR;
        }
      }
    }

    // 3. Kiểm tra tràn nước ở mép trái & mép phải miệng ly
    const geom = getCupGeometry();
    const waterCenterY = geom.bottomY - geom.height * cup.waterLevel;
    const halfTopW = geom.topWidth * 0.5;
    const slope = Math.tan(cup.tiltAngle);

    const leftSurfaceY = waterCenterY - slope * halfTopW + cup.heights[0];
    const rightSurfaceY = waterCenterY + slope * halfTopW + cup.heights[NUM_NODES - 1];
    const rimThresholdY = geom.topY + geom.height * (1 - PHYS.spillThresholdRatio);

    let spilledThisFrame = 0;

    if (cup.waterLevel > cup.minLevel) {
      if (leftSurfaceY < rimThresholdY) {
        const overflow = (rimThresholdY - leftSurfaceY) / geom.height;
        spilledThisFrame += overflow * dt * 1.85;
        spawnDroplet(geom.centerX - halfTopW, geom.topY + 2, -1, overflow);
      }
      if (rightSurfaceY < rimThresholdY) {
        const overflow = (rimThresholdY - rightSurfaceY) / geom.height;
        spilledThisFrame += overflow * dt * 1.85;
        spawnDroplet(geom.centerX + halfTopW, geom.topY + 2, 1, overflow);
      }
    }

    if (spilledThisFrame > 0) {
      cup.waterLevel = Math.max(cup.minLevel, cup.waterLevel - spilledThisFrame);
      cup.smoothScore = Math.max(0, cup.smoothScore - spilledThisFrame * 145);
      updateSmoothUI();

      // Cảnh báo nhẹ tối đa mỗi 4.5 giây để không spam toast
      if (now - lastSpillToastTime > 4500 && cup.waterLevel > cup.minLevel) {
        lastSpillToastTime = now;
        if (VF6.toast) VF6.toast('💦 Nước sánh ra ngoài! Vào cua mềm chân ga hơn nhé.');
      }

      if (cup.waterLevel <= cup.minLevel && !cup.isEmptyNotified) {
        cup.isEmptyNotified = true;
        if (VF6.toast) VF6.toast('🫗 Ly nước đã cạn! Bấm Reset để châm đầy lại.');
      }
    } else if (speedKmh > 10 && cup.waterLevel > cup.minLevel) {
      // 4. Lái êm khi xe đang di chuyển (> 10 km/h): tích lũy thưởng +5 XP định kỳ mỗi 12 giây
      const stability = Math.abs(cup.tiltAngle) < 0.24 && Math.hypot(gx, gy) < 0.28;
      if (stability) {
        smoothDriveTimer += dt;
        // Hồi nhẹ điểm êm ái nếu chưa bị tràn cạn
        if (cup.smoothScore < 100 && cup.waterLevel > 0.3) {
          cup.smoothScore = Math.min(100, cup.smoothScore + dt * 0.4);
          updateSmoothUI();
        }

        if (smoothDriveTimer >= 12.0) {
          smoothDriveTimer = 0;
          sessionXpGained += 5;
          if (typeof VF6.addXP === 'function') {
            VF6.addXP(5);
          }
          if (xpGainEl) {
            xpGainEl.textContent = `+${sessionXpGained} XP`;
          }
          if (VF6.toast) {
            VF6.toast('✨ Lái cực êm như Takumi! +5 XP');
          }
        }
      } else {
        smoothDriveTimer = Math.max(0, smoothDriveTimer - dt * 0.5);
      }
    }

    // 5. Cập nhật hạt giọt nước rơi
    for (let i = cup.droplets.length - 1; i >= 0; i--) {
      const d = cup.droplets[i];
      d.vy += 420 * dt; // Trọng lực
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.alpha -= dt * 1.45;
      if (d.alpha <= 0 || d.y > cssHeight + 20) {
        cup.droplets.splice(i, 1);
      }
    }
  }

  function spawnDroplet(x, y, dir, intensity) {
    if (cup.droplets.length >= PHYS.maxDroplets) return;
    if (Math.random() > Math.min(0.85, intensity * 6 + 0.2)) return;

    cup.droplets.push({
      x: x + dir * 2,
      y: y + (Math.random() - 0.5) * 4,
      vx: dir * (28 + Math.random() * 65 + intensity * 120),
      vy: -(25 + Math.random() * 55 + intensity * 90),
      r: 2 + Math.random() * 2.5,
      alpha: 0.95,
    });
  }

  function getCupGeometry() {
    const centerX = cssWidth * 0.5;
    const height = Math.min(cssHeight * 0.72, 230);
    const topY = (cssHeight - height) * 0.52;
    const bottomY = topY + height;
    const topWidth = Math.min(cssWidth * 0.48, height * 0.74);
    const bottomWidth = topWidth * 0.72;

    return { centerX, topY, bottomY, height, topWidth, bottomWidth };
  }

  function traceCupPath(g) {
    const tlX = g.centerX - g.topWidth * 0.5;
    const trX = g.centerX + g.topWidth * 0.5;
    const blX = g.centerX - g.bottomWidth * 0.5;
    const brX = g.centerX + g.bottomWidth * 0.5;

    ctx.beginPath();
    ctx.moveTo(tlX, g.topY);
    ctx.lineTo(blX, g.bottomY - 8);
    ctx.quadraticCurveTo(blX, g.bottomY, blX + 8, g.bottomY);
    ctx.lineTo(brX - 8, g.bottomY);
    ctx.quadraticCurveTo(brX, g.bottomY, brX, g.bottomY - 8);
    ctx.lineTo(trX, g.topY);
    ctx.closePath();
  }

  function renderCup() {
    if (!ctx || cssWidth === 0 || cssHeight === 0) return;

    ctx.clearRect(0, 0, cssWidth, cssHeight);
    const g = getCupGeometry();

    // Vẽ vạch thước đo góc nghiêng bên ngoài ly (HUD Tactical Rings)
    ctx.save();
    ctx.strokeStyle = 'rgba(0, 245, 212, 0.16)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    const dangerY = g.topY + g.height * (1 - PHYS.spillThresholdRatio);
    ctx.beginPath();
    ctx.moveTo(g.centerX - g.topWidth * 0.68, dangerY);
    ctx.lineTo(g.centerX + g.topWidth * 0.68, dangerY);
    ctx.stroke();
    ctx.restore();

    // 1. Clip bên trong lòng ly để vẽ khối nước
    ctx.save();
    traceCupPath(g);
    ctx.clip();

    // Nền mờ bên trong ly thủy tinh
    const glassBg = ctx.createLinearGradient(0, g.topY, 0, g.bottomY);
    glassBg.addColorStop(0, 'rgba(255, 255, 255, 0.04)');
    glassBg.addColorStop(1, 'rgba(0, 245, 212, 0.07)');
    ctx.fillStyle = glassBg;
    ctx.fillRect(g.centerX - g.topWidth, g.topY, g.topWidth * 2, g.height);

    // Tính tọa độ mặt nước theo góc nghiêng & các nút sóng
    const waterCenterY = g.bottomY - g.height * cup.waterLevel;
    const spanW = g.topWidth * 1.15;
    const startX = g.centerX - spanW * 0.5;
    const stepX = spanW / (NUM_NODES - 1);
    const slope = Math.tan(cup.tiltAngle);

    // Lớp nước sâu phía sau (tạo hiệu ứng chiều sâu 3D)
    ctx.beginPath();
    for (let i = 0; i < NUM_NODES; i++) {
      const px = startX + i * stepX;
      const relX = px - g.centerX;
      const py = waterCenterY + slope * relX - cup.heights[i] * 0.6 + 4;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.lineTo(startX + spanW, g.bottomY + 10);
    ctx.lineTo(startX, g.bottomY + 10);
    ctx.closePath();
    ctx.fillStyle = 'rgba(0, 150, 199, 0.42)';
    ctx.fill();

    // Lớp nước chính phía trước với gradient Cyan Neon
    const waterGrad = ctx.createLinearGradient(0, waterCenterY - 20, 0, g.bottomY);
    waterGrad.addColorStop(0, 'rgba(0, 245, 212, 0.85)');
    waterGrad.addColorStop(0.45, 'rgba(0, 187, 249, 0.72)');
    waterGrad.addColorStop(1, 'rgba(0, 119, 182, 0.88)');

    ctx.beginPath();
    for (let i = 0; i < NUM_NODES; i++) {
      const px = startX + i * stepX;
      const relX = px - g.centerX;
      const py = waterCenterY + slope * relX + cup.heights[i];
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.lineTo(startX + spanW, g.bottomY + 10);
    ctx.lineTo(startX, g.bottomY + 10);
    ctx.closePath();
    ctx.fillStyle = waterGrad;
    ctx.fill();

    // Đường viền sáng phản quang trên bề mặt sóng (Meniscus Highlight)
    ctx.beginPath();
    for (let i = 0; i < NUM_NODES; i++) {
      const px = startX + i * stepX;
      const relX = px - g.centerX;
      const py = waterCenterY + slope * relX + cup.heights[i];
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = '#aefeff';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.restore();

    // 2. Vẽ thành ly thủy tinh & ánh phản chiếu dọc
    ctx.save();
    traceCupPath(g);
    ctx.strokeStyle = 'rgba(220, 248, 255, 0.72)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Vệt sáng phản chiếu trên thành ly bên trái
    ctx.beginPath();
    ctx.moveTo(g.centerX - g.topWidth * 0.36, g.topY + 14);
    ctx.lineTo(g.centerX - g.bottomWidth * 0.34, g.bottomY - 16);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Đáy ly dày đặc trưng của cốc giấy/thủy tinh Initial D
    ctx.beginPath();
    ctx.moveTo(g.centerX - g.bottomWidth * 0.5 + 3, g.bottomY - 6);
    ctx.lineTo(g.centerX + g.bottomWidth * 0.5 - 3, g.bottomY - 6);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // 3. Vẽ các giọt nước bắn ra bên ngoài ly
    if (cup.droplets.length > 0) {
      ctx.save();
      for (let i = 0; i < cup.droplets.length; i++) {
        const d = cup.droplets[i];
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(0, 245, 212, ${d.alpha.toFixed(2)})`;
        ctx.fill();
      }
      ctx.restore();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
