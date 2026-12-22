(function () {
  'use strict';

  const VF6 = window.VF6;
  if (!VF6) {
    console.error('[VF6 Robot] window.VF6 must be loaded before robot.js');
    return;
  }

  // Robot Expression & Animation State
  const robot = {
    mood: 'chill', // chill | happy | shock | dizzy | warning | bored | sleepy | alert
    moodTimer: null,
    isSpeaking: false,
    speakPhase: 0,
    blinkProgress: 0, // 0 = open, 1 = closed
    isBlinking: false,
    nextBlinkAt: Date.now() + 2500,
    pupilX: 0,
    pupilY: 0,
    targetPupilX: 0,
    targetPupilY: 0,
    bouncePhase: 0,
    heartParticles: [],
    lastAntiSleepPrompt: 0,
    activeQuiz: null
  };

  function setMood(newMood, durationMs = 0) {
    robot.mood = newMood;
    clearTimeout(robot.moodTimer);
    if (durationMs > 0) {
      robot.moodTimer = setTimeout(() => {
        robot.mood = 'chill';
      }, durationMs);
    }
  }

  // --- CANVAS RENDERER (60fps, Retina DPI & Orientation Aware) ---
  let canvas = null;
  let ctx = null;
  let cssWidth = 300;
  let cssHeight = 220;

  function resizeCanvas() {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    cssWidth = rect.width;
    cssHeight = rect.height;
    canvas.width = Math.round(cssWidth * dpr);
    canvas.height = Math.round(cssHeight * dpr);
    ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function spawnHearts(count = 5) {
    for (let i = 0; i < count; i++) {
      robot.heartParticles.push({
        x: cssWidth * (0.3 + Math.random() * 0.4),
        y: cssHeight * (0.35 + Math.random() * 0.2),
        vx: (Math.random() - 0.5) * 1.4,
        vy: -1.2 - Math.random() * 1.2,
        alpha: 1,
        size: 10 + Math.random() * 6
      });
    }
  }

  function drawHeart(c, x, y, size, alpha) {
    c.save();
    c.globalAlpha = Math.max(0, alpha);
    c.fillStyle = '#ff5e8e';
    c.beginPath();
    const topCurveHeight = size * 0.3;
    c.moveTo(x, y + topCurveHeight);
    c.bezierCurveTo(x, y, x - size / 2, y, x - size / 2, y + topCurveHeight);
    c.bezierCurveTo(x - size / 2, y + (size + topCurveHeight) / 2, x, y + (size + topCurveHeight) / 1.3, x, y + size);
    c.bezierCurveTo(x, y + (size + topCurveHeight) / 1.3, x + size / 2, y + (size + topCurveHeight) / 2, x + size / 2, y + topCurveHeight);
    c.bezierCurveTo(x + size / 2, y, x, y, x, y + topCurveHeight);
    c.fill();
    c.restore();
  }

  function getPalette(mood) {
    switch (mood) {
      case 'shock':
        return { glow: '#ff4d6d', accent: '#ff758f', visor: '#140b14' };
      case 'warning':
        return { glow: '#ff9f1c', accent: '#ffbf69', visor: '#16110a' };
      case 'dizzy':
        return { glow: '#b5179e', accent: '#f72585', visor: '#130b18' };
      case 'happy':
      case 'alert':
        return { glow: '#00f5d4', accent: '#72efdd', visor: '#091518' };
      case 'bored':
      case 'sleepy':
        return { glow: '#6c757d', accent: '#adb5bd', visor: '#0d1014' };
      default: // chill
        return { glow: '#38bdf8', accent: '#7dd3fc', visor: '#09131d' };
    }
  }

  function drawEye(c, cx, cy, eyeW, eyeH, palette) {
    c.save();
    c.translate(cx, cy);

    if (robot.mood === 'happy') {
      // Cute upturned crescent smile eyes (^ ^)
      c.strokeStyle = palette.glow;
      c.lineWidth = Math.max(4, eyeW * 0.16);
      c.lineCap = 'round';
      c.beginPath();
      c.arc(0, eyeH * 0.15, eyeW * 0.45, Math.PI * 1.12, Math.PI * 1.88);
      c.stroke();
      c.restore();
      return;
    }

    if (robot.mood === 'dizzy') {
      // Spiral dizzy eyes (@ @)
      c.strokeStyle = palette.accent;
      c.lineWidth = Math.max(3, eyeW * 0.11);
      c.lineCap = 'round';
      c.beginPath();
      const maxR = eyeW * 0.45;
      for (let a = 0; a < Math.PI * 4.5; a += 0.25) {
        const r = (a / (Math.PI * 4.5)) * maxR;
        const px = Math.cos(a + robot.bouncePhase * 2) * r;
        const py = Math.sin(a + robot.bouncePhase * 2) * r;
        if (a === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.stroke();
      c.restore();
      return;
    }

    if (robot.mood === 'sleepy' || robot.mood === 'bored') {
      // Half-lidded droopy eyes
      c.fillStyle = palette.glow;
      c.beginPath();
      c.roundRect(-eyeW * 0.5, -eyeH * 0.1, eyeW, eyeH * 0.35, eyeH * 0.18);
      c.fill();
      c.restore();
      return;
    }

    // Standard / Shock / Warning / Alert rounded pixel-vector eye with blink
    const scaleY = robot.mood === 'shock' ? 1.25 : Math.max(0.08, 1 - robot.blinkProgress);
    c.scale(1, scaleY);

    // Outer eye socket glow
    c.fillStyle = palette.glow;
    c.shadowColor = palette.glow;
    c.shadowBlur = 14;
    c.beginPath();
    c.roundRect(-eyeW * 0.5, -eyeH * 0.5, eyeW, eyeH, eyeW * 0.42);
    c.fill();
    c.shadowBlur = 0;

    // Pupil / Specular highlight tracking lateral G-force
    const pOffsetX = robot.pupilX * (eyeW * 0.22);
    const pOffsetY = robot.pupilY * (eyeH * 0.18);

    if (robot.mood === 'shock') {
      // Tiny shocked pupil in center
      c.fillStyle = '#071018';
      c.beginPath();
      c.arc(pOffsetX, pOffsetY, eyeW * 0.16, 0, Math.PI * 2);
      c.fill();
    } else {
      // Cute dual anime/pixel catchlights
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.arc(-eyeW * 0.14 + pOffsetX, -eyeH * 0.18 + pOffsetY, eyeW * 0.17, 0, Math.PI * 2);
      c.fill();

      c.beginPath();
      c.arc(eyeW * 0.16 + pOffsetX, eyeH * 0.14 + pOffsetY, eyeW * 0.08, 0, Math.PI * 2);
      c.fill();
    }

    // Angry/Warning eyebrow slant
    if (robot.mood === 'warning') {
      c.fillStyle = palette.visor;
      c.beginPath();
      c.moveTo(-eyeW * 0.6, -eyeH * 0.55);
      c.lineTo(eyeW * 0.6, -eyeH * 0.2);
      c.lineTo(eyeW * 0.6, -eyeH * 0.65);
      c.closePath();
      c.fill();
    }

    c.restore();
  }

  function drawMouth(c, cx, cy, w, palette) {
    c.save();
    c.translate(cx, cy);
    c.strokeStyle = palette.glow;
    c.fillStyle = palette.glow;
    c.lineWidth = Math.max(3.5, w * 0.12);
    c.lineCap = 'round';

    if (robot.isSpeaking) {
      // Animated talking mouth
      const openH = Math.abs(Math.sin(robot.speakPhase)) * (w * 0.42) + 4;
      c.beginPath();
      c.roundRect(-w * 0.35, -openH * 0.5, w * 0.7, openH, openH * 0.45);
      c.fill();
    } else if (robot.mood === 'shock') {
      // 'O' mouth
      c.beginPath();
      c.arc(0, 2, w * 0.24, 0, Math.PI * 2);
      c.stroke();
    } else if (robot.mood === 'happy' || robot.mood === 'alert') {
      // Wide cat-like 'w' / happy D smile
      c.beginPath();
      c.arc(0, -2, w * 0.36, 0.1 * Math.PI, 0.9 * Math.PI);
      c.fill();
    } else if (robot.mood === 'warning' || robot.mood === 'dizzy') {
      // Wavy mouth
      c.beginPath();
      c.moveTo(-w * 0.35, 2);
      c.quadraticCurveTo(-w * 0.18, -5, 0, 2);
      c.quadraticCurveTo(w * 0.18, 9, w * 0.35, 2);
      c.stroke();
    } else if (robot.mood === 'bored' || robot.mood === 'sleepy') {
      // Flat line
      c.beginPath();
      c.moveTo(-w * 0.25, 2);
      c.lineTo(w * 0.25, 2);
      c.stroke();
    } else {
      // Gentle friendly smile
      c.beginPath();
      c.arc(0, -2, w * 0.3, 0.15 * Math.PI, 0.85 * Math.PI);
      c.stroke();
    }

    c.restore();
  }

  function renderFrame(now) {
    requestAnimationFrame(renderFrame);
    if (!ctx || !canvas) return;

    // Auto-check overspeed / bored state
    if (VF6.state.speedKmh > 80 && robot.mood !== 'warning') {
      setMood('warning', 2000);
    } else if (
      VF6.state.started &&
      VF6.state.stoppedSince &&
      now - VF6.state.stoppedSince > 45000 &&
      robot.mood === 'chill'
    ) {
      setMood('bored', 3000);
    }

    // Natural blinking logic
    if (!robot.isBlinking && now >= robot.nextBlinkAt) {
      robot.isBlinking = true;
    }
    if (robot.isBlinking) {
      robot.blinkProgress += 0.18;
      if (robot.blinkProgress >= 1) {
        robot.blinkProgress = 1;
        robot.isBlinking = false;
        robot.nextBlinkAt = now + 2200 + Math.random() * 3200;
      }
    } else if (robot.blinkProgress > 0) {
      robot.blinkProgress = Math.max(0, robot.blinkProgress - 0.18);
    }

    // Smoothly track lateral gx with pupils
    robot.targetPupilX = Math.max(-1, Math.min(1, VF6.state.gx * 2.2));
    robot.targetPupilY = Math.max(-1, Math.min(1, VF6.state.gy * 1.5));
    robot.pupilX += (robot.targetPupilX - robot.pupilX) * 0.15;
    robot.pupilY += (robot.targetPupilY - robot.pupilY) * 0.15;

    // Idle breathing / speaking mouth phase
    robot.bouncePhase += 0.045;
    if (robot.isSpeaking) {
      robot.speakPhase += 0.34;
    }

    const palette = getPalette(robot.mood);
    ctx.clearRect(0, 0, cssWidth, cssHeight);

    const floatY = Math.sin(robot.bouncePhase) * 3.5;
    const tiltAngle = Math.max(-0.14, Math.min(0.14, VF6.state.gx * 0.25));

    const headW = Math.min(cssWidth * 0.78, cssHeight * 1.15, 290);
    const headH = headW * 0.66;
    const cx = cssWidth * 0.5;
    const cy = cssHeight * 0.52 + floatY;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tiltAngle);

    // Mochi Robot Ears / Antennae
    ctx.fillStyle = palette.glow;
    ctx.beginPath();
    ctx.roundRect(-headW * 0.53, -headH * 0.22, headW * 0.08, headH * 0.44, 8);
    ctx.roundRect(headW * 0.45, -headH * 0.22, headW * 0.08, headH * 0.44, 8);
    ctx.fill();

    // Top Antenna
    ctx.strokeStyle = palette.glow;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -headH * 0.5);
    ctx.lineTo(0, -headH * 0.64);
    ctx.stroke();

    ctx.fillStyle = palette.accent;
    ctx.shadowColor = palette.glow;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(0, -headH * 0.67, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Outer White/Silver Mochi Shell
    const shellGrad = ctx.createLinearGradient(0, -headH * 0.5, 0, headH * 0.5);
    shellGrad.addColorStop(0, '#f8fafc');
    shellGrad.addColorStop(1, '#cbd5e1');
    ctx.fillStyle = shellGrad;
    ctx.beginPath();
    ctx.roundRect(-headW * 0.5, -headH * 0.5, headW, headH, headH * 0.36);
    ctx.fill();

    // Inner Dark OLED Visor Screen
    const pad = headW * 0.075;
    ctx.fillStyle = palette.visor;
    ctx.beginPath();
    ctx.roundRect(
      -headW * 0.5 + pad,
      -headH * 0.5 + pad,
      headW - pad * 2,
      headH - pad * 2,
      headH * 0.28
    );
    ctx.fill();

    // Cute Rosy Cheeks
    ctx.fillStyle = robot.mood === 'happy' ? 'rgba(255, 94, 142, 0.48)' : 'rgba(56, 189, 248, 0.18)';
    ctx.beginPath();
    ctx.ellipse(-headW * 0.28, headH * 0.11, headW * 0.065, headH * 0.04, 0, 0, Math.PI * 2);
    ctx.ellipse(headW * 0.28, headH * 0.11, headW * 0.065, headH * 0.04, 0, 0, Math.PI * 2);
    ctx.fill();

    // Eyes & Mouth
    const eyeSpacing = headW * 0.21;
    const eyeY = -headH * 0.05;
    const eyeW = headW * 0.15;
    const eyeH = headH * 0.26;

    drawEye(ctx, -eyeSpacing, eyeY, eyeW, eyeH, palette);
    drawEye(ctx, eyeSpacing, eyeY, eyeW, eyeH, palette);
    drawMouth(ctx, 0, headH * 0.18, headW * 0.18, palette);

    ctx.restore();

    // Floating heart particles when petted
    for (let i = robot.heartParticles.length - 1; i >= 0; i--) {
      const p = robot.heartParticles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.alpha -= 0.018;
      if (p.alpha <= 0) {
        robot.heartParticles.splice(i, 1);
      } else {
        drawHeart(ctx, p.x, p.y, p.size, p.alpha);
      }
    }
  }

  // --- INTERACTIONS: PETTING & JOKES ---
  function handlePetRobot() {
    setMood('happy', 3200);
    spawnHearts(6);
    VF6.addXP(2);

    const lines = VF6.pack.lines || {};
    const jokes = VF6.pack.jokes || [];

    // 40% chance to tell a short joke, 60% cute pet line
    if (jokes.length > 0 && Math.random() < 0.4) {
      VF6.speak(VF6.pickRandom(jokes), { priority: 2, force: true });
    } else {
      VF6.speak(VF6.pickRandom(lines.pet || ['Hihi, cảm ơn bác tài!']), {
        priority: 2,
        force: true
      });
    }
  }

  // --- ANTI-SLEEP INTERACTIVE QUIZ ---
  function isSleepyHour(date) {
    const h = date.getHours();
    // 13h - 15h (13:00 - 15:59) or 22h - 4h (22:00 - 04:59)
    return (h >= 13 && h <= 15) || h >= 22 || h <= 4;
  }

  function triggerAntiSleepQuiz(manual = false) {
    const quizzes = (VF6.pack && VF6.pack.quizzes) || [];
    if (quizzes.length === 0) return;

    const quiz = VF6.pickRandom(quizzes);
    robot.activeQuiz = quiz;
    robot.lastAntiSleepPrompt = Date.now();

    setMood('alert', 15000);

    const card = document.getElementById('quiz-card');
    const qText = document.getElementById('quiz-question');
    const optA = document.getElementById('quiz-opt-a');
    const optB = document.getElementById('quiz-opt-b');
    const feedback = document.getElementById('quiz-feedback');

    if (qText) qText.textContent = quiz.q;
    if (optA) {
      optA.textContent = `A. ${quiz.a}`;
      optA.disabled = false;
      optA.classList.remove('correct', 'wrong');
    }
    if (optB) {
      optB.textContent = `B. ${quiz.b}`;
      optB.disabled = false;
      optB.classList.remove('correct', 'wrong');
    }
    if (feedback) {
      feedback.textContent = '';
      feedback.classList.add('hidden');
    }
    if (card) {
      card.classList.remove('hidden');
      card.classList.add('visible');
    }

    const introLines = (VF6.pack.lines && VF6.pack.lines.antisleep) || [
      'Tỉnh táo lên bác tài ơi! Trả lời câu đố nhanh với Mochi nào!'
    ];
    const promptSpeech = manual
      ? `Thử thách trí tuệ đây bác tài: ${quiz.q}`
      : `${VF6.pickRandom(introLines)} ${quiz.q}`;

    VF6.speak(promptSpeech, { priority: 3, force: true, rate: 1.08 });
  }

  function answerQuiz(choice) {
    const quiz = robot.activeQuiz;
    if (!quiz) return;

    const card = document.getElementById('quiz-card');
    const optA = document.getElementById('quiz-opt-a');
    const optB = document.getElementById('quiz-opt-b');
    const feedback = document.getElementById('quiz-feedback');

    if (optA) optA.disabled = true;
    if (optB) optB.disabled = true;

    const isCorrect = choice === quiz.correct;
    const chosenBtn = choice === 'a' ? optA : optB;
    const rightBtn = quiz.correct === 'a' ? optA : optB;

    if (chosenBtn) chosenBtn.classList.add(isCorrect ? 'correct' : 'wrong');
    if (!isCorrect && rightBtn) rightBtn.classList.add('correct');

    if (feedback) {
      feedback.textContent = isCorrect
        ? `Chính xác (+20 XP)! ${quiz.explain}`
        : `Chưa chuẩn rồi! ${quiz.explain}`;
      feedback.classList.remove('hidden');
    }

    if (isCorrect) {
      setMood('happy', 4000);
      spawnHearts(8);
      VF6.addXP(20);
      VF6.speak(`Chuẩn không cần chỉnh! Cộng ngay 20 XP! ${quiz.explain}`, {
        priority: 3,
        force: true
      });
    } else {
      setMood('chill', 3000);
      VF6.speak(`Suýt đúng rồi bác ơi! ${quiz.explain}`, {
        priority: 3,
        force: true
      });
    }

    robot.activeQuiz = null;
    setTimeout(() => {
      if (card) {
        card.classList.remove('visible');
        card.classList.add('hidden');
      }
    }, 5200);
  }

  function startAntiSleepMonitor() {
    // Check every 60 seconds
    setInterval(() => {
      if (!VF6.state.started || robot.activeQuiz) return;

      const now = Date.now();
      const driveElapsedMin = VF6.state.driveStartTime
        ? (now - VF6.state.driveStartTime) / 60000
        : 0;
      const sinceLastPromptMin = (now - robot.lastAntiSleepPrompt) / 60000;

      const continuousFatigue = driveElapsedMin >= 60 && sinceLastPromptMin >= 12;
      const circadianFatigue = isSleepyHour(new Date()) && sinceLastPromptMin >= 12;

      if (continuousFatigue || circadianFatigue) {
        setMood('sleepy', 2500);
        setTimeout(() => triggerAntiSleepQuiz(false), 1200);
      }
    }, 60000);
  }

  // --- EVENT SUBSCRIPTIONS ---
  VF6.bus.on('speak:start', () => {
    robot.isSpeaking = true;
  });

  VF6.bus.on('speak:end', () => {
    robot.isSpeaking = false;
  });

  VF6.bus.on('drive:event', (evt) => {
    if (!evt) return;
    if (evt.type === 'brake') setMood('shock', 3000);
    else if (evt.type === 'turn') setMood('dizzy', 3000);
    else if (evt.type === 'overspeed') setMood('warning', 3500);
    else if (evt.type === 'redlight') setMood('bored', 4000);
  });

  VF6.bus.on('antisleep:trigger', (payload) => {
    triggerAntiSleepQuiz(Boolean(payload && payload.manual));
  });

  // --- INIT ---
  document.addEventListener('DOMContentLoaded', () => {
    canvas = document.getElementById('robot-canvas');
    if (canvas) {
      resizeCanvas();
      window.addEventListener('resize', resizeCanvas);
      window.addEventListener('orientationchange', () => setTimeout(resizeCanvas, 150));
      canvas.addEventListener('click', handlePetRobot);
      requestAnimationFrame(renderFrame);
    }

    const btnPet = document.getElementById('btn-robot-pet');
    if (btnPet) btnPet.addEventListener('click', handlePetRobot);

    const btnQuiz = document.getElementById('btn-robot-quiz');
    if (btnQuiz) btnQuiz.addEventListener('click', () => triggerAntiSleepQuiz(true));

    const optA = document.getElementById('quiz-opt-a');
    const optB = document.getElementById('quiz-opt-b');
    if (optA) optA.addEventListener('click', () => answerQuiz('a'));
    if (optB) optB.addEventListener('click', () => answerQuiz('b'));

    const btnSync = document.getElementById('btn-robot-sync');
    if (btnSync) {
      btnSync.addEventListener('click', () => {
        if (VF6.sync && typeof VF6.sync.prefetchAI === 'function') {
          VF6.sync.prefetchAI();
        }
      });
    }

    startAntiSleepMonitor();
  });
})();
