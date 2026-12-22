/* VF6 Copilot v6.0.0 (nền v5) — Layout dọc, bottom-nav theo menu người dùng,
   cỡ chữ, 3 chế độ tự nói của Mochi, đồng bộ cài đặt theo passcode (SHA-256).
   Phần thuần ở đầu file test được bằng Node (module.exports). */
(function () {
  'use strict';

  /* ================= Phần thuần (test được) ================= */
  var TALK_MODES = ['frequent', 'default', 'auto'];
  var FONT_SIZES = ['small', 'medium', 'large', 'xlarge'];
  var SYNC_KEYS = [
    'vf6_settings', 'vf6_theme', 'vf6_profile', 'vf6_v4_ui', 'vf6_v4_settings',
    'vf6_led', 'vf6_led_history', 'vf6_v5_prefs', 'vf6_v6_attn', 'vf6_v6_clock',
    'vf6_parking', 'vf6_profiles', 'vf6_v6_eco', 'vf6_gas_url', 'vf6_xp', 'vf6_v62_ledtext',
    'vf6_v63_prefs', 'vf6_v63_news_settings', 'vf6_v63_clock_theme'
  ];

  function normalizeTalkMode(m) { return TALK_MODES.indexOf(m) >= 0 ? m : 'default'; }
  function normalizeFontSize(f) { return FONT_SIZES.indexOf(f) >= 0 ? f : 'large'; }

  /* Khoảng chờ tự nói: frequent 3–5 phút, default 11–15 phút (>10), auto = null (im lặng). */
  function talkIntervalMs(mode, rand) {
    var r = typeof rand === 'number' ? Math.min(0.999999, Math.max(0, rand)) : Math.random();
    if (mode === 'frequent') return Math.round((3 + r * 2) * 60 * 1000);
    if (mode === 'auto') return null;
    return Math.round((11 + r * 4) * 60 * 1000);
  }

  /* Theo dõi độ tập trung = 0% liên tục: trả true đúng 1 lần khi đủ ngưỡng,
     chỉ kích hoạt lại sau khi điểm > 0 (chống spam cảnh báo). */
  function createZeroFocusTracker(thresholdMs) {
    var threshold = typeof thresholdMs === 'number' && thresholdMs > 0 ? thresholdMs : 3000;
    var zeroSince = null;
    var fired = false;
    return {
      update: function (score, nowMs, active) {
        var now = typeof nowMs === 'number' ? nowMs : Date.now();
        if (!active || typeof score !== 'number' || score > 0) {
          zeroSince = null; fired = false; return false;
        }
        if (zeroSince === null) zeroSince = now;
        if (!fired && now - zeroSince >= threshold) { fired = true; return true; }
        return false;
      },
      reset: function () { zeroSince = null; fired = false; },
      zeroForMs: function (nowMs) {
        return zeroSince === null ? 0 : Math.max(0, (typeof nowMs === 'number' ? nowMs : Date.now()) - zeroSince);
      }
    };
  }

  /* SHA-256 thuần JS (fallback khi crypto.subtle không có, vd mở file://).
     Chỉ dùng để băm passcode phía client; server chỉ lưu hash. */
  function sha256HexPure(ascii) {
    function rr(v, a) { return (v >>> a) | (v << (32 - a)); }
    var mathPow = Math.pow, maxWord = mathPow(2, 32);
    var result = '';
    var words = [], asciiBitLength = ascii.length * 8;
    var hash = sha256HexPure.h = sha256HexPure.h || [];
    var k = sha256HexPure.k = sha256HexPure.k || [];
    var primeCounter = k.length;
    var isComposite = {};
    for (var candidate = 2; primeCounter < 64; candidate++) {
      if (!isComposite[candidate]) {
        for (var i = 0; i < 313; i += candidate) isComposite[i] = candidate;
        hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
        k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
      }
    }
    ascii += '\x80';
    while (ascii.length % 64 - 56) ascii += '\x00';
    for (var j = 0; j < ascii.length; j++) {
      var code = ascii.charCodeAt(j);
      if (code >> 8) return null; // chỉ ASCII; passcode số/chữ thường
      words[j >> 2] |= code << ((3 - j) % 4) * 8;
    }
    words[words.length] = (asciiBitLength / maxWord) | 0;
    words[words.length] = asciiBitLength;
    for (var block = 0; block < words.length;) {
      var w = words.slice(block, block += 16);
      var oldHash = hash;
      hash = hash.slice(0, 8);
      for (var t = 0; t < 64; t++) {
        var w15 = w[t - 15], w2 = w[t - 2];
        var a = hash[0], e = hash[4];
        var temp1 = hash[7]
          + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25))
          + ((e & hash[5]) ^ ((~e) & hash[6]))
          + k[t]
          + (w[t] = (t < 16) ? w[t] : (
            w[t - 16]
            + (rr(w15, 7) ^ rr(w15, 18) ^ (w15 >>> 3))
            + w[t - 7]
            + (rr(w2, 17) ^ rr(w2, 19) ^ (w2 >>> 10))
          ) | 0);
        var temp2 = (rr(a, 2) ^ rr(a, 13) ^ rr(a, 22))
          + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
        hash = [(temp1 + temp2) | 0].concat(hash);
        hash[4] = (hash[4] + temp1) | 0;
      }
      for (var n = 0; n < 8; n++) hash[n] = (hash[n] + oldHash[n]) | 0;
    }
    for (var m = 0; m < 8; m++) {
      for (var b = 3; b + 1; b--) {
        var byte = (hash[m] >> (b * 8)) & 255;
        result += (byte < 16 ? '0' : '') + byte.toString(16);
      }
    }
    return result;
  }

  function sanitizeSettingsPayload(raw) {
    var out = {};
    if (!raw || typeof raw !== 'object') return out;
    SYNC_KEYS.forEach(function (key) {
      if (Object.prototype.hasOwnProperty.call(raw, key)) out[key] = raw[key];
    });
    return out;
  }

  var PURE = {
    TALK_MODES: TALK_MODES, FONT_SIZES: FONT_SIZES, SYNC_KEYS: SYNC_KEYS,
    normalizeTalkMode: normalizeTalkMode, normalizeFontSize: normalizeFontSize,
    talkIntervalMs: talkIntervalMs, createZeroFocusTracker: createZeroFocusTracker,
    sha256HexPure: sha256HexPure, sanitizeSettingsPayload: sanitizeSettingsPayload
  };
  if (typeof module !== 'undefined' && module.exports) { module.exports = PURE; return; }

  /* ================= DOM / ứng dụng ================= */
  var VF6 = window.VF6 = window.VF6 || {};
  VF6.talkLogic = PURE;
  var LS_PREFS = 'vf6_v5_prefs';

  function $(id) { return document.getElementById(id); }
  function readJSON(key, fallback) {
    try { var raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; }
    catch (_) { return fallback; }
  }
  function writeJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {}
  }
  function toast(msg) { if (typeof VF6.toast === 'function') VF6.toast(msg); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmtVnd(n) { return Math.round(Number(n) || 0).toLocaleString('vi-VN') + ' đ'; }

  var prefs = Object.assign({ fontSize: 'large', talkMode: 'default' }, readJSON(LS_PREFS, {}) || {});
  prefs.fontSize = normalizeFontSize(prefs.fontSize);
  prefs.talkMode = normalizeTalkMode(prefs.talkMode);
  var hasSavedPrefs = false;
  try { hasSavedPrefs = !!localStorage.getItem(LS_PREFS); } catch (_) {}

  var TALK_LABELS = { frequent: 'Thường xuyên', default: 'Mặc định', auto: 'Auto Mắt thần' };

  function applyPrefs(save) {
    document.body.setAttribute('data-font', prefs.fontSize);
    if (VF6.state) {
      VF6.state.talkMode = prefs.talkMode;
      if (hasSavedPrefs || save) VF6.state.chatLevel = 'medium';
    }
    if (save) { writeJSON(LS_PREFS, prefs); hasSavedPrefs = true; }
    document.querySelectorAll('[data-v5-font]').forEach(function (b) {
      var on = b.getAttribute('data-v5-font') === prefs.fontSize;
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
    });
    document.querySelectorAll('[data-v5-talk]').forEach(function (b) {
      var on = b.getAttribute('data-v5-talk') === prefs.talkMode;
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
    });
    var chatBtn = $('btn-chat-toggle');
    if (chatBtn) {
      var lbl = chatBtn.querySelector('.lbl');
      if (lbl) lbl.textContent = 'Nói: ' + TALK_LABELS[prefs.talkMode];
      chatBtn.classList.add('on');
      chatBtn.setAttribute('aria-label', 'Chế độ tự nói của Mochi: ' + TALK_LABELS[prefs.talkMode] + '. Chạm để đổi chế độ');
    }
    if (VF6.bus) VF6.bus.emit('settings', { state: VF6.state });
  }

  function setTalkMode(mode, announce) {
    prefs.talkMode = normalizeTalkMode(mode);
    applyPrefs(true);
    if (announce !== false) {
      var msg = prefs.talkMode === 'frequent'
        ? 'Mochi sẽ tự nói mỗi 3–5 phút.'
        : prefs.talkMode === 'auto'
          ? 'Auto Mắt thần: Mochi im lặng, chỉ cảnh báo khi tập trung 0% trong 3 giây hoặc buồn ngủ nặng.'
          : 'Mặc định: Mochi tự nói thưa trên 10 phút, chạm vào Mochi để nghe ngay.';
      toast(msg);
    }
  }
  function cycleTalkMode() {
    var idx = TALK_MODES.indexOf(prefs.talkMode);
    setTalkMode(TALK_MODES[(idx + 1) % TALK_MODES.length]);
  }

  /* ---- Tiêu đề từng màn ---- */
  var HEADS = {
    mochi: ['Mochi', '', 'sparkles'],
    trip: ['Hành trình', 'Ghi chuyến đi, vị trí đỗ xe và lịch sử di chuyển.', 'route'],
    chill: ['Chill', 'Cảnh thư giãn và âm thanh dịu cho hành khách.', 'music'],
    today: ['Hôm nay & Tử vi', 'Lịch tuần ở trên, tử vi của bạn ở dưới.', 'calendar'],
    led: ['LED', 'LED neon theo nhạc và bảng chữ chạy kính xe.', 'led'],
    flip: ['Đồng hồ', 'Flip Clock lớn và LED điện tử nhiều theme.', 'flip']
  };
  function injectHeads() {
    document.querySelectorAll('#deck .screen[data-screen-id]').forEach(function (sec) {
      var id = sec.getAttribute('data-screen-id');
      var head = HEADS[id];
      if (!head || id === 'mochi' || sec.querySelector('.v5-screen-head')) return;
      var div = document.createElement('div');
      div.className = 'v5-screen-head';
      div.innerHTML = '<span class="v5-head-ic"><span class="ic" data-icon="' + head[2] + '"></span></span>' +
        '<div><h2>' + esc(head[0]) + '</h2>' + (head[1] ? '<p>' + esc(head[1]) + '</p>' : '') + '</div>';
      sec.insertBefore(div, sec.firstChild);
    });
    if (typeof VF6.renderIcons === 'function') VF6.renderIcons(document.getElementById('deck'));
  }

  /* ---- Bottom nav + sheet Thêm: vẽ theo thứ tự menu người dùng (v6) ----
     4 màn đầu trong cấu hình menu hiện ở thanh dưới, màn còn lại ở Thêm.
     Sửa menu trong Cài đặt -> refreshNav() vẽ lại ngay, không cần tải lại. */
  var SCREEN_META = {
    mochi: { label: 'Mochi', desc: 'Mắt thần, chuyện cười, đố vui', icon: 'sparkles' },
    trip: { label: 'Hành trình', desc: 'Ghi chuyến, đỗ xe, lịch sử', icon: 'route' },
    chill: { label: 'Chill', desc: 'Cảnh + âm thanh thư giãn', icon: 'music' },
    today: { label: 'Hôm nay', desc: 'Lịch tuần + tử vi của bạn', icon: 'calendar' },
    led: { label: 'LED', desc: 'Neon theo nhạc, chữ chạy', icon: 'led' },
    flip: { label: 'Đồng hồ', desc: 'Flip Clock + LED nhiều theme', icon: 'flip' }
  };
  var DEFAULT_ORDER = ['mochi', 'trip', 'chill', 'today', 'led', 'flip'];
  function menuOrder() {
    var order = [];
    try {
      var cfg = VF6.v4 && VF6.v4.getUiConfig ? VF6.v4.getUiConfig() : null;
      order = (cfg && Array.isArray(cfg.order)) ? cfg.order.slice() : [];
    } catch (_) {}
    order = order.filter(function (id) { return !!SCREEN_META[id]; });
    DEFAULT_ORDER.forEach(function (id) { if (order.indexOf(id) === -1) order.push(id); });
    return order;
  }
  function menuFavorites() {
    try {
      var cfg = VF6.v4 && VF6.v4.getUiConfig ? VF6.v4.getUiConfig() : null;
      return (cfg && Array.isArray(cfg.favorites)) ? cfg.favorites : [];
    } catch (_) { return []; }
  }

  function goTo(id) {
    var ok = VF6.v4 && typeof VF6.v4.goToScreenId === 'function' ? VF6.v4.goToScreenId(id) : false;
    if (ok) return true;
    var fav = $('v4-fav-only');
    if (fav && fav.checked) { fav.checked = false; fav.dispatchEvent(new Event('change')); }
    var focus = $('v4-focus-preset');
    if (focus && focus.classList.contains('on')) focus.click();
    window.setTimeout(function () {
      if (VF6.v4 && VF6.v4.goToScreenId) VF6.v4.goToScreenId(id);
    }, 80);
    return false;
  }

  function currentId() {
    return (VF6.state && VF6.state.activeScreenId) || 'mochi';
  }
  function updateNav() {
    var id = currentId();
    var primaryIds = menuOrder().slice(0, 4);
    document.querySelectorAll('.v5-tab').forEach(function (b) {
      var tid = b.getAttribute('data-v5-tab');
      var active = tid === id || (tid === 'more' && primaryIds.indexOf(id) === -1);
      b.classList.toggle('active', active);
      b.setAttribute('aria-current', active ? 'page' : 'false');
    });
    document.querySelectorAll('.v5-more-btn').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-v5-go') === id);
    });
  }

  function buildNav() {
    var nav = document.querySelector('nav.nav-dots');
    if (!nav) return;
    nav.classList.add('v5-nav');
    nav.setAttribute('aria-label', 'Điều hướng chính');
    var order = menuOrder();
    var primary = order.slice(0, 4).map(function (id) {
      return { id: id, label: SCREEN_META[id].label, icon: SCREEN_META[id].icon };
    });
    primary.push({ id: 'more', label: 'Thêm', icon: 'shuffle' });
    nav.innerHTML = primary.map(function (p) {
      return '<button type="button" class="v5-tab" data-v5-tab="' + p.id + '" aria-label="' +
        (p.id === 'more' ? 'Mở thêm màn hình' : 'Mở màn ' + p.label) + '">' +
        '<span class="ic" data-icon="' + p.icon + '"></span><span>' + p.label + '</span></button>';
    }).join('');
    nav.querySelectorAll('.v5-tab').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-v5-tab');
        if (id === 'more') openMore(true);
        else { openMore(false); goTo(id); }
      });
    });

    var oldSheet = $('v5-more-sheet');
    if (oldSheet) oldSheet.remove();
    var sheet = document.createElement('div');
    sheet.id = 'v5-more-sheet';
    sheet.className = 'v5-sheet';
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');
    sheet.setAttribute('aria-label', 'Tất cả màn hình');
    var favs = menuFavorites();
    sheet.innerHTML =
      '<div class="sheet-header"><h2>Tất cả màn hình</h2>' +
      '<button type="button" class="icon-btn" id="v5-more-close" aria-label="Đóng danh sách màn hình">' +
      '<span class="ic" data-icon="x"></span></button></div>' +
      '<p class="card-subtitle">Thứ tự theo menu bạn đã sắp xếp trong Cài đặt. ★ là màn yêu thích.</p>' +
      '<div class="v5-more-grid">' +
      order.map(function (id) {
        var s = SCREEN_META[id];
        return '<button type="button" class="v5-more-btn" data-v5-go="' + id + '">' +
          (favs.indexOf(id) >= 0 ? '<span class="v5-fav" aria-hidden="true">★</span>' : '') +
          '<span class="ic" data-icon="' + s.icon + '"></span><span>' + s.label + '</span>' +
          '<span class="card-subtitle">' + s.desc + '</span></button>';
      }).join('') +
      '<button type="button" class="v5-more-btn" id="v5-more-settings">' +
      '<span class="ic" data-icon="settings"></span><span>Cài đặt</span>' +
      '<span class="card-subtitle">Chữ, giọng nói, đồng bộ</span></button>' +
      '</div>';
    document.body.appendChild(sheet);
    $('v5-more-close').addEventListener('click', function () { openMore(false); });
    sheet.querySelectorAll('[data-v5-go]').forEach(function (b) {
      b.addEventListener('click', function () { openMore(false); goTo(b.getAttribute('data-v5-go')); });
    });
    $('v5-more-settings').addEventListener('click', function () {
      openMore(false);
      var btn = $('btn-settings');
      if (btn) btn.click();
    });
    if (typeof VF6.renderIcons === 'function') { VF6.renderIcons(nav); VF6.renderIcons(sheet); }
    updateNav();
  }
  function refreshNav() { buildNav(); }
  function openMore(open) {
    var sheet = $('v5-more-sheet');
    if (sheet) sheet.classList.toggle('open', !!open);
    if (open) updateNav();
  }

  /* ---- Cài đặt v5: cỡ chữ, chế độ nói, đồng bộ passcode ---- */
  function buildSettings() {
    var body = document.querySelector('#settings-sheet .sheet-body');
    if (!body || $('v5-settings-group')) return;
    /* Ẩn mục cũ trùng lặp: mức trò chuyện cũ + danh sách ý tưởng. */
    var legacyChat = $('set-chat-level');
    if (legacyChat && legacyChat.closest('.setting-group')) {
      legacyChat.closest('.setting-group').classList.add('v5-hide-legacy');
    }
    body.querySelectorAll('.setting-group').forEach(function (g) {
      var label = g.querySelector('label');
      if (label && /Ý tưởng sáng tạo/.test(label.textContent)) g.classList.add('v5-hide-legacy');
    });

    var group = document.createElement('div');
    group.className = 'setting-group';
    group.id = 'v5-settings-group';
    group.innerHTML =
      '<label>Cỡ chữ toàn app</label>' +
      '<p class="setting-help">Mặc định đã to hơn bản cũ để dễ đọc khi lái. Chọn mức hợp mắt bạn nhất.</p>' +
      '<div class="v5-seg" role="group" aria-label="Cỡ chữ">' +
      '<button type="button" data-v5-font="small">Nhỏ</button>' +
      '<button type="button" data-v5-font="medium">Vừa</button>' +
      '<button type="button" data-v5-font="large">Lớn</button>' +
      '<button type="button" data-v5-font="xlarge">Rất lớn</button></div>' +

      '<label style="display:block;margin-top:20px">Chế độ tự nói của Mochi</label>' +
      '<div class="v5-talk-cards">' +
      '<button type="button" class="v5-talk-card" data-v5-talk="frequent"><b>Thường xuyên</b>' +
      '<span>Tự nói mỗi 3–5 phút: chuyện vui, nhắc tỉnh táo, tử vi ngắn.</span></button>' +
      '<button type="button" class="v5-talk-card" data-v5-talk="default"><b>Mặc định</b>' +
      '<span>Tự nói thưa, trên 10 phút mới nói. Chạm vào Mochi là nói ngay.</span></button>' +
      '<button type="button" class="v5-talk-card" data-v5-talk="auto"><b>Auto theo Mắt thần</b>' +
      '<span>Im lặng để không xao nhãng. Chỉ cảnh báo khi độ tập trung bằng 0% liên tục trong 3 giây, hoặc ngay khi buồn ngủ nặng (nhắm mắt quá lâu). Chạm vào Mochi vẫn nói.</span></button>' +
      '</div>' +

      '';
    body.insertBefore(group, body.firstChild);

    group.querySelectorAll('[data-v5-font]').forEach(function (b) {
      b.addEventListener('click', function () {
        prefs.fontSize = normalizeFontSize(b.getAttribute('data-v5-font'));
        applyPrefs(true);
        toast('Đã đổi cỡ chữ. Layout tự co giãn theo mức mới.');
      });
    });
    group.querySelectorAll('[data-v5-talk]').forEach(function (b) {
      b.addEventListener('click', function () { setTalkMode(b.getAttribute('data-v5-talk')); });
    });
  }

  function setSyncStatus(msg) {
    var el = $('v5-sync-status');
    if (el) el.textContent = msg;
  }

  function sha256Hex(text) {
    var salted = 'vf6-user-settings-v5:' + String(text || '');
    if (window.crypto && crypto.subtle && window.TextEncoder) {
      return crypto.subtle.digest('SHA-256', new TextEncoder().encode(salted)).then(function (buf) {
        return Array.prototype.map.call(new Uint8Array(buf), function (b) {
          return (b < 16 ? '0' : '') + b.toString(16);
        }).join('');
      }).catch(function () { return sha256HexPure(salted); });
    }
    return Promise.resolve(sha256HexPure(salted));
  }

  function collectSettings() {
    var out = {};
    SYNC_KEYS.forEach(function (key) {
      try {
        var raw = localStorage.getItem(key);
        if (raw === null) return;
        try { out[key] = JSON.parse(raw); } catch (_) { out[key] = raw; }
      } catch (_) {}
    });
    out._v5 = { version: '6.3.0', savedAt: new Date().toISOString() };
    return out;
  }

  function applySettings(raw) {
    var clean = sanitizeSettingsPayload(raw);
    var count = 0;
    Object.keys(clean).forEach(function (key) {
      try {
        var v = clean[key];
        localStorage.setItem(key, typeof v === 'string' ? v : JSON.stringify(v));
        count += 1;
      } catch (_) {}
    });
    return count;
  }

  /* v6: đăng nhập/đồng bộ do js/v6.js điều phối bằng bản băm đã lưu;
     hàm này giữ lại cho tương thích, nhận trực tiếp passcodeHash. */
  function syncSettings(direction, passcodeHash) {
    var hash = String(passcodeHash || '');
    if (!/^[a-f0-9]{64}$/.test(hash)) { setSyncStatus('Hãy đăng nhập bằng passcode trước nhé.'); return Promise.resolve({ ok: false, error: 'not_logged_in' }); }
    var gasUrl = VF6.sync && VF6.sync.getGasUrl ? VF6.sync.getGasUrl() : '';
    if (!gasUrl) { setSyncStatus('Chưa có URL Google Apps Script. Nhập ở màn Hành trình → Cấu hình đồng bộ.'); return; }
    if (!navigator.onLine) { setSyncStatus('Đang offline. Cài đặt vẫn an toàn trên máy, có mạng hãy đồng bộ lại.'); return; }
    setSyncStatus(direction === 'push' ? 'Đang lưu cài đặt lên máy chủ…' : 'Đang tải cài đặt từ máy chủ…');
    return Promise.resolve().then(function () {
      var payload = direction === 'push'
        ? { action: 'saveUserSettings', passcodeHash: hash, settings: collectSettings() }
        : { action: 'getUserSettings', passcodeHash: hash };
      return fetch(gasUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload),
        redirect: 'follow'
      });
    }).then(function (resp) {
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      return resp.json();
    }).then(function (result) {
      if (!result || !result.ok) {
        setSyncStatus('Chưa đồng bộ được: ' + ((result && result.error) ||
          'máy chủ chưa hỗ trợ bản v5. Hãy deploy lại Apps Script (gas/Code.gs) rồi thử lại.'));
        return;
      }
      if (direction === 'push') {
        setSyncStatus('Đã lưu cài đặt lên máy chủ lúc ' +
          new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) +
          '. Máy khác nhập đúng passcode là khôi phục được.');
        toast('Đã đồng bộ cài đặt lên máy chủ');
      } else {
        var n = applySettings(result.settings);
        setSyncStatus('Đã khôi phục ' + n + ' mục cài đặt. App sẽ tải lại để áp dụng…');
        toast('Đã khôi phục cài đặt, đang tải lại app');
        window.setTimeout(function () { window.location.reload(); }, 900);
      }
    }).catch(function (err) {
      setSyncStatus('Lỗi đồng bộ: ' + (err && err.message ? err.message : err) +
        '. Kiểm tra mạng và đã deploy lại Apps Script bản v5 chưa.');
    });
  }

  function init() {
    applyPrefs(false);
    injectHeads();
    buildNav();
    if (VF6.bus) {
      VF6.bus.on('screen', updateNav);
      VF6.bus.on('uiconfig', refreshNav);
    }
    buildSettings();
    applyPrefs(false);
  }

  VF6.v5 = {
    version: '6.3.0',
    refreshNav: refreshNav,
    sha256Hex: sha256Hex,
    syncSettings: syncSettings,
    setTalkMode: setTalkMode,
    cycleTalkMode: cycleTalkMode,
    getPrefs: function () { return JSON.parse(JSON.stringify(prefs)); },
    collectSettings: collectSettings,
    applySettings: applySettings,
    pure: PURE
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
