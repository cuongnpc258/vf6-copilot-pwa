(function () {
  'use strict';

  const STORAGE_KEYS = {
    XP: 'vf6_copilot_xp',
    SMOOTH: 'vf6_copilot_smooth',
    LED_TEXT: 'vf6_copilot_led_text',
    TTS: 'vf6_copilot_tts'
  };

  // Event Bus
  const listeners = {};
  const bus = {
    on(evt, fn) {
      if (!listeners[evt]) listeners[evt] = [];
      listeners[evt].push(fn);
      return () => {
        listeners[evt] = listeners[evt].filter((f) => f !== fn);
      };
    },
    emit(evt, data) {
      if (!listeners[evt]) return;
      listeners[evt].forEach((fn) => {
        try {
          fn(data);
        } catch (err) {
          console.error('[VF6 Bus Error]', evt, err);
        }
      });
    }
  };

  // Default fallback pack if offline & DB empty
  const FALLBACK_PACK = {
    version: '1.0.0',
    date: '2026-12-22',
    lines: {
      start: ['Hệ thống VF6 sẵn sàng! Chúc bác tài thượng lộ bình an!'],
      brake: ['Ối giời ơi! Phanh gấp quá làm Mochi suýt bay khỏi táp-lô!'],
      turn: ['Ôm cua gắt thế này là định thi Drift hả bác tài?'],
      overspeed: ['Vượt quá 80 km/h rồi bác ơi, giảm tốc độ an toàn nhé!'],
      redlight: ['Đèn đỏ hơi lâu nhỉ? Hít thở sâu thư giãn một chút nha!'],
      idle: ['Bác tài lái xe mượt mà ghê, Mochi ngồi êm ái quá!'],
      pet: ['Hihi, cảm ơn bác tài đã nựng đầu Mochi nhé!'],
      antisleep: ['Tỉnh táo lên bác tài ơi! Làm một câu đố vui với Mochi nào!']
    },
    jokes: ['Tại sao xe điện không bao giờ nói dối? Vì nó chạy bằng điện sạch!'],
    quizzes: [
      {
        q: 'Tháng nào trong năm có 28 ngày?',
        a: 'Chỉ có tháng 2',
        b: 'Tất cả 12 tháng',
        correct: 'b',
        explain: 'Tháng nào cũng có ít nhất 28 ngày bác tài nhé!'
      }
    ],
    horoscopes: Array.from({ length: 7 }, (_, i) => ({
      title: `Ngày ${i + 1}`,
      advice: 'Chúc bác tài vạn dặm bình an, pin đầy căng!',
      luckyNumber: '68',
      mood: 'Vui vẻ'
    }))
  };

  const savedXP = parseInt(localStorage.getItem(STORAGE_KEYS.XP) || '0', 10);
  const savedSmooth = parseInt(localStorage.getItem(STORAGE_KEYS.SMOOTH) || '100', 10);
  const savedTTS = localStorage.getItem(STORAGE_KEYS.TTS);

  const state = {
    started: false,
    demoMode: false,
    speedKmh: 0,
    altitude: 0,
    slopePct: 0,
    lat: null,
    lng: null,
    heading: 0,
    gx: 0,
    gy: 0,
    gz: 0,
    gMag: 0,
    micStream: null,
    audioCtx: null,
    analyser: null,
    activeScreen: 0,
    driveStartTime: null,
    stoppedSince: null,
    xp: Number.isNaN(savedXP) ? 0 : savedXP,
    smoothScore: Number.isNaN(savedSmooth) ? 100 : savedSmooth,
    ttsEnabled: savedTTS === null ? true : savedTTS === 'true',
    dimMode: false,
    sosActive: false
  };

  // Speech Queue / Cooldown Manager
  let lastSpeakTime = 0;
  let lastPriority = 0;
  let speechBubbleTimer = null;
  let viVoice = null;

  function loadVoices() {
    if (!('speechSynthesis' in window)) return;
    const voices = window.speechSynthesis.getVoices();
    if (voices && voices.length) {
      viVoice =
        voices.find((v) => v.lang && v.lang.toLowerCase().includes('vi')) ||
        voices.find((v) => v.name && v.name.toLowerCase().includes('viet')) ||
        null;
    }
  }

  if ('speechSynthesis' in window) {
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
  }

  function showSpeechBubble(text, durationMs = 5500) {
    const bubble = document.getElementById('robot-speech-bubble');
    if (!bubble) return;
    bubble.textContent = text;
    bubble.classList.add('visible');
    clearTimeout(speechBubbleTimer);
    speechBubbleTimer = setTimeout(() => {
      bubble.classList.remove('visible');
    }, durationMs);
  }

  function speak(text, opts = {}) {
    if (!text) return;
    const now = Date.now();
    const priority = opts.priority || 1; // 1: idle/pet, 2: driving event, 3: critical/quiz
    const cooldown = opts.cooldown !== undefined ? opts.cooldown : 4500;

    if (!opts.force && now - lastSpeakTime < cooldown && priority <= lastPriority) {
      return;
    }

    lastSpeakTime = now;
    lastPriority = priority;

    showSpeechBubble(text, opts.duration || Math.max(4500, text.length * 75));
    bus.emit('speak:start', { text, priority });

    if (!state.ttsEnabled || !('speechSynthesis' in window)) {
      const fakeMs = Math.min(5000, Math.max(1500, text.length * 55));
      setTimeout(() => bus.emit('speak:end', { text }), fakeMs);
      return;
    }

    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'vi-VN';
      if (viVoice) utter.voice = viVoice;
      utter.rate = opts.rate || 1.05;
      utter.pitch = opts.pitch || 1.12;
      utter.volume = 1.0;

      utter.onend = () => {
        bus.emit('speak:end', { text });
      };
      utter.onerror = () => {
        bus.emit('speak:end', { text });
      };

      window.speechSynthesis.speak(utter);
    } catch (err) {
      console.warn('[VF6 TTS Error]', err);
      bus.emit('speak:end', { text });
    }
  }

  function toast(msg, duration = 2600) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className = 'vf6-toast';
    el.textContent = msg;
    container.appendChild(el);
    requestAnimationFrame(() => el.classList.add('show'));
    setTimeout(() => {
      el.classList.remove('show');
      setTimeout(() => el.remove(), 300);
    }, duration);
  }

  function addXP(points) {
    if (!points || typeof points !== 'number') return;
    state.xp = Math.max(0, state.xp + points);
    localStorage.setItem(STORAGE_KEYS.XP, String(state.xp));
    const xpEl = document.getElementById('status-xp');
    if (xpEl) {
      xpEl.textContent = `${state.xp} XP`;
    }
    bus.emit('xp:updated', state.xp);
  }

  function updateSmoothScore(delta) {
    state.smoothScore = Math.max(0, Math.min(100, state.smoothScore + delta));
    localStorage.setItem(STORAGE_KEYS.SMOOTH, String(state.smoothScore));
    const smoothEl = document.getElementById('status-smooth');
    if (smoothEl) smoothEl.textContent = `${state.smoothScore}%`;
    bus.emit('smooth:updated', state.smoothScore);
  }

  function pickRandom(arr) {
    if (!Array.isArray(arr) || arr.length === 0) return '';
    return arr[Math.floor(Math.random() * arr.length)];
  }

  window.VF6 = {
    state,
    bus,
    pack: FALLBACK_PACK,
    speak,
    toast,
    addXP,
    updateSmoothScore,
    pickRandom,
    sync: {
      async prefetchAI() {
        toast('Đang đồng bộ gói dữ liệu trợ lý...');
        try {
          const res = await fetch('data/offline-pack.json?t=' + Date.now());
          if (res.ok) {
            const json = await res.json();
            window.VF6.pack = json;
            if (window.VF6.db && typeof window.VF6.db.savePack === 'function') {
              await window.VF6.db.savePack(json);
            }
            renderDailyDeck();
            toast('Đã cập nhật dữ liệu mới nhất!');
            speak('Dữ liệu của Mochi đã được làm mới tinh tươm rồi bác tài ơi!', { priority: 2, force: true });
          }
        } catch (err) {
          toast('Đang ngoại tuyến, dùng dữ liệu offline sẵn có.');
        }
      }
    }
  };

  // Load Offline Pack (IndexedDB first, then fetch)
  async function initOfflinePack() {
    try {
      if (window.VF6.db && typeof window.VF6.db.getPack === 'function') {
        const cached = await window.VF6.db.getPack();
        if (cached && cached.lines) {
          window.VF6.pack = cached;
        }
      }
      const res = await fetch('data/offline-pack.json');
      if (res.ok) {
        const fresh = await res.json();
        if (fresh && fresh.lines) {
          window.VF6.pack = fresh;
          if (window.VF6.db && typeof window.VF6.db.savePack === 'function') {
            await window.VF6.db.savePack(fresh);
          }
        }
      }
    } catch (err) {
      console.warn('[VF6 Pack] Using fallback/cached pack:', err);
    }
    renderDailyDeck();
    bus.emit('pack:ready', window.VF6.pack);
  }

  // Register Service Worker
  function registerSW() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('sw.js')
        .then(() => console.log('[VF6] SW registered'))
        .catch((err) => console.warn('[VF6] SW registration failed:', err));
    }
  }

  // --- SENSORS & PERMISSIONS (iOS 16+ Safari) ---
  let filteredGx = 0;
  let filteredGy = 0;
  let filteredGz = 0;
  const ALPHA = 0.25; // Low-pass filter factor
  const G_CONST = 9.80665;
  let lastEventCooldown = { brake: 0, turn: 0, overspeed: 0, redlight: 0 };

  function handleDeviceMotion(event) {
    if (state.demoMode) return;
    const acc = event.acceleration || event.accelerationIncludingGravity;
    if (!acc) return;

    // Convert m/s^2 to g units
    // Portrait iPhone mounted on dash: X = lateral (right +), Y = vertical/longitudinal, Z = forward/back
    const rawGx = (acc.x || 0) / G_CONST;
    const rawGy = event.acceleration
      ? (acc.z !== null ? -acc.z / G_CONST : (acc.y || 0) / G_CONST)
      : 0;
    const rawGz = (acc.z || 0) / G_CONST;

    filteredGx = filteredGx + ALPHA * (rawGx - filteredGx);
    filteredGy = filteredGy + ALPHA * (rawGy - filteredGy);
    filteredGz = filteredGz + ALPHA * (rawGz - filteredGz);

    state.gx = Number(filteredGx.toFixed(3));
    state.gy = Number(filteredGy.toFixed(3));
    state.gz = Number(filteredGz.toFixed(3));
    state.gMag = Number(Math.hypot(state.gx, state.gy).toFixed(3));

    bus.emit('sensor:motion', { gx: state.gx, gy: state.gy, gz: state.gz, gMag: state.gMag });
    evaluateDrivingEvents();
  }

  function evaluateDrivingEvents() {
    const now = Date.now();
    const lines = window.VF6.pack.lines || FALLBACK_PACK.lines;

    // Hard Braking: gy < -0.45g
    if (state.gy < -0.45 && now - lastEventCooldown.brake > 8000) {
      lastEventCooldown.brake = now;
      updateSmoothScore(-2);
      bus.emit('drive:event', { type: 'brake', value: state.gy });
      speak(pickRandom(lines.brake), { priority: 2, force: true });
      return;
    }

    // Sharp Turn: |gx| > 0.35g
    if (Math.abs(state.gx) > 0.35 && now - lastEventCooldown.turn > 8000) {
      lastEventCooldown.turn = now;
      updateSmoothScore(-1);
      bus.emit('drive:event', { type: 'turn', value: state.gx });
      speak(pickRandom(lines.turn), { priority: 2, force: true });
      return;
    }

    // Overspeed: > 80 km/h
    if (state.speedKmh > 80 && now - lastEventCooldown.overspeed > 15000) {
      lastEventCooldown.overspeed = now;
      updateSmoothScore(-2);
      bus.emit('drive:event', { type: 'overspeed', value: state.speedKmh });
      speak(pickRandom(lines.overspeed), { priority: 3, force: true });
      return;
    }

    // Red light / Stopped > 45s
    if (state.speedKmh < 2) {
      if (!state.stoppedSince) state.stoppedSince = now;
      const stoppedSec = (now - state.stoppedSince) / 1000;
      if (stoppedSec > 45 && now - lastEventCooldown.redlight > 60000) {
        lastEventCooldown.redlight = now;
        bus.emit('drive:event', { type: 'redlight', value: stoppedSec });
        speak(pickRandom(lines.redlight), { priority: 1 });
      }
    } else {
      state.stoppedSince = null;
    }
  }

  // Geolocation tracking + Slope calculation
  let prevGeo = null;
  let geoWatchId = null;

  function haversineMeters(lat1, lon1, lat2, lon2) {
    const R = 6371000;
    const toRad = (d) => (d * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function startGeolocation() {
    if (!('geolocation' in navigator)) return;
    if (geoWatchId !== null) navigator.geolocation.clearWatch(geoWatchId);

    geoWatchId = navigator.geolocation.watchPosition(
      (pos) => {
        if (state.demoMode) return;
        const { latitude, longitude, altitude, speed, heading } = pos.coords;
        state.lat = latitude;
        state.lng = longitude;
        if (typeof heading === 'number' && !Number.isNaN(heading)) {
          state.heading = Math.round(heading);
        }

        if (typeof speed === 'number' && speed >= 0) {
          state.speedKmh = Math.round(speed * 3.6);
        } else if (prevGeo) {
          const dt = (pos.timestamp - prevGeo.timestamp) / 1000;
          const dist = haversineMeters(prevGeo.lat, prevGeo.lng, latitude, longitude);
          if (dt > 0.5 && dist < 500) {
            state.speedKmh = Math.round((dist / dt) * 3.6);
          }
        }

        if (typeof altitude === 'number' && !Number.isNaN(altitude)) {
          if (prevGeo && prevGeo.alt !== null) {
            const dist = haversineMeters(prevGeo.lat, prevGeo.lng, latitude, longitude);
            if (dist > 15) {
              const dAlt = altitude - prevGeo.alt;
              state.slopePct = Number(((dAlt / dist) * 100).toFixed(1));
            }
          }
          state.altitude = Math.round(altitude);
        }

        prevGeo = {
          lat: latitude,
          lng: longitude,
          alt: typeof altitude === 'number' ? altitude : null,
          timestamp: pos.timestamp
        };

        updateTelemetryUI();
        bus.emit('sensor:gps', {
          speedKmh: state.speedKmh,
          altitude: state.altitude,
          slopePct: state.slopePct,
          heading: state.heading
        });
        evaluateDrivingEvents();
      },
      (err) => {
        console.warn('[VF6 GPS Error]', err.message);
      },
      {
        enableHighAccuracy: true,
        maximumAge: 1000,
        timeout: 10000
      }
    );
  }

  // Wake Lock management
  let wakeLockSentinel = null;

  async function requestWakeLock() {
    if (!('wakeLock' in navigator)) return;
    try {
      wakeLockSentinel = await navigator.wakeLock.request('screen');
      wakeLockSentinel.addEventListener('release', () => {
        wakeLockSentinel = null;
      });
    } catch (err) {
      console.warn('[VF6 WakeLock]', err.message);
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && state.started) {
      requestWakeLock();
    }
  });

  // Unlock SpeechSynthesis on iOS user gesture
  function unlockTTS() {
    if (!('speechSynthesis' in window)) return;
    try {
      loadVoices();
      const primer = new SpeechSynthesisUtterance('');
      primer.volume = 0;
      window.speechSynthesis.speak(primer);
    } catch (e) {
      // Ignore
    }
  }

  // Start Engine (4 permissions in 1 user gesture for iOS Safari)
  async function startEngine() {
    const startOverlay = document.getElementById('start-overlay');
    if (startOverlay) startOverlay.classList.add('hidden');

    state.started = true;
    state.demoMode = false;
    state.driveStartTime = Date.now();

    // 1. Unlock SpeechSynthesis immediately inside gesture
    unlockTTS();

    // 2. Request DeviceMotion permission (iOS 13+)
    if (
      typeof DeviceMotionEvent !== 'undefined' &&
      typeof DeviceMotionEvent.requestPermission === 'function'
    ) {
      DeviceMotionEvent.requestPermission()
        .then((res) => {
          if (res === 'granted') {
            window.addEventListener('devicemotion', handleDeviceMotion, { passive: true });
          } else {
            toast('Chưa cấp quyền cảm biến gia tốc (G-Force).');
          }
        })
        .catch((err) => console.warn('[VF6 Motion Perm]', err));
    } else {
      window.addEventListener('devicemotion', handleDeviceMotion, { passive: true });
    }

    // 3. Request Microphone + WebAudio AnalyserNode (wrapped in try/catch)
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      navigator.mediaDevices
        .getUserMedia({ audio: true })
        .then((stream) => {
          state.micStream = stream;
          const AudioContextClass = window.AudioContext || window.webkitAudioContext;
          if (AudioContextClass) {
            const ctx = new AudioContextClass();
            if (ctx.state === 'suspended') ctx.resume();
            const source = ctx.createMediaStreamSource(stream);
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 256;
            source.connect(analyser);
            state.audioCtx = ctx;
            state.analyser = analyser;
            bus.emit('sensor:micReady', analyser);
          }
        })
        .catch((err) => {
          console.warn('[VF6 Mic Denied/Unavailable]', err.message);
        });
    }

    // 4. Geolocation + WakeLock
    startGeolocation();
    requestWakeLock();

    addXP(5);
    const startLine = pickRandom((window.VF6.pack.lines || FALLBACK_PACK.lines).start);
    speak(startLine, { priority: 3, force: true });
    bus.emit('engine:started', { demoMode: false });
  }

  // Demo Mode
  function startDemoMode() {
    const startOverlay = document.getElementById('start-overlay');
    if (startOverlay) startOverlay.classList.add('hidden');

    const simDrawer = document.getElementById('sim-drawer');
    if (simDrawer) {
      simDrawer.classList.add('open');
      simDrawer.classList.remove('hidden');
    }

    state.started = true;
    state.demoMode = true;
    state.driveStartTime = Date.now();
    state.speedKmh = 45;
    state.altitude = 12;
    state.slopePct = 0.5;

    unlockTTS();
    requestWakeLock();
    updateTelemetryUI();

    toast('Đã bật chế độ Demo giả lập cảm biến');
    speak('Chế độ mô phỏng đã bật! Bác tài dùng bảng điều khiển bên dưới để thử cảm giác lái nhé!', {
      priority: 3,
      force: true
    });
    bus.emit('engine:started', { demoMode: true });
  }

  function updateTelemetryUI() {
    const speedEl = document.getElementById('hud-speed');
    const altEl = document.getElementById('hud-altitude');
    const slopeEl = document.getElementById('hud-slope');
    const gxEl = document.getElementById('hud-gx');
    const gyEl = document.getElementById('hud-gy');

    if (speedEl) speedEl.textContent = String(state.speedKmh);
    if (altEl) altEl.textContent = `${state.altitude}m`;
    if (slopeEl) slopeEl.textContent = `${state.slopePct}%`;
    if (gxEl) gxEl.textContent = `${state.gx.toFixed(2)}g`;
    if (gyEl) gyEl.textContent = `${state.gy.toFixed(2)}g`;
  }

  // --- SIMULATOR DRAWER CONTROLS ---
  function setupSimControls() {
    const lines = () => window.VF6.pack.lines || FALLBACK_PACK.lines;

    const btnBrake = document.getElementById('sim-brake');
    if (btnBrake) {
      btnBrake.addEventListener('click', () => {
        state.gy = -0.62;
        state.gMag = 0.62;
        updateTelemetryUI();
        updateSmoothScore(-2);
        bus.emit('sensor:motion', { gx: state.gx, gy: state.gy, gz: 0, gMag: state.gMag });
        bus.emit('drive:event', { type: 'brake', value: state.gy });
        speak(pickRandom(lines().brake), { priority: 3, force: true });
        setTimeout(() => {
          state.gy = 0;
          state.gMag = Math.abs(state.gx);
          updateTelemetryUI();
          bus.emit('sensor:motion', { gx: state.gx, gy: 0, gz: 0, gMag: state.gMag });
        }, 2200);
      });
    }

    const triggerTurn = (dir) => {
      state.gx = dir * 0.48;
      state.gMag = Math.abs(state.gx);
      updateTelemetryUI();
      updateSmoothScore(-1);
      bus.emit('sensor:motion', { gx: state.gx, gy: state.gy, gz: 0, gMag: state.gMag });
      bus.emit('drive:event', { type: 'turn', value: state.gx });
      speak(pickRandom(lines().turn), { priority: 3, force: true });
      setTimeout(() => {
        state.gx = 0;
        state.gMag = Math.abs(state.gy);
        updateTelemetryUI();
        bus.emit('sensor:motion', { gx: 0, gy: state.gy, gz: 0, gMag: state.gMag });
      }, 2200);
    };

    const btnTurnL = document.getElementById('sim-turn-left');
    const btnTurnR = document.getElementById('sim-turn-right');
    if (btnTurnL) btnTurnL.addEventListener('click', () => triggerTurn(-1));
    if (btnTurnR) btnTurnR.addEventListener('click', () => triggerTurn(1));

    const btnOverspeed = document.getElementById('sim-overspeed');
    const speedSlider = document.getElementById('sim-speed-slider');
    if (btnOverspeed) {
      btnOverspeed.addEventListener('click', () => {
        state.speedKmh = 96;
        if (speedSlider) speedSlider.value = '96';
        updateTelemetryUI();
        updateSmoothScore(-2);
        bus.emit('sensor:gps', { speedKmh: state.speedKmh, altitude: state.altitude, slopePct: state.slopePct });
        bus.emit('drive:event', { type: 'overspeed', value: state.speedKmh });
        speak(pickRandom(lines().overspeed), { priority: 3, force: true });
      });
    }

    const btnRedlight = document.getElementById('sim-redlight');
    if (btnRedlight) {
      btnRedlight.addEventListener('click', () => {
        state.speedKmh = 0;
        if (speedSlider) speedSlider.value = '0';
        state.stoppedSince = Date.now() - 50000;
        updateTelemetryUI();
        bus.emit('sensor:gps', { speedKmh: 0, altitude: state.altitude, slopePct: state.slopePct });
        bus.emit('drive:event', { type: 'redlight', value: 50 });
        speak(pickRandom(lines().redlight), { priority: 2, force: true });
      });
    }

    const btnAntiSleep = document.getElementById('sim-antisleep');
    if (btnAntiSleep) {
      btnAntiSleep.addEventListener('click', () => {
        bus.emit('antisleep:trigger', { manual: true });
      });
    }

    if (speedSlider) {
      speedSlider.addEventListener('input', (e) => {
        state.speedKmh = parseInt(e.target.value, 10) || 0;
        updateTelemetryUI();
        bus.emit('sensor:gps', { speedKmh: state.speedKmh, altitude: state.altitude, slopePct: state.slopePct });
        if (state.speedKmh > 80) {
          evaluateDrivingEvents();
        }
      });
    }
  }

  // --- SCROLL-SNAP DECK & NAV DOTS ---
  function setupDeckNavigation() {
    const deck = document.getElementById('app-deck');
    const dots = Array.from(document.querySelectorAll('.nav-dot'));
    if (!deck || dots.length === 0) return;

    function setActiveDot(index) {
      state.activeScreen = index;
      dots.forEach((dot, i) => {
        dot.classList.toggle('active', i === index);
      });
      bus.emit('screen:changed', index);
    }

    dots.forEach((dot, index) => {
      dot.addEventListener('click', () => {
        const targetLeft = index * deck.clientWidth;
        deck.scrollTo({ left: targetLeft, behavior: 'smooth' });
        setActiveDot(index);
      });
    });

    let scrollRaf = null;
    deck.addEventListener(
      'scroll',
      () => {
        if (scrollRaf) cancelAnimationFrame(scrollRaf);
        scrollRaf = requestAnimationFrame(() => {
          const width = deck.clientWidth || 1;
          const idx = Math.round(deck.scrollLeft / width);
          if (idx !== state.activeScreen && idx >= 0 && idx < dots.length) {
            setActiveDot(idx);
          }
        });
      },
      { passive: true }
    );
  }

  // --- OLED BURN-IN PROTECTION ---
  function setupOledPixelShift() {
    const shifts = [
      { x: 2, y: 1 },
      { x: -2, y: 2 },
      { x: -1, y: -2 },
      { x: 2, y: -1 },
      { x: 0, y: 0 }
    ];
    let step = 0;

    setInterval(() => {
      const offset = shifts[step % shifts.length];
      step++;
      document.querySelectorAll('.oled-shift').forEach((el) => {
        el.style.transform = `translate3d(${offset.x}px, ${offset.y}px, 0)`;
      });
    }, 120000); // Every 2 minutes
  }

  // --- SCREEN 5: DAILY & CAR DECK ---
  function renderDailyDeck() {
    const calContainer = document.getElementById('week-calendar');
    const horoText = document.getElementById('daily-horoscope-text');
    const luckyNumEl = document.getElementById('daily-lucky-number');

    const horoscopes =
      (window.VF6.pack && window.VF6.pack.horoscopes) || FALLBACK_PACK.horoscopes;

    const now = new Date();
    // JS getDay(): 0 = Sun, 1 = Mon ... 6 = Sat -> map to 0=T2..6=CN
    const jsDay = now.getDay();
    const todayIdx = jsDay === 0 ? 6 : jsDay - 1;
    const dayLabels = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

    // Calculate Monday of current week
    const monday = new Date(now);
    monday.setDate(now.getDate() - todayIdx);

    if (calContainer) {
      calContainer.innerHTML = '';
      for (let i = 0; i < 7; i++) {
        const d = new Date(monday);
        d.setDate(monday.getDate() + i);
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'cal-day-item' + (i === todayIdx ? ' today active' : '');
        item.innerHTML = `<span class="cal-dow">${dayLabels[i]}</span><span class="cal-dom">${d.getDate()}</span>`;
        item.addEventListener('click', () => {
          calContainer.querySelectorAll('.cal-day-item').forEach((el) => el.classList.remove('active'));
          item.classList.add('active');
          applyHoroscope(i);
        });
        calContainer.appendChild(item);
      }
    }

    function applyHoroscope(idx) {
      const h = horoscopes[idx] || horoscopes[0];
      if (!h) return;
      if (horoText) {
        horoText.textContent = `${h.title}: ${h.advice} (${h.mood})`;
      }
      if (luckyNumEl) {
        luckyNumEl.textContent = h.luckyNumber || '68';
      }
    }

    applyHoroscope(todayIdx);
  }

  function setupScreen5Tools() {
    // 1. LED Fullscreen Marquee
    const ledInput = document.getElementById('led-text-input');
    const btnLedOpen = document.getElementById('btn-led-fullscreen');
    const ledOverlay = document.getElementById('led-overlay');
    const ledMarquee = document.getElementById('led-marquee-text');
    const btnLedClose = document.getElementById('btn-led-close');

    if (ledInput) {
      const savedLed = localStorage.getItem(STORAGE_KEYS.LED_TEXT);
      if (savedLed) ledInput.value = savedLed;
      ledInput.addEventListener('input', () => {
        localStorage.setItem(STORAGE_KEYS.LED_TEXT, ledInput.value);
      });
    }

    if (btnLedOpen && ledOverlay && ledMarquee) {
      btnLedOpen.addEventListener('click', () => {
        const msg =
          (ledInput && ledInput.value.trim()) ||
          'XIN CẢM ƠN! XE ĐANG LÙI / NHƯỜNG ĐƯỜNG';
        localStorage.setItem(STORAGE_KEYS.LED_TEXT, msg);
        ledMarquee.textContent = msg;
        ledOverlay.classList.remove('hidden');
        ledOverlay.classList.add('active');
      });
    }

    if (btnLedClose && ledOverlay) {
      btnLedClose.addEventListener('click', () => {
        ledOverlay.classList.remove('active');
        ledOverlay.classList.add('hidden');
      });
    }

    // 2. OLED Dim Mode
    const btnDim = document.getElementById('btn-oled-dim');
    const dimOverlay = document.getElementById('dim-overlay');
    if (btnDim && dimOverlay) {
      btnDim.addEventListener('click', () => {
        state.dimMode = true;
        dimOverlay.classList.remove('hidden');
        dimOverlay.classList.add('active');
      });
      dimOverlay.addEventListener('click', () => {
        state.dimMode = false;
        dimOverlay.classList.remove('active');
        dimOverlay.classList.add('hidden');
      });
    }

    // 3. SOS Strobe Light
    const btnSos = document.getElementById('btn-sos-toggle');
    const sosOverlay = document.getElementById('sos-overlay');
    const btnSosClose = document.getElementById('btn-sos-close');

    if (btnSos && sosOverlay) {
      btnSos.addEventListener('click', () => {
        state.sosActive = true;
        sosOverlay.classList.remove('hidden');
        sosOverlay.classList.add('active');
      });
    }

    if (btnSosClose && sosOverlay) {
      btnSosClose.addEventListener('click', () => {
        state.sosActive = false;
        sosOverlay.classList.remove('active');
        sosOverlay.classList.add('hidden');
      });
    }
  }

  // Bootstrap on DOMContentLoaded
  document.addEventListener('DOMContentLoaded', () => {
    registerSW();
    initOfflinePack();

    // Restore initial HUD badges
    const xpEl = document.getElementById('status-xp');
    if (xpEl) xpEl.textContent = `${state.xp} XP`;
    const smoothEl = document.getElementById('status-smooth');
    if (smoothEl) smoothEl.textContent = `${state.smoothScore}%`;

    const btnStart = document.getElementById('btn-start-engine');
    if (btnStart) btnStart.addEventListener('click', startEngine);

    const btnDemo = document.getElementById('btn-demo-mode');
    if (btnDemo) btnDemo.addEventListener('click', startDemoMode);

    setupSimControls();
    setupDeckNavigation();
    setupOledPixelShift();
    setupScreen5Tools();
  });
})();
