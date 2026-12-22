/* VF6 Copilot v2 — js/mochi.js
 * Mascot 'Mochi' vector Canvas 2D (Safari iOS 16.4+ optimized),
 * rảnh tay 100%, phản ứng lái xe, Mắt Thần & não trò chuyện chống buồn ngủ.
 */
(function () {
  'use strict';

  const VF6 = window.VF6;
  if (!VF6) return;

  /* ---------------- Constants & Fallbacks ---------------- */
  const MOOD_LABELS = {
    happy: 'Vui vẻ',
    chill: 'Thư thái',
    love: 'Yêu thương',
    laugh: 'Cười tít',
    wink: 'Nháy mắt',
    tongue: 'Tinh nghịch',
    suspicious: 'Nghi ngờ',
    angry: 'Giận dỗi',
    shock: 'Giật mình',
    dizzy: 'Chóng mặt',
    sleepy: 'Buồn ngủ',
    alert: 'Cảnh giác',
    sad: 'Hơi buồn',
    cool: 'Ngầu lòi',
    lookLeft: 'Liếc trái',
    lookRight: 'Liếc phải',
    surprised: 'Ngạc nhiên',
    proud: 'Tự hào',
    shy: 'Xấu hổ',
    worried: 'Lo lắng',
    determined: 'Quyết tâm',
    playful: 'Nghịch ngợm',
    dreamy: 'Mơ mộng',
    singing: 'Hát vu vơ',
    thinking: 'Đang nghĩ',
    celebrating: 'Ăn mừng',
    grateful: 'Biết ơn',
    curious: 'Tò mò'
  };

  const VALID_MOODS = Object.keys(MOOD_LABELS);
  const MOOD_SET = new Set(VALID_MOODS);

  const FALLBACK_LINES = {
    start: ['Mochi lên xe rồi nè! Chúc bác tài thượng lộ bình an nha!'],
    brake: ['Ui chao! Phanh hơi gấp nha bác tài ơi!', 'Ối! Suýt bay ăng-ten của Mochi rồi!'],
    turn: ['Ôm cua mượt quá ta!', 'Nghiêng nhẹ một cái nè!'],
    overspeed: ['Chậm lại chút xíu nha bác tài, quá tốc độ rồi!'],
    redlight: ['Đèn đỏ rồi, nghỉ chân xíu ha!'],
    idle: ['Đường hôm nay đẹp ghê bác tài nhỉ!', 'Mochi vẫn đang ngồi canh taplo nè.'],
    pet: ['Ưm~ đã quá đi!', 'Hí hí, đừng cù lét Mochi mà!'],
    antisleep: ['Chớp mắt sâu và duỗi cổ nhẹ cái nào bác tài ơi!', 'Còn tỉnh táo không nè? Mochi đếm 1-2-3 nhé!'],
    distracted: ['Ơ kìa, nhìn đường trước đi bác tài ơi!'],
    distracted2: ['Lại lơ là nữa rồi nha! Mochi bắt quả tang lần hai!'],
    drowsy: ['Bác tài ơi, mắt díp rồi kìa! Mở to mắt tỉnh táo lại nào!'],
    yawn: ['Ngáp to thế! Hít thở sâu cho tỉnh người nha!'],
    noface: ['Ơ, bác tài đi đâu mất khỏi khung hình rồi?'],
    focusBack: ['Giỏi quá! Tập trung nhìn đường rồi nè!'],
    longDrive: ['Mình chạy lâu lắm rồi đó, bác tài nhớ nghỉ mắt nhé!'],
    night: ['Đêm xuống rồi, đi từ tốn thôi nha bác tài.'],
    stop: ['Tới điểm dừng rồi nè, bác tài thở phào xíu nhé.']
  };

  const FALLBACK_JOKES = [
    'Con gì có đầu mà không có cổ? Là con… tem thư đó bác tài!',
    'Cá gì không bao giờ biết bơi? Cá… gỗ hoặc cá độ đó nha!',
    'Tháng nào trong năm ngắn nhất? Tháng Hai? Không, tháng… Tư vì chỉ có chữ T-ư thôi!',
    'Xe điện sợ nhất gặp gì? Sợ gặp… ổ gà làm rơi mất pin tinh thần!'
  ];

  const FALLBACK_FACTS = [
    'Chim hồng hạc không sinh ra màu hồng, màu đó đến từ thức ăn của chúng.',
    'Trái tim của tôm nằm ở ngay phần đầu của nó đấy.',
    'Mật ong thật hầu như không bao giờ bị hỏng dù để qua hàng nghìn năm.',
    'Một đám mây trắng trung bình có thể nặng tới khoảng 500 tấn nước.'
  ];

  const FALLBACK_QUIZZES = [
    {
      q: 'Quả gì càng bỏ vào nước nóng càng cứng?',
      a: 'Quả trứng gà',
      b: 'Quả cam',
      correct: 'a',
      explain: 'Trứng gặp nước nóng thì chín cứng lại ngay!'
    },
    {
      q: 'Cái gì đi thì nằm, đứng thì nằm, nhưng nằm lại đứng?',
      a: 'Cái ghế',
      b: 'Bàn chân',
      correct: 'b',
      explain: 'Bàn chân lúc đứng thẳng áp đất nằm ngang, lúc nằm ngủ thì dựng đứng lên.'
    },
    {
      q: 'Loài động vật nào có ba trái tim?',
      a: 'Bạch tuộc',
      b: 'Cá heo',
      correct: 'a',
      explain: 'Bạch tuộc có hai tim bơm máu qua mang và một tim bơm đi khắp cơ thể.'
    }
  ];

  /* Numeric morph profile for smooth ~250ms transitions across all moods (16 cũ + 12 mới v6.1) */
  const BASE_PARAMS = {
    eyeOpen: 1.0,
    eyeScaleX: 1.0,
    eyeSquint: 0.0,
    pupilScale: 1.0,
    happyArcA: 0.0,
    laughA: 0.0,
    winkA: 0.0,
    heartA: 0.0,
    spiralA: 0.0,
    sleepA: 0.0,
    tearA: 0.0,
    glassesA: 0.0,
    alertMarkA: 0.0,
    steamA: 0.0,
    starsA: 0.0,
    noseBubbleA: 0.0,
    browAngle: 0.0,      // + inner down (angry/suspicious), - inner up (sad)
    browY: 0.0,          // - raised, + lowered
    browAsym: 0.0,       // suspicious asymmetric tilt
    browA: 0.0,          // visibility of eyebrows
    mouthCurve: 0.6,     // -1 frown .. +1 smile
    mouthWidth: 1.0,
    mouthOpen: 0.0,
    mouthO: 0.0,
    mouthSkew: 0.0,
    mouthWavy: 0.0,
    tongueOut: 0.0,
    blushAlpha: 0.45,
    blushRed: 0.0,
    puffCheek: 0.0,
    tilt: 0.0,
    lookBiasX: 0.0,
    lookBiasY: 0.0,
    bounceAmp: 2.2,
    bounceFreq: 2.5,
    shakeAmp: 0.0,
    breathFreq: 2.2,
    squashX: 0.0,
    squashY: 0.0,
    glowBoost: 0.0
  };

  function makeMoodParams(overrides) {
    return Object.assign({}, BASE_PARAMS, overrides);
  }

  const MOOD_PROFILES = {
    happy: makeMoodParams({
      happyArcA: 1.0, mouthCurve: 0.95, mouthWidth: 1.05, blushAlpha: 0.58,
      bounceAmp: 3.2, bounceFreq: 3.1, glowBoost: 0.15
    }),
    chill: makeMoodParams({
      eyeOpen: 0.36, eyeSquint: 0.45, mouthCurve: 0.42, mouthWidth: 0.78,
      blushAlpha: 0.38, bounceAmp: 1.2, bounceFreq: 1.35, breathFreq: 1.25,
      squashX: 0.03, squashY: -0.03
    }),
    love: makeMoodParams({
      heartA: 1.0, mouthCurve: 0.9, mouthWidth: 0.92, blushAlpha: 0.82,
      bounceAmp: 3.6, bounceFreq: 3.5, glowBoost: 0.45, tilt: 0.06
    }),
    laugh: makeMoodParams({
      laughA: 1.0, mouthOpen: 1.0, mouthWidth: 1.22, mouthCurve: 1.0,
      tongueOut: 0.55, blushAlpha: 0.72, bounceAmp: 5.8, bounceFreq: 11.5,
      breathFreq: 4.5, squashX: 0.04, squashY: -0.04, glowBoost: 0.3
    }),
    wink: makeMoodParams({
      eyeOpen: 1.04, winkA: 1.0, mouthCurve: 0.82, mouthWidth: 0.98,
      tongueOut: 0.75, blushAlpha: 0.62, tilt: -0.08, bounceAmp: 2.8, bounceFreq: 3.0
    }),
    tongue: makeMoodParams({
      eyeOpen: 1.08, mouthCurve: 0.85, mouthWidth: 1.08, tongueOut: 1.0,
      blushAlpha: 0.6, tilt: 0.07, bounceAmp: 3.0, bounceFreq: 3.4
    }),
    suspicious: makeMoodParams({
      eyeOpen: 0.56, eyeSquint: 0.7, browA: 1.0, browAngle: 0.25, browY: 4.0,
      browAsym: 0.85, mouthCurve: -0.22, mouthSkew: 0.9, mouthWidth: 0.82,
      blushAlpha: 0.22, lookBiasX: 0.52, tilt: -0.05, bounceAmp: 1.0, bounceFreq: 1.8
    }),
    angry: makeMoodParams({
      eyeOpen: 0.74, eyeSquint: 0.45, browA: 1.0, browAngle: 0.85, browY: 3.0,
      mouthCurve: -0.78, mouthWidth: 0.74, blushAlpha: 0.88, blushRed: 1.0,
      puffCheek: 1.0, steamA: 1.0, shakeAmp: 1.2, bounceAmp: 1.5, bounceFreq: 5.0,
      breathFreq: 3.8, squashX: 0.05, squashY: -0.03
    }),
    shock: makeMoodParams({
      eyeOpen: 1.32, eyeScaleX: 1.12, pupilScale: 0.72, browA: 0.85, browAngle: -0.25,
      browY: -9.0, mouthO: 1.0, blushAlpha: 0.3, bounceAmp: 5.2, bounceFreq: 8.5,
      shakeAmp: 1.0, squashX: -0.04, squashY: 0.06, glowBoost: 0.5
    }),
    dizzy: makeMoodParams({
      spiralA: 1.0, starsA: 1.0, mouthWavy: 1.0, mouthCurve: -0.1,
      mouthWidth: 0.95, blushAlpha: 0.5, tilt: 0.1, bounceAmp: 2.0, bounceFreq: 2.8
    }),
    sleepy: makeMoodParams({
      sleepA: 1.0, noseBubbleA: 1.0, mouthCurve: 0.05, mouthWidth: 0.55,
      mouthO: 0.28, blushAlpha: 0.35, bounceAmp: 0.8, bounceFreq: 1.0,
      breathFreq: 1.05, squashX: 0.035, squashY: -0.035, lookBiasY: 0.18
    }),
    alert: makeMoodParams({
      eyeOpen: 1.26, eyeScaleX: 1.08, pupilScale: 0.82, browA: 1.0, browAngle: 0.32,
      browY: -6.0, mouthO: 0.65, mouthOpen: 0.4, mouthCurve: -0.35, alertMarkA: 1.0,
      blushAlpha: 0.25, shakeAmp: 2.2, bounceAmp: 2.5, bounceFreq: 10.0,
      breathFreq: 4.5, glowBoost: 0.85
    }),
    sad: makeMoodParams({
      eyeOpen: 0.95, tearA: 1.0, browA: 1.0, browAngle: -0.68, browY: -2.0,
      mouthCurve: -0.78, mouthWidth: 0.72, blushAlpha: 0.22, lookBiasY: 0.25,
      bounceAmp: 0.8, bounceFreq: 1.2, breathFreq: 1.5, squashX: 0.02, squashY: -0.04
    }),
    cool: makeMoodParams({
      glassesA: 1.0, mouthCurve: 0.48, mouthSkew: 0.5, mouthWidth: 0.86,
      blushAlpha: 0.28, tilt: -0.04, bounceAmp: 1.8, bounceFreq: 2.1, glowBoost: 0.2
    }),
    lookLeft: makeMoodParams({
      eyeOpen: 1.04, mouthCurve: 0.38, mouthWidth: 0.72, mouthO: 0.18,
      lookBiasX: -0.82, tilt: -0.13, blushAlpha: 0.44, bounceAmp: 2.0, bounceFreq: 2.4
    }),
    lookRight: makeMoodParams({
      eyeOpen: 1.04, mouthCurve: 0.38, mouthWidth: 0.72, mouthO: 0.18,
      lookBiasX: 0.82, tilt: 0.13, blushAlpha: 0.44, bounceAmp: 2.0, bounceFreq: 2.4
    }),
    surprised: makeMoodParams({
      eyeOpen: 1.28, pupilScale: 0.8, browA: 0.9, browY: -8.0, mouthO: 0.85,
      mouthWidth: 0.6, blushAlpha: 0.5, bounceAmp: 4.6, bounceFreq: 7.5, glowBoost: 0.4
    }),
    proud: makeMoodParams({
      happyArcA: 0.7, starsA: 1.0, mouthCurve: 0.85, mouthSkew: 0.35, tilt: -0.06,
      blushAlpha: 0.6, bounceAmp: 3.4, bounceFreq: 3.6, glowBoost: 0.5
    }),
    shy: makeMoodParams({
      eyeOpen: 0.5, eyeSquint: 0.55, mouthCurve: 0.45, mouthWidth: 0.6,
      blushAlpha: 0.95, blushRed: 0.55, tilt: 0.1, lookBiasY: 0.3,
      bounceAmp: 1.4, bounceFreq: 2.0
    }),
    worried: makeMoodParams({
      eyeOpen: 1.12, browA: 1.0, browAngle: -0.55, browY: -4.0, mouthWavy: 0.8,
      mouthCurve: -0.35, mouthWidth: 0.7, blushAlpha: 0.25, shakeAmp: 0.7,
      bounceAmp: 1.6, bounceFreq: 4.2
    }),
    determined: makeMoodParams({
      eyeOpen: 0.82, eyeSquint: 0.35, browA: 1.0, browAngle: 0.55, browY: 2.0,
      mouthCurve: 0.25, mouthWidth: 0.8, blushAlpha: 0.4, bounceAmp: 2.6,
      bounceFreq: 4.6, glowBoost: 0.35
    }),
    playful: makeMoodParams({
      winkA: 0.8, tongueOut: 0.9, mouthCurve: 0.95, mouthWidth: 1.12, tilt: 0.12,
      blushAlpha: 0.7, bounceAmp: 4.4, bounceFreq: 6.5, squashX: 0.04, squashY: -0.04
    }),
    dreamy: makeMoodParams({
      eyeOpen: 0.42, eyeSquint: 0.4, heartA: 0.45, starsA: 0.8, mouthCurve: 0.6,
      mouthWidth: 0.72, blushAlpha: 0.65, tilt: -0.08, bounceAmp: 1.1,
      bounceFreq: 1.3, breathFreq: 1.2, glowBoost: 0.3
    }),
    singing: makeMoodParams({
      happyArcA: 0.85, mouthOpen: 0.8, mouthO: 0.45, mouthCurve: 0.9, tilt: 0.09,
      blushAlpha: 0.68, bounceAmp: 3.8, bounceFreq: 5.2, breathFreq: 3.4, glowBoost: 0.35
    }),
    thinking: makeMoodParams({
      eyeOpen: 0.78, browA: 0.9, browAsym: 0.7, browY: -3.0, mouthSkew: 0.7,
      mouthCurve: 0.05, mouthWidth: 0.66, lookBiasX: 0.45, lookBiasY: -0.35,
      tilt: -0.07, bounceAmp: 1.2, bounceFreq: 1.7
    }),
    celebrating: makeMoodParams({
      laughA: 0.9, starsA: 1.0, mouthOpen: 0.95, mouthCurve: 1.0, mouthWidth: 1.2,
      tongueOut: 0.4, blushAlpha: 0.8, bounceAmp: 6.4, bounceFreq: 9.5,
      breathFreq: 4.2, glowBoost: 0.65
    }),
    grateful: makeMoodParams({
      heartA: 0.8, happyArcA: 0.6, mouthCurve: 0.8, mouthWidth: 0.85,
      blushAlpha: 0.75, tilt: 0.05, bounceAmp: 2.4, bounceFreq: 2.6, glowBoost: 0.4
    }),
    curious: makeMoodParams({
      eyeOpen: 1.18, pupilScale: 1.12, browA: 0.8, browY: -6.0, mouthO: 0.4,
      mouthWidth: 0.62, tilt: 0.14, lookBiasX: 0.3, blushAlpha: 0.5,
      bounceAmp: 2.8, bounceFreq: 3.8
    })
  };

  const PARAM_KEYS = Object.keys(BASE_PARAMS);
  const MAX_PARTICLES = 30;
  const CHAT_INTERVALS = {
    low: 15 * 60 * 1000,
    medium: 8 * 60 * 1000,
    high: 4 * 60 * 1000
  };
  const PARTICLE_COLORS = ['#F9A8D4', '#FB7185', '#F472B6', '#FDBA74', '#5EEAD4'];

  /* ---------------- Runtime State ---------------- */
  const ctxStates = new WeakMap();
  const dom = {};
  const slots = [];
  const particles = [];

  let rafId = 0;
  let lastFrameMs = 0;
  let resizeObs = null;
  let classObs = null;

  let tempMood = null;
  let currentMood = 'happy';
  let moodRevertTimer = null;

  let speaking = false;
  let bubbleHideTimer = null;

  let curLookX = 0;
  let curLookY = 0;
  let idleGlanceX = 0;
  let idleGlanceY = 0;
  let nextIdleGlanceAt = 0;
  let idleGlanceUntil = 0;
  let idleSince = Date.now();

  let greetingBounceStart = -1;
  let chillFullscreenOpen = false;
  let lastHarshTs = 0;
  let lastTurnSpeakTs = 0;

  let prevChatLevel = 'medium';
  let autoChatTimer = null;
  let exerciseScheduleTimer = null;
  let exerciseRunning = false;
  let exerciseToken = 0;

  let inRiddleCountdown = false;
  let riddleInterval = null;
  let riddleToken = 0;

  /* Attention state */
  let attnLevel = 0;
  let zeroFocusAlerting = false;
  let zeroFocusTracker = null;
  let zeroFocusTimer = null;
  let prevAttnLevel = 0;
  let alertActiveLevel = 0;
  let alertMood = 'suspicious';
  let lastDistractedTs = 0;
  let lastDistractedTickTs = 0;
  let lastLv1PopTs = 0;
  let lastLv2SpeakTs = 0;
  let lastLv2MoodSwitchTs = 0;
  let lastFocusBackSpeakTs = 0;
  let lv2Toggle = 0;
  let currentLv2Text = '';
  let currentLv2Mood = 'suspicious';
  let lv2HideTimer = null;
  let nudgeTimer = null;
  let alarmTimer = null;
  let alarmCount = 0;
  let alertSnoozeUntil = 0;
  let lastLv3EpisodeTs = 0;
  let drowsyLv3Timestamps = [];

  let baseMoodTimer = null;

  /* ---------------- Utility Helpers ---------------- */
  function clamp(v, min, max) {
    return v < min ? min : (v > max ? max : v);
  }

  function pickOne(arr) {
    if (!arr || !arr.length) return '';
    if (typeof VF6.pick === 'function') return VF6.pick(arr);
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function getLine(category) {
    /* v6.2: kho câu shuffle-bag chống lặp (nựng/khen/cảnh báo...) */
    if (typeof VF6.v62line === 'function') {
      const v62 = VF6.v62line(category);
      if (v62) return v62;
    }
    const pack = VF6.pack;
    if (pack && pack.lines && Array.isArray(pack.lines[category]) && pack.lines[category].length) {
      if (typeof VF6.line === 'function') {
        const res = VF6.line(category);
        if (res) return res;
      }
      return pickOne(pack.lines[category]);
    }
    if (Object.prototype.hasOwnProperty.call(FALLBACK_LINES, category)) {
      return pickOne(FALLBACK_LINES[category]);
    }
    return '';
  }

  function playSfx(name) {
    if (typeof VF6.sfx === 'function') {
      try { VF6.sfx(name); } catch (_) {}
    }
  }

  function addXP(n) {
    if (typeof VF6.addXP === 'function') {
      try { VF6.addXP(n); } catch (_) {}
    }
  }

  function showToast(msg) {
    if (typeof VF6.toast === 'function') {
      try { VF6.toast(msg); } catch (_) {}
    }
  }

  function safeSpeak(text, opts) {
    if (!text) return Promise.resolve();
    if (typeof VF6.speak === 'function') {
      try {
        const p = VF6.speak(text, opts || {});
        return p && typeof p.then === 'function' ? p : Promise.resolve();
      } catch (_) {
        return Promise.resolve();
      }
    }
    return Promise.resolve();
  }

  function isDrowsyTime() {
    const h = new Date().getHours();
    return (h >= 13 && h < 15) || h >= 22 || h < 4;
  }

  function getState() {
    return VF6.state || {};
  }

  function getBaseMood() {
    const st = getState();
    const idleLong = Boolean(st.started) && (Number(st.speedKmh) || 0) < 2 && (Date.now() - idleSince > 90000);
    if (isDrowsyTime() || idleLong) return 'chill';
    return 'happy';
  }

  function updateMoodChip(mood) {
    if (!dom.moodChip) return;
    dom.moodChip.textContent = MOOD_LABELS[mood] || MOOD_LABELS.happy;
    dom.moodChip.setAttribute('data-mood', mood);
  }

  function setMood(mood, ms) {
    const valid = MOOD_SET.has(mood) ? mood : getBaseMood();
    if (moodRevertTimer) {
      clearTimeout(moodRevertTimer);
      moodRevertTimer = null;
    }
    tempMood = valid;
    currentMood = valid;
    updateMoodChip(valid);

    const duration = typeof ms === 'number' ? ms : 3500;
    if (duration > 0) {
      moodRevertTimer = setTimeout(function () {
        moodRevertTimer = null;
        tempMood = null;
        currentMood = getBaseMood();
        updateMoodChip(currentMood);
      }, duration);
    } else if (duration === 0 && valid === getBaseMood()) {
      tempMood = null;
    }
    ensureLoop();
  }

  function refreshBaseMood() {
    if (!tempMood) {
      const bm = getBaseMood();
      if (currentMood !== bm) {
        currentMood = bm;
        updateMoodChip(bm);
      }
    }
  }

  function say(categoryOrText, opts) {
    const options = opts || {};
    let text = '';
    const hasPackCat = VF6.pack && VF6.pack.lines &&
      Object.prototype.hasOwnProperty.call(VF6.pack.lines, categoryOrText);
    const hasFallbackCat = Object.prototype.hasOwnProperty.call(FALLBACK_LINES, categoryOrText);

    if (hasPackCat || hasFallbackCat) {
      text = getLine(categoryOrText);
    } else {
      text = String(categoryOrText || '').trim();
    }
    if (!text) return Promise.resolve();

    if (options.mood && MOOD_SET.has(options.mood)) {
      setMood(options.mood, options.ms || 4200);
    }
    return safeSpeak(text, {
      priority: options.priority || 1,
      mood: options.mood
    });
  }

  /* Wait for TTS finish (speak:end event or promise resolve + safety timeout) */
  function waitForSpeakFinish(promise, tokenCheck, maxWaitMs) {
    return new Promise(function (resolve) {
      let settled = false;
      let timer = null;
      let grace = null;

      function done() {
        if (settled) return;
        settled = true;
        if (timer) clearTimeout(timer);
        if (grace) clearTimeout(grace);
        if (VF6.bus && typeof VF6.bus.off === 'function') {
          VF6.bus.off('speak:end', onEnd);
        }
        resolve(tokenCheck());
      }

      function onEnd() {
        done();
      }

      if (VF6.bus && typeof VF6.bus.on === 'function') {
        VF6.bus.on('speak:end', onEnd);
      }
      timer = setTimeout(done, maxWaitMs || 16000);

      if (promise && typeof promise.then === 'function') {
        promise.then(function () {
          grace = setTimeout(done, 160);
        }, function () {
          done();
        });
      } else {
        grace = setTimeout(done, 250);
      }
    });
  }

  function delayMs(ms, tokenCheck) {
    return new Promise(function (resolve) {
      const start = Date.now();
      const iv = setInterval(function () {
        if (!tokenCheck()) {
          clearInterval(iv);
          resolve(false);
        } else if (Date.now() - start >= ms) {
          clearInterval(iv);
          resolve(true);
        }
      }, 150);
    });
  }

  /* ---------------- Canvas Vector Renderer ---------------- */
  function getCtxState(ctx, mood, t) {
    let st = ctxStates.get(ctx);
    if (!st) {
      const initProfile = MOOD_PROFILES[mood] || MOOD_PROFILES.happy;
      st = {
        cur: Object.assign({}, initProfile),
        lastMood: mood,
        lastT: t,
        ax: 0,
        av: 0,
        blinkStart: -1,
        nextBlink: t + 2.0 + Math.random() * 3.8,
        entryTs: t
      };
      ctxStates.set(ctx, st);
    }
    return st;
  }

  function traceBody(ctx, puff) {
    const hw = 64 + puff * 6;
    const topY = -44;
    const botY = 60;
    ctx.beginPath();
    ctx.moveTo(0, topY);
    ctx.bezierCurveTo(hw * 0.62, topY, hw, -22, hw, 18);
    ctx.bezierCurveTo(hw, 48, hw * 0.62, botY, 0, botY);
    ctx.bezierCurveTo(-hw * 0.62, botY, -hw, 48, -hw, 18);
    ctx.bezierCurveTo(-hw, -22, -hw * 0.62, topY, 0, topY);
    ctx.closePath();
  }

  function drawHeartPath(ctx, x, y, r) {
    ctx.beginPath();
    ctx.moveTo(x, y + r * 0.78);
    ctx.bezierCurveTo(x - r * 1.25, y + r * 0.08, x - r * 1.15, y - r * 0.92, x, y - r * 0.34);
    ctx.bezierCurveTo(x + r * 1.15, y - r * 0.92, x + r * 1.25, y + r * 0.08, x, y + r * 0.78);
    ctx.closePath();
  }

  function drawStar(ctx, x, y, outerR, innerR, rot) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = (i % 2 === 0) ? outerR : innerR;
      const a = rot + i * Math.PI * 0.25;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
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

  const THEME_PALETTES = {
    mint:   { hi:'#5EEAD4', mid:'#2DD4BF', lo:'#14B8A6', dark:'#0F766E', orb:'#FDBA74', orbLo:'#F97316', accent:'#F9A8D4' },
    sakura: { hi:'#FBCFE8', mid:'#F9A8D4', lo:'#EC4899', dark:'#9D174D', orb:'#FDE68A', orbLo:'#F59E0B', accent:'#FFFFFF' },
    galaxy: { hi:'#DDD6FE', mid:'#A78BFA', lo:'#7C3AED', dark:'#4C1D95', orb:'#F0ABFC', orbLo:'#C026D3', accent:'#FDE68A' },
    sunset: { hi:'#FDE68A', mid:'#FDBA74', lo:'#F97316', dark:'#9A3412', orb:'#FCA5A5', orbLo:'#DC2626', accent:'#FFF7ED' },
    ocean:  { hi:'#BAE6FD', mid:'#38BDF8', lo:'#0284C7', dark:'#075985', orb:'#A5F3FC', orbLo:'#06B6D4', accent:'#FDE68A' },
    matcha: { hi:'#ECFCCB', mid:'#A3E635', lo:'#65A30D', dark:'#3F6212', orb:'#FDE68A', orbLo:'#D97706', accent:'#FBCFE8' },
    luxury: { hi:'#FEF08A', mid:'#FACC15', lo:'#D97706', dark:'#92400E', orb:'#FFFFFF', orbLo:'#F59E0B', accent:'#111827' }
  };
  function themePalette() {
    const name = document.body ? document.body.getAttribute('data-theme') : 'mint';
    return THEME_PALETTES[name] || THEME_PALETTES.mint;
  }

  function draw(ctx, size, mood, t, look) {
    if (!ctx || !(size > 0)) return;
    const validMood = MOOD_SET.has(mood) ? mood : 'happy';
    const time = (typeof t === 'number' && isFinite(t)) ? t : performance.now() / 1000;
    const rawLookX = (look && typeof look.x === 'number' && isFinite(look.x)) ? clamp(look.x, -1, 1) : 0;
    const rawLookY = (look && typeof look.y === 'number' && isFinite(look.y)) ? clamp(look.y, -1, 1) : 0;

    const st = getCtxState(ctx, validMood, time);
    let dt = time - st.lastT;
    if (!isFinite(dt) || dt < 0 || dt > 0.25) dt = 0.016;
    st.lastT = time;

    if (validMood !== st.lastMood) {
      st.lastMood = validMood;
      st.entryTs = time;
    }

    const target = MOOD_PROFILES[validMood];
    const k = 1 - Math.exp(-dt * 12.5); // ~95% settled in ~240ms
    const p = st.cur;
    for (let i = 0; i < PARAM_KEYS.length; i++) {
      const key = PARAM_KEYS[i];
      p[key] += (target[key] - p[key]) * k;
    }

    /* Effective look combines physical inertia + mood glance bias */
    const effLookX = clamp(rawLookX + p.lookBiasX, -1, 1);
    const effLookY = clamp(rawLookY + p.lookBiasY, -1, 1);

    /* Spring-damper inertia for antenna orb */
    const targetAx = effLookX * 18 + Math.sin(time * 2.5) * 4.5;
    const force = (targetAx - st.ax) * 56;
    st.av = (st.av + force * dt) * Math.exp(-dt * 6.8);
    st.ax = clamp(st.ax + st.av * dt, -30, 30);

    /* Natural blinking every 2-6s */
    if (time >= st.nextBlink) {
      st.blinkStart = time;
      st.nextBlink = time + 2.0 + Math.random() * 4.0;
    }
    let blinkFactor = 1.0;
    if (st.blinkStart >= 0) {
      const bp = (time - st.blinkStart) / 0.16;
      if (bp >= 1) {
        st.blinkStart = -1;
      } else {
        blinkFactor = Math.max(0.08, Math.abs(1 - bp * 2));
      }
    }

    /* Coordinate system: virtual 200x200 centered at (0,0) */
    const pal = themePalette();
    const u = size / 200;
    const minStroke = 1.05 / u;

    /* Speaking modulation */
    const isSpeakingHere = speaking && !inRiddleCountdown;
    const speakWave = isSpeakingHere
      ? Math.abs(Math.sin(time * 15.2)) * (0.45 + 0.55 * (0.5 + 0.5 * Math.sin(time * 24.3 + Math.cos(time * 8.9))))
      : 0;

    /* Greeting bounce on engine:start */
    let greetOffset = 0;
    if (greetingBounceStart >= 0) {
      const gp = (performance.now() - greetingBounceStart) / 950;
      if (gp >= 1) {
        greetingBounceStart = -1;
      } else {
        greetOffset = -Math.abs(Math.sin(gp * Math.PI * 3)) * Math.exp(-gp * 2.6) * 20;
      }
    }

    /* Entry hop for shock */
    let entryHop = 0;
    if (validMood === 'shock') {
      const ep = (time - st.entryTs) / 0.45;
      if (ep >= 0 && ep < 1) {
        entryHop = -Math.sin(ep * Math.PI) * 14;
      }
    }

    const breath = Math.sin(time * p.breathFreq);
    const scaleX = 1 + breath * 0.025 + p.squashX + (speakWave * 0.015);
    const scaleY = 1 - breath * 0.03 + p.squashY - (speakWave * 0.015);

    const bounceY = Math.sin(time * p.bounceFreq) * p.bounceAmp - (speakWave * 2.5) + greetOffset + entryHop;
    const shakeX = p.shakeAmp > 0.05 ? Math.sin(time * 47.0) * p.shakeAmp : 0;
    const shakeY = p.shakeAmp > 0.05 ? Math.cos(time * 39.0) * p.shakeAmp * 0.45 : 0;

    const bodyX = effLookX * 6 + shakeX;
    const bodyY = 10 + effLookY * 4 + bounceY + shakeY;
    const bodyRot = effLookX * 0.14 + p.tilt;

    const faceX = effLookX * 11;
    const faceY = 6 + effLookY * 6;

    ctx.save();
    ctx.translate(size / 2, size / 2);
    ctx.scale(u, u);

    /* 1. Soft Ground Shadow (teal-tinted glow so it pops on OLED #000) */
    const shadowScale = clamp(1 - (-bounceY) / 140, 0.65, 1.15);
    const shGrad = ctx.createRadialGradient(0, 74, 4, 0, 74, 56 * shadowScale);
    shGrad.addColorStop(0, 'rgba(20, 184, 166, 0.28)');
    shGrad.addColorStop(0.65, 'rgba(13, 148, 136, 0.10)');
    shGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.ellipse(bodyX * 0.5, 74, 56 * shadowScale, 11 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    /* 2. Back Ambient FX: Angry steam & Sleepy Zzz */
    if (p.steamA > 0.05) {
      ctx.save();
      for (let side = -1; side <= 1; side += 2) {
        for (let i = 0; i < 2; i++) {
          const ph = ((time * 1.45 + i * 0.5 + (side > 0 ? 0.25 : 0)) % 1);
          const sx = bodyX + side * (62 + ph * 18);
          const sy = bodyY - 22 - ph * 34;
          const sr = 6 + ph * 10;
          ctx.globalAlpha = p.steamA * (1 - ph) * 0.8;
          ctx.fillStyle = '#F1F5F9';
          ctx.beginPath();
          ctx.arc(sx, sy, sr, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    if (p.sleepA > 0.05) {
      ctx.save();
      ctx.fillStyle = '#BAE6FD';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < 3; i++) {
        const ph = ((time * 0.45 + i * 0.33) % 1);
        const zx = bodyX + 46 + ph * 28 + Math.sin(ph * 5) * 4;
        const zy = bodyY - 28 - ph * 56;
        const zSize = 13 + ph * 12;
        ctx.globalAlpha = p.sleepA * Math.sin(ph * Math.PI) * 0.92;
        ctx.font = '800 ' + zSize.toFixed(1) + 'px -apple-system, BlinkMacSystemFont, sans-serif';
        ctx.fillText(i === 2 ? 'Z' : 'z', zx, zy);
      }
      ctx.restore();
    }

    /* 3. Back half of Dizzy orbiting stars */
    if (p.starsA > 0.05) {
      drawOrbitStars(ctx, bodyX, bodyY - 58, time, p.starsA, false);
    }

    /* 4. Body Transform Group */
    ctx.save();
    ctx.translate(bodyX, bodyY);
    ctx.rotate(bodyRot);
    ctx.scale(scaleX, scaleY);

    /* 4a. Antenna (drawn before body crown so base joins seamlessly) */
    const tipX = st.ax;
    const tipY = -75 + Math.abs(st.ax) * 0.14;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -40);
    ctx.quadraticCurveTo(st.ax * 0.28, -60, tipX, tipY);
    ctx.strokeStyle = pal.dark;
    ctx.lineWidth = Math.max(8.5, minStroke * 2.2);
    ctx.stroke();
    ctx.strokeStyle = pal.mid;
    ctx.lineWidth = Math.max(5.0, minStroke * 1.4);
    ctx.stroke();

    const orbGlowR = 21 + Math.sin(time * 4.2) * 2.5 + (p.glowBoost + speakWave * 0.35) * 8;
    const orbHalo = ctx.createRadialGradient(tipX, tipY, 3, tipX, tipY, orbGlowR);
    orbHalo.addColorStop(0, 'rgba(253, 186, 116, ' + clamp(0.72 + p.glowBoost * 0.2, 0, 0.95).toFixed(2) + ')');
    orbHalo.addColorStop(0.5, 'rgba(253, 186, 116, 0.24)');
    orbHalo.addColorStop(1, 'rgba(253, 186, 116, 0)');
    ctx.fillStyle = orbHalo;
    ctx.beginPath();
    ctx.arc(tipX, tipY, orbGlowR, 0, Math.PI * 2);
    ctx.fill();

    const orbGrad = ctx.createRadialGradient(tipX - 3, tipY - 3, 1.5, tipX, tipY, 10.5);
    orbGrad.addColorStop(0, '#FFF7ED');
    orbGrad.addColorStop(0.55, pal.orb);
    orbGrad.addColorStop(1, pal.orbLo);
    ctx.fillStyle = orbGrad;
    ctx.beginPath();
    ctx.arc(tipX, tipY, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(tipX - 3.2, tipY - 3.2, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    /* 4b. Mochi Body Base Gradient */
    traceBody(ctx, p.puffCheek);
    const bodyGrad = ctx.createLinearGradient(-44, -46, 56, 62);
    bodyGrad.addColorStop(0, pal.hi);
    bodyGrad.addColorStop(0.52, pal.mid);
    bodyGrad.addColorStop(1, pal.lo);
    ctx.fillStyle = bodyGrad;
    ctx.fill();

    /* Inner shading & clipped blush/gloss */
    ctx.save();
    traceBody(ctx, p.puffCheek);
    ctx.clip();

    // Subtle rosy flush across body when angry
    if (p.blushRed > 0.04) {
      ctx.fillStyle = 'rgba(251, 113, 133, ' + (p.blushRed * 0.24).toFixed(3) + ')';
      ctx.fillRect(-90, -60, 180, 130);
    }

    // Soft bottom ambient bounce light
    const botLight = ctx.createRadialGradient(0, 62, 6, 0, 56, 62);
    botLight.addColorStop(0, 'rgba(153, 246, 228, 0.34)');
    botLight.addColorStop(1, 'rgba(153, 246, 228, 0)');
    ctx.fillStyle = botLight;
    ctx.fillRect(-80, 10, 160, 60);

    // Top-left luminous sheen gradient
    const topGlow = ctx.createRadialGradient(-30, -28, 2, -26, -24, 54);
    topGlow.addColorStop(0, 'rgba(240, 253, 250, 0.52)');
    topGlow.addColorStop(1, 'rgba(240, 253, 250, 0)');
    ctx.fillStyle = topGlow;
    ctx.fillRect(-80, -60, 120, 80);

    // Subtle glossy spots
    ctx.save();
    ctx.translate(-29, -25);
    ctx.rotate(-0.56);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.44)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 17, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
    ctx.beginPath();
    ctx.arc(-11, -34, 4.0, 0, Math.PI * 2);
    ctx.fill();

    // Soft blush cheeks (#F9A8D4 -> rosy #FB7185 when angry)
    const blushBase = Math.round(168 - p.blushRed * 55);
    const blushBlue = Math.round(212 - p.blushRed * 79);
    const blushRGB = '249, ' + blushBase + ', ' + blushBlue;
    const cheekR = 18 + p.puffCheek * 5;
    for (let side = -1; side <= 1; side += 2) {
      const cx = faceX + side * (36 + p.puffCheek * 3);
      const cy = faceY + 19;
      const cg = ctx.createRadialGradient(cx, cy, 2, cx, cy, cheekR);
      cg.addColorStop(0, 'rgba(' + blushRGB + ', ' + clamp(p.blushAlpha, 0, 0.92).toFixed(3) + ')');
      cg.addColorStop(1, 'rgba(' + blushRGB + ', 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(cx, cy, cheekR, 0, Math.PI * 2);
      ctx.fill();
    }

    // Soft lower-right depth shading
    const depthGrad = ctx.createRadialGradient(36, 42, 8, 28, 34, 58);
    depthGrad.addColorStop(0, 'rgba(13, 148, 136, 0.25)');
    depthGrad.addColorStop(1, 'rgba(13, 148, 136, 0)');
    ctx.fillStyle = depthGrad;
    ctx.fillRect(-20, -10, 100, 80);

    ctx.restore();

    // Outer luminous rim border
    traceBody(ctx, p.puffCheek);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.48)';
    ctx.lineWidth = Math.max(3.2, minStroke * 1.15);
    ctx.stroke();

    /* Premium sparkle orbit + cheeky bow (theme-aware) */
    ctx.save();
    for (let i = 0; i < 7; i++) {
      const ang = time * 0.85 + i * (Math.PI * 2 / 7);
      const sx = Math.cos(ang) * 72;
      const sy = -8 + Math.sin(ang) * 48;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(time * 2.4 + i * 1.7));
      ctx.globalAlpha = tw * 0.85;
      ctx.fillStyle = i % 2 ? pal.accent : '#FFFFFF';
      drawStar(ctx, sx, sy, 3.2 + tw * 2.4, 1.3 + tw, ang);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.translate(38, -43);
    ctx.rotate(0.22 + Math.sin(time * 3.2) * 0.05);
    ctx.fillStyle = pal.accent;
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = Math.max(1.4, minStroke * 0.55);
    ctx.beginPath(); ctx.ellipse(-11, 0, 12, 7, -0.45, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(11, 0, 12, 7, 0.45, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 5.2, 0, Math.PI * 2); ctx.fillStyle = pal.orb; ctx.fill(); ctx.stroke();
    ctx.restore();

    /* 4c. Facial Features Group */
    ctx.save();
    ctx.translate(faceX, faceY);

    /* Eyes */
    const specialEyeWeight = clamp(
      p.happyArcA + p.laughA + p.heartA + p.spiralA + p.sleepA,
      0, 1
    );
    const normalLeftA = clamp(1 - specialEyeWeight, 0, 1);
    const normalRightA = clamp(1 - specialEyeWeight - p.winkA, 0, 1);

    for (let side = -1; side <= 1; side += 2) {
      const ex = side * 22;
      const ey = -1;
      const normA = side < 0 ? normalLeftA : normalRightA;

      // Normal glossy eye
      if (normA > 0.02) {
        ctx.save();
        ctx.globalAlpha = normA;
        const rx = 10.6 * p.eyeScaleX;
        const ry = 12.2 * p.eyeOpen * blinkFactor;
        const px = effLookX * 3.8;
        const py = effLookY * 3.2;

        // Squint clip for suspicious/chill
        if (p.eyeSquint > 0.04) {
          ctx.beginPath();
          const cutTop = -ry + p.eyeSquint * ry * 0.65;
          const cutBot = ry - p.eyeSquint * ry * 0.25;
          ctx.rect(ex - rx - 6, ey + cutTop, rx * 2 + 12, Math.max(2, cutBot - cutTop));
          ctx.clip();
        }

        // Outer glossy black eye
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.ellipse(ex + px * 0.35, ey + py * 0.35, rx, Math.max(1.8, ry), 0, 0, Math.PI * 2);
        ctx.fill();

        // Subtle deep iris sheen
        if (ry > 4.2) {
          ctx.fillStyle = '#1E3A5F';
          ctx.beginPath();
          ctx.ellipse(ex + px * 0.65, ey + ry * 0.3 + py * 0.5, rx * 0.62, ry * 0.36, 0, 0, Math.PI * 2);
          ctx.fill();

          // Pupil center
          ctx.fillStyle = '#020617';
          ctx.beginPath();
          ctx.arc(ex + px, ey + py, Math.max(2.2, 4.4 * p.pupilScale), 0, Math.PI * 2);
          ctx.fill();

          // 2 bright white sparkle dots
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(ex - rx * 0.32 + px * 0.45, ey - ry * 0.34 + py * 0.4, Math.max(2.1, 3.6 * (ry / 12.2)), 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(ex + rx * 0.3 + px * 0.45, ey + ry * 0.32 + py * 0.4, 1.75, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Happy curved ^^ arc
      if (p.happyArcA > 0.02) {
        ctx.save();
        ctx.globalAlpha = p.happyArcA;
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = Math.max(5.2, minStroke * 1.6);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ex - 11, ey + 4);
        ctx.quadraticCurveTo(ex, ey - 12, ex + 11, ey + 4);
        ctx.stroke();
        ctx.restore();
      }

      // Wink arc (right eye)
      if (side > 0 && p.winkA > 0.02) {
        ctx.save();
        ctx.globalAlpha = p.winkA;
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = Math.max(5.2, minStroke * 1.6);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ex - 10, ey - 2);
        ctx.quadraticCurveTo(ex + 2, ey + 1, ex + 10, ey - 8);
        ctx.moveTo(ex - 10, ey - 2);
        ctx.quadraticCurveTo(ex + 2, ey + 3, ex + 9, ey + 8);
        ctx.stroke();
        ctx.restore();
      }

      // Laugh > < eyes
      if (p.laughA > 0.02) {
        ctx.save();
        ctx.globalAlpha = p.laughA;
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = Math.max(5.4, minStroke * 1.7);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(ex - side * 10, ey - 8);
        ctx.lineTo(ex + side * 8, ey);
        ctx.lineTo(ex - side * 10, ey + 8);
        ctx.stroke();
        ctx.restore();
      }

      // Love pulsing hearts
      if (p.heartA > 0.02) {
        ctx.save();
        ctx.globalAlpha = p.heartA;
        const beat = 1 + 0.14 * Math.sin(time * 7.4);
        ctx.translate(ex + effLookX * 2, ey);
        ctx.scale(beat, beat);
        const hGrad = ctx.createLinearGradient(-10, -10, 10, 12);
        hGrad.addColorStop(0, '#FB7185');
        hGrad.addColorStop(1, '#E11D48');
        ctx.fillStyle = hGrad;
        drawHeartPath(ctx, 0, 1, 13.5);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.beginPath();
        ctx.arc(-4.5, -4, 2.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Dizzy spinning spirals
      if (p.spiralA > 0.02) {
        ctx.save();
        ctx.globalAlpha = p.spiralA;
        ctx.translate(ex, ey);
        ctx.rotate(time * 7.2 * side);
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = Math.max(3.6, minStroke * 1.25);
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let a = 0; a <= Math.PI * 4.5; a += 0.25) {
          const r = 1.6 + a * 0.85;
          const sx = Math.cos(a) * r;
          const sy = Math.sin(a) * r;
          if (a === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Sleepy closed drooping lashes
      if (p.sleepA > 0.02) {
        ctx.save();
        ctx.globalAlpha = p.sleepA;
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = Math.max(4.6, minStroke * 1.45);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ex - 10, ey + 1);
        ctx.quadraticCurveTo(ex, ey + 10, ex + 10, ey + 1);
        ctx.stroke();
        ctx.restore();
      }

      // Sad falling tears
      if (p.tearA > 0.02) {
        ctx.save();
        ctx.globalAlpha = p.tearA;
        const dropPhase = (time * 0.72 + (side > 0 ? 0.45 : 0)) % 1;
        const tx = ex + side * 7;
        const ty = ey + 10 + dropPhase * 22;
        const tr = 4.2 * (1 - dropPhase * 0.35);
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.moveTo(tx, ty - tr * 1.6);
        ctx.quadraticCurveTo(tx + tr * 1.2, ty + tr * 0.4, tx, ty + tr);
        ctx.quadraticCurveTo(tx - tr * 1.2, ty + tr * 0.4, tx, ty - tr * 1.6);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.beginPath();
        ctx.arc(tx - 1.1, ty - 0.5, 1.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Eyebrows (angry, suspicious, sad, shock, alert)
      if (p.browA > 0.02) {
        ctx.save();
        ctx.globalAlpha = p.browA;
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = Math.max(4.8, minStroke * 1.45);
        ctx.lineCap = 'round';
        const by = ey - 16 + p.browY + (p.browAsym > 0.2 ? (side < 0 ? 2.5 : -2.0) * p.browAsym : 0);
        const tiltDy = p.browAngle * 8.5 * (p.browAsym > 0.2 && side > 0 ? 0.35 : 1);
        ctx.beginPath();
        ctx.moveTo(ex - side * 9, by + tiltDy);
        ctx.lineTo(ex + side * 10, by - tiltDy * 0.7);
        ctx.stroke();
        ctx.restore();
      }
    }

    /* Mouth + Speaking Lip Sync */
    const my = 20;
    if (isSpeakingHere && speakWave > 0.06) {
      const mh = 6 + speakWave * 14;
      const mw = 13 + speakWave * 7;
      ctx.save();
      ctx.fillStyle = '#4C0519';
      ctx.beginPath();
      ctx.ellipse(0, my + 2, mw, mh, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(0, my + 2, mw, mh, 0, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = '#FB7185';
      ctx.beginPath();
      ctx.ellipse(0, my + mh * 0.85, mw * 0.72, mh * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = Math.max(3.6, minStroke * 1.15);
      ctx.beginPath();
      ctx.ellipse(0, my + 2, mw, mh, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (p.mouthO > 0.45) {
      // Shock / Alert round O mouth
      ctx.save();
      const orx = 8 + p.mouthO * 3.5;
      const ory = 7 + p.mouthO * 6;
      ctx.fillStyle = '#4C0519';
      ctx.beginPath();
      ctx.ellipse(0, my + 3, orx, ory, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = Math.max(3.8, minStroke * 1.25);
      ctx.stroke();
      ctx.restore();
    } else if (p.mouthOpen > 0.35 && p.laughA > 0.25) {
      // Wide laughing D-mouth with pink tongue
      ctx.save();
      const mw = 20 * p.mouthWidth;
      const mh = 18 * p.mouthOpen;
      ctx.beginPath();
      ctx.moveTo(-mw, my - 4);
      ctx.quadraticCurveTo(0, my - 1, mw, my - 4);
      ctx.quadraticCurveTo(mw * 0.9, my + mh, 0, my + mh);
      ctx.quadraticCurveTo(-mw * 0.9, my + mh, -mw, my - 4);
      ctx.closePath();
      ctx.fillStyle = '#4C0519';
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = '#FB7185';
      ctx.beginPath();
      ctx.ellipse(0, my + mh * 0.92, mw * 0.65, mh * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = Math.max(3.8, minStroke * 1.2);
      ctx.stroke();
      ctx.restore();
    } else {
      // Curved / Wavy / Skewed mouth + optional cheeky tongue
      ctx.save();
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = Math.max(4.4, minStroke * 1.4);
      ctx.lineCap = 'round';
      const mw = 14 * p.mouthWidth;
      const c = p.mouthCurve * 11;
      const skew = p.mouthSkew * 5;

      if (p.mouthWavy > 0.35) {
        ctx.beginPath();
        ctx.moveTo(-mw, my + 2);
        ctx.bezierCurveTo(-mw * 0.5, my - 6, -mw * 0.15, my + 8, 0, my + 2);
        ctx.bezierCurveTo(mw * 0.15, my - 4, mw * 0.5, my + 8, mw, my + 1);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(-mw, my + skew * 0.6);
        ctx.quadraticCurveTo(0, my + c, mw, my - skew * 0.6);
        ctx.stroke();
      }

      if (p.tongueOut > 0.15) {
        const tx = p.winkA > 0.3 ? 6 : 2;
        const bob = Math.sin(time * 6.0) * 1.2;
        const th = 12 * p.tongueOut + bob;
        ctx.fillStyle = '#FB7185';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = Math.max(3.0, minStroke);
        ctx.beginPath();
        ctx.moveTo(tx - 6.5, my + c * 0.55);
        ctx.quadraticCurveTo(tx - 7, my + c * 0.55 + th, tx, my + c * 0.55 + th + 2);
        ctx.quadraticCurveTo(tx + 7, my + c * 0.55 + th, tx + 6.5, my + c * 0.55);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = 'rgba(136, 19, 55, 0.45)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(tx, my + c * 0.55 + 2);
        ctx.lineTo(tx, my + c * 0.55 + th - 1);
        ctx.stroke();
      }
      ctx.restore();
    }

    /* Sleepy nose bubble */
    if (p.noseBubbleA > 0.05) {
      ctx.save();
      const bScale = 0.48 + 0.52 * (0.5 + 0.5 * Math.sin(time * 1.15 - 0.6));
      const br = 12 * bScale;
      const bx = 9 + br * 0.6;
      const by = 14 - br * 0.1;
      ctx.globalAlpha = p.noseBubbleA * 0.85;
      const bg = ctx.createRadialGradient(bx - br * 0.3, by - br * 0.3, 1, bx, by, br);
      bg.addColorStop(0, 'rgba(255,255,255,0.92)');
      bg.addColorStop(0.55, 'rgba(186,230,253,0.68)');
      bg.addColorStop(1, 'rgba(56,189,248,0.52)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }

    /* Cool glossy sunglasses */
    if (p.glassesA > 0.04) {
      ctx.save();
      ctx.globalAlpha = p.glassesA;
      ctx.fillStyle = '#0F172A';
      // Bridge & side arms
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = Math.max(4.5, minStroke * 1.35);
      ctx.beginPath();
      ctx.moveTo(-48, -6);
      ctx.lineTo(-40, -6);
      ctx.moveTo(40, -6);
      ctx.lineTo(48, -6);
      ctx.moveTo(-9, -6);
      ctx.quadraticCurveTo(0, -10, 9, -6);
      ctx.stroke();

      const sheenOffset = ((time * 28) % 66) - 33;
      for (let side = -1; side <= 1; side += 2) {
        const lx = side * 22 - 18;
        const ly = -13;
        drawRoundedRect(ctx, lx, ly, 36, 22, 7);
        ctx.fillStyle = '#090D16';
        ctx.fill();
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 2.4;
        ctx.stroke();

        // Diagonal glossy sweep clipped to lens
        ctx.save();
        drawRoundedRect(ctx, lx + 2, ly + 2, 32, 18, 5);
        ctx.clip();
        ctx.strokeStyle = 'rgba(255,255,255,0.34)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(lx + sheenOffset - 8, ly + 22);
        ctx.lineTo(lx + sheenOffset + 10, ly - 4);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(94,234,212,0.22)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(lx + 4, ly + 18);
        ctx.lineTo(lx + 18, ly + 2);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    ctx.restore(); // end face transform
    ctx.restore(); // end body transform

    /* 5. Foreground Ambient FX */
    // Dizzy stars front half
    if (p.starsA > 0.05) {
      drawOrbitStars(ctx, bodyX, bodyY - 58, time, p.starsA, true);
    }

    // Love floating mini hearts
    if (p.heartA > 0.05) {
      ctx.save();
      for (let i = 0; i < 3; i++) {
        const ph = ((time * 0.6 + i * 0.34) % 1);
        const hx = bodyX + (i === 0 ? -56 : (i === 1 ? 58 : 0)) + Math.sin(ph * 6 + i) * 7;
        const hy = bodyY - 12 - ph * 56;
        ctx.globalAlpha = p.heartA * Math.sin(ph * Math.PI) * 0.92;
        ctx.fillStyle = i === 1 ? '#FB7185' : '#F472B6';
        drawHeartPath(ctx, hx, hy, 7 + (i % 2) * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Alert pulsing red exclamation mark !
    if (p.alertMarkA > 0.05) {
      ctx.save();
      const pulse = 1 + 0.16 * Math.abs(Math.sin(time * 9.5));
      ctx.translate(bodyX + 54, bodyY - 56);
      ctx.scale(pulse, pulse);
      ctx.globalAlpha = p.alertMarkA;

      ctx.fillStyle = '#000000';
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(0, 0, 14.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      drawRoundedRect(ctx, -2.8, -9.5, 5.6, 12, 2.8);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 7.2, 2.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore(); // end virtual 200x200 transform
  }

  function drawOrbitStars(ctx, cx, cy, time, alpha, front) {
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const ang = time * 4.2 + i * (Math.PI * 2 / 3);
      const depth = Math.sin(ang);
      if (front ? depth < 0 : depth >= 0) continue;
      const sx = cx + Math.cos(ang) * 52;
      const sy = cy + depth * 12;
      const scale = 0.78 + depth * 0.25;
      ctx.globalAlpha = alpha * (front ? 1 : 0.65);
      ctx.fillStyle = i % 2 === 0 ? '#FDE047' : '#FDBA74';
      drawStar(ctx, sx, sy, 8.5 * scale, 3.4 * scale, time * 3 + i);
      ctx.fill();
    }
    ctx.restore();
  }

  /* ---------------- Petting Heart Particles ---------------- */
  function spawnHearts(count) {
    const mainSlot = slots.find(function (s) { return s.id === 'mochi-canvas'; });
    const w = (mainSlot && mainSlot.w) || 260;
    const h = (mainSlot && mainSlot.h) || 260;
    for (let i = 0; i < count; i++) {
      if (particles.length >= MAX_PARTICLES) particles.shift();
      particles.push({
        x: w * 0.5 + (Math.random() - 0.5) * w * 0.44,
        y: h * 0.45 + (Math.random() - 0.5) * h * 0.2,
        vx: (Math.random() - 0.5) * 44,
        vy: -(52 + Math.random() * 68),
        size: 7 + Math.random() * 7,
        life: 0,
        maxLife: 0.95 + Math.random() * 0.65,
        color: pickOne(PARTICLE_COLORS),
        sway: Math.random() * Math.PI * 2
      });
    }
    ensureLoop();
  }

  function updateAndDrawParticles(ctx, dt) {
    if (!particles.length) return;
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        particles.splice(i, 1);
        continue;
      }
      const p = pt.life / pt.maxLife;
      pt.x += (pt.vx + Math.sin(pt.life * 7 + pt.sway) * 26) * dt;
      pt.y += pt.vy * dt;
      pt.vy *= Math.exp(-dt * 0.6);

      ctx.save();
      ctx.globalAlpha = 1 - p * p;
      ctx.fillStyle = pt.color;
      const sc = 0.75 + Math.sin(Math.min(1, p * 4) * Math.PI * 0.5) * 0.4;
      drawHeartPath(ctx, pt.x, pt.y, pt.size * sc);
      ctx.fill();
      ctx.restore();
    }
  }

  /* ---------------- Shared rAF Loop & Canvas Management ---------------- */
  function measureSlot(slot) {
    if (!slot || !slot.el) return;
    const rect = slot.el.getBoundingClientRect();
    let w = rect.width;
    let h = rect.height;
    if (!(w > 0 && h > 0)) {
      w = slot.el.clientWidth || 0;
      h = slot.el.clientHeight || 0;
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pw = Math.round(w * dpr);
    const ph = Math.round(h * dpr);
    slot.w = w;
    slot.h = h;
    slot.dpr = dpr;
    if (pw > 0 && ph > 0 && (slot.el.width !== pw || slot.el.height !== ph)) {
      slot.el.width = pw;
      slot.el.height = ph;
    }
  }

  function isSlotActive(slot) {
    if (!slot || !slot.el || !slot.ctx) return false;
    const st = getState();
    if (slot.id === 'mochi-canvas') {
      return (st.activeScreenId ? st.activeScreenId === 'mochi' : (Number(st.activeScreen) || 0) === 0) && !chillFullscreenOpen;
    }
    if (slot.id === 'st-mochi') {
      return true;
    }
    if (slot.id === 'start-mochi') {
      return Boolean(dom.startOverlay && dom.startOverlay.classList.contains('open'));
    }
    if (slot.id === 'mochi-alert-canvas') {
      return Boolean(dom.alertBox && dom.alertBox.classList.contains('show'));
    }
    return false;
  }

  function hasAnyDrawable() {
    if (document.hidden) return false;
    for (let i = 0; i < slots.length; i++) {
      if (isSlotActive(slots[i])) {
        if (!(slots[i].w > 0 && slots[i].h > 0)) measureSlot(slots[i]);
        if (slots[i].w > 0 && slots[i].h > 0) return true;
      }
    }
    return false;
  }

  function updateLookTargets(dt, nowMs) {
    const st = getState();
    const gx = Number(st.gx) || 0;
    const gy = Number(st.gy) || 0;
    const speed = Number(st.speedKmh) || 0;

    if (speed >= 2) {
      idleSince = Date.now();
    }

    let tx = clamp(gx / 0.45, -1, 1);
    let ty = clamp((-gy) / 0.45, -1, 1);

    // v4: Mochi nhìn theo khuôn mặt/gaze người dùng khi Mắt thần đang bật.
    // attention.js xuất window.VF6Gaze {x,y,hasFace,ts} đã làm mượt.
    const gaze = (typeof window !== 'undefined' && window.VF6Gaze) ? window.VF6Gaze : null;
    const gazeFresh = !!(gaze && gaze.hasFace && (Date.now() - (gaze.ts || 0) < 1500));
    if (gazeFresh) {
      tx = clamp(Number(gaze.x) || 0, -1, 1);
      ty = clamp(Number(gaze.y) || 0, -1, 1);
      idleGlanceUntil = 0;
    }

    const stationary = !gazeFresh && speed < 2 && Math.abs(gx) < 0.06 && Math.abs(gy) < 0.06;
    if (stationary) {
      if (nowMs >= nextIdleGlanceAt) {
        idleGlanceX = (Math.random() - 0.5) * 1.4;
        idleGlanceY = (Math.random() - 0.35) * 0.65;
        idleGlanceUntil = nowMs + 1200 + Math.random() * 1100;
        nextIdleGlanceAt = nowMs + 3800 + Math.random() * 4200;
      }
      if (nowMs < idleGlanceUntil) {
        tx = idleGlanceX;
        ty = idleGlanceY;
      }
    } else {
      idleGlanceUntil = 0;
    }

    const sm = 1 - Math.exp(-dt * 9.0);
    curLookX += (tx - curLookX) * sm;
    curLookY += (ty - curLookY) * sm;
  }

  function renderFrame(nowMs) {
    rafId = 0;
    if (!hasAnyDrawable()) return;

    const dt = lastFrameMs ? clamp((nowMs - lastFrameMs) / 1000, 0.001, 0.1) : 0.016;
    lastFrameMs = nowMs;
    const tSec = nowMs / 1000;

    updateLookTargets(dt, nowMs);

    const lookObj = { x: curLookX, y: curLookY };
    const startOverlayOpen = Boolean(dom.startOverlay && dom.startOverlay.classList.contains('open'));

    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      if (!isSlotActive(slot)) continue;
      if (!(slot.w > 0 && slot.h > 0)) {
        measureSlot(slot);
        if (!(slot.w > 0 && slot.h > 0)) continue;
      }
      // Mini status bar icon runs at ~20fps for battery efficiency
      if (slot.id === 'st-mochi' && nowMs - slot.lastDraw < 50) continue;
      slot.lastDraw = nowMs;

      const ctx = slot.ctx;
      const dpr = slot.dpr || 1;
      const w = slot.w;
      const h = slot.h;
      const size = Math.min(w, h) * 0.82;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      let moodToDraw = currentMood;
      if (slot.id === 'mochi-alert-canvas') {
        moodToDraw = alertActiveLevel === 3 ? 'alert' : alertMood;
      } else if (slot.id === 'start-mochi' && startOverlayOpen && !tempMood) {
        moodToDraw = (Math.floor(tSec / 5.5) % 4 === 2) ? 'wink' : 'happy';
      }

      ctx.save();
      ctx.translate((w - size) / 2, (h - size) / 2);
      draw(ctx, size, moodToDraw, tSec, lookObj);
      ctx.restore();

      if (slot.id === 'mochi-canvas' && particles.length > 0) {
        updateAndDrawParticles(ctx, dt);
      }
    }

    rafId = window.requestAnimationFrame(renderFrame);
  }

  function ensureLoop() {
    if (rafId) return;
    if (!hasAnyDrawable()) return;
    lastFrameMs = 0;
    rafId = window.requestAnimationFrame(renderFrame);
  }

  /* ---------------- Jokes, Facts, Voice Riddles ---------------- */
  function joke() {
    const arr = (VF6.pack && Array.isArray(VF6.pack.jokes) && VF6.pack.jokes.length)
      ? VF6.pack.jokes
      : FALLBACK_JOKES;
    const text = pickOne(arr);
    if (!text) return Promise.resolve();

    setMood('laugh', 6500);
    const myAlertSnapshot = attnLevel;
    const p = safeSpeak(text, { priority: 2, mood: 'laugh' });

    return waitForSpeakFinish(p, function () { return attnLevel < 2 && !inRiddleCountdown; }, 22000)
      .then(function (ok) {
        if (ok && myAlertSnapshot < 2 && attnLevel < 2 && Math.random() < 0.3) {
          setMood('laugh', 1800);
          return safeSpeak('Hí hí!', { priority: 1, mood: 'laugh' });
        }
        return undefined;
      });
  }

  function abortRiddle() {
    riddleToken += 1;
    inRiddleCountdown = false;
    if (riddleInterval) {
      clearInterval(riddleInterval);
      riddleInterval = null;
    }
  }

  function riddle() {
    const arr = (VF6.pack && Array.isArray(VF6.pack.quizzes) && VF6.pack.quizzes.length)
      ? VF6.pack.quizzes
      : FALLBACK_QUIZZES;
    const item = pickOne(arr);
    if (!item || !item.q) return Promise.resolve();

    abortRiddle();
    const myToken = riddleToken;
    const stillValid = function () {
      return myToken === riddleToken && attnLevel < 2 && alertActiveLevel < 2;
    };

    const qText = 'Đố bác tài nè: ' + item.q + ' … A: ' + item.a + '. Hay B: ' + item.b + '?';
    setMood('thinking', 12000);
    const speakPromise = safeSpeak(qText, { priority: 2, mood: 'thinking' });

    return waitForSpeakFinish(speakPromise, stillValid, 20000).then(function (ok) {
      if (!ok || !stillValid()) return;

      return new Promise(function (resolve) {
        inRiddleCountdown = true;
        if (bubbleHideTimer) {
          clearTimeout(bubbleHideTimer);
          bubbleHideTimer = null;
        }
        setMood('wink', 7800);

        let sec = 7;
        function tickStep() {
          if (!stillValid()) {
            abortRiddle();
            resolve();
            return;
          }
          if (dom.bubble) {
            dom.bubble.textContent = '🤔 Đếm ngược: ' + sec + '...';
            dom.bubble.classList.add('show');
          }
          playSfx('tick');
          sec -= 1;
          if (sec <= 0) {
            if (riddleInterval) {
              clearInterval(riddleInterval);
              riddleInterval = null;
            }
            setTimeout(function () {
              if (!stillValid()) {
                abortRiddle();
                resolve();
                return;
              }
              inRiddleCountdown = false;
              const isB = String(item.correct || '').toLowerCase() === 'b';
              const letter = isB ? 'B' : 'A';
              const ans = isB ? item.b : item.a;
              const explain = item.explain ? (' ' + item.explain) : '';
              const reply = 'Đáp án là ' + letter + ': ' + ans + '!' + explain;

              setMood('laugh', 6500);
              addXP(5);
              safeSpeak(reply, { priority: 2, mood: 'laugh' }).then(resolve, resolve);
            }, 950);
          }
        }

        tickStep();
        if (sec > 0 && stillValid()) {
          riddleInterval = setInterval(tickStep, 1000);
        }
      });
    });
  }

  /* ---------------- Anti-Sleep Auto Chat Brain ---------------- */
  function clearBrainTimers() {
    if (autoChatTimer) {
      clearTimeout(autoChatTimer);
      autoChatTimer = null;
    }
    if (exerciseScheduleTimer) {
      clearTimeout(exerciseScheduleTimer);
      exerciseScheduleTimer = null;
    }
  }

  function isBusyOrUnsafeForChat() {
    const st = getState();
    const gx = Math.abs(Number(st.gx) || 0);
    const gy = Math.abs(Number(st.gy) || 0);
    if (Date.now() - lastHarshTs < 10000) return true;
    if (gx > 0.25 || gy > 0.3) return true;
    if (attnLevel >= 1 || alertActiveLevel >= 2) return true;
    if (speaking || inRiddleCountdown || exerciseRunning) return true;
    return false;
  }

  function talkMode() {
    const st = getState();
    return ['frequent', 'default', 'auto'].indexOf(st.talkMode) >= 0 ? st.talkMode : 'default';
  }
  function computeChatIntervalMs() {
    /* v5: Thường xuyên 3–5 phút · Mặc định 11–15 phút (>10) · Auto: không tự nói. */
    if (VF6.talkLogic && VF6.talkLogic.talkIntervalMs) {
      return VF6.talkLogic.talkIntervalMs(talkMode(), Math.random());
    }
    return talkMode() === 'auto' ? null : (talkMode() === 'frequent' ? 4 * 60 * 1000 : 13 * 60 * 1000);
  }

  function scheduleNextChat(overrideMs) {
    if (autoChatTimer) {
      clearTimeout(autoChatTimer);
      autoChatTimer = null;
    }
    const st = getState();
    if (!st.started || !st.chatLevel || st.chatLevel === 'off') return;
    if (talkMode() === 'auto') return; // Auto Mắt thần: im lặng, chỉ cảnh báo tập trung 0%
    const waitMs = typeof overrideMs === 'number' ? overrideMs : computeChatIntervalMs();
    if (!waitMs) return;
    autoChatTimer = setTimeout(runAutoChatTurn, waitMs);
  }

  const PLAYFUL_ACTIONS = [
    { mood:'wink', ms:2400 }, { mood:'tongue', ms:2200 }, { mood:'lookLeft', ms:2000 },
    { mood:'lookRight', ms:2000 }, { mood:'cool', ms:2800 }, { mood:'love', ms:2600 },
    { mood:'laugh', ms:2400 }, { mood:'happy', ms:2600 }, { mood:'playful', ms:2600 },
    { mood:'shy', ms:2400 }, { mood:'singing', ms:3000 }, { mood:'curious', ms:2400 },
    { mood:'dreamy', ms:3000 }, { mood:'proud', ms:2600 }, { mood:'surprised', ms:2000 },
    { mood:'thinking', ms:2600 }, { mood:'celebrating', ms:2800 }, { mood:'grateful', ms:2600 }
  ];
  function schedulePlayfulAction() {
    setTimeout(function () {
      const st = getState();
      if (st.started && !speaking && attnLevel === 0 && alertActiveLevel === 0 && !inRiddleCountdown && !exerciseRunning) {
        const action = PLAYFUL_ACTIONS[Math.floor(Math.random() * PLAYFUL_ACTIONS.length)];
        setMood(action.mood, action.ms);
        /* v5: biểu cảm vui không kèm giọng nói, tránh phá nhịp 3 chế độ tự nói. */
      }
      schedulePlayfulAction();
    }, 8000 + Math.random() * 9000);
  }
  function contextualLine() {
    const st = getState();
    const speed = Math.round(Number(st.speedKmh) || 0);
    const hour = new Date().getHours();
    const metrics = VF6.attention && VF6.attention.stats ? VF6.attention.stats.metrics : null;
    if (!st.lat && !st.demo) return { text:'GPS chưa có tín hiệu nè bác tài. Chạm nút Bật GPS ở thanh trên để Mochi đo tốc độ chuẩn hơn nhé!', mood:'suspicious' };
    if (metrics && metrics.score && metrics.score < 65) return { text:'Điểm tập trung đang hơi thấp đó. Hít sâu, nhìn xa phía trước và thả lỏng vai cùng Mochi nào!', mood:'alert' };
    if (speed >= 70) return { text:'Xe đang chạy ' + speed + ' km/h, Mochi bám chặt ăng-ten rồi. Giữ khoảng cách thật an toàn nha bác tài!', mood:'cool' };
    if (speed > 0 && speed < 15) return { text:'Đi chậm chậm cũng là một nghệ thuật đó bác tài. Mochi tranh thủ ngắm đường nè!', mood:'wink' };
    if (hour >= 22 || hour < 5) return { text:'Đêm khuya rồi, Mochi bật chế độ mắt cú mèo canh đường cùng bác tài đây!', mood:'cool' };
    if ((Number(st.movingSec) || 0) > 2700) return { text:'Mình đã chạy khá lâu rồi. Khi tiện dừng, bác tài duỗi cổ và uống nước nhé!', mood:'love' };
    return null;
  }

  function runAutoChatTurn() {
    autoChatTimer = null;
    const st = getState();
    if (!st.started || !st.chatLevel || st.chatLevel === 'off') return;
    if (talkMode() === 'auto') return;

    if (isBusyOrUnsafeForChat()) {
      scheduleNextChat(15000);
      return;
    }

    const context = contextualLine();
    if (context && Math.random() < 0.42) {
      setMood(context.mood, 5200);
      safeSpeak(context.text, { priority: 1, mood: context.mood }).then(function () { scheduleNextChat(); }, function () { scheduleNextChat(); });
      return;
    }
    const r = Math.random();
    let p = Promise.resolve();
    if (r < 0.30) {
      p = joke();
    } else if (r < 0.55) {
      const facts = (VF6.pack && Array.isArray(VF6.pack.facts) && VF6.pack.facts.length)
        ? VF6.pack.facts
        : FALLBACK_FACTS;
      const fact = pickOne(facts);
      if (fact) {
        setMood('curious', 6000);
        p = safeSpeak('Mochi biết một điều thú vị nè: ' + fact, { priority: 1, mood: 'curious' });
      }
    } else if (r < 0.75) {
      p = riddle();
    } else {
      const cat = Math.random() < 0.6 ? 'antisleep' : 'idle';
      const mood = cat === 'antisleep' ? 'wink' : 'happy';
      p = say(cat, { priority: 1, mood: mood, ms: 4500 });
    }

    p.then(function () {
      scheduleNextChat();
    }, function () {
      scheduleNextChat();
    });
  }

  function scheduleNextExercise(overrideMs) {
    if (exerciseScheduleTimer) {
      clearTimeout(exerciseScheduleTimer);
      exerciseScheduleTimer = null;
    }
    const st = getState();
    if (!st.started || !st.chatLevel || st.chatLevel === 'off') return;
    if (talkMode() === 'auto') return;
    const waitMs = typeof overrideMs === 'number'
      ? overrideMs
      : Math.round((20 + Math.random() * 20) * 60 * 1000);
    exerciseScheduleTimer = setTimeout(runExerciseCheck, waitMs);
  }

  function runExerciseCheck() {
    exerciseScheduleTimer = null;
    const st = getState();
    if (!st.started || !st.chatLevel || st.chatLevel === 'off') return;

    if (!isDrowsyTime()) {
      scheduleNextExercise();
      return;
    }
    if (isBusyOrUnsafeForChat()) {
      scheduleNextExercise(30000);
      return;
    }

    exerciseRunning = true;
    exerciseToken += 1;
    const myToken = exerciseToken;
    const alive = function () {
      const s = getState();
      return myToken === exerciseToken && s.chatLevel !== 'off' && attnLevel < 2;
    };

    const steps = [
      { text: 'Đến giờ bài tập tỉnh táo nhanh cùng Mochi rồi! Hít một hơi thật sâu bằng mũi nào… một, hai, ba.', mood: 'chill', pause: 2200 },
      { text: 'Thở ra chậm rãi bằng miệng nhé, thả lỏng vai và cổ nào.', mood: 'happy', pause: 1800 },
      { text: 'Bây giờ nhún vai 3 cái thật khoẻ nè: một… hai… ba! Quá đã!', mood: 'laugh', pause: 1800 },
      { text: 'Cuối cùng, nhớ uống một ngụm nước mát khi dừng thuận tiện nha. Mochi luôn thức cùng bác tài!', mood: 'wink', pause: 0 }
    ];

    let chain = Promise.resolve(true);
    steps.forEach(function (step) {
      chain = chain.then(function (ok) {
        if (!ok || !alive()) return false;
        setMood(step.mood, 6000);
        const sp = safeSpeak(step.text, { priority: 2, mood: step.mood });
        return waitForSpeakFinish(sp, alive, 18000).then(function (ok2) {
          if (!ok2 || !alive()) return false;
          return step.pause > 0 ? delayMs(step.pause, alive) : true;
        });
      });
    });

    chain.then(function (finished) {
      if (finished && alive()) addXP(5);
      exerciseRunning = false;
      scheduleNextExercise();
    }, function () {
      exerciseRunning = false;
      scheduleNextExercise();
    });
  }

  /* ---------------- Attention ("Mắt Thần") Alerts ---------------- */
  function setEdgeGlow(lv) {
    if (!dom.edgeGlow) return;
    dom.edgeGlow.classList.remove('lv1', 'lv2', 'lv3');
    if (lv >= 1 && lv <= 3) dom.edgeGlow.classList.add('lv' + lv);
  }

  function stopAlarmLoop() {
    if (alarmTimer) {
      clearInterval(alarmTimer);
      alarmTimer = null;
    }
    alarmCount = 0;
  }

  function flashScreen() {
    document.body.classList.remove('v6-flash');
    void document.body.offsetWidth;
    document.body.classList.add('v6-flash');
    window.setTimeout(function () { document.body.classList.remove('v6-flash'); }, 1400);
  }
  let lastFlashTs = 0;
  let lastBellTs = 0;

  function clearAlertUI() {
    document.body.classList.remove('v6-flash');
    setEdgeGlow(0);
    if (lv2HideTimer) {
      clearTimeout(lv2HideTimer);
      lv2HideTimer = null;
    }
    if (dom.alertBox) {
      dom.alertBox.classList.remove('show', 'lv2', 'lv3');
    }
    if (dom.stMochi) {
      dom.stMochi.classList.remove('alert');
    }
    stopAlarmLoop();
    alertActiveLevel = 0;
  }

  function dismissAlert(snoozeMs) {
    zeroFocusAlerting = false;
    if (zeroFocusTracker) zeroFocusTracker.reset();
    if (snoozeMs > 0) alertSnoozeUntil = Date.now() + snoozeMs;
    clearAlertUI();
    attnLevel = 0;
    prevAttnLevel = 0;
    if (VF6 && typeof VF6.stopSpeaking === 'function') VF6.stopSpeaking();
    setMood('wink', 2200);
    playSfx('pop');
    showToast(snoozeMs > 0 ? 'Đã tắt chuông 60 giây — Mắt thần vẫn đang canh' : 'Tốt lắm, Mochi thấy bác tài tỉnh rồi!');
  }

  function triggerMiniNudge() {
    if (!dom.stMochi) return;
    dom.stMochi.classList.remove('nudge');
    // Force reflow so rapid consecutive nudges restart CSS animation
    void dom.stMochi.offsetWidth;
    dom.stMochi.classList.add('nudge');
    if (nudgeTimer) clearTimeout(nudgeTimer);
    nudgeTimer = setTimeout(function () {
      nudgeTimer = null;
      if (dom.stMochi) dom.stMochi.classList.remove('nudge');
    }, 1500);
  }

  function startAlarmLoop() {
    stopAlarmLoop();
    alarmCount = 1;
    playSfx('alarm');
    alarmTimer = setInterval(function () {
      if (alertActiveLevel !== 3 || alarmCount >= 4) {
        stopAlarmLoop();
        return;
      }
      alarmCount += 1;
      playSfx('alarm');
    }, 2500);
  }

  function zeroFocusTick() {
    if (talkMode() !== 'auto') {
      zeroFocusAlerting = false;
      if (zeroFocusTracker) zeroFocusTracker.reset();
      return;
    }
    if (!zeroFocusTracker && VF6.talkLogic && VF6.talkLogic.createZeroFocusTracker) {
      zeroFocusTracker = VF6.talkLogic.createZeroFocusTracker(3000);
    }
    if (!zeroFocusTracker) return;
    const running = !!(VF6.attention && typeof VF6.attention.isRunning === 'function' && VF6.attention.isRunning());
    const metrics = VF6.attention && VF6.attention.stats ? VF6.attention.stats.metrics : null;
    const score = metrics && typeof metrics.score === 'number' ? metrics.score : null;
    const snoozed = Date.now() < alertSnoozeUntil;
    if (zeroFocusTracker.update(score, Date.now(), running && !snoozed)) {
      zeroFocusAlerting = true;
      handleAttention({ state: 'drowsy', level: 3, sec: 3 });
    } else if (score !== null && score > 0 && alertActiveLevel === 0) {
      zeroFocusAlerting = false;
    }
  }

  function handleAttention(ev) {
    const data = ev || {};
    const state = data.state || 'off';
    const level = Number(data.level) || 0;
    const now = Date.now();

    if (state === 'off' || state === 'calibrating') {
      clearAlertUI();
      attnLevel = 0;
      prevAttnLevel = 0;
      if (tempMood === 'suspicious' || tempMood === 'angry' || tempMood === 'alert') {
        tempMood = null;
        currentMood = getBaseMood();
        updateMoodChip(currentMood);
      }
      return;
    }

    /* v5 Auto Mắt thần: không cảnh báo/nói ở các mức thường; chỉ phát cảnh
       báo lv3 khi độ tập trung = 0% liên tục 3 giây (zeroFocusWatcher),
       HOẶC ngoại lệ an toàn: buồn ngủ nặng (drowsy mức 3, vd nhắm mắt quá
       lâu) thì cảnh báo ngay, không chờ điểm xuống đúng 0%.
       v6: thang leo thang lơ là 3/5/10s bị Auto chặn (Auto thắng) để không
       xao nhãng; muốn nghe thang lơ là hãy dùng chế độ Mặc định/Thường xuyên. */
    const severeDrowsy = state === 'drowsy' && level >= 3;
    if (talkMode() === 'auto' && !zeroFocusAlerting && !severeDrowsy) {
      if (level <= 0) { attnLevel = 0; prevAttnLevel = 0; setEdgeGlow(0); }
      else { attnLevel = level; prevAttnLevel = Math.max(prevAttnLevel, level); }
      return;
    }

    if (level <= 0) {
      if (prevAttnLevel >= 2) {
        clearAlertUI();
        setMood('proud', 2400);
        if (talkMode() === 'frequent' && now - lastFocusBackSpeakTs >= 30000) {
          lastFocusBackSpeakTs = now;
          say('focusBack', { priority: 2, mood: 'proud', ms: 2400 });
        }
        addXP(1);
      } else if (prevAttnLevel === 1) {
        setEdgeGlow(0);
      }
      attnLevel = 0;
      prevAttnLevel = 0;
      return;
    }

    if (level === 1) {
      if (alertActiveLevel >= 2) {
        clearAlertUI();
      }
      triggerMiniNudge();
      setMood('suspicious', 2200);
      setEdgeGlow(1);
      /* v6 mốc chớp màn hình (mặc định lơ là 3s) */
      if ((state === 'distracted' || state === 'noface') && now - lastFlashTs >= 3000) {
        lastFlashTs = now;
        flashScreen();
        showToast('Bác tài đang lơ là ' + Math.round(Number(data.sec) || 0) + ' giây — nhìn thẳng phía trước nhé!');
      }
      if (attnLevel !== 1 || now - lastLv1PopTs > 5000) {
        lastLv1PopTs = now;
        playSfx('pop');
      }
      attnLevel = 1;
      prevAttnLevel = Math.max(prevAttnLevel, 1);
      return;
    }

    if (level === 2) {
      if (Date.now() < alertSnoozeUntil) { setEdgeGlow(2); attnLevel = 2; prevAttnLevel = 2; return; }
      abortRiddle();
      exerciseToken += 1;
      exerciseRunning = false;
      stopAlarmLoop();

      const isNewBurst = attnLevel < 2 || (now - lastDistractedTickTs > 4500);
      if (isNewBurst || now - lastLv2MoodSwitchTs > 3500) {
        lv2Toggle = (lv2Toggle + 1) % 2;
        currentLv2Mood = lv2Toggle === 0 ? 'suspicious' : 'angry';
        lastLv2MoodSwitchTs = now;

        if (state === 'yawn') {
          currentLv2Text = getLine('yawn');
        } else if (state === 'noface') {
          currentLv2Text = getLine('noface');
          currentLv2Mood = 'suspicious';
        } else if (state === 'drowsy') {
          currentLv2Text = getLine('drowsy');
        } else {
          const repeated = lastDistractedTs > 0 && (now - lastDistractedTs < 120000);
          currentLv2Text = getLine(repeated ? 'distracted2' : 'distracted');
          lastDistractedTs = now;
        }
      }
      lastDistractedTickTs = now;

      setMood(currentLv2Mood, 4200);
      setEdgeGlow(2);
      if (dom.stMochi) dom.stMochi.classList.add('alert');

      alertActiveLevel = 2;
      alertMood = currentLv2Mood;
      if (dom.alertBox) {
        dom.alertBox.classList.remove('lv3');
        dom.alertBox.classList.add('show', 'lv2');
      }
      if (dom.alertText) {
        dom.alertText.textContent = currentLv2Text;
      }

      if (lv2HideTimer) clearTimeout(lv2HideTimer);
      lv2HideTimer = setTimeout(function () {
        lv2HideTimer = null;
        if (alertActiveLevel === 2) {
          if (dom.alertBox) dom.alertBox.classList.remove('show', 'lv2');
          if (dom.stMochi) dom.stMochi.classList.remove('alert');
          setEdgeGlow(0);
          alertActiveLevel = 0;
        }
      }, 4000);

      /* v6 mốc đổ chuông (mặc định lơ là 5s): chuông + giọng nhắc */
      if ((state === 'distracted' || state === 'noface') && now - lastBellTs >= 5000) {
        lastBellTs = now;
        playSfx('alarm');
        flashScreen();
      }
      if (now - lastLv2SpeakTs >= 20000) {
        lastLv2SpeakTs = now;
        playSfx('boing');
        safeSpeak(currentLv2Text, { priority: 3, mood: currentLv2Mood });
      }

      attnLevel = 2;
      prevAttnLevel = 2;
      ensureLoop();
      return;
    }

    if (level >= 3) {
      if (Date.now() < alertSnoozeUntil) { setEdgeGlow(3); attnLevel = 3; prevAttnLevel = 3; return; }
      abortRiddle();
      exerciseToken += 1;
      exerciseRunning = false;
      if (lv2HideTimer) {
        clearTimeout(lv2HideTimer);
        lv2HideTimer = null;
      }

      const isNewEpisode = alertActiveLevel !== 3 || (now - lastLv3EpisodeTs > 10000);
      alertActiveLevel = 3;
      alertMood = 'alert';
      setMood('alert', 12000);
      setEdgeGlow(3);
      if (dom.stMochi) dom.stMochi.classList.add('alert');
      if (dom.alertBox) {
        dom.alertBox.classList.remove('lv2');
        dom.alertBox.classList.add('show', 'lv3');
      }
      if (dom.alertText && alertActiveLevel !== 3) {
        /* Chỉ rút 1 câu cảnh báo nặng cho mỗi đợt, tránh đổi chữ liên tục */
        dom.alertText.textContent = state === 'drowsy'
          ? (getLine('drowsySevere') || 'Bác tài ơi! Tỉnh lại nào!')
          : 'Lơ là quá lâu rồi! Nhìn thẳng phía trước ngay nhé!';
      }

      if (isNewEpisode) {
        lastLv3EpisodeTs = now;
        drowsyLv3Timestamps = drowsyLv3Timestamps.filter(function (ts) {
          return now - ts < 600000;
        });
        drowsyLv3Timestamps.push(now);
        const needRestAdvice = state === 'drowsy' && drowsyLv3Timestamps.length >= 2;

        startAlarmLoop();
        const wakeText = state === 'drowsy' ? (getLine('drowsySevere') || getLine('drowsy') || 'Bác tài ơi! Tỉnh lại nào!') : 'Bác tài ơi, mình đang lơ là quá lâu rồi. Nhìn thẳng phía trước và tập trung lái nhé!';
        const sp = safeSpeak(wakeText, { priority: 3, mood: 'alert' });
        if (needRestAdvice) {
          waitForSpeakFinish(sp, function () { return true; }, 12000).then(function () {
            safeSpeak('Mình tấp vào trạm dừng nghỉ 15 phút, rửa mặt uống nước nha!', {
              priority: 3,
              mood: 'alert'
            });
          });
        }
      }

      attnLevel = 3;
      prevAttnLevel = 3;
      ensureLoop();
    }
  }

  /* ---------------- Settings & Button Handlers ---------------- */
  function syncChatButton() {
    if (!dom.btnChat) return;
    const lv = getState().chatLevel || 'off';
    if (lv !== 'off') {
      prevChatLevel = lv;
      dom.btnChat.classList.add('on');
    } else {
      dom.btnChat.classList.remove('on');
    }
  }

  function persistChatLevel(level) {
    try {
      const raw = localStorage.getItem('vf6_settings');
      let cfg = {};
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          cfg = parsed;
        }
      }
      cfg.chatLevel = level;
      localStorage.setItem('vf6_settings', JSON.stringify(cfg));
    } catch (_) {}
  }

  function handlePet(withParticles) {
    const mood = pickOne(['love', 'laugh', 'tongue', 'shy', 'playful', 'grateful', 'celebrating']) || 'love';
    setMood(mood, 2500);
    playSfx('pop');
    if (withParticles) spawnHearts(7);
    addXP(2);
    say('pet', { priority: 1, mood: mood, ms: 2500 });
  }

  function bindTouchPet(el, allowLongPress) {
    if (!el) return;
    let holdTimer = null;
    let longFired = false;
    let startX = 0;
    let startY = 0;
    let moved = false;
    let activeId = null;

    function clearHold() {
      if (holdTimer) {
        clearTimeout(holdTimer);
        holdTimer = null;
      }
    }

    el.addEventListener('contextmenu', function (e) {
      e.preventDefault();
    });

    el.addEventListener('pointerdown', function (e) {
      if (activeId !== null && activeId !== e.pointerId) return;
      activeId = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      moved = false;
      longFired = false;

      if (allowLongPress) {
        clearHold();
        holdTimer = setTimeout(function () {
          holdTimer = null;
          if (!moved) {
            longFired = true;
            playSfx('pop');
            spawnHearts(5);
            joke();
          }
        }, 600);
      }
    });

    el.addEventListener('pointermove', function (e) {
      if (activeId !== e.pointerId) return;
      if (Math.hypot(e.clientX - startX, e.clientY - startY) > 14) {
        moved = true;
        clearHold();
      }
    });

    function onEnd(e) {
      if (activeId !== e.pointerId) return;
      clearHold();
      activeId = null;
      if (!moved && !longFired) {
        if (el === dom.stMochi) {
          triggerMiniNudge();
          handlePet(true);
        } else {
          handlePet(true);
        }
      }
    }

    el.addEventListener('pointerup', onEnd);
    el.addEventListener('pointercancel', function () {
      activeId = null;
      clearHold();
    });
    el.addEventListener('pointerleave', function () {
      clearHold();
    });
  }

  /* ---------------- Bus Subscriptions ---------------- */
  function bindBus() {
    if (!VF6.bus || typeof VF6.bus.on !== 'function') return;

    VF6.bus.on('engine:start', function () {
      idleSince = Date.now();
      greetingBounceStart = performance.now();
      setMood('happy', 3500);
      scheduleNextChat();
      scheduleNextExercise();
      ensureLoop();
    });

    VF6.bus.on('motion', function (e) {
      if (!e) return;
      if (Math.abs(Number(e.gx) || 0) > 0.25 || Math.abs(Number(e.gy) || 0) > 0.3) {
        lastHarshTs = Date.now();
      }
    });

    VF6.bus.on('drive', function (e) {
      if (!e || !e.type) return;
      const st = getState();
      const now = Date.now();

      if (e.type === 'brake') {
        lastHarshTs = now;
        setMood('shock', 1800);
        playSfx('boing');
        say('brake', { priority: 2, mood: 'shock', ms: 1800 });
      } else if (e.type === 'turn-left' || e.type === 'turn-right') {
        const gx = Number(st.gx) || 0;
        const m = Math.abs(gx) > 0.4 ? 'dizzy' : (e.type === 'turn-left' ? 'lookLeft' : 'lookRight');
        if (Math.abs(gx) > 0.25) lastHarshTs = now;
        setMood(m, 1500);
        if (Math.random() < 0.5 && now - lastTurnSpeakTs > 6000) {
          lastTurnSpeakTs = now;
          say('turn', { priority: 1, mood: m, ms: 1500 });
        }
      } else if (e.type === 'overspeed') {
        setMood('alert', 2500);
        playSfx('alert');
        say('overspeed', { priority: 2, mood: 'alert', ms: 2500 });
      } else if (e.type === 'redlight') {
        const m = Math.random() < 0.5 ? 'sleepy' : 'tongue';
        setMood(m, 3000);
        say('redlight', { priority: 1, mood: m, ms: 3000 });
      } else if (e.type === 'stop') {
        if (Math.random() < 0.3) {
          say('stop', { priority: 1, mood: 'chill', ms: 3000 });
        }
      } else if (e.type === 'long-drive') {
        setMood('alert', 3000);
        const p = say('longDrive', { priority: 2, mood: 'alert', ms: 3000 });
        waitForSpeakFinish(p, function () { return attnLevel < 2; }, 14000).then(function (ok) {
          if (!ok) return;
          return delayMs(500, function () { return attnLevel < 2; }).then(function (ok2) {
            if (ok2) joke();
          });
        });
      } else if (e.type === 'start-moving') {
        idleSince = now;
        if (!tempMood) refreshBaseMood();
      }
    });

    VF6.bus.on('mochi:mood', function (e) {
      if (e && e.mood) setMood(e.mood, e.ms);
    });

    VF6.bus.on('speak:start', function (e) {
      speaking = true;
      if (bubbleHideTimer) {
        clearTimeout(bubbleHideTimer);
        bubbleHideTimer = null;
      }
      if (dom.bubble && e && e.text) {
        dom.bubble.textContent = e.text;
        dom.bubble.classList.add('show');
      }
      if (e && e.mood && MOOD_SET.has(e.mood) && alertActiveLevel < 2) {
        setMood(e.mood, 4500);
      }
      ensureLoop();
    });

    VF6.bus.on('speak:end', function () {
      speaking = false;
      if (bubbleHideTimer) clearTimeout(bubbleHideTimer);
      if (!inRiddleCountdown && dom.bubble) {
        bubbleHideTimer = setTimeout(function () {
          bubbleHideTimer = null;
          if (!speaking && !inRiddleCountdown && dom.bubble) {
            dom.bubble.classList.remove('show');
          }
        }, 1200);
      }
    });

    VF6.bus.on('attention', handleAttention);

    VF6.bus.on('screen', function () {
      ensureLoop();
    });

    VF6.bus.on('chill:fullscreen', function (e) {
      chillFullscreenOpen = Boolean(e && e.open);
      ensureLoop();
    });

    VF6.bus.on('settings', function () {
      syncChatButton();
      scheduleNextChat();
      scheduleNextExercise();
    });

    VF6.bus.on('gps', function (e) {
      if (e && (Number(e.speedKmh) || 0) >= 2) {
        idleSince = Date.now();
      }
    });
  }

  /* ---------------- Initialization ---------------- */
  function registerCanvasSlot(id, el) {
    if (!el) return;
    const ctx = el.getContext('2d');
    if (!ctx) return;
    const slot = { id: id, el: el, ctx: ctx, w: 0, h: 0, dpr: 1, lastDraw: 0 };
    measureSlot(slot);
    slots.push(slot);
    if (resizeObs) resizeObs.observe(el);
  }

  function init() {
    dom.startOverlay = document.getElementById('start-overlay');
    dom.startMochi = document.getElementById('start-mochi');
    dom.stMochi = document.getElementById('st-mochi');
    dom.mochiCanvas = document.getElementById('mochi-canvas');
    dom.alertBox = document.getElementById('mochi-alert');
    dom.alertCanvas = document.getElementById('mochi-alert-canvas');
    dom.alertText = document.getElementById('mochi-alert-text');
    dom.alertAwake = document.getElementById('btn-alert-awake');
    dom.alertSnooze = document.getElementById('btn-alert-snooze');
    dom.bubble = document.getElementById('mochi-bubble');
    dom.moodChip = document.getElementById('mochi-mood-chip');
    dom.edgeGlow = document.getElementById('edge-glow');
    dom.btnJoke = document.getElementById('btn-joke');
    dom.btnRiddle = document.getElementById('btn-riddle');
    dom.btnChat = document.getElementById('btn-chat-toggle');
    dom.btnBrainSync = document.getElementById('btn-brain-sync');

    if (typeof window.ResizeObserver === 'function') {
      resizeObs = new window.ResizeObserver(function (entries) {
        for (let i = 0; i < entries.length; i++) {
          const target = entries[i].target;
          for (let j = 0; j < slots.length; j++) {
            if (slots[j].el === target) measureSlot(slots[j]);
          }
        }
        ensureLoop();
      });
    }

    registerCanvasSlot('start-mochi', dom.startMochi);
    registerCanvasSlot('st-mochi', dom.stMochi);
    registerCanvasSlot('mochi-canvas', dom.mochiCanvas);
    registerCanvasSlot('mochi-alert-canvas', dom.alertCanvas);

    window.addEventListener('resize', function () {
      for (let i = 0; i < slots.length; i++) measureSlot(slots[i]);
      ensureLoop();
    });
    window.addEventListener('orientationchange', function () {
      setTimeout(function () {
        for (let i = 0; i < slots.length; i++) measureSlot(slots[i]);
        ensureLoop();
      }, 150);
    });

    /* Wake rAF immediately when overlays toggle .open / .show */
    if (typeof window.MutationObserver === 'function') {
      classObs = new window.MutationObserver(function () {
        for (let i = 0; i < slots.length; i++) measureSlot(slots[i]);
        ensureLoop();
      });
      if (dom.startOverlay) classObs.observe(dom.startOverlay, { attributes: true, attributeFilter: ['class'] });
      if (dom.alertBox) classObs.observe(dom.alertBox, { attributes: true, attributeFilter: ['class'] });
    }

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else {
        for (let i = 0; i < slots.length; i++) measureSlot(slots[i]);
        ensureLoop();
      }
    });

    /* Petting & long-press interactions */
    bindTouchPet(dom.mochiCanvas, true);
    bindTouchPet(dom.stMochi, false);
    schedulePlayfulAction();

    if (dom.alertAwake) dom.alertAwake.addEventListener('click', function (ev) { ev.stopPropagation(); dismissAlert(0); });
    if (dom.alertSnooze) dom.alertSnooze.addEventListener('click', function (ev) { ev.stopPropagation(); dismissAlert(60000); });

    /* Early dismiss lv3 alert on tap */
    if (dom.alertBox) {
      dom.alertBox.addEventListener('click', function () {
        if (alertActiveLevel === 3 || dom.alertBox.classList.contains('lv3')) {
          clearAlertUI();
          setMood('alert', 1500);
          playSfx('pop');
        }
      });
    }

    /* Action Buttons */
    if (dom.btnJoke) {
      dom.btnJoke.addEventListener('click', function () {
        playSfx('pop');
        joke();
      });
    }
    if (dom.btnRiddle) {
      dom.btnRiddle.addEventListener('click', function () {
        playSfx('pop');
        riddle();
      });
    }
    if (dom.btnChat) {
      dom.btnChat.addEventListener('click', function () {
        /* v5: chạm nút này để xoay vòng 3 chế độ tự nói. */
        if (VF6.v5 && typeof VF6.v5.cycleTalkMode === 'function') {
          playSfx('pop');
          VF6.v5.cycleTalkMode();
          syncChatButton();
          scheduleNextChat();
          scheduleNextExercise();
          return;
        }
        const st = getState();
        const cur = st.chatLevel || 'off';
        if (cur === 'off') {
          st.chatLevel = prevChatLevel || 'medium';
          playSfx('pop');
          showToast('Đã bật trò chuyện tự động (' + st.chatLevel + ')');
        } else {
          prevChatLevel = cur;
          st.chatLevel = 'off';
          exerciseToken += 1;
          exerciseRunning = false;
          clearBrainTimers();
          showToast('Đã tắt trò chuyện tự động');
        }
        persistChatLevel(st.chatLevel);
        syncChatButton();
        if (VF6.bus && typeof VF6.bus.emit === 'function') {
          VF6.bus.emit('settings', { state: st });
        } else {
          scheduleNextChat();
          scheduleNextExercise();
        }
      });
    }
    if (dom.btnBrainSync) {
      dom.btnBrainSync.addEventListener('click', function () {
        setMood('cool', 3000);
        playSfx('chime');
        if (VF6.sync && typeof VF6.sync.prefetchAI === 'function') {
          try {
            const p = VF6.sync.prefetchAI();
            if (p && typeof p.catch === 'function') p.catch(function () {});
          } catch (_) {}
        } else {
          showToast('Chưa kết nối sync AI');
        }
      });
    }

    currentMood = getBaseMood();
    updateMoodChip(currentMood);
    syncChatButton();
    bindBus();

    if (baseMoodTimer) clearInterval(baseMoodTimer);
    baseMoodTimer = setInterval(refreshBaseMood, 15000);
    if (zeroFocusTimer) clearInterval(zeroFocusTimer);
    zeroFocusTimer = setInterval(zeroFocusTick, 250);

    if (getState().started) {
      scheduleNextChat();
      scheduleNextExercise();
    }

    ensureLoop();
  }

  /* Export API immediately */
  VF6.mochi = {
    draw: draw,
    setMood: setMood,
    say: say,
    riddle: riddle,
    joke: joke
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
