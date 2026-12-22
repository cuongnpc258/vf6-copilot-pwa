/* VF6 Copilot v6.3.0 — phân quyền + cập nhật ở màn chào, nút thoát full
   mờ, Mắt thần ban đêm, Đọc Báo RSS, Chill offline + 10 chủ đề,
   giao diện Sáng/Tối/Auto, lịch vạn niên chi tiết, LED full,
   đồng hồ +10 theme, Đọc Tử Vi. Phần thuần ở đầu test được bằng Node. */
(function () {
  'use strict';

  /* ================= Phần thuần (test được) ================= */
  var VERSION = '6.4.0';
  function clamp(v, lo, hi) { v = Number(v); if (!isFinite(v)) v = lo; return v < lo ? lo : (v > hi ? hi : v); }

  /* ---- 1) Phân quyền ---- */
  var PERM_DEFS = [
    { id: 'motion', label: 'Cảm biến chuyển động', hint: 'Nhận biết phanh gấp, ôm cua' },
    { id: 'gps', label: 'Định vị GPS', hint: 'Tốc độ, hành trình, đỗ xe' },
    { id: 'camera', label: 'Camera Mắt thần', hint: 'Canh tập trung / buồn ngủ' },
    { id: 'mic', label: 'Micro', hint: 'LED/Chill theo nhạc loa xe' },
    { id: 'voice', label: 'Âm thanh & giọng nói', hint: 'Mochi nói, chuông cảnh báo' },
    { id: 'wakelock', label: 'Giữ sáng màn hình', hint: 'Không tắt màn khi lái' }
  ];
  var PERM_LABELS = { granted: 'Đã bật', prompt: 'Chưa bật', denied: 'Bị chặn',
    unsupported: 'Không hỗ trợ', unknown: 'Chưa kiểm tra', checking: 'Đang kiểm tra…' };
  function normalizePermState(s) {
    return PERM_LABELS[s] ? s : 'unknown';
  }
  function permSummary(states) {
    var out = { granted: 0, total: PERM_DEFS.length, pending: [] };
    PERM_DEFS.forEach(function (d) {
      var s = normalizePermState(states && states[d.id]);
      if (s === 'granted') out.granted += 1;
      else if (s === 'prompt' || s === 'unknown') out.pending.push(d.id);
    });
    return out;
  }

  /* ---- 2) Nút thoát full mờ dần ---- */
  var DIM_AFTER_MS = 3500;
  function dimOpacity(openedAt, lastTapAt, now) {
    var base = Math.max(Number(openedAt) || 0, Number(lastTapAt) || 0);
    var age = (Number(now) || 0) - base;
    if (age < DIM_AFTER_MS) return 0.92;
    if (age < DIM_AFTER_MS + 900) return 0.45;
    return 0.16;
  }
  function isDimmed(openedAt, lastTapAt, now) {
    return dimOpacity(openedAt, lastTapAt, now) <= 0.2;
  }

  /* ---- 3) Mắt thần ban đêm ---- */
  /* Độ sáng trung bình 0..1 từ mảng RGBA lấy mẫu thưa. */
  function frameLuminance(rgba, stepPx) {
    if (!rgba || !rgba.length) return null;
    var step = Math.max(1, Math.floor(stepPx || 16)) * 4;
    var sum = 0, n = 0;
    for (var i = 0; i + 2 < rgba.length; i += step) {
      sum += (0.2126 * rgba[i] + 0.7152 * rgba[i + 1] + 0.0722 * rgba[i + 2]) / 255;
      n += 1;
    }
    return n ? sum / n : null;
  }
  /* Hệ số tăng sáng thích ứng: tối vừa tăng mạnh, tối quá thì tăng vừa
     phải để không khuếch đại nhiễu thành mặt giả. */
  function nightGain(lum) {
    if (lum === null || lum === undefined || !isFinite(lum)) return 1;
    if (lum >= 0.34) return 1;
    if (lum >= 0.22) return 1.45;
    if (lum >= 0.13) return 1.95;
    if (lum >= 0.07) return 2.45;
    if (lum >= 0.035) return 2.8;
    return 3.0;
  }
  function nightGamma(lum) {
    if (lum === null || lum === undefined || !isFinite(lum) || lum >= 0.34) return 1;
    return lum >= 0.13 ? 0.72 : 0.6;
  }
  /* mode: auto|on|off. Trả {active, gain, gamma, tooDark}. */
  function nightDecision(mode, lum) {
    var m = ['auto', 'on', 'off'].indexOf(mode) >= 0 ? mode : 'auto';
    var dark = lum !== null && lum !== undefined && isFinite(lum) && lum < 0.30;
    var active = m === 'on' || (m === 'auto' && dark);
    return {
      active: active,
      gain: active ? nightGain(lum === null || lum === undefined ? 0.1 : lum) : 1,
      gamma: active ? nightGamma(lum === null || lum === undefined ? 0.1 : lum) : 1,
      tooDark: lum !== null && lum !== undefined && isFinite(lum) && lum < 0.035,
      luminance: (lum === null || lum === undefined) ? null : lum
    };
  }
  /* Hiệu chỉnh độ tin cậy ban đêm minh bạch: khung tối thì trừ điểm
     theo mức tối, KHÔNG cộng điểm giả. Tăng sáng giúp landmark rõ hơn
     nên mức trừ nhẹ hơn khi đã bật tăng sáng. */
  function nightConfidence(rawQuality, lum, enhanced) {
    var q = clamp(rawQuality, 0, 100);
    if (lum === null || lum === undefined || !isFinite(lum) || lum >= 0.30) return Math.round(q);
    var penalty = lum >= 0.18 ? 8 : (lum >= 0.10 ? 14 : (lum >= 0.05 ? 20 : 26));
    if (enhanced) penalty = Math.round(penalty * 0.55);
    return Math.round(clamp(q - penalty, 0, 100));
  }

  /* ---- 4) Cập nhật phiên bản ---- */
  /* Quyết định hành động cập nhật, chống vòng lặp reload:
     - offline: báo offline, giữ bản hiện tại
     - có waiting worker + auto: kích hoạt 1 lần (session flag)
     - có waiting + thủ công: chờ người dùng bấm
     - đã reload cho bản này rồi: không reload nữa */
  function updateDecision(o) {
    o = o || {};
    if (!o.online) return { action: 'offline', label: 'Đang offline — dùng bản hiện tại' };
    if (!o.hasWaiting) return { action: 'uptodate', label: 'Đã là bản mới nhất' };
    if (o.alreadyReloadedForWaiting) return { action: 'uptodate', label: 'Đã cập nhật xong' };
    if (o.auto || o.manualConfirmed) return { action: 'activate', label: 'Đang cập nhật bản mới…' };
    return { action: 'prompt', label: 'Có bản mới — bấm Cập nhật ngay' };
  }

  /* ---- 5) Đọc Báo RSS ---- */
  var NEWS_SOURCES = [
    { id: 'tuoitre-home', name: 'Tuổi Trẻ', url: 'https://tuoitre.vn/home.rss', maxAgeH: 48 },
    { id: 'tuoitre-suckhoe', name: 'Tuổi Trẻ Sức khỏe', url: 'https://tuoitre.vn/suc-khoe.rss', maxAgeH: 48 },
    { id: 'vnexpress-xemnhieu', name: 'VnExpress Xem nhiều', url: 'https://vnexpress.net/rss/tin-xem-nhieu.rss', maxAgeH: 48 },
    { id: 'vnexpress-spotlight', name: 'VnExpress Spotlight', url: 'https://vnexpress.net/rss/spotlight.rss', maxAgeH: 168 }
  ];
  function decodeEntities(s) {
    return String(s == null ? '' : s)
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
      .replace(/&#0?39;|&apos;/g, "'").replace(/&nbsp;/g, ' ')
      .replace(/&#(\d+);/g, function (_, n) { return String.fromCharCode(Number(n)); })
      .replace(/&#x([0-9a-fA-F]+);/g, function (_, n) { return String.fromCharCode(parseInt(n, 16)); })
      .replace(/&amp;/g, '&');
  }
  function stripHtml(s) {
    return decodeEntities(s)
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }
  function tagText(block, tag) {
    var re = new RegExp('<' + tag + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + tag + '>', 'i');
    var m = String(block).match(re);
    return m ? stripHtml(m[1]) : '';
  }
  /* Parser RSS thuần (chạy cả Node lẫn trình duyệt, không cần DOMParser). */
  function parseRss(xml, source) {
    var items = [];
    var blocks = String(xml || '').match(/<item(?:\s[^>]*)?>[\s\S]*?<\/item>/gi) || [];
    blocks.forEach(function (b) {
      var title = tagText(b, 'title');
      var desc = tagText(b, 'description');
      var link = tagText(b, 'link');
      var pub = tagText(b, 'pubDate') || tagText(b, 'dc:date');
      var ts = pub ? Date.parse(pub) : NaN;
      if (!title && !desc) return;
      items.push({
        title: title, description: desc, link: link,
        pubDate: isFinite(ts) ? new Date(ts).toISOString() : '',
        ts: isFinite(ts) ? ts : 0,
        source: source ? source.name : '', sourceId: source ? source.id : ''
      });
    });
    return items;
  }
  function newsKey(item) {
    var link = String((item && item.link) || '').split('?')[0].replace(/\/$/, '').toLowerCase();
    if (link) return 'l:' + link;
    return 't:' + String((item && item.title) || '').toLowerCase().replace(/\s+/g, ' ').trim();
  }
  /* Lọc tuổi bài + khử trùng + sắp mới nhất trước. maxAgeHBySource:
     {sourceId: giờ} ghi đè mặc định từng nguồn; globalMaxAgeH nếu >0
     thì lấy min với từng nguồn (setup người dùng). */
  function filterNews(items, nowMs, opts) {
    opts = opts || {};
    var seen = {};
    var out = [];
    (items || []).forEach(function (it) {
      if (!it || (!it.title && !it.description)) return;
      var src = null;
      NEWS_SOURCES.forEach(function (s) { if (s.id === it.sourceId) src = s; });
      var maxAgeH = src ? src.maxAgeH : 48;
      if (opts.maxAgeHBySource && opts.maxAgeHBySource[it.sourceId]) {
        maxAgeH = Number(opts.maxAgeHBySource[it.sourceId]) || maxAgeH;
      }
      if (Number(opts.globalMaxAgeH) > 0) maxAgeH = Math.min(maxAgeH, Number(opts.globalMaxAgeH));
      var ts = Number(it.ts) || (it.pubDate ? Date.parse(it.pubDate) : 0);
      if (!ts || !isFinite(ts)) return; /* không rõ ngày = bỏ, tránh tin cũ */
      if (nowMs - ts > maxAgeH * 3600 * 1000) return;
      if (ts - nowMs > 6 * 3600 * 1000) return; /* ngày tương lai bất thường */
      var k = newsKey(it);
      if (seen[k]) return;
      seen[k] = 1;
      out.push(it);
    });
    out.sort(function (a, b) { return (Number(b.ts) || 0) - (Number(a.ts) || 0); });
    var cap = Number(opts.cap) > 0 ? Number(opts.cap) : 40;
    return out.slice(0, cap);
  }
  function normalizeNewsSettings(raw) {
    var d = { sources: {}, autoDaily: true, batchSize: 2, restSec: 30,
      maxAgeH: 0, readTitle: true };
    NEWS_SOURCES.forEach(function (s) { d.sources[s.id] = true; });
    if (raw && typeof raw === 'object') {
      if (raw.sources && typeof raw.sources === 'object') {
        NEWS_SOURCES.forEach(function (s) {
          if (typeof raw.sources[s.id] === 'boolean') d.sources[s.id] = raw.sources[s.id];
        });
      }
      d.autoDaily = raw.autoDaily !== false;
      d.batchSize = Math.round(clamp(raw.batchSize || 2, 1, 5));
      d.restSec = Math.round(clamp(raw.restSec === undefined ? 30 : raw.restSec, 0, 180));
      d.maxAgeH = Math.round(clamp(raw.maxAgeH || 0, 0, 336));
      d.readTitle = raw.readTitle !== false;
    }
    return d;
  }
  /* Gói báo có cần quét lại không: chưa có, khác ngày, hoặc quá 6 giờ. */
  function newsNeedsRefresh(pack, nowMs, todayStr) {
    if (!pack || !Array.isArray(pack.items) || !pack.items.length) return true;
    if (pack.date !== todayStr) return true;
    return nowMs - (Number(pack.fetchedAt) || 0) > 6 * 3600 * 1000;
  }
  /* Máy trạng thái đọc báo theo lô: đọc batchSize bài, giữa 2 bài nghỉ
     restSec, hết lô thì chờ bấm tiếp (hoặc hết danh sách thì ngưng). */
  function createNewsReader(cfg) {
    var batchSize = Math.max(1, Math.round((cfg && cfg.batchSize) || 2));
    var restSec = Math.max(0, Number(cfg && cfg.restSec) || 0);
    var total = Math.max(0, Math.round((cfg && cfg.total) || 0));
    var idx = Math.max(0, Math.round((cfg && cfg.startIndex) || 0));
    var inBatch = 0;
    var state = total > idx ? 'ready' : 'done';
    return {
      state: function () { return state; },
      index: function () { return idx; },
      /* Bắt đầu/tiếp tục đọc bài hiện tại. */
      next: function () {
        if (state === 'done' || idx >= total) { state = 'done'; return { action: 'done' }; }
        state = 'reading';
        return { action: 'read', index: idx };
      },
      /* Bài vừa đọc xong: quyết định nghỉ / bài tiếp / hết lô / hết tin. */
      finishedOne: function () {
        idx += 1; inBatch += 1;
        if (idx >= total) { state = 'done'; return { action: 'done', index: idx }; }
        if (inBatch >= batchSize) {
          inBatch = 0; state = 'batch-done';
          return { action: 'batch-done', index: idx, restSec: restSec };
        }
        state = 'resting';
        return { action: 'rest', index: idx, restSec: restSec };
      },
      resumeAfterRest: function () {
        if (state !== 'resting' && state !== 'batch-done') return { action: state };
        return this.next();
      },
      skip: function () {
        if (idx < total) idx += 1;
        inBatch = 0;
        if (idx >= total) { state = 'done'; return { action: 'done', index: idx }; }
        state = 'ready';
        return { action: 'ready', index: idx };
      }
    };
  }
  function newsSpeechText(item, readTitle) {
    if (!item) return '';
    var parts = [];
    if (item.source) parts.push('Tin từ ' + item.source + '.');
    if (readTitle && item.title) parts.push(item.title.replace(/\s+/g, ' ').trim() + '.');
    if (item.description) parts.push(item.description);
    return parts.join(' ').replace(/\s+/g, ' ').trim();
  }

  /* ---- 6) Chill: 10 chủ đề mới (hình + âm thanh tổng hợp offline) ---- */
  var CHILL_NEW_SCENES = [
    { id: 'stream', name: 'Suối trong rừng', sound: 'stream', category: 'relax' },
    { id: 'campfire', name: 'Lửa trại đêm', sound: 'fire', category: 'relax' },
    { id: 'windchime', name: 'Chuông gió hiên nhà', sound: 'chime', category: 'relax' },
    { id: 'rainroof', name: 'Mưa mái tôn quê', sound: 'rain', category: 'sleep' },
    { id: 'seabreeze', name: 'Gió biển sớm', sound: 'ocean', category: 'relax' },
    { id: 'loficafe', name: 'Lo-fi quán nhỏ', sound: 'lofi', category: 'music' },
    { id: 'pianonight', name: 'Piano điện đêm', sound: 'piano', category: 'sleep' },
    { id: 'alphawave', name: 'Sóng Alpha thư giãn', sound: 'alpha', category: 'focus' },
    { id: 'cricket', name: 'Đêm côn trùng quê', sound: 'cricket', category: 'sleep' },
    { id: 'bamboowind', name: 'Gió qua rừng tre', sound: 'stream', category: 'focus' }
  ];

  /* ---- 7) Giao diện Sáng / Tối / Auto ---- */
  /* Auto: sáng 6h–18h, tối 18h–6h (giờ máy). */
  function resolveThemeMode(mode, hour) {
    var m = ['light', 'dark', 'auto'].indexOf(mode) >= 0 ? mode : 'auto';
    if (m !== 'auto') return m;
    var h = ((Math.floor(Number(hour) || 0) % 24) + 24) % 24;
    return (h >= 6 && h < 18) ? 'light' : 'dark';
  }

  /* ---- 10) Đồng hồ +10 theme trending 2026 ---- */
  var CLOCK_NEW_THEMES = [
    { id: 'flip-matcha', label: 'Matcha sữa đá', kind: 'flip' },
    { id: 'led-sunset', label: 'Hoàng hôn neon', kind: 'led' },
    { id: 'flip-cream', label: 'Kem vani tối giản', kind: 'flip' },
    { id: 'led-cyber', label: 'Cyberpunk 2077', kind: 'led' },
    { id: 'flip-lavender', label: 'Oải hương mơ', kind: 'flip' },
    { id: 'led-gold', label: 'Vàng hồng sang', kind: 'led' },
    { id: 'flip-forest', label: 'Rừng thông sớm', kind: 'flip' },
    { id: 'led-bubble', label: 'Bong bóng kẹo', kind: 'led' },
    { id: 'flip-ink', label: 'Mực tàu thư pháp', kind: 'flip' },
    { id: 'led-rainbow2', label: 'Cầu vồng pastel', kind: 'led' }
  ];

  /* ---- 8) Lịch vạn niên ---- */
  var CAN = ['Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỵ', 'Canh', 'Tân', 'Nhâm', 'Quý'];
  CAN[5] = 'Kỷ';
  var CHI = ['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi'];
  var NAP_AM = [
    'Hải Trung Kim', 'Lư Trung Hỏa', 'Đại Lâm Mộc', 'Lộ Bàng Thổ', 'Kiếm Phong Kim',
    'Sơn Đầu Hỏa', 'Giản Hạ Thủy', 'Thành Đầu Thổ', 'Bạch Lạp Kim', 'Dương Liễu Mộc',
    'Tuyền Trung Thủy', 'Ốc Thượng Thổ', 'Tích Lịch Hỏa', 'Tùng Bách Mộc', 'Trường Lưu Thủy',
    'Sa Trung Kim', 'Sơn Hạ Hỏa', 'Bình Địa Mộc', 'Bích Thượng Thổ', 'Kim Bạch Kim',
    'Phú Đăng Hỏa', 'Thiên Hà Thủy', 'Đại Trạch Thổ', 'Thoa Xuyến Kim', 'Tang Đố Mộc',
    'Đại Khê Thủy', 'Sa Trung Thổ', 'Thiên Thượng Hỏa', 'Thạch Lựu Mộc', 'Đại Hải Thủy'
  ];
  var HANH_OF_NAP = function (nap) {
    if (/Kim$/.test(nap)) return 'Kim';
    if (/Mộc$/.test(nap)) return 'Mộc';
    if (/Thủy$/.test(nap)) return 'Thủy';
    if (/Hỏa$/.test(nap)) return 'Hỏa';
    return 'Thổ';
  };
  var TRUC = [
    { name: 'Kiến', level: 'Tốt', good: ['Khởi sự việc mới', 'Gặp gỡ đối tác', 'Lập kế hoạch'],
      bad: ['Động thổ lớn', 'Tranh chấp'], note: 'Hợp khởi đầu, đặt nền móng cho việc mới.' },
    { name: 'Trừ', level: 'Tốt', good: ['Dọn dẹp, thanh lọc', 'Chữa bệnh, bỏ thói quen xấu', 'Giải quyết tồn đọng'],
      bad: ['Cưới hỏi', 'Khai trương'], note: 'Hợp loại bỏ cái cũ, làm sạch mọi thứ.' },
    { name: 'Mãn', level: 'Cân bằng', good: ['Thu hoạch, tổng kết', 'Tích lũy, tiết kiệm', 'Hoàn thiện việc dang dở'],
      bad: ['Khởi sự mạo hiểm', 'Cho vay lớn'], note: 'Ngày đầy đủ, hợp thu về và giữ gìn.' },
    { name: 'Bình', level: 'Cân bằng', good: ['Việc thường ngày', 'Hòa giải, đàm phán nhẹ', 'Sắp xếp lại công việc'],
      bad: ['Quyết định lớn vội vàng', 'Kiện tụng'], note: 'Ngày bình hòa, làm việc đều tay là tốt nhất.' },
    { name: 'Định', level: 'Tốt', good: ['Ký kết, chốt thỏa thuận', 'Ổn định tổ chức', 'Đặt lịch dài hạn'],
      bad: ['Thay đổi đột ngột', 'Di chuyển xa vội'], note: 'Hợp chốt việc, giữ ổn định lâu dài.' },
    { name: 'Chấp', level: 'Cân bằng', good: ['Giữ gìn, bảo quản', 'Theo đuổi mục tiêu cũ', 'Rèn luyện kỷ luật'],
      bad: ['Buông bỏ giữa chừng', 'Mở việc mới lớn'], note: 'Hợp kiên trì nắm giữ, không nên đổi hướng.' },
    { name: 'Phá', level: 'Thận trọng', good: ['Gỡ rối hệ thống', 'Sửa sai quy trình', 'Phá dỡ phần không còn phù hợp'],
      bad: ['Khai trương', 'Cưới hỏi', 'Cam kết lớn'], note: 'Hợp việc tháo gỡ, sửa sai; không thuận cho việc cần tính khởi tạo.' },
    { name: 'Nguy', level: 'Thận trọng', good: ['Việc nhẹ, quan sát', 'Chuẩn bị phương án dự phòng', 'Nghỉ ngơi hồi sức'],
      bad: ['Mạo hiểm', 'Đi xa, leo trèo', 'Đầu tư rủi ro'], note: 'Ngày cần cẩn trọng, tránh việc nguy hiểm.' },
    { name: 'Thành', level: 'Tốt', good: ['Hoàn thành dự án', 'Khai trương, ra mắt', 'Ký kết hợp đồng'],
      bad: ['Kiện tụng', 'Tranh cãi'], note: 'Hợp hoàn thành và gặt kết quả.' },
    { name: 'Thu', level: 'Cân bằng', good: ['Thu hồi công nợ', 'Gom góp, tích trữ', 'Học hỏi, tiếp thu'],
      bad: ['Xuất hành xa', 'Chi tiêu lớn'], note: 'Hợp thu vào, không hợp xuất ra.' },
    { name: 'Khai', level: 'Tốt', good: ['Khai trương, mở bán', 'Bắt đầu học việc mới', 'Xuất hành, giao thương'],
      bad: ['Động thổ', 'Chôn cất'], note: 'Hợp mở đầu, thông thương mọi việc.' },
    { name: 'Bế', level: 'Thận trọng', good: ['Việc nội bộ, kín đáo', 'Tổng kết, lưu trữ', 'Nghỉ ngơi, tĩnh dưỡng'],
      bad: ['Khai trương', 'Gặp gỡ quan trọng', 'Xuất hành'], note: 'Ngày khép lại, hợp việc thầm lặng bên trong.' }
  ];
  /* Trực theo tháng âm: tháng 1 = Dần. Tháng Tý (11) gặp ngày Ngọ => Phá. */
  function trucFor(lunarMonth, dayChiIdx) {
    var monthChi = ((Number(lunarMonth) + 1) % 12 + 12) % 12;
    var idx = ((Number(dayChiIdx) - monthChi) % 12 + 12) % 12;
    return { index: idx, monthChi: monthChi, monthChiName: CHI[monthChi], truc: TRUC[idx] };
  }
  function canChiDay(jd) {
    var can = ((jd + 9) % 10 + 10) % 10;
    var chi = ((jd + 1) % 12 + 12) % 12;
    var cycle = ((jd + 49) % 60 + 60) % 60;
    /* Kiểm tra chéo: cycle phải khớp can/chi; nếu lệch thì suy từ can/chi. */
    if (cycle % 10 !== can || cycle % 12 !== chi) {
      for (var i = 0; i < 60; i++) if (i % 10 === can && i % 12 === chi) { cycle = i; break; }
    }
    var nap = NAP_AM[Math.floor(cycle / 2)];
    return { can: can, chi: chi, canName: CAN[can], chiName: CHI[chi],
      name: CAN[can] + ' ' + CHI[chi], cycle: cycle, napAm: nap, hanh: HANH_OF_NAP(nap) };
  }
  function canChiMonth(lunarMonth, lunarYear) {
    var yearCan = ((lunarYear + 6) % 10 + 10) % 10;
    var can = ((yearCan * 2 + Number(lunarMonth) + 1) % 10 + 10) % 10;
    var chi = ((Number(lunarMonth) + 1) % 12 + 12) % 12;
    return { can: can, chi: chi, name: CAN[can] + ' ' + CHI[chi] };
  }
  var HOANG_DAO = {
    0: [0, 1, 3, 6, 8, 9], 6: [0, 1, 3, 6, 8, 9],
    1: [2, 3, 5, 8, 10, 11], 7: [2, 3, 5, 8, 10, 11],
    2: [0, 1, 4, 5, 7, 10], 8: [0, 1, 4, 5, 7, 10],
    3: [0, 2, 3, 6, 7, 9], 9: [0, 2, 3, 6, 7, 9],
    4: [2, 4, 5, 8, 9, 11], 10: [2, 4, 5, 8, 9, 11],
    5: [1, 4, 6, 7, 10, 11], 11: [1, 4, 6, 7, 10, 11]
  };
  function hoangDaoHours(dayChiIdx) {
    return (HOANG_DAO[dayChiIdx] || []).map(function (c) {
      var start = (c * 2 + 23) % 24;
      var end = (start + 2) % 24;
      return { chi: CHI[c], range: start + 'h–' + end + 'h' };
    });
  }
  var HY_THAN = ['Đông Bắc', 'Tây Bắc', 'Tây Nam', 'Chính Nam', 'Đông Nam',
    'Đông Bắc', 'Tây Bắc', 'Tây Nam', 'Chính Nam', 'Đông Nam'];
  var TAI_THAN = ['Đông Nam', 'Chính Đông', 'Chính Bắc', 'Chính Tây', 'Chính Bắc',
    'Đông Nam', 'Chính Đông', 'Chính Bắc', 'Chính Tây', 'Chính Bắc'];
  var HANH_DESC = {
    Kim: 'Phù hợp các việc cần tính kỷ luật, chuẩn xác và quyết đoán.',
    Mộc: 'Phù hợp các việc cần sáng tạo, nuôi dưỡng và phát triển dài hạn.',
    Thủy: 'Phù hợp các việc cần linh hoạt, giao tiếp và thích ứng nhanh.',
    Hỏa: 'Phù hợp các việc cần nhiệt huyết, lan tỏa và tạo động lực.',
    Thổ: 'Phù hợp các việc cần bền bỉ, ổn định và xây nền vững chắc.'
  };
  var SEASON_NOTE = [
    'Mùa đông hợp rà soát, chuẩn bị nguồn lực và xây nền cho chu kỳ kế tiếp.',
    'Mùa xuân hợp khởi động kế hoạch mới và gieo mầm ý tưởng.',
    'Mùa hè hợp tăng tốc, mở rộng và tận dụng đà đang có.',
    'Mùa thu hợp thu hoạch, tổng kết và giữ lại phần tinh túy.'
  ];
  function seedHash(str) {
    var h = 2166136261;
    var s = String(str || '');
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function seededPick(arr, seed, salt) {
    if (!arr || !arr.length) return '';
    return arr[seedHash(seed + '|' + salt) % arr.length];
  }
  var AREA_LINES = {
    work: ['Dễ tạo tiến độ nếu có kế hoạch rõ và ưu tiên đúng việc.',
      'Hợp xử lý việc tồn đọng, chốt đầu mối rõ ràng với đồng nghiệp.',
      'Nên làm việc quan trọng vào buổi sáng khi đầu óc tỉnh táo nhất.',
      'Tránh ôm đồm; làm chắc từng việc một sẽ hiệu quả hơn.'],
    finance: ['Phù hợp rà soát ngân sách, chốt khoản mục quan trọng.',
      'Hợp tiết kiệm, tránh chi tiêu theo cảm xúc nhất thời.',
      'Có lộc nhỏ nếu biết nắm cơ hội, nhưng đừng tham lớn.',
      'Nên kiểm tra lại các khoản định kỳ, cắt phần không cần thiết.'],
    study: ['Dễ hấp thụ kiến thức mới và hoàn thành phần việc trí tuệ.',
      'Hợp ôn lại nền tảng, ghi chép hệ thống để nhớ lâu.',
      'Đọc thêm một chủ đề mới sẽ mở ra góc nhìn hay.',
      'Nên học theo phiên ngắn, nghỉ mắt đều đặn.'],
    travel: ['Ưu tiên an toàn và hạn chế lịch trình dày đặc, chừa thêm biên độ thời gian khi đi lại.',
      'Đi lại thuận lợi nếu xuất hành đúng giờ hoàng đạo và kiểm tra xe trước.',
      'Hợp chuyến đi ngắn, tránh lái xe khi mệt hoặc trời mưa lớn.',
      'Nên giữ khoảng cách an toàn, Mochi sẽ canh đường cùng bạn.'],
    family: ['Tránh tranh luận gay gắt, ưu tiên lắng nghe.',
      'Hợp quây quần, hỏi thăm người thân sau giờ làm.',
      'Một lời cảm ơn nhỏ hôm nay sẽ làm nhà ấm hơn nhiều.',
      'Nên dành thời gian cho con cái/người thân, bỏ điện thoại xuống một lúc.']
  };
  /* Chi tiết vạn niên 1 ngày. lunar: {day,month,year,leap,canChi} từ
     solarToLunar v6.2; jd: Julian day. */
  function vanNienDetail(solar, lunar, jd) {
    var day = canChiDay(jd);
    var month = canChiMonth(lunar.month, lunar.year);
    var t = trucFor(lunar.month, day.chi);
    var season = (solar.m === 12 || solar.m <= 2) ? 0 : (solar.m <= 5 ? 1 : (solar.m <= 8 ? 2 : 3));
    var base = { 'Tốt': 78, 'Cân bằng': 66, 'Thận trọng': 54 }[t.truc.level] || 64;
    var score = Math.round(clamp(base + (seedHash(solar.y + '-' + solar.m + '-' + solar.d + '|score') % 17) - 6, 38, 95));
    var seed = solar.y + '-' + solar.m + '-' + solar.d;
    var priorityPool = ['Ký kết hợp đồng', 'Kiểm tra chất lượng', 'Rà soát pháp lý', 'Dọn dẹp dữ liệu',
      'Gặp gỡ đối tác', 'Hoàn thiện báo cáo', 'Chăm sóc sức khỏe', 'Lên kế hoạch tuần mới'];
    var limitPool = ['Chi tiêu cảm tính', 'Cam kết thiếu căn cứ', 'Bỏ qua chi tiết nhỏ',
      'Quyết định khi đang mệt', 'Tranh luận hơn thua', 'Lái xe vội vàng'];
    function pickN(pool, n, salt) {
      var out = [], used = {};
      for (var i = 0; i < pool.length && out.length < n; i++) {
        var v = seededPick(pool, seed, salt + i);
        if (!used[v]) { used[v] = 1; out.push(v); }
      }
      return out;
    }
    return {
      solar: solar, lunar: lunar, dayCanChi: day, monthCanChi: month,
      yearCanChi: lunar.canChi, truc: t.truc, trucIndex: t.index,
      monthChiName: t.monthChiName, hanh: day.hanh, napAm: day.napAm,
      score: score, level: t.truc.level,
      intro: HANH_DESC[day.hanh] + ' ' + SEASON_NOTE[season],
      areas: {
        work: seededPick(AREA_LINES.work, seed, 'work'),
        finance: seededPick(AREA_LINES.finance, seed, 'fin'),
        study: seededPick(AREA_LINES.study, seed, 'study'),
        travel: seededPick(AREA_LINES.travel, seed, 'travel'),
        family: seededPick(AREA_LINES.family, seed, 'family')
      },
      priority: pickN(priorityPool, 4, 'pri'),
      limit: pickN(limitPool, 3, 'lim'),
      hoangDao: hoangDaoHours(day.chi),
      hyThan: HY_THAN[day.can], taiThan: TAI_THAN[day.can]
    };
  }

  /* ---- 11) Tử vi đọc thành tiếng (seed hồ sơ + ngày) ---- */
  var HORO_LINES = {
    overview: ['Hôm nay năng lượng của bạn khá ổn định, càng bình tĩnh càng thấy cơ hội.',
      'Một ngày hợp làm việc có kế hoạch, tránh quyết định vội khi đang mệt.',
      'Mochi thấy hôm nay bạn có duyên với những cuộc gặp gỡ nhẹ nhàng, vui vẻ.',
      'Hôm nay hợp dọn dẹp lại mọi thứ, từ bàn làm việc tới lịch trình lái xe.'],
    work: ['Công việc dễ tạo tiến độ nếu ưu tiên đúng việc quan trọng nhất trước.',
      'Hợp chốt các đầu việc tồn đọng và báo cáo rõ ràng với đồng nghiệp.',
      'Tránh tranh luận hơn thua nơi làm việc, lắng nghe sẽ được việc hơn.'],
    finance: ['Tài chính hợp rà soát chi tiêu, tránh mua sắm theo cảm xúc.',
      'Có thể có lộc nhỏ, nhưng giữ tiền chắc tay vẫn là thượng sách.',
      'Hợp tiết kiệm cho mục tiêu dài hạn của gia đình.'],
    health: ['Sức khỏe cần chú ý giấc ngủ và uống đủ nước, nhất là khi lái xe đường dài.',
      'Hợp vận động nhẹ, giãn cơ vai gáy sau mỗi chặng lái.',
      'Đôi mắt cần nghỉ ngơi, đừng nhìn màn hình quá lâu buổi tối.'],
    love: ['Gia đạo ấm áp nếu bạn dành thời gian lắng nghe người thân.',
      'Một lời hỏi thăm nhỏ hôm nay có giá trị hơn món quà lớn.',
      'Tránh nóng giận chuyện nhỏ, nhà là nơi để về thật bình yên.'],
    travel: ['Di chuyển ưu tiên an toàn, giữ khoảng cách và không lái khi buồn ngủ.',
      'Xuất hành hợp giờ hoàng đạo, kiểm tra lốp và pin xe trước khi đi xa.',
      'Đường đi có thể đông hơn thường lệ, chừa thêm thời gian dự phòng.'],
    advice: ['Lời khuyên của Mochi: lái xe thong thả, về nhà bình an là thắng lớn nhất.',
      'Mochi nhắc: mệt thì dừng nghỉ, đừng cố lái khi mắt đã díu lại.',
      'Hôm nay cứ mỉm cười nhiều hơn, Mochi ở ghế phụ cổ vũ bạn đây.']
  };
  function horoscopeSpeech(profile, solar, lunar, jd) {
    profile = profile || {};
    var name = String(profile.name || '').trim();
    var seed = (name + '|' + (profile.dob || '') + '|' + (profile.gender || '') +
      '|' + (profile.birthHour || '') + '|' + solar.y + '-' + solar.m + '-' + solar.d);
    var vn = vanNienDetail(solar, lunar, jd);
    var colors = ['xanh ngọc', 'vàng ấm', 'hồng phấn', 'trắng sữa', 'xanh biển', 'tím nhạt', 'cam đất'];
    var luckyNum = 1 + (seedHash(seed + '|num') % 99);
    var luckyColor = seededPick(colors, seed, 'color');
    var luckyHour = vn.hoangDao.length ? seededPick(vn.hoangDao, seed, 'hour').range : 'buổi sáng';
    var parts = [
      'Mochi đọc tử vi hôm nay cho ' + (name || 'bác tài') + ' đây.',
      'Hôm nay là ngày ' + solar.d + ' tháng ' + solar.m + ' năm ' + solar.y +
        ', tức ngày ' + lunar.day + ' tháng ' + lunar.month + (lunar.leap ? ' nhuận' : '') +
        ' âm lịch, năm ' + lunar.canChi + '. Ngày ' + vn.dayCanChi.name +
        ', hành ' + vn.hanh + ', Trực ' + vn.truc.name + ', điểm ngày ' + vn.score + ' trên 100.',
      'Tổng quan: ' + seededPick(HORO_LINES.overview, seed, 'ov'),
      'Công việc: ' + seededPick(HORO_LINES.work, seed, 'wk'),
      'Tài chính: ' + seededPick(HORO_LINES.finance, seed, 'fn'),
      'Sức khỏe: ' + seededPick(HORO_LINES.health, seed, 'hl'),
      'Tình cảm gia đạo: ' + seededPick(HORO_LINES.love, seed, 'lv'),
      'Di chuyển: ' + seededPick(HORO_LINES.travel, seed, 'tv'),
      'Nên làm: ' + vn.truc.good.join(', ') + '. Nên tránh: ' + vn.truc.bad.join(', ') + '.',
      'Màu may mắn hôm nay là ' + luckyColor + ', số may mắn ' + luckyNum +
        ', giờ đẹp ' + luckyHour + ', hướng xuất hành tốt ' + vn.hyThan + '.',
      seededPick(HORO_LINES.advice, seed, 'ad'),
      'Tử vi chỉ để tham khảo cho vui, an toàn lái xe mới là thật nhé.'
    ];
    return { text: parts.join(' '), parts: parts, vanNien: vn,
      luckyNumber: luckyNum, luckyColor: luckyColor, luckyHour: luckyHour };
  }

  var PURE = {
    VERSION: VERSION, PERM_DEFS: PERM_DEFS, PERM_LABELS: PERM_LABELS,
    normalizePermState: normalizePermState, permSummary: permSummary,
    DIM_AFTER_MS: DIM_AFTER_MS, dimOpacity: dimOpacity, isDimmed: isDimmed,
    frameLuminance: frameLuminance, nightGain: nightGain, nightGamma: nightGamma,
    nightDecision: nightDecision, nightConfidence: nightConfidence,
    updateDecision: updateDecision,
    NEWS_SOURCES: NEWS_SOURCES, decodeEntities: decodeEntities, stripHtml: stripHtml,
    parseRss: parseRss, newsKey: newsKey, filterNews: filterNews,
    normalizeNewsSettings: normalizeNewsSettings, newsNeedsRefresh: newsNeedsRefresh,
    createNewsReader: createNewsReader, newsSpeechText: newsSpeechText,
    CHILL_NEW_SCENES: CHILL_NEW_SCENES, resolveThemeMode: resolveThemeMode,
    CLOCK_NEW_THEMES: CLOCK_NEW_THEMES,
    CAN: CAN, CHI: CHI, TRUC: TRUC, trucFor: trucFor, canChiDay: canChiDay,
    canChiMonth: canChiMonth, hoangDaoHours: hoangDaoHours,
    vanNienDetail: vanNienDetail, horoscopeSpeech: horoscopeSpeech, seedHash: seedHash
  };
  if (typeof module !== 'undefined' && module.exports) { module.exports = PURE; return; }

  /* ================= DOM / ứng dụng ================= */
  var VF6 = window.VF6 = window.VF6 || {};
  VF6.v63pure = PURE;
  var LS_PREFS = 'vf6_v63_prefs';
  var LS_NEWS_SET = 'vf6_v63_news_settings';
  var LS_NEWS_PACK = 'vf6_v63_news_pack';
  var LS_NEWS_READ = 'vf6_v63_news_read';
  var LS_CLOCK63 = 'vf6_v63_clock_theme';
  var LS_HORO_LINK = 'vf6_v63_horo_link'; /* chỉ cục bộ, không đồng bộ */
  var LS_BIRTH_HOUR = 'vf6_v63_birth_hour';

  function $(id) { return document.getElementById(id); }
  function readJSON(key, fb) {
    try { var r = localStorage.getItem(key); return r ? JSON.parse(r) : fb; } catch (_) { return fb; }
  }
  function writeJSON(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (_) {} }
  function toast(m) { if (typeof VF6.toast === 'function') VF6.toast(m); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>\"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function todayStr(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' +
      String(d.getDate()).padStart(2, '0');
  }
  function markSettingsDirty() {
    if (VF6.bus) VF6.bus.emit('settings', { state: VF6.state || {} });
  }
  var prefs = Object.assign({ themeMode: 'auto', autoUpdate: true, nightMode: 'auto' },
    readJSON(LS_PREFS, {}) || {});
  function savePrefs() { writeJSON(LS_PREFS, prefs); markSettingsDirty(); }
  var attnLevel = 0;
  function alertActive() { return attnLevel >= 2; }

  /* ---------- 7) Giao diện Sáng / Tối / Auto ---------- */
  function applyTheme() {
    var resolved = resolveThemeMode(prefs.themeMode, new Date().getHours());
    document.documentElement.setAttribute('data-v63-theme', resolved);
    document.body.classList.toggle('v63-light', resolved === 'light');
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', resolved === 'light' ? '#F4F7FB' : '#000000');
    document.querySelectorAll('[data-v63-theme-mode]').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-v63-theme-mode') === prefs.themeMode);
    });
    var note = $('v63-theme-note');
    if (note) {
      note.textContent = prefs.themeMode === 'auto'
        ? 'Auto: sáng 6h–18h, tối 18h–6h. Đang hiển thị: ' + (resolved === 'light' ? 'Sáng' : 'Tối') + '.'
        : 'Đang cố định giao diện ' + (resolved === 'light' ? 'Sáng ban ngày' : 'Tối OLED') + '.';
    }
  }
  function setThemeMode(mode) {
    prefs.themeMode = ['light', 'dark', 'auto'].indexOf(mode) >= 0 ? mode : 'auto';
    savePrefs(); applyTheme();
  }

  /* ---------- 2+9) Nút thoát full mờ dần (đồng hồ/Chill/LED) ---------- */
  var dimTimers = {};
  function armDim(key, els) {
    var openedAt = Date.now();
    function show() {
      els.forEach(function (el) { if (el) el.classList.remove('v63-dimmed'); });
      clearTimeout(dimTimers[key]);
      dimTimers[key] = setTimeout(function () {
        els.forEach(function (el) { if (el) el.classList.add('v63-dimmed'); });
      }, DIM_AFTER_MS);
    }
    show();
    return show;
  }
  function watchDim(key, container, els, isOpenFn) {
    if (!container || container.dataset['v63dim' + key]) return;
    container.dataset['v63dim' + key] = '1';
    var show = null;
    var iv = setInterval(function () {
      if (isOpenFn()) {
        if (!show) show = armDim(key, els());
      } else if (show) {
        show = null;
        els().forEach(function (el) { if (el) el.classList.remove('v63-dimmed'); });
      }
    }, 400);
    container.addEventListener('pointerdown', function () {
      if (isOpenFn()) { show = armDim(key, els()); }
    }, true);
    return iv;
  }
  function buildDimFullscreen() {
    /* Đồng hồ: nút thoát v6.2 thu nhỏ + mờ */
    var flip = document.querySelector('[data-screen-id="flip"]');
    watchDim('clock', flip, function () { return [$('v62-clock-exit')]; },
      function () { return document.body.classList.contains('v62-clock-full'); });
    /* Chill full: cả thanh điều khiển mờ */
    var chillFull = $('chill-full');
    watchDim('chill', chillFull, function () { return [$('chill-full-ui')]; },
      function () { return chillFull && chillFull.classList.contains('open'); });
    /* LED chữ overlay */
    var ledOverlay = $('led-overlay');
    watchDim('ledtext', ledOverlay, function () { return [$('v62-led-close-bottom')]; },
      function () { return ledOverlay && ledOverlay.classList.contains('open'); });
    /* LED neon full (mục 9): lớp phủ trong app, nút thoát mờ */
    var stage = $('v4-led-stage');
    var btnFull = $('v4-led-neon-full');
    if (stage && btnFull && !$('v63-led-neon-exit')) {
      var exit = document.createElement('button');
      exit.type = 'button';
      exit.id = 'v63-led-neon-exit';
      exit.className = 'v63-full-exit';
      exit.setAttribute('aria-label', 'Thoát toàn màn hình LED neon');
      exit.textContent = '✕ Thoát';
      exit.addEventListener('click', function (ev) {
        ev.stopPropagation();
        document.body.classList.remove('v63-led-neon-full');
      });
      stage.appendChild(exit);
      btnFull.addEventListener('click', function (ev) {
        ev.preventDefault(); ev.stopPropagation(); ev.stopImmediatePropagation();
        document.body.classList.add('v63-led-neon-full');
        armDim('ledneon', [exit]);
      }, true);
      stage.addEventListener('pointerdown', function () {
        if (document.body.classList.contains('v63-led-neon-full')) armDim('ledneon', [exit]);
      }, true);
      document.addEventListener('keydown', function (ev) {
        if (ev.key === 'Escape') document.body.classList.remove('v63-led-neon-full');
      });
    }
  }

  /* ---------- 1) Kiểm tra phân quyền ở màn chào ---------- */
  var permStates = {};
  PERM_DEFS.forEach(function (d) { permStates[d.id] = 'unknown'; });
  var permStreams = {};
  function setPerm(id, state) {
    permStates[id] = normalizePermState(state);
    renderPerms();
  }
  function stopStream(id) {
    var s = permStreams[id];
    if (s) { try { s.getTracks().forEach(function (t) { t.stop(); }); } catch (_) {} delete permStreams[id]; }
  }
  var permRequesters = {
    motion: function () {
      if (typeof DeviceMotionEvent !== 'undefined' &&
          typeof DeviceMotionEvent.requestPermission === 'function') {
        return DeviceMotionEvent.requestPermission().then(function (r) {
          return r === 'granted' ? 'granted' : 'denied';
        });
      }
      return Promise.resolve(typeof DeviceMotionEvent !== 'undefined' ? 'granted' : 'unsupported');
    },
    gps: function () {
      if (!navigator.geolocation) return Promise.resolve('unsupported');
      return new Promise(function (resolve) {
        navigator.geolocation.getCurrentPosition(
          function () { resolve('granted'); },
          function (err) { resolve(err && err.code === 1 ? 'denied' : 'prompt'); },
          { timeout: 12000, maximumAge: 60000 });
      });
    },
    camera: function () {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        return Promise.resolve('unsupported');
      }
      return navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false })
        .then(function (s) { permStreams.camera = s; stopStream('camera'); return 'granted'; })
        .catch(function (err) {
          return err && (err.name === 'NotAllowedError' || err.name === 'SecurityError')
            ? 'denied' : 'prompt';
        });
    },
    mic: function () {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        return Promise.resolve('unsupported');
      }
      return navigator.mediaDevices.getUserMedia({ audio: true, video: false })
        .then(function (s) { permStreams.mic = s; stopStream('mic'); return 'granted'; })
        .catch(function (err) {
          return err && (err.name === 'NotAllowedError' || err.name === 'SecurityError')
            ? 'denied' : 'prompt';
        });
    },
    voice: function () {
      try {
        if (typeof VF6.ensureAudio === 'function') VF6.ensureAudio();
        if ('speechSynthesis' in window) {
          var u = new SpeechSynthesisUtterance('');
          u.volume = 0; u.lang = 'vi-VN';
          window.speechSynthesis.speak(u);
          return Promise.resolve('granted');
        }
        return Promise.resolve('unsupported');
      } catch (_) { return Promise.resolve('prompt'); }
    },
    wakelock: function () {
      if (!('wakeLock' in navigator) || !navigator.wakeLock.request) {
        return Promise.resolve('unsupported');
      }
      return navigator.wakeLock.request('screen').then(function (sentinel) {
        /* Giữ sentinel cho phiên lái, không thả ngay. */
        window.__vf6WakeLock = sentinel;
        return 'granted';
      }).catch(function () { return 'denied'; });
    }
  };
  function requestPerm(id) {
    setPerm(id, 'checking');
    var fn = permRequesters[id];
    if (!fn) { setPerm(id, 'unsupported'); return Promise.resolve('unsupported'); }
    return Promise.resolve().then(fn).then(function (s) {
      setPerm(id, s);
      return s;
    }).catch(function () { setPerm(id, 'prompt'); return 'prompt'; });
  }
  function probePerms() {
    /* Kiểm tra không gây prompt: Permissions API nếu có, còn lại để
       "Chưa kiểm tra" — tuyệt đối không tự bật camera/mic khi mở app. */
    if (navigator.permissions && navigator.permissions.query) {
      [['gps', 'geolocation'], ['camera', 'camera'], ['mic', 'microphone']].forEach(function (pair) {
        try {
          navigator.permissions.query({ name: pair[1] }).then(function (st) {
            var map = { granted: 'granted', prompt: 'prompt', denied: 'denied' };
            if (permStates[pair[0]] === 'unknown') setPerm(pair[0], map[st.state] || 'unknown');
            st.onchange = function () { setPerm(pair[0], map[st.state] || 'unknown'); };
          }).catch(function () {});
        } catch (_) {}
      });
    }
    if (typeof DeviceMotionEvent === 'undefined') setPerm('motion', 'unsupported');
    else if (typeof DeviceMotionEvent.requestPermission !== 'function') setPerm('motion', 'granted');
    if (!('speechSynthesis' in window)) setPerm('voice', 'unsupported');
    if (!('wakeLock' in navigator)) setPerm('wakelock', 'unsupported');
    if (!navigator.geolocation) setPerm('gps', 'unsupported');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setPerm('camera', 'unsupported'); setPerm('mic', 'unsupported');
    }
  }
  function renderPerms() {
    var list = $('v63-perm-list');
    if (!list) return;
    list.innerHTML = PERM_DEFS.map(function (d) {
      var s = normalizePermState(permStates[d.id]);
      var btn = (s === 'granted' || s === 'unsupported' || s === 'checking')
        ? '' : '<button type="button" class="v63-perm-btn" data-v63-perm="' + d.id + '">Bật</button>';
      return '<li class="v63-perm-row state-' + s + '">' +
        '<span class="v63-perm-main"><b>' + esc(d.label) + '</b><small>' + esc(d.hint) + '</small></span>' +
        '<span class="v63-perm-state">' + PERM_LABELS[s] + '</span>' + btn + '</li>';
    }).join('');
    list.querySelectorAll('[data-v63-perm]').forEach(function (b) {
      b.addEventListener('click', function () { requestPerm(b.getAttribute('data-v63-perm')); });
    });
    var sum = permSummary(permStates);
    var head = $('v63-perm-summary');
    if (head) head.textContent = 'Phân quyền: ' + sum.granted + '/' + sum.total + ' đã bật';
    var denied = PERM_DEFS.some(function (d) { return permStates[d.id] === 'denied'; });
    var guide = $('v63-perm-guide');
    if (guide) guide.hidden = !denied;
  }
  function buildPermissions() {
    var overlay = $('start-overlay');
    var card = overlay && overlay.querySelector('.start-card');
    if (!card || $('v63-perm-box')) return;
    var old = $('start-perm-list');
    if (old) old.style.display = 'none';
    var box = document.createElement('div');
    box.id = 'v63-perm-box';
    box.className = 'v63-perm-box';
    box.innerHTML =
      '<div class="v63-perm-head"><span id="v63-perm-summary">Phân quyền</span>' +
      '<button type="button" id="v63-perm-all" class="v63-perm-all">Bật tất cả</button></div>' +
      '<ul id="v63-perm-list" class="v63-perm-list"></ul>' +
      '<p id="v63-perm-guide" class="v63-perm-guide" hidden>Mục bị chặn: mở Cài đặt iPhone → Safari → ' +
      'Trang web (hoặc Quyền riêng tư) → cho phép Vị trí/Camera/Micro cho trang này, rồi quay lại bấm Bật.</p>';
    var actions = card.querySelector('.start-actions');
    if (actions) card.insertBefore(box, actions.nextSibling);
    else card.appendChild(box);
    $('v63-perm-all').addEventListener('click', function () {
      /* Tuần tự từng quyền trong cùng cú chạm người dùng. */
      var chain = Promise.resolve();
      PERM_DEFS.forEach(function (d) {
        chain = chain.then(function () {
          return permStates[d.id] === 'granted' ? null : requestPerm(d.id);
        });
      });
      return chain;
    });
    renderPerms();
    probePerms();
  }

  /* ---------- 4) Cập nhật phiên bản ---------- */
  var swReg = null;
  var updateStatusEl = null;
  function setUpdateStatus(msg) {
    if (updateStatusEl) updateStatusEl.textContent = msg;
    var el2 = $('v63-update-status-settings');
    if (el2) el2.textContent = msg;
  }
  function activateWaiting(manual) {
    var waiting = swReg && swReg.waiting;
    var reloadedKey = 'vf6_v63_reloaded_for';
    var already = false;
    try { already = sessionStorage.getItem(reloadedKey) === VERSION; } catch (_) {}
    var decision = updateDecision({
      online: navigator.onLine, hasWaiting: !!waiting,
      auto: !!prefs.autoUpdate, manualConfirmed: !!manual,
      alreadyReloadedForWaiting: already
    });
    setUpdateStatus('Bản hiện tại v' + VERSION + ' · ' + decision.label);
    if (decision.action === 'activate' && waiting) {
      try { sessionStorage.setItem(reloadedKey, VERSION); } catch (_) {}
      var reloaded = false;
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.addEventListener('controllerchange', function () {
          if (reloaded) return;
          reloaded = true;
          window.location.reload();
        });
      }
      waiting.postMessage({ type: 'SKIP_WAITING' });
      setTimeout(function () {
        if (!reloaded) { reloaded = true; window.location.reload(); }
      }, 2500);
    }
    return decision;
  }
  function checkForUpdate(manual) {
    if (!navigator.onLine) {
      setUpdateStatus('Bản hiện tại v' + VERSION + ' · Đang offline — dùng bản hiện tại, có mạng app sẽ kiểm tra lại.');
      return Promise.resolve({ action: 'offline' });
    }
    if (!('serviceWorker' in navigator)) {
      setUpdateStatus('Bản hiện tại v' + VERSION + ' · Trình duyệt không hỗ trợ cập nhật tự động.');
      return Promise.resolve({ action: 'unsupported' });
    }
    setUpdateStatus('Bản hiện tại v' + VERSION + ' · Đang kiểm tra bản mới…');
    return navigator.serviceWorker.getRegistration().then(function (reg) {
      swReg = reg || swReg;
      if (!reg) { setUpdateStatus('Bản hiện tại v' + VERSION + ' · Chưa đăng ký bộ cập nhật.'); return null; }
      return reg.update().then(function () {
        /* Chờ worker mới cài xong nếu đang installing. */
        return new Promise(function (resolve) {
          if (reg.waiting || !reg.installing) { resolve(); return; }
          var w = reg.installing;
          w.addEventListener('statechange', function () {
            if (w.state === 'installed' || w.state === 'activated' || w.state === 'redundant') resolve();
          });
          setTimeout(resolve, 6000);
        });
      }).then(function () { return activateWaiting(manual); });
    }).catch(function () {
      setUpdateStatus('Bản hiện tại v' + VERSION + ' · Chưa kiểm tra được (mạng yếu), thử lại sau.');
      return { action: 'error' };
    });
  }
  function buildUpdateBox() {
    var card = document.querySelector('#start-overlay .start-card');
    if (!card || $('v63-update-box')) return;
    var box = document.createElement('div');
    box.id = 'v63-update-box';
    box.className = 'v63-update-box';
    box.innerHTML =
      '<p id="v63-update-status" class="v63-update-status">Bản hiện tại v' + VERSION + '</p>' +
      '<div class="v63-update-row">' +
      '<button type="button" id="v63-update-now" class="v63-update-btn">Cập nhật thủ công</button>' +
      '<label class="v63-update-auto"><input type="checkbox" id="v63-auto-update"' +
      (prefs.autoUpdate ? ' checked' : '') + '> Tự động cập nhật</label></div>';
    var permBox = $('v63-perm-box');
    if (permBox && permBox.nextSibling) card.insertBefore(box, permBox.nextSibling);
    else card.appendChild(box);
    updateStatusEl = $('v63-update-status');
    $('v63-update-now').addEventListener('click', function () { checkForUpdate(true); });
    $('v63-auto-update').addEventListener('change', function (ev) {
      prefs.autoUpdate = !!ev.target.checked;
      savePrefs();
      var s2 = $('v63-auto-update-settings');
      if (s2) s2.checked = prefs.autoUpdate;
      if (prefs.autoUpdate) checkForUpdate(false);
    });
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistration().then(function (reg) {
        swReg = reg;
        if (reg) {
          reg.addEventListener('updatefound', function () {
            setTimeout(function () { activateWaiting(false); }, 1500);
          });
        }
        if (prefs.autoUpdate) checkForUpdate(false);
        else setUpdateStatus('Bản hiện tại v' + VERSION + ' · Tự động cập nhật đang tắt.');
      }).catch(function () {});
    }
    window.addEventListener('online', function () { if (prefs.autoUpdate) checkForUpdate(false); });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible' && prefs.autoUpdate) checkForUpdate(false);
    });
  }

  /* ---------- 5) Đọc Báo ---------- */
  var newsSettings = normalizeNewsSettings(readJSON(LS_NEWS_SET, null));
  var newsPack = readJSON(LS_NEWS_PACK, null);
  var newsReadMap = readJSON(LS_NEWS_READ, {}) || {};
  var newsFetching = null;
  var reader = null; /* {engine, items, timer, paused, speaking} */
  function saveNewsSettings() { writeJSON(LS_NEWS_SET, newsSettings); markSettingsDirty(); }
  function gasUrl() {
    return (VF6.sync && VF6.sync.getGasUrl) ? VF6.sync.getGasUrl() : '';
  }
  function fetchText(url, timeoutMs) {
    var ctrl = ('AbortController' in window) ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, timeoutMs || 12000) : null;
    return fetch(url, { signal: ctrl ? ctrl.signal : undefined, cache: 'no-store' })
      .then(function (r) {
        if (timer) clearTimeout(timer);
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.text();
      }).catch(function (e) { if (timer) clearTimeout(timer); throw e; });
  }
  function fetchSourceDirect(src) {
    return fetchText(src.url).then(function (xml) { return parseRss(xml, src); });
  }
  function fetchViaGas(sources) {
    var base = gasUrl();
    if (!base) return Promise.reject(new Error('no-gas'));
    var ids = sources.map(function (s) { return s.id; }).join(',');
    return fetchText(base + (base.indexOf('?') >= 0 ? '&' : '?') +
      'action=news&sources=' + encodeURIComponent(ids), 25000)
      .then(function (txt) {
        var data = JSON.parse(txt);
        if (!data || !data.ok || !Array.isArray(data.items)) throw new Error('gas-news-bad');
        return data.items.map(function (it) {
          var src = null;
          NEWS_SOURCES.forEach(function (s) { if (s.id === it.sourceId) src = s; });
          return {
            title: stripHtml(it.title || ''), description: stripHtml(it.description || ''),
            link: String(it.link || ''), pubDate: String(it.pubDate || ''),
            ts: it.pubDate ? Date.parse(it.pubDate) : 0,
            source: src ? src.name : String(it.source || ''), sourceId: String(it.sourceId || '')
          };
        });
      });
  }
  function refreshNews(force) {
    if (newsFetching) return newsFetching;
    var now = Date.now();
    if (!force && newsSettings.autoDaily === false) return Promise.resolve(newsPack);
    if (!force && !newsNeedsRefresh(newsPack, now, todayStr())) return Promise.resolve(newsPack);
    if (!navigator.onLine) {
      renderNewsStatus();
      return Promise.resolve(newsPack);
    }
    var sources = NEWS_SOURCES.filter(function (s) { return newsSettings.sources[s.id]; });
    if (!sources.length) return Promise.resolve(newsPack);
    setNewsStatus('Đang quét báo hôm nay…');
    newsFetching = Promise.all(sources.map(function (src) {
      return fetchSourceDirect(src).catch(function () { return null; });
    })).then(function (lists) {
      var items = [];
      var missing = [];
      lists.forEach(function (list, i) {
        if (list && list.length) items = items.concat(list);
        else missing.push(sources[i]);
      });
      if (!missing.length) return items;
      /* RSS thường chặn CORS từ GitHub Pages: dự phòng Apps Script proxy. */
      return fetchViaGas(missing).then(function (gasItems) {
        return items.concat(gasItems);
      }).catch(function () { return items; });
    }).then(function (items) {
      var filtered = filterNews(items, Date.now(), {
        globalMaxAgeH: newsSettings.maxAgeH, cap: 40
      });
      if (filtered.length) {
        newsPack = { date: todayStr(), fetchedAt: Date.now(), items: filtered };
        writeJSON(LS_NEWS_PACK, newsPack);
      }
      /* Lỗi/không có bài mới: giữ nguyên gói cũ để đọc offline. */
      renderNewsStatus();
      return newsPack;
    }).catch(function () {
      renderNewsStatus();
      return newsPack;
    }).then(function (pack) {
      newsFetching = null;
      return pack;
    });
    return newsFetching;
  }
  function setNewsStatus(msg) {
    var el = $('v63-news-status');
    if (el) el.textContent = msg;
    var el2 = $('v63-news-status-settings');
    if (el2) el2.textContent = msg;
  }
  function renderNewsStatus() {
    if (!newsPack || !newsPack.items || !newsPack.items.length) {
      setNewsStatus(navigator.onLine
        ? 'Chưa có gói báo. Bấm Đọc Báo để quét tin hôm nay.'
        : 'Đang offline và chưa có gói báo lưu sẵn.');
      return;
    }
    var when = new Date(newsPack.fetchedAt || Date.now());
    setNewsStatus('Gói báo ngày ' + newsPack.date + ' · ' + newsPack.items.length +
      ' bài · nạp lúc ' + when.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) +
      (navigator.onLine ? ' · Online' : ' · Offline (đọc gói đã lưu)'));
  }
  function unreadItems() {
    if (!newsPack || !newsPack.items) return [];
    return newsPack.items.filter(function (it) { return !newsReadMap[newsKey(it)]; });
  }
  function showReaderBar(show) {
    var bar = $('v63-reader-bar');
    if (bar) bar.hidden = !show;
  }
  function setReaderLabel(msg) {
    var el = $('v63-reader-label');
    if (el) el.textContent = msg;
  }
  function stopReader(reason) {
    if (!reader) { showReaderBar(false); return; }
    if (reader.timer) clearTimeout(reader.timer);
    reader = null;
    if (typeof VF6.stopSpeaking === 'function') VF6.stopSpeaking();
    showReaderBar(false);
    if (reason) toast(reason);
  }
  function readerSpeakCurrent() {
    if (!reader) return;
    var step = reader.engine.next();
    if (step.action === 'done') {
      stopReader('Đã đọc hết báo trong gói hôm nay.');
      renderNewsStatus();
      return;
    }
    var item = reader.items[step.index];
    if (!item) { stopReader('Đã đọc hết báo.'); return; }
    reader.current = item;
    reader.paused = false;
    setReaderLabel('Đang đọc ' + (step.index + 1) + '/' + reader.items.length +
      ' · ' + (item.source || '') + ': ' + (item.title || '').slice(0, 70));
    showReaderBar(true);
    var text = newsSpeechText(item, newsSettings.readTitle);
    var myReader = reader;
    Promise.resolve(VF6.speak ? VF6.speak(text, { priority: 2, mood: 'curious' }) : null)
      .then(function () {
        if (reader !== myReader || myReader.paused) return;
        newsReadMap[newsKey(item)] = Date.now();
        writeJSON(LS_NEWS_READ, newsReadMap);
        var after = myReader.engine.finishedOne();
        if (after.action === 'done') {
          stopReader('Đã đọc hết báo trong gói hôm nay.');
          renderNewsStatus();
        } else if (after.action === 'batch-done') {
          setReaderLabel('Đã đọc xong lô ' + newsSettings.batchSize +
            ' bài. Nghỉ ' + after.restSec + ' giây rồi Mochi đọc tiếp, hoặc bấm Bài tiếp theo.');
          myReader.timer = setTimeout(function () {
            if (reader === myReader && !myReader.paused) readerSpeakCurrent();
          }, after.restSec * 1000);
        } else {
          setReaderLabel('Nghỉ ' + after.restSec + ' giây rồi đọc bài tiếp theo…');
          myReader.timer = setTimeout(function () {
            if (reader === myReader && !myReader.paused) readerSpeakCurrent();
          }, after.restSec * 1000);
        }
      });
  }
  function startNewsReading() {
    if (alertActive()) { toast('Mắt thần đang cảnh báo, Mochi ưu tiên an toàn trước nhé.'); return; }
    refreshNews(false).then(function () {
      var items = unreadItems();
      if (!items.length && newsPack && newsPack.items && newsPack.items.length) {
        if (window.confirm('Đã đọc hết các bài trong gói hôm nay. Đọc lại từ đầu?')) {
          newsReadMap = {};
          writeJSON(LS_NEWS_READ, newsReadMap);
          items = newsPack.items.slice();
        } else {
          toast('Đã đọc hết báo hôm nay rồi.');
          return;
        }
      }
      if (!items.length) {
        toast(navigator.onLine
          ? 'Chưa lấy được báo mới (mạng/CORS). Hãy deploy lại Apps Script bản v6.3 để dùng proxy báo.'
          : 'Đang offline và chưa có gói báo lưu sẵn.');
        renderNewsStatus();
        return;
      }
      stopReader();
      reader = {
        items: items,
        engine: createNewsReader({
          total: items.length, batchSize: newsSettings.batchSize, restSec: newsSettings.restSec
        }),
        timer: null, paused: false, current: null
      };
      readerSpeakCurrent();
    });
  }
  function buildReaderBar() {
    if ($('v63-reader-bar')) return;
    var bar = document.createElement('div');
    bar.id = 'v63-reader-bar';
    bar.className = 'v63-reader-bar';
    bar.hidden = true;
    bar.innerHTML =
      '<p id="v63-reader-label" class="v63-reader-label"></p>' +
      '<div class="v63-reader-actions">' +
      '<button type="button" id="v63-reader-pause">Tạm dừng</button>' +
      '<button type="button" id="v63-reader-next">Bài tiếp theo</button>' +
      '<button type="button" id="v63-reader-stop">Dừng đọc</button></div>';
    var grid = document.querySelector('.action-grid');
    if (grid && grid.parentNode) grid.parentNode.insertBefore(bar, grid.nextSibling);
    else document.body.appendChild(bar);
    $('v63-reader-stop').addEventListener('click', function () { stopReader('Đã dừng đọc.'); });
    $('v63-reader-next').addEventListener('click', function () {
      if (!reader) return;
      if (reader.timer) { clearTimeout(reader.timer); reader.timer = null; readerSpeakCurrent(); return; }
      if (typeof VF6.stopSpeaking === 'function') VF6.stopSpeaking();
      /* speak promise sẽ chạy tiếp nhờ engine; đánh dấu bỏ qua bài hiện tại */
      if (reader.current) {
        newsReadMap[newsKey(reader.current)] = Date.now();
        writeJSON(LS_NEWS_READ, newsReadMap);
      }
    });
    $('v63-reader-pause').addEventListener('click', function (ev) {
      if (!reader) return;
      if (!reader.paused) {
        reader.paused = true;
        if (reader.timer) { clearTimeout(reader.timer); reader.timer = null; reader.pausedRest = true; }
        try { if (window.speechSynthesis) window.speechSynthesis.pause(); } catch (_) {}
        ev.target.textContent = 'Tiếp tục';
        setReaderLabel('Đã tạm dừng đọc.');
      } else {
        reader.paused = false;
        ev.target.textContent = 'Tạm dừng';
        try { if (window.speechSynthesis) window.speechSynthesis.resume(); } catch (_) {}
        if (reader.pausedRest) {
          reader.pausedRest = false;
          readerSpeakCurrent();
        }
      }
    });
  }

  /* ---------- 11) Đọc Tử Vi ---------- */
  function activeProfile63() {
    var profiles = readJSON('vf6_profiles', null);
    var p = null;
    if (profiles && Array.isArray(profiles.list) && profiles.list.length) {
      p = profiles.list.filter(function (x) { return x.id === profiles.active; })[0] || profiles.list[0];
    }
    if (!p) p = readJSON('vf6_profile', null) || {};
    var hours = readJSON(LS_BIRTH_HOUR, {}) || {};
    var key = (p.name || '') + '|' + (p.dob || '');
    return { name: p.name || '', dob: p.dob || '', gender: p.gender || '',
      birthHour: hours[key] || '' };
  }
  function lunarOf(date) {
    var pure62 = VF6.v62pure;
    if (!pure62) return null;
    var solar = { d: date.getDate(), m: date.getMonth() + 1, y: date.getFullYear() };
    return { solar: solar, lunar: pure62.solarToLunar(solar.d, solar.m, solar.y),
      jd: pure62.jdFromDate(solar.d, solar.m, solar.y) };
  }
  function startHoroReading() {
    if (alertActive()) { toast('Mắt thần đang cảnh báo, Mochi ưu tiên an toàn trước nhé.'); return; }
    var info = lunarOf(new Date());
    if (!info) { toast('Chưa sẵn sàng dữ liệu lịch.'); return; }
    var profile = activeProfile63();
    var result = horoscopeSpeech(profile, info.solar, info.lunar, info.jd);
    stopReader();
    reader = { items: [{ title: 'Tử vi hôm nay', source: 'Mochi', description: '' }],
      engine: createNewsReader({ total: 1, batchSize: 1, restSec: 0 }),
      timer: null, paused: false, current: null, horo: true };
    reader.engine.next();
    setReaderLabel('Mochi đang đọc tử vi hôm nay' + (profile.name ? ' cho ' + profile.name : '') + '…');
    showReaderBar(true);
    var myReader = reader;
    Promise.resolve(VF6.speak ? VF6.speak(result.text, { priority: 2, mood: 'dreamy' }) : null)
      .then(function () {
        if (reader === myReader) { reader = null; showReaderBar(false); }
      });
  }

  /* ---------- Cài đặt v6.3 ---------- */
  function buildSettings63() {
    var body = document.querySelector('#settings-sheet .sheet-body');
    if (!body || $('v63-settings')) return;
    var wrap = document.createElement('div');
    wrap.id = 'v63-settings';
    var srcChecks = NEWS_SOURCES.map(function (s) {
      return '<label class="v63-check"><input type="checkbox" data-v63-news-src="' + s.id + '"' +
        (newsSettings.sources[s.id] ? ' checked' : '') + '> ' + esc(s.name) + '</label>';
    }).join('');
    wrap.innerHTML =
      '<div class="setting-group"><label>Giao diện Sáng / Tối / Auto</label>' +
      '<div class="v63-seg">' +
      '<button type="button" data-v63-theme-mode="light">Sáng</button>' +
      '<button type="button" data-v63-theme-mode="dark">Tối</button>' +
      '<button type="button" data-v63-theme-mode="auto">Auto</button></div>' +
      '<p id="v63-theme-note" class="setting-help"></p></div>' +

      '<div class="setting-group"><label>Đọc Báo (Tuổi Trẻ + VnExpress)</label>' +
      srcChecks +
      '<label class="v63-check"><input type="checkbox" id="v63-news-auto"' +
      (newsSettings.autoDaily ? ' checked' : '') + '> Tự động nạp báo mỗi ngày khi có mạng</label>' +
      '<label class="v63-check"><input type="checkbox" id="v63-news-title"' +
      (newsSettings.readTitle ? ' checked' : '') + '> Đọc tiêu đề + mô tả (tắt = chỉ mô tả)</label>' +
      '<label for="v63-news-batch">Số bài mỗi lô</label>' +
      '<select id="v63-news-batch" class="v4-select">' +
      [1, 2, 3, 4, 5].map(function (n) {
        return '<option value="' + n + '"' + (newsSettings.batchSize === n ? ' selected' : '') + '>' + n + ' bài</option>';
      }).join('') + '</select>' +
      '<label for="v63-news-rest">Giây nghỉ giữa 2 bài</label>' +
      '<select id="v63-news-rest" class="v4-select">' +
      [0, 10, 20, 30, 45, 60].map(function (n) {
        return '<option value="' + n + '"' + (newsSettings.restSec === n ? ' selected' : '') + '>' + n + ' giây</option>';
      }).join('') + '</select>' +
      '<label for="v63-news-age">Tuổi bài tối đa</label>' +
      '<select id="v63-news-age" class="v4-select">' +
      '<option value="0"' + (!newsSettings.maxAgeH ? ' selected' : '') + '>Mặc định theo nguồn (48 giờ, Spotlight 7 ngày)</option>' +
      '<option value="24"' + (newsSettings.maxAgeH === 24 ? ' selected' : '') + '>Chỉ bài trong 24 giờ</option>' +
      '<option value="48"' + (newsSettings.maxAgeH === 48 ? ' selected' : '') + '>Chỉ bài trong 48 giờ</option>' +
      '<option value="168"' + (newsSettings.maxAgeH === 168 ? ' selected' : '') + '>Tối đa 7 ngày</option></select>' +
      '<p id="v63-news-status-settings" class="setting-help"></p>' +
      '<button type="button" id="v63-news-refresh" class="btn-secondary v4-wide-btn">Quét báo ngay</button>' +
      '<p class="setting-help">Mochi chỉ đọc tiêu đề + mô tả RSS, ghi rõ nguồn, không đọc toàn văn. ' +
      'Nếu trình duyệt chặn RSS (CORS), app dùng Apps Script proxy — cần deploy lại Apps Script bản v6.3.</p></div>' +

      '<div class="setting-group"><label>Mắt thần ban đêm</label>' +
      '<select id="v63-night-mode" class="v4-select">' +
      '<option value="auto"' + (prefs.nightMode === 'auto' ? ' selected' : '') + '>Tự động theo độ sáng khoang lái</option>' +
      '<option value="on"' + (prefs.nightMode === 'on' ? ' selected' : '') + '>Luôn bật tăng sáng đêm</option>' +
      '<option value="off"' + (prefs.nightMode === 'off' ? ' selected' : '') + '>Tắt tăng sáng đêm</option></select>' +
      '<p id="v63-night-status" class="setting-help">Ban đêm app tự tăng sáng khung hình trước khi nhận diện, ' +
      'hạ độ tin cậy minh bạch khi quá tối thay vì thổi phồng %. Nếu vẫn thấp, hãy tăng sáng taplo/màn hình ' +
      'hoặc đặt máy gần mặt hơn, tránh kính râm ban đêm.</p></div>' +

      '<div class="setting-group"><label>Cập nhật ứng dụng</label>' +
      '<p id="v63-update-status-settings" class="setting-help">Bản hiện tại v' + VERSION + '</p>' +
      '<label class="v63-check"><input type="checkbox" id="v63-auto-update-settings"' +
      (prefs.autoUpdate ? ' checked' : '') + '> Tự động cập nhật khi có bản mới</label>' +
      '<button type="button" id="v63-update-now-settings" class="btn-secondary v4-wide-btn">Kiểm tra cập nhật ngay</button></div>' +

      '<div class="setting-group"><label>Lá số tử vi riêng (tùy chọn)</label>' +
      '<p class="setting-help">App không cào trực tiếp trang lá số bên ngoài vì trang đó sinh nội dung bằng ' +
      'JavaScript, thường chặn CORS và link chứa thông tin cá nhân. Bạn có thể dán link lá số của riêng mình ' +
      'vào đây để mở ngoài; link chỉ lưu trên máy này, không đồng bộ Google Sheet, đừng đưa lên GitHub.</p>' +
      '<input id="v63-horo-link" type="url" placeholder="Dán link lá số của bạn (chỉ lưu trên máy)" autocomplete="off">' +
      '<button type="button" id="v63-horo-link-open" class="btn-secondary v4-wide-btn">Mở lá số của tôi</button>' +
      '<label for="v63-birth-hour">Giờ sinh (tùy chọn, cho hồ sơ đang chọn)</label>' +
      '<input id="v63-birth-hour" type="time"></div>' +

      '<div class="setting-group"><label>Chill offline</label>' +
      '<p class="setting-help">Nhạc Chill là âm thanh tổng hợp WebAudio ngay trong code (mưa, suối, lửa trại, ' +
      'chuông gió, lo-fi, piano điện, sóng Alpha…), không cần file nhạc trên GitHub nên tắt mạng vẫn nghe được ' +
      'sau lần tải đầu. Bấm Âm thanh trong màn Chill để phát, chỉnh âm lượng bằng thanh trượt.</p></div>';
    var versionGroup = $('v62-settings-version');
    if (versionGroup) body.insertBefore(wrap, versionGroup);
    else body.appendChild(wrap);

    wrap.querySelectorAll('[data-v63-theme-mode]').forEach(function (b) {
      b.addEventListener('click', function () { setThemeMode(b.getAttribute('data-v63-theme-mode')); });
    });
    wrap.querySelectorAll('[data-v63-news-src]').forEach(function (c) {
      c.addEventListener('change', function () {
        newsSettings.sources[c.getAttribute('data-v63-news-src')] = !!c.checked;
        saveNewsSettings();
      });
    });
    $('v63-news-auto').addEventListener('change', function (e) {
      newsSettings.autoDaily = !!e.target.checked; saveNewsSettings();
      if (newsSettings.autoDaily) refreshNews(false);
    });
    $('v63-news-title').addEventListener('change', function (e) {
      newsSettings.readTitle = !!e.target.checked; saveNewsSettings();
    });
    $('v63-news-batch').addEventListener('change', function (e) {
      newsSettings.batchSize = Number(e.target.value) || 2; saveNewsSettings();
    });
    $('v63-news-rest').addEventListener('change', function (e) {
      newsSettings.restSec = Number(e.target.value) || 0; saveNewsSettings();
    });
    $('v63-news-age').addEventListener('change', function (e) {
      newsSettings.maxAgeH = Number(e.target.value) || 0; saveNewsSettings();
    });
    $('v63-news-refresh').addEventListener('click', function () { refreshNews(true); });
    $('v63-night-mode').addEventListener('change', function (e) {
      prefs.nightMode = e.target.value; savePrefs();
    });
    $('v63-auto-update-settings').addEventListener('change', function (e) {
      prefs.autoUpdate = !!e.target.checked; savePrefs();
      var s1 = $('v63-auto-update');
      if (s1) s1.checked = prefs.autoUpdate;
      if (prefs.autoUpdate) checkForUpdate(false);
    });
    $('v63-update-now-settings').addEventListener('click', function () { checkForUpdate(true); });
    var linkInput = $('v63-horo-link');
    try { linkInput.value = localStorage.getItem(LS_HORO_LINK) || ''; } catch (_) {}
    linkInput.addEventListener('change', function () {
      try { localStorage.setItem(LS_HORO_LINK, linkInput.value.trim()); } catch (_) {}
      toast('Đã lưu link lá số trên máy này.');
    });
    $('v63-horo-link-open').addEventListener('click', function () {
      var url = linkInput.value.trim();
      if (!/^https?:\/\//i.test(url)) { toast('Hãy dán link lá số hợp lệ trước nhé.'); return; }
      window.open(url, '_blank', 'noopener');
    });
    var hourInput = $('v63-birth-hour');
    hourInput.value = activeProfile63().birthHour || '';
    hourInput.addEventListener('change', function () {
      var p = activeProfile63();
      var hours = readJSON(LS_BIRTH_HOUR, {}) || {};
      hours[(p.name || '') + '|' + (p.dob || '')] = hourInput.value;
      writeJSON(LS_BIRTH_HOUR, hours);
      toast('Đã lưu giờ sinh cho hồ sơ đang chọn.');
    });
    applyTheme();
    renderNewsStatus();
  }

  /* ---------- 8) Lịch vạn niên chi tiết ---------- */
  var detailDate = null;
  function renderDayDetail(date) {
    if (VF6.v64 && typeof VF6.v64.renderDayDetail === 'function') {
      detailDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
      VF6.v64.renderDayDetail(detailDate);
      return;
    }
    var info = lunarOf(date);
    var box = $('v63-day-detail-body');
    if (!info || !box) return;
    detailDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    var vn = vanNienDetail(info.solar, info.lunar, info.jd);
    var dow = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'][date.getDay()];
    var circ = 2 * Math.PI * 34;
    var filled = circ * clamp(vn.score, 0, 100) / 100;
    function list(items) {
      return '<ul>' + items.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
    }
    box.innerHTML =
      '<p class="v63-vn-date">' + dow + ', ' + info.solar.d + '/' + info.solar.m + '/' + info.solar.y +
      ' · Âm lịch ' + info.lunar.day + '/' + info.lunar.month + (info.lunar.leap ? ' nhuận' : '') +
      '/' + info.lunar.year + '</p>' +
      '<div class="v63-vn-head"><div><p class="v63-vn-kicker">GỢI Ý TRONG NGÀY</p>' +
      '<h3 class="v63-vn-hanh">Ngày hành ' + esc(vn.hanh) + '</h3>' +
      '<p class="v63-vn-level">' + esc(vn.level) + ' · ' + esc(vn.dayCanChi.name) +
      ' (' + esc(vn.napAm) + ')</p></div>' +
      '<div class="v63-vn-score"><svg viewBox="0 0 84 84" aria-hidden="true">' +
      '<circle cx="42" cy="42" r="34" class="v63-vn-ring-bg"></circle>' +
      '<circle cx="42" cy="42" r="34" class="v63-vn-ring" stroke-dasharray="' +
      filled.toFixed(1) + ' ' + circ.toFixed(1) + '"></circle></svg>' +
      '<span><b>' + vn.score + '</b><small>điểm</small></span></div></div>' +
      '<p class="v63-vn-intro">' + esc(vn.intro) + '</p>' +
      '<div class="v63-vn-truc"><div class="v63-vn-truc-head"><b>Trực ' + esc(vn.truc.name) + '</b>' +
      '<span class="v63-vn-badge">' + esc(vn.truc.level) + '</span></div>' +
      '<p>Tháng ' + esc(vn.monthChiName) + ' gặp ngày ' + esc(vn.dayCanChi.chiName) +
      ' -&gt; Trực ' + esc(vn.truc.name) + '</p>' +
      '<p>' + esc(vn.truc.note) + '</p></div>' +
      '<div class="v63-vn-areas">' +
      [['Công việc', vn.areas.work, 'good'], ['Tài chính', vn.areas.finance, 'good'],
       ['Học tập', vn.areas.study, 'good'], ['Di chuyển', vn.areas.travel, 'warn'],
       ['Gia đạo', vn.areas.family, 'warn']].map(function (row) {
        return '<div class="v63-vn-area"><span class="v63-vn-chip ' + row[2] + '">' +
          row[0] + '</span><p>' + esc(row[1]) + '</p></div>';
      }).join('') + '</div>' +
      '<h4 class="v63-vn-h good">Theo Trực ngày - Nên làm</h4>' + list(vn.truc.good) +
      '<h4 class="v63-vn-h bad">Theo Trực ngày - Nên tránh</h4>' + list(vn.truc.bad) +
      '<h4 class="v63-vn-h good">Nên ưu tiên</h4>' + list(vn.priority) +
      '<h4 class="v63-vn-h warn">Nên hạn chế</h4>' + list(vn.limit) +
      '<div class="v63-vn-meta">' +
      '<p><b>Can Chi:</b> ngày ' + esc(vn.dayCanChi.name) + ' · tháng ' + esc(vn.monthCanChi.name) +
      ' · năm ' + esc(vn.yearCanChi) + '</p>' +
      '<p><b>Giờ hoàng đạo:</b> ' + vn.hoangDao.map(function (h) {
        return esc(h.chi) + ' (' + esc(h.range) + ')';
      }).join(', ') + '</p>' +
      '<p><b>Hướng xuất hành:</b> Hỷ thần ' + esc(vn.hyThan) + ' · Tài thần ' + esc(vn.taiThan) + '</p>' +
      '<p class="setting-help">Lịch vạn niên tham khảo, tính offline theo thuật toán âm lịch Việt Nam (UTC+7).</p></div>';
    var title = $('v63-day-detail-title');
    if (title) title.textContent = 'Lịch vạn niên ' + info.solar.d + '/' + info.solar.m + '/' + info.solar.y;
  }
  function openDayDetail(date) {
    var modal = $('v63-day-detail');
    if (!modal) return;
    renderDayDetail(date);
    modal.hidden = false;
    modal.classList.add('open');
  }
  function buildDayDetail() {
    if ($('v63-day-detail')) return;
    var modal = document.createElement('div');
    modal.id = 'v63-day-detail';
    modal.className = 'v63-day-detail';
    modal.hidden = true;
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.innerHTML =
      '<div class="v63-day-detail-card">' +
      '<div class="v63-day-detail-head"><h2 id="v63-day-detail-title">Lịch vạn niên</h2>' +
      '<button type="button" id="v63-day-close" aria-label="Đóng">✕</button></div>' +
      '<div id="v63-day-detail-body" class="v63-day-detail-body"></div>' +
      '<div class="v63-day-detail-actions">' +
      '<button type="button" id="v63-day-prev">‹ Ngày trước</button>' +
      '<button type="button" id="v63-day-speak">Mochi đọc tóm tắt</button>' +
      '<button type="button" id="v63-day-next">Ngày sau ›</button></div></div>';
    document.body.appendChild(modal);
    $('v63-day-close').addEventListener('click', function () {
      modal.hidden = true; modal.classList.remove('open');
    });
    modal.addEventListener('click', function (ev) {
      if (ev.target === modal) { modal.hidden = true; modal.classList.remove('open'); }
    });
    $('v63-day-prev').addEventListener('click', function () {
      var d = new Date(detailDate || new Date()); d.setDate(d.getDate() - 1); renderDayDetail(d);
    });
    $('v63-day-next').addEventListener('click', function () {
      var d = new Date(detailDate || new Date()); d.setDate(d.getDate() + 1); renderDayDetail(d);
    });
    $('v63-day-speak').addEventListener('click', function () {
      var info = lunarOf(detailDate || new Date());
      if (!info || !VF6.speak) return;
      var vn = vanNienDetail(info.solar, info.lunar, info.jd);
      VF6.speak('Ngày ' + info.solar.d + ' tháng ' + info.solar.m + ', âm lịch ' +
        info.lunar.day + ' tháng ' + info.lunar.month + ', ngày ' + vn.dayCanChi.name +
        ', hành ' + vn.hanh + ', Trực ' + vn.truc.name + ', ' + vn.score + ' điểm. ' +
        vn.intro + ' Nên làm: ' + vn.truc.good.join(', ') +
        '. Nên tránh: ' + vn.truc.bad.join(', ') + '.', { priority: 2, mood: 'curious' });
    });
    /* Bấm vào 1 ngày trong lịch âm tháng (v6.2) mở chi tiết. */
    document.addEventListener('click', function (ev) {
      var cell = ev.target && ev.target.closest ? ev.target.closest('.v62-lunar-cell') : null;
      if (!cell || cell.classList.contains('empty')) return;
      var dayEl = cell.querySelector('b');
      var titleEl = $('v62-lunar-title');
      if (!dayEl || !titleEl) return;
      var m = String(titleEl.textContent).match(/(\d{1,2})\/(\d{4})/);
      if (!m) return;
      openDayDetail(new Date(Number(m[2]), Number(m[1]) - 1, Number(dayEl.textContent)));
    });
    var hint = document.querySelector('#v62-lunar-card .card-subtitle, #v62-lunar-sub');
    if (hint && !/bấm vào/i.test(hint.textContent)) {
      hint.textContent += ' Bấm vào một ngày để xem lịch vạn niên chi tiết.';
    }
  }

  /* ---------- 10) Đồng hồ +10 theme ---------- */
  function buildClockThemes63() {
    var picker = $('v6-clock-picker');
    var scr = document.querySelector('[data-screen-id="flip"]');
    if (!picker || !scr) return;
    var saved = (readJSON(LS_CLOCK63, {}) || {}).theme;
    CLOCK_NEW_THEMES.forEach(function (t) {
      if (picker.querySelector('[data-v63-clock="' + t.id + '"]')) return;
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('data-v63-clock', t.id);
      b.textContent = t.label;
      b.addEventListener('click', function () {
        writeJSON(LS_CLOCK63, { theme: t.id });
        scr.setAttribute('data-clock-theme', t.id);
        picker.querySelectorAll('button').forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on');
        markSettingsDirty();
      });
      picker.appendChild(b);
    });
    /* Chọn theme cũ v6 thì bỏ lựa chọn v6.3 */
    picker.querySelectorAll('[data-v6-clock]').forEach(function (b) {
      b.addEventListener('click', function () { writeJSON(LS_CLOCK63, {}); });
    });
    if (saved && CLOCK_NEW_THEMES.some(function (t) { return t.id === saved; })) {
      scr.setAttribute('data-clock-theme', saved);
      picker.querySelectorAll('button').forEach(function (x) {
        x.classList.toggle('on', x.getAttribute('data-v63-clock') === saved);
      });
    }
  }

  /* ---------- Khởi tạo ---------- */
  function init() {
    applyTheme();
    setInterval(applyTheme, 60000);
    buildPermissions();
    buildUpdateBox();
    buildDimFullscreen();
    buildReaderBar();
    buildSettings63();
    buildDayDetail();
    buildClockThemes63();
    var newsBtn = $('btn-news-read');
    if (newsBtn) newsBtn.addEventListener('click', startNewsReading);
    var horoBtn = $('btn-horo-read');
    if (horoBtn) horoBtn.addEventListener('click', startHoroReading);
    renderNewsStatus();
    if (newsSettings.autoDaily) {
      setTimeout(function () { refreshNews(false); }, 2500);
    }
    window.addEventListener('online', function () {
      renderNewsStatus();
      if (newsSettings.autoDaily) refreshNews(false);
    });
    window.addEventListener('offline', renderNewsStatus);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') {
        applyTheme();
        if (newsSettings.autoDaily) refreshNews(false);
      }
    });
    if (VF6.bus) {
      VF6.bus.on('attention', function (ev) {
        attnLevel = Number(ev && ev.level) || 0;
        if (ev && ev.state === 'off') attnLevel = 0;
        if (alertActive() && reader) stopReader();
      });
    }
    /* Trạng thái đêm cho attention.js đọc */
    VF6.v63night = {
      mode: function () { return prefs.nightMode || 'auto'; },
      decision: nightDecision,
      confidence: nightConfidence,
      luminance: frameLuminance,
      setStatus: function (msg) {
        var el = $('v63-night-status');
        if (el && msg) el.textContent = msg;
      }
    };
  }
  VF6.v63 = {
    version: VERSION, pure: PURE,
    refreshNews: refreshNews, startNewsReading: startNewsReading,
    startHoroReading: startHoroReading, checkForUpdate: checkForUpdate,
    openDayDetail: openDayDetail, setThemeMode: setThemeMode,
    permStates: function () { return Object.assign({}, permStates); }
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
