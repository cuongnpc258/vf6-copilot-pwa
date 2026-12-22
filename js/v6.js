/* VF6 Copilot v6.0.0 — Đăng nhập passcode 1 lần (chỉ lưu hash), đồng bộ
   tự động offline/online, Mắt thần 2 chế độ, độ tin cậy, theme đồng hồ,
   chọn giọng. Phần thuần ở đầu file test được bằng Node. */
(function () {
  'use strict';

  /* ================= Phần thuần (test được) ================= */
  var CLOCK_THEMES = [
    { id: 'flip-classic', label: 'Flip cổ điển', kind: 'flip' },
    { id: 'flip-neon', label: 'Flip neon', kind: 'flip' },
    { id: 'flip-pink', label: 'Flip hồng cute', kind: 'flip' },
    { id: 'led-green', label: 'LED xanh lá', kind: 'led' },
    { id: 'led-amber', label: 'LED hổ phách', kind: 'led' },
    { id: 'led-rainbow', label: 'LED cầu vồng vui nhộn', kind: 'led' },
    { id: 'flip-galaxy', label: 'Thiên hà tím', kind: 'flip' },
    { id: 'led-aurora', label: 'Cực quang Bắc', kind: 'led' },
    { id: 'led-ocean', label: 'Đại dương sâu', kind: 'led' },
    { id: 'flip-rocket', label: 'Tên lửa nhí', kind: 'flip' },
    { id: 'led-candy', label: 'Kẹo ngọt pastel', kind: 'led' },
    { id: 'flip-comic', label: 'Truyện tranh Pop', kind: 'flip' },
    { id: 'led-arcade', label: 'Arcade 8-bit', kind: 'led' },
    { id: 'flip-minimal', label: 'Tối giản Pro', kind: 'flip' },
    { id: 'led-carbon', label: 'Carbon thể thao', kind: 'led' },
    { id: 'flip-royal', label: 'Hoàng gia vàng', kind: 'flip' },
    { id: 'led-crystal', label: 'Pha lê băng', kind: 'led' },
    { id: 'flip-sakura', label: 'Sakura Nhật', kind: 'flip' }
  ];
  var LEGACY_SCREEN_MAP = { daily: 'today', horoscope: 'today' };
  var SCREEN_IDS = ['mochi', 'trip', 'chill', 'today', 'led', 'flip', 'settings'];

  function mapScreenId(id) { return LEGACY_SCREEN_MAP[id] || id; }
  function normalizeOrder(raw) {
    var order = [];
    (Array.isArray(raw) ? raw : []).forEach(function (rawId) {
      var id = mapScreenId(rawId);
      if (SCREEN_IDS.indexOf(id) >= 0 && order.indexOf(id) === -1) order.push(id);
    });
    SCREEN_IDS.forEach(function (id) { if (order.indexOf(id) === -1) order.push(id); });
    return order;
  }

  function normalizeAttn(raw) {
    var d = { focusOn: true, drowsyOn: true, flashSec: 3, bellSec: 5, strongSec: 10,
      focusSens: 'medium', drowsySens: 'medium' };
    if (raw && typeof raw === 'object') {
      d.focusOn = raw.focusOn !== false;
      d.drowsyOn = raw.drowsyOn !== false;
      ['flashSec', 'bellSec', 'strongSec'].forEach(function (k) {
        var v = Number(raw[k]);
        if (isFinite(v) && v > 0) d[k] = Math.min(60, Math.max(1, Math.round(v)));
      });
      if (['low', 'medium', 'high'].indexOf(raw.focusSens) >= 0) d.focusSens = raw.focusSens;
      if (['low', 'medium', 'high'].indexOf(raw.drowsySens) >= 0) d.drowsySens = raw.drowsySens;
    }
    if (d.bellSec < d.flashSec) d.bellSec = d.flashSec;
    if (d.strongSec < d.bellSec) d.strongSec = d.bellSec;
    return d;
  }
  /* 0 = chưa cảnh báo, 1 = chớp, 2 = chuông, 3 = mạnh */
  function focusLevelFor(sec, cfg) {
    var c = normalizeAttn(cfg);
    var s = Number(sec) || 0;
    if (s >= c.strongSec) return 3;
    if (s >= c.bellSec) return 2;
    if (s >= c.flashSec) return 1;
    return 0;
  }

  function isValidHash(h) { return typeof h === 'string' && /^[a-f0-9]{64}$/.test(h); }
  function authFromStorage(raw) {
    try {
      var a = typeof raw === 'string' ? JSON.parse(raw) : raw;
      return (a && isValidHash(a.hash)) ? { hash: a.hash, loginAt: a.loginAt || '' } : null;
    } catch (_) { return null; }
  }

  /* Chống đồng bộ dồn dập: chỉ chạy khi đã qua khoảng tối thiểu. */
  function shouldRun(lastAt, now, minGapMs) {
    if (!lastAt) return true;
    return (Number(now) || 0) - (Number(lastAt) || 0) >= (Number(minGapMs) || 0);
  }

  function parkingLinks(lat, lng) {
    var la = Number(lat), ln = Number(lng);
    if (!isFinite(la) || !isFinite(ln)) return null;
    return {
      waze: 'https://waze.com/ul?ll=' + la + ',' + ln + '&navigate=yes',
      gmaps: 'https://www.google.com/maps/dir/?api=1&destination=' + la + ',' + ln
    };
  }

  function normalizeClockTheme(id) {
    for (var i = 0; i < CLOCK_THEMES.length; i++) {
      if (CLOCK_THEMES[i].id === id) return CLOCK_THEMES[i];
    }
    return CLOCK_THEMES[0];
  }

  var PURE = {
    CLOCK_THEMES: CLOCK_THEMES, SCREEN_IDS: SCREEN_IDS,
    mapScreenId: mapScreenId, normalizeOrder: normalizeOrder,
    normalizeAttn: normalizeAttn, focusLevelFor: focusLevelFor,
    isValidHash: isValidHash, authFromStorage: authFromStorage,
    shouldRun: shouldRun, parkingLinks: parkingLinks,
    normalizeClockTheme: normalizeClockTheme
  };
  if (typeof module !== 'undefined' && module.exports) { module.exports = PURE; return; }

  /* ================= DOM / ứng dụng ================= */
  var VF6 = window.VF6 = window.VF6 || {};
  var LS_AUTH = 'vf6_v6_auth';
  var LS_ATTN = 'vf6_v6_attn';
  var LS_CLOCK = 'vf6_v6_clock';
  var LS_META = 'vf6_v6_syncmeta';
  var PUSH_DEBOUNCE_MS = 45000;
  var AI_MIN_GAP_MS = 15 * 60 * 1000;
  var PULL_MIN_GAP_MS = 10 * 60 * 1000;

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

  var auth = authFromStorage(readJSON(LS_AUTH, null));
  var meta = Object.assign({ dirty: false, lastPushAt: 0, lastPullAt: 0, lastAiAt: 0, snapshot: '' },
    readJSON(LS_META, {}) || {});
  var pushTimer = null;
  var syncing = false;

  function saveMeta() { writeJSON(LS_META, meta); }
  function gasUrl() {
    return (VF6.sync && VF6.sync.getGasUrl) ? VF6.sync.getGasUrl() : '';
  }
  function snapshot() {
    if (!VF6.v5 || !VF6.v5.collectSettings) return '';
    var c = VF6.v5.collectSettings();
    delete c._v5;
    return JSON.stringify(c);
  }

  /* ---------- Đăng nhập / đồng bộ cài đặt ---------- */
  function setAuthStatus(m) { var el = $('v6-auth-status'); if (el) el.textContent = m; }
  function renderAuth() {
    var box = $('v6-auth-box');
    if (!box) return;
    if (auth) {
      box.innerHTML =
        '<p class="setting-help">Đã đăng nhập trên máy này — mở app là tự vào lại, ' +
        'cài đặt/menu/vị trí đỗ xe tự đồng bộ lên Google Sheet khi có mạng.</p>' +
        '<div class="v5-sync-row">' +
        '<button type="button" id="v6-sync-now" class="btn-primary">Đồng bộ ngay</button>' +
        '<button type="button" id="v6-logout" class="btn-secondary">Đăng xuất</button></div>' +
        '<p id="v6-auth-status" class="v5-status" aria-live="polite"></p>';
      $('v6-logout').addEventListener('click', logout);
      $('v6-sync-now').addEventListener('click', function () {
        setAuthStatus('Đang đồng bộ…');
        pushSettings(true).then(function (ok) {
          setAuthStatus(ok ? 'Đã đồng bộ lên Google Sheet.' :
            (navigator.onLine ? 'Chưa đồng bộ được, sẽ tự thử lại khi có mạng.' : 'Đang offline — có mạng app tự đồng bộ.'));
        });
      });
    } else {
      box.innerHTML =
        '<p class="setting-help">Nhập passcode 1 lần duy nhất: app lưu bản băm (hash) trên máy, ' +
        'lần sau tự đăng nhập lại và tự khôi phục/lưu cài đặt lên Google Sheet. ' +
        'Chỉ khi bấm Đăng xuất mới phải nhập lại. Passcode gốc không được lưu hay gửi đi.</p>' +
        '<input id="v6-passcode" type="password" inputmode="numeric" autocomplete="off" ' +
        'placeholder="Nhập passcode của bạn" aria-label="Passcode đăng nhập" class="v6-input">' +
        '<button type="button" id="v6-login" class="btn-primary v5-wide">Đăng nhập</button>' +
        '<p id="v6-auth-status" class="v5-status" aria-live="polite"></p>';
      $('v6-login').addEventListener('click', function () {
        var input = $('v6-passcode');
        login(input ? input.value.trim() : '');
      });
      var inp = $('v6-passcode');
      if (inp) inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') login(inp.value.trim()); });
    }
  }

  function login(passcode) {
    if (!passcode) { setAuthStatus('Hãy nhập passcode của bạn trước nhé.'); return; }
    if (!VF6.v5 || !VF6.v5.sha256Hex) { setAuthStatus('App chưa sẵn sàng, thử lại sau vài giây.'); return; }
    setAuthStatus('Đang đăng nhập…');
    VF6.v5.sha256Hex(passcode).then(function (hash) {
      if (!isValidHash(hash)) throw new Error('hash');
      auth = { hash: hash, loginAt: new Date().toISOString() };
      writeJSON(LS_AUTH, auth);
      if (VF6.bus) VF6.bus.emit('auth', { loggedIn: true });
      renderAuth();
      if (!navigator.onLine) {
        setAuthStatus('Đã đăng nhập trên máy (đang offline). Có mạng app sẽ tự đồng bộ.');
        toast('Đã đăng nhập');
        return null;
      }
      return pullSettings(true).then(function (res) {
        if (res === 'notfound') {
          return pushSettings(true).then(function () {
            setAuthStatus('Đã đăng nhập và lưu cài đặt hiện tại lên Google Sheet.');
          });
        }
        if (res === 'applied') setAuthStatus('Đã đăng nhập, đang áp dụng cài đặt từ máy chủ…');
        else setAuthStatus('Đã đăng nhập. Cài đặt sẽ tự đồng bộ khi có mạng.');
        toast('Đã đăng nhập');
      });
    }).catch(function () {
      setAuthStatus('Đăng nhập chưa được. Kiểm tra mạng rồi thử lại nhé.');
    });
  }

  function logout() {
    auth = null;
    try { localStorage.removeItem(LS_AUTH); } catch (_) {}
    meta.dirty = false; saveMeta();
    if (VF6.bus) VF6.bus.emit('auth', { loggedIn: false });
    renderAuth();
    setAuthStatus('Đã đăng xuất. Cài đặt trên máy vẫn giữ nguyên.');
    toast('Đã đăng xuất');
  }

  function postGas(payload) {
    return fetch(gasUrl(), {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      redirect: 'follow'
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }

  function pushSettings(force) {
    if (!auth || !navigator.onLine || !gasUrl() || syncing) return Promise.resolve(false);
    if (!force && !meta.dirty) return Promise.resolve(false);
    syncing = true;
    var snap = snapshot();
    return postGas({ action: 'saveUserSettings', passcodeHash: auth.hash,
      settings: VF6.v5.collectSettings() }).then(function (res) {
      syncing = false;
      if (res && res.ok) {
        meta.dirty = false; meta.snapshot = snap; meta.lastPushAt = Date.now(); saveMeta();
        return true;
      }
      return false;
    }).catch(function () { syncing = false; return false; });
  }

  function pullSettings(force) {
    if (!auth || !navigator.onLine || !gasUrl() || syncing) return Promise.resolve('skip');
    if (!force && !shouldRun(meta.lastPullAt, Date.now(), PULL_MIN_GAP_MS)) return Promise.resolve('skip');
    if (meta.dirty) { pushSettings(false); return Promise.resolve('dirty'); }
    syncing = true;
    return postGas({ action: 'getUserSettings', passcodeHash: auth.hash }).then(function (res) {
      syncing = false;
      meta.lastPullAt = Date.now(); saveMeta();
      if (!res || !res.ok) return 'notfound';
      var before = snapshot();
      var n = VF6.v5.applySettings(res.settings);
      var after = snapshot();
      if (n > 0 && before !== after) {
        meta.snapshot = after; meta.dirty = false; saveMeta();
        try { sessionStorage.setItem('vf6_v6_restored', auth.hash); } catch (_) {}
        window.setTimeout(function () { window.location.reload(); }, 600);
        return 'applied';
      }
      meta.snapshot = after; saveMeta();
      return 'same';
    }).catch(function () { syncing = false; return 'error'; });
  }

  function markDirty() {
    if (!auth) return;
    var snap = snapshot();
    if (snap && snap !== meta.snapshot) {
      meta.dirty = true; saveMeta();
      if (pushTimer) window.clearTimeout(pushTimer);
      pushTimer = window.setTimeout(function () { pushSettings(false); }, PUSH_DEBOUNCE_MS);
    }
  }

  /* ---------- Online/offline + nạp AI thưa ---------- */
  function renderOnlineChip() {
    var chip = $('v6-online-chip');
    if (!chip) return;
    var on = navigator.onLine;
    chip.textContent = on ? 'Online' : 'Offline';
    chip.classList.toggle('on', on);
    chip.title = on ? 'Có mạng: tự đồng bộ Google Sheet + nạp bộ nhớ AI thưa'
                    : 'Không mạng: app chạy offline đầy đủ';
  }
  function maybePrefetchAI() {
    if (!navigator.onLine || !VF6.sync || !VF6.sync.prefetchAI) return;
    if (!shouldRun(meta.lastAiAt, Date.now(), AI_MIN_GAP_MS)) return;
    meta.lastAiAt = Date.now(); saveMeta();
    VF6.sync.prefetchAI({ silent: true }).then(function (data) {
      if (!data) { meta.lastAiAt = Date.now() - AI_MIN_GAP_MS + 5 * 60 * 1000; saveMeta(); }
    }).catch(function () {});
  }
  function onOnline() {
    renderOnlineChip();
    if (auth) {
      if (meta.dirty) pushSettings(false);
      else pullSettings(false);
    }
    maybePrefetchAI();
  }

  /* ---------- Cài đặt: auth + Mắt thần 2 chế độ + giọng ---------- */
  function attnCfg() { return normalizeAttn(readJSON(LS_ATTN, null)); }
  function saveAttn(cfg) {
    writeJSON(LS_ATTN, normalizeAttn(cfg));
    renderModesLabel();
    markDirty();
  }
  function renderModesLabel() {
    var el = $('attn-modes');
    if (!el) return;
    var c = attnCfg();
    var parts = [];
    if (c.focusOn) parts.push('Tập trung');
    if (c.drowsyOn) parts.push('Buồn ngủ');
    el.textContent = parts.length ? parts.join(' · ') : 'Đã tắt cả hai';
  }

  function buildSettings() {
    var body = document.querySelector('#settings-sheet .sheet-body');
    if (!body || $('v6-auth-group')) return;
    /* Ẩn độ nhạy Mắt thần cũ (đã tách 2 chế độ ở dưới). */
    var legacy = $('set-attn-sensitivity');
    if (legacy && legacy.closest('.setting-group')) {
      legacy.closest('.setting-group').classList.add('v5-hide-legacy');
    }

    var authGroup = document.createElement('div');
    authGroup.className = 'setting-group';
    authGroup.id = 'v6-auth-group';
    authGroup.innerHTML = '<label>Tài khoản passcode</label><div id="v6-auth-box"></div>';
    body.insertBefore(authGroup, body.firstChild);
    renderAuth();

    var c = attnCfg();
    var g = document.createElement('div');
    g.className = 'setting-group';
    g.id = 'v6-attn-group';
    g.innerHTML =
      '<label>Mắt thần — 2 chế độ riêng</label>' +
      '<p class="setting-help">Chế độ <b>Tập trung</b> canh lơ là; chế độ <b>Cảnh báo buồn ngủ</b> ' +
      'canh nhắm mắt/ngáp/gật đầu. Bật/tắt và chỉnh ngưỡng riêng từng chế độ.</p>' +
      '<div class="setting-check v4-inline-check"><label for="v6-focus-on">Chế độ Tập trung (cảnh báo lơ là)</label>' +
      '<input id="v6-focus-on" type="checkbox"' + (c.focusOn ? ' checked' : '') + '></div>' +
      '<div class="v6-grid3">' +
      '<div class="v5-field"><label for="v6-flash">Chớp màn hình sau (giây)</label>' +
      '<input id="v6-flash" type="number" inputmode="numeric" min="1" max="60" value="' + c.flashSec + '"></div>' +
      '<div class="v5-field"><label for="v6-bell">Đổ chuông sau (giây)</label>' +
      '<input id="v6-bell" type="number" inputmode="numeric" min="1" max="60" value="' + c.bellSec + '"></div>' +
      '<div class="v5-field"><label for="v6-strong">Cảnh báo mạnh sau (giây)</label>' +
      '<input id="v6-strong" type="number" inputmode="numeric" min="1" max="60" value="' + c.strongSec + '"></div></div>' +
      '<label class="v4-field-label" for="v6-focus-sens">Độ nhạy nhận diện lơ là</label>' +
      '<select id="v6-focus-sens" class="v4-select">' +
      '<option value="low">Thấp</option><option value="medium">Trung bình</option><option value="high">Cao</option></select>' +
      '<div class="setting-check v4-inline-check" style="margin-top:14px">' +
      '<label for="v6-drowsy-on">Chế độ Cảnh báo buồn ngủ</label>' +
      '<input id="v6-drowsy-on" type="checkbox"' + (c.drowsyOn ? ' checked' : '') + '></div>' +
      '<label class="v4-field-label" for="v6-drowsy-sens">Độ nhạy buồn ngủ</label>' +
      '<select id="v6-drowsy-sens" class="v4-select">' +
      '<option value="low">Thấp</option><option value="medium">Trung bình</option><option value="high">Cao</option></select>' +
      '<p class="setting-help">Buồn ngủ nặng (nhắm mắt quá lâu) luôn cảnh báo ngay, kể cả ở chế độ ' +
      'tự nói Auto. Riêng thang lơ là 3/5/10 giây bị Auto chặn để không xao nhãng — ' +
      'muốn nghe thang lơ là hãy chọn chế độ tự nói Mặc định hoặc Thường xuyên.</p>';
    var adminGroup = body.querySelector('.v4-admin-group');
    if (adminGroup) body.insertBefore(g, adminGroup); else body.appendChild(g);
    $('v6-focus-sens').value = c.focusSens;
    $('v6-drowsy-sens').value = c.drowsySens;
    function bindAttn() {
      saveAttn({
        focusOn: $('v6-focus-on').checked,
        drowsyOn: $('v6-drowsy-on').checked,
        flashSec: Number($('v6-flash').value),
        bellSec: Number($('v6-bell').value),
        strongSec: Number($('v6-strong').value),
        focusSens: $('v6-focus-sens').value,
        drowsySens: $('v6-drowsy-sens').value
      });
      var n = attnCfg();
      $('v6-flash').value = n.flashSec; $('v6-bell').value = n.bellSec; $('v6-strong').value = n.strongSec;
    }
    ['v6-focus-on', 'v6-drowsy-on', 'v6-flash', 'v6-bell', 'v6-strong', 'v6-focus-sens', 'v6-drowsy-sens']
      .forEach(function (id) { $(id).addEventListener('change', bindAttn); });

    /* Chọn giọng hệ thống (nếu iOS liệt kê được) */
    var styleSel = $('set-voice-style');
    if (styleSel && !$('v6-voice-name')) {
      var wrap = document.createElement('div');
      wrap.innerHTML =
        '<label class="v4-field-label" for="v6-voice-name">Giọng đọc cụ thể trên máy</label>' +
        '<select id="v6-voice-name" class="v4-select"><option value="">Tự chọn giọng nữ dễ thương nhất</option></select>' +
        '<p class="setting-help">Danh sách giọng do iOS cung cấp; máy không có giọng tiếng Việt chất lượng cao thì Mochi dùng giọng mặc định của hệ thống.</p>';
      styleSel.parentNode.insertBefore(wrap, styleSel.nextSibling);
      var fillVoices = function () {
        var sel = $('v6-voice-name');
        if (!sel || !VF6.listVoices) return;
        var cur = (VF6.state && VF6.state.voiceName) || '';
        var voices = VF6.listVoices().filter(function (v) {
          return String(v.lang || '').toLowerCase().indexOf('vi') === 0;
        });
        sel.innerHTML = '<option value="">Tự chọn giọng nữ dễ thương nhất</option>' +
          voices.map(function (v) {
            return '<option value="' + esc(v.name) + '"' + (v.name === cur ? ' selected' : '') + '>' +
              esc(v.name) + ' (' + esc(v.lang) + ')</option>';
          }).join('');
      };
      fillVoices();
      if (window.speechSynthesis && window.speechSynthesis.addEventListener) {
        window.speechSynthesis.addEventListener('voiceschanged', fillVoices);
      }
      $('v6-voice-name').addEventListener('change', function () {
        if (VF6.setVoiceName) VF6.setVoiceName(this.value);
        if (VF6.speak) VF6.speak('Mochi đổi giọng rồi nè, nghe có dễ thương hơn không?', { priority: 3, mood: 'happy' });
      });
    }
  }

  /* ---------- Chip Online + độ tin cậy nhìn thấy ngay ---------- */
  function buildChips() {
    var right = document.querySelector('#status-bar .st-right');
    if (right && !$('v6-online-chip')) {
      var chip = document.createElement('span');
      chip.id = 'v6-online-chip';
      chip.className = 'v6-online-chip';
      right.insertBefore(chip, right.firstChild);
      renderOnlineChip();
    }
    var mood = $('mochi-mood-chip');
    if (mood && !$('v6-confidence')) {
      var c = document.createElement('div');
      c.id = 'v6-confidence';
      c.className = 'v6-confidence';
      c.textContent = 'Độ tin cậy Mắt thần --%';
      mood.parentNode.insertBefore(c, mood.nextSibling);
    }
    renderModesLabel();
  }
  function tickConfidence() {
    var el = $('v6-confidence');
    var panel = $('attn-confidence');
    var running = !!(VF6.attention && VF6.attention.isRunning && VF6.attention.isRunning());
    var m = (VF6.attention && VF6.attention.stats) ? VF6.attention.stats.metrics : null;
    var conf = (running && m && typeof m.confidence === 'number') ? Math.round(m.confidence) : null;
    var score = (running && m && typeof m.score === 'number') ? Math.round(m.score) : null;
    var text = conf === null ? 'Độ tin cậy Mắt thần --%'
      : 'Độ tin cậy Mắt thần ' + conf + '%' + (score === null ? '' : ' · Tập trung ' + score + '%');
    if (el) {
      el.textContent = text;
      el.classList.toggle('low', conf !== null && conf < 45);
    }
    if (panel) panel.textContent = conf === null ? 'Tin cậy --%' : 'Tin cậy ' + conf + '%';
  }

  /* ---------- Đồng hồ nhiều theme ---------- */
  function clockTheme() { return normalizeClockTheme((readJSON(LS_CLOCK, {}) || {}).theme); }
  function applyClockTheme() {
    var t = clockTheme();
    var scr = document.querySelector('[data-screen-id="flip"]');
    if (scr) scr.setAttribute('data-clock-theme', t.id);
    document.querySelectorAll('[data-v6-clock]').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-v6-clock') === t.id);
    });
    tickLedClock();
  }
  function tickLedClock() {
    var el = $('v6-led-clock');
    if (!el) return;
    var d = new Date();
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    el.textContent = p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
  }
  function buildClock() {
    var wrap = document.querySelector('.v4-flip-wrap');
    if (!wrap || $('v6-clock-picker')) return;
    var led = document.createElement('div');
    led.id = 'v6-led-clock';
    led.className = 'v6-led-clock';
    led.setAttribute('aria-label', 'Đồng hồ LED điện tử');
    var clock = wrap.querySelector('.v4-flip-clock');
    if (clock) wrap.insertBefore(led, clock.nextSibling); else wrap.appendChild(led);
    var picker = document.createElement('div');
    picker.id = 'v6-clock-picker';
    picker.className = 'v6-clock-picker';
    picker.innerHTML = CLOCK_THEMES.map(function (t) {
      return '<button type="button" data-v6-clock="' + t.id + '">' + esc(t.label) + '</button>';
    }).join('');
    var actions = wrap.querySelector('.v4-flip-actions');
    if (actions) wrap.insertBefore(picker, actions); else wrap.appendChild(picker);
    picker.querySelectorAll('[data-v6-clock]').forEach(function (b) {
      b.addEventListener('click', function () {
        writeJSON(LS_CLOCK, { theme: b.getAttribute('data-v6-clock') });
        applyClockTheme();
        markDirty();
      });
    });
    applyClockTheme();
    window.setInterval(tickLedClock, 500);
  }

  function init() {
    buildSettings();
    buildChips();
    buildClock();
    renderOnlineChip();
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', renderOnlineChip);
    if (VF6.bus) {
      VF6.bus.on('settings', markDirty);
      VF6.bus.on('uiconfig', markDirty);
    }
    /* Khởi động: đã đăng nhập thì tự vào lại + đồng bộ thưa. */
    if (auth) {
      var restored = null;
      try { restored = sessionStorage.getItem('vf6_v6_restored'); } catch (_) {}
      if (restored === auth.hash) {
        meta.snapshot = snapshot(); meta.dirty = false; saveMeta();
        try { sessionStorage.removeItem('vf6_v6_restored'); } catch (_) {}
      } else if (!meta.snapshot) {
        meta.snapshot = snapshot(); saveMeta();
      }
      window.setTimeout(function () {
        if (meta.dirty) pushSettings(false); else pullSettings(false);
        maybePrefetchAI();
      }, 4000);
    } else {
      window.setTimeout(maybePrefetchAI, 6000);
    }
    window.setInterval(function () {
      renderOnlineChip();
      tickConfidence();
      markDirty();
      maybePrefetchAI();
    }, 30000);
    window.setInterval(tickConfidence, 600);
    tickConfidence();
  }

  VF6.v6 = {
    version: '6.2.0',
    pure: PURE,
    isLoggedIn: function () { return !!auth; },
    login: login, logout: logout,
    pushSettings: pushSettings, pullSettings: pullSettings,
    attnCfg: attnCfg
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
