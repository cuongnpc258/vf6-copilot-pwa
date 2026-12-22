/* VF6 Copilot v6.1.0 — Đồng hồ full màn hình dọc, cột dọc độ tin cậy/tập
   trung 2 bên linh vật, tiết kiệm pin theo GPS, ảnh vị trí đỗ xe,
   2 hồ sơ tử vi mặc định, phong cách giọng mới.
   Phần thuần ở đầu file test được bằng Node (module.exports). */
(function () {
  'use strict';

  /* ================= Phần thuần (test được) ================= */

  /* Phong cách giọng: kết hợp giọng hệ thống + pitch/rate khác rõ rệt. */
  var VOICE_STYLES = {
    cute:    { label: 'Dễ thương',   pitch: 1.30, rateMul: 1.02 },
    clear:   { label: 'Trong trẻo', pitch: 1.48, rateMul: 1.07 },
    warm:    { label: 'Ấm áp',      pitch: 0.94, rateMul: 0.94 },
    fun:     { label: 'Vui nhộn',   pitch: 1.58, rateMul: 1.13 },
    calm:    { label: 'Điềm đạm',   pitch: 1.00, rateMul: 0.87 },
    natural: { label: 'Tự nhiên',   pitch: 1.08, rateMul: 1.00 },
    soft:    { label: 'Nhẹ nhàng',  pitch: 1.16, rateMul: 0.91 }
  };
  function voiceStyleParams(id) {
    return VOICE_STYLES[id] || VOICE_STYLES.cute;
  }

  /* Tiết kiệm pin: xe chạy (GPS >= 5 km/h xác nhận 3s) -> bật Mắt thần;
     đứng yên (< 2 km/h) liên tục 60s -> tắt; vùng đệm 2–5 km/h reset bộ đếm
     (chống nhiễu GPS bật/tắt chập chờn). Không GPS / tắt thủ công / đang
     cảnh báo buồn ngủ nặng thì không tự tắt. */
  function createEcoController(cfg) {
    var c = Object.assign({ moveKmh: 5, stillKmh: 2, moveConfirmMs: 3000, stillOffMs: 60000 }, cfg || {});
    var moveSince = null;
    var stillSince = null;
    var resting = false;
    return {
      update: function (s) {
        var now = Number(s.now) || 0;
        if (!s.enabled || !s.hasGps || s.manualOff) {
          moveSince = null; stillSince = null;
          return null;
        }
        var speed = Number(s.speedKmh) || 0;
        if (speed >= c.moveKmh) {
          stillSince = null;
          if (s.running) { moveSince = null; resting = false; return null; }
          if (moveSince === null) moveSince = now;
          if (now - moveSince >= c.moveConfirmMs) {
            moveSince = null; resting = false;
            return 'start';
          }
          return null;
        }
        if (speed < c.stillKmh) {
          moveSince = null;
          if (!s.running) { stillSince = null; return null; }
          if (s.severe) { stillSince = null; return null; }
          if (stillSince === null) stillSince = now;
          if (now - stillSince >= c.stillOffMs) {
            stillSince = null; resting = true;
            return 'stop';
          }
          return null;
        }
        /* Vùng đệm 2–5 km/h: chưa kết luận chạy hay dừng */
        moveSince = null; stillSince = null;
        return null;
      },
      isResting: function () { return resting; },
      setResting: function (v) { resting = !!v; },
      reset: function () { moveSince = null; stillSince = null; }
    };
  }

  /* Kích thước ảnh đỗ xe sau nén: cạnh dài tối đa maxPx, giữ tỉ lệ. */
  function photoTargetSize(w, h, maxPx) {
    var max = Number(maxPx) > 0 ? Number(maxPx) : 1280;
    var width = Math.max(1, Math.round(Number(w) || 1));
    var height = Math.max(1, Math.round(Number(h) || 1));
    var scale = Math.min(1, max / Math.max(width, height));
    return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
  }

  /* Hồ sơ tử vi: chỉ điền mặc định 2 người khi CHƯA có hồ sơ nào;
     đã có hồ sơ người dùng sửa/lưu thì giữ nguyên, không ghi đè. */
  var DEFAULT_PROFILES = [
    { id: 'a', name: 'Nguyễn Phan Chí Cường', dob: '1996-08-25', gender: 'Nam' },
    { id: 'b', name: 'Trần Thị Thanh Thoảng', dob: '1998-09-23', gender: 'Nữ' }
  ];
  function normalizeProfiles(raw) {
    if (!raw || !Array.isArray(raw.list)) return null;
    var list = raw.list.filter(function (p) { return p && (p.name || p.dob); }).slice(0, 4)
      .map(function (p, i) {
        return { id: String(p.id || ('p' + i)), name: String(p.name || '').trim(),
          dob: String(p.dob || '').trim(), gender: String(p.gender || '').trim() };
      });
    if (!list.length) return null;
    var active = list.some(function (p) { return p.id === raw.active; }) ? raw.active : list[0].id;
    return { active: active, list: list };
  }
  function resolveProfiles(existingProfiles, existingSingle) {
    var norm = normalizeProfiles(existingProfiles);
    if (norm) return { profiles: norm, seeded: false };
    var single = existingSingle && (String(existingSingle.name || '').trim() || String(existingSingle.dob || '').trim())
      ? { id: 'a', name: String(existingSingle.name || '').trim(),
          dob: String(existingSingle.dob || '').trim(), gender: String(existingSingle.gender || '').trim() }
      : null;
    if (single) return { profiles: { active: 'a', list: [single] }, seeded: false };
    return { profiles: { active: 'a', list: DEFAULT_PROFILES.map(function (p) { return Object.assign({}, p); }) },
      seeded: true };
  }

  /* Giá trị cột dọc 2 bên linh vật */
  function columnValue(running, val) {
    if (!running || typeof val !== 'number' || !isFinite(val)) {
      return { text: '--%', pct: 0, dim: true };
    }
    var pct = Math.max(0, Math.min(100, Math.round(val)));
    return { text: pct + '%', pct: pct, dim: false };
  }

  var PURE = {
    VOICE_STYLES: VOICE_STYLES, voiceStyleParams: voiceStyleParams,
    createEcoController: createEcoController, photoTargetSize: photoTargetSize,
    DEFAULT_PROFILES: DEFAULT_PROFILES, normalizeProfiles: normalizeProfiles,
    resolveProfiles: resolveProfiles, columnValue: columnValue
  };
  if (typeof module !== 'undefined' && module.exports) { module.exports = PURE; return; }

  /* ================= DOM / ứng dụng ================= */
  var VF6 = window.VF6 = window.VF6 || {};
  var LS_PROFILES = 'vf6_profiles';
  var LS_ECO = 'vf6_v6_eco';
  var LS_PHOTO = 'vf6_parking_photo';

  function $(id) { return document.getElementById(id); }
  function readJSON(key, fb) {
    try { var r = localStorage.getItem(key); return r ? JSON.parse(r) : fb; } catch (_) { return fb; }
  }
  function writeJSON(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (_) {} }
  function toast(m) { if (typeof VF6.toast === 'function') VF6.toast(m); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function markDirty() { if (VF6.bus) VF6.bus.emit('settings', {}); }

  /* ---------- Hồ sơ tử vi: seed ngay khi nạp script (trước khi v4 render) ---------- */
  var profileState = resolveProfiles(readJSON(LS_PROFILES, null), readJSON('vf6_profile', null));
  var profiles = profileState.profiles;
  function activeProfile() {
    return profiles.list.filter(function (p) { return p.id === profiles.active; })[0] || profiles.list[0];
  }
  function persistProfiles(syncSingle) {
    writeJSON(LS_PROFILES, profiles);
    if (syncSingle) {
      var a = activeProfile();
      writeJSON('vf6_profile', { name: a.name, dob: a.dob, gender: a.gender });
    }
  }
  persistProfiles(profileState.seeded || !readJSON('vf6_profile', null));

  function renderProfileChips() {
    var wrap = $('v61-profile-chips');
    if (!wrap) return;
    wrap.innerHTML = profiles.list.map(function (p) {
      var short = p.name ? p.name.split(' ').slice(-2).join(' ') : 'Hồ sơ';
      return '<button type="button" class="v61-profile-chip' + (p.id === profiles.active ? ' on' : '') +
        '" data-v61-profile="' + esc(p.id) + '">' + esc(short) +
        (p.gender ? ' · ' + esc(p.gender) : '') + '</button>';
    }).join('');
    wrap.querySelectorAll('[data-v61-profile]').forEach(function (b) {
      b.addEventListener('click', function () { switchProfile(b.getAttribute('data-v61-profile')); });
    });
    var genderSel = $('v61-profile-gender');
    if (genderSel) genderSel.value = activeProfile().gender || '';
  }
  function switchProfile(id) {
    if (!profiles.list.some(function (p) { return p.id === id; })) return;
    profiles.active = id;
    persistProfiles(true);
    var a = activeProfile();
    var nameInput = $('v4-profile-name');
    var dobInput = $('v4-profile-dob');
    if (nameInput) nameInput.value = a.name;
    if (dobInput) dobInput.value = a.dob;
    if (typeof VF6.saveProfile === 'function') VF6.saveProfile({ name: a.name, dob: a.dob, gender: a.gender });
    var tab = document.querySelector('.v4-horo-tab.active');
    if (tab) tab.click();
    renderProfileChips();
    markDirty();
    toast('Đang xem tử vi của ' + (a.name || 'hồ sơ đã chọn'));
  }
  function buildProfiles() {
    var card = document.querySelector('.profile-card');
    if (!card || $('v61-profile-chips')) return;
    var chips = document.createElement('div');
    chips.id = 'v61-profile-chips';
    chips.className = 'v61-profile-chips';
    chips.setAttribute('aria-label', 'Chọn người xem tử vi');
    var firstLabel = card.querySelector('label');
    if (firstLabel) card.insertBefore(chips, firstLabel); else card.appendChild(chips);
    var gWrap = document.createElement('div');
    gWrap.innerHTML =
      '<label for="v61-profile-gender">Giới tính</label>' +
      '<select id="v61-profile-gender" class="v4-select">' +
      '<option value="">Chưa chọn</option><option value="Nam">Nam</option><option value="Nữ">Nữ</option></select>' +
      '<p class="card-subtitle">Chạm tên ở trên để chuyển tử vi giữa 2 người. Sửa tên/ngày sinh/giới tính sẽ lưu cho người đang chọn.</p>';
    card.appendChild(gWrap);
    renderProfileChips();
    var onEdit = function () {
      var a = activeProfile();
      var nameInput = $('v4-profile-name');
      var dobInput = $('v4-profile-dob');
      var genderSel = $('v61-profile-gender');
      if (nameInput) a.name = nameInput.value.trim();
      if (dobInput) a.dob = dobInput.value;
      if (genderSel) a.gender = genderSel.value;
      persistProfiles(true);
      renderProfileChips();
      markDirty();
    };
    ['v4-profile-name', 'v4-profile-dob', 'v61-profile-gender'].forEach(function (id) {
      var el = $(id);
      if (el) { el.addEventListener('input', onEdit); el.addEventListener('change', onEdit); }
    });
    /* Áp hồ sơ đang chọn vào form + tử vi ngay lần đầu */
    var a = activeProfile();
    var nameInput = $('v4-profile-name');
    var dobInput = $('v4-profile-dob');
    if (nameInput && nameInput.value !== a.name) nameInput.value = a.name;
    if (dobInput && dobInput.value !== a.dob) dobInput.value = a.dob;
    var tab = document.querySelector('.v4-horo-tab.active');
    if (tab) tab.click();
  }

  /* ---------- Cột dọc độ tin cậy (trái, xanh dương) / tập trung (phải, xanh lá) ---------- */
  function buildColumns() {
    var stage = document.querySelector('.mochi-stage');
    if (!stage || $('v61-col-confidence')) return;
    function makeCol(id, side, label) {
      var col = document.createElement('div');
      col.id = id;
      col.className = 'v61-col v61-col-' + side;
      col.innerHTML =
        '<span class="v61-col-label">' + label + '</span>' +
        '<span class="v61-col-track"><span class="v61-col-fill"></span></span>' +
        '<span class="v61-col-val">--%</span>';
      stage.appendChild(col);
      return col;
    }
    makeCol('v61-col-confidence', 'left', 'Độ tin cậy Mắt thần');
    makeCol('v61-col-focus', 'right', 'Độ tập trung');
    tickColumns();
  }
  function setColumn(id, v) {
    var col = $(id);
    if (!col) return;
    var val = col.querySelector('.v61-col-val');
    var fill = col.querySelector('.v61-col-fill');
    if (val) val.textContent = v.text;
    if (fill) fill.style.height = v.pct + '%';
    col.classList.toggle('dim', v.dim);
  }
  function tickColumns() {
    var running = !!(VF6.attention && VF6.attention.isRunning && VF6.attention.isRunning());
    var m = (VF6.attention && VF6.attention.stats) ? VF6.attention.stats.metrics : null;
    setColumn('v61-col-confidence', columnValue(running, m ? m.confidence : null));
    setColumn('v61-col-focus', columnValue(running, m ? m.score : null));
  }

  /* ---------- Đồng hồ full màn hình dọc ---------- */
  function clockFull(on) {
    var scr = document.querySelector('[data-screen-id="flip"]');
    document.body.classList.toggle('v61-clock-full', !!on);
    if (on) {
      if (scr && scr.requestFullscreen) {
        try { var p = scr.requestFullscreen(); if (p && p.catch) p.catch(function () {}); } catch (_) {}
      }
      try {
        if (window.screen && screen.orientation && screen.orientation.lock) {
          var lp = screen.orientation.lock('portrait');
          if (lp && lp.catch) lp.catch(function () {});
        }
      } catch (_) {}
    } else if (document.fullscreenElement && document.exitFullscreen) {
      try { document.exitFullscreen(); } catch (_) {}
    }
  }
  function buildClockFull() {
    var actions = document.querySelector('.v4-flip-actions');
    if (actions && !$('v61-clock-full-btn')) {
      var btn = document.createElement('button');
      btn.id = 'v61-clock-full-btn';
      btn.type = 'button';
      btn.className = 'action-btn';
      btn.innerHTML = '<span class="lbl">Toàn màn hình dọc</span>';
      btn.addEventListener('click', function () { clockFull(true); });
      actions.appendChild(btn);
    }
    if (!$('v61-clock-exit')) {
      var exit = document.createElement('button');
      exit.id = 'v61-clock-exit';
      exit.type = 'button';
      exit.textContent = '✕ Thoát toàn màn hình';
      exit.setAttribute('aria-label', 'Thoát toàn màn hình đồng hồ');
      exit.addEventListener('click', function () { clockFull(false); });
      document.body.appendChild(exit);
    }
    document.addEventListener('fullscreenchange', function () {
      if (!document.fullscreenElement) document.body.classList.remove('v61-clock-full');
    });
  }

  /* ---------- Tiết kiệm pin / mát máy theo GPS ---------- */
  var ecoCfg = Object.assign({ enabled: true }, readJSON(LS_ECO, {}) || {});
  var eco = createEcoController();
  var ecoManualOff = false;
  var lastGps = null; /* {speedKmh, at} */
  var lastSevereAt = 0;
  function ecoStatusText() {
    var running = !!(VF6.attention && VF6.attention.isRunning && VF6.attention.isRunning());
    if (!ecoCfg.enabled) return 'Tiết kiệm pin: đang tắt (Mắt thần chạy liên tục khi bạn bật).';
    if (ecoManualOff) return 'Mắt thần tự động: bạn đã tắt thủ công — app không tự bật lại.';
    if (running) return 'Mắt thần tự động: đang canh — xe dừng 1 phút sẽ tự nghỉ tiết kiệm pin.';
    if (eco.isResting()) return 'Mắt thần tự động: đang nghỉ tiết kiệm pin — xe chạy lại sẽ tự bật.';
    return 'Mắt thần tự động: chờ xe di chuyển (bật Mắt thần 1 lần để app tự canh theo GPS).';
  }
  function renderEcoStatus() {
    var text = ecoStatusText();
    var el = $('v61-eco-status');
    if (el) el.textContent = text;
    var panel = $('v61-eco-panel-status');
    if (panel) panel.textContent = text;
  }
  function ecoTick() {
    if (!ecoCfg.enabled) { renderEcoStatus(); return; }
    var now = Date.now();
    var hasGps = !!(lastGps && now - lastGps.at < 20000);
    var running = !!(VF6.attention && VF6.attention.isRunning && VF6.attention.isRunning());
    var action = eco.update({
      enabled: ecoCfg.enabled, hasGps: hasGps, manualOff: ecoManualOff,
      speedKmh: hasGps ? lastGps.speedKmh : 0, now: now, running: running,
      severe: now - lastSevereAt < 10000
    });
    if (action === 'start' && VF6.attention) {
      var prefOn = false;
      try { prefOn = localStorage.getItem('vf6_attn_on') === '1'; } catch (_) {}
      /* Chỉ tự bật khi người dùng đã từng bật Mắt thần (pref còn bật)
         hoặc app vừa cho nghỉ tiết kiệm pin — không tự mở camera bất ngờ. */
      if (prefOn || eco.isResting()) {
        var p = VF6.attention.start({ force: true });
        if (p && p.catch) p.catch(function () {});
        toast('Xe đang chạy — Mắt thần tự bật');
      }
    } else if (action === 'stop' && VF6.attention) {
      VF6.attention.stop({ keepPref: true });
      toast('Xe đã dừng 1 phút — Mắt thần nghỉ tiết kiệm pin');
    }
    renderEcoStatus();
  }
  function buildEco() {
    var group = $('v6-attn-group');
    if (group && !$('v61-eco-on')) {
      var wrap = document.createElement('div');
      wrap.innerHTML =
        '<div class="setting-check v4-inline-check" style="margin-top:14px">' +
        '<label for="v61-eco-on">Tiết kiệm điện &amp; mát máy theo GPS</label>' +
        '<input id="v61-eco-on" type="checkbox"' + (ecoCfg.enabled ? ' checked' : '') + '></div>' +
        '<p class="setting-help">Xe chạy (GPS ≥ 5 km/h) Mắt thần tự bật; xe dừng 1 chỗ 60 giây ' +
        'tự tắt camera cho mát máy, chạy lại tự bật. Bạn tắt Mắt thần thủ công thì app không tự bật lại. ' +
        'Không có GPS thì giữ nguyên như cũ.</p>' +
        '<p id="v61-eco-status" class="v5-status" aria-live="polite"></p>';
      group.appendChild(wrap);
      $('v61-eco-on').addEventListener('change', function () {
        ecoCfg.enabled = this.checked;
        writeJSON(LS_ECO, ecoCfg);
        eco.reset();
        markDirty();
        renderEcoStatus();
      });
    }
    var panel = $('attn-panel');
    if (panel && !$('v61-eco-panel-status')) {
      var st = document.createElement('p');
      st.id = 'v61-eco-panel-status';
      st.className = 'v61-eco-panel-status';
      panel.appendChild(st);
    }
    var eyeBtn = $('btn-eye-toggle');
    if (eyeBtn && !eyeBtn.dataset.v61Eco) {
      eyeBtn.dataset.v61Eco = '1';
      eyeBtn.addEventListener('click', function () {
        var running = !!(VF6.attention && VF6.attention.isRunning && VF6.attention.isRunning());
        if (running) { ecoManualOff = true; eco.setResting(false); }
        else { ecoManualOff = false; eco.setResting(false); }
        window.setTimeout(renderEcoStatus, 300);
      }, true);
    }
    if (VF6.bus) {
      VF6.bus.on('gps', function (p) {
        if (p && typeof p.speedKmh === 'number') {
          lastGps = { speedKmh: p.speedKmh, at: Date.now() };
        }
      });
      VF6.bus.on('attention', function (ev) {
        if (ev && ev.state === 'drowsy' && Number(ev.level) >= 3) lastSevereAt = Date.now();
      });
    }
    window.setInterval(ecoTick, 1000);
    renderEcoStatus();
  }

  /* ---------- Ảnh vị trí đỗ xe ---------- */
  function getPhoto() { return readJSON(LS_PHOTO, null); }
  function renderPhoto() {
    var box = $('v61-park-photo-box');
    if (!box) return;
    var photo = getPhoto();
    var img = $('v61-park-photo-img');
    var meta = $('v61-park-photo-meta');
    var shareBtn = $('v61-park-photo-share');
    var delBtn = $('v61-park-photo-delete');
    if (photo && photo.dataUrl) {
      if (img) { img.src = photo.dataUrl; img.hidden = false; }
      if (meta) meta.textContent = 'Ảnh vị trí đã lưu trên máy này lúc ' +
        new Date(photo.at).toLocaleString('vi-VN') + '. Ảnh chỉ lưu trên máy, không đồng bộ Google Sheet (giới hạn dung lượng).';
      if (shareBtn) shareBtn.hidden = false;
      if (delBtn) delBtn.hidden = false;
    } else {
      if (img) { img.removeAttribute('src'); img.hidden = true; }
      if (meta) meta.textContent = 'Chụp/chọn ảnh chỗ đỗ (biển tầng, cột, mốc nhận diện) để xem lại và chia sẻ. Ảnh nén nhỏ và chỉ lưu trên máy này.';
      if (shareBtn) shareBtn.hidden = true;
      if (delBtn) delBtn.hidden = true;
    }
  }
  function compressPhoto(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        try {
          var size = photoTargetSize(img.naturalWidth, img.naturalHeight, 1280);
          var canvas = document.createElement('canvas');
          canvas.width = size.width; canvas.height = size.height;
          var ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, size.width, size.height);
          var quality = 0.78;
          var dataUrl = canvas.toDataURL('image/jpeg', quality);
          while (dataUrl.length > 900000 && quality > 0.4) {
            quality -= 0.12;
            dataUrl = canvas.toDataURL('image/jpeg', quality);
          }
          URL.revokeObjectURL(url);
          resolve({ dataUrl: dataUrl, width: size.width, height: size.height });
        } catch (e) { URL.revokeObjectURL(url); reject(e); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('image')); };
      img.src = url;
    });
  }
  function sharePhoto() {
    var photo = getPhoto();
    if (!photo || !photo.dataUrl) { toast('Chưa có ảnh vị trí đỗ xe.'); return; }
    var parking = readJSON('vf6_parking', null);
    var link = parking && typeof parking.lat === 'number'
      ? 'https://www.google.com/maps/dir/?api=1&destination=' + parking.lat + ',' + parking.lng : '';
    var text = 'Ảnh + vị trí đỗ xe VF6 của tôi' + (link ? ': ' + link : '');
    fetch(photo.dataUrl).then(function (r) { return r.blob(); }).then(function (blob) {
      var file = new File([blob], 'vi-tri-do-xe-vf6.jpg', { type: 'image/jpeg' });
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        return navigator.share({ title: 'Vị trí đỗ xe VF6', text: text, files: [file] });
      }
      var a = document.createElement('a');
      a.href = photo.dataUrl;
      a.download = 'vi-tri-do-xe-vf6.jpg';
      document.body.appendChild(a);
      a.click();
      a.remove();
      if (navigator.clipboard && link) navigator.clipboard.writeText(text).catch(function () {});
      toast('Đã tải ảnh xuống' + (link ? ' và sao chép link vị trí.' : '.'));
      return null;
    }).catch(function (err) {
      if (err && err.name === 'AbortError') return;
      toast('Chia sẻ ảnh chưa được trên máy này.');
    });
  }
  function buildParkingPhoto() {
    var card = document.querySelector('.parking-card');
    if (!card || $('v61-park-photo-box')) return;
    var box = document.createElement('div');
    box.id = 'v61-park-photo-box';
    box.className = 'v61-park-photo-box';
    box.innerHTML =
      '<img id="v61-park-photo-img" alt="Ảnh vị trí đỗ xe đã lưu" hidden>' +
      '<p id="v61-park-photo-meta" class="card-subtitle"></p>' +
      '<div class="parking-actions">' +
      '<button id="v61-park-photo-add" type="button" class="action-btn"><span class="lbl">Chụp / chọn ảnh vị trí</span></button>' +
      '<button id="v61-park-photo-share" type="button" class="action-btn" hidden><span class="lbl">Chia sẻ ảnh</span></button>' +
      '<button id="v61-park-photo-delete" type="button" class="action-btn" hidden><span class="lbl">Xóa ảnh</span></button>' +
      '</div>' +
      '<input id="v61-park-photo-input" type="file" accept="image/*" hidden>';
    card.appendChild(box);
    var input = $('v61-park-photo-input');
    $('v61-park-photo-add').addEventListener('click', function () { input.click(); });
    input.addEventListener('change', function () {
      var file = input.files && input.files[0];
      input.value = '';
      if (!file) return;
      compressPhoto(file).then(function (res) {
        writeJSON(LS_PHOTO, { dataUrl: res.dataUrl, at: Date.now(), width: res.width, height: res.height });
        renderPhoto();
        toast('Đã lưu ảnh vị trí đỗ xe trên máy này.');
        if (VF6.speak) VF6.speak('Đã lưu ảnh chỗ đỗ rồi nè, lát nữa tìm xe dễ lắm!', { priority: 2, mood: 'grateful' });
      }).catch(function () { toast('Không đọc được ảnh này, thử ảnh khác nhé.'); });
    });
    $('v61-park-photo-share').addEventListener('click', sharePhoto);
    $('v61-park-photo-delete').addEventListener('click', function () {
      try { localStorage.removeItem(LS_PHOTO); } catch (_) {}
      renderPhoto();
      toast('Đã xóa ảnh vị trí đỗ xe.');
    });
    var clearBtn = $('btn-park-clear');
    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        try { localStorage.removeItem(LS_PHOTO); } catch (_) {}
        renderPhoto();
      });
    }
    renderPhoto();
  }

  /* ---------- Phong cách giọng mới + nghe thử từng phong cách ---------- */
  function buildVoiceStyles() {
    var sel = $('set-voice-style');
    if (!sel || sel.dataset.v61) return;
    sel.dataset.v61 = '1';
    var cur = (VF6.state && VF6.state.voiceStyle) || 'cute';
    sel.innerHTML = Object.keys(VOICE_STYLES).map(function (id) {
      return '<option value="' + id + '">' + esc(VOICE_STYLES[id].label) + '</option>';
    }).join('');
    sel.value = VOICE_STYLES[cur] ? cur : 'cute';
    var wrap = document.createElement('div');
    wrap.className = 'v61-voice-chips';
    wrap.setAttribute('aria-label', 'Nghe thử phong cách giọng');
    wrap.innerHTML = Object.keys(VOICE_STYLES).map(function (id) {
      return '<button type="button" class="v61-voice-chip" data-v61-voice="' + id + '">' +
        esc(VOICE_STYLES[id].label) + '</button>';
    }).join('') +
      '<p class="setting-help">Chạm từng phong cách để nghe thử. Phong cách đổi cao độ/tốc độ đọc; ' +
      'giọng gốc vẫn phụ thuộc giọng tiếng Việt iOS cài sẵn trên máy.</p>';
    sel.parentNode.insertBefore(wrap, sel.nextSibling);
    function markChips() {
      var now = (VF6.state && VF6.state.voiceStyle) || 'cute';
      wrap.querySelectorAll('[data-v61-voice]').forEach(function (b) {
        b.classList.toggle('on', b.getAttribute('data-v61-voice') === now);
      });
    }
    wrap.querySelectorAll('[data-v61-voice]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-v61-voice');
        sel.value = id;
        sel.dispatchEvent(new Event('change', { bubbles: true }));
        markChips();
        if (VF6.speak) {
          VF6.speak('Mochi giọng ' + VOICE_STYLES[id].label.toLowerCase() + ' nè bác tài, nghe có khác hẳn không?',
            { priority: 3, mood: 'singing' });
        }
      });
    });
    sel.addEventListener('change', markChips);
    markChips();
  }

  function init() {
    buildColumns();
    buildClockFull();
    buildEco();
    buildParkingPhoto();
    buildProfiles();
    buildVoiceStyles();
    window.setInterval(tickColumns, 600);
    tickColumns();
  }

  VF6.v61 = { version: '6.1.0', pure: PURE, switchProfile: switchProfile };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
