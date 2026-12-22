/**
 * js/visualizer.js
 * Màn 3: Chill & Sóng nhạc (Neon Spectrum, Vinyl Turntable, Synthwave 3D Road)
 * Tối ưu cho Safari iOS (iPhone 12 Pro - Web Audio API & 60fps Retina Canvas)
 */
(function () {
  'use strict';

  const VF6 = (window.VF6 = window.VF6 || {});

  // Tham chiếu DOM
  let canvas, ctx, statusEl, btnMicToggle, modeBtns;

  // Vòng lặp & Retina Canvas
  let rafId = null;
  let lastTime = 0;
  let cssWidth = 0;
  let cssHeight = 0;
  let dpr = 1;

  // Chế độ hiển thị hiện tại: 'neon' | 'vinyl' | 'road'
  let currentMode = 'neon';

  // Web Audio API & Microphone state
  let audioCtx = null;
  let micStream = null;
  let micSource = null;
  let freqData = null;
  let isMicActive = false;

  // Bộ đệm làm mượt cột phổ (40 cột đối xứng)
  const BAR_COUNT = 40;
  const smoothBars = new Float32Array(BAR_COUNT);

  // Trạng thái hoạt ảnh cho Vinyl & Synthwave Road
  let vinylRotation = 0;
  let roadScroll = 0;
  let smoothBass = 0;

  function init() {
    canvas = document.getElementById('viz-canvas');
    statusEl = document.getElementById('viz-status');
    btnMicToggle = document.getElementById('btn-mic-toggle');
    modeBtns = document.querySelectorAll('.viz-mode-btn');

    if (!canvas) return;
    ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });

    // Kiểm tra nếu đã có analyser từ app trước đó
    if (VF6.state && VF6.state.analyser) {
      isMicActive = true;
      freqData = new Uint8Array(VF6.state.analyser.frequencyBinCount);
    }

    bindEvents();
    resizeCanvas();
    updateStatusUI();

    if (VF6.state && VF6.state.activeScreen === 2) {
      startLoop();
    }
  }

  function bindEvents() {
    window.addEventListener('resize', resizeCanvas, { passive: true });
    window.addEventListener('orientationchange', () => setTimeout(resizeCanvas, 120), { passive: true });

    // Chuyển chế độ trực quan: neon | vinyl | road
    modeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.getAttribute('data-mode');
        if (!mode || mode === currentMode) return;

        currentMode = mode;
        modeBtns.forEach((b) => {
          const active = b.getAttribute('data-mode') === currentMode;
          b.classList.toggle('active', active);
          b.setAttribute('aria-pressed', String(active));
        });
      });
    });

    // Bật / tắt Microphone (xin quyền getUserMedia trên Safari iOS)
    if (btnMicToggle) {
      btnMicToggle.addEventListener('click', toggleMicrophone);
    }

    // Lắng nghe chuyển màn hình từ Event Bus
    if (VF6.bus && typeof VF6.bus.on === 'function') {
      VF6.bus.on('screen:change', (payload) => {
        const idx = typeof payload === 'number' ? payload : payload?.index ?? VF6.state?.activeScreen;
        if (idx === 2) {
          resizeCanvas();
          // Đồng bộ lại trạng thái analyser nếu bên ngoài vừa bật mic
          if (VF6.state?.analyser && !freqData) {
            isMicActive = true;
            freqData = new Uint8Array(VF6.state.analyser.frequencyBinCount);
          }
          updateStatusUI();
          startLoop();
        } else {
          stopLoop();
        }
      });
    }
  }

  async function toggleMicrophone() {
    // Nếu đang bật -> Tắt Mic và chuyển về Demo Ambient Beat
    if (isMicActive) {
      stopMicrophone();
      updateStatusUI();
      if (VF6.toast) VF6.toast('Đã tắt Mic — chuyển sang nhịp Ambient Demo');
      return;
    }

    // Xin quyền truy cập Micro trên Safari iOS (bắt buộc trong sự kiện click của user)
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      updateStatusUI('Trình duyệt không hỗ trợ Mic (Chế độ Demo)');
      if (VF6.toast) VF6.toast('Thiết bị không hỗ trợ Micro, đang chạy sóng giả lập.');
      return;
    }

    try {
      updateStatusUI('Đang kết nối Micro...');
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!audioCtx) {
        audioCtx = new AudioContextClass();
      }
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }

      micStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
        video: false,
      });

      micSource = audioCtx.createMediaStreamSource(micStream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.8;
      micSource.connect(analyser);

      VF6.state = VF6.state || {};
      VF6.state.analyser = analyser;

      freqData = new Uint8Array(analyser.frequencyBinCount);
      isMicActive = true;
      updateStatusUI();

      if (VF6.toast) VF6.toast('🎙️ Đã bật Mic bắt nhạc loa xe VF6!');
    } catch (err) {
      isMicActive = false;
      updateStatusUI('Chưa cấp quyền Mic • Demo Beat');
      if (VF6.toast) {
        VF6.toast('Không thể truy cập Mic (đã từ chối hoặc bị khóa). Đang chạy Demo Beat.');
      }
    }
  }

  function stopMicrophone() {
    isMicActive = false;
    if (micStream) {
      micStream.getTracks().forEach((t) => t.stop());
      micStream = null;
    }
    if (micSource) {
      try {
        micSource.disconnect();
      } catch (_) {}
      micSource = null;
    }
    if (VF6.state) {
      VF6.state.analyser = null;
    }
    freqData = null;
  }

  function updateStatusUI(customText) {
    if (btnMicToggle) {
      btnMicToggle.classList.toggle('active', isMicActive);
      btnMicToggle.setAttribute('aria-pressed', String(isMicActive));
    }

    if (!statusEl) return;
    if (customText) {
      statusEl.textContent = customText;
      return;
    }

    if (isMicActive && VF6.state?.analyser) {
      statusEl.textContent = 'LIVE MIC • Đang bắt nhịp loa xe';
      statusEl.style.color = '#00f5d4';
    } else {
      statusEl.textContent = 'DEMO MODE • Sóng nhạc Ambient';
      statusEl.style.color = '#ff70a6';
    }
  }

  function resizeCanvas() {
    if (!canvas || !ctx) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    dpr = Math.min(window.devicePixelRatio || 1, 3);
    cssWidth = rect.width;
    cssHeight = rect.height;

    canvas.width = Math.round(cssWidth * dpr);
    canvas.height = Math.round(cssHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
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

  /**
   * Lấy dữ liệu tần số thực từ Mic hoặc sinh sóng nhịp Ambient mượt mà khi Demo
   */
  function sampleAudioBands(now) {
    const analyser = VF6.state?.analyser;
    let bassSum = 0;

    if (isMicActive && analyser) {
      if (!freqData || freqData.length !== analyser.frequencyBinCount) {
        freqData = new Uint8Array(analyser.frequencyBinCount);
      }
      analyser.getByteFrequencyData(freqData);

      // Map 40 cột từ dải thấp đến trung-cao (bỏ qua siêu cao ít năng lượng)
      const usableBins = Math.min(freqData.length, 96);
      for (let i = 0; i < BAR_COUNT; i++) {
        const binIdx = Math.floor((i / BAR_COUNT) * usableBins);
        const raw = freqData[binIdx] / 255;
        smoothBars[i] += (raw - smoothBars[i]) * 0.32;
        if (i < 6) bassSum += smoothBars[i];
      }
    } else {
      // Sinh sóng nhịp Ambient Synthwave/Chill ~118 BPM mượt mà
      const t = now * 0.001;
      const beatPhase = (t * 1.96) % 1; // ~118 BPM
      const kickPulse = Math.pow(Math.max(0, 1 - beatPhase * 2.6), 2.2);

      for (let i = 0; i < BAR_COUNT; i++) {
        const norm = i / BAR_COUNT;
        const bassWeight = Math.exp(-norm * 3.8) * kickPulse * 0.85;
        const melodyWave =
          (Math.sin(t * 2.4 + i * 0.35) * 0.5 + 0.5) *
          (Math.cos(t * 1.3 - i * 0.22) * 0.5 + 0.5) *
          (0.25 + 0.45 * Math.sin(norm * Math.PI));
        const target = Math.min(1, 0.08 + bassWeight + melodyWave * 0.65);

        smoothBars[i] += (target - smoothBars[i]) * 0.22;
        if (i < 6) bassSum += smoothBars[i];
      }
    }

    const rawBass = bassSum / 6;
    smoothBass += (rawBass - smoothBass) * 0.28;
    return smoothBass;
  }

  function loop(now) {
    // Chỉ render khi đang ở Màn 3 để giữ máy mát và tiết kiệm pin iPhone 12 Pro
    if (!VF6.state || VF6.state.activeScreen !== 2) {
      stopLoop();
      return;
    }

    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    const bass = sampleAudioBands(now);

    if (currentMode === 'neon') {
      renderNeonSpectrum(now, bass);
    } else if (currentMode === 'vinyl') {
      renderVinylTurntable(dt, bass);
    } else {
      renderSynthwaveRoad(dt, now, bass);
    }

    rafId = requestAnimationFrame(loop);
  }

  // =========================================================================
  // CHẾ ĐỘ 1: NEON SPECTRUM (40 cột đối xứng + glow cyan/magenta)
  // =========================================================================
  function renderNeonSpectrum(now, bass) {
    // Nền tối sâu có độ sâu trường ảnh
    const bgGrad = ctx.createRadialGradient(
      cssWidth * 0.5,
      cssHeight * 0.5,
      10,
      cssWidth * 0.5,
      cssHeight * 0.5,
      Math.max(cssWidth, cssHeight) * 0.75
    );
    bgGrad.addColorStop(0, '#120b29');
    bgGrad.addColorStop(1, '#06070d');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, cssWidth, cssHeight);

    const centerX = cssWidth * 0.5;
    const centerY = cssHeight * 0.52;
    const halfCols = BAR_COUNT; // 40 cột mỗi bên -> đối xứng từ tâm ra 2 phía
    const maxSpan = cssWidth * 0.46;
    const slotW = maxSpan / halfCols;
    const barW = Math.max(2, slotW * 0.62);
    const maxBarH = cssHeight * 0.36;

    // Đường chân trời phát sáng ở trục giữa
    ctx.save();
    ctx.strokeStyle = `rgba(0, 245, 212, ${0.25 + bass * 0.45})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(centerX - maxSpan - 8, centerY);
    ctx.lineTo(centerX + maxSpan + 8, centerY);
    ctx.stroke();

    // Bật glow nhẹ tối ưu hiệu năng cho Retina GPU
    ctx.shadowBlur = 12 + bass * 10;

    for (let i = 0; i < halfCols; i++) {
      const val = smoothBars[i];
      const barH = Math.max(4, val * maxBarH);
      const ratio = i / halfCols;

      // Chuyển sắc từ Cyan (#00f5d4) ở tâm (bass) sang Magenta (#ff2a85) ở rìa (treble)
      const r = Math.round(0 + ratio * 255);
      const g = Math.round(245 * (1 - ratio * 0.82));
      const b = Math.round(212 - ratio * 75);
      const color = `rgb(${r}, ${g}, ${b})`;

      ctx.fillStyle = color;
      ctx.shadowColor = color;

      const offsetX = i * slotW + slotW * 0.5;

      // Cột bên phải tâm (đối xứng trên - dưới)
      drawRoundedBar(centerX + offsetX - barW * 0.5, centerY - barH, barW, barH * 2, barW * 0.5);
      // Cột bên trái tâm (đối xứng trên - dưới)
      drawRoundedBar(centerX - offsetX - barW * 0.5, centerY - barH, barW, barH * 2, barW * 0.5);
    }

    ctx.restore();
  }

  function drawRoundedBar(x, y, w, h, radius) {
    const r = Math.min(radius, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill();
  }

  // =========================================================================
  // CHẾ ĐỘ 2: VINYL TURNTABLE (Đĩa than xoay mượt + rung tâm bass + kim đĩa)
  // =========================================================================
  function renderVinylTurntable(dt, bass) {
    ctx.fillStyle = '#090a10';
    ctx.fillRect(0, 0, cssWidth, cssHeight);

    const cx = cssWidth * 0.46;
    const cy = cssHeight * 0.52;
    const baseRadius = Math.min(cssWidth * 0.36, cssHeight * 0.38, 155);
    const pulseRadius = baseRadius + bass * 6;

    // Tốc độ xoay đĩa tăng nhẹ khi bass dồn dập (33 1/3 RPM base)
    vinylRotation = (vinylRotation + dt * (1.85 + bass * 0.9)) % (Math.PI * 2);

    ctx.save();
    // Hào quang neon quanh viền mâm đĩa
    const halo = ctx.createRadialGradient(cx, cy, baseRadius * 0.85, cx, cy, pulseRadius + 24);
    halo.addColorStop(0, 'rgba(0, 245, 212, 0.25)');
    halo.addColorStop(0.6, 'rgba(255, 42, 133, 0.16)');
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, pulseRadius + 24, 0, Math.PI * 2);
    ctx.fill();

    // Xoay đĩa than
    ctx.translate(cx, cy);
    ctx.rotate(vinylRotation);

    // Thân đĩa Vinyl đen bóng
    ctx.beginPath();
    ctx.arc(0, 0, baseRadius, 0, Math.PI * 2);
    ctx.fillStyle = '#12131a';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(0, 245, 212, 0.45)';
    ctx.stroke();

    // Các rãnh đĩa đồng tâm
    ctx.lineWidth = 1;
    for (let r = baseRadius * 0.42; r < baseRadius * 0.94; r += 6) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.strokeStyle = r % 12 === 0 ? 'rgba(255, 255, 255, 0.08)' : 'rgba(255, 255, 255, 0.03)';
      ctx.stroke();
    }

    // Ánh phản quang chữ V xoay theo đĩa (Anisotropic vinyl sheen)
    const sheenGrad = ctx.createLinearGradient(-baseRadius, -baseRadius, baseRadius, baseRadius);
    sheenGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    sheenGrad.addColorStop(0.48, 'rgba(255, 255, 255, 0.09)');
    sheenGrad.addColorStop(0.52, 'rgba(0, 245, 212, 0.12)');
    sheenGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sheenGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, baseRadius * 0.96, -0.35, 0.35);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, baseRadius * 0.96, Math.PI - 0.35, Math.PI + 0.35);
    ctx.closePath();
    ctx.fill();

    // Nhãn tâm đĩa (Label) đập nhịp theo Bass
    const labelRadius = baseRadius * (0.32 + bass * 0.045);
    const labelGrad = ctx.createLinearGradient(-labelRadius, -labelRadius, labelRadius, labelRadius);
    labelGrad.addColorStop(0, '#ff2a85');
    labelGrad.addColorStop(1, '#00f5d4');

    ctx.beginPath();
    ctx.arc(0, 0, labelRadius, 0, Math.PI * 2);
    ctx.fillStyle = labelGrad;
    ctx.fill();

    // Chữ nhỏ trên nhãn đĩa để thấy rõ chuyển động xoay
    ctx.fillStyle = '#090a10';
    ctx.font = '700 9px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('VF6 CHILL', 0, -labelRadius * 0.45);
    ctx.fillText('STEREO 33⅓', 0, labelRadius * 0.58);

    // Trục kim loại ở chính giữa
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = '#e2e8f0';
    ctx.fill();
    ctx.restore();

    // Vẽ cần kim đĩa than (Tonearm) ở góc trên bên phải
    ctx.save();
    const pivotX = cx + baseRadius * 1.12;
    const pivotY = cy - baseRadius * 0.78;
    const armAngle = 0.42 + bass * 0.025; // Kim nhún nhẹ theo bass

    // Đế trụ kim
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, 14, 0, Math.PI * 2);
    ctx.fillStyle = '#1e2230';
    ctx.fill();
    ctx.strokeStyle = '#00f5d4';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Thân cần kim
    ctx.translate(pivotX, pivotY);
    ctx.rotate(armAngle);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, baseRadius * 1.05);
    ctx.lineTo(-14, baseRadius * 1.22);
    ctx.stroke();

    // Đầu kim phát sáng neon
    ctx.fillStyle = '#ff2a85';
    ctx.fillRect(-19, baseRadius * 1.18, 9, 14);
    ctx.restore();
  }

  // =========================================================================
  // CHẾ ĐỘ 3: SYNTHWAVE 3D ROAD (Chạy theo speedKmh, slopePct & gx)
  // =========================================================================
  function renderSynthwaveRoad(dt, now, bass) {
    const state = VF6.state || {};
    const speedKmh = state.speedKmh || 0;
    const slopePct = state.slopePct || 0; // Độ dốc đường (%)
    const gx = state.gx || 0;             // Lực G ngang khi ôm cua

    // Tốc độ cuộn lưới đường tỷ lệ với vận tốc xe (vẫn trôi nhẹ nếu xe dừng)
    const speedFactor = 0.35 + (speedKmh / 60) * 2.4;
    roadScroll = (roadScroll + dt * speedFactor) % 1;

    // Chân trời dịch chuyển nhẹ theo độ dốc slopePct (lên dốc -> chân trời nâng cao)
    const slopeOffset = Math.max(-28, Math.min(28, slopePct * 2.2));
    const horizonY = cssHeight * 0.44 - slopeOffset;

    // Độ lệch tâm đường khi ôm cua (gx)
    const curveShift = Math.max(-cssWidth * 0.24, Math.min(cssWidth * 0.24, -gx * cssWidth * 0.32));
    const vanishX = cssWidth * 0.5 + curveShift;

    // 1. Bầu trời đêm Synthwave
    const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
    skyGrad.addColorStop(0, '#070514');
    skyGrad.addColorStop(0.65, '#1d0b38');
    skyGrad.addColorStop(1, '#4a1259');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, cssWidth, horizonY + 2);

    // 2. Mặt trời Retro nhấp nháy theo Bass
    const sunRadius = Math.min(cssWidth, cssHeight) * (0.19 + bass * 0.032);
    const sunX = cssWidth * 0.5 + curveShift * 0.45;
    const sunY = horizonY - sunRadius * 0.22;

    ctx.save();
    const sunGrad = ctx.createLinearGradient(0, sunY - sunRadius, 0, horizonY);
    sunGrad.addColorStop(0, '#ffe600');
    sunGrad.addColorStop(0.55, '#ff5e00');
    sunGrad.addColorStop(1, '#ff007f');

    ctx.beginPath();
    ctx.arc(sunX, sunY, sunRadius, 0, Math.PI * 2);
    ctx.fillStyle = sunGrad;
    ctx.shadowColor = 'rgba(255, 0, 127, 0.65)';
    ctx.shadowBlur = 18 + bass * 14;
    ctx.fill();

    // Các sọc cắt ngang mặt trời kiểu thập niên 80
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#2d0c44';
    for (let i = 1; i <= 5; i++) {
      const stripeY = sunY + (i / 6) * sunRadius * 0.92;
      const stripeH = 1.5 + i * 0.85;
      ctx.fillRect(sunX - sunRadius, stripeY, sunRadius * 2, stripeH);
    }
    ctx.restore();

    // 3. Mặt đất 3D Perspective
    const groundGrad = ctx.createLinearGradient(0, horizonY, 0, cssHeight);
    groundGrad.addColorStop(0, '#140826');
    groundGrad.addColorStop(1, '#05060c');
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, horizonY, cssWidth, cssHeight - horizonY);

    // Vẽ đường chân trời phát sáng
    ctx.strokeStyle = '#ff2a85';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    ctx.lineTo(cssWidth, horizonY);
    ctx.stroke();

    // 4. Lưới dọc hội tụ về điểm tụ (với độ cong nhẹ theo gx)
    const groundH = cssHeight - horizonY;
    const gridCols = 12;
    ctx.strokeStyle = 'rgba(0, 245, 212, 0.38)';
    ctx.lineWidth = 1.2;

    for (let i = -gridCols; i <= gridCols; i++) {
      const bottomX = cssWidth * 0.5 + (i / gridCols) * cssWidth * 1.45;
      const topX = vanishX + (i / gridCols) * cssWidth * 0.08;
      const ctrlX = (topX + bottomX) * 0.5 - curveShift * 0.35;
      const ctrlY = horizonY + groundH * 0.45;

      ctx.beginPath();
      ctx.moveTo(topX, horizonY);
      ctx.quadraticCurveTo(ctrlX, ctrlY, bottomX, cssHeight);
      ctx.stroke();
    }

    // Vẽ mặt đường chính giữa đậm nét hơn (2 làn đường cao tốc)
    ctx.strokeStyle = '#00f5d4';
    ctx.lineWidth = 2.4;
    [-1, 1].forEach((side) => {
      const bottomX = cssWidth * 0.5 + side * cssWidth * 0.28;
      const topX = vanishX + side * cssWidth * 0.022;
      const ctrlX = (topX + bottomX) * 0.5 - curveShift * 0.35;
      const ctrlY = horizonY + groundH * 0.45;

      ctx.beginPath();
      ctx.moveTo(topX, horizonY);
      ctx.quadraticCurveTo(ctrlX, ctrlY, bottomX, cssHeight);
      ctx.stroke();
    });

    // 5. Các vạch ngang phối cảnh 3D (z^2 perspective) cuộn theo tốc độ xe
    const rowCount = 12;
    ctx.strokeStyle = `rgba(255, 42, 133, ${0.42 + bass * 0.35})`;
    ctx.lineWidth = 1.5;

    for (let i = 0; i < rowCount; i++) {
      const progress = (i + roadScroll) / rowCount;
      // Hàm mũ tạo hiệu ứng càng gần mắt càng chạy nhanh và giãn rộng
      const persp = Math.pow(progress, 2.35);
      const y = horizonY + persp * groundH;

      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(cssWidth, y);
      ctx.stroke();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
