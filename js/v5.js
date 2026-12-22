/* VF6 Copilot v5.0.0 — Layout dọc mới, bottom-nav 5 tab, màn Xe & Sạc,
   cỡ chữ, 3 chế độ tự nói của Mochi, đồng bộ cài đặt theo passcode (SHA-256).
   Phần thuần ở đầu file test được bằng Node (module.exports). */
(function () {
  'use strict';

  /* ================= Phần thuần (test được) ================= */
  var TALK_MODES = ['frequent', 'default', 'auto'];
  var FONT_SIZES = ['small', 'medium', 'large', 'xlarge'];
  var SYNC_KEYS = [
    'vf6_settings', 'vf6_theme', 'vf6_profile', 'vf6_v4_ui', 'vf6_v4_settings',
    'vf6_led', 'vf6_led_history', 'vf6_v5_prefs', 'vf6_v5_garage', 'vf6_gas_url', 'vf6_xp'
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

  function garageEstimate(g) {
    var pct = Math.min(100, Math.max(0, Number(g && g.batteryPct) || 0));
    var cap = Math.max(0, Number(g && g.capacityKwh) || 0);
    var cons = Math.max(0.1, Number(g && g.consumption) || 15);
    var price = Math.max(0, Number(g && g.pricePerKwh) || 0);
    var energyLeft = cap * pct / 100;
    return {
      energyLeftKwh: Math.round(energyLeft * 10) / 10,
      rangeKm: Math.round(energyLeft / cons * 100),
      fullChargeCost: Math.round(cap * price),
      topUpCost: Math.round(cap * (100 - pct) / 100 * price)
    };
  }

  function chargeTotals(log, now) {
    var d = now instanceof Date ? now : new Date();
    var monthKwh = 0, monthCost = 0, totalKwh = 0, totalCost = 0;
    (Array.isArray(log) ? log : []).forEach(function (item) {
      var kwh = Number(item && item.kwh) || 0;
      var cost = Number(item && item.cost) || 0;
      totalKwh += kwh; totalCost += cost;
      var t = new Date(item && item.ts);
      if (t.getFullYear() === d.getFullYear() && t.getMonth() === d.getMonth()) {
        monthKwh += kwh; monthCost += cost;
      }
    });
    return {
      monthKwh: Math.round(monthKwh * 10) / 10, monthCost: Math.round(monthCost),
      totalKwh: Math.round(totalKwh * 10) / 10, totalCost: Math.round(totalCost)
    };
  }

  var PURE = {
    TALK_MODES: TALK_MODES, FONT_SIZES: FONT_SIZES, SYNC_KEYS: SYNC_KEYS,
    normalizeTalkMode: normalizeTalkMode, normalizeFontSize: normalizeFontSize,
    talkIntervalMs: talkIntervalMs, createZeroFocusTracker: createZeroFocusTracker,
    sha256HexPure: sha256HexPure, sanitizeSettingsPayload: sanitizeSettingsPayload,
    garageEstimate: garageEstimate, chargeTotals: chargeTotals
  };
  if (typeof module !== 'undefined' && module.exports) { module.exports = PURE; return; }

  /* ================= DOM / ứng dụng ================= */
  var VF6 = window.VF6 = window.VF6 || {};
  VF6.talkLogic = PURE;
  var LS_PREFS = 'vf6_v5_prefs';
  var LS_GARAGE = 'vf6_v5_garage';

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
    mochi: ['Mochi', 'Bạn đồng hành + Mắt thần canh buồn ngủ. Chạm vào Mochi để nghe nói ngay.', 'sparkles'],
    cockpit: ['Lái xe', 'Tốc độ, độ êm và lực G — nhìn một cái là rõ.', 'gauge'],
    garage: ['Xe & Sạc', 'Checklist trước chuyến, pin, chi phí sạc, bảo dưỡng và khẩn cấp.', 'led'],
    trip: ['Hành trình', 'Ghi chuyến đi, vị trí đỗ xe và lịch sử di chuyển.', 'route'],
    chill: ['Chill', 'Cảnh thư giãn và âm thanh dịu cho hành khách.', 'music'],
    daily: ['Hôm nay', 'Lịch tuần, thông điệp ngày và tiện ích nhanh.', 'calendar'],
    horoscope: ['Tử vi', 'Ngày · Tuần · Tháng · Năm, sinh offline theo hồ sơ của bạn.', 'moon'],
    led: ['LED', 'LED neon theo nhạc và bảng chữ chạy kính xe.', 'led'],
    flip: ['Đồng hồ', 'Flip Clock lớn, tối OLED và hít thở tỉnh táo.', 'flip']
  };
  function injectHeads() {
    document.querySelectorAll('#deck .screen[data-screen-id]').forEach(function (sec) {
      var id = sec.getAttribute('data-screen-id');
      var head = HEADS[id];
      if (!head || sec.querySelector('.v5-screen-head')) return;
      var div = document.createElement('div');
      div.className = 'v5-screen-head';
      div.innerHTML = '<span class="v5-head-ic"><span class="ic" data-icon="' + head[2] + '"></span></span>' +
        '<div><h2>' + esc(head[0]) + '</h2><p>' + esc(head[1]) + '</p></div>';
      sec.insertBefore(div, sec.firstChild);
    });
    if (typeof VF6.renderIcons === 'function') VF6.renderIcons(document.getElementById('deck'));
  }

  /* ---- Bottom nav 5 tab + sheet Thêm ---- */
  var PRIMARY = [
    { id: 'mochi', label: 'Mochi', icon: 'sparkles' },
    { id: 'cockpit', label: 'Lái xe', icon: 'gauge' },
    { id: 'garage', label: 'Xe & Sạc', icon: 'led' },
    { id: 'chill', label: 'Chill', icon: 'music' },
    { id: 'more', label: 'Thêm', icon: 'shuffle' }
  ];
  var ALL_SCREENS = [
    { id: 'mochi', label: 'Mochi', desc: 'Mắt thần, chuyện cười, đố vui', icon: 'sparkles' },
    { id: 'cockpit', label: 'Lái xe', desc: 'Tốc độ, độ êm, HUD gương', icon: 'gauge' },
    { id: 'garage', label: 'Xe & Sạc', desc: 'Checklist, pin, sạc, bảo dưỡng', icon: 'led' },
    { id: 'trip', label: 'Hành trình', desc: 'Ghi chuyến, đỗ xe, lịch sử', icon: 'route' },
    { id: 'chill', label: 'Chill', desc: 'Cảnh + âm thanh thư giãn', icon: 'music' },
    { id: 'daily', label: 'Hôm nay', desc: 'Lịch tuần, SOS, tối OLED', icon: 'calendar' },
    { id: 'horoscope', label: 'Tử vi', desc: 'Ngày, tuần, tháng, năm', icon: 'moon' },
    { id: 'led', label: 'LED', desc: 'Neon theo nhạc, chữ chạy', icon: 'led' },
    { id: 'flip', label: 'Đồng hồ', desc: 'Flip Clock, hít thở', icon: 'flip' }
  ];

  function goTo(id) {
    var ok = VF6.v4 && typeof VF6.v4.goToScreenId === 'function' ? VF6.v4.goToScreenId(id) : false;
    if (ok) return true;
    /* Đang ở chế độ chỉ-yêu-thích/tập-trung mà màn bị ẩn: tắt chế độ đó rồi đi. */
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
    var primaryIds = PRIMARY.map(function (p) { return p.id; });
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
    nav.innerHTML = PRIMARY.map(function (p) {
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

    var sheet = document.createElement('div');
    sheet.id = 'v5-more-sheet';
    sheet.className = 'v5-sheet';
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');
    sheet.setAttribute('aria-label', 'Tất cả màn hình');
    var favs = [];
    try { favs = (VF6.v4 && VF6.v4.getUiConfig && VF6.v4.getUiConfig().favorites) || []; } catch (_) {}
    sheet.innerHTML =
      '<div class="sheet-header"><h2>Tất cả màn hình</h2>' +
      '<button type="button" class="icon-btn" id="v5-more-close" aria-label="Đóng danh sách màn hình">' +
      '<span class="ic" data-icon="x"></span></button></div>' +
      '<p class="card-subtitle">Vuốt ngang trên màn hình chính cũng chuyển màn được. ★ là màn yêu thích của bạn.</p>' +
      '<div class="v5-more-grid">' +
      ALL_SCREENS.map(function (s) {
        return '<button type="button" class="v5-more-btn" data-v5-go="' + s.id + '">' +
          (favs.indexOf(s.id) >= 0 ? '<span class="v5-fav" aria-hidden="true">★</span>' : '') +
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
    if (VF6.bus) VF6.bus.on('screen', updateNav);
    updateNav();
  }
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

      '<label style="display:block;margin-top:20px" for="v5-sync-passcode">Đồng bộ cài đặt theo passcode</label>' +
      '<p class="setting-help">Lưu theme, cỡ chữ, chế độ nói, thứ tự/yêu thích màn hình, hồ sơ tử vi, ' +
      'LED, dữ liệu Xe &amp; Sạc và URL máy chủ lên Google Sheet. Đổi máy hay xóa cache, nhập đúng passcode là khôi phục. ' +
      'Passcode được băm SHA-256 ngay trên máy trước khi gửi; máy chủ chỉ lưu bản băm, không lưu passcode gốc.</p>' +
      '<input id="v5-sync-passcode" type="password" inputmode="numeric" autocomplete="off" ' +
      'placeholder="Nhập passcode của bạn" aria-label="Passcode đồng bộ cài đặt" ' +
      'style="width:100%;min-height:56px;border-radius:16px;border:1px solid rgba(148,163,184,.3);background:rgba(2,6,23,.55);color:#F8FAFC;padding:12px 14px">' +
      '<div class="v5-sync-row">' +
      '<button type="button" id="v5-sync-push" class="btn-primary">Lưu cài đặt lên máy chủ</button>' +
      '<button type="button" id="v5-sync-pull" class="btn-secondary">Khôi phục từ máy chủ</button></div>' +
      '<p id="v5-sync-status" class="v5-status" aria-live="polite"></p>';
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
    $('v5-sync-push').addEventListener('click', function () { syncSettings('push'); });
    $('v5-sync-pull').addEventListener('click', function () { syncSettings('pull'); });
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
    out._v5 = { version: '5.0.1', savedAt: new Date().toISOString() };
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

  function syncSettings(direction) {
    var input = $('v5-sync-passcode');
    var passcode = input ? input.value.trim() : '';
    if (!passcode) { setSyncStatus('Hãy nhập passcode của bạn trước nhé.'); if (input) input.focus(); return; }
    var gasUrl = VF6.sync && VF6.sync.getGasUrl ? VF6.sync.getGasUrl() : '';
    if (!gasUrl) { setSyncStatus('Chưa có URL Google Apps Script. Nhập ở màn Hành trình → Cấu hình đồng bộ.'); return; }
    if (!navigator.onLine) { setSyncStatus('Đang offline. Cài đặt vẫn an toàn trên máy, có mạng hãy đồng bộ lại.'); return; }
    setSyncStatus(direction === 'push' ? 'Đang lưu cài đặt lên máy chủ…' : 'Đang tải cài đặt từ máy chủ…');
    sha256Hex(passcode).then(function (hash) {
      if (!hash || !/^[a-f0-9]{64}$/.test(hash)) throw new Error('Không băm được passcode trên trình duyệt này');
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
      if (input) input.value = '';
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

  /* ---- Màn Xe & Sạc ---- */
  var CHECK_ITEMS = [
    'Pin đủ cho chuyến đi', 'Lốp không xẹp, áp suất ổn', 'Gương chiếu hậu đã chỉnh',
    'Dây sạc / thẻ sạc mang theo', 'Nước uống + giấy tờ xe', 'Ghế và vô-lăng đúng tư thế'
  ];
  function todayKey() {
    var d = new Date();
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }
  var garage = Object.assign({
    checkDate: todayKey(), checks: {}, batteryPct: 80, capacityKwh: 59,
    consumption: 15, pricePerKwh: 3500, odo: 0, nextServiceOdo: 0, log: []
  }, readJSON(LS_GARAGE, {}) || {});
  if (garage.checkDate !== todayKey()) { garage.checkDate = todayKey(); garage.checks = {}; }
  if (!Array.isArray(garage.log)) garage.log = [];
  function saveGarage() { writeJSON(LS_GARAGE, garage); }

  function renderGarage() {
    var list = $('v5-check-list');
    if (list) {
      list.innerHTML = CHECK_ITEMS.map(function (label, i) {
        var done = !!garage.checks[i];
        return '<label class="v5-check' + (done ? ' done' : '') + '">' +
          '<input type="checkbox" data-v5-check="' + i + '"' + (done ? ' checked' : '') + '>' +
          '<span>' + esc(label) + '</span></label>';
      }).join('');
      list.querySelectorAll('[data-v5-check]').forEach(function (box) {
        box.addEventListener('change', function () {
          garage.checks[box.getAttribute('data-v5-check')] = box.checked;
          saveGarage(); renderGarage();
          var doneCount = CHECK_ITEMS.filter(function (_, i) { return garage.checks[i]; }).length;
          if (doneCount === CHECK_ITEMS.length) toast('Checklist đủ rồi. Chúc bác tài lăn bánh bình an!');
        });
      });
      var doneCount = CHECK_ITEMS.filter(function (_, i) { return garage.checks[i]; }).length;
      var prog = $('v5-check-progress');
      if (prog) prog.textContent = 'Đã xong ' + doneCount + '/' + CHECK_ITEMS.length + ' mục hôm nay';
    }
    var est = garageEstimate(garage);
    var setText = function (id, text) { var el = $(id); if (el) el.textContent = text; };
    setText('v5-range-km', est.rangeKm.toLocaleString('vi-VN') + ' km');
    setText('v5-energy-left', est.energyLeftKwh + ' kWh');
    setText('v5-topup-cost', fmtVnd(est.topUpCost));
    setText('v5-full-cost', fmtVnd(est.fullChargeCost));
    var remain = (Number(garage.nextServiceOdo) || 0) - (Number(garage.odo) || 0);
    setText('v5-service-status',
      !garage.nextServiceOdo ? 'Nhập mốc bảo dưỡng tiếp theo để Mochi nhắc giúp bạn.'
        : remain <= 0 ? 'Đã tới/quá mốc bảo dưỡng. Đặt lịch kiểm tra xe sớm nhé!'
          : remain <= 500 ? 'Sắp tới bảo dưỡng: còn khoảng ' + remain.toLocaleString('vi-VN') + ' km.'
            : 'Còn khoảng ' + remain.toLocaleString('vi-VN') + ' km nữa mới tới bảo dưỡng.');

    var totals = chargeTotals(garage.log);
    setText('v5-charge-summary',
      'Tháng này: ' + totals.monthKwh + ' kWh · ' + fmtVnd(totals.monthCost) +
      ' — Tổng đã ghi: ' + totals.totalKwh + ' kWh · ' + fmtVnd(totals.totalCost));
    var logEl = $('v5-charge-log');
    if (logEl) {
      if (!garage.log.length) {
        logEl.innerHTML = '<div class="empty-state">Chưa có lần sạc nào được ghi. Sạc xong nhập kWh và số tiền ở trên nhé.</div>';
      } else {
        logEl.innerHTML = garage.log.slice(0, 12).map(function (item, idx) {
          var d = new Date(item.ts);
          var when = isNaN(d) ? '' : d.toLocaleDateString('vi-VN') + ' ' +
            d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
          return '<div class="v5-log-item"><div class="v5-log-main"><b>' +
            esc(item.kwh) + ' kWh · ' + fmtVnd(item.cost) + '</b><span>' + esc(when) +
            (item.odo ? ' · ODO ' + Number(item.odo).toLocaleString('vi-VN') + ' km' : '') +
            '</span></div><button type="button" class="v5-log-del" data-v5-del="' + idx +
            '" aria-label="Xóa lần sạc này">✕</button></div>';
        }).join('');
        logEl.querySelectorAll('[data-v5-del]').forEach(function (b) {
          b.addEventListener('click', function () {
            garage.log.splice(Number(b.getAttribute('data-v5-del')), 1);
            saveGarage(); renderGarage();
          });
        });
      }
    }
  }

  function bindGarage() {
    var fields = [
      ['v5-battery-pct', 'batteryPct'], ['v5-capacity', 'capacityKwh'],
      ['v5-consumption', 'consumption'], ['v5-price', 'pricePerKwh'],
      ['v5-odo', 'odo'], ['v5-next-service', 'nextServiceOdo']
    ];
    fields.forEach(function (pair) {
      var el = $(pair[0]);
      if (!el) return;
      el.value = garage[pair[1]];
      el.addEventListener('input', function () {
        garage[pair[1]] = Number(el.value) || 0;
        saveGarage(); renderGarage();
      });
    });
    var add = $('v5-charge-add');
    if (add) add.addEventListener('click', function () {
      var kwh = Number(($('v5-charge-kwh') || {}).value) || 0;
      var cost = Number(($('v5-charge-cost') || {}).value) || 0;
      if (kwh <= 0) { toast('Nhập số kWh đã sạc trước nhé.'); return; }
      if (cost <= 0 && garage.pricePerKwh > 0) cost = Math.round(kwh * garage.pricePerKwh);
      garage.log.unshift({ ts: Date.now(), kwh: kwh, cost: cost, odo: Number(garage.odo) || 0 });
      garage.log = garage.log.slice(0, 200);
      saveGarage(); renderGarage();
      var k = $('v5-charge-kwh'), c = $('v5-charge-cost');
      if (k) k.value = ''; if (c) c.value = '';
      toast('Đã ghi lần sạc ' + kwh + ' kWh vào nhật ký.');
    });
    var share = $('v5-share-location');
    if (share) share.addEventListener('click', function () {
      var st = VF6.state || {};
      var text = (st.lat && st.lng)
        ? 'Vị trí xe của tôi: https://maps.google.com/?q=' + st.lat + ',' + st.lng
        : '';
      var done = function () { toast(text ? 'Đã sẵn sàng chia sẻ vị trí xe.' : 'Chưa có GPS. Bấm “Chạm bật GPS” ở thanh trên trước nhé.'); };
      if (text && navigator.share) {
        navigator.share({ title: 'Vị trí xe VF6', text: text }).then(done, function () {});
      } else if (text && navigator.clipboard) {
        navigator.clipboard.writeText(text).then(function () { toast('Đã sao chép link vị trí xe.'); }, done);
      } else done();
    });
    renderGarage();
  }

  function init() {
    applyPrefs(false);
    injectHeads();
    buildNav();
    buildSettings();
    applyPrefs(false);
    bindGarage();
    /* Đổi nhãn Daily cũ trong các nút tắt nếu còn */
    document.querySelectorAll('[data-go-screen="daily"] .lbl').forEach(function (el) { el.textContent = 'Hôm nay'; });
  }

  VF6.v5 = {
    version: '5.0.1',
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
