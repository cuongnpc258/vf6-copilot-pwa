(function () {
  'use strict';

  const VF6 = window.VF6;
  if (!VF6) return;

  const SCENES = [
    { id: 'rain', name: 'Mưa trên kính', sound: 'rain' },
    { id: 'ocean', name: 'Biển đêm', sound: 'ocean' },
    { id: 'aurora', name: 'Cực quang', sound: 'night' },
    { id: 'firefly', name: 'Đom đóm', sound: 'night' },
    { id: 'lava', name: 'Đèn dung nham', sound: 'pad' },
    { id: 'synthwave', name: 'Đường Synthwave', sound: 'pad' },
    { id: 'spectrum', name: 'Sóng nhạc', sound: 'lofi' },
    { id: 'vinyl', name: 'Đĩa than', sound: 'lofi' },
    { id: 'forest', name: 'Rừng thông sương', sound: 'night' },
    { id: 'sunset', name: 'Hoàng hôn biển', sound: 'pad' },
    { id: 'snow', name: 'Tuyết rơi đêm', sound: 'night' },
    { id: 'galaxy', name: 'Dải ngân hà', sound: 'night' },
    { id: 'zen', name: 'Vườn Zen tĩnh tâm', sound: 'pad' },
    { id: 'focusroad', name: 'Đường đêm tập trung', sound: 'pad' },
    { id: 'city', name: 'Phố đêm neon', sound: 'lofi' },
    { id: 'coffee', name: 'Quán cà phê mưa', sound: 'rain' },
    /* v6.3: 10 chủ đề mới, âm thanh tổng hợp WebAudio offline */
    { id: 'stream', name: 'Suối trong rừng', sound: 'stream' },
    { id: 'campfire', name: 'Lửa trại đêm', sound: 'fire' },
    { id: 'windchime', name: 'Chuông gió hiên nhà', sound: 'chime' },
    { id: 'rainroof', name: 'Mưa mái tôn quê', sound: 'rain' },
    { id: 'seabreeze', name: 'Gió biển sớm', sound: 'ocean' },
    { id: 'loficafe', name: 'Lo-fi quán nhỏ', sound: 'lofi' },
    { id: 'pianonight', name: 'Piano điện đêm', sound: 'piano' },
    { id: 'alphawave', name: 'Sóng Alpha thư giãn', sound: 'alpha' },
    { id: 'cricket', name: 'Đêm côn trùng quê', sound: 'cricket' },
    { id: 'bamboowind', name: 'Gió qua rừng tre', sound: 'stream' }
  ];

  const SCENE_MAP = Object.create(null);
  for (let i = 0; i < SCENES.length; i++) {
    SCENE_MAP[SCENES[i].id] = i;
  }

  const TARGET_FPS = 30;
  const FRAME_MS = 1000 / TARGET_FPS;
  const MAX_DPR = 2;
  const AUTO_INTERVAL_MS = 180000;
  const FULL_UI_HIDE_MS = 3500;
  const CLOCK_INTERVAL_MS = 10000;
  const DOUBLE_TAP_MS = 320;
  const FFT_SIZE = 256;

  const FALLBACK_SVG = {
    volume:
      '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path></svg>',
    mute:
      '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>',
    mic:
      '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path><path d="M19 10v2a7 7 0 0 1-14 0v-2"></path><line x1="12" y1="19" x2="12" y2="23"></line><line x1="8" y1="23" x2="16" y2="23"></line></svg>',
    micOff:
      '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="1" y1="1" x2="23" y2="23"></line><path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6"></path><path d="M17 16.95A7 7 0 0 1 5 12v-2m14 0v2a7 7 0 0 1-.11 1.23"></path><line x1="12" y1="19" x2="12" y2="23"></line><line x1="8" y1="23" x2="16" y2="23"></line></svg>'
  };

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function toast(msg) {
    if (VF6 && typeof VF6.toast === 'function') {
      try {
        VF6.toast(msg);
      } catch (e) {}
    }
  }

  function emitEvent(name, payload) {
    if (VF6.bus && typeof VF6.bus.emit === 'function') {
      try {
        VF6.bus.emit(name, payload);
      } catch (e) {}
    }
  }

  function getIcon(names, fallbackKey) {
    if (VF6 && typeof VF6.svgIcon === 'function') {
      for (let i = 0; i < names.length; i++) {
        try {
          const markup = VF6.svgIcon(names[i]);
          if (typeof markup === 'string' && markup.trim()) return markup;
        } catch (e) {}
      }
    }
    return FALLBACK_SVG[fallbackKey] || '';
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  }

  function isInteractive(el) {
    return !!(
      el &&
      typeof el.closest === 'function' &&
      el.closest('button, input, select, textarea, a, label')
    );
  }

  function createOffscreen(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  // ---- Shared DOM refs ----
  const dom = {};
  function cacheDom() {
    dom.scr = document.getElementById('scr-2');
    dom.canvas = document.getElementById('chill-canvas');
    dom.sceneName = document.getElementById('chill-scene-name');
    dom.cards = Array.prototype.slice.call(
      document.querySelectorAll('.chill-card[data-scene]')
    );
    dom.btnFull = document.getElementById('btn-chill-full');
    dom.btnSound = document.getElementById('btn-chill-sound');
    dom.volume = document.getElementById('chill-volume');
    dom.btnMic = document.getElementById('btn-chill-mic');
    dom.btnAuto = document.getElementById('btn-chill-auto');

    dom.full = document.getElementById('chill-full');
    dom.fullCanvas = document.getElementById('chill-full-canvas');
    dom.fullUI = document.getElementById('chill-full-ui');
    dom.btnFullPrev = document.getElementById('btn-full-prev');
    dom.btnFullNext = document.getElementById('btn-full-next');
    dom.btnFullSound = document.getElementById('btn-full-sound');
    dom.btnFullClose = document.getElementById('btn-full-close');
    dom.fullName = document.getElementById('chill-full-name');
    dom.fullClock = document.getElementById('chill-full-clock');
  }

  // ---- Runtime state ----
  let currentScreen =
    VF6.state && typeof VF6.state.activeScreen === 'number'
      ? VF6.state.activeScreen
      : -1;
  let sceneIndex = 0;
  let isFullOpen = false;
  let autoEnabled = false;
  let autoTimer = null;
  let uiHideTimer = null;
  let clockTimer = null;
  let clockStep = 0;

  let rafId = 0;
  let lastFrameTs = 0;
  let elapsed = 0;
  let resizeDirty = true;

  let mainCtx = null;
  let fullCtx = null;
  const mainSize = { w: 0, h: 0, dpr: 1 };
  const fullSize = { w: 0, h: 0, dpr: 1 };

  // Sound state (default OFF)
  let soundEnabled = false;
  let audioHidden = false;
  let targetVolume = 0.6;
  let audioCtx = null;
  let masterGain = null;
  let soundAnalyser = null;
  let noiseBuffers = null;
  let activeSoundType = null;
  let activeEngine = null;

  // Mic state
  let micActive = false;
  let micPending = false;
  let micStream = null;
  let micSource = null;
  let micAnalyser = null;

  // Reusable FFT buffer
  const freqBuf = new Uint8Array(FFT_SIZE / 2);

  // ---- Pre-baked visual sprites & scene data ----
  const sprites = {
    bokeh: [],
    firefly: [],
    lava: [],
    auroraTex: [],
    crescent: null,
    vinyl: null
  };

  function makeRadialSprite(size, stops) {
    const c = createOffscreen(size, size);
    const gctx = c.getContext('2d');
    const r = size * 0.5;
    const grad = gctx.createRadialGradient(r, r, 0, r, r, r);
    for (let i = 0; i < stops.length; i++) {
      grad.addColorStop(stops[i][0], stops[i][1]);
    }
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, size, size);
    return c;
  }

  function makeAuroraTexture(stops) {
    const c = createOffscreen(4, 128);
    const gctx = c.getContext('2d');
    const grad = gctx.createLinearGradient(0, 0, 0, 128);
    for (let i = 0; i < stops.length; i++) {
      grad.addColorStop(stops[i][0], stops[i][1]);
    }
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, 4, 128);
    return c;
  }

  function buildSprites() {
    if (sprites.bokeh.length) return;

    const bokehColors = [
      '255,186,92',
      '255,112,126',
      '96,214,255',
      '255,234,190',
      '210,126,255'
    ];
    for (let i = 0; i < bokehColors.length; i++) {
      const rgb = bokehColors[i];
      sprites.bokeh.push(
        makeRadialSprite(128, [
          [0, 'rgba(' + rgb + ',0.62)'],
          [0.42, 'rgba(' + rgb + ',0.28)'],
          [0.72, 'rgba(' + rgb + ',0.08)'],
          [1, 'rgba(' + rgb + ',0)']
        ])
      );
    }

    const fireflyColors = [
      ['255,244,170', '255,210,72'],
      ['220,255,148', '155,255,80'],
      ['255,250,210', '255,228,128']
    ];
    for (let i = 0; i < fireflyColors.length; i++) {
      const pair = fireflyColors[i];
      sprites.firefly.push(
        makeRadialSprite(96, [
          [0, 'rgba(' + pair[0] + ',0.95)'],
          [0.2, 'rgba(' + pair[1] + ',0.55)'],
          [0.52, 'rgba(' + pair[1] + ',0.16)'],
          [1, 'rgba(' + pair[1] + ',0)']
        ])
      );
    }

    const lavaColors = [
      ['255,168,54', '255,94,0'],
      ['255,210,92', '255,120,18'],
      ['255,105,172', '255,34,120'],
      ['235,108,255', '172,32,240'],
      ['168,94,255', '104,24,225'],
      ['255,128,118', '255,60,82'],
      ['255,142,40', '238,52,20']
    ];
    for (let i = 0; i < lavaColors.length; i++) {
      const lc = lavaColors[i];
      sprites.lava.push(
        makeRadialSprite(224, [
          [0, 'rgba(' + lc[0] + ',0.66)'],
          [0.34, 'rgba(' + lc[1] + ',0.44)'],
          [0.62, 'rgba(' + lc[1] + ',0.16)'],
          [1, 'rgba(' + lc[1] + ',0)']
        ])
      );
    }

    // Aurora curtains: fade softly upward, bright fringe near lower quarter
    sprites.auroraTex.push(
      makeAuroraTexture([
        [0, 'rgba(130,60,255,0)'],
        [0.32, 'rgba(155,72,255,0.22)'],
        [0.68, 'rgba(198,86,255,0.62)'],
        [0.84, 'rgba(232,121,249,0.56)'],
        [0.95, 'rgba(126,34,206,0.18)'],
        [1, 'rgba(88,28,135,0)']
      ]),
      makeAuroraTexture([
        [0, 'rgba(16,185,129,0)'],
        [0.28, 'rgba(24,230,164,0.24)'],
        [0.66, 'rgba(46,255,176,0.72)'],
        [0.83, 'rgba(110,255,212,0.58)'],
        [0.94, 'rgba(16,185,129,0.18)'],
        [1, 'rgba(6,78,59,0)']
      ]),
      makeAuroraTexture([
        [0, 'rgba(14,165,233,0)'],
        [0.35, 'rgba(34,211,238,0.22)'],
        [0.7, 'rgba(56,238,255,0.58)'],
        [0.86, 'rgba(94,234,212,0.44)'],
        [1, 'rgba(8,145,178,0)']
      ])
    );

    // Crescent moon sprite (clean cutout)
    const mc = createOffscreen(192, 192);
    const mctx = mc.getContext('2d');
    const mg = mctx.createRadialGradient(84, 86, 8, 96, 96, 62);
    mg.addColorStop(0, '#fffce8');
    mg.addColorStop(0.68, '#f6e7ae');
    mg.addColorStop(1, '#d9bd73');
    mctx.fillStyle = mg;
    mctx.beginPath();
    mctx.arc(96, 96, 60, 0, Math.PI * 2);
    mctx.fill();
    mctx.globalCompositeOperation = 'destination-out';
    mctx.beginPath();
    mctx.arc(121, 83, 52, 0, Math.PI * 2);
    mctx.fill();
    mctx.globalCompositeOperation = 'source-over';
    sprites.crescent = mc;

    // Vinyl disc grooved surface sprite
    const vc = createOffscreen(512, 512);
    const vctx = vc.getContext('2d');
    const cx = 256;
    const cy = 256;
    const outerR = 250;
    const baseG = vctx.createRadialGradient(cx, cy, 80, cx, cy, outerR);
    baseG.addColorStop(0, '#18181b');
    baseG.addColorStop(0.6, '#0d0d10');
    baseG.addColorStop(0.95, '#15151a');
    baseG.addColorStop(1, '#09090b');
    vctx.fillStyle = baseG;
    vctx.beginPath();
    vctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    vctx.fill();

    // Grooves
    for (let r = 98; r < 241; r += 2.6) {
      const band = Math.abs(Math.sin(r * 0.085));
      const isGap = (r > 142 && r < 146) || (r > 188 && r < 192);
      const alpha = isGap ? 0.04 : 0.05 + band * 0.12;
      vctx.strokeStyle =
        r % 5.2 < 2.6
          ? 'rgba(255,255,255,' + alpha.toFixed(3) + ')'
          : 'rgba(0,0,0,0.45)';
      vctx.lineWidth = isGap ? 2 : 1.05;
      vctx.beginPath();
      vctx.arc(cx, cy, r, 0, Math.PI * 2);
      vctx.stroke();
    }

    // Outer bevel highlight
    vctx.strokeStyle = 'rgba(255,255,255,0.16)';
    vctx.lineWidth = 2;
    vctx.beginPath();
    vctx.arc(cx, cy, outerR - 1.5, 0, Math.PI * 2);
    vctx.stroke();

    // Inner track lead-out shimmer
    vctx.strokeStyle = 'rgba(255,220,180,0.1)';
    vctx.lineWidth = 1.5;
    vctx.beginPath();
    vctx.arc(cx, cy, 94, 0, Math.PI * 2);
    vctx.stroke();

    sprites.vinyl = vc;
  }

  // ---- Scene simulation data ----
  // Rain
  const rainBokeh = [];
  const rainDrops = [];
  const rainStatic = [];
  const rainStreaks = [];
  for (let i = 0; i < 14; i++) {
    rainBokeh.push({
      x: Math.random(),
      y: Math.random(),
      r: rand(0.085, 0.21),
      vx: rand(-0.008, 0.008),
      vy: rand(-0.004, 0.006),
      color: i % 5,
      alpha: rand(0.28, 0.62),
      phase: rand(0, Math.PI * 2)
    });
  }
  for (let i = 0; i < 64; i++) {
    rainStatic.push({
      x: Math.random(),
      y: Math.random(),
      r: rand(1.1, 2.9),
      a: rand(0.22, 0.65)
    });
  }
  for (let i = 0; i < 24; i++) {
    rainStreaks.push({
      x: Math.random(),
      y: Math.random(),
      len: rand(0.04, 0.11),
      speed: rand(0.6, 1.3),
      a: rand(0.05, 0.14)
    });
  }
  function makeRainDrop(startAbove) {
    return {
      x: rand(0.03, 0.97),
      y: startAbove ? rand(-0.35, -0.02) : rand(-0.1, 1.02),
      r: rand(2.2, 4.8),
      speed: rand(0.045, 0.125),
      stick: rand(0, 1.6),
      wobble: rand(0, Math.PI * 2),
      trail: []
    };
  }
  for (let i = 0; i < 22; i++) {
    rainDrops.push(makeRainDrop(false));
  }

  // Stars (shared across ocean/aurora/firefly/synthwave)
  const stars = [];
  for (let i = 0; i < 100; i++) {
    stars.push({
      x: Math.random(),
      y: Math.random() * 0.54,
      r: rand(0.55, 1.85),
      phase: rand(0, Math.PI * 2),
      speed: rand(0.8, 2.6),
      tint:
        i % 7 === 0 ? '200,228,255' : i % 11 === 0 ? '255,232,190' : '255,255,255'
    });
  }
  const shootingStar = { active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 0.9, cooldown: 5 };

  // Aurora mountains
  const auroraRidge1 = [];
  const auroraRidge2 = [];
  const ridgeSegs = 28;
  for (let i = 0; i <= ridgeSegs; i++) {
    const u = i / ridgeSegs;
    auroraRidge1.push(
      0.72 +
        Math.sin(u * 9.2 + 0.5) * 0.048 +
        Math.cos(u * 21.4) * 0.026 +
        (Math.abs(u - 0.5) < 0.18 ? 0.04 : -0.01)
    );
    auroraRidge2.push(
      0.80 +
        Math.cos(u * 11.7 + 1.8) * 0.036 +
        Math.sin(u * 29.0) * 0.016
    );
  }

  // Firefly forest & 40 fireflies
  const pineTrees = [];
  for (let i = 0; i < 24; i++) {
    pineTrees.push({
      x: (i + rand(-0.32, 0.32)) / 24,
      h: rand(0.14, 0.34),
      w: rand(0.045, 0.085),
      layer: i % 2
    });
  }
  pineTrees.sort(function (a, b) {
    return a.layer - b.layer;
  });
  const grassBlades = [];
  for (let i = 0; i < 38; i++) {
    grassBlades.push({
      x: i / 37 + rand(-0.01, 0.01),
      h: rand(0.05, 0.12),
      lean: rand(-0.015, 0.015),
      phase: rand(0, Math.PI * 2)
    });
  }
  const fireflies = [];
  for (let i = 0; i < 40; i++) {
    fireflies.push({
      bx: rand(0.06, 0.94),
      by: rand(0.32, 0.92),
      ax: rand(0.025, 0.08),
      ay: rand(0.02, 0.065),
      fx: rand(0.24, 0.62),
      fy: rand(0.28, 0.72),
      px: rand(0, Math.PI * 2),
      py: rand(0, Math.PI * 2),
      blinkPhase: rand(0, Math.PI * 2),
      blinkSpeed: rand(0.9, 2.2),
      size: rand(0.55, 1.15),
      tint: i % 3
    });
  }

  // Lava: 7 metaballs
  const lavaBlobs = [
    { x: 0.32, y: 0.78, vx: 0.018, vy: -0.042, r: 0.23, phase: 0.2, ws: 0.75, c: 0 },
    { x: 0.66, y: 0.62, vx: -0.021, vy: -0.036, r: 0.20, phase: 1.5, ws: 0.92, c: 2 },
    { x: 0.48, y: 0.32, vx: 0.015, vy: 0.034, r: 0.22, phase: 2.7, ws: 0.68, c: 3 },
    { x: 0.24, y: 0.44, vx: 0.024, vy: 0.029, r: 0.17, phase: 3.9, ws: 1.05, c: 1 },
    { x: 0.73, y: 0.26, vx: -0.017, vy: 0.038, r: 0.19, phase: 4.8, ws: 0.84, c: 4 },
    { x: 0.52, y: 0.84, vx: -0.016, vy: -0.046, r: 0.21, phase: 5.6, ws: 0.79, c: 5 },
    { x: 0.42, y: 0.55, vx: 0.022, vy: -0.026, r: 0.16, phase: 0.9, ws: 1.12, c: 6 }
  ];

  // Synthwave
  const synthState = {
    roadOffset: 0,
    smoothSpeed: 16,
    smoothGx: 0,
    mountainScroll: 0
  };
  const synthSpeedLines = [];
  for (let i = 0; i < 18; i++) {
    synthSpeedLines.push({
      side: i % 2 === 0 ? -1 : 1,
      z: Math.random(),
      y: rand(0.08, 0.9),
      len: rand(0.08, 0.18)
    });
  }

  // Spectrum (48 symmetric bars + bass circle)
  const BAR_COUNT = 48;
  const specVals = new Float32Array(BAR_COUNT);
  const specPeaks = new Float32Array(BAR_COUNT);
  const specColors = [];
  for (let i = 0; i < BAR_COUNT; i++) {
    const dist = Math.abs(i - (BAR_COUNT - 1) * 0.5) / ((BAR_COUNT - 1) * 0.5);
    const rr = Math.round(lerp(46, 255, dist));
    const gg = Math.round(lerp(255, 79, dist));
    const bb = Math.round(lerp(199, 163, dist));
    specColors.push('rgb(' + rr + ',' + gg + ',' + bb + ')');
  }
  const specState = { bass: 0, ripple: 0, rippleAlpha: 0, prevBass: 0 };

  // Vinyl state
  const vinylState = {
    angle: 0,
    noteTimer: 0.2,
    notes: [],
    beatPhase: 0
  };
  const NOTE_GLYPHS = ['♪', '♫', '♪', '♩'];

  // ---- Audio helpers ----
  function readVolumeSlider() {
    if (!dom.volume) return targetVolume;
    const raw = parseFloat(dom.volume.value);
    if (!isFinite(raw)) return targetVolume;
    const max = parseFloat(dom.volume.max);
    const norm = isFinite(max) && max > 1 ? raw / max : raw;
    return clamp(norm, 0, 1);
  }

  function ensureAudioContext() {
    if (audioCtx && audioCtx.state !== 'closed') {
      if (audioCtx.state === 'suspended' || audioCtx.state === 'interrupted') {
        try {
          const p = audioCtx.resume();
          if (p && typeof p.catch === 'function') p.catch(function () {});
        } catch (e) {}
      }
      return audioCtx;
    }

    let ctx = null;
    if (typeof VF6.ensureAudio === 'function') {
      try {
        const res = VF6.ensureAudio();
        if (res && typeof res.createGain === 'function') ctx = res;
      } catch (e) {}
    }
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        try {
          ctx = new AC();
        } catch (e) {
          return null;
        }
      }
    }
    if (!ctx) return null;

    audioCtx = ctx;
    if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
      try {
        const p = ctx.resume();
        if (p && typeof p.catch === 'function') p.catch(function () {});
      } catch (e) {}
    }

    masterGain = ctx.createGain();
    masterGain.gain.value = 0;

    soundAnalyser = ctx.createAnalyser();
    soundAnalyser.fftSize = FFT_SIZE;
    soundAnalyser.smoothingTimeConstant = 0.78;

    masterGain.connect(soundAnalyser);
    soundAnalyser.connect(ctx.destination);

    buildNoiseBuffers(ctx);
    return ctx;
  }

  function buildNoiseBuffers(ctx) {
    if (noiseBuffers) return;
    const sr = ctx.sampleRate || 44100;

    // White (2s)
    const wLen = Math.floor(sr * 2);
    const white = ctx.createBuffer(1, wLen, sr);
    const wd = white.getChannelData(0);
    for (let i = 0; i < wLen; i++) {
      wd[i] = Math.random() * 2 - 1;
    }

    // Pink (3s) - Paul Kellet approximation
    const pLen = Math.floor(sr * 3);
    const pink = ctx.createBuffer(1, pLen, sr);
    const pd = pink.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < pLen; i++) {
      const wn = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + wn * 0.0555179;
      b1 = 0.99332 * b1 + wn * 0.0750759;
      b2 = 0.96900 * b2 + wn * 0.1538520;
      b3 = 0.86650 * b3 + wn * 0.3104856;
      b4 = 0.55000 * b4 + wn * 0.5329522;
      b5 = -0.7616 * b5 - wn * 0.0168980;
      pd[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + wn * 0.5362) * 0.095;
      b6 = wn * 0.115926;
    }

    // Brown (4s)
    const bLen = Math.floor(sr * 4);
    const brown = ctx.createBuffer(1, bLen, sr);
    const bd = brown.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bLen; i++) {
      const wn = Math.random() * 2 - 1;
      last = (last + 0.024 * wn) / 1.024;
      bd[i] = clamp(last * 2.8, -1, 1);
    }

    noiseBuffers = { white: white, pink: pink, brown: brown };
  }

  function makeLoopSource(ctx, buffer) {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.start(0);
    return src;
  }

  function setGainTarget(param, value, tc) {
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    try {
      param.cancelScheduledValues(now);
      param.setValueAtTime(param.value, now);
      param.setTargetAtTime(value, now, tc);
    } catch (e) {
      param.value = value;
    }
  }

  function safeStopNode(node) {
    if (!node) return;
    try {
      if (typeof node.stop === 'function') node.stop();
    } catch (e) {}
    try {
      if (typeof node.disconnect === 'function') node.disconnect();
    } catch (e) {}
  }

  // Engine 1: rain
  function createRainEngine(ctx) {
    const out = ctx.createGain();
    out.gain.value = 0;
    const nodes = [];
    let stopped = false;
    let dropTimer = null;

    // Low rumble
    const s1 = makeLoopSource(ctx, noiseBuffers.brown);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 320;
    const g1 = ctx.createGain();
    g1.gain.value = 0.42;
    s1.connect(lp);
    lp.connect(g1);
    g1.connect(out);
    nodes.push(s1, lp, g1);

    // Patter on glass
    const s2 = makeLoopSource(ctx, noiseBuffers.pink);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1150;
    bp.Q.value = 0.5;
    const g2 = ctx.createGain();
    g2.gain.value = 0.48;
    const lfo = ctx.createOscillator();
    const lfoG = ctx.createGain();
    lfo.frequency.value = 0.14;
    lfoG.gain.value = 0.1;
    lfo.connect(lfoG);
    lfoG.connect(g2.gain);
    lfo.start(0);
    s2.connect(bp);
    bp.connect(g2);
    g2.connect(out);
    nodes.push(s2, bp, g2, lfo, lfoG);

    // Fine mist
    const s3 = makeLoopSource(ctx, noiseBuffers.white);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 2600;
    const lp3 = ctx.createBiquadFilter();
    lp3.type = 'lowpass';
    lp3.frequency.value = 5400;
    const g3 = ctx.createGain();
    g3.gain.value = 0.055;
    s3.connect(hp);
    hp.connect(lp3);
    lp3.connect(g3);
    g3.connect(out);
    nodes.push(s3, hp, lp3, g3);

    function scheduleDrop() {
      if (stopped) return;
      dropTimer = setTimeout(function () {
        if (stopped) return;
        if (!document.hidden && soundEnabled && !micActive && ctx.state === 'running') {
          const now = ctx.currentTime;
          const osc = ctx.createOscillator();
          const dg = ctx.createGain();
          const f = rand(980, 2350);
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f, now);
          osc.frequency.exponentialRampToValueAtTime(f * 0.65, now + 0.065);
          dg.gain.setValueAtTime(0.0001, now);
          dg.gain.linearRampToValueAtTime(rand(0.015, 0.042), now + 0.008);
          dg.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
          osc.connect(dg);
          dg.connect(out);
          osc.start(now);
          osc.stop(now + 0.085);
        }
        scheduleDrop();
      }, rand(180, 680));
    }
    scheduleDrop();

    return {
      gain: out,
      stop: function () {
        stopped = true;
        if (dropTimer) {
          clearTimeout(dropTimer);
          dropTimer = null;
        }
        for (let i = 0; i < nodes.length; i++) safeStopNode(nodes[i]);
        safeStopNode(out);
      }
    };
  }

  // Engine 2: ocean
  function createOceanEngine(ctx) {
    const out = ctx.createGain();
    out.gain.value = 0;
    const nodes = [];

    // Main surf wash
    const s1 = makeLoopSource(ctx, noiseBuffers.brown);
    const lp1 = ctx.createBiquadFilter();
    lp1.type = 'lowpass';
    lp1.frequency.value = 380;
    lp1.Q.value = 0.8;
    const g1 = ctx.createGain();
    g1.gain.value = 0.44;
    const lfo1 = ctx.createOscillator();
    const lfo1F = ctx.createGain();
    const lfo1G = ctx.createGain();
    lfo1.frequency.value = 0.11;
    lfo1F.gain.value = 260;
    lfo1G.gain.value = 0.24;
    lfo1.connect(lfo1F);
    lfo1F.connect(lp1.frequency);
    lfo1.connect(lfo1G);
    lfo1G.connect(g1.gain);
    lfo1.start(0);
    s1.connect(lp1);
    lp1.connect(g1);
    g1.connect(out);
    nodes.push(s1, lp1, g1, lfo1, lfo1F, lfo1G);

    // Secondary distant swell
    const s2 = makeLoopSource(ctx, noiseBuffers.pink);
    const lp2 = ctx.createBiquadFilter();
    lp2.type = 'lowpass';
    lp2.frequency.value = 520;
    const g2 = ctx.createGain();
    g2.gain.value = 0.18;
    const lfo2 = ctx.createOscillator();
    const lfo2G = ctx.createGain();
    lfo2.frequency.value = 0.072;
    lfo2G.gain.value = 0.12;
    lfo2.connect(lfo2G);
    lfo2G.connect(g2.gain);
    lfo2.start(0);
    s2.connect(lp2);
    lp2.connect(g2);
    g2.connect(out);
    nodes.push(s2, lp2, g2, lfo2, lfo2G);

    return {
      gain: out,
      stop: function () {
        for (let i = 0; i < nodes.length; i++) safeStopNode(nodes[i]);
        safeStopNode(out);
      }
    };
  }

  // Engine 3: night (breeze + gentle distant crickets)
  function createNightEngine(ctx) {
    const out = ctx.createGain();
    out.gain.value = 0;
    const nodes = [];
    let stopped = false;
    let chimeTimer = null;

    // Gentle night wind
    const s1 = makeLoopSource(ctx, noiseBuffers.brown);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 230;
    const g1 = ctx.createGain();
    g1.gain.value = 0.22;
    const windLfo = ctx.createOscillator();
    const windLfoG = ctx.createGain();
    windLfo.frequency.value = 0.09;
    windLfoG.gain.value = 0.08;
    windLfo.connect(windLfoG);
    windLfoG.connect(g1.gain);
    windLfo.start(0);
    s1.connect(lp);
    lp.connect(g1);
    g1.connect(out);
    nodes.push(s1, lp, g1, windLfo, windLfoG);

    // Subtle cricket pulse
    const cOsc = ctx.createOscillator();
    cOsc.type = 'sine';
    cOsc.frequency.value = 4180;
    const cMod = ctx.createOscillator();
    cMod.type = 'sine';
    cMod.frequency.value = 5.4;
    const cModG = ctx.createGain();
    cModG.gain.value = 0.008;
    const cGain = ctx.createGain();
    cGain.gain.value = 0.009;
    cMod.connect(cModG);
    cModG.connect(cGain.gain);
    cOsc.connect(cGain);
    cGain.connect(out);
    cOsc.start(0);
    cMod.start(0);
    nodes.push(cOsc, cMod, cModG, cGain);

    // Soft swell envelope on crickets
    const cSwell = ctx.createOscillator();
    cSwell.frequency.value = 0.16;
    const cSwellG = ctx.createGain();
    cSwellG.gain.value = 0.007;
    cSwell.connect(cSwellG);
    cSwellG.connect(cGain.gain);
    cSwell.start(0);
    nodes.push(cSwell, cSwellG);

    // Occasional distant soft ambient bell/owl tone
    const notes = [261.63, 293.66, 329.63, 392.0, 440.0];
    function scheduleChime() {
      if (stopped) return;
      chimeTimer = setTimeout(function () {
        if (stopped) return;
        if (!document.hidden && soundEnabled && !micActive && ctx.state === 'running') {
          const now = ctx.currentTime;
          const osc = ctx.createOscillator();
          const cg = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.value = notes[Math.floor(Math.random() * notes.length)];
          cg.gain.setValueAtTime(0.0001, now);
          cg.gain.linearRampToValueAtTime(0.045, now + 0.18);
          cg.gain.exponentialRampToValueAtTime(0.0001, now + 2.8);
          osc.connect(cg);
          cg.connect(out);
          osc.start(now);
          osc.stop(now + 2.9);
        }
        scheduleChime();
      }, rand(4200, 8500));
    }
    scheduleChime();

    return {
      gain: out,
      stop: function () {
        stopped = true;
        if (chimeTimer) {
          clearTimeout(chimeTimer);
          chimeTimer = null;
        }
        for (let i = 0; i < nodes.length; i++) safeStopNode(nodes[i]);
        safeStopNode(out);
      }
    };
  }

  // Engine 4: pad (warm ambient synth chords)
  function createPadEngine(ctx) {
    const out = ctx.createGain();
    out.gain.value = 0;
    const nodes = [];

    const chords = [
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [146.83, 174.61, 220.0, 261.63], // Dm7
      [164.81, 196.0, 246.94, 293.66], // Em7
      [130.81, 196.0, 246.94, 329.63]  // Cmaj7
    ];
    let chordIdx = 0;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 640;
    filter.Q.value = 1.6;

    const fLfo = ctx.createOscillator();
    const fLfoG = ctx.createGain();
    fLfo.frequency.value = 0.085;
    fLfoG.gain.value = 260;
    fLfo.connect(fLfoG);
    fLfoG.connect(filter.frequency);
    fLfo.start(0);

    // Lightweight feedback delay shimmer
    const delay = ctx.createDelay(1.0);
    delay.delayTime.value = 0.38;
    const fb = ctx.createGain();
    fb.gain.value = 0.28;
    const wet = ctx.createGain();
    wet.gain.value = 0.24;
    const dry = ctx.createGain();
    dry.gain.value = 0.72;

    filter.connect(dry);
    dry.connect(out);
    filter.connect(delay);
    delay.connect(fb);
    fb.connect(delay);
    delay.connect(wet);
    wet.connect(out);
    nodes.push(filter, fLfo, fLfoG, delay, fb, wet, dry);

    const oscs = [];
    for (let i = 0; i < 4; i++) {
      const osc = ctx.createOscillator();
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      osc.detune.value = (i - 1.5) * 6;
      osc.frequency.value = chords[0][i];
      const og = ctx.createGain();
      og.gain.value = 0.13;
      osc.connect(og);
      og.connect(filter);
      osc.start(0);
      oscs.push(osc);
      nodes.push(osc, og);
    }

    const chordTimer = setInterval(function () {
      if (document.hidden || !soundEnabled || micActive || ctx.state !== 'running') return;
      chordIdx = (chordIdx + 1) % chords.length;
      const now = ctx.currentTime;
      const target = chords[chordIdx];
      for (let i = 0; i < 4; i++) {
        oscs[i].frequency.setTargetAtTime(target[i], now, 1.15);
      }
    }, 7600);

    return {
      gain: out,
      stop: function () {
        clearInterval(chordTimer);
        for (let i = 0; i < nodes.length; i++) safeStopNode(nodes[i]);
        safeStopNode(out);
      }
    };
  }

  // Engine 5: lofi (vinyl crackle + warm chords + chill 78 BPM beat)
  function createLofiEngine(ctx) {
    const out = ctx.createGain();
    out.gain.value = 0;
    const nodes = [];
    let stopped = false;
    let stepTimer = null;
    let step = 0;

    // Warm vinyl crackle bed
    const hiss = makeLoopSource(ctx, noiseBuffers.pink);
    const hbp = ctx.createBiquadFilter();
    hbp.type = 'bandpass';
    hbp.frequency.value = 2300;
    hbp.Q.value = 0.9;
    const hg = ctx.createGain();
    hg.gain.value = 0.022;
    hiss.connect(hbp);
    hbp.connect(hg);
    hg.connect(out);
    nodes.push(hiss, hbp, hg);

    const prog = [
      { bass: 73.42, chord: [220.0, 261.63, 329.63, 349.23] },  // Dm9 feel
      { bass: 98.0, chord: [196.0, 246.94, 329.63, 349.23] },   // G13 feel
      { bass: 65.41, chord: [196.0, 246.94, 293.66, 329.63] },  // Cmaj9
      { bass: 110.0, chord: [196.0, 246.94, 261.63, 329.63] }   // Am9 feel
    ];

    function triggerKick(now) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(128, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.38, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 0.3);
    }

    function triggerSnare(now) {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffers.white;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1280;
      bp.Q.value = 1.1;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.11, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
      src.connect(bp);
      bp.connect(g);
      g.connect(out);
      src.start(now, Math.random() * 0.5, 0.12);
    }

    function triggerHat(now) {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffers.white;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 6400;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.036, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.042);
      src.connect(hp);
      hp.connect(g);
      g.connect(out);
      src.start(now, Math.random() * 0.5, 0.05);
    }

    function triggerChord(now, item) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 920;
      lp.connect(out);

      // Soft bass
      const bOsc = ctx.createOscillator();
      const bG = ctx.createGain();
      bOsc.type = 'sine';
      bOsc.frequency.value = item.bass;
      bG.gain.setValueAtTime(0.0001, now);
      bG.gain.linearRampToValueAtTime(0.22, now + 0.04);
      bG.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);
      bOsc.connect(bG);
      bG.connect(lp);
      bOsc.start(now);
      bOsc.stop(now + 2.7);

      // Rhodes chord
      for (let i = 0; i < item.chord.length; i++) {
        const osc = ctx.createOscillator();
        const og = ctx.createGain();
        osc.type = i % 2 === 0 ? 'triangle' : 'sine';
        osc.frequency.value = item.chord[i];
        osc.detune.value = (i - 1.5) * 4;
        og.gain.setValueAtTime(0.0001, now);
        og.gain.linearRampToValueAtTime(0.055, now + 0.06);
        og.gain.exponentialRampToValueAtTime(0.0001, now + 2.55);
        osc.connect(og);
        og.connect(lp);
        osc.start(now);
        osc.stop(now + 2.65);
      }
    }

    const baseEighthMs = (60000 / 78) * 0.5;
    function tick() {
      if (stopped) return;
      const isSwung = step % 2 === 1;
      const delayMs = baseEighthMs + (isSwung ? 36 : -36);

      if (!document.hidden && soundEnabled && !micActive && ctx.state === 'running') {
        const now = ctx.currentTime;
        const barStep = step % 8;
        const chordIdx = Math.floor(step / 8) % prog.length;

        if (barStep === 0) triggerChord(now, prog[chordIdx]);
        if (barStep === 0 || barStep === 5) triggerKick(now);
        if (barStep === 2 || barStep === 6) triggerSnare(now);
        if (barStep % 2 === 0 || barStep === 3 || barStep === 7) triggerHat(now);

        // Occasional vinyl pop
        if (Math.random() < 0.22) {
          const pop = ctx.createBufferSource();
          pop.buffer = noiseBuffers.white;
          const pg = ctx.createGain();
          pg.gain.setValueAtTime(0.04, now);
          pg.gain.exponentialRampToValueAtTime(0.0001, now + 0.009);
          pop.connect(pg);
          pg.connect(out);
          pop.start(now + Math.random() * 0.2, Math.random() * 0.4, 0.012);
        }
      }

      step = (step + 1) % 32;
      stepTimer = setTimeout(tick, delayMs);
    }
    tick();

    return {
      gain: out,
      stop: function () {
        stopped = true;
        if (stepTimer) {
          clearTimeout(stepTimer);
          stepTimer = null;
        }
        for (let i = 0; i < nodes.length; i++) safeStopNode(nodes[i]);
        safeStopNode(out);
      }
    };
  }

  /* v6.3: engine ambient tổng hợp thêm (suối/lửa/chuông/piano/alpha/dế)
     — 100% WebAudio trong code, không file nhạc, nghe offline. */
  function createSynthAmbient(ctx, kind) {
    const out = ctx.createGain();
    out.gain.value = 0;
    const nodes = [];
    let stopped = false;
    let timer = null;
    function noiseLayer(buffer, filterType, freq, q, gainVal, lfoFreq, lfoDepth) {
      const src = makeLoopSource(ctx, buffer);
      const f = ctx.createBiquadFilter();
      f.type = filterType; f.frequency.value = freq; f.Q.value = q || 0.6;
      const g = ctx.createGain(); g.gain.value = gainVal;
      src.connect(f); f.connect(g); g.connect(out);
      nodes.push(src, f, g);
      if (lfoFreq) {
        const lfo = ctx.createOscillator();
        const lg = ctx.createGain();
        lfo.frequency.value = lfoFreq; lg.gain.value = lfoDepth || gainVal * 0.35;
        lfo.connect(lg); lg.connect(g.gain); lfo.start();
        nodes.push(lfo, lg);
      }
      return g;
    }
    function tone(freq, dur, gainVal, type, when) {
      const now = ctx.currentTime + (when || 0);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type || 'sine'; osc.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(gainVal, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(g); g.connect(out);
      osc.start(now); osc.stop(now + dur + 0.1);
    }
    function pop(gainVal, freq) {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffers.white;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = 2.2;
      const g = ctx.createGain();
      const now = ctx.currentTime;
      g.gain.setValueAtTime(gainVal, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
      src.connect(bp); bp.connect(g); g.connect(out);
      src.start(now, Math.random() * 0.5, 0.09);
    }
    const penta = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    if (kind === 'stream') {
      noiseLayer(noiseBuffers.pink, 'bandpass', 900, 0.45, 0.34, 0.21, 0.1);
      noiseLayer(noiseBuffers.white, 'highpass', 2600, 0.5, 0.07, 0.37, 0.03);
      noiseLayer(noiseBuffers.brown, 'lowpass', 420, 0.5, 0.2);
    } else if (kind === 'fire') {
      noiseLayer(noiseBuffers.brown, 'lowpass', 520, 0.5, 0.4, 0.13, 0.12);
      noiseLayer(noiseBuffers.pink, 'bandpass', 1600, 0.4, 0.08);
      timer = setInterval(function () {
        if (!stopped && Math.random() < 0.75) pop(0.05 + Math.random() * 0.1, 900 + Math.random() * 2200);
      }, 420);
    } else if (kind === 'chime') {
      noiseLayer(noiseBuffers.pink, 'lowpass', 700, 0.5, 0.1, 0.09, 0.05);
      timer = setInterval(function () {
        if (stopped || Math.random() < 0.35) return;
        const f = penta[Math.floor(Math.random() * penta.length)];
        tone(f, 2.8, 0.09, 'sine');
        tone(f * 2.76, 1.4, 0.025, 'sine', 0.01);
      }, 1900);
    } else if (kind === 'piano') {
      const chords = [[261.63, 329.63, 392.0], [220.0, 261.63, 329.63],
        [174.61, 220.0, 261.63], [196.0, 246.94, 293.66]];
      let ci = 0;
      const playChord = function () {
        if (stopped) return;
        chords[ci % chords.length].forEach(function (f, i) {
          tone(f, 3.6, 0.075, 'triangle', i * 0.22);
          tone(f * 2, 2.2, 0.02, 'sine', i * 0.22);
        });
        ci += 1;
      };
      playChord();
      timer = setInterval(playChord, 4200);
      noiseLayer(noiseBuffers.pink, 'lowpass', 500, 0.5, 0.035);
    } else if (kind === 'alpha') {
      /* Pad trầm + nhịp alpha 10Hz rất nhẹ qua LFO gain (mức an toàn) */
      [110, 164.81, 220].forEach(function (f) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine'; osc.frequency.value = f;
        g.gain.value = 0.045;
        const lfo = ctx.createOscillator();
        const lg = ctx.createGain();
        lfo.frequency.value = 10; lg.gain.value = 0.012;
        lfo.connect(lg); lg.connect(g.gain);
        osc.connect(g); g.connect(out);
        osc.start(); lfo.start();
        nodes.push(osc, g, lfo, lg);
      });
      noiseLayer(noiseBuffers.brown, 'lowpass', 380, 0.5, 0.12, 0.07, 0.04);
    } else if (kind === 'cricket') {
      noiseLayer(noiseBuffers.brown, 'lowpass', 460, 0.5, 0.16);
      timer = setInterval(function () {
        if (stopped) return;
        const base = 4200 + Math.random() * 700;
        for (let i = 0; i < 4; i++) tone(base, 0.09, 0.018, 'sine', i * 0.14);
      }, 1500);
    }
    return {
      gain: out,
      stop: function () {
        stopped = true;
        if (timer) { clearInterval(timer); timer = null; }
        for (let i = 0; i < nodes.length; i++) safeStopNode(nodes[i]);
        safeStopNode(out);
      }
    };
  }

  function createEngineByType(ctx, type) {
    if (type === 'rain') return createRainEngine(ctx);
    if (type === 'ocean') return createOceanEngine(ctx);
    if (type === 'night') return createNightEngine(ctx);
    if (type === 'pad') return createPadEngine(ctx);
    if (['stream', 'fire', 'chime', 'piano', 'alpha', 'cricket'].indexOf(type) >= 0) {
      return createSynthAmbient(ctx, type);
    }
    return createLofiEngine(ctx);
  }

  function fadeOutAndStopEngine(engine, immediate) {
    if (!engine) return;
    if (immediate || !audioCtx) {
      engine.stop();
      return;
    }
    setGainTarget(engine.gain.gain, 0, 0.16);
    setTimeout(function () {
      engine.stop();
    }, 780);
  }

  function switchAmbientEngine(type) {
    if (!soundEnabled || micActive || document.hidden) return;
    const ctx = ensureAudioContext();
    if (!ctx || !masterGain) return;

    if (activeEngine && activeSoundType === type) {
      setGainTarget(activeEngine.gain.gain, 1.0, 0.22);
      return;
    }

    const prev = activeEngine;
    if (prev) fadeOutAndStopEngine(prev, false);

    const next = createEngineByType(ctx, type);
    next.gain.connect(masterGain);
    setGainTarget(next.gain.gain, 1.0, 0.26);
    activeEngine = next;
    activeSoundType = type;
  }

  function updateSoundUI() {
    const active = soundEnabled && !micActive;
    const markup = getIcon(
      active ? ['volume', 'sound', 'volume-2'] : ['mute', 'volume-x', 'volume-off', 'sound-off'],
      active ? 'volume' : 'mute'
    );
    const buttons = [dom.btnSound, dom.btnFullSound];
    for (let i = 0; i < buttons.length; i++) {
      const btn = buttons[i];
      if (!btn) continue;
      btn.innerHTML = markup;
      btn.classList.toggle('active', active);
      btn.classList.toggle('is-muted', !active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
  }

  function updateMicUI() {
    if (!dom.btnMic) return;
    dom.btnMic.innerHTML = getIcon(
      micActive ? ['mic'] : ['mic-off', 'mic'],
      micActive ? 'mic' : 'micOff'
    );
    dom.btnMic.classList.toggle('active', micActive);
    dom.btnMic.setAttribute('aria-pressed', micActive ? 'true' : 'false');
  }

  function updateAutoUI() {
    if (!dom.btnAuto) return;
    dom.btnAuto.classList.toggle('active', autoEnabled);
    dom.btnAuto.setAttribute('aria-pressed', autoEnabled ? 'true' : 'false');
  }

  function setSoundEnabled(on, opts) {
    const silent = !!(opts && opts.silent);
    if (on) {
      if (micActive) stopMic(true);
      targetVolume = readVolumeSlider();
      const ctx = ensureAudioContext();
      if (!ctx || !masterGain) {
        soundEnabled = false;
        updateSoundUI();
        if (!silent) toast('Thiết bị không hỗ trợ âm thanh nền.');
        return;
      }
      soundEnabled = true;
      audioHidden = document.hidden;
      if (!document.hidden) {
        setGainTarget(masterGain.gain, targetVolume, 0.16);
        switchAmbientEngine(SCENES[sceneIndex].sound);
      } else {
        setGainTarget(masterGain.gain, 0, 0.05);
      }
      updateSoundUI();
      if (!silent) toast('Đã bật âm thanh nền');
    } else {
      soundEnabled = false;
      audioHidden = false;
      if (masterGain && audioCtx) {
        setGainTarget(masterGain.gain, 0, 0.12);
      }
      const prev = activeEngine;
      activeEngine = null;
      activeSoundType = null;
      if (prev) fadeOutAndStopEngine(prev, false);
      updateSoundUI();
      if (!silent) toast('Đã tắt âm thanh nền');
    }
  }

  function stopMic(silent) {
    micPending = false;
    micActive = false;
    if (micSource) {
      try {
        micSource.disconnect();
      } catch (e) {}
      micSource = null;
    }
    micAnalyser = null;
    if (micStream) {
      const tracks = micStream.getTracks();
      for (let i = 0; i < tracks.length; i++) {
        try {
          tracks[i].onended = null;
          tracks[i].stop();
        } catch (e) {}
      }
      micStream = null;
    }
    updateMicUI();
    if (!silent) toast('Đã tắt micro');
  }

  function toggleMic() {
    if (micActive || micPending) {
      stopMic(false);
      return;
    }
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      toast('Trình duyệt không hỗ trợ micro trên kết nối này.');
      return;
    }

    // Turn off ambient sound immediately to avoid iOS audio session conflict
    if (soundEnabled) {
      setSoundEnabled(false, { silent: true });
    }

    // Prepare/resume AudioContext inside user gesture before getUserMedia promise
    const ctx = ensureAudioContext();
    if (!ctx) {
      toast('Không khởi tạo được bộ xử lý âm thanh.');
      return;
    }

    micPending = true;
    navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then(function (stream) {
        if (!micPending) {
          const tracks = stream.getTracks();
          for (let i = 0; i < tracks.length; i++) tracks[i].stop();
          return;
        }
        micPending = false;
        micStream = stream;
        if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
          try {
            const p = ctx.resume();
            if (p && typeof p.catch === 'function') p.catch(function () {});
          } catch (e) {}
        }
        micSource = ctx.createMediaStreamSource(stream);
        micAnalyser = ctx.createAnalyser();
        micAnalyser.fftSize = FFT_SIZE;
        micAnalyser.smoothingTimeConstant = 0.78;
        // Connect ONLY to analyser (never to destination)
        micSource.connect(micAnalyser);

        const tracks = stream.getAudioTracks();
        if (tracks[0]) {
          tracks[0].onended = function () {
            if (micActive) stopMic(false);
          };
        }

        micActive = true;
        updateMicUI();
        updateSoundUI();
        if (SCENES[sceneIndex].id !== 'spectrum') {
          toast('Đã bật micro (âm nền đã tắt) — chọn Sóng nhạc để xem nhịp');
        } else {
          toast('Đã bật micro cho Sóng nhạc (âm nền đã tắt)');
        }
      })
      .catch(function (err) {
        micPending = false;
        micActive = false;
        updateMicUI();
        const name = err && err.name ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          toast('Bạn chưa cấp quyền micro. Sóng nhạc vẫn chạy mượt ở chế độ giả lập!');
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          toast('Không tìm thấy micro trên thiết bị.');
        } else {
          toast('Không thể bật micro. Vui lòng thử lại.');
        }
      });
  }

  // ---- Canvas renderers ----
  function renderRain(ctx, w, h, t, dt) {
    // Deep wet glass night backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#060a14');
    bg.addColorStop(0.55, '#0f1b2f');
    bg.addColorStop(1, '#070b14');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Slow drifting city bokeh orbs behind wet glass
    const minSide = Math.min(w, h);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < rainBokeh.length; i++) {
      const b = rainBokeh[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < -0.2) b.x = 1.2;
      if (b.x > 1.2) b.x = -0.2;
      if (b.y < -0.2) b.y = 1.2;
      if (b.y > 1.2) b.y = -0.2;

      const rad = b.r * minSide * (0.94 + 0.08 * Math.sin(t * 0.7 + b.phase));
      const pulse = 0.8 + 0.2 * Math.sin(t * 0.55 + b.phase);
      ctx.globalAlpha = b.alpha * pulse;
      const sprite = sprites.bokeh[b.color];
      ctx.drawImage(sprite, b.x * w - rad, b.y * h - rad, rad * 2, rad * 2);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;

    // Condensation glass haze layer
    const haze = ctx.createLinearGradient(0, 0, w * 0.7, h);
    haze.addColorStop(0, 'rgba(14,22,38,0.28)');
    haze.addColorStop(0.5, 'rgba(20,34,54,0.16)');
    haze.addColorStop(1, 'rgba(8,12,22,0.34)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, 0, w, h);

    // Distant fast rain streaks outside window
    ctx.lineCap = 'round';
    ctx.lineWidth = 1;
    for (let i = 0; i < rainStreaks.length; i++) {
      const s = rainStreaks[i];
      s.y += s.speed * dt;
      s.x -= s.speed * 0.08 * dt;
      if (s.y > 1.12 || s.x < -0.06) {
        s.y = -s.len - rand(0, 0.15);
        s.x = rand(0, 1.12);
      }
      ctx.strokeStyle = 'rgba(190,222,255,' + s.a.toFixed(3) + ')';
      ctx.beginPath();
      ctx.moveTo(s.x * w, s.y * h);
      ctx.lineTo((s.x - s.len * 0.07) * w, (s.y + s.len) * h);
      ctx.stroke();
    }

    // Tiny stuck condensation droplets
    for (let i = 0; i < rainStatic.length; i++) {
      const d = rainStatic[i];
      const dx = d.x * w;
      const dy = d.y * h;
      ctx.fillStyle = 'rgba(18,28,44,0.35)';
      ctx.beginPath();
      ctx.arc(dx, dy, d.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(220,238,255,' + d.a.toFixed(2) + ')';
      ctx.beginPath();
      ctx.arc(dx + d.r * 0.16, dy + d.r * 0.36, d.r * 0.42, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sliding rain drops leaving translucent wet trails
    for (let i = 0; i < rainDrops.length; i++) {
      const d = rainDrops[i];
      if (d.stick > 0) {
        d.stick -= dt;
      } else {
        const surge = 0.65 + 0.7 * Math.abs(Math.sin(t * 2.1 + d.wobble));
        const dy = d.speed * surge * dt;
        d.y += dy;
        d.x += Math.sin(d.y * 28 + d.wobble) * 0.0028 * surge;
        d.trail.push({ x: d.x, y: d.y });
        if (d.trail.length > 22) d.trail.shift();
        if (Math.random() < dt * 0.55) d.stick = rand(0.15, 0.55);
      }

      if (d.y > 1.09) {
        rainDrops[i] = makeRainDrop(true);
        continue;
      }

      // Draw wet trail
      const len = d.trail.length;
      if (len > 1) {
        for (let k = 1; k < len; k++) {
          const frac = k / len;
          const p0 = d.trail[k - 1];
          const p1 = d.trail[k];
          ctx.strokeStyle = 'rgba(205,228,255,' + (frac * 0.34).toFixed(3) + ')';
          ctx.lineWidth = Math.max(0.9, d.r * frac * 0.92);
          ctx.beginPath();
          ctx.moveTo(p0.x * w, p0.y * h);
          ctx.lineTo(p1.x * w, p1.y * h);
          ctx.stroke();
        }
      }

      // Drop head with soft glass refraction
      const hx = d.x * w;
      const hy = d.y * h;
      ctx.fillStyle = 'rgba(10,16,28,0.48)';
      ctx.beginPath();
      ctx.ellipse(hx, hy, d.r * 0.95, d.r * 1.18, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(186,224,255,0.28)';
      ctx.beginPath();
      ctx.ellipse(hx, hy, d.r * 0.85, d.r * 1.05, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255,246,232,0.88)';
      ctx.beginPath();
      ctx.arc(hx - d.r * 0.24, hy + d.r * 0.34, d.r * 0.32, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawStars(ctx, w, h, t, maxYFrac, alphaScale) {
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      if (s.y > maxYFrac) continue;
      const tw = 0.45 + 0.55 * Math.sin(t * s.speed + s.phase);
      const a = clamp(tw * alphaScale, 0.08, 1);
      ctx.fillStyle = 'rgba(' + s.tint + ',' + a.toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function renderOcean(ctx, w, h, t, dt) {
    const hy = h * 0.47;

    // Twilight sky
    const sky = ctx.createLinearGradient(0, 0, 0, hy);
    sky.addColorStop(0, '#020510');
    sky.addColorStop(0.55, '#07142b');
    sky.addColorStop(1, '#123154');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, hy + 2);

    drawStars(ctx, w, h, t, 0.44, 0.92);

    // Subtle shooting star
    if (shootingStar.active) {
      shootingStar.life += dt;
      shootingStar.x += shootingStar.vx * dt;
      shootingStar.y += shootingStar.vy * dt;
      const f = 1 - shootingStar.life / shootingStar.maxLife;
      if (f <= 0) {
        shootingStar.active = false;
        shootingStar.cooldown = rand(7, 13);
      } else {
        const sx = shootingStar.x * w;
        const sy = shootingStar.y * h;
        const tx = sx - shootingStar.vx * 0.12 * w;
        const ty = sy - shootingStar.vy * 0.12 * h;
        const sg = ctx.createLinearGradient(sx, sy, tx, ty);
        sg.addColorStop(0, 'rgba(255,255,255,' + f.toFixed(3) + ')');
        sg.addColorStop(1, 'rgba(180,220,255,0)');
        ctx.strokeStyle = sg;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(tx, ty);
        ctx.stroke();
      }
    } else {
      shootingStar.cooldown -= dt;
      if (shootingStar.cooldown <= 0) {
        shootingStar.active = true;
        shootingStar.life = 0;
        shootingStar.maxLife = rand(0.65, 1.05);
        shootingStar.x = rand(0.15, 0.85);
        shootingStar.y = rand(0.05, 0.22);
        shootingStar.vx = rand(0.28, 0.45) * (Math.random() < 0.5 ? 1 : -1);
        shootingStar.vy = rand(0.12, 0.22);
      }
    }

    // Moon & halo
    const moonX = w * 0.62;
    const moonY = hy * 0.44;
    const moonR = clamp(Math.min(w, h) * 0.088, 22, 62);

    const halo = ctx.createRadialGradient(moonX, moonY, moonR * 0.6, moonX, moonY, moonR * 4.2);
    halo.addColorStop(0, 'rgba(235,244,255,0.34)');
    halo.addColorStop(0.35, 'rgba(140,192,245,0.14)');
    halo.addColorStop(1, 'rgba(16,42,78,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR * 4.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
    ctx.clip();
    const mGrad = ctx.createRadialGradient(
      moonX - moonR * 0.25,
      moonY - moonR * 0.25,
      moonR * 0.1,
      moonX,
      moonY,
      moonR * 1.1
    );
    mGrad.addColorStop(0, '#ffffff');
    mGrad.addColorStop(0.68, '#e6effa');
    mGrad.addColorStop(1, '#adc7e3');
    ctx.fillStyle = mGrad;
    ctx.fillRect(moonX - moonR, moonY - moonR, moonR * 2, moonR * 2);
    ctx.fillStyle = 'rgba(128,154,186,0.2)';
    ctx.beginPath();
    ctx.arc(moonX + moonR * 0.24, moonY - moonR * 0.18, moonR * 0.22, 0, Math.PI * 2);
    ctx.arc(moonX - moonR * 0.3, moonY + moonR * 0.2, moonR * 0.18, 0, Math.PI * 2);
    ctx.arc(moonX + moonR * 0.08, moonY + moonR * 0.34, moonR * 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Base water body
    const sea = ctx.createLinearGradient(0, hy, 0, h);
    sea.addColorStop(0, '#0d2645');
    sea.addColorStop(0.45, '#07172d');
    sea.addColorStop(1, '#030812');
    ctx.fillStyle = sea;
    ctx.fillRect(0, hy, w, h - hy);

    // Horizon glow mist
    const mist = ctx.createRadialGradient(moonX, hy, 4, moonX, hy, w * 0.55);
    mist.addColorStop(0, 'rgba(150,205,255,0.26)');
    mist.addColorStop(1, 'rgba(10,30,58,0)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, hy - 28, w, 68);

    // Moonlight reflection shimmer ribbons
    const shimmerCount = 30;
    for (let i = 0; i < shimmerCount; i++) {
      const f = i / shimmerCount;
      const sy = hy + 4 + f * (h - hy - 10);
      const sway = Math.sin(t * 2.1 + i * 1.37) * (6 + f * 18);
      const sw = (moonR * 1.1 + f * moonR * 4.2) * (0.52 + 0.48 * Math.sin(t * 1.8 + i * 2.2));
      const a = (1 - f * 0.55) * (0.12 + 0.22 * Math.abs(Math.sin(t * 1.6 + i * 0.9)));
      ctx.fillStyle = 'rgba(216,238,255,' + a.toFixed(3) + ')';
      ctx.fillRect(moonX + sway - sw * 0.5, sy, sw, 1.5 + f * 2.4);
    }

    // 4 parallax sine wave layers
    const layers = [
      { y: 0.08, amp: 0.015, f1: 0.018, f2: 0.036, s1: 0.45, s2: 0.30, fill: '#0c233f', rim: 'rgba(130,192,240,0.25)' },
      { y: 0.28, amp: 0.023, f1: 0.014, f2: 0.028, s1: 0.72, s2: 0.48, fill: '#091b33', rim: 'rgba(155,212,250,0.34)' },
      { y: 0.52, amp: 0.031, f1: 0.011, f2: 0.024, s1: 1.05, s2: 0.65, fill: '#061326', rim: 'rgba(182,226,255,0.42)' },
      { y: 0.78, amp: 0.038, f1: 0.0085, f2: 0.019, s1: 1.42, s2: 0.92, fill: '#030914', rim: 'rgba(205,235,255,0.5)' }
    ];
    const step = Math.max(8, Math.round(w / 44));
    for (let li = 0; li < layers.length; li++) {
      const L = layers[li];
      const baseY = hy + (h - hy) * L.y;
      const amp = clamp(h * L.amp, 4, 28);

      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w + step; x += step) {
        const y =
          baseY +
          Math.sin(x * L.f1 + t * L.s1 + li * 1.4) * amp +
          Math.sin(x * L.f2 - t * L.s2 + li) * amp * 0.42;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = L.fill;
      ctx.fill();

      // Moonlit wave crest line
      ctx.beginPath();
      for (let x = 0; x <= w + step; x += step) {
        const y =
          baseY +
          Math.sin(x * L.f1 + t * L.s1 + li * 1.4) * amp +
          Math.sin(x * L.f2 - t * L.s2 + li) * amp * 0.42;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = L.rim;
      ctx.lineWidth = li === 3 ? 1.8 : 1.2;
      ctx.stroke();
    }
  }

  function renderAurora(ctx, w, h, t) {
    // Polar night sky
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.86);
    sky.addColorStop(0, '#020409');
    sky.addColorStop(0.42, '#061224');
    sky.addColorStop(1, '#0c233a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    drawStars(ctx, w, h, t, 0.72, 0.95);

    // 3 flowing aurora curtains using pre-baked vertical ray textures
    const curtains = [
      { tex: 0, baseY: 0.34, amp: 0.065, hFrac: 0.30, freq: 5.2, speed: 0.38, alpha: 0.65, rayFreq: 26 },
      { tex: 1, baseY: 0.47, amp: 0.075, hFrac: 0.35, freq: 6.4, speed: 0.52, alpha: 0.88, rayFreq: 34 },
      { tex: 2, baseY: 0.55, amp: 0.055, hFrac: 0.28, freq: 7.2, speed: -0.44, alpha: 0.62, rayFreq: 28 }
    ];
    const slices = 44;
    const sliceW = w / slices + 2.2;

    ctx.globalCompositeOperation = 'lighter';
    for (let ci = 0; ci < curtains.length; ci++) {
      const C = curtains[ci];
      const tex = sprites.auroraTex[C.tex];
      for (let i = 0; i < slices; i++) {
        const u = i / (slices - 1);
        const wave =
          Math.sin(u * C.freq + t * C.speed + ci * 1.9) * C.amp +
          Math.cos(u * (C.freq * 1.8) - t * (C.speed * 0.7)) * (C.amp * 0.38);
        const bottomY = h * (C.baseY + wave);
        const ribH = h * C.hFrac * (0.72 + 0.34 * Math.sin(u * 9.5 + t * 0.65 + ci));
        const ray =
          (0.38 + 0.62 * Math.sin(u * C.rayFreq + t * 1.15 + ci * 2.1)) *
          (0.62 + 0.38 * Math.sin(u * 10.5 - t * 0.5));
        const edgeFade = Math.sin(u * Math.PI);
        ctx.globalAlpha = clamp(ray * C.alpha * (0.28 + 0.72 * edgeFade), 0, 1);
        ctx.drawImage(tex, u * w - sliceW * 0.5, bottomY - ribH, sliceW, ribH);
      }
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;

    // Distant ridge silhouette
    ctx.fillStyle = '#091521';
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let i = 0; i <= ridgeSegs; i++) {
      ctx.lineTo((i / ridgeSegs) * w, auroraRidge1[i] * h);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Subtle aurora rim glow on distant peaks
    ctx.strokeStyle = 'rgba(56,238,196,0.22)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i <= ridgeSegs; i++) {
      const px = (i / ridgeSegs) * w;
      const py = auroraRidge1[i] * h;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Foreground ridge silhouette
    ctx.fillStyle = '#030810';
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let i = 0; i <= ridgeSegs; i++) {
      ctx.lineTo((i / ridgeSegs) * w, auroraRidge2[i] * h);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Calm reflective fjord strip at bottom
    const lakeY = h * 0.89;
    const lakeG = ctx.createLinearGradient(0, lakeY, 0, h);
    lakeG.addColorStop(0, '#040d18');
    lakeG.addColorStop(1, '#02050c');
    ctx.fillStyle = lakeG;
    ctx.fillRect(0, lakeY, w, h - lakeY);

    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 14; i++) {
      const rx = ((i + 0.5) / 14) * w;
      const ry = lakeY + ((i * 19) % 10) * ((h - lakeY) / 12);
      const rw = w * (0.06 + 0.08 * Math.sin(t * 0.9 + i));
      ctx.globalAlpha = 0.08 + 0.06 * Math.sin(t * 1.4 + i * 1.7);
      ctx.fillStyle = i % 2 === 0 ? '#2df5a8' : '#a855f7';
      ctx.fillRect(rx - rw * 0.5, ry, rw, 2);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  function renderFirefly(ctx, w, h, t) {
    // Deep forest twilight sky
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#040812');
    bg.addColorStop(0.55, '#0a1c28');
    bg.addColorStop(1, '#0c2420');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    drawStars(ctx, w, h, t, 0.45, 0.72);

    // Crescent moon & warm soft halo
    const mx = w * 0.24;
    const my = h * 0.2;
    const mSize = clamp(Math.min(w, h) * 0.22, 46, 128);
    const halo = ctx.createRadialGradient(mx, my, mSize * 0.14, mx, my, mSize * 1.35);
    halo.addColorStop(0, 'rgba(255,244,185,0.28)');
    halo.addColorStop(0.5, 'rgba(195,215,175,0.08)');
    halo.addColorStop(1, 'rgba(12,26,34,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(mx, my, mSize * 1.35, 0, Math.PI * 2);
    ctx.fill();
    if (sprites.crescent) {
      ctx.drawImage(sprites.crescent, mx - mSize * 0.5, my - mSize * 0.5, mSize, mSize);
    }

    // Soft forest mist band
    const mistY = h * 0.74;
    const mist = ctx.createLinearGradient(0, mistY - h * 0.14, 0, h);
    mist.addColorStop(0, 'rgba(42,108,92,0)');
    mist.addColorStop(0.5, 'rgba(32,96,78,0.16)');
    mist.addColorStop(1, 'rgba(6,16,14,0.35)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, mistY - h * 0.14, w, h * 0.4);

    // Pine tree silhouettes (back & front layers)
    for (let i = 0; i < pineTrees.length; i++) {
      const tr = pineTrees[i];
      const tx = tr.x * w;
      const th = tr.h * h;
      const tw = tr.w * Math.max(w, h * 0.65);
      const baseY = h + 4;
      ctx.fillStyle = tr.layer === 0 ? '#07171a' : '#030a0b';

      // Trunk
      ctx.fillRect(tx - tw * 0.08, baseY - th * 0.25, tw * 0.16, th * 0.25);
      // 3 conifer tiers
      for (let tier = 0; tier < 3; tier++) {
        const tierTop = baseY - th * (0.48 + tier * 0.26);
        const tierBot = baseY - th * (0.14 + tier * 0.22);
        const tierW = tw * (0.58 - tier * 0.12);
        ctx.beginPath();
        ctx.moveTo(tx, tierTop);
        ctx.lineTo(tx - tierW, tierBot);
        ctx.lineTo(tx + tierW, tierBot);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Gentle swaying foreground grass
    ctx.strokeStyle = '#030908';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    for (let i = 0; i < grassBlades.length; i++) {
      const g = grassBlades[i];
      const gx = g.x * w;
      const gh = g.h * h;
      const sway = Math.sin(t * 1.3 + g.phase) * gh * 0.14;
      ctx.beginPath();
      ctx.moveTo(gx, h + 2);
      ctx.quadraticCurveTo(gx + sway * 0.5, h - gh * 0.55, gx + g.lean * w + sway, h - gh);
      ctx.stroke();
    }

    // 40 glowing wandering fireflies
    ctx.globalCompositeOperation = 'lighter';
    const baseFly = clamp(Math.min(w, h) * 0.048, 12, 32);
    for (let i = 0; i < fireflies.length; i++) {
      const f = fireflies[i];
      const fx = (f.bx + Math.sin(t * f.fx + f.px) * f.ax) * w;
      const fy = (f.by + Math.cos(t * f.fy + f.py) * f.ay) * h;
      const rawPulse = 0.5 + 0.5 * Math.sin(t * f.blinkSpeed + f.blinkPhase);
      const glow = 0.18 + Math.pow(rawPulse, 2.2) * 0.82;
      const r = baseFly * f.size * (0.78 + 0.35 * glow);
      ctx.globalAlpha = glow;
      ctx.drawImage(sprites.firefly[f.tint], fx - r, fy - r, r * 2, r * 2);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  function renderLava(ctx, w, h, t, dt) {
    // Cozy deep plum/burgundy backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0a0411');
    bg.addColorStop(0.5, '#190621');
    bg.addColorStop(1, '#120418');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle warm base glow from lamp heater
    const baseGlow = ctx.createRadialGradient(w * 0.5, h * 1.05, 8, w * 0.5, h * 0.95, h * 0.65);
    baseGlow.addColorStop(0, 'rgba(255,104,20,0.42)');
    baseGlow.addColorStop(0.45, 'rgba(255,44,120,0.16)');
    baseGlow.addColorStop(1, 'rgba(18,4,24,0)');
    ctx.fillStyle = baseGlow;
    ctx.fillRect(0, 0, w, h);

    // 7 metaball wax blobs rendered with 'lighter' additive blend
    const minSide = Math.min(w, h);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < lavaBlobs.length; i++) {
      const b = lavaBlobs[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      // Gentle buoyant convection currents & soft bounds
      if (b.y < 0.14) b.vy = Math.abs(b.vy) * 0.98 + 0.008 * dt;
      if (b.y > 0.88) b.vy = -Math.abs(b.vy) * 0.98 - 0.008 * dt;
      if (b.x < 0.18) b.vx = Math.abs(b.vx);
      if (b.x > 0.82) b.vx = -Math.abs(b.vx);

      b.vy += Math.sin(t * 0.42 + b.phase) * 0.009 * dt;
      b.vx += Math.cos(t * 0.31 + b.phase) * 0.006 * dt;
      b.vx = clamp(b.vx, -0.04, 0.04);
      b.vy = clamp(b.vy, -0.06, 0.06);

      const sq = Math.sin(t * b.ws + b.phase);
      const rad = b.r * minSide * (1.28 + 0.14 * sq);
      const rx = rad * (1 + 0.1 * sq);
      const ry = rad * (1 - 0.09 * sq);

      ctx.globalAlpha = 0.92;
      ctx.drawImage(sprites.lava[b.c], b.x * w - rx, b.y * h - ry, rx * 2, ry * 2);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;

    // Soft glass edge reflections & vignette
    const vig = ctx.createRadialGradient(
      w * 0.5,
      h * 0.5,
      minSide * 0.25,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.72
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(5,2,10,0.52)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    // Delicate molten pool highlight along bottom edge
    const pool = ctx.createLinearGradient(0, h - h * 0.09, 0, h);
    pool.addColorStop(0, 'rgba(255,115,24,0)');
    pool.addColorStop(1, 'rgba(255,105,36,0.28)');
    ctx.fillStyle = pool;
    ctx.fillRect(0, h - h * 0.09, w, h * 0.09);
  }

  function renderSynthwave(ctx, w, h, t, dt) {
    const rawSpeed = Math.max(0, Number(VF6.state && VF6.state.speedKmh) || 0);
    const desiredSpeed = 14 + rawSpeed; // gentle idle drift when parked
    synthState.smoothSpeed += (desiredSpeed - synthState.smoothSpeed) * Math.min(1, dt * 4);

    const rawGx = clamp(Number(VF6.state && VF6.state.gx) || 0, -1.4, 1.4);
    synthState.smoothGx += (rawGx - synthState.smoothGx) * Math.min(1, dt * 5);

    synthState.roadOffset = (synthState.roadOffset + synthState.smoothSpeed * dt * 0.044) % 1;
    synthState.mountainScroll += synthState.smoothSpeed * dt * 0.008;

    const cx = w * 0.5 - synthState.smoothGx * w * 0.045;
    const hy = h * 0.52;
    const rollRad = -synthState.smoothGx * 0.125;
    const pad = Math.max(w, h) * 0.42;

    // Background sky (drawn unrotated to cover edges)
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.65);
    sky.addColorStop(0, '#070212');
    sky.addColorStop(0.36, '#1f0738');
    sky.addColorStop(0.68, '#66135d');
    sky.addColorStop(1, '#c92a76');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    drawStars(ctx, w, h, t, 0.36, 0.85);

    ctx.save();
    ctx.translate(cx, hy);
    ctx.rotate(rollRad);

    // Wide ground plane behind grid
    const gnd = ctx.createLinearGradient(0, 0, 0, h * 0.55 + pad);
    gnd.addColorStop(0, '#220636');
    gnd.addColorStop(0.28, '#10031c');
    gnd.addColorStop(1, '#06010d');
    ctx.fillStyle = gnd;
    ctx.fillRect(-pad - w, 0, w * 2 + pad * 2, h + pad);

    // Retro striped sun
    const sunR = clamp(Math.min(w, h) * 0.21, 44, 155);
    const sunY = -sunR * 0.12;
    const sunHalo = ctx.createRadialGradient(0, sunY, sunR * 0.4, 0, sunY, sunR * 2.3);
    sunHalo.addColorStop(0, 'rgba(255,112,135,0.48)');
    sunHalo.addColorStop(0.45, 'rgba(255,42,133,0.18)');
    sunHalo.addColorStop(1, 'rgba(110,12,92,0)');
    ctx.fillStyle = sunHalo;
    ctx.beginPath();
    ctx.arc(0, sunY, sunR * 2.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(0, sunY, sunR, 0, Math.PI * 2);
    ctx.clip();
    const sunGrad = ctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
    sunGrad.addColorStop(0, '#fff27a');
    sunGrad.addColorStop(0.46, '#ff8e2b');
    sunGrad.addColorStop(1, '#ff2684');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(-sunR, sunY - sunR, sunR * 2, sunR * 2);

    // Moving retro cutout slices on lower half
    ctx.fillStyle = '#380a43';
    for (let i = 0; i < 6; i++) {
      const p = ((i / 6) + t * 0.08) % 1;
      const sy = sunY + sunR * (0.04 + p * 0.94);
      const sh = sunR * (0.02 + p * 0.085);
      ctx.fillRect(-sunR - 2, sy, sunR * 2 + 4, sh);
    }
    ctx.restore();

    // Neon flanking mountains (left & right canyon framing the sun)
    const mSpan = w * 0.72 + pad * 0.4;
    ctx.fillStyle = '#140424';
    ctx.strokeStyle = '#ff2de0';
    ctx.lineWidth = 2;

    function drawMountainSide(dir) {
      ctx.beginPath();
      ctx.moveTo(dir * (sunR * 0.55), 0);
      const pts = 10;
      for (let i = 1; i <= pts; i++) {
        const u = i / pts;
        const px = dir * (sunR * 0.55 + u * mSpan);
        const ridgeH =
          (Math.sin(u * 8.2 + synthState.mountainScroll * 0.35 + dir) * 0.38 +
            0.52 +
            0.28 * Math.cos(u * 17.5 - synthState.mountainScroll * 0.15)) *
          sunR *
          (0.32 + u * 0.85);
        ctx.lineTo(px, -Math.max(4, ridgeH));
      }
      ctx.lineTo(dir * (sunR * 0.55 + mSpan), 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    drawMountainSide(-1);
    drawMountainSide(1);

    // Horizon neon glow seam
    const horGlow = ctx.createLinearGradient(-w, 0, w, 0);
    horGlow.addColorStop(0, 'rgba(0,240,255,0.18)');
    horGlow.addColorStop(0.5, 'rgba(255,68,214,0.95)');
    horGlow.addColorStop(1, 'rgba(0,240,255,0.18)');
    ctx.strokeStyle = horGlow;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-w - pad, 0);
    ctx.lineTo(w + pad, 0);
    ctx.stroke();

    // 3D perspective road & outer neon grid
    const roadBottomH = h * 0.55 + pad * 0.4;
    const roadHalfBottom = Math.min(w * 0.36, 260);
    const roadHalfTop = 10;

    // Dark road strip
    ctx.fillStyle = 'rgba(8,2,18,0.85)';
    ctx.beginPath();
    ctx.moveTo(-roadHalfTop, 0);
    ctx.lineTo(roadHalfTop, 0);
    ctx.lineTo(roadHalfBottom, roadBottomH);
    ctx.lineTo(-roadHalfBottom, roadBottomH);
    ctx.closePath();
    ctx.fill();

    // Horizontal perspective grid lines (true 1/z projection)
    const rows = 15;
    for (let i = 0; i < rows; i++) {
      const z = (i + 1 - synthState.roadOffset) / rows; // 0 = far, 1 = near
      const p = Math.pow(z, 2.35);
      const y = p * roadBottomH;
      const alpha = clamp(0.18 + p * 0.8, 0.15, 0.95);
      ctx.strokeStyle = 'rgba(255,48,220,' + (alpha * 0.72).toFixed(3) + ')';
      ctx.lineWidth = 1 + p * 1.4;
      ctx.beginPath();
      ctx.moveTo(-w - pad, y);
      ctx.lineTo(w + pad, y);
      ctx.stroke();
    }

    // Converging side grid lines (outer synth plane)
    for (let k = -7; k <= 7; k++) {
      if (k === 0) continue;
      const isEdge = Math.abs(k) === 1;
      const topX = k * roadHalfTop * 1.2;
      const botX =
        Math.sign(k) * (roadHalfBottom + (Math.abs(k) - 1) * (w * 0.16));
      ctx.strokeStyle = isEdge ? '#00f0ff' : 'rgba(176,48,255,0.52)';
      ctx.lineWidth = isEdge ? 2.6 : 1.2;
      ctx.beginPath();
      ctx.moveTo(isEdge ? Math.sign(k) * roadHalfTop : topX, 0);
      ctx.lineTo(isEdge ? Math.sign(k) * roadHalfBottom : botX, roadBottomH);
      ctx.stroke();
    }

    // Dashed glowing center highway stripe
    ctx.strokeStyle = '#ffdf6b';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 8; i++) {
      const z0 = (i + 1 - synthState.roadOffset) / 8;
      const z1 = Math.max(0, z0 - 0.055);
      const y0 = Math.pow(z0, 2.35) * roadBottomH;
      const y1 = Math.pow(z1, 2.35) * roadBottomH;
      ctx.globalAlpha = clamp(z0, 0.15, 0.95);
      ctx.beginPath();
      ctx.moveTo(0, y1);
      ctx.lineTo(0, y0);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Extra speed streaks when moving fast
    if (rawSpeed > 22) {
      const intensity = clamp((rawSpeed - 22) / 90, 0, 1);
      ctx.strokeStyle = 'rgba(0,245,255,' + (intensity * 0.45).toFixed(3) + ')';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < synthSpeedLines.length; i++) {
        const sl = synthSpeedLines[i];
        sl.z = (sl.z + dt * (1.2 + intensity * 1.8)) % 1;
        const p = sl.z * sl.z;
        const sx = sl.side * (roadHalfBottom * 0.8 + p * w * 0.45);
        const sy = (sl.y - 0.35) * h * (0.4 + p * 0.85);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + sl.side * sl.len * w * p, sy + (sy * 0.25));
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  function sampleSpectrumTargets(t) {
    const half = BAR_COUNT / 2;
    let analyser = null;
    let boost = 1;

    if (micActive && micAnalyser) {
      analyser = micAnalyser;
      boost = 1.18;
    } else if (soundEnabled && soundAnalyser && !document.hidden) {
      analyser = soundAnalyser;
      boost = 1.55;
    }

    let bassSum = 0;
    if (analyser) {
      analyser.getByteFrequencyData(freqBuf);
      for (let i = 0; i < 6; i++) {
        bassSum += freqBuf[i];
      }
      const bassRaw = clamp((bassSum / (6 * 255)) * boost, 0, 1);
      specState.bass += (bassRaw - specState.bass) * 0.36;

      for (let k = 0; k < half; k++) {
        // Log-ish bin mapping (bass at center, highs at edges)
        const bin = Math.min(
          freqBuf.length - 1,
          Math.floor(Math.pow(k / half, 1.45) * (freqBuf.length * 0.68)) + 1
        );
        const val = clamp((freqBuf[bin] / 255) * boost, 0.04, 1);
        const leftIdx = half - 1 - k;
        const rightIdx = half + k;
        specVals[leftIdx] += (val - specVals[leftIdx]) * (val > specVals[leftIdx] ? 0.46 : 0.16);
        specVals[rightIdx] = specVals[leftIdx];
      }
    } else {
      // Smooth simulated wave spectrum (works immediately without mic/sound)
      const beatPulse = Math.pow(0.5 + 0.5 * Math.sin(t * 2.85), 3.0);
      const bassRaw = 0.28 + beatPulse * 0.52;
      specState.bass += (bassRaw - specState.bass) * 0.24;

      for (let k = 0; k < half; k++) {
        const u = k / half;
        const env = 1 - u * 0.55;
        const wave =
          0.32 +
          0.26 * Math.sin(t * 3.1 - u * 7.2) +
          0.2 * Math.sin(t * 5.2 + u * 11.4) +
          0.16 * Math.cos(t * 2.0 - u * 4.5);
        const target = clamp((wave + beatPulse * (1 - u) * 0.46) * env, 0.07, 0.96);
        const leftIdx = half - 1 - k;
        const rightIdx = half + k;
        specVals[leftIdx] += (target - specVals[leftIdx]) * 0.22;
        specVals[rightIdx] = specVals[leftIdx];
      }
    }

    // Update peak hold caps
    for (let i = 0; i < BAR_COUNT; i++) {
      if (specVals[i] >= specPeaks[i]) specPeaks[i] = specVals[i];
      else specPeaks[i] = Math.max(0.05, specPeaks[i] - 0.0085);
    }

    // Bass echo ripple trigger
    if (specState.bass - specState.prevBass > 0.11 && specState.bass > 0.5 && specState.rippleAlpha < 0.2) {
      specState.ripple = 0;
      specState.rippleAlpha = 0.72;
    }
    specState.prevBass = specState.bass;
  }

  function renderSpectrum(ctx, w, h, t, dt) {
    sampleSpectrumTargets(t);

    // Midnight obsidian backdrop
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 10, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    bg.addColorStop(0, '#101228');
    bg.addColorStop(0.55, '#070814');
    bg.addColorStop(1, '#03040a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.5;
    const minSide = Math.min(w, h);
    const baseR = minSide * (0.21 + specState.bass * 0.065);

    // Ambient bass halo
    const aura = ctx.createRadialGradient(cx, cy, baseR * 0.25, cx, cy, baseR * 2.5);
    aura.addColorStop(0, 'rgba(46,255,199,' + (0.14 + specState.bass * 0.22).toFixed(3) + ')');
    aura.addColorStop(0.5, 'rgba(255,79,163,' + (0.08 + specState.bass * 0.14).toFixed(3) + ')');
    aura.addColorStop(1, 'rgba(8,10,20,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, baseR * 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Expanding bass ripple ring
    if (specState.rippleAlpha > 0.01) {
      specState.ripple += dt * minSide * 0.42;
      specState.rippleAlpha = Math.max(0, specState.rippleAlpha - dt * 1.15);
      ctx.strokeStyle = 'rgba(255,79,163,' + specState.rippleAlpha.toFixed(3) + ')';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(cx, cy, baseR + specState.ripple, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Bass concentric circles
    ctx.strokeStyle = 'rgba(46,255,199,' + (0.45 + specState.bass * 0.48).toFixed(3) + ')';
    ctx.lineWidth = 2.6 + specState.bass * 2;
    ctx.beginPath();
    ctx.arc(cx, cy, baseR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,79,163,' + (0.28 + specState.bass * 0.45).toFixed(3) + ')';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, baseR * 1.14, 0, Math.PI * 2);
    ctx.stroke();

    // Rotating subtle ticks around bass circle
    const ticks = 36;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * 0.18);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.5;
    const tickR0 = baseR * 1.24;
    const tickR1 = baseR * (1.29 + specState.bass * 0.05);
    for (let i = 0; i < ticks; i++) {
      const a = (i / ticks) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * tickR0, Math.sin(a) * tickR0);
      ctx.lineTo(Math.cos(a) * tickR1, Math.sin(a) * tickR1);
      ctx.stroke();
    }
    ctx.restore();

    // 48 symmetric vertical capsule bars (mirrored up/down across center)
    const totalW = Math.min(w * 0.9, 860);
    const startX = cx - totalW * 0.5;
    const step = totalW / BAR_COUNT;
    const barW = Math.max(2, step * 0.62);
    const maxHalfH = Math.min(h * 0.34, minSide * 0.42);

    // Subtle midline
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(startX, cy - 0.5, totalW, 1);

    for (let i = 0; i < BAR_COUNT; i++) {
      const v = specVals[i];
      const pk = specPeaks[i];
      const halfH = Math.max(3, v * maxHalfH);
      const bx = startX + i * step + (step - barW) * 0.5;

      ctx.fillStyle = specColors[i];
      roundRectPath(ctx, bx, cy - halfH, barW, halfH * 2, barW * 0.5);
      ctx.fill();

      // Peak caps (top & bottom mirror)
      const capY = pk * maxHalfH + 4;
      ctx.fillStyle = 'rgba(255,255,255,0.78)';
      ctx.fillRect(bx, cy - capY, barW, 2);
      ctx.fillRect(bx, cy + capY - 2, barW, 2);
    }
  }

  function renderVinyl(ctx, w, h, t, dt) {
    // Cozy walnut studio backdrop
    const bg = ctx.createRadialGradient(w * 0.42, h * 0.38, 12, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
    bg.addColorStop(0, '#2a1b16');
    bg.addColorStop(0.5, '#150e0c');
    bg.addColorStop(1, '#080504');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Beat pulse (real audio when active, else calm 82 BPM rhythm)
    let beat = Math.pow(0.5 + 0.5 * Math.sin(t * ((82 / 60) * Math.PI * 2)), 3.2);
    if (micActive && micAnalyser) {
      micAnalyser.getByteFrequencyData(freqBuf);
      beat = clamp((freqBuf[1] + freqBuf[2] + freqBuf[3]) / (3 * 255), 0, 1);
    } else if (soundEnabled && soundAnalyser && !document.hidden) {
      soundAnalyser.getByteFrequencyData(freqBuf);
      beat = clamp(((freqBuf[1] + freqBuf[2] + freqBuf[3]) / (3 * 255)) * 1.4, 0, 1);
    }
    vinylState.beatPhase = beat;

    const isWide = w > h * 1.22;
    const minSide = Math.min(w, h);
    const discR = clamp(minSide * (isWide ? 0.38 : 0.4), 56, minSide * 0.43);
    const cx = isWide ? w * 0.44 : w * 0.5;
    const cy = isWide ? h * 0.52 : h * 0.52;

    // Warm reactive glow behind record
    const glow = ctx.createRadialGradient(cx, cy, discR * 0.7, cx, cy, discR * (1.42 + beat * 0.16));
    glow.addColorStop(0, 'rgba(245,130,72,' + (0.22 + beat * 0.18).toFixed(3) + ')');
    glow.addColorStop(0.5, 'rgba(220,88,68,' + (0.08 + beat * 0.08).toFixed(3) + ')');
    glow.addColorStop(1, 'rgba(10,6,5,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, discR * (1.42 + beat * 0.16), 0, Math.PI * 2);
    ctx.fill();

    // Soft platter drop shadow
    ctx.fillStyle = 'rgba(0,0,0,0.52)';
    ctx.beginPath();
    ctx.arc(cx + 6, cy + 12, discR * 1.02, 0, Math.PI * 2);
    ctx.fill();

    // Advance rotation (smooth hypnotic 33⅓ RPM vibe)
    vinylState.angle = (vinylState.angle + dt * 2.05) % (Math.PI * 2);

    // Spinning vinyl record
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(vinylState.angle);
    if (sprites.vinyl) {
      ctx.drawImage(sprites.vinyl, -discR, -discR, discR * 2, discR * 2);
    }

    // Center MOCHI FM label
    const lblR = discR * 0.37;
    const lg = ctx.createLinearGradient(0, -lblR, 0, lblR);
    lg.addColorStop(0, '#f36d53');
    lg.addColorStop(0.52, '#f49a4c');
    lg.addColorStop(1, '#f7e4c6');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(0, 0, lblR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(65,30,18,0.45)';
    ctx.lineWidth = Math.max(1.2, lblR * 0.04);
    ctx.beginPath();
    ctx.arc(0, 0, lblR * 0.88, 0, Math.PI * 2);
    ctx.stroke();

    // Dark badge band
    ctx.fillStyle = 'rgba(34,18,14,0.88)';
    ctx.fillRect(-lblR * 0.78, -lblR * 0.24, lblR * 1.56, lblR * 0.42);

    ctx.fillStyle = '#fff3e2';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const fontSize = Math.max(9, Math.round(lblR * 0.27));
    ctx.font = '700 ' + fontSize + 'px -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif';
    ctx.fillText('MOCHI FM', 0, -lblR * 0.03);

    const subSize = Math.max(6, Math.round(lblR * 0.14));
    ctx.fillStyle = '#4a2417';
    ctx.font = '600 ' + subSize + 'px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText('33⅓ RPM', 0, lblR * 0.46);

    // Spindle hole
    ctx.fillStyle = '#1a110e';
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(3, discR * 0.038), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,235,210,0.45)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();

    // Fixed diagonal specular sheen on spinning vinyl grooves
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, discR * 0.98, 0, Math.PI * 2);
    ctx.arc(cx, cy, discR * 0.37, 0, Math.PI * 2, true);
    ctx.clip();
    ctx.fillStyle = 'rgba(255,244,230,0.09)';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, discR, -0.78, -0.22);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, discR, Math.PI - 0.78, Math.PI - 0.22);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Articulated metallic tonearm landing on outer groove
    const px = clamp(cx + discR * (isWide ? 1.15 : 0.78), 24, w - 24);
    const py = clamp(cy - discR * (isWide ? 0.66 : 0.96), 24, h - 24);
    const tx = cx + discR * 0.66;
    const ty = cy + discR * 0.14;
    const armLen = Math.hypot(tx - px, ty - py);
    const armAng = Math.atan2(ty - py, tx - px) + Math.sin(t * 0.65) * 0.008;

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(armAng);
    // Shadow
    ctx.strokeStyle = 'rgba(0,0,0,0.42)';
    ctx.lineWidth = Math.max(4, discR * 0.055);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-discR * 0.15, 6);
    ctx.lineTo(armLen, 8);
    ctx.stroke();

    // Metallic arm tube
    const armGrad = ctx.createLinearGradient(0, -4, 0, 4);
    armGrad.addColorStop(0, '#f0ece8');
    armGrad.addColorStop(0.5, '#9d9590');
    armGrad.addColorStop(1, '#58514d');
    ctx.strokeStyle = armGrad;
    ctx.lineWidth = Math.max(3.5, discR * 0.044);
    ctx.beginPath();
    ctx.moveTo(-discR * 0.16, 0);
    ctx.lineTo(armLen * 0.88, 0);
    ctx.stroke();

    // Counterweight
    ctx.fillStyle = '#36312f';
    ctx.fillRect(-discR * 0.23, -discR * 0.06, discR * 0.12, discR * 0.12);

    // Headshell & glowing amber stylus indicator
    ctx.save();
    ctx.translate(armLen * 0.88, 0);
    ctx.rotate(0.28);
    ctx.fillStyle = '#1f1b1a';
    roundRectPath(ctx, 0, -discR * 0.045, discR * 0.18, discR * 0.09, 3);
    ctx.fill();
    ctx.fillStyle = '#ffaa44';
    ctx.beginPath();
    ctx.arc(discR * 0.12, 0, Math.max(2, discR * 0.022), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.restore();

    // Tonearm pivot base
    ctx.fillStyle = '#2d2624';
    ctx.beginPath();
    ctx.arc(px, py, Math.max(10, discR * 0.11), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#998f88';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#d4cbc4';
    ctx.beginPath();
    ctx.arc(px, py, Math.max(4, discR * 0.042), 0, Math.PI * 2);
    ctx.fill();

    // Musical notes drifting upward on beat
    vinylState.noteTimer -= dt * (1 + beat * 0.9);
    if (vinylState.noteTimer <= 0 && vinylState.notes.length < 16) {
      vinylState.noteTimer = rand(0.55, 0.95);
      vinylState.notes.push({
        x: tx + rand(-discR * 0.28, discR * 0.12),
        y: ty + rand(-discR * 0.18, discR * 0.12),
        vx: rand(-10, 14),
        vy: rand(-48, -28),
        life: 0,
        maxLife: rand(2.2, 3.6),
        size: clamp(minSide * rand(0.048, 0.075), 14, 34),
        glyph: NOTE_GLYPHS[Math.floor(Math.random() * NOTE_GLYPHS.length)],
        sway: rand(0, Math.PI * 2),
        color: Math.random() < 0.5 ? '#ffca7a' : '#ff8c78'
      });
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = vinylState.notes.length - 1; i >= 0; i--) {
      const n = vinylState.notes[i];
      n.life += dt;
      if (n.life >= n.maxLife) {
        vinylState.notes.splice(i, 1);
        continue;
      }
      const p = n.life / n.maxLife;
      n.y += n.vy * dt;
      n.x += (n.vx + Math.sin(t * 2.4 + n.sway) * 14) * dt;
      const alpha = p < 0.15 ? p / 0.15 : 1 - (p - 0.15) / 0.85;
      ctx.globalAlpha = clamp(alpha, 0, 1) * 0.88;
      ctx.fillStyle = n.color;
      ctx.font = Math.round(n.size * (0.9 + p * 0.25)) + 'px Georgia, serif';
      ctx.fillText(n.glyph, n.x, n.y);
    }
    ctx.globalAlpha = 1;
  }


  function seeded(i, salt) { const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453; return x - Math.floor(x); }
  function skyGradient(ctx, w, h, stops) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    stops.forEach(function (stop) { g.addColorStop(stop[0], stop[1]); });
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }
  function floatingParticles(ctx, w, h, t, count, color, speed, size) {
    for (let i = 0; i < count; i++) {
      const x = ((seeded(i, 1) + t * speed * (0.25 + seeded(i, 2))) % 1) * w;
      const y = ((seeded(i, 3) + t * speed * 0.55 * (0.4 + seeded(i, 4))) % 1) * h;
      const r = size * (0.55 + seeded(i, 5));
      ctx.globalAlpha = 0.28 + 0.62 * Math.abs(Math.sin(t * (0.7 + seeded(i, 6)) + i));
      ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function renderForest(ctx, w, h, t) {
    skyGradient(ctx, w, h, [[0,'#02120c'],[0.58,'#0b2e1f'],[1,'#04140d']]);
    drawStars(ctx, w, h, t, 0.42, 0.55);
    for (let layer = 0; layer < 3; layer++) {
      const base = h * (0.58 + layer * 0.14);
      ctx.fillStyle = ['#0d3524','#08251a','#04170f'][layer];
      for (let i = 0; i < 11; i++) {
        const x = (i / 10) * w + Math.sin(i * 7 + layer) * 8;
        const treeH = h * (0.30 + seeded(i, layer + 8) * 0.16);
        ctx.beginPath(); ctx.moveTo(x, base - treeH); ctx.lineTo(x - treeH * 0.24, base); ctx.lineTo(x + treeH * 0.24, base); ctx.closePath(); ctx.fill();
      }
      ctx.fillRect(0, base, w, h - base);
      ctx.fillStyle = 'rgba(220,255,235,' + (0.05 + layer * 0.025) + ')';
      ctx.fillRect(0, base - 8 + Math.sin(t * 0.35 + layer) * 5, w, 18);
    }
    floatingParticles(ctx, w, h, t, 42, '#bbf7d0', 0.008, 1.7);
  }
  function renderSunset(ctx, w, h, t) {
    skyGradient(ctx, w, h, [[0,'#2b1055'],[0.48,'#9a3412'],[0.68,'#f59e0b'],[1,'#111827']]);
    const sx = w * 0.5, sy = h * 0.63, sr = Math.min(w, h) * 0.19;
    const glow = ctx.createRadialGradient(sx, sy, sr * 0.2, sx, sy, sr * 3.4);
    glow.addColorStop(0,'rgba(255,214,120,.75)'); glow.addColorStop(1,'rgba(255,120,60,0)');
    ctx.fillStyle = glow; ctx.fillRect(0,0,w,h);
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0b1d33'; ctx.fillRect(0, h * 0.68, w, h * 0.32);
    for (let i = 0; i < 34; i++) {
      const y = h * 0.70 + seeded(i, 12) * h * 0.27;
      const len = 18 + seeded(i, 13) * w * 0.16;
      const x = sx - len / 2 + Math.sin(t * 1.4 + i) * 14;
      ctx.globalAlpha = 0.18 + seeded(i, 14) * 0.45; ctx.fillStyle = '#fbbf24'; ctx.fillRect(x, y, len, 2);
    }
    ctx.globalAlpha = 1;
  }
  function renderSnow(ctx, w, h, t) {
    skyGradient(ctx, w, h, [[0,'#020617'],[0.65,'#172554'],[1,'#334155']]);
    drawStars(ctx, w, h, t, 0.55, 0.7);
    ctx.fillStyle = '#e2e8f0'; ctx.beginPath(); ctx.ellipse(w * 0.5, h * 1.08, w * 0.72, h * 0.28, 0, Math.PI, Math.PI * 2); ctx.fill();
    floatingParticles(ctx, w, h, t, 130, '#ffffff', 0.018, 2.1);
  }
  function renderGalaxy(ctx, w, h, t) {
    skyGradient(ctx, w, h, [[0,'#020617'],[0.55,'#1e1b4b'],[1,'#020617']]);
    drawStars(ctx, w, h, t, 1, 1);
    ctx.save(); ctx.translate(w * 0.5, h * 0.48); ctx.rotate(-0.42);
    for (let i = 0; i < 260; i++) {
      const a = seeded(i, 21) * Math.PI * 2;
      const r = Math.pow(seeded(i, 22), 0.62) * Math.min(w, h) * 0.46;
      const x = Math.cos(a + t * 0.018) * r * 1.55;
      const y = Math.sin(a + t * 0.018) * r * 0.38 + (seeded(i, 23) - 0.5) * 18;
      ctx.globalAlpha = 0.25 + seeded(i, 24) * 0.75;
      ctx.fillStyle = i % 5 === 0 ? '#f9a8d4' : (i % 3 === 0 ? '#93c5fd' : '#ffffff');
      ctx.beginPath(); ctx.arc(x, y, 0.7 + seeded(i, 25) * 1.8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore(); ctx.globalAlpha = 1;
  }
  function renderZen(ctx, w, h, t) {
    skyGradient(ctx, w, h, [[0,'#0c1210'],[1,'#1c1917']]);
    const cx = w * 0.5, cy = h * 0.54;
    for (let i = 9; i >= 1; i--) {
      ctx.strokeStyle = 'rgba(214,211,209,' + (0.10 + i * 0.018) + ')'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(cx, cy, i * Math.min(w,h) * 0.052, i * Math.min(w,h) * 0.034, 0, 0, Math.PI * 2); ctx.stroke();
    }
    const breath = 1 + Math.sin(t * 0.55) * 0.035;
    ctx.fillStyle = '#292524'; ctx.beginPath(); ctx.ellipse(cx, cy, 42 * breath, 30 * breath, -0.15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(134,239,172,.85)'; ctx.beginPath(); ctx.arc(cx, cy - 42, 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(134,239,172,.65)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx, cy - 28); ctx.quadraticCurveTo(cx + 12, cy - 44, cx + 24, cy - 38); ctx.stroke();
    floatingParticles(ctx, w, h, t, 26, '#d9f99d', 0.005, 1.4);
  }
  function renderFocusRoad(ctx, w, h, t) {
    skyGradient(ctx, w, h, [[0,'#020617'],[0.55,'#0f172a'],[1,'#020617']]);
    drawStars(ctx, w, h, t, 0.48, 0.8);
    const horizon = h * 0.52, cx = w * 0.5;
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.moveTo(cx - w * 0.06, horizon); ctx.lineTo(cx + w * 0.06, horizon); ctx.lineTo(w * 0.96, h); ctx.lineTo(w * 0.04, h); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(94,234,212,.75)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx - w * 0.06, horizon); ctx.lineTo(w * 0.04, h); ctx.moveTo(cx + w * 0.06, horizon); ctx.lineTo(w * 0.96, h); ctx.stroke();
    for (let i = 0; i < 9; i++) {
      const p = ((i / 9) + (t * 0.16) % (1 / 9)) % 1;
      const y = horizon + Math.pow(p, 1.8) * (h - horizon);
      const len = 4 + p * 42;
      ctx.fillStyle = 'rgba(253,224,71,.92)'; ctx.fillRect(cx - 2 - p * 3, y, 4 + p * 6, len);
    }
    floatingParticles(ctx, w, h * 0.52, t, 24, '#bae6fd', 0.006, 1.3);
  }
  function renderCity(ctx, w, h, t) {
    skyGradient(ctx, w, h, [[0,'#090014'],[0.62,'#1e1b4b'],[1,'#020617']]);
    drawStars(ctx, w, h, t, 0.45, 0.55);
    for (let i = 0; i < 14; i++) {
      const bw = w / 12;
      const bh = h * (0.28 + seeded(i, 31) * 0.42);
      const x = i * bw - bw * 0.25, y = h - bh;
      ctx.fillStyle = i % 2 ? '#111827' : '#1f1635'; ctx.fillRect(x, y, bw * 0.86, bh);
      for (let r = 0; r < 9; r++) for (let c = 0; c < 3; c++) {
        if (seeded(i * 40 + r * 3 + c, 32) > 0.48) {
          ctx.globalAlpha = 0.45 + 0.5 * Math.abs(Math.sin(t + i + r));
          ctx.fillStyle = (r + c) % 3 === 0 ? '#22d3ee' : '#fbbf24';
          ctx.fillRect(x + 6 + c * bw * 0.24, y + 10 + r * bh / 10, 5, 7);
        }
      }
    }
    ctx.globalAlpha = 1;
  }
  function renderCoffee(ctx, w, h, t) {
    skyGradient(ctx, w, h, [[0,'#1c1008'],[0.62,'#3b2113'],[1,'#120b06']]);
    const cx = w * 0.5, cy = h * 0.62, cupW = Math.min(w, h) * 0.42, cupH = cupW * 0.58;
    ctx.fillStyle = 'rgba(255,183,77,.16)'; ctx.beginPath(); ctx.arc(cx, cy - cupH * 0.25, cupW * 0.95, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,237,213,.75)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      for (let j = 0; j <= 24; j++) {
        const p = j / 24;
        const x = cx + i * cupW * 0.22 + Math.sin(p * 7 + t * 1.6 + i) * 9 * p;
        const y = cy - cupH * 0.72 - p * cupH * 0.72;
        if (j === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.globalAlpha = 0.35 + 0.3 * Math.sin(t + i); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.rect(cx - cupW / 2, cy - cupH / 2, cupW, cupH); ctx.fill();
    ctx.fillStyle = '#78350f'; ctx.beginPath(); ctx.ellipse(cx, cy - cupH / 2 + 8, cupW * 0.43, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 12; ctx.beginPath(); ctx.arc(cx + cupW * 0.58, cy, cupW * 0.20, -1.2, 1.2); ctx.stroke();
    floatingParticles(ctx, w, h, t, 70, '#93c5fd', 0.028, 1.15);
  }

  /* v6.3: renderer cho 10 chủ đề mới */
  function makeSceneRenderer(cfg) {
    return function (ctx, w, h, t) {
      skyGradient(ctx, w, h, cfg.sky);
      if (cfg.stars) drawStars(ctx, w, h, t, cfg.stars, 0.8);
      const cx = w * 0.5;
      if (cfg.orb) {
        const oy = h * cfg.orbY + Math.sin(t * 0.6) * 6;
        const glow = ctx.createRadialGradient(cx, oy, 6, cx, oy, Math.min(w, h) * 0.42);
        glow.addColorStop(0, cfg.orbGlow); glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = cfg.orb;
        ctx.beginPath(); ctx.arc(cx, oy, Math.min(w, h) * 0.11, 0, Math.PI * 2); ctx.fill();
      }
      if (cfg.waves) {
        for (let layer = 0; layer < 3; layer++) {
          ctx.beginPath();
          const base = h * (0.62 + layer * 0.11);
          ctx.moveTo(0, h);
          for (let x = 0; x <= w; x += 8) {
            ctx.lineTo(x, base + Math.sin(x * 0.02 + t * (1 + layer * 0.4) + layer * 2) * (7 + layer * 3));
          }
          ctx.lineTo(w, h); ctx.closePath();
          ctx.fillStyle = cfg.waves[layer];
          ctx.globalAlpha = 0.55 + layer * 0.18;
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
      if (cfg.bars) {
        for (let i = 0; i < 15; i++) {
          const x = (i / 14) * w + Math.sin(i * 3.1) * 5;
          const bw = 5 + seeded(i, cfg.seed) * 7;
          ctx.fillStyle = cfg.bars;
          ctx.globalAlpha = 0.5 + seeded(i, cfg.seed + 1) * 0.5;
          ctx.fillRect(x, h * 0.16, bw, h * 0.84);
          ctx.globalAlpha = 0.75;
          for (let j = 0; j < 4; j++) ctx.fillRect(x - 1, h * (0.3 + j * 0.18), bw + 2, 3);
        }
        ctx.globalAlpha = 1;
      }
      if (cfg.flames) {
        for (let i = 0; i < 26; i++) {
          const fx = cx + (seeded(i, 41) - 0.5) * w * 0.42;
          const fh = (0.1 + seeded(i, 42) * 0.2) * h * (0.85 + Math.sin(t * 5 + i * 1.7) * 0.18);
          const fy = h * 0.82;
          const grad = ctx.createLinearGradient(0, fy, 0, fy - fh);
          grad.addColorStop(0, 'rgba(249,115,22,.9)');
          grad.addColorStop(0.6, 'rgba(251,191,36,.75)');
          grad.addColorStop(1, 'rgba(254,240,138,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(fx - 13, fy);
          ctx.quadraticCurveTo(fx + Math.sin(t * 4 + i) * 9, fy - fh * 0.6, fx, fy - fh);
          ctx.quadraticCurveTo(fx + 13, fy - fh * 0.4, fx + 13, fy);
          ctx.closePath(); ctx.fill();
        }
        ctx.fillStyle = '#451a03';
        ctx.save(); ctx.translate(cx, h * 0.84); ctx.rotate(0.16);
        ctx.fillRect(-w * 0.22, -7, w * 0.44, 14); ctx.restore();
        ctx.save(); ctx.translate(cx, h * 0.86); ctx.rotate(-0.13);
        ctx.fillRect(-w * 0.2, -7, w * 0.4, 14); ctx.restore();
      }
      if (cfg.keys) {
        const kw = w / 10;
        for (let i = 0; i < 10; i++) {
          const press = Math.max(0, Math.sin(t * 1.6 + i * 1.13)) * 7;
          ctx.fillStyle = i % 2 ? '#e7e5e4' : '#fafaf9';
          ctx.fillRect(i * kw + 2, h * 0.66 + press, kw - 4, h * 0.3);
        }
        for (let i = 0; i < 9; i++) {
          if (i % 7 === 2 || i % 7 === 6) continue;
          ctx.fillStyle = '#111827';
          ctx.fillRect((i + 1) * kw - kw * 0.28, h * 0.66, kw * 0.56, h * 0.18);
        }
      }
      if (cfg.rings) {
        for (let i = 0; i < 6; i++) {
          const r = ((t * 26 + i * 34) % 210) + 12;
          ctx.strokeStyle = cfg.rings;
          ctx.globalAlpha = Math.max(0, 0.55 - r / 420);
          ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.arc(cx, h * 0.48, r, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      floatingParticles(ctx, w, h, t, cfg.particles || 44, cfg.particleColor || '#bae6fd',
        cfg.particleSpeed || 0.012, 1.7);
    };
  }
  const RENDERERS_63 = {
    stream: makeSceneRenderer({ sky: [[0, '#022c22'], [0.6, '#065f46'], [1, '#022c22']],
      waves: ['#0ea5e9', '#0284c7', '#075985'], particles: 60, particleColor: '#a5f3fc', seed: 51 }),
    campfire: makeSceneRenderer({ sky: [[0, '#0c0a09'], [0.65, '#292524'], [1, '#1c0a00']],
      stars: 0.5, flames: true, particles: 70, particleColor: '#fdba74', particleSpeed: 0.03, seed: 52 }),
    windchime: makeSceneRenderer({ sky: [[0, '#1e1b4b'], [0.6, '#4338ca'], [1, '#312e81']],
      stars: 0.4, orb: '#fde68a', orbGlow: 'rgba(253,230,138,.4)', orbY: 0.3,
      particles: 40, particleColor: '#ddd6fe', seed: 53 }),
    rainroof: makeSceneRenderer({ sky: [[0, '#111827'], [0.6, '#1f2937'], [1, '#0f172a']],
      waves: ['#334155', '#1e293b', '#0f172a'], particles: 150, particleColor: '#93c5fd',
      particleSpeed: 0.045, seed: 54 }),
    seabreeze: makeSceneRenderer({ sky: [[0, '#0c4a6e'], [0.55, '#0284c7'], [1, '#164e63']],
      orb: '#fef9c3', orbGlow: 'rgba(254,249,195,.45)', orbY: 0.34,
      waves: ['#38bdf8', '#0ea5e9', '#0369a1'], particles: 46, particleColor: '#e0f2fe', seed: 55 }),
    loficafe: makeSceneRenderer({ sky: [[0, '#2a1503'], [0.6, '#572d0c'], [1, '#1c0d02']],
      orb: '#fdba74', orbGlow: 'rgba(253,186,116,.4)', orbY: 0.36,
      particles: 52, particleColor: '#fed7aa', seed: 56 }),
    pianonight: makeSceneRenderer({ sky: [[0, '#090014'], [0.6, '#1e1b4b'], [1, '#0f172a']],
      stars: 0.55, keys: true, particles: 42, particleColor: '#c4b5fd', seed: 57 }),
    alphawave: makeSceneRenderer({ sky: [[0, '#042f2e'], [0.6, '#134e4a'], [1, '#022c22']],
      rings: '#5eead4', orb: '#99f6e4', orbGlow: 'rgba(94,234,212,.35)', orbY: 0.48,
      particles: 36, particleColor: '#99f6e4', seed: 58 }),
    cricket: makeSceneRenderer({ sky: [[0, '#052e16'], [0.6, '#14532d'], [1, '#052e16']],
      stars: 0.6, orb: '#fef08a', orbGlow: 'rgba(254,240,138,.35)', orbY: 0.26,
      bars: '#166534', particles: 66, particleColor: '#bef264', seed: 59 }),
    bamboowind: makeSceneRenderer({ sky: [[0, '#022c22'], [0.6, '#064e3b'], [1, '#022c22']],
      bars: '#10b981', particles: 58, particleColor: '#a7f3d0', particleSpeed: 0.02, seed: 60 })
  };

  const RENDERERS = {
    rain: renderRain,
    ocean: renderOcean,
    aurora: renderAurora,
    firefly: renderFirefly,
    lava: renderLava,
    synthwave: renderSynthwave,
    spectrum: renderSpectrum,
    vinyl: renderVinyl,
    forest: renderForest,
    sunset: renderSunset,
    snow: renderSnow,
    galaxy: renderGalaxy,
    zen: renderZen,
    focusroad: renderFocusRoad,
    city: renderCity,
    coffee: renderCoffee,
    stream: RENDERERS_63.stream, campfire: RENDERERS_63.campfire,
    windchime: RENDERERS_63.windchime, rainroof: RENDERERS_63.rainroof,
    seabreeze: RENDERERS_63.seabreeze, loficafe: RENDERERS_63.loficafe,
    pianonight: RENDERERS_63.pianonight, alphawave: RENDERERS_63.alphawave,
    cricket: RENDERERS_63.cricket, bamboowind: RENDERERS_63.bamboowind
  };

  // ---- Sizing & render loop ----
  function syncCanvasSize(canvas, ctx, sizeObj, isFull) {
    if (!canvas || !ctx) return false;
    let cw = 0;
    let ch = 0;
    if (isFull) {
      const rect = dom.full ? dom.full.getBoundingClientRect() : null;
      cw = (rect && rect.width) || window.innerWidth || 0;
      ch = (rect && rect.height) || window.innerHeight || 0;
      if (window.visualViewport && !rect) {
        cw = window.visualViewport.width || cw;
        ch = window.visualViewport.height || ch;
      }
    } else {
      const rect = canvas.getBoundingClientRect();
      cw = rect.width || canvas.clientWidth || 0;
      ch = rect.height || canvas.clientHeight || 0;
    }
    cw = Math.round(cw);
    ch = Math.round(ch);
    if (cw < 2 || ch < 2) return false;

    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    if (sizeObj.w !== cw || sizeObj.h !== ch || sizeObj.dpr !== dpr) {
      sizeObj.w = cw;
      sizeObj.h = ch;
      sizeObj.dpr = dpr;
      canvas.width = Math.round(cw * dpr);
      canvas.height = Math.round(ch * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    return true;
  }

  function renderActiveCanvas(dt) {
    buildSprites();
    const fn = RENDERERS[SCENES[sceneIndex].id] || renderRain;

    if (isFullOpen && dom.fullCanvas && fullCtx) {
      if (syncCanvasSize(dom.fullCanvas, fullCtx, fullSize, true)) {
        fn(fullCtx, fullSize.w, fullSize.h, elapsed, dt);
      }
    } else if (dom.canvas && mainCtx) {
      if (syncCanvasSize(dom.canvas, mainCtx, mainSize, false)) {
        fn(mainCtx, mainSize.w, mainSize.h, elapsed, dt);
      }
    }
  }

  function shouldRunLoop() {
    if (document.hidden) return false;
    return isFullOpen || (VF6.state && VF6.state.activeScreenId ? VF6.state.activeScreenId === 'chill' : currentScreen === 2);
  }

  function tick(ts) {
    rafId = 0;
    if (!shouldRunLoop()) return;

    // 30fps cap with slight tolerance so 60Hz iOS Safari locks smoothly at 30fps
    if (lastFrameTs && ts - lastFrameTs < FRAME_MS - 2) {
      rafId = requestAnimationFrame(tick);
      return;
    }

    const dt = lastFrameTs ? clamp((ts - lastFrameTs) / 1000, 0.004, 0.08) : 1 / 30;
    lastFrameTs = ts;
    elapsed += dt;

    if (resizeDirty) {
      resizeDirty = false;
    }
    renderActiveCanvas(dt);

    if (shouldRunLoop()) {
      rafId = requestAnimationFrame(tick);
    }
  }

  function syncLoop() {
    if (shouldRunLoop()) {
      if (!rafId) {
        lastFrameTs = 0;
        rafId = requestAnimationFrame(tick);
      }
    } else if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
      lastFrameTs = 0;
    }
  }

  // ---- Scene selection & auto cycle ----
  function updateSceneUI() {
    const sc = SCENES[sceneIndex];
    if (dom.sceneName) dom.sceneName.textContent = sc.name;
    if (dom.fullName) dom.fullName.textContent = sc.name;
    for (let i = 0; i < dom.cards.length; i++) {
      const card = dom.cards[i];
      const match = card.getAttribute('data-scene') === sc.id;
      card.classList.toggle('active', match);
      card.setAttribute('aria-pressed', match ? 'true' : 'false');
    }
  }

  function restartAutoTimer() {
    if (autoTimer) {
      clearInterval(autoTimer);
      autoTimer = null;
    }
    if (!autoEnabled) return;
    autoTimer = setInterval(function () {
      if (!document.hidden && (isFullOpen || (VF6.state && VF6.state.activeScreenId ? VF6.state.activeScreenId === 'chill' : currentScreen === 2))) {
        stepScene(1, false);
      }
    }, AUTO_INTERVAL_MS);
  }

  function setScene(id, resetAuto) {
    if (!Object.prototype.hasOwnProperty.call(SCENE_MAP, id)) return false;
    const nextIdx = SCENE_MAP[id];
    sceneIndex = nextIdx;
    try { localStorage.setItem('vf6_v63_chill_scene', id); } catch (e) {}
    updateSceneUI();

    if (soundEnabled && !micActive && !document.hidden) {
      switchAmbientEngine(SCENES[sceneIndex].sound);
    }
    if (resetAuto !== false && autoEnabled) {
      restartAutoTimer();
    }

    // Immediate visual refresh when active or preview canvas is laid out
    if (shouldRunLoop() || (dom.canvas && mainCtx && dom.canvas.clientWidth > 0)) {
      renderActiveCanvas(1 / 30);
    }
    return true;
  }

  function stepScene(delta, showUI) {
    const len = SCENES.length;
    sceneIndex = (sceneIndex + delta + len) % len;
    try { localStorage.setItem('vf6_v63_chill_scene', SCENES[sceneIndex].id); } catch (e) {}
    updateSceneUI();
    if (soundEnabled && !micActive && !document.hidden) {
      switchAmbientEngine(SCENES[sceneIndex].sound);
    }
    if (autoEnabled) restartAutoTimer();
    if (isFullOpen && showUI) showFullUI();
    if (shouldRunLoop()) renderActiveCanvas(1 / 30);
  }

  function toggleAuto() {
    autoEnabled = !autoEnabled;
    updateAutoUI();
    restartAutoTimer();
    toast(autoEnabled ? 'Tự động đổi cảnh: BẬT (3 phút)' : 'Tự động đổi cảnh: TẮT');
  }

  // ---- Fullscreen overlay & clock ----
  function showFullUI() {
    if (!dom.fullUI || !isFullOpen) return;
    dom.fullUI.classList.add('show');
    if (uiHideTimer) clearTimeout(uiHideTimer);
    uiHideTimer = setTimeout(function () {
      uiHideTimer = null;
      if (dom.fullUI) dom.fullUI.classList.remove('show');
    }, FULL_UI_HIDE_MS);
  }

  function updateClock() {
    if (!dom.fullClock) return;
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    dom.fullClock.textContent = hh + ':' + mm;

    // Gentle burn-in offset using independent CSS translate property (iOS 14.1+)
    clockStep += 1.07;
    const ox = Math.round(Math.sin(clockStep) * 7);
    const oy = Math.round(Math.cos(clockStep * 0.73) * 5);
    if ('translate' in dom.fullClock.style) {
      dom.fullClock.style.translate = ox + 'px ' + oy + 'px';
    }
  }

  function openFullscreen() {
    if (isFullOpen) return;
    isFullOpen = true;
    if (dom.full) dom.full.classList.add('open');
    document.body.classList.add('chill-open');
    updateSceneUI();
    updateSoundUI();
    updateClock();
    if (clockTimer) clearInterval(clockTimer);
    clockTimer = setInterval(updateClock, CLOCK_INTERVAL_MS);

    resizeDirty = true;
    if (dom.fullCanvas && fullCtx) {
      syncCanvasSize(dom.fullCanvas, fullCtx, fullSize, true);
    }
    showFullUI();
    syncLoop();
    emitEvent('chill:fullscreen', { open: true });
  }

  function closeFullscreen() {
    if (!isFullOpen) return;
    isFullOpen = false;
    if (dom.full) dom.full.classList.remove('open');
    document.body.classList.remove('chill-open');
    if (dom.fullUI) dom.fullUI.classList.remove('show');
    if (uiHideTimer) {
      clearTimeout(uiHideTimer);
      uiHideTimer = null;
    }
    if (clockTimer) {
      clearInterval(clockTimer);
      clockTimer = null;
    }
    if (dom.fullClock && 'translate' in dom.fullClock.style) {
      dom.fullClock.style.translate = '';
    }
    resizeDirty = true;
    syncLoop();
    emitEvent('chill:fullscreen', { open: false });
  }

  // ---- Gesture & event wiring ----
  function bindDoubleTap(el, onDoubleTap) {
    if (!el) return;
    let lastTapTime = 0;
    let lastTapX = 0;
    let lastTapY = 0;
    let lastTouchAt = 0;

    el.addEventListener(
      'touchend',
      function (e) {
        if (isInteractive(e.target)) return;
        const t = e.changedTouches && e.changedTouches[0];
        if (!t) return;
        const now = Date.now();
        lastTouchAt = now;
        const dist = Math.hypot(t.clientX - lastTapX, t.clientY - lastTapY);
        if (now - lastTapTime < DOUBLE_TAP_MS && dist < 42) {
          lastTapTime = 0;
          onDoubleTap();
        } else {
          lastTapTime = now;
          lastTapX = t.clientX;
          lastTapY = t.clientY;
        }
      },
      { passive: true }
    );

    el.addEventListener('dblclick', function (e) {
      if (isInteractive(e.target)) return;
      if (Date.now() - lastTouchAt < 500) return;
      onDoubleTap();
    });
  }

  function bindFullscreenGestures() {
    const surface = dom.full;
    if (!surface) return;

    let startX = 0;
    let startY = 0;
    let startTime = 0;
    let tracking = false;
    let lastTapTime = 0;
    let lastTapX = 0;
    let lastTapY = 0;
    let lastTouchAt = 0;

    surface.addEventListener(
      'touchstart',
      function (e) {
        if (!isFullOpen || isInteractive(e.target) || e.touches.length !== 1) {
          tracking = false;
          return;
        }
        const t = e.touches[0];
        startX = t.clientX;
        startY = t.clientY;
        startTime = Date.now();
        tracking = true;
      },
      { passive: true }
    );

    surface.addEventListener(
      'touchmove',
      function (e) {
        if (isFullOpen && !isInteractive(e.target) && e.cancelable) {
          e.preventDefault();
        }
      },
      { passive: false }
    );

    surface.addEventListener(
      'touchend',
      function (e) {
        if (!isFullOpen || !tracking) return;
        tracking = false;
        const t = e.changedTouches && e.changedTouches[0];
        if (!t) return;

        const now = Date.now();
        lastTouchAt = now;
        const dx = t.clientX - startX;
        const dy = t.clientY - startY;
        const dt = now - startTime;

        // Horizontal swipe left/right changes scene
        if (Math.abs(dx) > 52 && Math.abs(dx) > Math.abs(dy) * 1.35 && dt < 650) {
          lastTapTime = 0;
          stepScene(dx < 0 ? 1 : -1, true);
          return;
        }

        // Ignore slow drags
        if (Math.hypot(dx, dy) > 22) return;

        // Double-tap exits fullscreen; single-tap shows UI for 3.5s
        const distPrev = Math.hypot(t.clientX - lastTapX, t.clientY - lastTapY);
        if (now - lastTapTime < DOUBLE_TAP_MS && distPrev < 44) {
          lastTapTime = 0;
          closeFullscreen();
        } else {
          lastTapTime = now;
          lastTapX = t.clientX;
          lastTapY = t.clientY;
          showFullUI();
        }
      },
      { passive: true }
    );

    // Desktop click/dblclick support
    surface.addEventListener('click', function (e) {
      if (!isFullOpen || isInteractive(e.target)) return;
      if (Date.now() - lastTouchAt < 500) return;
      showFullUI();
    });

    surface.addEventListener('dblclick', function (e) {
      if (!isFullOpen || isInteractive(e.target)) return;
      if (Date.now() - lastTouchAt < 500) return;
      closeFullscreen();
    });
  }

  function handleVisibilityChange() {
    if (document.hidden) {
      syncLoop();
      if (soundEnabled && masterGain && audioCtx) {
        audioHidden = true;
        setGainTarget(masterGain.gain, 0, 0.04);
      }
    } else {
      if (soundEnabled && !micActive && audioHidden) {
        audioHidden = false;
        const ctx = ensureAudioContext();
        if (ctx && masterGain) {
          setGainTarget(masterGain.gain, targetVolume, 0.22);
          switchAmbientEngine(SCENES[sceneIndex].sound);
        }
      }
      if (isFullOpen) updateClock();
      syncLoop();
    }
  }

  function handleResize() {
    resizeDirty = true;
    if (shouldRunLoop()) {
      renderActiveCanvas(1 / 30);
    }
  }

  function bindEvents() {
    for (let i = 0; i < dom.cards.length; i++) {
      const card = dom.cards[i];
      card.addEventListener('click', function () {
        const id = card.getAttribute('data-scene');
        if (id) setScene(id, true);
      });
    }

    if (dom.btnFull) {
      dom.btnFull.addEventListener('click', openFullscreen);
    }
    if (dom.btnFullClose) {
      dom.btnFullClose.addEventListener('click', closeFullscreen);
    }
    if (dom.btnFullPrev) {
      dom.btnFullPrev.addEventListener('click', function () {
        stepScene(-1, true);
      });
    }
    if (dom.btnFullNext) {
      dom.btnFullNext.addEventListener('click', function () {
        stepScene(1, true);
      });
    }

    function onSoundToggle() {
      setSoundEnabled(!(soundEnabled && !micActive), false);
      if (isFullOpen) showFullUI();
    }
    if (dom.btnSound) dom.btnSound.addEventListener('click', onSoundToggle);
    if (dom.btnFullSound) dom.btnFullSound.addEventListener('click', onSoundToggle);

    if (dom.volume) {
      const onVol = function () {
        targetVolume = readVolumeSlider();
        if (soundEnabled && !micActive && !document.hidden && masterGain && audioCtx) {
          setGainTarget(masterGain.gain, targetVolume, 0.08);
        }
      };
      dom.volume.addEventListener('input', onVol);
      dom.volume.addEventListener('change', onVol);
    }

    if (dom.btnMic) {
      dom.btnMic.addEventListener('click', toggleMic);
    }
    if (dom.btnAuto) {
      dom.btnAuto.addEventListener('click', toggleAuto);
    }

    bindDoubleTap(dom.canvas, openFullscreen);
    bindFullscreenGestures();

    window.addEventListener('resize', handleResize, { passive: true });
    window.addEventListener('orientationchange', handleResize, { passive: true });
    if (window.visualViewport && typeof window.visualViewport.addEventListener === 'function') {
      window.visualViewport.addEventListener('resize', handleResize, { passive: true });
    }
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', function () {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    });

    if (VF6.bus && typeof VF6.bus.on === 'function') {
      VF6.bus.on('attention', function (ev) {
        const lvl = Number(ev && ev.level) || 0;
        if (masterGain && audioCtx) {
          setGainTarget(masterGain.gain,
            lvl >= 2 ? 0 : (soundEnabled && !micActive ? targetVolume : 0), 0.08);
        }
      });
      VF6.bus.on('screen', function (arg) {
        if (typeof arg === 'number') {
          currentScreen = arg;
        } else if (arg && typeof arg.index === 'number') {
          currentScreen = arg.index;
        } else if (arg && typeof arg.screen === 'number') {
          currentScreen = arg.screen;
        } else if (arg && typeof arg.activeScreen === 'number') {
          currentScreen = arg.activeScreen;
        } else if (VF6.state && typeof VF6.state.activeScreen === 'number') {
          currentScreen = VF6.state.activeScreen;
        }
        if ((VF6.state && VF6.state.activeScreenId === 'chill') || currentScreen === 2) resizeDirty = true;
        syncLoop();
      });
    }
  }

  function init() {
    cacheDom();
    if (dom.canvas && typeof dom.canvas.getContext === 'function') {
      mainCtx = dom.canvas.getContext('2d', { alpha: false });
    }
    if (dom.fullCanvas && typeof dom.fullCanvas.getContext === 'function') {
      fullCtx = dom.fullCanvas.getContext('2d', { alpha: false });
    }

    targetVolume = readVolumeSlider();
    buildSprites();
    try {
      const savedScene = localStorage.getItem('vf6_v63_chill_scene');
      if (savedScene && Object.prototype.hasOwnProperty.call(SCENE_MAP, savedScene)) {
        sceneIndex = SCENE_MAP[savedScene];
      }
    } catch (e) {}
    updateSceneUI();
    updateSoundUI();
    updateMicUI();
    updateAutoUI();
    bindEvents();

    // Paint one static frame if inline canvas already has layout dimensions
    if (dom.canvas && mainCtx && dom.canvas.clientWidth > 0 && dom.canvas.clientHeight > 0) {
      renderActiveCanvas(1 / 30);
    }

    syncLoop();
  }

  // Export public API immediately
  VF6.chill = {
    open: openFullscreen,
    close: closeFullscreen,
    isOpen: function () {
      return isFullOpen;
    },
    setScene: function (id) {
      return setScene(id, true);
    },
    isMicActive: function () { return !!micActive; },
    getMicAnalyser: function () { return micActive ? micAnalyser : null; }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
