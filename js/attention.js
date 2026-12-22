/* VF6 Copilot v2 - js/attention.js
 * Giám sát tài xế 100% on-device bằng MediaPipe FaceLandmarker (Safari iOS 16.4+).
 * Không lưu trữ, không gửi hình ảnh/dữ liệu ra ngoài.
 */
(function () {
  'use strict';

  const VF6 = window.VF6;
  if (!VF6) return;

  // --- Hằng số MediaPipe Tasks Vision ---
  const VISION_BUNDLE_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs';
  const WASM_BASE_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
  const MODEL_ASSET_URL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

  const LS_ATTN_ON = 'vf6_attn_on';
  const LS_BASELINE = 'vf6_attn_baseline';

  /* v6.2: xin camera 640x480@24fps (iPhone 12 Pro xử lý tốt, landmark
     mắt rõ hơn hẳn 320x240 khi máy đặt xa trên taplo). Nếu thiết bị/
     trình duyệt không đáp ứng được ràng buộc, tự hạ xuống 320x240. */
  const CAM_CONSTRAINTS = {
    video: {
      facingMode: 'user',
      width: { ideal: 640 },
      height: { ideal: 480 },
      frameRate: { ideal: 24, max: 30 }
    },
    audio: false
  };
  const CAM_CONSTRAINTS_FALLBACK = {
    video: {
      facingMode: 'user',
      width: { ideal: 320 },
      height: { ideal: 240 },
      frameRate: { ideal: 15, max: 15 }
    },
    audio: false
  };
  function getCameraStream() {
    return navigator.mediaDevices.getUserMedia(CAM_CONSTRAINTS).catch(function (err) {
      var name = err && err.name ? err.name : '';
      /* Chỉ fallback khi lỗi ràng buộc/phần cứng; bị từ chối quyền thì
         giữ nguyên lỗi để UI báo đúng nguyên nhân. */
      if (name === 'OverconstrainedError' || name === 'NotReadableError' ||
          name === 'AbortError' || name === 'NotFoundError') {
        return navigator.mediaDevices.getUserMedia(CAM_CONSTRAINTS_FALLBACK);
      }
      throw err;
    });
  }
  /* Helper thuần v6.2 (quality gating/smoothing) nạp sau file này nhưng
     chỉ được gọi khi vòng phân tích chạy, lúc đó đã sẵn sàng. */
  function pure62() { return (VF6 && VF6.v62pure) || null; }

  // Landmark để vẽ overlay: mắt ngoài, mũi, cằm, khóe miệng
  const KEY_LANDMARKS = [33, 263, 1, 152, 61, 291];

  const EYE_LOOK_KEYS = [
    'eyeLookOutLeft', 'eyeLookOutRight',
    'eyeLookInLeft', 'eyeLookInRight',
    'eyeLookDownLeft', 'eyeLookDownRight',
    'eyeLookUpLeft', 'eyeLookUpRight'
  ];

  // Ngưỡng theo mức nhạy
  const THRESHOLDS = {
    low: { dev: 32, t1: 2.5, drowsyDur: 1.6 },
    medium: { dev: 25, t1: 2.0, drowsyDur: 1.2 },
    high: { dev: 19, t1: 1.5, drowsyDur: 0.9 }
  };

  const RAD2DEG = 180 / Math.PI;
  const EMA_POSE_ALPHA = 0.35;
  const EMA_EYE_ALPHA = 0.6;
  const EMA_SCORE_ALPHA = 0.25;

  const AUTO_WINDOW_MS = 90000;
  const AUTO_BLEND_INTERVAL_MS = 30000;
  const AUTO_BLEND_WEIGHT = 0.05;
  const AUTO_MIN_SAMPLES_INIT = 40;
  const AUTO_MIN_SAMPLES_BLEND = 20;
  const BOOT_WINDOW_MS = 5000;

  const PERCLOS_WINDOW_MS = 60000;
  const PERCLOS_MIN_OBSERVED_SEC = 15;
  const PERCLOS_EYE_THRESHOLD = 0.5;
  const PERCLOS_ALERT_RATIO = 0.25;

  const EYE_DROWSY_THRESHOLD = 0.55;
  const BLINK_IGNORE_SEC = 0.4;
  const YAWN_JAW_THRESHOLD = 0.55;
  const YAWN_HOLD_TRIGGER_SEC = 1.5;
  const YAWN_COOLDOWN_MS = 60000;
  const YAWN_DISPLAY_LATCH_MS = 2000;
  const NOFACE_ALERT_SEC = 4.0;
  const MICROSLEEP_SEC = 0.8;
  const PHONE_DOWN_PITCH_DEG = 17;
  const PHONE_DOWN_TRIGGER_SEC = 1.15;
  const HEAD_NOD_RANGE_DEG = 15;

  // --- Tham chiếu DOM ---
  let elBtnToggle = null;
  let elBtnCalibrate = null;
  let elStateText = null;
  let elMeterFill = null;
  let elCamPreview = null;
  let elVideo = null;
  let elOverlay = null;
  let elOverlayCtx = null;
  let elChip = null;
  let elChipLbl = null;
  let elChipIcon = null;

  // --- Trạng thái nội bộ ---
  let landmarker = null;
  let landmarkerPromise = null;
  let activeDelegate = '';
  let stream = null;
  let startingPromise = null;
  let running = false;
  let waitingOnline = false;
  let runGen = 0;
  let loopTimer = null;
  let trackReacquireTimer = null;
  let initialized = false;
  let destroyed = false;

  // Thời gian / hiệu năng / chống nóng máy
  let lastVideoTime = -1;
  let lastDetectTs = 0;
  let lastTickMs = 0;
  let avgInferMs = 0;
  let inferSamples = 0;
  let fastInferStreak = 0;
  let thermalThrottleLevel = 0; // 0: bình thường, 1: max 4fps, 2: max 2fps
  let runtimeInferErrors = 0;
  let fallbackToCpuTried = false;

  // Pose & blendshapes làm mượt
  let hasSmoothedPose = false;
  let sYaw = 0;
  let sPitch = 0;
  let sRoll = 0;
  let rawEyeClosed = 0;
  let sEyeClosed = 0;
  let hasSmoothedEye = false;
  let sFocusScore = 0;
  let overlayDirty = false;

  // Baseline & hiệu chỉnh
  let baseline = null; // { yaw, pitch, ts }
  let tempBaseline = null; // { yaw, pitch } từ 5s đầu
  let bootStartMs = 0;
  let bootSamples = [];
  let autoSamples = []; // { t, yaw, pitch }
  let lastAutoBlendMs = 0;

  let calState = {
    active: false,
    collectStartMs: 0,
    endMs: 0,
    yaws: [],
    pitches: [],
    timer: null
  };

  // Bộ đếm phân loại hành vi
  let eyeClosedDur = 0;
  let distractDur = 0;
  let focusedRecoveryFrames = 0;
  let yawnDur = 0;
  let yawnCooldownUntil = 0;
  let yawnLatchUntil = 0;
  let nofaceDur = 0;
  let perclosWindow = []; // { t, dt, closed }
  let blinkEvents = [];
  let wasEyeClosed = false;
  let eyeClosedHyst = false;    /* hysteresis mắt nhắm (vào .58 / ra .40) */
  let perclosClosedHyst = false;/* hysteresis PERCLOS (vào .52 / ra .38) */
  let poorQualityDur = 0;       /* thời lượng mặt quá mờ/nhỏ liên tục */
  let lastQuality = 0;
  let lastQualityGate = 'poor';
  let eyeCloseStartMs = 0;
  let pitchHistory = [];
  let nodLatchUntil = 0;
  let phoneDownDur = 0;
  let lastMetrics = { perclos: 0, blinkRate: 0, gaze: '--', quality: 0, score: 0 };
  /* v6.3 ban đêm: đo sáng khung hình, tăng sáng trước FaceLandmarker */
  let nightLum = null;
  let nightActive = false;
  let nightTooDarkSince = 0;
  let nightHintAt = 0;
  let nightSampleAt = 0;
  let nightCanvas = null;
  let nightCtx = null;
  let sampleCanvas = null;
  let sampleCtx = null;
  function nightApi() { return (VF6 && VF6.v63night) || null; }
  function sampleLuminance(nowMs) {
    if (nowMs - nightSampleAt < 900) return;
    nightSampleAt = nowMs;
    try {
      if (!sampleCanvas) {
        sampleCanvas = document.createElement('canvas');
        sampleCanvas.width = 64; sampleCanvas.height = 48;
        sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });
      }
      if (!sampleCtx || !elVideo || elVideo.readyState < 2) return;
      sampleCtx.drawImage(elVideo, 0, 0, 64, 48);
      const data = sampleCtx.getImageData(0, 0, 64, 48).data;
      const api = nightApi();
      const lum = api && api.luminance ? api.luminance(data, 4) : null;
      if (typeof lum === 'number') {
        nightLum = nightLum === null ? lum : nightLum * 0.6 + lum * 0.4;
      }
    } catch (_) {}
  }
  /* Trả nguồn hình đưa vào detect: video gốc, hoặc canvas đã tăng sáng
     (brightness/contrast/gamma xấp xỉ) khi khoang lái tối. */
  function detectSource(nowMs) {
    sampleLuminance(nowMs);
    const api = nightApi();
    if (!api || !api.decision) { nightActive = false; return elVideo; }
    const dec = api.decision(api.mode ? api.mode() : 'auto', nightLum);
    nightActive = !!dec.active;
    if (dec.tooDark) {
      if (!nightTooDarkSince) nightTooDarkSince = nowMs;
      if (nowMs - nightTooDarkSince > 10000 && nowMs - nightHintAt > 60000) {
        nightHintAt = nowMs;
        if (api.setStatus) api.setStatus('Khoang lái đang quá tối cho camera. Hãy tăng sáng taplo/màn hình, đặt máy gần mặt hơn và tránh kính râm ban đêm.');
        if (VF6.toast) VF6.toast('Quá tối cho Mắt thần: tăng sáng taplo hoặc đưa máy gần mặt hơn nhé.');
      }
    } else {
      nightTooDarkSince = 0;
    }
    if (!dec.active) return elVideo;
    try {
      const vw = elVideo.videoWidth || 640;
      const vh = elVideo.videoHeight || 480;
      const w = Math.min(480, vw);
      const h = Math.round(w * vh / vw);
      if (!nightCanvas) {
        nightCanvas = document.createElement('canvas');
        nightCtx = nightCanvas.getContext('2d');
      }
      if (!nightCtx) return elVideo;
      if (nightCanvas.width !== w || nightCanvas.height !== h) {
        nightCanvas.width = w; nightCanvas.height = h;
      }
      const gain = dec.gain || 1.6;
      const contrast = 1 + (1 - (dec.gamma || 0.75)) * 0.55;
      if ('filter' in nightCtx) {
        nightCtx.filter = 'brightness(' + gain.toFixed(2) + ') contrast(' +
          contrast.toFixed(2) + ') saturate(0.85)';
        nightCtx.globalCompositeOperation = 'source-over';
        nightCtx.globalAlpha = 1;
        nightCtx.drawImage(elVideo, 0, 0, w, h);
        nightCtx.filter = 'none';
      } else {
        /* Safari cũ không có ctx.filter: chồng lớp screen để nâng sáng */
        nightCtx.globalCompositeOperation = 'source-over';
        nightCtx.globalAlpha = 1;
        nightCtx.drawImage(elVideo, 0, 0, w, h);
        nightCtx.globalCompositeOperation = 'screen';
        nightCtx.globalAlpha = Math.min(0.72, (gain - 1) * 0.42);
        nightCtx.drawImage(elVideo, 0, 0, w, h);
        nightCtx.globalAlpha = 1;
        nightCtx.globalCompositeOperation = 'source-over';
      }
      return nightCanvas;
    } catch (_) {
      return elVideo;
    }
  }

  // Trạng thái phát sự kiện & chống lặp
  let lastEmittedState = '';
  let lastEmittedLevel = -1;
  let lastEmittedMs = 0;
  let lastToggleIcon = '';
  let lastChipIcon = '';

  // Thống kê công khai
  const stats = {
    distracted: 0,
    drowsy: 0,
    yawns: 0,
    microsleeps: 0,
    headNods: 0,
    phoneDown: 0,
    metrics: lastMetrics,
    since: Date.now()
  };

  // --- Tiện ích ---
  function clamp(v, min, max) {
    return v < min ? min : (v > max ? max : v);
  }

  function median(arr) {
    if (!arr || arr.length === 0) return 0;
    const sorted = arr.slice().sort(function (a, b) { return a - b; });
    const mid = sorted.length >> 1;
    if (sorted.length % 2 === 1) return sorted[mid];
    return (sorted[mid - 1] + sorted[mid]) * 0.5;
  }

  function safeGetLS(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (_) {
      return null;
    }
  }

  function safeSetLS(key, val) {
    try {
      window.localStorage.setItem(key, val);
    } catch (_) {
      // Safari Private Mode hoặc bộ nhớ đầy
    }
  }

  function loadSavedBaseline() {
    const raw = safeGetLS(LS_BASELINE);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      if (
        parsed &&
        typeof parsed.yaw === 'number' && Number.isFinite(parsed.yaw) &&
        typeof parsed.pitch === 'number' && Number.isFinite(parsed.pitch)
      ) {
        return {
          yaw: parsed.yaw,
          pitch: parsed.pitch,
          ts: typeof parsed.ts === 'number' ? parsed.ts : Date.now()
        };
      }
    } catch (_) {
      // JSON lỗi thì bỏ qua
    }
    return null;
  }

  function saveBaseline(b) {
    safeSetLS(LS_BASELINE, JSON.stringify({
      yaw: Number(b.yaw.toFixed(2)),
      pitch: Number(b.pitch.toFixed(2)),
      ts: b.ts || Date.now()
    }));
  }

  /* v6: 2 chế độ độc lập — Tập trung (lơ là) & Cảnh báo buồn ngủ.
     Cài đặt ở localStorage vf6_v6_attn, chỉnh trong Cài đặt (js/v6.js). */
  function attnSettings() {
    var d = { focusOn: true, drowsyOn: true, flashSec: 3, bellSec: 5, strongSec: 10,
      focusSens: 'medium', drowsySens: 'medium' };
    try {
      var raw = JSON.parse(localStorage.getItem('vf6_v6_attn') || 'null');
      if (raw && typeof raw === 'object') {
        d.focusOn = raw.focusOn !== false;
        d.drowsyOn = raw.drowsyOn !== false;
        ['flashSec', 'bellSec', 'strongSec'].forEach(function (k) {
          var v = Number(raw[k]);
          if (isFinite(v) && v > 0) d[k] = Math.min(60, Math.max(1, v));
        });
        if (THRESHOLDS[raw.focusSens]) d.focusSens = raw.focusSens;
        if (THRESHOLDS[raw.drowsySens]) d.drowsySens = raw.drowsySens;
      }
    } catch (_) {}
    if (d.bellSec < d.flashSec) d.bellSec = d.flashSec;
    if (d.strongSec < d.bellSec) d.strongSec = d.bellSec;
    return d;
  }
  /* Thang leo thang lơ là: >=flash chớp (1), >=bell chuông (2), >=strong mạnh (3). */
  function focusLevelFor(sec, cfg) {
    if (sec >= cfg.strongSec) return 3;
    if (sec >= cfg.bellSec) return 2;
    if (sec >= cfg.flashSec) return 1;
    return 0;
  }
  function getThresholds() {
    return THRESHOLDS[attnSettings().focusSens] || THRESHOLDS.medium;
  }
  function drowsyThresholds() {
    var sens = attnSettings().drowsySens;
    return {
      microsleepSec: sens === 'high' ? 0.6 : (sens === 'low' ? 1.1 : MICROSLEEP_SEC),
      perclosRatio: sens === 'high' ? 0.18 : (sens === 'low' ? 0.32 : PERCLOS_ALERT_RATIO),
      drowsyDur: (THRESHOLDS[sens] || THRESHOLDS.medium).drowsyDur
    };
  }

  function isVehicleMoving() {
    const s = VF6.state || {};
    const speed = typeof s.speedKmh === 'number' ? s.speedKmh : 0;
    return speed >= 5 || !!s.demo;
  }

  function isFastFpsMode() {
    const s = VF6.state || {};
    const speed = typeof s.speedKmh === 'number' ? s.speedKmh : 0;
    return speed > 5 || !!s.demo;
  }

  function isNetworkError(err) {
    if (!navigator.onLine) return true;
    const msg = (err && (err.message || String(err))) || '';
    return /fetch|network|load failed|failed to load|importing a module script failed|wasm|offline|timeout/i.test(msg);
  }

  function stopStream(mediaStream) {
    if (!mediaStream || !mediaStream.getTracks) return;
    try {
      const tracks = mediaStream.getTracks();
      for (let i = 0; i < tracks.length; i++) {
        try {
          tracks[i].onended = null;
          tracks[i].stop();
        } catch (_) { /* bỏ qua */ }
      }
    } catch (_) { /* bỏ qua */ }
  }

  function getIconSvg(name) {
    if (typeof VF6.svgIcon === 'function') {
      try {
        return VF6.svgIcon(name) || '';
      } catch (_) { /* bỏ qua */ }
    }
    return '';
  }

  // --- Đọc góc Euler từ ma trận 4x4 column-major ---
  // Hệ trục MediaPipe: +X phải, +Y lên, +Z hướng về phía camera.
  // Phân rã R = Rz(roll) * Ry(yaw) * Rx(pitch): hàng thứ 3 bất biến theo roll
  // nên yaw/pitch ổn định ngay cả khi giá đỡ điện thoại hơi nghiêng.
  // Quy ước trả về: pitch > 0 nhìn lên, pitch < 0 cúi xuống.
  function matrixToEuler(m) {
    const r00 = m[0];
    const r10 = m[1];
    const r20 = m[2];
    const r11 = m[5];
    const r21 = m[6];
    const r12 = m[9];
    const r22 = m[10];

    const sinYaw = clamp(-r20, -1, 1);
    const yawRad = Math.asin(sinYaw);
    let pitchRad = 0;
    let rollRad = 0;

    if (Math.abs(sinYaw) < 0.9995) {
      pitchRad = -Math.atan2(r21, r22);
      rollRad = Math.atan2(r10, r00);
    } else {
      pitchRad = Math.atan2(r12, r11);
      rollRad = 0;
    }

    return {
      yaw: yawRad * RAD2DEG,
      pitch: pitchRad * RAD2DEG,
      roll: rollRad * RAD2DEG
    };
  }

  // --- Trích xuất blendshapes cần dùng ---
  function extractBlendshapes(bsList) {
    let blinkL = 0;
    let blinkR = 0;
    let jawOpen = 0;
    let maxEyeLook = 0;
    let eyeLookDown = 0;
    const look = {};

    if (bsList && bsList.length > 0 && bsList[0].categories) {
      const cats = bsList[0].categories;
      for (let i = 0; i < cats.length; i++) {
        const c = cats[i];
        const name = c.categoryName;
        const score = typeof c.score === 'number' ? c.score : 0;
        if (name === 'eyeBlinkLeft') {
          blinkL = score;
        } else if (name === 'eyeBlinkRight') {
          blinkR = score;
        } else if (name === 'jawOpen') {
          jawOpen = score;
        } else if (EYE_LOOK_KEYS.indexOf(name) !== -1) {
          if (score > maxEyeLook) maxEyeLook = score;
          if ((name === 'eyeLookDownLeft' || name === 'eyeLookDownRight') && score > eyeLookDown) eyeLookDown = score;
          look[name] = score;
        }
      }
    }

    // Hướng liếc mắt: +x = người dùng nhìn sang phải của họ, +y = nhìn xuống
    const gazeRight = ((look.eyeLookInLeft || 0) + (look.eyeLookOutRight || 0)) * 0.5;
    const gazeLeft = ((look.eyeLookOutLeft || 0) + (look.eyeLookInRight || 0)) * 0.5;
    const gazeDown = ((look.eyeLookDownLeft || 0) + (look.eyeLookDownRight || 0)) * 0.5;
    const gazeUp = ((look.eyeLookUpLeft || 0) + (look.eyeLookUpRight || 0)) * 0.5;
    return {
      blinkL: blinkL,
      blinkR: blinkR,
      eyeClosedRaw: (blinkL + blinkR) * 0.5,
      jawOpen: jawOpen,
      maxEyeLook: maxEyeLook,
      eyeLookDown: eyeLookDown,
      eyeGazeX: clamp(gazeRight - gazeLeft, -1, 1),
      eyeGazeY: clamp(gazeDown - gazeUp, -1, 1)
    };
  }

  // --- v4: xuất gaze/head-pose đã làm mượt cho Mochi nhìn theo ---
  let gazeSmoothX = 0;
  let gazeSmoothY = 0;
  let gazeLastEventMs = 0;
  let gazeLastPublishMs = 0;
  function publishGaze(x, y, hasFace, nowMs) {
    const tx = hasFace ? clamp(x, -1, 1) : 0;
    const ty = hasFace ? clamp(y, -1, 1) : 0;
    const P = pure62();
    const dtG = gazeLastPublishMs ? clamp((nowMs - gazeLastPublishMs) / 1000, 0.01, 0.5) : 0.125;
    gazeLastPublishMs = nowMs;
    const alphaG = P ? P.emaAlpha(dtG, 0.16) : 0.35;
    gazeSmoothX += (tx - gazeSmoothX) * alphaG;
    gazeSmoothY += (ty - gazeSmoothY) * alphaG;
    if (!hasFace && Math.abs(gazeSmoothX) < 0.02) gazeSmoothX = 0;
    if (!hasFace && Math.abs(gazeSmoothY) < 0.02) gazeSmoothY = 0;
    const payload = {
      x: gazeSmoothX,
      y: gazeSmoothY,
      hasFace: !!hasFace,
      ts: Date.now() /* thống nhất thang Date.now(); nowMs của vòng phân tích là performance.now() */
    };
    if (typeof window !== 'undefined') {
      window.VF6Gaze = payload;
      const now = Date.now();
      if (now - gazeLastEventMs >= 100 && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
        gazeLastEventMs = now;
        try { window.dispatchEvent(new CustomEvent('vf6:gaze', { detail: payload })); } catch (_) {}
      }
    }
    return payload;
  }
  if (typeof window !== 'undefined' && !window.VF6Gaze) {
    window.VF6Gaze = { x: 0, y: 0, hasFace: false, ts: 0 };
  }

  // --- DOM binding & UI ---
  function cacheDom() {
    elBtnToggle = document.getElementById('btn-eye-toggle');
    elBtnCalibrate = document.getElementById('btn-calibrate');
    elStateText = document.getElementById('attn-state-text');
    elMeterFill = document.getElementById('attn-meter-fill');
    elCamPreview = document.getElementById('attn-cam-preview');
    elVideo = document.getElementById('attn-video');
    elOverlay = document.getElementById('attn-overlay');
    if (elOverlay && elOverlay.getContext) {
      elOverlayCtx = elOverlay.getContext('2d');
    }
    elChip = document.getElementById('st-attn');
    if (elChip) {
      elChipLbl = elChip.querySelector('.lbl');
      elChipIcon = elChip.querySelector('.ic') || elChip.querySelector('[data-icon]');
      if (!elChipIcon && elChip.firstElementChild && elChip.firstElementChild !== elChipLbl) {
        elChipIcon = elChip.firstElementChild;
      }
    }

    if (elVideo) {
      elVideo.playsInline = true;
      elVideo.muted = true;
      elVideo.autoplay = true;
      elVideo.setAttribute('playsinline', '');
      elVideo.setAttribute('webkit-playsinline', '');
      elVideo.setAttribute('muted', '');
      elVideo.setAttribute('autoplay', '');
    }
  }

  function setStateText(text) {
    if (elStateText && elStateText.textContent !== text) {
      elStateText.textContent = text;
    }
  }

  function updateStatsDom() {
    const setText = function (id, value) {
      const el = document.getElementById(id);
      if (el && el.textContent !== value) el.textContent = value;
    };
    setText('attn-perclos', Math.round(lastMetrics.perclos * 100) + '%');
    setText('attn-blink-rate', lastMetrics.blinkRate ? String(lastMetrics.blinkRate) + '/phút' : '--/phút');
    setText('attn-gaze', lastMetrics.gaze);
    setText('attn-quality', lastMetrics.quality ? String(lastMetrics.quality) + '%' : '--%');
    stats.metrics = lastMetrics;
  }

  function syncToggleBtn(isOn) {
    if (!elBtnToggle) return;
    if (isOn) {
      elBtnToggle.classList.add('on');
    } else {
      elBtnToggle.classList.remove('on');
    }
    elBtnToggle.setAttribute('aria-pressed', isOn ? 'true' : 'false');

    const iconName = isOn ? 'eye' : 'eye-off';
    if (lastToggleIcon !== iconName) {
      lastToggleIcon = iconName;
      let ic = elBtnToggle.querySelector('.ic');
      if (!ic) {
        ic = document.createElement('span');
        ic.className = 'ic';
        elBtnToggle.insertBefore(ic, elBtnToggle.firstChild);
      }
      ic.setAttribute('data-icon', iconName);
      const svg = getIconSvg(iconName);
      if (svg) ic.innerHTML = svg;
    }
  }

  function setChip(cls, label, iconName) {
    if (!elChip) return;
    elChip.classList.remove('focused', 'warn', 'danger', 'off');
    elChip.classList.add(cls);
    if (elChipLbl && elChipLbl.textContent !== label) {
      elChipLbl.textContent = label;
    }
    if (iconName && elChipIcon && lastChipIcon !== iconName) {
      lastChipIcon = iconName;
      elChipIcon.setAttribute('data-icon', iconName);
      const svg = getIconSvg(iconName);
      if (svg) elChipIcon.innerHTML = svg;
    }
  }

  function setMeter(score, level, state) {
    if (!elMeterFill) return;
    const pct = clamp(Math.round(score), 0, 100);
    elMeterFill.style.width = pct + '%';

    let bg = 'linear-gradient(90deg, #6EE7B7, #34D399)'; // mint
    if (state === 'off') {
      bg = '#94A3B8';
    } else if (state === 'calibrating') {
      bg = 'linear-gradient(90deg, #93C5FD, #60A5FA)';
    } else if (level >= 3 || state === 'drowsy') {
      bg = 'linear-gradient(90deg, #F87171, #EF4444)'; // đỏ
    } else if (level === 2) {
      bg = 'linear-gradient(90deg, #FB923C, #EF4444)'; // cam đậm -> đỏ
    } else if (level === 1 || state === 'yawn' || state === 'noface') {
      bg = 'linear-gradient(90deg, #FDBA74, #FB923C)'; // peach
    }
    elMeterFill.style.background = bg;
  }

  function updateUI(state, level, sec, score, customText) {
    let text = customText || '';
    if (!text) {
      switch (state) {
        case 'focused':
          text = 'Đang tập trung • ' + Math.round(score) + '%';
          break;
        case 'glance':
          text = 'Liếc nhìn';
          break;
        case 'distracted':
          text = 'Lơ là ' + Math.max(1, Math.round(sec)) + 's' + (level >= 3 ? ' — cảnh báo mạnh!' : level === 2 ? ' — chuông cảnh báo' : level === 1 ? ' — chớp nhắc' : '');
          break;
        case 'drowsy':
          text = level >= 3 ? 'Buồn ngủ nặng!' : 'Có dấu hiệu buồn ngủ';
          break;
        case 'yawn':
          text = 'Đang ngáp';
          break;
        case 'noface':
          text = 'Không thấy mặt';
          break;
        case 'calibrating':
          text = 'Hiệu chỉnh…';
          break;
        default:
          text = 'Mắt thần đang tắt';
          break;
      }
    }
    setStateText(text);
    setMeter(state === 'off' ? 0 : score, level, state);

    // Chip thanh trạng thái: focused | warn | danger | off
    if (state === 'off') {
      setChip('off', 'Tắt', 'eye-off');
    } else if (state === 'calibrating') {
      setChip('warn', 'Chỉnh', 'camera');
    } else if (state === 'drowsy') {
      setChip('danger', 'Buồn ngủ', 'eye');
    } else if (state === 'yawn') {
      setChip('warn', 'Buồn ngủ', 'eye');
    } else if (state === 'noface') {
      setChip(level >= 2 ? 'danger' : 'warn', 'Lơ là', 'eye');
    } else if (state === 'distracted') {
      setChip(level >= 2 ? 'danger' : (level === 1 ? 'warn' : 'focused'), 'Lơ là', 'eye');
    } else {
      setChip('focused', 'Tập trung', 'eye');
    }
  }

  function clearOverlay() {
    if (!elOverlay || !elOverlayCtx || !overlayDirty) return;
    try {
      elOverlayCtx.clearRect(0, 0, elOverlay.width, elOverlay.height);
    } catch (_) { /* bỏ qua */ }
    overlayDirty = false;
  }

  function shouldDrawPreview() {
    if (!elCamPreview || !elOverlay || !elOverlayCtx || !elVideo) return false;
    const s = VF6.state || {};
    if (!s.showCam) return false;
    if (s.activeScreenId ? s.activeScreenId !== 'mochi' : (typeof s.activeScreen === 'number' && s.activeScreen !== 0)) return false;
    return true;
  }

  function updatePreviewVisibility() {
    if (!elCamPreview) return;
    const show = !!(VF6.state && VF6.state.showCam);
    if (show) {
      elCamPreview.classList.add('open');
    } else {
      elCamPreview.classList.remove('open');
      clearOverlay();
    }
  }

  // Vẽ landmark, mũi tên hướng mặt và chữ (chữ lật ngược trong canvas để CSS scaleX(-1) hiển thị xuôi)
  function drawOverlay(faceLm, matrixData, info) {
    if (!shouldDrawPreview()) {
      clearOverlay();
      return;
    }

    const vw = elVideo.videoWidth || 320;
    const vh = elVideo.videoHeight || 240;
    if (vw <= 0 || vh <= 0) return;

    if (elOverlay.width !== vw || elOverlay.height !== vh) {
      elOverlay.width = vw;
      elOverlay.height = vh;
    }

    const ctx = elOverlayCtx;
    ctx.clearRect(0, 0, vw, vh);
    overlayDirty = true;

    let accent = '#5EEAD4';
    if (info.level >= 3 || info.state === 'drowsy') {
      accent = '#EF4444';
    } else if (info.level === 2) {
      accent = '#FB923C';
    } else if (info.level === 1 || info.state === 'yawn' || info.state === 'noface') {
      accent = '#FDBA74';
    }

    if (faceLm && faceLm.length > 291) {
      // Nối nhẹ khung mặt để dễ căn chỉnh
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(faceLm[33].x * vw, faceLm[33].y * vh);
      ctx.lineTo(faceLm[263].x * vw, faceLm[263].y * vh);
      ctx.moveTo(faceLm[61].x * vw, faceLm[61].y * vh);
      ctx.lineTo(faceLm[291].x * vw, faceLm[291].y * vh);
      ctx.moveTo(faceLm[1].x * vw, faceLm[1].y * vh);
      ctx.lineTo(faceLm[152].x * vw, faceLm[152].y * vh);
      ctx.stroke();

      // Vẽ 6 điểm mốc chính
      for (let i = 0; i < KEY_LANDMARKS.length; i++) {
        const pt = faceLm[KEY_LANDMARKS[i]];
        if (!pt) continue;
        const px = pt.x * vw;
        const py = pt.y * vh;
        ctx.beginPath();
        ctx.arc(px, py, KEY_LANDMARKS[i] === 1 ? 3.5 : 2.8, 0, Math.PI * 2);
        ctx.fillStyle = accent;
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.7)';
        ctx.stroke();
      }

      // Mũi tên hướng mặt xuất phát từ mũi (index 1)
      if (matrixData && matrixData.length >= 12) {
        const nose = faceLm[1];
        const nx = nose.x * vw;
        const ny = nose.y * vh;
        const arrowLen = Math.min(vw, vh) * 0.28;
        // Vector tiến [0,0,1] sau biến đổi là cột thứ 3 (m[8], m[9], m[10]); canvas Y hướng xuống nên đảo dấu m[9]
        const tx = nx + matrixData[8] * arrowLen;
        const ty = ny - matrixData[9] * arrowLen;

        ctx.strokeStyle = accent;
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(nx, ny);
        ctx.lineTo(tx, ty);
        ctx.stroke();

        const ang = Math.atan2(ty - ny, tx - nx);
        const head = 7;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(tx - head * Math.cos(ang - 0.55), ty - head * Math.sin(ang - 0.55));
        ctx.moveTo(tx, ty);
        ctx.lineTo(tx - head * Math.cos(ang + 0.55), ty - head * Math.sin(ang + 0.55));
        ctx.stroke();
      }
      ctx.restore();
    }

    // Vẽ chữ HUD ở góc trên trái (sau khi CSS lật gương)
    const line1 = faceLm
      ? ('Y:' + (info.yaw >= 0 ? '+' : '') + Math.round(info.yaw) +
         '° P:' + (info.pitch >= 0 ? '+' : '') + Math.round(info.pitch) +
         '° E:' + info.eye.toFixed(2))
      : 'Không thấy mặt';
    const line2 = faceLm
      ? ('Δ:' + Math.round(info.dev) + '° · ' + info.fps + 'fps' + (activeDelegate ? ' · ' + activeDelegate : ''))
      : (info.fps + 'fps');

    ctx.save();
    ctx.scale(-1, 1);
    ctx.font = '600 11px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';

    const boxW = Math.min(vw - 8, Math.max(ctx.measureText(line1).width, ctx.measureText(line2).width) + 12);
    const boxH = 30;
    const drawX = -(vw - 4);
    const drawY = 4;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.58)';
    ctx.fillRect(drawX, drawY, boxW, boxH);

    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(line1, drawX + 6, drawY + 3);
    ctx.fillStyle = accent;
    ctx.fillText(line2, drawX + 6, drawY + 16);
    ctx.restore();
  }

  // --- Phát sự kiện 'attention' và cập nhật stats ---
  function emitAttention(state, level, sec, forceEmit) {
    const now = performance.now();
    const cleanSec = Math.round(Math.max(0, sec || 0) * 10) / 10;

    if (VF6.state) {
      VF6.state.attention = state;
    }

    const changed = (state !== lastEmittedState) || (level !== lastEmittedLevel);
    const shouldRepeat = (level >= 1) && (now - lastEmittedMs >= 1000);

    if (!forceEmit && !changed && !shouldRepeat) {
      return;
    }

    // Tăng bộ đếm thống kê đúng 1 lần khi bước vào level >= 2 của mỗi loại
    if (level >= 2) {
      const alreadySameSevere = (lastEmittedState === state && lastEmittedLevel >= 2);
      if (!alreadySameSevere) {
        if (state === 'distracted') {
          stats.distracted += 1;
          if (phoneDownDur >= PHONE_DOWN_TRIGGER_SEC) stats.phoneDown += 1;
        }
        else if (state === 'drowsy') {
          stats.drowsy += 1;
          if (eyeClosedDur >= MICROSLEEP_SEC) stats.microsleeps += 1;
        }
        else if (state === 'yawn') stats.yawns += 1;
      }
    }

    lastEmittedState = state;
    lastEmittedLevel = level;
    lastEmittedMs = now;

    if (VF6.bus && typeof VF6.bus.emit === 'function') {
      try {
        VF6.bus.emit('attention', { state: state, level: level, sec: cleanSec });
      } catch (err) {
        console.warn('[VF6.attention] bus.emit error:', err);
      }
    }
  }

  // --- Nạp động model MediaPipe (cache promise, tự fallback GPU -> CPU) ---
  async function createLandmarkerWithDelegate(FaceLandmarker, fileset, delegate) {
    return FaceLandmarker.createFromOptions(fileset, {
      baseOptions: {
        modelAssetPath: MODEL_ASSET_URL,
        delegate: delegate
      },
      runningMode: 'VIDEO',
      numFaces: 1,
      outputFaceBlendshapes: true,
      outputFacialTransformationMatrixes: true,
      minFaceDetectionConfidence: 0.5,
      minFacePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5
    });
  }

  function loadLandmarker(forceDelegate) {
    if (landmarker && !forceDelegate) return Promise.resolve(landmarker);
    if (landmarkerPromise && !forceDelegate) return landmarkerPromise;

    const p = (async function () {
      const vision = await import(VISION_BUNDLE_URL);
      const FilesetResolver = vision.FilesetResolver || (vision.default && vision.default.FilesetResolver);
      const FaceLandmarker = vision.FaceLandmarker || (vision.default && vision.default.FaceLandmarker);

      if (!FilesetResolver || !FaceLandmarker) {
        throw new Error('MediaPipe exports missing');
      }

      const fileset = await FilesetResolver.forVisionTasks(WASM_BASE_URL);

      if (forceDelegate === 'CPU') {
        const cpuInstance = await createLandmarkerWithDelegate(FaceLandmarker, fileset, 'CPU');
        activeDelegate = 'CPU';
        landmarker = cpuInstance;
        return cpuInstance;
      }

      try {
        const gpuInstance = await createLandmarkerWithDelegate(FaceLandmarker, fileset, 'GPU');
        activeDelegate = 'GPU';
        landmarker = gpuInstance;
        return gpuInstance;
      } catch (gpuErr) {
        console.warn('[VF6.attention] GPU delegate failed, switching to CPU:', gpuErr);
        const cpuInstance = await createLandmarkerWithDelegate(FaceLandmarker, fileset, 'CPU');
        activeDelegate = 'CPU';
        landmarker = cpuInstance;
        return cpuInstance;
      }
    })();

    landmarkerPromise = p;
    p.catch(function () {
      if (landmarkerPromise === p) {
        landmarkerPromise = null;
      }
    });
    return p;
  }

  function tryRuntimeCpuFallback() {
    if (fallbackToCpuTried || activeDelegate === 'CPU' || destroyed) return;
    fallbackToCpuTried = true;
    const oldLm = landmarker;
    loadLandmarker('CPU').then(function () {
      runtimeInferErrors = 0;
      if (oldLm && oldLm !== landmarker && typeof oldLm.close === 'function') {
        try { oldLm.close(); } catch (_) { /* bỏ qua */ }
      }
    }).catch(function (err) {
      console.warn('[VF6.attention] Runtime CPU fallback failed:', err);
    });
  }

  // --- Camera helpers ---
  function bindTrackEvents(mediaStream) {
    if (!mediaStream || !mediaStream.getVideoTracks) return;
    const tracks = mediaStream.getVideoTracks();
    for (let i = 0; i < tracks.length; i++) {
      tracks[i].onended = function () {
        if (!running || document.hidden || destroyed) return;
        clearTimeout(trackReacquireTimer);
        trackReacquireTimer = setTimeout(function () {
          if (running && !document.hidden && !destroyed) {
            reacquireCamera();
          }
        }, 300);
      };
    }
  }

  async function attachStreamToVideo(mediaStream) {
    stream = mediaStream;
    bindTrackEvents(mediaStream);

    if (!elVideo) cacheDom();
    if (!elVideo) throw new Error('Missing #attn-video element');

    elVideo.playsInline = true;
    elVideo.muted = true;
    elVideo.autoplay = true;
    elVideo.setAttribute('playsinline', '');
    elVideo.setAttribute('webkit-playsinline', '');
    elVideo.setAttribute('muted', '');
    elVideo.srcObject = mediaStream;
    lastVideoTime = -1;

    await elVideo.play();
  }

  function teardownStream() {
    clearTimeout(loopTimer);
    loopTimer = null;
    clearTimeout(trackReacquireTimer);
    trackReacquireTimer = null;

    if (calState.timer) {
      clearTimeout(calState.timer);
      calState.timer = null;
    }
    calState.active = false;

    if (stream) {
      stopStream(stream);
      stream = null;
    }
    if (elVideo) {
      try {
        elVideo.pause();
        elVideo.srcObject = null;
        elVideo.load();
      } catch (_) { /* bỏ qua */ }
    }
    clearOverlay();
  }

  async function reacquireCamera() {
    if (!running || destroyed || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
    const myGen = runGen;
    try {
      const nextStream = await getCameraStream();
      if (myGen !== runGen || !running || destroyed) {
        stopStream(nextStream);
        return;
      }
      if (stream) stopStream(stream);
      await attachStreamToVideo(nextStream);
      lastTickMs = performance.now();
      resetTransientTimers();
      scheduleNextTick(80);
    } catch (err) {
      console.warn('[VF6.attention] Camera reacquire failed:', err);
      if (myGen === runGen) {
        running = false;
        teardownStream();
        syncToggleBtn(false);
        emitAttention('off', 0, 0, true);
        updateUI('off', 0, 0, 0, 'Chưa cấp quyền camera');
      }
    }
  }

  // --- Reset bộ đếm runtime ---
  function resetTransientTimers() {
    eyeClosedDur = 0;
    distractDur = 0;
    focusedRecoveryFrames = 0;
    yawnDur = 0;
    nofaceDur = 0;
  }

  function resetRuntimeCounters() {
    resetTransientTimers();
    lastVideoTime = -1;
    lastTickMs = performance.now();
    hasSmoothedPose = false;
    hasSmoothedEye = false;
    rawEyeClosed = 0;
    sEyeClosed = 0;
    sFocusScore = 100;
    perclosWindow = [];
    blinkEvents = [];
    wasEyeClosed = false;
    eyeClosedHyst = false;
    perclosClosedHyst = false;
    poorQualityDur = 0;
    lastQuality = 0;
    lastQualityGate = 'poor';
    eyeCloseStartMs = 0;
    pitchHistory = [];
    nodLatchUntil = 0;
    phoneDownDur = 0;
    lastMetrics = { perclos: 0, blinkRate: 0, gaze: '--', quality: 0, score: 100 };
    updateStatsDom();
    autoSamples = [];
    bootSamples = [];
    bootStartMs = 0;
    tempBaseline = null;
    lastAutoBlendMs = performance.now();
    yawnLatchUntil = 0;
    runtimeInferErrors = 0;
  }

  // --- Hiệu chỉnh ---
  function finishCalibration() {
    if (calState.timer) {
      clearTimeout(calState.timer);
      calState.timer = null;
    }
    const yaws = calState.yaws;
    const pitches = calState.pitches;
    calState.active = false;
    calState.yaws = [];
    calState.pitches = [];

    if (!running) return;

    if (yaws.length >= 8 && pitches.length >= 8) {
      baseline = {
        yaw: median(yaws),
        pitch: median(pitches),
        ts: Date.now()
      };
      saveBaseline(baseline);
      sYaw = baseline.yaw;
      sPitch = baseline.pitch;
      hasSmoothedPose = true;
      autoSamples = [];
      lastAutoBlendMs = performance.now();
      resetTransientTimers();
      sFocusScore = 100;

      if (typeof VF6.toast === 'function') VF6.toast('Đã hiệu chỉnh mắt thần');
      if (typeof VF6.sfx === 'function') VF6.sfx('chime');
    } else {
      if (typeof VF6.toast === 'function') VF6.toast('Không thấy mặt, thử lại nhé');
    }

    emitAttention('focused', 0, 0, true);
    updateUI('focused', 0, 0, sFocusScore);
  }

  function beginCalibrationSession() {
    if (calState.timer) {
      clearTimeout(calState.timer);
      calState.timer = null;
    }
    const now = performance.now();
    calState.active = true;
    calState.collectStartMs = now + 1200;
    calState.endMs = now + 4200;
    calState.yaws = [];
    calState.pitches = [];
    calState.timer = setTimeout(finishCalibration, 4250);

    emitAttention('calibrating', 0, 0, true);
    updateUI('calibrating', 0, 0, sFocusScore);

    if (typeof VF6.speak === 'function') {
      VF6.speak('Bác tài nhìn thẳng ra đường ba giây nhé!', { priority: 2, mood: 'wink' });
    }
  }

  function calibrate() {
    if (running) {
      beginCalibrationSession();
      return Promise.resolve(true);
    }
    return start({ force: true }).then(function (ok) {
      if (ok && running) {
        beginCalibrationSession();
      }
      return ok;
    }).catch(function () {
      return false;
    });
  }

  // --- Tự hiệu chỉnh & baseline tạm 5s ---
  function getActiveBaseline(rawYaw, rawPitch) {
    if (baseline) return baseline;
    if (tempBaseline) return tempBaseline;
    return { yaw: rawYaw, pitch: rawPitch };
  }

  function updateAdaptiveBaseline(nowMs, rawYaw, rawPitch, eyesClear, quality, deviation) {
    /* v6.2: chỉ học baseline khi mặt rõ và đang nhìn gần thẳng, tránh
       học phải tư thế lơ là/mặt mờ làm chuẩn rồi báo sai về sau. */
    var learnable = eyesClear && (typeof quality !== 'number' || quality >= 55) &&
      (typeof deviation !== 'number' || deviation < 14);
    // Tạm dùng trung vị 5s đầu khi chưa có baseline nào
    if (!baseline) {
      if (bootStartMs === 0) bootStartMs = nowMs;
      if (nowMs - bootStartMs <= BOOT_WINDOW_MS && (typeof quality !== 'number' || quality >= 45)) {
        bootSamples.push({ yaw: rawYaw, pitch: rawPitch });
        if (bootSamples.length >= 3) {
          tempBaseline = {
            yaw: median(bootSamples.map(function (s) { return s.yaw; })),
            pitch: median(bootSamples.map(function (s) { return s.pitch; }))
          };
        }
      }
    }

    // Tự hiệu chỉnh chỉ khi xe chạy > 15 km/h (hoặc demo) & mắt mở
    const speed = (VF6.state && typeof VF6.state.speedKmh === 'number') ? VF6.state.speedKmh : 0;
    const isDemo = !!(VF6.state && VF6.state.demo);
    if ((speed > 15 || isDemo) && learnable) {
      autoSamples.push({ t: nowMs, yaw: rawYaw, pitch: rawPitch });
    }

    // Loại bỏ mẫu cũ hơn 90s
    const cutoff = nowMs - AUTO_WINDOW_MS;
    while (autoSamples.length > 0 && autoSamples[0].t < cutoff) {
      autoSamples.shift();
    }

    if (!baseline) {
      if (autoSamples.length >= AUTO_MIN_SAMPLES_INIT) {
        baseline = {
          yaw: median(autoSamples.map(function (s) { return s.yaw; })),
          pitch: median(autoSamples.map(function (s) { return s.pitch; })),
          ts: Date.now()
        };
        saveBaseline(baseline);
        lastAutoBlendMs = nowMs;
      }
    } else if (nowMs - lastAutoBlendMs >= AUTO_BLEND_INTERVAL_MS) {
      lastAutoBlendMs = nowMs;
      if (autoSamples.length >= AUTO_MIN_SAMPLES_BLEND) {
        const medYaw = median(autoSamples.map(function (s) { return s.yaw; }));
        const medPitch = median(autoSamples.map(function (s) { return s.pitch; }));
        baseline.yaw = baseline.yaw * (1 - AUTO_BLEND_WEIGHT) + medYaw * AUTO_BLEND_WEIGHT;
        baseline.pitch = baseline.pitch * (1 - AUTO_BLEND_WEIGHT) + medPitch * AUTO_BLEND_WEIGHT;
        baseline.ts = Date.now();
        saveBaseline(baseline);
      }
    }
  }

  // --- Tính PERCLOS trong 60s gần nhất (trọng số theo thời gian thực dt) ---
  function updatePerclos(nowMs, dtSec, isClosed) {
    perclosWindow.push({
      t: nowMs,
      dt: dtSec,
      closed: isClosed ? 1 : 0
    });

    const cutoff = nowMs - PERCLOS_WINDOW_MS;
    while (perclosWindow.length > 0 && perclosWindow[0].t < cutoff) {
      perclosWindow.shift();
    }

    let totalDt = 0;
    let closedDt = 0;
    for (let i = 0; i < perclosWindow.length; i++) {
      const e = perclosWindow[i];
      totalDt += e.dt;
      if (e.closed) closedDt += e.dt;
    }

    if (totalDt < PERCLOS_MIN_OBSERVED_SEC) return 0;
    return closedDt / totalDt;
  }

  // --- Chọn FPS thích ứng (pin / nhiệt độ iPhone) ---
  function getTargetFps() {
    if (calState.active) return 10;
    /* v6.2: chạy thật 10fps (12 khi mắt đang nhắm/mặt kém để bắt kịp
       microsleep), đứng yên 5fps cho mát máy; nhiệt vẫn thắng tất cả. */
    let base = isFastFpsMode() ? 10 : 5;
    if (isFastFpsMode() && (eyeClosedHyst || lastQualityGate !== 'good')) base = 12;
    /* v6.3 đêm: tăng sáng tốn CPU nên hạ trần FPS, trừ khi mắt đang nhắm */
    if (nightActive && !eyeClosedHyst) base = Math.min(base, 8);
    if (thermalThrottleLevel >= 2) return 2;
    if (thermalThrottleLevel === 1) return Math.min(base, 4);
    return base;
  }

  function updateThermalStats(inferMs) {
    inferSamples += 1;
    if (inferSamples === 1) {
      avgInferMs = inferMs;
    } else {
      avgInferMs = avgInferMs * 0.8 + inferMs * 0.2;
    }

    if (inferSamples >= 5 && avgInferMs > 60) {
      fastInferStreak = 0;
      if (thermalThrottleLevel < 2) {
        thermalThrottleLevel += 1;
        avgInferMs = inferMs; // tránh nhảy cấp liền 2 nấc ngay 1 tick
        inferSamples = 2;
      }
    } else if (avgInferMs < 42 && thermalThrottleLevel > 0) {
      fastInferStreak += 1;
      if (fastInferStreak >= 16) {
        thermalThrottleLevel -= 1;
        fastInferStreak = 0;
      }
    } else {
      fastInferStreak = 0;
    }
  }

  // --- Vòng lặp phân tích (setTimeout, không rAF) ---
  function scheduleNextTick(delayMs) {
    clearTimeout(loopTimer);
    loopTimer = null;
    if (!running || document.hidden || destroyed) return;
    loopTimer = setTimeout(analysisTick, Math.max(16, delayMs));
  }

  function analysisTick() {
    loopTimer = null;
    if (!running || document.hidden || destroyed) return;

    const tickStart = performance.now();
    const targetFps = getTargetFps();
    const intervalMs = 1000 / targetFps;

    // Kiểm tra camera còn sống
    const track = stream && stream.getVideoTracks ? stream.getVideoTracks()[0] : null;
    if (!track || track.readyState === 'ended') {
      reacquireCamera();
      return;
    }

    if (!landmarker || !elVideo || elVideo.readyState < 2 || elVideo.videoWidth === 0 || elVideo.videoHeight === 0) {
      scheduleNextTick(intervalMs);
      return;
    }

    const vTime = elVideo.currentTime;
    if (vTime === lastVideoTime) {
      scheduleNextTick(Math.max(40, intervalMs * 0.6));
      return;
    }
    lastVideoTime = vTime;

    const dtSec = clamp((tickStart - lastTickMs) / 1000, 0.01, 0.5);
    lastTickMs = tickStart;

    // MediaPipe yêu cầu timestamp tăng nghiêm ngặt
    const detectTs = tickStart <= lastDetectTs ? lastDetectTs + 0.5 : tickStart;
    lastDetectTs = detectTs;

    let result = null;
    try {
      const t0 = performance.now();
      result = landmarker.detectForVideo(detectSource(tickStart), detectTs);
      const inferMs = performance.now() - t0;
      updateThermalStats(inferMs);
      runtimeInferErrors = 0;
    } catch (err) {
      runtimeInferErrors += 1;
      console.warn('[VF6.attention] detectForVideo error:', err);
      if (runtimeInferErrors >= 5) {
        tryRuntimeCpuFallback();
      }
      scheduleNextTick(intervalMs);
      return;
    }

    try {
      processResult(result, tickStart, dtSec, targetFps);
    } catch (procErr) {
      console.warn('[VF6.attention] processResult error:', procErr);
    }

    const elapsed = performance.now() - tickStart;
    scheduleNextTick(intervalMs - elapsed);
  }

  function processResult(result, nowMs, dtSec, targetFps) {
    const landmarks = result && result.faceLandmarks;
    const hasFace = !!(landmarks && landmarks.length > 0 && landmarks[0].length > 0);
    const faceLm = hasFace ? landmarks[0] : null;
    const matrixObj = result && result.facialTransformationMatrixes && result.facialTransformationMatrixes[0];
    const matrixData = (matrixObj && matrixObj.data && matrixObj.data.length >= 16) ? matrixObj.data : null;

    if (!hasFace) {
      nofaceDur += dtSec;
      eyeClosedDur = 0;
      yawnDur = 0;
      distractDur = 0;
      focusedRecoveryFrames = 0;

      if (nofaceDur >= 1.0) {
        hasSmoothedPose = false;
        hasSmoothedEye = false;
      }

      if (calState.active) {
        drawOverlay(null, null, { state: 'calibrating', level: 0, fps: targetFps });
        return;
      }

      const cfgNF = attnSettings();
      let state = 'focused';
      let level = 0;
      let sec = 0;
      let rawScore = sFocusScore;

      if (cfgNF.focusOn && nofaceDur >= Math.min(NOFACE_ALERT_SEC, cfgNF.flashSec)) {
        /* Mất mặt lâu = lơ là: leo thang 3s chớp / 5s chuông / 10s mạnh,
           không còn phụ thuộc xe có đang chạy hay không. */
        state = 'noface';
        level = Math.max(1, focusLevelFor(nofaceDur, cfgNF));
        sec = nofaceDur;
        rawScore = 0;
      } else {
        rawScore = Math.max(0, sFocusScore - dtSec * 15);
      }
      lastQuality = 0; lastQualityGate = 'poor';
      lastMetrics = { perclos: lastMetrics.perclos || 0, blinkRate: lastMetrics.blinkRate || 0,
        gaze: 'Không thấy mặt', quality: 0, confidence: 0, qualityGate: 'poor',
        camWidth: elVideo ? elVideo.videoWidth : 0, camHeight: elVideo ? elVideo.videoHeight : 0,
        fps: targetFps, delegate: activeDelegate, score: Math.round(sFocusScore) };
      stats.metrics = lastMetrics;

      sFocusScore = sFocusScore + EMA_SCORE_ALPHA * (rawScore - sFocusScore);
      publishGaze(0, 0, false, nowMs);
      emitAttention(state, level, sec, false);
      updateUI(state, level, sec, sFocusScore);
      drawOverlay(null, null, { state: state, level: level, fps: targetFps });
      return;
    }

    // Có khuôn mặt
    nofaceDur = 0;

    // 1) Blendshapes
    const bs = extractBlendshapes(result.faceBlendshapes);
    rawEyeClosed = bs.eyeClosedRaw;
    const P62 = pure62();
    if (!hasSmoothedEye) {
      sEyeClosed = rawEyeClosed;
      hasSmoothedEye = true;
    } else {
      /* EMA theo thời gian thực (tau 70ms: bắt chớp mắt nhanh nhưng
         không giật theo 1 frame nhiễu) + chặn nhảy outlier. */
      const cappedEye = P62 ? P62.clampDelta(sEyeClosed, rawEyeClosed, 0.62) : rawEyeClosed;
      const alphaEye = P62 ? P62.emaAlpha(dtSec, 0.07) : EMA_EYE_ALPHA;
      sEyeClosed = sEyeClosed + alphaEye * (cappedEye - sEyeClosed);
    }

    // 2) Pose (yaw, pitch, roll)
    let rawYaw = hasSmoothedPose ? sYaw : 0;
    let rawPitch = hasSmoothedPose ? sPitch : 0;
    let rawRoll = hasSmoothedPose ? sRoll : 0;

    if (matrixData) {
      const euler = matrixToEuler(matrixData);
      rawYaw = euler.yaw;
      rawPitch = euler.pitch;
      rawRoll = euler.roll;
    }

    if (!hasSmoothedPose) {
      sYaw = rawYaw;
      sPitch = rawPitch;
      sRoll = rawRoll;
      hasSmoothedPose = true;
    } else {
      /* Chặn outlier pose (đầu thật không quay >~70 độ/giây) rồi EMA
         theo thời gian thực tau 160ms: mượt như nhau ở mọi fps. */
      const maxPoseDelta = 70 * dtSec + 4;
      const cYaw = P62 ? P62.clampDelta(sYaw, rawYaw, maxPoseDelta) : rawYaw;
      const cPitch = P62 ? P62.clampDelta(sPitch, rawPitch, maxPoseDelta) : rawPitch;
      const cRoll = P62 ? P62.clampDelta(sRoll, rawRoll, maxPoseDelta) : rawRoll;
      const alphaPose = P62 ? P62.emaAlpha(dtSec, 0.16) : EMA_POSE_ALPHA;
      sYaw = sYaw + alphaPose * (cYaw - sYaw);
      sPitch = sPitch + alphaPose * (cPitch - sPitch);
      sRoll = sRoll + alphaPose * (cRoll - sRoll);
    }

    // Nếu đang hiệu chỉnh thủ công thì chỉ thu thập mẫu trong [collectStartMs, endMs]
    if (calState.active) {
      if (matrixData && nowMs >= calState.collectStartMs && nowMs <= calState.endMs) {
        calState.yaws.push(rawYaw);
        calState.pitches.push(rawPitch);
      }
      publishGaze(clamp(sYaw / 30, -1, 1), clamp(-sPitch / 24, -1, 1), true, nowMs);
      drawOverlay(faceLm, matrixData, {
        state: 'calibrating',
        level: 0,
        yaw: sYaw,
        pitch: sPitch,
        eye: sEyeClosed,
        dev: 0,
        fps: targetFps
      });
      return;
    }

    // 3) Baseline hiện hành + độ lệch hướng nhìn
    const eyesClearForCal = (rawEyeClosed < 0.35 && sEyeClosed < 0.35);
    const base = getActiveBaseline(rawYaw, rawPitch);
    const th = getThresholds();
    const dYaw = sYaw - base.yaw;
    const dPitch = sPitch - base.pitch;

    /* 3b) Chất lượng khuôn mặt + quality gating (v6.2): mặt quá nhỏ,
       lệch tâm, góc đầu cực đoan hoặc chớp mắt bất đối xứng thì hạ độ
       tin cậy và không kết luận vội từ dữ liệu kém. */
    let faceQuality = 0;
    try {
      let minX = 1, maxX = 0, minY = 1, maxY = 0;
      for (let i = 0; i < faceLm.length; i += 12) {
        const pt = faceLm[i];
        if (!pt) continue;
        minX = Math.min(minX, pt.x); maxX = Math.max(maxX, pt.x);
        minY = Math.min(minY, pt.y); maxY = Math.max(maxY, pt.y);
      }
      const area = Math.max(0, maxX - minX) * Math.max(0, maxY - minY);
      const centerDist = Math.hypot(((minX + maxX) / 2) - 0.5, ((minY + maxY) / 2) - 0.5);
      faceQuality = P62 ? P62.faceQualityScore({
        area: area, centerDist: centerDist, yawDev: dYaw, pitchDev: dPitch,
        blinkAsym: Math.abs((bs.blinkL || 0) - (bs.blinkR || 0))
      }) : Math.round(clamp((area / 0.16) * 72 + (1 - clamp(centerDist / 0.42, 0, 1)) * 28, 0, 100));
    } catch (_) {}
    lastQuality = faceQuality;
    /* v6.3: độ tin cậy hiển thị/gating đã trừ điểm tối minh bạch */
    const nightApiNow = nightApi();
    const displayQuality = nightApiNow && nightApiNow.confidence
      ? nightApiNow.confidence(faceQuality, nightLum, nightActive) : faceQuality;
    lastQualityGate = P62 ? P62.qualityGate(displayQuality) : (displayQuality >= 55 ? 'good' : (displayQuality >= 35 ? 'fair' : 'poor'));
    const qualityWeight = lastQualityGate === 'good' ? 1 : (lastQualityGate === 'fair' ? 0.5 : 0);
    if (lastQualityGate === 'poor') poorQualityDur += dtSec; else poorQualityDur = 0;

    if (matrixData) {
      const devForCal = Math.sqrt(dYaw * dYaw + (dPitch * 1.2) * (dPitch * 1.2));
      updateAdaptiveBaseline(nowMs, rawYaw, rawPitch, eyesClearForCal, faceQuality, devForCal);
    }
    publishGaze(
      clamp(dYaw / 28 + (bs.eyeGazeX || 0) * 0.55, -1, 1),
      clamp(-dPitch / 22 + (bs.eyeGazeY || 0) * 0.55, -1, 1),
      true, nowMs
    );
    let deviation = Math.sqrt(dYaw * dYaw + (dPitch * 1.2) * (dPitch * 1.2));
    if (bs.maxEyeLook > 0.6) {
      deviation += 10;
    }

    const isDeviated = deviation >= th.dev;
    const isLookingDown = isDeviated && (dPitch <= -(th.dev * 0.5));
    const effT1 = isLookingDown ? (th.t1 * 0.8) : th.t1;

    // 5) Theo dõi thời lượng từng hành vi
    const moving = isVehicleMoving();

    /* Mắt nhắm & PERCLOS với hysteresis 2 ngưỡng + quality gating:
       mặt rõ (good) tính đủ thời gian, mặt vừa (fair) tính nửa, mặt
       kém (poor) không tích lũy kết luận buồn ngủ từ dữ liệu nhiễu. */
    eyeClosedHyst = P62 ? P62.hysteresis(eyeClosedHyst, sEyeClosed, 0.58, 0.40)
      : sEyeClosed > EYE_DROWSY_THRESHOLD;
    perclosClosedHyst = P62 ? P62.hysteresis(perclosClosedHyst, sEyeClosed, 0.52, 0.38)
      : sEyeClosed > PERCLOS_EYE_THRESHOLD;
    if (eyeClosedHyst && qualityWeight > 0) {
      eyeClosedDur += dtSec * qualityWeight;
    } else if (!eyeClosedHyst) {
      eyeClosedDur = 0;
    }
    const perclos = updatePerclos(nowMs, dtSec * qualityWeight, perclosClosedHyst && qualityWeight > 0);

    // --- Chớp mắt, gật đầu, cúi nhìn điện thoại ---
    const eyeClosedNow = eyeClosedHyst && qualityWeight > 0;
    if (eyeClosedNow && !wasEyeClosed) eyeCloseStartMs = nowMs;
    if (!eyeClosedNow && wasEyeClosed) {
      const blinkDur = (nowMs - eyeCloseStartMs) / 1000;
      if (blinkDur >= 0.05 && blinkDur <= 0.45) blinkEvents.push(nowMs);
    }
    wasEyeClosed = eyeClosedNow;
    blinkEvents = blinkEvents.filter(function (t) { return nowMs - t <= 60000; });
    const blinkRate = blinkEvents.length;

    pitchHistory.push({ t: nowMs, pitch: sPitch });
    pitchHistory = pitchHistory.filter(function (x) { return nowMs - x.t <= 2600; });
    let pitchMin = Infinity, pitchMax = -Infinity;
    pitchHistory.forEach(function (x) { pitchMin = Math.min(pitchMin, x.pitch); pitchMax = Math.max(pitchMax, x.pitch); });
    if (pitchHistory.length > 8 && pitchMax - pitchMin >= HEAD_NOD_RANGE_DEG && eyeClosedDur >= 0.25 && nowMs >= nodLatchUntil) {
      nodLatchUntil = nowMs + 8000;
      stats.headNods += 1;
    }
    const isHeadNodding = nowMs < nodLatchUntil;

    const isPhoneDownPose = dPitch <= -PHONE_DOWN_PITCH_DEG || (dPitch <= -11 && (bs.eyeLookDown || 0) > 0.55);
    if (isPhoneDownPose && qualityWeight > 0) phoneDownDur += dtSec * qualityWeight;
    else if (!isPhoneDownPose) phoneDownDur = 0;

    const gazeLabel = isPhoneDownPose ? 'Cúi xuống' : (Math.abs(dYaw) > Math.abs(dPitch) && Math.abs(dYaw) > 12 ? (dYaw > 0 ? 'Lệch phải' : 'Lệch trái') : (dPitch > 12 ? 'Ngẩng lên' : 'Thẳng'));
    lastMetrics = { perclos: perclos, blinkRate: blinkRate, gaze: gazeLabel, quality: displayQuality,
      confidence: displayQuality, qualityGate: lastQualityGate,
      night: nightActive, luminance: nightLum,
      camWidth: elVideo ? elVideo.videoWidth : 0, camHeight: elVideo ? elVideo.videoHeight : 0,
      fps: targetFps, delegate: activeDelegate, score: Math.round(sFocusScore) };
    updateStatsDom();

    // Ngáp (chỉ kết luận khi mặt đủ rõ)
    if (bs.jawOpen > YAWN_JAW_THRESHOLD && qualityWeight > 0) {
      yawnDur += dtSec * qualityWeight;
      if (yawnDur >= YAWN_HOLD_TRIGGER_SEC && nowMs >= yawnCooldownUntil) {
        yawnCooldownUntil = nowMs + YAWN_COOLDOWN_MS;
        yawnLatchUntil = nowMs + YAWN_DISPLAY_LATCH_MS;
      }
    } else {
      yawnDur = 0;
    }
    const isYawning = nowMs < yawnLatchUntil;

    // Lơ là / liếc nhìn (trễ 2 frame khi quay lại; mặt kém không tích lũy)
    if (isDeviated && qualityWeight > 0) {
      distractDur += dtSec * qualityWeight;
      focusedRecoveryFrames = 0;
    } else if (deviation < th.dev - 2) {
      focusedRecoveryFrames += 1;
      if (focusedRecoveryFrames >= 2) {
        distractDur = 0;
      }
    }

    // 6) Phân loại v6 — 2 chế độ độc lập:
    //    Cảnh báo buồn ngủ (drowsy/yawn) và Tập trung (lơ là/mất mặt/cúi điện thoại).
    //    Chế độ nào tắt thì nhóm cảnh báo đó không phát. Thang lơ là leo thang
    //    theo thời gian liên tục (mặc định 3s chớp, 5s chuông, >10s mạnh) và
    //    KHÔNG còn bị chặn khi xe đứng yên/GPS chưa có tốc độ — đó là một
    //    nguyên nhân khiến lơ là 20s trước đây không cảnh báo.
    const cfg = attnSettings();
    const dth = drowsyThresholds();
    let state = 'focused';
    let level = 0;
    let sec = 0;

    const severeDrowsy = eyeClosedDur >= dth.microsleepSec ||
      (eyeClosedDur >= dth.drowsyDur && eyeClosedDur >= BLINK_IGNORE_SEC);
    if (cfg.drowsyOn && severeDrowsy) {
      state = 'drowsy';
      level = 3;
      sec = eyeClosedDur;
    } else if (cfg.drowsyOn && isHeadNodding) {
      state = 'drowsy';
      level = 2;
      sec = Math.max(eyeClosedDur, 1);
    } else if (cfg.drowsyOn && perclos > dth.perclosRatio) {
      state = 'drowsy';
      level = 2;
      sec = perclos * 60;
    } else if (cfg.drowsyOn && isYawning) {
      state = 'yawn';
      level = 2;
      sec = Math.max(yawnDur, YAWN_HOLD_TRIGGER_SEC);
    } else if (cfg.focusOn && poorQualityDur >= Math.min(NOFACE_ALERT_SEC, cfg.flashSec)) {
      /* Mặt quá mờ/nhỏ kéo dài: app không canh được, cảnh báo như mất
         mặt theo thang lơ là để bác tài chỉnh máy/ánh sáng khi dừng. */
      state = 'noface';
      sec = poorQualityDur;
      level = Math.max(1, focusLevelFor(poorQualityDur, cfg));
    } else if (cfg.focusOn && phoneDownDur >= PHONE_DOWN_TRIGGER_SEC) {
      state = 'distracted';
      sec = Math.max(phoneDownDur, distractDur);
      level = Math.max(1, focusLevelFor(sec, cfg));
      if (sec < cfg.flashSec) level = 1;
    } else if (cfg.focusOn && distractDur >= Math.min(effT1, cfg.flashSec)) {
      state = 'distracted';
      sec = distractDur;
      level = focusLevelFor(distractDur, cfg);
      if (level === 0 && distractDur >= effT1) level = 0; // chưa tới mốc chớp: chỉ hiển thị
    } else if (cfg.focusOn && isDeviated) {
      state = 'glance';
      level = 0;
      sec = distractDur;
    } else {
      state = 'focused';
      level = 0;
      sec = 0;
    }
    lastMetrics.focusSec = state === 'distracted' ? Math.round(sec * 10) / 10 : 0;
    lastMetrics.focusOn = cfg.focusOn;
    lastMetrics.drowsyOn = cfg.drowsyOn;

    // 7) Điểm tập trung 0-100 (làm mượt)
    let rawScore = 100;
    rawScore -= clamp((deviation / (th.dev * 1.45)) * 55, 0, 65);
    rawScore -= clamp(Math.max(0, sEyeClosed - 0.15) * 90, 0, 70);
    if (state === 'drowsy' && level >= 3) rawScore = Math.min(rawScore, 10);
    else if (state === 'drowsy') rawScore = Math.min(rawScore, 28);
    else if (state === 'yawn') rawScore = Math.min(rawScore, 45);
    else if (state === 'distracted' && level >= 2) rawScore = Math.min(rawScore, 30);
    rawScore = clamp(rawScore, 0, 100);
    rawScore -= clamp(perclos * 55, 0, 24);
    if (blinkRate > 0 && (blinkRate < 7 || blinkRate > 32)) rawScore -= 7;
    if (phoneDownDur > 0.4) rawScore -= clamp(phoneDownDur * 9, 0, 24);
    if (faceQuality < 55) rawScore -= clamp((55 - faceQuality) * 0.28, 0, 14);
    rawScore = clamp(rawScore, 0, 100);
    const alphaScore = P62 ? P62.emaAlpha(dtSec, 0.45) : EMA_SCORE_ALPHA;
    sFocusScore = sFocusScore + alphaScore * (rawScore - sFocusScore);
    lastMetrics.score = Math.round(sFocusScore);

    // 8) Phát sự kiện & cập nhật giao diện
    emitAttention(state, level, sec, false);
    updateUI(state, level, sec, sFocusScore);
    drawOverlay(faceLm, matrixData, {
      state: state,
      level: level,
      yaw: sYaw,
      pitch: sPitch,
      eye: sEyeClosed,
      dev: deviation,
      fps: targetFps
    });
  }

  // --- API công khai ---
  function start(opts) {
    const force = !!(opts && opts.force);

    if (!force && safeGetLS(LS_ATTN_ON) === '0') {
      syncToggleBtn(false);
      emitAttention('off', 0, 0, true);
      updateUI('off', 0, 0, 0, 'Mắt thần đang tắt');
      return Promise.resolve(false);
    }

    if (running) return Promise.resolve(true);
    if (startingPromise) return startingPromise;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      syncToggleBtn(false);
      emitAttention('off', 0, 0, true);
      updateUI('off', 0, 0, 0, 'Chưa cấp quyền camera');
      return Promise.reject(new Error('Camera API not available'));
    }

    // QUAN TRỌNG (Safari iOS): gọi getUserMedia ĐỒNG BỘ ngay đầu hàm trước mọi await
    let camPromise;
    try {
      camPromise = getCameraStream();
    } catch (syncCamErr) {
      syncToggleBtn(false);
      emitAttention('off', 0, 0, true);
      updateUI('off', 0, 0, 0, 'Chưa cấp quyền camera');
      return Promise.reject(syncCamErr);
    }

    const myGen = ++runGen;
    waitingOnline = false;
    syncToggleBtn(true);
    setStateText('Đang nạp AI mắt thần…');

    // Nạp model song song với xin quyền camera (bắt lỗi nội bộ để tránh unhandled rejection)
    const modelPromise = loadLandmarker().catch(function (err) {
      return { __loadError: err };
    });

    startingPromise = (async function () {
      let camStream = null;
      try {
        camStream = await camPromise;
      } catch (camErr) {
        if (myGen === runGen) {
          startingPromise = null;
          syncToggleBtn(false);
          if (camErr && (camErr.name === 'NotAllowedError' || camErr.name === 'PermissionDeniedError')) {
            safeSetLS(LS_ATTN_ON, '0');
          }
          emitAttention('off', 0, 0, true);
          updateUI('off', 0, 0, 0, 'Chưa cấp quyền camera');
        }
        throw camErr;
      }

      if (myGen !== runGen || destroyed) {
        stopStream(camStream);
        return false;
      }

      try {
        await attachStreamToVideo(camStream);
      } catch (vidErr) {
        stopStream(camStream);
        if (myGen === runGen) {
          startingPromise = null;
          syncToggleBtn(false);
          emitAttention('off', 0, 0, true);
          updateUI('off', 0, 0, 0, 'Chưa cấp quyền camera');
        }
        throw vidErr;
      }

      if (myGen !== runGen || destroyed) {
        teardownStream();
        return false;
      }

      safeSetLS(LS_ATTN_ON, '1');
      setStateText('Đang nạp AI mắt thần…');

      const modelRes = await modelPromise;
      if (myGen !== runGen || destroyed) {
        return false;
      }

      if (modelRes && modelRes.__loadError) {
        console.warn('[VF6.attention] Failed to load model:', modelRes.__loadError);
        startingPromise = null;
        teardownStream();
        waitingOnline = true;
        syncToggleBtn(true);
        emitAttention('off', 0, 0, true);
        updateUI(
          'off', 0, 0, 0,
          isNetworkError(modelRes.__loadError)
            ? 'Cần mạng 1 lần để tải AI mắt thần'
            : 'Cần mạng 1 lần để tải AI mắt thần'
        );
        return false;
      }

      startingPromise = null;
      running = true;
      waitingOnline = false;
      thermalThrottleLevel = 0;
      inferSamples = 0;
      avgInferMs = 0;
      fastInferStreak = 0;
      resetRuntimeCounters();
      syncToggleBtn(true);
      updatePreviewVisibility();
      emitAttention('focused', 0, 0, true);
      updateUI('focused', 0, 0, 100);
      scheduleNextTick(50);
      return true;
    })();

    return startingPromise;
  }

  function stop(opts) {
    runGen += 1;
    startingPromise = null;
    running = false;
    waitingOnline = false;
    teardownStream();
    /* v6.1 tiết kiệm pin: nghỉ tạm thì giữ nguyên lựa chọn bật của người dùng */
    if (!(opts && opts.keepPref)) safeSetLS(LS_ATTN_ON, '0');
    resetTransientTimers();
    sFocusScore = 0;
    syncToggleBtn(false);
    publishGaze(0, 0, false, Date.now());
    emitAttention('off', 0, 0, true);
    updateUI('off', 0, 0, 0, (opts && opts.keepPref) ? 'Mắt thần nghỉ tiết kiệm pin' : 'Mắt thần đang tắt');
  }

  function isRunning() {
    return running;
  }

  // --- Sự kiện hệ thống & UI ---
  function onToggleClick() {
    if (running || startingPromise || waitingOnline) {
      stop();
    } else {
      start({ force: true }).catch(function () {
        // UI và trạng thái đã được cập nhật trong start()
      });
    }
  }

  function onCalibrateClick() {
    calibrate();
  }

  function onVisibilityChange() {
    if (destroyed) return;
    if (document.hidden) {
      clearTimeout(loopTimer);
      loopTimer = null;
      if (calState.active) {
        if (calState.timer) {
          clearTimeout(calState.timer);
          calState.timer = null;
        }
        calState.active = false;
      }
      return;
    }

    if (!running) return;
    lastTickMs = performance.now();
    resetTransientTimers();

    const track = stream && stream.getVideoTracks ? stream.getVideoTracks()[0] : null;
    if (!track || track.readyState === 'ended') {
      reacquireCamera();
    } else {
      if (elVideo && elVideo.paused) {
        elVideo.play().catch(function () { /* bỏ qua */ });
      }
      scheduleNextTick(80);
    }
  }

  function onWindowOnline() {
    if (destroyed || !waitingOnline || running || startingPromise) return;
    if (safeGetLS(LS_ATTN_ON) === '0') {
      waitingOnline = false;
      return;
    }
    setStateText('Đang nạp AI mắt thần…');
    loadLandmarker().then(function () {
      if (!waitingOnline || running || startingPromise || destroyed) return;
      start({ force: false }).catch(function () {
        // Safari có thể chặn mở camera tự động khi không có cú chạm mới
        waitingOnline = false;
        syncToggleBtn(false);
        emitAttention('off', 0, 0, true);
        updateUI('off', 0, 0, 0, 'Đã tải AI — chạm bật lại');
      });
    }).catch(function () {
      if (waitingOnline) {
        setStateText('Cần mạng 1 lần để tải AI mắt thần');
      }
    });
  }

  function onPageHide() {
    // Giải phóng camera/timer nhưng giữ nguyên preference vf6_attn_on trong localStorage
    runGen += 1;
    startingPromise = null;
    running = false;
    teardownStream();
    if (landmarker && typeof landmarker.close === 'function') {
      try {
        landmarker.close();
      } catch (_) { /* bỏ qua */ }
      landmarker = null;
      landmarkerPromise = null;
    }
  }

  function bindBusEvents() {
    if (!VF6.bus || typeof VF6.bus.on !== 'function') return;

    VF6.bus.on('settings', function () {
      updatePreviewVisibility();
    });

    VF6.bus.on('screen', function () {
      if (!shouldDrawPreview()) {
        clearOverlay();
      }
    });
  }

  function init() {
    if (initialized) return;
    initialized = true;

    cacheDom();
    baseline = loadSavedBaseline();

    if (elBtnToggle) elBtnToggle.addEventListener('click', onToggleClick);
    if (elBtnCalibrate) elBtnCalibrate.addEventListener('click', onCalibrateClick);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('online', onWindowOnline);
    window.addEventListener('pagehide', onPageHide);

    bindBusEvents();
    updatePreviewVisibility();

    // Không tự gọi getUserMedia khi tải trang; khởi tạo UI ở trạng thái off
    syncToggleBtn(false);
    emitAttention('off', 0, 0, true);
    updateUI('off', 0, 0, 0, 'Mắt thần đang tắt');
  }

  // Xuất API ngay lập tức để core.js có thể gọi trong user gesture
  VF6.attention = {
    start: start,
    stop: stop,
    calibrate: calibrate,
    isRunning: isRunning,
    stats: stats,
    getGaze: function () {
      return (typeof window !== 'undefined' && window.VF6Gaze) || { x: 0, y: 0, hasFace: false, ts: 0 };
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
