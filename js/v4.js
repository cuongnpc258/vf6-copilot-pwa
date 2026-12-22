/* VF6 Copilot v6.0.0 (nền v4/v5) — Tử vi offline, LED neon nhạc, Mochi nhìn theo gaze,
   Flip Clock, yêu thích/sắp xếp màn hình + Admin + đồng bộ cấu hình UI.
   Không thêm thư viện; mọi nội dung tử vi sinh offline theo seed. */
(function () {
  'use strict';

  /* ================= Phần thuần (test được bằng Node) ================= */

  var SCREEN_REGISTRY = [
    { id: 'mochi', name: 'Mochi', short: 'Mochi', icon: 'sparkles' },
    { id: 'trip', name: 'Hành trình', short: 'Hành trình', icon: 'route' },
    { id: 'chill', name: 'Chill', short: 'Chill', icon: 'music' },
    { id: 'today', name: 'Hôm nay & Tử vi', short: 'Hôm nay', icon: 'calendar' },
    { id: 'led', name: 'LED', short: 'LED', icon: 'led' },
    { id: 'flip', name: 'Đồng hồ', short: 'Đồng hồ', icon: 'flip' },
    { id: 'settings', name: 'Cài đặt', short: 'Cài đặt', icon: 'settings' }
  ];
  /* v6: config cũ -> màn mới (daily+horoscope gộp thành today;
     cockpit/garage đã xóa nên bị loại bỏ). */
  var LEGACY_SCREEN_MAP = { daily: 'today', horoscope: 'today' };
  function mapScreenId(id) { return LEGACY_SCREEN_MAP[id] || id; }
  var SCREEN_IDS = SCREEN_REGISTRY.map(function (s) { return s.id; });

  var LED_EFFECTS = [
    { id: 'eq', name: 'Cột EQ neon' },
    { id: 'wave', name: 'Sóng sine' },
    { id: 'pulse', name: 'Vòng pulse bass' },
    { id: 'fireworks', name: 'Pháo hoa theo beat' },
    { id: 'tunnel', name: 'Đường hầm spectrum' },
    { id: 'matrix', name: 'Mưa matrix' },
    { id: 'heartbeat', name: 'Tim đập' },
    { id: 'dotcircle', name: 'Vòng dot-matrix' },
    { id: 'mirror', name: 'Sóng gương' },
    { id: 'aurora-wave', name: 'Sóng cực quang' },
    { id: 'galaxy-spiral', name: 'Xoáy thiên hà' },
    { id: 'crystal-prism', name: 'Lăng kính pha lê' },
    { id: 'neon-rain', name: 'Mưa neon Tokyo' },
    { id: 'solar-flare', name: 'Bão mặt trời' },
    { id: 'bubble-pop', name: 'Bong bóng pop' },
    { id: 'laser-grid', name: 'Lưới laser retro' },
    { id: 'heart-wave', name: 'Sóng tim hồng' },
    { id: 'starfall', name: 'Mưa sao băng' },
    { id: 'vinyl-groove', name: 'Rãnh đĩa than neon' }
  ];

  function clamp(v, min, max) { return v < min ? min : (v > max ? max : v); }

  /* Hash phía client chỉ để tránh lộ passcode dạng rõ trong code.
     Đây là khóa giao diện, KHÔNG phải bảo mật thật. */
  function hashAdminCode(code) {
    var str = 'vf6-admin-v4:' + String(code == null ? '' : code);
    var h1 = 0xdeadbeef ^ 0x9e3779b9;
    var h2 = 0x41c6ce57 ^ 0x9e3779b9;
    for (var i = 0; i < str.length; i++) {
      var ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    function hex(n) { return ('00000000' + (n >>> 0).toString(16)).slice(-8); }
    return hex(h2) + hex(h1);
  }
  var ADMIN_CODE_HASH = '5f15730b083f82d6';
  function verifyAdminCode(code) {
    return typeof code === 'string' && code.length > 0 && hashAdminCode(code) === ADMIN_CODE_HASH;
  }

  function hashSeed(str) {
    var h = 2166136261;
    var s = String(str || '');
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pad2(n) { return String(n).padStart(2, '0'); }
  function isoWeekKey(d) {
    var date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    var dayNum = (date.getUTCDay() + 6) % 7; // T2=0
    date.setUTCDate(date.getUTCDate() - dayNum + 3); // thứ Năm của tuần ISO
    var firstThursday = new Date(Date.UTC(date.getUTCFullYear(), 0, 4));
    var fDayNum = (firstThursday.getUTCDay() + 6) % 7;
    firstThursday.setUTCDate(firstThursday.getUTCDate() - fDayNum + 3);
    var week = 1 + Math.round((date - firstThursday) / (7 * 24 * 3600 * 1000));
    return date.getUTCFullYear() + '-W' + pad2(week);
  }
  function periodKey(period, date) {
    var d = date instanceof Date ? date : new Date(date || Date.now());
    if (period === 'week') return isoWeekKey(d);
    if (period === 'month') return d.getFullYear() + '-' + pad2(d.getMonth() + 1);
    if (period === 'year') return String(d.getFullYear());
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  var HORO = {
    day: {
      label: 'Ngày',
      titles: ['Ngày êm đường thoáng', 'Ngày tỉnh táo rạng rỡ', 'Ngày thuận gió xuôi đường', 'Ngày nhẹ ga vững lái', 'Ngày sáng mắt sáng lòng', 'Ngày bình an từng cây số'],
      openings: [
        'Hôm nay nhịp sống của bạn có xu hướng nhẹ nhàng và dễ vào guồng hơn thường lệ.',
        'Một ngày hợp để làm việc gọn gàng, tránh ôm đồm quá nhiều đầu việc cùng lúc.',
        'Tinh thần hôm nay khá sáng, những quyết định nhỏ sẽ mang lại cảm giác chủ động.',
        'Hôm nay bạn dễ gặp người hỗ trợ đúng lúc nếu chịu mở lời một cách khéo léo.',
        'Năng lượng hôm nay thiên về sự ổn định, càng bình tĩnh càng dễ thấy cơ hội.',
        'Một ngày thích hợp để sắp xếp lại lịch trình và dành chút thời gian cho bản thân.'
      ],
      middles: [
        'Hãy ưu tiên việc quan trọng nhất vào buổi sáng, phần còn lại sẽ tự trôi êm hơn.',
        'Một khoản chi nhỏ cho sức khỏe hoặc sự thoải mái hôm nay là khoản đầu tư đáng giá.',
        'Tránh tranh luận vội vàng; một câu nói mềm mỏng sẽ giữ được hòa khí cả ngày.',
        'Nếu có chuyến đi ngắn, hãy xuất phát sớm hơn vài phút để tâm thế luôn thong thả.',
        'Uống đủ nước và nghỉ mắt ngắn giữa giờ sẽ giúp bạn giữ phong độ đến cuối ngày.',
        'Tin vui có thể đến từ một việc tưởng như rất nhỏ, đừng vội bỏ qua những tín hiệu tốt.'
      ],
      speak: [
        'Tử vi hôm nay nhắc mình lái êm, giữ khoảng cách và mỉm cười với ngày mới nhé bác tài.',
        'Hôm nay vận trình khá nhẹ nhàng, bác tài cứ bình tĩnh, đường sẽ tự thoáng dần thôi.',
        'Mochi thấy hôm nay hợp với sự thong thả, xuất phát sớm một chút là mọi việc êm ru.',
        'Ngày mới năng lượng tốt lắm, bác tài nhớ uống nước và giữ mắt thật tỉnh táo nhé.',
        'Hôm nay may mắn đến từ sự gọn gàng, mình lái gọn gàng là cả ngày suôn sẻ nè.',
        'Tử vi ngày nhắc bác tài tránh vội vàng ở giao lộ, chậm một nhịp là an toàn cả chặng.'
      ]
    },
    week: {
      label: 'Tuần',
      titles: ['Tuần bứt phá nhẹ nhàng', 'Tuần cân bằng vững vàng', 'Tuần nhiều tín hiệu tốt', 'Tuần gọn gàng hiệu quả', 'Tuần kết nối ấm áp'],
      openings: [
        'Tuần này vận trình thiên về tích lũy: việc nhỏ làm đều sẽ thành kết quả rõ rệt.',
        'Một tuần hợp để chốt những việc còn dang dở và mở ra một kế hoạch mới gọn hơn.',
        'Tuần này bạn dễ được ghi nhận nếu chủ động chia sẻ tiến độ thay vì chờ được hỏi.',
        'Nhịp tuần khá đều, chỉ cần giữ kỷ luật nghỉ ngơi là năng lượng không bị hụt cuối tuần.',
        'Tuần này tài chính có xu hướng ổn định nếu bạn tránh mua sắm theo cảm xúc.'
      ],
      middles: [
        'Hãy dành một buổi tối trong tuần để tổng kết và chuẩn bị sẵn cho những ngày tiếp theo.',
        'Một cuộc hẹn hoặc chuyến đi ngắn cuối tuần sẽ giúp nạp lại tinh thần rất hiệu quả.',
        'Chú ý bảo dưỡng những thứ nhỏ quanh mình, từ chiếc xe đến giấc ngủ, mọi thứ đều đáng chăm.',
        'Nếu gặp việc khó, chia nhỏ từng bước sẽ dễ hơn nhiều so với cố giải quyết một lần.',
        'Giữ lời hứa với bản thân về giờ nghỉ, cơ thể khỏe thì vận may cũng dễ gõ cửa hơn.'
      ],
      speak: [
        'Tử vi tuần này hợp với sự đều đặn, bác tài lái đều tay và nghỉ đều giờ là khỏe re.',
        'Tuần này Mochi nhắc mình chốt việc gọn gàng, đừng để mệt mỏi dồn tới cuối tuần nhé.',
        'Vận tuần khá ổn định, bác tài cứ giữ nhịp sinh hoạt tốt là may mắn tự tìm đến.',
        'Tuần này hợp để chăm sóc chiếc xe và chính mình, cả hai cùng khỏe thì đi đâu cũng vui.',
        'Mochi thấy tuần này nên dành một buổi tối thư giãn, nạp pin cho người cũng quan trọng như sạc xe.'
      ]
    },
    month: {
      label: 'Tháng',
      titles: ['Tháng mở đường mới', 'Tháng tích lũy bền bỉ', 'Tháng sáng rõ mục tiêu', 'Tháng ấm áp kết nối', 'Tháng vững vàng tài lộc'],
      openings: [
        'Tháng này là giai đoạn gieo hạt: những thói quen tốt bắt đầu bây giờ sẽ cho quả ngọt về sau.',
        'Vận tháng thiên về mở rộng mối quan hệ, người quen cũ có thể mang đến cơ hội mới.',
        'Tháng này bạn có xu hướng nhìn rõ hơn điều mình thật sự muốn, hãy tin vào sự rõ ràng đó.',
        'Một tháng hợp để học thêm kỹ năng mới hoặc nâng cấp công cụ làm việc của mình.',
        'Tài lộc tháng này đến từ sự chăm chỉ đều đặn hơn là những cú bứt phá mạo hiểm.'
      ],
      middles: [
        'Hãy đặt một mục tiêu tài chính nhỏ và theo dõi nó mỗi tuần, bạn sẽ bất ngờ với kết quả.',
        'Đừng ngại nói không với những việc làm loãng năng lượng; tháng này chất lượng hơn số lượng.',
        'Một chuyến đi xa trong tháng, dù ngắn, cũng giúp đầu óc thông thoáng và nhiều ý tưởng mới.',
        'Chăm sóc sức khỏe xương khớp và giấc ngủ là khoản đầu tư sinh lời nhất trong tháng này.',
        'Giữ giấy tờ và lịch trình ngăn nắp sẽ giúp bạn tránh được những rắc rối không đáng có.'
      ],
      speak: [
        'Tử vi tháng này nhắc mình gieo thói quen tốt, lái xe an toàn mỗi ngày là tích phúc đó bác tài.',
        'Tháng này vận trình hợp với học hỏi, bác tài thử một điều mới nhỏ thôi cũng thấy vui rồi.',
        'Mochi thấy tháng này tài lộc đến từ sự đều đặn, mình cứ chăm chỉ và bình tĩnh nhé.',
        'Tháng này nên dành thời gian cho gia đình và một chuyến đi ngắn, tinh thần sẽ sáng hẳn lên.',
        'Tử vi tháng nhắc bác tài ngủ đủ giấc, người khỏe thì đường dài mấy cũng hóa gần.'
      ]
    },
    year: {
      label: 'Năm',
      titles: ['Năm vững gốc nở hoa', 'Năm chuyển mình tích cực', 'Năm bình an thịnh vượng', 'Năm mở rộng chân trời', 'Năm bền bỉ gặt quả'],
      openings: [
        'Năm nay vận trình tổng thể thiên về xây nền: càng vững gốc, cuối năm càng dễ nở hoa.',
        'Một năm có nhiều chuyển động tích cực nếu bạn dám thay đổi những thói quen đã cũ.',
        'Năm nay quý nhân thường xuất hiện qua những mối quan hệ chân thành, hãy giữ chữ tín làm đầu.',
        'Sức khỏe và gia đình là hai trụ cột may mắn lớn nhất của bạn trong năm nay.',
        'Năm nay hợp để đi xa, học rộng và mở thêm một hướng thu nhập phụ nếu có điều kiện.'
      ],
      middles: [
        'Hãy chia mục tiêu năm thành từng quý nhỏ, mỗi quý một thắng lợi nhỏ sẽ tạo đà rất lớn.',
        'Tránh vay mượn mạo hiểm; tích lũy đều đặn và bảo vệ sức khỏe là chiến lược thắng dài hạn.',
        'Một kỹ năng mới học trong năm nay có thể trở thành lợi thế bất ngờ ở những năm tiếp theo.',
        'Dành thời gian cho người thân nhiều hơn, đó là nguồn năng lượng bền nhất của bạn.',
        'Cuối năm là thời điểm gặt quả, nên những tháng đầu năm đừng ngại đầu tư công sức.'
      ],
      speak: [
        'Tử vi năm nay nhắc mình xây nền vững chắc, mỗi chuyến đi an toàn là một viên gạch may mắn.',
        'Năm nay vận trình hợp với chuyển mình, bác tài cứ mạnh dạn thử điều mới từng bước nhỏ nhé.',
        'Mochi thấy năm nay sức khỏe và gia đình là lộc lớn nhất, mình giữ gìn thật tốt nha bác tài.',
        'Năm nay hợp đi xa học rộng, biết đâu một cung đường mới lại mở ra cơ hội mới đó.',
        'Tử vi năm nhắc bác tài giữ chữ tín, người tin mình thì đường đời cũng rộng mở hơn.'
      ]
    }
  };
  var LUCKY_COLORS = ['Xanh ngọc', 'Vàng nắng', 'Hồng sakura', 'Tím lavender', 'Cam hoàng hôn', 'Xanh biển', 'Trắng sữa', 'Đỏ may mắn', 'Xanh matcha', 'Bạc ánh kim'];
  var GOOD_HOURS = ['05:00 – 07:00', '07:00 – 09:00', '09:00 – 11:00', '11:00 – 13:00', '13:00 – 15:00', '15:00 – 17:00', '17:00 – 19:00', '19:00 – 21:00'];
  var DRIVING_TIPS = [
    'Giữ khoảng cách an toàn và nghỉ ngắn khi thấy mỏi mắt.',
    'Kiểm tra pin, lốp và gương trước khi xuất phát xa.',
    'Đi sớm vài phút để không phải vội ở bất kỳ đoạn nào.',
    'Uống nước đều, điều hòa mát nhẹ giúp đầu óc tỉnh táo.',
    'Khi buồn ngủ, dừng ở nơi an toàn và chợp mắt ngắn.',
    'Nhẹ chân ga, mượt chân phanh là phong thái tài xế xịn.'
  ];

  function zodiacBrief(dob) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dob || '');
    if (!m) return null;
    var year = Number(m[1]); var month = Number(m[2]); var day = Number(m[3]);
    var animals = ['Thân', 'Dậu', 'Tuất', 'Hợi', 'Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi'];
    var stems = ['Canh', 'Tân', 'Nhâm', 'Quý', 'Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ'];
    var signs = [[1, 19, 'Ma Kết'], [2, 18, 'Bảo Bình'], [3, 20, 'Song Ngư'], [4, 19, 'Bạch Dương'], [5, 20, 'Kim Ngưu'], [6, 20, 'Song Tử'], [7, 22, 'Cự Giải'], [8, 22, 'Sư Tử'], [9, 22, 'Xử Nữ'], [10, 22, 'Thiên Bình'], [11, 21, 'Bọ Cạp'], [12, 21, 'Nhân Mã'], [12, 31, 'Ma Kết']];
    var sign = 'Ma Kết';
    for (var i = 0; i < signs.length; i++) {
      if (month < signs[i][0] || (month === signs[i][0] && day <= signs[i][1])) { sign = signs[i][2]; break; }
    }
    return { canChi: stems[year % 10] + ' ' + animals[year % 12], sign: sign };
  }

  /* Sinh tử vi xác định theo seed: cùng hồ sơ + cùng kỳ => cùng nội dung. */
  function seededHoroscope(profile, period, date) {
    var p = HORO[period] ? period : 'day';
    var name = profile && profile.name ? String(profile.name).trim() : '';
    var dob = profile && profile.dob ? String(profile.dob).trim() : '';
    var key = periodKey(p, date);
    var rnd = mulberry32(hashSeed(name + '|' + dob + '|' + p + '|' + key));
    function pick(arr) { return arr[Math.floor(rnd() * arr.length)]; }
    function score() { return 55 + Math.floor(rnd() * 44); } // 55..98
    var z = zodiacBrief(dob);
    var firstName = name ? name.split(/\s+/).pop() : '';
    return {
      period: p,
      periodLabel: HORO[p].label,
      periodKey: key,
      title: pick(HORO[p].titles),
      summary: pick(HORO[p].openings) + ' ' + pick(HORO[p].middles),
      speakLine: pick(HORO[p].speak),
      drivingTip: pick(DRIVING_TIPS),
      luckyNumber: 1 + Math.floor(rnd() * 99),
      luckyColor: pick(LUCKY_COLORS),
      goodHour: pick(GOOD_HOURS),
      scores: { luck: score(), focus: score(), wealth: score(), health: score() },
      firstName: firstName,
      zodiac: z
    };
  }

  function normalizeUiConfig(raw) {
    var src = raw && typeof raw === 'object' ? raw : {};
    var order = [];
    (Array.isArray(src.order) ? src.order : []).forEach(function (rawId) {
      var id = mapScreenId(rawId);
      if (SCREEN_IDS.indexOf(id) >= 0 && order.indexOf(id) === -1) order.push(id);
    });
    SCREEN_IDS.forEach(function (id) { if (order.indexOf(id) === -1) order.push(id); });
    var favorites = [];
    (Array.isArray(src.favorites) ? src.favorites : []).forEach(function (rawId) {
      var id = mapScreenId(rawId);
      if (SCREEN_IDS.indexOf(id) >= 0 && favorites.indexOf(id) === -1) favorites.push(id);
    });
    return {
      order: order,
      favorites: favorites,
      updatedAt: typeof src.updatedAt === 'string' ? src.updatedAt : ''
    };
  }

  var WEEKDAYS_VI = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  function formatFlipDate(date) {
    var d = date instanceof Date ? date : new Date(date || Date.now());
    return {
      weekday: WEEKDAYS_VI[d.getDay()],
      dateText: pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear(),
      fullText: WEEKDAYS_VI[d.getDay()] + ', ngày ' + d.getDate() + ' tháng ' + (d.getMonth() + 1) + ' năm ' + d.getFullYear(),
      hh: pad2(d.getHours()), mm: pad2(d.getMinutes()), ss: pad2(d.getSeconds())
    };
  }

  var PURE = {
    SCREEN_REGISTRY: SCREEN_REGISTRY,
    LED_EFFECTS: LED_EFFECTS,
    hashAdminCode: hashAdminCode,
    verifyAdminCode: verifyAdminCode,
    periodKey: periodKey,
    seededHoroscope: seededHoroscope,
    normalizeUiConfig: normalizeUiConfig,
    mapScreenId: mapScreenId,
    formatFlipDate: formatFlipDate
  };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = PURE;
    return;
  }

  /* ================= Phần DOM / ứng dụng ================= */
  var VF6 = window.VF6 = window.VF6 || {};
  var LS_UI = 'vf6_v4_ui';
  var LS_SET = 'vf6_v4_settings';
  var LS_HORO_LOG = 'vf6_v4_horo_speak_log';

  function $(id) { return document.getElementById(id); }
  function toast(msg) { if (typeof VF6.toast === 'function') VF6.toast(msg); }
  function readJSON(key, fallback) {
    try { var raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; }
    catch (_) { return fallback; }
  }
  function writeJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {}
  }

  var uiConfig = normalizeUiConfig(readJSON(LS_UI, null));
  var settings = Object.assign({
    horoVoice: true,
    horoFreqMin: 15,
    ledEffect: 'eq',
    ledRandom: true,
    ledSensitivity: 1,
    favOnly: false,
    breakReminder: true,
    breakAfterMin: 60,
    autoDim: false
  }, readJSON(LS_SET, {}) || {});
  if ([0, 10, 15, 25].indexOf(Number(settings.horoFreqMin)) === -1) settings.horoFreqMin = 15;
  settings.horoFreqMin = Number(settings.horoFreqMin);

  var adminUnlocked = false;
  var adminCodeMemory = ''; // chỉ giữ trong RAM phiên này để gửi GAS, không lưu local
  var viewMode = settings.favOnly ? 'fav' : 'all'; // all | fav | focus
  var FOCUS_IDS = ['mochi', 'trip', 'chill'];

  function saveUiConfig() {
    uiConfig.updatedAt = new Date().toISOString();
    writeJSON(LS_UI, uiConfig);
    /* v6: báo cho bottom nav/sheet Thêm vẽ lại ngay + đồng bộ tự động. */
    if (VF6.bus) VF6.bus.emit('uiconfig', { config: JSON.parse(JSON.stringify(uiConfig)) });
    if (VF6.v5 && typeof VF6.v5.refreshNav === 'function') VF6.v5.refreshNav();
  }
  function saveSettings() { writeJSON(LS_SET, settings); }

  function screenEl(id) { return document.querySelector('#deck .screen[data-screen-id="' + id + '"]'); }
  function registryItem(id) {
    for (var i = 0; i < SCREEN_REGISTRY.length; i++) if (SCREEN_REGISTRY[i].id === id) return SCREEN_REGISTRY[i];
    return { id: id, name: id, short: id, icon: 'sparkles' };
  }
  function visibleIds() {
    if (viewMode === 'fav') {
      var fav = uiConfig.order.filter(function (id) { return uiConfig.favorites.indexOf(id) >= 0; });
      return fav.length ? fav : uiConfig.order.slice();
    }
    if (viewMode === 'focus') return uiConfig.order.filter(function (id) { return FOCUS_IDS.indexOf(id) >= 0; });
    return uiConfig.order.slice();
  }
  function currentScreenId() {
    if (VF6.state && VF6.state.activeScreenId) return VF6.state.activeScreenId;
    var vis = visibleIds();
    var idx = VF6.state && typeof VF6.state.activeScreen === 'number' ? VF6.state.activeScreen : 0;
    return vis[clamp(idx, 0, vis.length - 1)] || 'mochi';
  }

  function goToScreenId(rawId, instant) {
    var id = mapScreenId(rawId);
    var vis = visibleIds();
    var idx = vis.indexOf(id);
    if (idx === -1) return false;
    var deck = $('deck');
    if (deck && deck.clientWidth > 0) {
      deck.scrollTo({ left: idx * deck.clientWidth, behavior: instant ? 'auto' : 'smooth' });
    }
    if (VF6.state) {
      var changed = VF6.state.activeScreen !== idx || VF6.state.activeScreenId !== id;
      VF6.state.activeScreen = idx;
      VF6.state.activeScreenId = id;
      if (changed && VF6.bus) VF6.bus.emit('screen', { index: idx, id: id });
    }
    updateNavUI();
    onScreenChanged(id);
    return true;
  }

  function applyOrderAndVisibility(keepId) {
    var deck = $('deck');
    if (!deck) return;
    var current = keepId || currentScreenId();
    uiConfig.order.forEach(function (id) {
      var el = screenEl(id);
      if (el) deck.appendChild(el);
    });
    var vis = visibleIds();
    uiConfig.order.forEach(function (id) {
      var el = screenEl(id);
      if (el) el.classList.toggle('v4-hidden-screen', vis.indexOf(id) === -1);
    });
    buildNav();
    buildAdminList();
    var target = vis.indexOf(current) >= 0 ? current : vis[0];
    // Chờ layout cập nhật sau khi ẩn/hiện rồi mới snap
    window.requestAnimationFrame(function () { goToScreenId(target, true); });
  }

  function buildNav() {
    var dotsWrap = $('v4-nav-dots');
    var quickWrap = $('v4-quick-nav');
    var vis = visibleIds();
    if (dotsWrap) {
      dotsWrap.innerHTML = '';
      vis.forEach(function (id, idx) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'nav-dot';
        b.setAttribute('data-i', String(idx));
        b.setAttribute('data-screen-id', id);
        b.setAttribute('aria-label', registryItem(id).name);
        b.addEventListener('click', function () { goToScreenId(id); });
        dotsWrap.appendChild(b);
      });
    }
    if (quickWrap) {
      quickWrap.innerHTML = '';
      vis.forEach(function (id) {
        var item = registryItem(id);
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'v4-quick-btn';
        b.setAttribute('data-screen-id', id);
        b.setAttribute('aria-label', 'Mở màn ' + item.name);
        var star = uiConfig.favorites.indexOf(id) >= 0 ? '<span class="v4-fav-star" aria-hidden="true">★</span>' : '';
        b.innerHTML = '<span class="ic" data-icon="' + item.icon + '"></span><span class="v4-quick-label">' + item.short + '</span>' + star;
        b.addEventListener('click', function () { goToScreenId(id); });
        quickWrap.appendChild(b);
      });
      if (typeof VF6.renderIcons === 'function') VF6.renderIcons(quickWrap);
    }
    updateNavUI();
  }

  function updateNavUI() {
    var id = currentScreenId();
    var vis = visibleIds();
    var idx = vis.indexOf(id);
    document.querySelectorAll('#v4-nav-dots .nav-dot').forEach(function (dot) {
      dot.classList.toggle('active', dot.getAttribute('data-screen-id') === id);
    });
    document.querySelectorAll('#v4-quick-nav .v4-quick-btn').forEach(function (btn) {
      var active = btn.getAttribute('data-screen-id') === id;
      btn.classList.toggle('active', active);
      if (active) {
        var wrap = $('v4-quick-nav');
        if (wrap && wrap.scrollWidth > wrap.clientWidth) {
          var target = btn.offsetLeft - (wrap.clientWidth - btn.offsetWidth) / 2;
          try { wrap.scrollTo({ left: Math.max(0, target), behavior: 'smooth' }); }
          catch (_) { wrap.scrollLeft = Math.max(0, target); }
        }
      }
    });
    var pos = $('v4-screen-pos');
    if (pos) pos.textContent = (idx + 1) + '/' + vis.length + ' · ' + registryItem(id).name;
  }

  /* ---- Admin: yêu thích + sắp xếp + đồng bộ Sheet ---- */
  function buildAdminList() {
    var wrap = $('v4-admin-list');
    if (!wrap) return;
    wrap.innerHTML = '';
    uiConfig.order.forEach(function (id, idx) {
      var item = registryItem(id);
      var row = document.createElement('div');
      row.className = 'v4-admin-row';
      var fav = uiConfig.favorites.indexOf(id) >= 0;
      row.innerHTML =
        '<span class="v4-admin-name"><span class="ic" data-icon="' + item.icon + '"></span>' + item.name + '</span>' +
        '<button type="button" class="v4-admin-btn v4-fav-btn' + (fav ? ' on' : '') + '" data-act="fav" aria-label="Yêu thích ' + item.name + '" aria-pressed="' + fav + '">★</button>' +
        '<button type="button" class="v4-admin-btn" data-act="up" aria-label="Đưa ' + item.name + ' lên trước"' + (idx === 0 ? ' disabled' : '') + '>↑</button>' +
        '<button type="button" class="v4-admin-btn" data-act="down" aria-label="Đưa ' + item.name + ' xuống sau"' + (idx === uiConfig.order.length - 1 ? ' disabled' : '') + '>↓</button>';
      row.querySelectorAll('button').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var act = btn.getAttribute('data-act');
          if (act === 'fav') {
            var at = uiConfig.favorites.indexOf(id);
            if (at >= 0) uiConfig.favorites.splice(at, 1); else uiConfig.favorites.push(id);
            if (viewMode === 'fav' && uiConfig.favorites.length === 0) {
              viewMode = 'all'; settings.favOnly = false; saveSettings(); syncUtilityUI();
              toast('Đã tắt chế độ chỉ màn yêu thích vì chưa còn màn nào được chọn');
            }
          } else if (act === 'up' && idx > 0) {
            uiConfig.order.splice(idx, 1); uiConfig.order.splice(idx - 1, 0, id);
          } else if (act === 'down' && idx < uiConfig.order.length - 1) {
            uiConfig.order.splice(idx, 1); uiConfig.order.splice(idx + 1, 0, id);
          }
          saveUiConfig();
          applyOrderAndVisibility(currentScreenId());
          setAdminStatus('Đã lưu lúc ' + new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) + ' — trang chính đã cập nhật, sẽ tự đồng bộ lên Sheet khi có mạng.');
        });
      });
      wrap.appendChild(row);
    });
    if (typeof VF6.renderIcons === 'function') VF6.renderIcons(wrap);
  }

  function setAdminStatus(msg) {
    var el = $('v4-admin-status');
    if (el) el.textContent = msg;
  }
  function isLoggedIn() {
    try { var a = JSON.parse(localStorage.getItem('vf6_v6_auth') || 'null'); return !!(a && a.hash); }
    catch (_) { return false; }
  }
  function setAdminUnlocked(unlocked) {
    adminUnlocked = !!unlocked;
    var panel = $('v4-admin-panel');
    if (panel) panel.hidden = !adminUnlocked;
    if (!adminUnlocked) adminCodeMemory = '';
    if (!adminUnlocked) {
      setAdminStatus('Hãy đăng nhập bằng passcode ở mục đầu tiên trong Cài đặt để sửa menu.');
    }
  }
  function refreshAdminGate() {
    setAdminUnlocked(isLoggedIn());
    if (adminUnlocked) buildAdminList();
  }

  function gasUrl() {
    if (VF6.sync && typeof VF6.sync.getGasUrl === 'function') return VF6.sync.getGasUrl();
    try { return (localStorage.getItem('vf6_gas_url') || '').trim(); } catch (_) { return ''; }
  }

  async function pushUiConfigToSheet() {
    if (!adminUnlocked) { setAdminStatus('Hãy mở khóa Admin trước khi đồng bộ.'); return; }
    if (!gasUrl()) { setAdminStatus('Chưa có URL Google Apps Script. Cấu hình vẫn đã lưu trên máy; hãy nhập URL ở màn Hành trình rồi thử lại.'); return; }
    if (!navigator.onLine) { setAdminStatus('Đang offline. Cấu hình đã lưu trên máy, có mạng hãy đẩy lại.'); return; }
    setAdminStatus('Đang đẩy cấu hình lên Google Sheet…');
    try {
      var result = await VF6.sync.pushUiConfig(
        { order: uiConfig.order.slice(), favorites: uiConfig.favorites.slice(), updatedAt: uiConfig.updatedAt || new Date().toISOString() },
        hashAdminCode(adminCodeMemory)
      );
      if (result && result.ok) {
        setAdminStatus('Đã đẩy cấu hình lên Sheet thành công lúc ' + new Date().toLocaleTimeString('vi-VN') + '.');
        toast('Đã đồng bộ cấu hình màn hình lên Sheet');
      } else {
        setAdminStatus('Đẩy cấu hình chưa thành công: ' + ((result && result.error) || 'Apps Script chưa hỗ trợ bản v4. Hãy deploy lại Code.gs mới nhất.'));
      }
    } catch (err) {
      setAdminStatus('Lỗi đẩy cấu hình: ' + (err && err.message ? err.message : err) + '. Nếu vừa nâng cấp, hãy deploy lại Apps Script bản mới.');
    }
  }

  async function pullUiConfigFromSheet() {
    if (!adminUnlocked) { setAdminStatus('Hãy mở khóa Admin trước khi đồng bộ.'); return; }
    if (!gasUrl()) { setAdminStatus('Chưa có URL Google Apps Script. Hãy nhập URL ở màn Hành trình rồi thử lại.'); return; }
    if (!navigator.onLine) { setAdminStatus('Đang offline, chưa tải được cấu hình từ Sheet.'); return; }
    setAdminStatus('Đang tải cấu hình từ Google Sheet…');
    try {
      var result = await VF6.sync.pullUiConfig(hashAdminCode(adminCodeMemory));
      if (result && result.ok && result.config) {
        uiConfig = normalizeUiConfig(result.config);
        saveUiConfig();
        applyOrderAndVisibility(currentScreenId());
        setAdminStatus('Đã tải và áp dụng cấu hình từ Sheet' + (uiConfig.updatedAt ? ' (cập nhật ' + uiConfig.updatedAt + ')' : '') + '.');
        toast('Đã áp dụng cấu hình màn hình từ Sheet');
      } else {
        setAdminStatus('Chưa tải được cấu hình: ' + ((result && result.error) || 'Sheet chưa có cấu hình hoặc Apps Script chưa deploy bản v4.'));
      }
    } catch (err) {
      setAdminStatus('Lỗi tải cấu hình: ' + (err && err.message ? err.message : err) + '. Hãy kiểm tra đã deploy lại Apps Script bản mới chưa.');
    }
  }

  function initAdminUI() {
    /* v6: không còn ô passcode Admin riêng — dùng chung đăng nhập passcode
       duy nhất (js/v6.js). Menu tự đồng bộ qua gói cài đặt người dùng. */
    var btnReset = $('v4-admin-reset');
    if (btnReset) btnReset.addEventListener('click', function () {
      uiConfig = normalizeUiConfig(null);
      saveUiConfig();
      applyOrderAndVisibility(currentScreenId());
      setAdminStatus('Đã khôi phục thứ tự mặc định, trang chính đã cập nhật và sẽ tự đồng bộ.');
    });
    if (VF6.bus && typeof VF6.bus.on === 'function') {
      VF6.bus.on('auth', refreshAdminGate);
    }
    refreshAdminGate();
  }

  /* ---- Tử vi: hồ sơ, hiển thị 4 kỳ, Mochi nói thưa ---- */
  function readProfile() {
    try {
      var raw = localStorage.getItem('vf6_profile');
      var p = raw ? JSON.parse(raw) : {};
      return { name: String(p.name || '').trim(), dob: String(p.dob || '').trim() };
    } catch (_) { return { name: '', dob: '' }; }
  }
  var horoPeriod = 'day';
  var horoSpeakTimer = null;
  var horoNextDueAt = 0;
  var horoSpeakCount = 0;

  function renderHoroscope() {
    var profile = readProfile();
    var data = seededHoroscope(profile, horoPeriod, new Date());
    var title = $('v4-horo-title');
    var summary = $('v4-horo-summary');
    var meta = $('v4-horo-meta');
    var profileLine = $('v4-horo-profile-line');
    if (title) title.textContent = data.title;
    if (summary) summary.textContent = data.summary;
    if (meta) {
      meta.innerHTML =
        '<span>Số may mắn <strong>' + data.luckyNumber + '</strong></span>' +
        '<span>Màu hợp <strong>' + data.luckyColor + '</strong></span>' +
        '<span>Giờ tốt <strong>' + data.goodHour + '</strong></span>';
    }
    if (profileLine) {
      profileLine.textContent = profile.name || profile.dob
        ? ((profile.name || 'Bác tài') + (data.zodiac ? ' · ' + data.zodiac.canChi + ' · ' + data.zodiac.sign : '') + ' · ' + data.periodLabel + ' ' + data.periodKey)
        : 'Chưa có hồ sơ — nhập họ tên và ngày sinh để tử vi cá nhân hóa theo bạn.';
    }
    var tip = $('v4-horo-tip');
    if (tip) tip.textContent = 'Mochi nhắc lái xe: ' + data.drivingTip;
    var bars = { luck: 'v4-score-luck', focus: 'v4-score-focus', wealth: 'v4-score-wealth', health: 'v4-score-health' };
    Object.keys(bars).forEach(function (key) {
      var el = $(bars[key]);
      if (!el) return;
      var fill = el.querySelector('.v4-score-fill');
      var val = el.querySelector('.v4-score-val');
      if (fill) fill.style.width = data.scores[key] + '%';
      if (val) val.textContent = data.scores[key] + '/100';
    });
    document.querySelectorAll('.v4-horo-tab').forEach(function (tab) {
      tab.classList.toggle('active', tab.getAttribute('data-period') === horoPeriod);
    });
    return data;
  }

  function syncProfileInputs(source) {
    var profile = readProfile();
    var pairs = [['profile-name', profile.name], ['v4-profile-name', profile.name], ['profile-dob', profile.dob], ['v4-profile-dob', profile.dob]];
    pairs.forEach(function (pair) {
      var el = $(pair[0]);
      if (el && el !== source && el.value !== pair[1]) el.value = pair[1];
    });
    renderHoroscope();
  }

  function initHoroscopeUI() {
    document.querySelectorAll('.v4-horo-tab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        horoPeriod = tab.getAttribute('data-period') || 'day';
        renderHoroscope();
      });
    });
    var nameInput = $('v4-profile-name');
    var dobInput = $('v4-profile-dob');
    var onProfile = function () {
      var dailyName = $('profile-name');
      var dailyDob = $('profile-dob');
      if (dailyName && nameInput) dailyName.value = nameInput.value;
      if (dailyDob && dobInput) dailyDob.value = dobInput.value;
      // Kích hoạt handler gốc của core.js để lưu + cập nhật màn Daily
      if (dailyName) dailyName.dispatchEvent(new Event('input', { bubbles: true }));
      if (dailyDob) dailyDob.dispatchEvent(new Event('change', { bubbles: true }));
      if (!dailyName) {
        var prof = { name: nameInput ? nameInput.value.trim() : '', dob: dobInput ? dobInput.value : '' };
        if (typeof VF6.saveProfile === 'function') VF6.saveProfile(prof);
        else writeJSON('vf6_profile', prof);
      }
      renderHoroscope();
    };
    if (nameInput) nameInput.addEventListener('input', onProfile);
    if (dobInput) dobInput.addEventListener('change', onProfile);
    ['profile-name', 'profile-dob'].forEach(function (id) {
      var el = $(id);
      if (el) el.addEventListener(id === 'profile-name' ? 'input' : 'change', function () {
        window.setTimeout(function () { syncProfileInputs(el); }, 0);
      });
    });
    var btnSpeak = $('v4-horo-speak');
    if (btnSpeak) btnSpeak.addEventListener('click', function () { speakHoroscope(true); });
    var btnTest = $('v4-horo-test');
    if (btnTest) btnTest.addEventListener('click', function () { speakHoroscope(true); });
    syncProfileInputs(null);
  }

  function horoLog() {
    var arr = readJSON(LS_HORO_LOG, []);
    return Array.isArray(arr) ? arr.filter(function (t) { return typeof t === 'number'; }) : [];
  }
  function alertActive() {
    var box = $('mochi-alert');
    if (box && box.classList.contains('show')) return true;
    var st = VF6.state || {};
    return st.attention === 'drowsy' || st.attention === 'distracted';
  }
  function speechBusy() {
    try {
      return !!(window.speechSynthesis && (window.speechSynthesis.speaking || window.speechSynthesis.pending));
    } catch (_) { return false; }
  }
  function focusScore() {
    var m = VF6.attention && VF6.attention.stats && VF6.attention.stats.metrics;
    return m && typeof m.score === 'number' ? m.score : null;
  }
  function setHoroStatus(msg) {
    var el = $('v4-horo-status');
    if (el) el.textContent = msg;
  }

  function speakHoroscope(manual) {
    var periods = ['day', 'day', 'week', 'day', 'month', 'day', 'week', 'year'];
    var period = manual ? horoPeriod : periods[horoSpeakCount % periods.length];
    var data = seededHoroscope(readProfile(), period, new Date());
    var line = data.speakLine;
    if (typeof VF6.speak === 'function') VF6.speak(line, { priority: manual ? 2 : 1, mood: 'dreamy' });
    var bubble = $('mochi-bubble');
    if (bubble) bubble.textContent = line;
    horoSpeakCount += 1;
    var log = horoLog().concat([Date.now()]).filter(function (t) { return Date.now() - t < 24 * 3600 * 1000; });
    writeJSON(LS_HORO_LOG, log);
    setHoroStatus('Mochi vừa nói tử vi ' + data.periodLabel.toLowerCase() + ' lúc ' +
      new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) +
      (settings.horoVoice && settings.horoFreqMin > 0 ? ' · lần tự nói tiếp theo sau khoảng ' + settings.horoFreqMin + ' phút khi xe đang chạy.' : ' · chế độ tự nói đang tắt.'));
    return line;
  }

  function talkMode() {
    return (VF6.state && VF6.state.talkMode) || 'default';
  }
  function horoIntervalMin() {
    var base = Number(settings.horoFreqMin) || 0;
    if (base <= 0) return 0;
    /* v5: Auto Mắt thần không tự nói tử vi; Mặc định giữ >10 phút. */
    if (talkMode() === 'auto') return 0;
    if (talkMode() === 'default') return Math.max(12, base);
    return Math.max(5, base);
  }
  function horoSchedulerTick() {
    if (!settings.horoVoice || horoIntervalMin() <= 0) {
      setHoroStatus('Mochi tự nói tử vi đang tắt. Bật trong Cài đặt hoặc màn Tử vi khi bạn muốn nghe thưa thỉnh thoảng.');
      return;
    }
    var st = VF6.state || {};
    if (!st.started) return;
    var now = Date.now();
    if (!horoNextDueAt) horoNextDueAt = now + horoIntervalMin() * 60 * 1000;
    if (now < horoNextDueAt) return;
    // Hoãn thay vì bỏ: kiểm tra lại sau 1 phút khi điều kiện chưa hợp
    var defer = function (reason) {
      horoNextDueAt = now + 60 * 1000;
      setHoroStatus('Mochi sẽ nói tử vi sau ít phút nữa (' + reason + '), để không làm phiền bác tài.');
    };
    if (st.ttsEnabled === false) return defer('giọng nói đang tắt');
    if (alertActive()) return defer('đang có cảnh báo Mắt thần');
    if (speechBusy()) return defer('Mochi đang nói việc khác');
    var lastHour = horoLog().filter(function (t) { return now - t < 3600 * 1000; });
    if (lastHour.length >= 4) return defer('đã đủ tối đa 4 câu tử vi trong giờ này');
    var speed = Number(st.speedKmh) || 0;
    var focus = focusScore();
    var moving = speed >= 5 || st.demo;
    var lowFocus = focus !== null && focus < 60;
    if (!moving && !lowFocus) return defer('xe chưa chạy, Mochi chờ lúc lăn bánh mới kể');
    speakHoroscope(false);
    horoNextDueAt = now + horoIntervalMin() * 60 * 1000;
  }
  function initHoroScheduler() {
    horoNextDueAt = Date.now() + (horoIntervalMin() || 15) * 60 * 1000;
    if (horoSpeakTimer) window.clearInterval(horoSpeakTimer);
    horoSpeakTimer = window.setInterval(horoSchedulerTick, 30000);
    if (settings.horoVoice && settings.horoFreqMin > 0) {
      setHoroStatus('Mochi sẽ thỉnh thoảng nói 1 câu tử vi ngắn mỗi khoảng ' + settings.horoFreqMin + ' phút khi xe đang chạy (tối đa 4 câu/giờ, không nói lúc cảnh báo).');
    } else {
      setHoroStatus('Mochi tự nói tử vi đang tắt. Bạn vẫn bấm nghe thử bất cứ lúc nào.');
    }
  }

  /* ---- LED neon theo nhịp nhạc (micro nghe loa xe) ---- */
  var ledTab = 'neon';
  var ledRaf = 0;
  var ledStream = null;      // stream riêng của LED (tắt khi rời màn)
  var ledSource = null;
  var ledAnalyser = null;
  var ledUsingChillMic = false;
  var ledMicPending = false;
  var ledFreq = null;
  var ledBeat = 0;
  var ledBassAvg = 0.12;
  var ledLastBeatAt = 0;
  var ledRandomTimer = null;
  var ledParticles = [];
  var ledMatrixCols = [];
  var ledStartAt = 0;

  function ledPalette() {
    var cs = getComputedStyle(document.body);
    function v(name, fallback) {
      var val = (cs.getPropertyValue(name) || '').trim();
      return val || fallback;
    }
    return [v('--mint', '#5EEAD4'), v('--sky', '#7DD3FC'), v('--lavender', '#C4B5FD'), v('--peach', '#FDBA74'), v('--pink', '#F9A8D4')];
  }
  function setLedStatus(msg) {
    var el = $('v4-led-status');
    if (el) el.textContent = msg;
  }
  function ledEffectName(id) {
    for (var i = 0; i < LED_EFFECTS.length; i++) if (LED_EFFECTS[i].id === id) return LED_EFFECTS[i].name;
    return id;
  }
  function updateLedUI() {
    document.querySelectorAll('.v4-led-effect').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-effect') === settings.ledEffect);
    });
    var name = $('v4-led-effect-name');
    if (name) name.textContent = ledEffectName(settings.ledEffect) + (settings.ledRandom ? ' · ngẫu nhiên' : '');
    var btnMic = $('v4-led-mic');
    if (btnMic) {
      var on = !!(ledAnalyser || ledUsingChillMic);
      btnMic.classList.toggle('on', on);
      btnMic.setAttribute('aria-pressed', on ? 'true' : 'false');
      var lbl = btnMic.querySelector('.lbl');
      if (lbl) lbl.textContent = on ? 'Tắt mic nhạc' : 'Bật mic nghe loa xe';
    }
    var randomToggle = $('v4-led-random');
    if (randomToggle) randomToggle.checked = !!settings.ledRandom;
    var sens = $('v4-led-sensitivity');
    if (sens && Number(sens.value) !== Number(settings.ledSensitivity)) sens.value = settings.ledSensitivity;
  }

  function stopLedMicOwn() {
    if (ledSource) { try { ledSource.disconnect(); } catch (_) {} ledSource = null; }
    ledAnalyser = null;
    if (ledStream) {
      ledStream.getTracks().forEach(function (t) { try { t.stop(); } catch (_) {} });
      ledStream = null;
    }
    ledUsingChillMic = false;
    ledMicPending = false;
  }

  async function toggleLedMic() {
    if (ledAnalyser || ledUsingChillMic || ledMicPending) {
      stopLedMicOwn();
      setLedStatus('Đã tắt mic LED. Hiệu ứng vẫn chạy ở chế độ mô phỏng nhịp.');
      updateLedUI();
      return;
    }
    // Dùng lại micro Chill nếu đang bật, tránh mở stream thứ hai
    if (VF6.chill && typeof VF6.chill.getMicAnalyser === 'function' && VF6.chill.getMicAnalyser()) {
      ledUsingChillMic = true;
      setLedStatus('Đang dùng chung micro “Theo nhạc xe” của màn Chill. LED sẽ nảy theo loa xe.');
      updateLedUI();
      startLedLoop();
      return;
    }
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      setLedStatus('Trình duyệt/kết nối này không hỗ trợ micro. Hãy mở bằng HTTPS (GitHub Pages) trên Safari; hiệu ứng vẫn chạy mô phỏng.');
      return;
    }
    ledMicPending = true;
    setLedStatus('Đang xin quyền micro để nghe nhạc từ loa xe…');
    try {
      var ctx = typeof VF6.ensureAudio === 'function' ? VF6.ensureAudio() : null;
      if (!ctx) {
        var Ctx = window.AudioContext || window.webkitAudioContext;
        ctx = new Ctx();
      }
      if (ctx.state === 'suspended') await ctx.resume();
      var stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
      });
      if (!ledMicPending) { stream.getTracks().forEach(function (t) { t.stop(); }); return; }
      ledStream = stream;
      ledSource = ctx.createMediaStreamSource(stream);
      ledAnalyser = ctx.createAnalyser();
      ledAnalyser.fftSize = 512;
      ledAnalyser.smoothingTimeConstant = 0.72;
      ledSource.connect(ledAnalyser); // chỉ phân tích, không phát lại ra loa
      ledMicPending = false;
      setLedStatus('Mic đang nghe loa xe — mở nhạc trên xe và xem LED nảy theo nhịp. Rời màn LED, mic sẽ tự tắt.');
      toast('Đã bật mic LED neon theo nhạc');
    } catch (err) {
      ledMicPending = false;
      var name = err && err.name ? err.name : '';
      if (name === 'NotAllowedError' || name === 'SecurityError') {
        setLedStatus('Bạn chưa cấp quyền micro. Vào Cài đặt iPhone → Safari → Microphone để cho phép, rồi bấm bật lại. Hiệu ứng vẫn chạy mô phỏng.');
      } else if (name === 'NotFoundError') {
        setLedStatus('Không tìm thấy micro trên thiết bị. Hiệu ứng vẫn chạy mô phỏng nhịp.');
      } else {
        setLedStatus('Không bật được micro (' + (err && err.message ? err.message : err) + '). Hiệu ứng vẫn chạy mô phỏng.');
      }
    }
    updateLedUI();
    startLedLoop();
  }

  function ledSpectrum(nowMs) {
    var bins = 64;
    var out = new Array(bins);
    var analyser = ledAnalyser ||
      (ledUsingChillMic && VF6.chill && VF6.chill.getMicAnalyser ? VF6.chill.getMicAnalyser() : null);
    if (analyser) {
      if (!ledFreq || ledFreq.length !== analyser.frequencyBinCount) ledFreq = new Uint8Array(analyser.frequencyBinCount);
      analyser.getByteFrequencyData(ledFreq);
      for (var i = 0; i < bins; i++) {
        var idx = Math.floor(Math.pow(i / bins, 1.55) * (ledFreq.length * 0.72)) + 1;
        out[i] = clamp((ledFreq[idx] / 255) * settings.ledSensitivity, 0, 1);
      }
    } else {
      // Mô phỏng nhịp nhạc khi chưa bật mic để màn hình vẫn sống động
      var t = nowMs / 1000;
      var beatPulse = Math.pow(Math.max(0, Math.sin(t * Math.PI * 2 * 1.9)), 6);
      for (var j = 0; j < bins; j++) {
        var base = 0.18 + 0.34 * Math.abs(Math.sin(t * 2.1 + j * 0.32)) + 0.22 * Math.abs(Math.sin(t * 5.3 + j * 0.11));
        out[j] = clamp(base * (0.55 + beatPulse * (j < 10 ? 1.15 : 0.45)), 0, 1);
      }
    }
    var bass = 0;
    for (var b = 0; b < 8; b++) bass += out[b];
    bass /= 8;
    ledBassAvg = ledBassAvg * 0.96 + bass * 0.04;
    if (bass > Math.max(0.34, ledBassAvg * 1.45) && nowMs - ledLastBeatAt > 240) {
      ledBeat = 1;
      ledLastBeatAt = nowMs;
      spawnLedBurst();
    }
    ledBeat *= 0.92;
    return { bins: out, bass: bass, level: out.reduce(function (a, x) { return a + x; }, 0) / bins };
  }

  function spawnLedBurst() {
    if (settings.ledEffect !== 'fireworks' && settings.ledEffect !== 'pulse') return;
    var canvas = $('v4-led-canvas');
    if (!canvas) return;
    var w = canvas.clientWidth || 320; var h = canvas.clientHeight || 240;
    var cx = w * (0.2 + Math.random() * 0.6); var cy = h * (0.22 + Math.random() * 0.4);
    var colors = ledPalette();
    for (var i = 0; i < 26; i++) {
      var ang = (i / 26) * Math.PI * 2 + Math.random() * 0.3;
      var sp = 1.2 + Math.random() * 3.2;
      ledParticles.push({
        x: cx, y: cy, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 0.6,
        life: 1, color: colors[i % colors.length]
      });
    }
    if (ledParticles.length > 260) ledParticles.splice(0, ledParticles.length - 260);
  }

  function drawLedFrame(nowMs) {
    ledRaf = 0;
    if (currentScreenId() !== 'led' || ledTab !== 'neon' || document.hidden) return;
    var canvas = $('v4-led-canvas');
    if (!canvas) return;
    var w = canvas.clientWidth; var h = canvas.clientHeight;
    if (w <= 0 || h <= 0) { ledRaf = window.requestAnimationFrame(drawLedFrame); return; }
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    }
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var spec = ledSpectrum(nowMs);
    var bins = spec.bins;
    var colors = ledPalette();
    var t = (nowMs - ledStartAt) / 1000;
    ctx.fillStyle = 'rgba(2,4,10,0.34)';
    ctx.fillRect(0, 0, w, h);
    ctx.lineCap = 'round';
    var effect = settings.ledEffect;
    var i, x, y, r;

    if (effect === 'eq') {
      var n = 28; var bw = w / n;
      for (i = 0; i < n; i++) {
        var v = bins[Math.floor(i / n * bins.length)];
        var bh = Math.max(4, v * (h * 0.86));
        ctx.fillStyle = colors[i % colors.length];
        ctx.shadowColor = colors[i % colors.length]; ctx.shadowBlur = 14 + ledBeat * 16;
        var segH = 9; var gap = 3;
        for (y = h - 8; y > h - 8 - bh; y -= (segH + gap)) {
          ctx.globalAlpha = 0.35 + 0.65 * ((h - y) / h);
          ctx.fillRect(i * bw + 2, y - segH, bw - 4, segH);
        }
      }
      ctx.globalAlpha = 1;
    } else if (effect === 'wave' || effect === 'mirror') {
      for (var layer = 0; layer < 3; layer++) {
        ctx.beginPath();
        ctx.strokeStyle = colors[layer % colors.length];
        ctx.lineWidth = 3 - layer * 0.6;
        ctx.shadowColor = colors[layer % colors.length]; ctx.shadowBlur = 16;
        for (x = 0; x <= w; x += 4) {
          var idx = Math.floor(x / w * (bins.length - 1));
          var amp = bins[idx] * h * (0.30 - layer * 0.06) * (1 + ledBeat * 0.35);
          y = h / 2 + Math.sin(x * 0.035 + t * (3 + layer) + layer * 1.7) * amp;
          if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
        if (effect === 'mirror') {
          ctx.save(); ctx.translate(0, h); ctx.scale(1, -1); ctx.globalAlpha = 0.45; ctx.stroke(); ctx.restore();
        }
      }
    } else if (effect === 'pulse' || effect === 'dotcircle') {
      var cx = w / 2; var cy = h / 2; var baseR = Math.min(w, h) * 0.30;
      for (var ring = 0; ring < 3; ring++) {
        r = baseR * (0.62 + ring * 0.30) * (1 + spec.bass * 0.22 + ledBeat * 0.10);
        if (effect === 'pulse') {
          ctx.beginPath();
          ctx.strokeStyle = colors[ring % colors.length];
          ctx.lineWidth = 3.5 - ring * 0.7;
          ctx.shadowColor = colors[ring % colors.length]; ctx.shadowBlur = 18 + ledBeat * 20;
          ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
        } else {
          var dots = 42 + ring * 14;
          for (i = 0; i < dots; i++) {
            var ang = (i / dots) * Math.PI * 2 + t * (ring % 2 ? -0.35 : 0.35);
            var v2 = bins[Math.floor(i / dots * bins.length)];
            var rr = r + v2 * 26;
            ctx.fillStyle = colors[(i + ring) % colors.length];
            ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 12;
            ctx.beginPath(); ctx.arc(cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr, 2 + v2 * 4.5, 0, Math.PI * 2); ctx.fill();
          }
        }
      }
      ctx.fillStyle = colors[0]; ctx.shadowColor = colors[0]; ctx.shadowBlur = 26;
      ctx.beginPath(); ctx.arc(cx, cy, 7 + spec.bass * 18 + ledBeat * 8, 0, Math.PI * 2); ctx.fill();
    } else if (effect === 'tunnel') {
      var tcx = w / 2; var tcy = h / 2;
      for (i = 14; i >= 1; i--) {
        var p = ((i / 14) + (t * 0.14) % (1 / 14)) ;
        var v3 = bins[Math.floor((1 - p) * (bins.length - 1))];
        r = p * Math.max(w, h) * 0.72 * (1 + v3 * 0.16);
        ctx.beginPath();
        ctx.strokeStyle = colors[i % colors.length];
        ctx.globalAlpha = 0.16 + p * 0.84;
        ctx.lineWidth = 2 + v3 * 4;
        ctx.shadowColor = colors[i % colors.length]; ctx.shadowBlur = 14;
        ctx.arc(tcx, tcy, r, t * 0.4 + i, t * 0.4 + i + Math.PI * (1.25 + v3));
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else if (effect === 'matrix') {
      var cols = Math.floor(w / 18);
      if (ledMatrixCols.length !== cols) {
        ledMatrixCols = [];
        for (i = 0; i < cols; i++) ledMatrixCols.push({ y: Math.random() * h, sp: 1 + Math.random() * 2.4 });
      }
      ctx.font = '700 15px ui-monospace, monospace';
      ctx.shadowBlur = 10;
      var chars = 'VF6MOCHI0123456789*+';
      for (i = 0; i < cols; i++) {
        var col = ledMatrixCols[i];
        var v4 = bins[Math.floor(i / cols * bins.length)];
        col.y += col.sp * (0.7 + v4 * 3.2 + ledBeat * 2);
        if (col.y > h + 30) { col.y = -20; col.sp = 1 + Math.random() * 2.4; }
        ctx.fillStyle = colors[i % colors.length];
        ctx.shadowColor = ctx.fillStyle;
        for (var k = 0; k < 6; k++) {
          ctx.globalAlpha = 1 - k * 0.16;
          ctx.fillText(chars[Math.floor(Math.random() * chars.length)], i * 18 + 2, col.y - k * 18);
        }
      }
      ctx.globalAlpha = 1;
    } else if (effect === 'heartbeat') {
      ctx.beginPath();
      ctx.strokeStyle = colors[4] || colors[0];
      ctx.lineWidth = 3.5; ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 18 + ledBeat * 18;
      for (x = 0; x <= w; x += 3) {
        var phase = ((x / w) * 2 + t * 0.9) % 1;
        var spike = 0;
        if (phase > 0.42 && phase < 0.47) spike = -(phase - 0.42) / 0.05;
        else if (phase >= 0.47 && phase < 0.52) spike = -1 + (phase - 0.47) / 0.05 * 1.7;
        else if (phase >= 0.52 && phase < 0.58) spike = 0.7 - (phase - 0.52) / 0.06 * 0.7;
        y = h / 2 + spike * h * (0.30 + spec.bass * 0.22);
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.fillStyle = colors[4] || colors[0];
      ctx.beginPath(); ctx.arc(w / 2, h * 0.24, 8 + ledBeat * 10 + spec.bass * 8, 0, Math.PI * 2); ctx.fill();
    } else if (effect === 'aurora-wave') {
      /* Sóng cực quang: dải lụa xanh-tím uốn theo bass */
      for (var layer2 = 0; layer2 < 4; layer2++) {
        ctx.beginPath();
        var grad = ctx.createLinearGradient(0, 0, w, 0);
        grad.addColorStop(0, '#34D399'); grad.addColorStop(0.5, '#38BDF8'); grad.addColorStop(1, '#A78BFA');
        ctx.strokeStyle = grad;
        ctx.globalAlpha = 0.85 - layer2 * 0.16;
        ctx.lineWidth = 16 - layer2 * 3;
        ctx.shadowColor = '#38BDF8'; ctx.shadowBlur = 22;
        for (x = 0; x <= w; x += 5) {
          var idx2 = Math.floor(x / w * (bins.length - 1));
          y = h * (0.30 + layer2 * 0.13)
            + Math.sin(x * 0.018 + t * (1.6 + layer2 * 0.4)) * (18 + bins[idx2] * 42)
            + Math.sin(x * 0.05 - t * 2.4) * 7 * (1 + ledBeat);
          if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else if (effect === 'galaxy-spiral') {
      var gcx = w / 2, gcy = h / 2;
      for (i = 0; i < 150; i++) {
        var arm = i % 3;
        var frac = i / 150;
        var ang2 = arm * (Math.PI * 2 / 3) + frac * 5.2 + t * (0.35 + spec.bass * 0.5);
        var rr2 = 8 + frac * Math.min(w, h) * 0.48 * (1 + bins[i % bins.length] * 0.18);
        x = gcx + Math.cos(ang2) * rr2;
        y = gcy + Math.sin(ang2) * rr2 * 0.82;
        ctx.fillStyle = colors[i % colors.length];
        ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 10;
        ctx.globalAlpha = 0.35 + frac * 0.65;
        ctx.beginPath(); ctx.arc(x, y, 1.4 + frac * 2.6 + ledBeat * 1.2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#FDE68A'; ctx.shadowColor = '#F59E0B'; ctx.shadowBlur = 30;
      ctx.beginPath(); ctx.arc(gcx, gcy, 7 + spec.bass * 12, 0, Math.PI * 2); ctx.fill();
    } else if (effect === 'crystal-prism') {
      var pcx = w / 2, pcy = h / 2;
      for (var ring2 = 0; ring2 < 3; ring2++) {
        var pr = Math.min(w, h) * (0.16 + ring2 * 0.13) * (1 + spec.bass * 0.14);
        ctx.beginPath();
        for (i = 0; i <= 6; i++) {
          var pa = (i / 6) * Math.PI * 2 + t * (ring2 % 2 ? -0.5 : 0.5) + ring2 * 0.4;
          x = pcx + Math.cos(pa) * pr; y = pcy + Math.sin(pa) * pr;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = colors[ring2 % colors.length];
        ctx.lineWidth = 3; ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 18 + ledBeat * 14;
        ctx.stroke();
        for (i = 0; i < 6; i++) {
          var pa2 = (i / 6) * Math.PI * 2 + t * (ring2 % 2 ? -0.5 : 0.5) + ring2 * 0.4;
          ctx.beginPath();
          ctx.moveTo(pcx, pcy);
          ctx.lineTo(pcx + Math.cos(pa2) * pr, pcy + Math.sin(pa2) * pr);
          ctx.globalAlpha = 0.35; ctx.stroke(); ctx.globalAlpha = 1;
        }
      }
    } else if (effect === 'neon-rain') {
      var cols2 = Math.floor(w / 16);
      ctx.lineCap = 'round';
      for (i = 0; i < cols2; i++) {
        var v5 = bins[Math.floor(i / cols2 * bins.length)];
        var speed2 = 90 + v5 * 260 + ledBeat * 90;
        var yy = ((t * speed2 + i * 67) % (h + 90)) - 45;
        var len = 26 + v5 * 58;
        ctx.strokeStyle = colors[i % colors.length];
        ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 14;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(i * 16 + 8, yy); ctx.lineTo(i * 16 + 4, yy + len); ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath(); ctx.arc(i * 16 + 4, yy + len, 2.2, 0, Math.PI * 2); ctx.fill();
      }
    } else if (effect === 'solar-flare') {
      var scx = w / 2, scy = h / 2;
      var sr = Math.min(w, h) * 0.20 * (1 + spec.bass * 0.22 + ledBeat * 0.10);
      var sgrad = ctx.createRadialGradient(scx, scy, 2, scx, scy, sr * 1.7);
      sgrad.addColorStop(0, '#FEF3C7'); sgrad.addColorStop(0.45, '#F59E0B');
      sgrad.addColorStop(0.8, 'rgba(220,38,38,0.55)'); sgrad.addColorStop(1, 'rgba(220,38,38,0)');
      ctx.fillStyle = sgrad; ctx.shadowColor = '#F59E0B'; ctx.shadowBlur = 34;
      ctx.beginPath(); ctx.arc(scx, scy, sr * 1.7, 0, Math.PI * 2); ctx.fill();
      for (i = 0; i < 36; i++) {
        var sa = (i / 36) * Math.PI * 2 + t * 0.25;
        var sv = bins[Math.floor(i / 36 * bins.length)];
        var r1 = sr * 1.05, r2 = sr * (1.35 + sv * 1.15 + ledBeat * 0.3);
        ctx.strokeStyle = i % 3 ? '#FBBF24' : '#F87171';
        ctx.lineWidth = 3.4; ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.moveTo(scx + Math.cos(sa) * r1, scy + Math.sin(sa) * r1);
        ctx.lineTo(scx + Math.cos(sa + 0.10) * r2, scy + Math.sin(sa + 0.10) * r2);
        ctx.stroke();
      }
    } else if (effect === 'bubble-pop') {
      for (i = 0; i < 34; i++) {
        var seed = i * 137.5;
        var bx = (Math.sin(seed) * 0.5 + 0.5) * w + Math.sin(t * 1.7 + i) * 9;
        var rise = ((t * (26 + (i % 5) * 9 + spec.bass * 46) + i * 53) % (h + 70));
        var by = h + 34 - rise;
        var br = 6 + (i % 6) * 3.4 + bins[i % bins.length] * 9 + ledBeat * 2;
        ctx.strokeStyle = colors[i % colors.length];
        ctx.fillStyle = 'rgba(255,255,255,0.07)';
        ctx.lineWidth = 2.4; ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 13;
        ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.shadowBlur = 0;
        ctx.beginPath(); ctx.arc(bx - br * 0.34, by - br * 0.34, Math.max(1.6, br * 0.17), 0, Math.PI * 2); ctx.fill();
      }
    } else if (effect === 'laser-grid') {
      var horizon = h * 0.42;
      ctx.strokeStyle = '#E879F9'; ctx.shadowColor = '#D946EF'; ctx.shadowBlur = 13;
      ctx.lineWidth = 2;
      for (i = 0; i <= 12; i++) {
        var lx = (i / 12) * w;
        ctx.beginPath();
        ctx.moveTo(w / 2 + (lx - w / 2) * 0.16, horizon);
        ctx.lineTo(lx + (lx - w / 2) * 0.55, h);
        ctx.stroke();
      }
      for (i = 0; i < 9; i++) {
        var p2 = ((i / 9) + (t * (0.24 + spec.bass * 0.3)) % (1 / 9));
        var ly = horizon + Math.pow(p2, 1.8) * (h - horizon);
        ctx.strokeStyle = i % 2 ? '#38BDF8' : '#E879F9';
        ctx.shadowColor = ctx.strokeStyle;
        ctx.globalAlpha = 0.25 + p2 * 0.75;
        ctx.beginPath(); ctx.moveTo(0, ly); ctx.lineTo(w, ly); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#FDE68A'; ctx.shadowColor = '#F59E0B'; ctx.shadowBlur = 26;
      ctx.beginPath(); ctx.arc(w / 2, horizon - 26 - ledBeat * 8, 24 + spec.bass * 10, Math.PI, 0); ctx.fill();
    } else if (effect === 'heart-wave') {
      for (var layer3 = 0; layer3 < 3; layer3++) {
        ctx.beginPath();
        ctx.strokeStyle = ['#F9A8D4', '#FB7185', '#F472B6'][layer3];
        ctx.lineWidth = 3.4 - layer3 * 0.6;
        ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 17;
        for (x = 0; x <= w; x += 4) {
          var idx3 = Math.floor(x / w * (bins.length - 1));
          var bump = Math.exp(-Math.pow((x / w - 0.5) * 4.4, 2));
          y = h * (0.54 + layer3 * 0.07)
            - bump * (26 + spec.bass * 54 + ledBeat * 20)
            + Math.sin(x * 0.045 + t * (3 + layer3)) * bins[idx3] * 15;
          if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      var hs = 15 + spec.bass * 13 + ledBeat * 7;
      ctx.fillStyle = '#FB7185'; ctx.shadowColor = '#F43F5E'; ctx.shadowBlur = 24;
      ctx.beginPath();
      ctx.moveTo(w / 2, h * 0.34 + hs * 0.9);
      ctx.bezierCurveTo(w / 2 - hs * 1.7, h * 0.34 - hs * 0.25, w / 2 - hs * 0.75, h * 0.34 - hs * 1.35, w / 2, h * 0.34 - hs * 0.45);
      ctx.bezierCurveTo(w / 2 + hs * 0.75, h * 0.34 - hs * 1.35, w / 2 + hs * 1.7, h * 0.34 - hs * 0.25, w / 2, h * 0.34 + hs * 0.9);
      ctx.fill();
    } else if (effect === 'starfall') {
      for (i = 0; i < 46; i++) {
        var sx0 = (Math.sin(i * 91.7) * 0.5 + 0.5) * (w + 120) - 60;
        var prog = ((t * (0.10 + (i % 5) * 0.028 + spec.bass * 0.10) + i * 0.173) % 1);
        x = sx0 - prog * 150;
        y = prog * (h + 60) - 30;
        var tail = 22 + bins[i % bins.length] * 46 + ledBeat * 16;
        ctx.strokeStyle = colors[i % colors.length];
        ctx.lineWidth = 2.6; ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 14;
        ctx.globalAlpha = 0.25 + prog * 0.75;
        ctx.beginPath(); ctx.moveTo(x + tail * 0.72, y - tail * 0.72); ctx.lineTo(x, y); ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath(); ctx.arc(x, y, 2.3, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (effect === 'vinyl-groove') {
      var vcx = w / 2, vcy = h / 2;
      var vmax = Math.min(w, h) * 0.46;
      for (var ring3 = 9; ring3 >= 1; ring3--) {
        var vr = vmax * (ring3 / 9) * (1 + bins[ring3 * 5 % bins.length] * 0.05);
        ctx.beginPath();
        ctx.strokeStyle = colors[ring3 % colors.length];
        ctx.globalAlpha = 0.30 + (ring3 / 9) * 0.62;
        ctx.lineWidth = ring3 % 3 === 0 ? 3.4 : 1.8;
        ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 11;
        ctx.arc(vcx, vcy, vr, t * (0.5 + ring3 * 0.05), t * (0.5 + ring3 * 0.05) + Math.PI * (1.25 + bins[ring3 * 7 % bins.length]));
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#111827'; ctx.shadowBlur = 0;
      ctx.beginPath(); ctx.arc(vcx, vcy, vmax * 0.30, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = colors[4] || colors[0]; ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 18;
      ctx.beginPath(); ctx.arc(vcx, vcy, 8 + spec.bass * 11 + ledBeat * 6, 0, Math.PI * 2); ctx.fill();
    } else if (effect === 'fireworks') {
      // Nền sao mờ + hạt pháo hoa nổ theo beat
      ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.shadowBlur = 0;
      for (i = 0; i < 36; i++) {
        x = (Math.sin(i * 127.1) * 0.5 + 0.5) * w;
        y = (Math.cos(i * 311.7) * 0.5 + 0.5) * h * 0.8;
        ctx.globalAlpha = 0.18 + 0.3 * Math.abs(Math.sin(t * 2 + i));
        ctx.fillRect(x, y, 2, 2);
      }
      ctx.globalAlpha = 1;
      if (ledParticles.length === 0 && Math.random() < 0.03) spawnLedBurst();
    }
    // Hạt pháo hoa dùng chung cho fireworks/pulse
    if (ledParticles.length) {
      ledParticles = ledParticles.filter(function (pt) { return pt.life > 0.03; });
      ledParticles.forEach(function (pt) {
        pt.x += pt.vx; pt.y += pt.vy; pt.vy += 0.045; pt.life *= 0.965;
        ctx.globalAlpha = pt.life;
        ctx.fillStyle = pt.color; ctx.shadowColor = pt.color; ctx.shadowBlur = 14;
        ctx.beginPath(); ctx.arc(pt.x, pt.y, 2.4, 0, Math.PI * 2); ctx.fill();
      });
      ctx.globalAlpha = 1;
    }
    ctx.shadowBlur = 0;
    ledRaf = window.requestAnimationFrame(drawLedFrame);
  }

  function startLedLoop() {
    if (ledRaf) return;
    if (currentScreenId() !== 'led' || ledTab !== 'neon') return;
    if (!ledStartAt) ledStartAt = performance.now();
    ledRaf = window.requestAnimationFrame(drawLedFrame);
    scheduleLedRandom();
  }
  function stopLedLoop() {
    if (ledRaf) { window.cancelAnimationFrame(ledRaf); ledRaf = 0; }
    if (ledRandomTimer) { window.clearTimeout(ledRandomTimer); ledRandomTimer = null; }
  }
  function scheduleLedRandom() {
    if (ledRandomTimer) window.clearTimeout(ledRandomTimer);
    if (!settings.ledRandom) return;
    ledRandomTimer = window.setTimeout(function () {
      ledRandomTimer = null;
      if (currentScreenId() !== 'led' || ledTab !== 'neon') return;
      var others = LED_EFFECTS.filter(function (e) { return e.id !== settings.ledEffect; });
      settings.ledEffect = others[Math.floor(Math.random() * others.length)].id;
      saveSettings();
      updateLedUI();
      setLedStatus('Ngẫu nhiên chuyển sang hiệu ứng: ' + ledEffectName(settings.ledEffect) + '.');
      scheduleLedRandom();
    }, 15000);
  }

  function setLedTab(tab) {
    ledTab = tab === 'text' ? 'text' : 'neon';
    document.querySelectorAll('.v4-led-tab').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-led-tab') === ledTab);
    });
    var neon = $('v4-led-neon-pane');
    var text = $('v4-led-text-pane');
    if (neon) neon.hidden = ledTab !== 'neon';
    if (text) text.hidden = ledTab !== 'text';
    if (ledTab === 'neon') startLedLoop();
    else {
      stopLedLoop();
      if (ledStream) { stopLedMicOwn(); updateLedUI(); setLedStatus('Đã tắt mic LED khi chuyển sang LED chữ. Quay lại tab Neon và bật mic nếu muốn theo nhạc.'); }
    }
  }

  function initLedUI() {
    var wrap = $('v4-led-effects');
    if (wrap) {
      wrap.innerHTML = '';
      LED_EFFECTS.forEach(function (effect) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'v4-led-effect';
        b.setAttribute('data-effect', effect.id);
        b.textContent = effect.name;
        b.addEventListener('click', function () {
          settings.ledEffect = effect.id;
          saveSettings(); updateLedUI(); scheduleLedRandom();
          setLedStatus('Hiệu ứng: ' + effect.name + (settings.ledRandom ? ' (sẽ tự đổi ngẫu nhiên sau khoảng 15 giây).' : '.'));
        });
        wrap.appendChild(b);
      });
    }
    document.querySelectorAll('.v4-led-tab').forEach(function (btn) {
      btn.addEventListener('click', function () { setLedTab(btn.getAttribute('data-led-tab')); });
    });
    var btnMic = $('v4-led-mic');
    if (btnMic) btnMic.addEventListener('click', toggleLedMic);
    var randomToggle = $('v4-led-random');
    if (randomToggle) randomToggle.addEventListener('change', function () {
      settings.ledRandom = !!randomToggle.checked;
      saveSettings(); updateLedUI(); scheduleLedRandom();
      toast(settings.ledRandom ? 'Đã bật LED ngẫu nhiên liên tục' : 'Đã tắt LED ngẫu nhiên');
    });
    var sens = $('v4-led-sensitivity');
    if (sens) sens.addEventListener('input', function () {
      settings.ledSensitivity = clamp(Number(sens.value) || 1, 0.4, 2.2);
      saveSettings();
    });
    var btnFull = $('v4-led-neon-full');
    if (btnFull) btnFull.addEventListener('click', function () {
      var stage = $('v4-led-stage');
      if (stage && stage.requestFullscreen) {
        stage.requestFullscreen().catch(function () { toast('Safari iPhone không cho toàn màn hình kiểu này; hãy xoay ngang máy để xem lớn hơn.'); });
      } else {
        toast('Xoay ngang iPhone để xem LED neon lớn hơn nhé.');
      }
    });
    updateLedUI();
    setLedTab('neon');
  }

  /* ---- Flip Clock ---- */
  var flipTimer = null;
  var flipLastDigits = '';
  function renderFlipClock() {
    var info = formatFlipDate(new Date());
    var digits = info.hh + info.mm + info.ss;
    var els = document.querySelectorAll('.v4-flip-digit');
    els.forEach(function (el, i) {
      var ch = digits[i] || '0';
      var val = el.querySelector('.v4-flip-val');
      if (val && val.textContent !== ch) {
        el.classList.remove('flipping');
        void el.offsetWidth; // restart animation
        el.classList.add('flipping');
        window.setTimeout(function () { if (val) val.textContent = ch; }, 160);
        window.setTimeout(function () { el.classList.remove('flipping'); }, 480);
      }
    });
    flipLastDigits = digits;
    var dateEl = $('v4-flip-date');
    if (dateEl) dateEl.textContent = info.fullText;
    var sub = $('v4-flip-sub');
    if (sub) {
      var hour = new Date().getHours();
      sub.textContent = hour < 5 ? 'Đêm khuya rồi, lái thật chậm và nghỉ khi mỏi nhé.'
        : hour < 11 ? 'Buổi sáng tỉnh táo, chúc bác tài ngày mới hanh thông.'
        : hour < 14 ? 'Giữa ngày nắng đẹp, nhớ uống nước đều nhé.'
        : hour < 18 ? 'Buổi chiều êm ả, lái thong thả về đích an toàn.'
        : hour < 22 ? 'Buổi tối thư giãn, bật LED neon theo nhạc cho vui nhé.'
        : 'Đêm xuống rồi, giữ mắt tỉnh táo và tốc độ vừa phải nhé.';
    }
  }
  function startFlipClock() {
    renderFlipClock();
    if (flipTimer) window.clearInterval(flipTimer);
    flipTimer = window.setInterval(function () {
      if (currentScreenId() === 'flip' && !document.hidden) renderFlipClock();
    }, 250);
  }
  function stopFlipClock() {
    if (flipTimer) { window.clearInterval(flipTimer); flipTimer = null; }
  }
  function initFlipUI() {
    var screen = screenEl('flip');
    if (screen) {
      screen.addEventListener('click', function (ev) {
        if (ev.target.closest('button, input, select, a, label')) return;
        document.body.classList.toggle('v4-nav-hidden');
        toast(document.body.classList.contains('v4-nav-hidden')
          ? 'Đã ẩn thanh điều hướng. Chạm màn hình để hiện lại, vuốt ngang vẫn chuyển màn.'
          : 'Đã hiện thanh điều hướng.');
        window.setTimeout(function () { goToScreenId('flip', true); }, 60);
      });
    }
    var btnDim = $('v4-flip-dim');
    if (btnDim) btnDim.addEventListener('click', function () {
      document.body.classList.toggle('v4-flip-dim');
      btnDim.classList.toggle('on', document.body.classList.contains('v4-flip-dim'));
      toast(document.body.classList.contains('v4-flip-dim') ? 'Đã giảm sáng OLED cho Flip Clock' : 'Đã sáng lại bình thường');
    });
    var btnBreath = $('v4-breath-btn');
    if (btnBreath) btnBreath.addEventListener('click', toggleBreathing);
  }

  /* ---- Sáng tạo thêm: hít thở tỉnh táo, nhắc nghỉ, preset tập trung, giảm sáng theo giờ ---- */
  var breathTimer = null;
  var breathUntil = 0;
  function toggleBreathing() {
    var btn = $('v4-breath-btn');
    var label = $('v4-breath-label');
    var circle = $('v4-breath-circle');
    if (breathTimer) {
      window.clearInterval(breathTimer); breathTimer = null;
      if (label) label.textContent = 'Hít thở tỉnh táo 1 phút';
      if (circle) circle.className = 'v4-breath-circle';
      if (btn) btn.classList.remove('on');
      return;
    }
    breathUntil = Date.now() + 60000;
    if (btn) btn.classList.add('on');
    var phases = [
      { text: 'Hít vào… 4 giây', cls: 'inhale', sec: 4 },
      { text: 'Giữ hơi… 4 giây', cls: 'hold', sec: 4 },
      { text: 'Thở ra chậm… 6 giây', cls: 'exhale', sec: 6 }
    ];
    var idx = 0; var remain = phases[0].sec;
    var apply = function () {
      if (label) label.textContent = phases[idx].text + ' · còn ' + Math.max(0, Math.ceil((breathUntil - Date.now()) / 1000)) + 's';
      if (circle) circle.className = 'v4-breath-circle ' + phases[idx].cls;
    };
    apply();
    if (typeof VF6.speak === 'function') VF6.speak('Mình hít thở cùng nhau một phút cho tỉnh táo nhé bác tài. Hít vào thật chậm.', { priority: 1, mood: 'chill' });
    breathTimer = window.setInterval(function () {
      if (Date.now() >= breathUntil) {
        toggleBreathing();
        toast('Hít thở xong rồi, tỉnh táo hẳn chưa bác tài?');
        if (typeof VF6.speak === 'function') VF6.speak('Tốt lắm, mình tỉnh táo lại rồi. Tiếp tục lái thật an toàn nhé.', { priority: 1, mood: 'happy' });
        if (typeof VF6.addXP === 'function') VF6.addXP(5);
        return;
      }
      remain -= 1;
      if (remain <= 0) { idx = (idx + 1) % phases.length; remain = phases[idx].sec; }
      apply();
    }, 1000);
  }

  var driveAccumSec = 0;
  var driveStoppedSec = 0;
  var breakRemindedAt = 0;
  function breakReminderTick() {
    var st = VF6.state || {};
    if (!settings.breakReminder || !st.started) return;
    var speed = Number(st.speedKmh) || 0;
    if (speed >= 5) {
      driveAccumSec += 30;
      driveStoppedSec = 0;
    } else {
      driveStoppedSec += 30;
      if (driveStoppedSec >= 600) { driveAccumSec = 0; breakRemindedAt = 0; }
    }
    var threshold = Math.max(15, Number(settings.breakAfterMin) || 60) * 60;
    if (driveAccumSec >= threshold && Date.now() - breakRemindedAt > 20 * 60 * 1000 && !alertActive() && !speechBusy()) {
      breakRemindedAt = Date.now();
      var mins = Math.round(driveAccumSec / 60);
      toast('Đã lái liên tục khoảng ' + mins + ' phút. Nghỉ ngắn, uống nước, duỗi chân nhé!');
      if (typeof VF6.speak === 'function' && talkMode() !== 'auto') {
        VF6.speak('Bác tài đã lái liên tục khoảng ' + mins + ' phút rồi. Mình tìm chỗ an toàn nghỉ ngắn, uống nước và duỗi chân một chút nhé.', { priority: 1, mood: 'chill' });
      }
    }
  }

  function applyAutoDim() {
    var hour = new Date().getHours();
    var night = hour >= 19 || hour < 6;
    document.body.classList.toggle('v4-auto-dim', !!settings.autoDim && night);
  }

  function syncUtilityUI() {
    var favToggle = $('v4-fav-only');
    if (favToggle) favToggle.checked = viewMode === 'fav';
    var focusBtn = $('v4-focus-preset');
    if (focusBtn) {
      focusBtn.classList.toggle('on', viewMode === 'focus');
      var lbl = focusBtn.querySelector('.lbl');
      if (lbl) lbl.textContent = viewMode === 'focus' ? 'Thoát preset Tập trung lái' : 'Preset Tập trung lái';
    }
    var horoToggle = $('v4-set-horo-voice');
    if (horoToggle) horoToggle.checked = !!settings.horoVoice;
    var horoFreq = $('v4-set-horo-freq');
    if (horoFreq) horoFreq.value = String(settings.horoFreqMin);
    var horoFreq2 = $('v4-horo-freq');
    if (horoFreq2) horoFreq2.value = String(settings.horoFreqMin);
    var horoToggle2 = $('v4-horo-voice-toggle');
    if (horoToggle2) horoToggle2.checked = !!settings.horoVoice;
    var breakToggle = $('v4-set-break');
    if (breakToggle) breakToggle.checked = !!settings.breakReminder;
    var breakAfter = $('v4-set-break-after');
    if (breakAfter) breakAfter.value = String(settings.breakAfterMin);
    var dimToggle = $('v4-set-auto-dim');
    if (dimToggle) dimToggle.checked = !!settings.autoDim;
  }

  function setViewMode(mode) {
    if (mode === 'fav' && uiConfig.favorites.length === 0) {
      toast('Chưa có màn yêu thích nào. Mở khóa Admin trong Cài đặt để đánh dấu sao trước nhé.');
      viewMode = 'all'; settings.favOnly = false; saveSettings(); syncUtilityUI();
      applyOrderAndVisibility(currentScreenId());
      return;
    }
    viewMode = mode;
    settings.favOnly = mode === 'fav';
    saveSettings();
    syncUtilityUI();
    applyOrderAndVisibility(currentScreenId());
    toast(mode === 'fav' ? 'Đang chỉ lướt qua các màn yêu thích ★'
      : mode === 'focus' ? 'Preset Tập trung lái: chỉ Mochi · Cockpit · LED'
      : 'Đang hiển thị tất cả màn hình');
  }

  function initUtilityUI() {
    var favToggle = $('v4-fav-only');
    if (favToggle) favToggle.addEventListener('change', function () {
      setViewMode(favToggle.checked ? 'fav' : 'all');
    });
    var focusBtn = $('v4-focus-preset');
    if (focusBtn) focusBtn.addEventListener('click', function () {
      setViewMode(viewMode === 'focus' ? 'all' : 'focus');
      if (viewMode === 'focus') goToScreenId('mochi');
    });
    function bindHoroControls(toggleId, freqId) {
      var toggle = $(toggleId); var freq = $(freqId);
      if (toggle) toggle.addEventListener('change', function () {
        settings.horoVoice = !!toggle.checked;
        if (settings.horoVoice && settings.horoFreqMin <= 0) settings.horoFreqMin = 15;
        saveSettings(); syncUtilityUI(); initHoroScheduler();
      });
      if (freq) freq.addEventListener('change', function () {
        settings.horoFreqMin = Number(freq.value) || 0;
        settings.horoVoice = settings.horoFreqMin > 0;
        saveSettings(); syncUtilityUI(); initHoroScheduler();
      });
    }
    bindHoroControls('v4-set-horo-voice', 'v4-set-horo-freq');
    bindHoroControls('v4-horo-voice-toggle', 'v4-horo-freq');
    var breakToggle = $('v4-set-break');
    if (breakToggle) breakToggle.addEventListener('change', function () {
      settings.breakReminder = !!breakToggle.checked; saveSettings();
    });
    var breakAfter = $('v4-set-break-after');
    if (breakAfter) breakAfter.addEventListener('change', function () {
      settings.breakAfterMin = Number(breakAfter.value) || 60; saveSettings();
    });
    var dimToggle = $('v4-set-auto-dim');
    if (dimToggle) dimToggle.addEventListener('change', function () {
      settings.autoDim = !!dimToggle.checked; saveSettings(); applyAutoDim();
      toast(settings.autoDim ? 'Đã bật tự giảm sáng buổi tối (19h–6h)' : 'Đã tắt tự giảm sáng theo giờ');
    });
    document.querySelectorAll('[data-go-screen]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-go-screen');
        if (visibleIds().indexOf(mapScreenId(id)) === -1) setViewMode('all');
        window.setTimeout(function () { goToScreenId(id); }, 30);
      });
    });
    syncUtilityUI();
  }

  /* ---- Điều hướng: phím mũi tên + phản ứng khi đổi màn ---- */
  function onScreenChanged(id) {
    updateNavUI();
    if (id === 'led' && ledTab === 'neon') startLedLoop();
    else {
      stopLedLoop();
      if (ledStream) { stopLedMicOwn(); updateLedUI(); }
    }
    if (id === 'flip') startFlipClock(); else stopFlipClock();
    if (id === 'today') renderHoroscope();
    if (id !== 'flip' && document.body.classList.contains('v4-nav-hidden')) {
      document.body.classList.remove('v4-nav-hidden');
    }
  }

  function initNavigationExtras() {
    document.addEventListener('keydown', function (ev) {
      var tag = ev.target && ev.target.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      var vis = visibleIds();
      var idx = vis.indexOf(currentScreenId());
      if (ev.key === 'ArrowRight' && idx < vis.length - 1) goToScreenId(vis[idx + 1]);
      if (ev.key === 'ArrowLeft' && idx > 0) goToScreenId(vis[idx - 1]);
    });
    if (VF6.bus && typeof VF6.bus.on === 'function') {
      VF6.bus.on('screen', function (data) {
        var id = data && data.id ? data.id : currentScreenId();
        // Tránh vòng lặp: chỉ cập nhật UI/animation, không gọi lại goToScreenId
        updateNavUI();
        if (id === 'led' && ledTab === 'neon') startLedLoop();
        else {
          stopLedLoop();
          if (ledStream && id !== 'led') { stopLedMicOwn(); updateLedUI(); }
        }
        if (id === 'flip') startFlipClock(); else stopFlipClock();
        if (id === 'today') renderHoroscope();
      });
    }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { stopLedLoop(); }
      else if (currentScreenId() === 'led' && ledTab === 'neon') startLedLoop();
    });
  }

  function init() {
    if (viewMode === 'fav' && uiConfig.favorites.length === 0) {
      viewMode = 'all'; settings.favOnly = false; saveSettings();
    }
    initHoroscopeUI();
    initLedUI();
    initFlipUI();
    initAdminUI();
    initUtilityUI();
    initNavigationExtras();
    applyOrderAndVisibility('mochi');
    initHoroScheduler();
    applyAutoDim();
    window.setInterval(function () { breakReminderTick(); applyAutoDim(); }, 30000);
    VF6.v4 = {
      version: '6.0.0',
      goToScreenId: goToScreenId,
      getUiConfig: function () { return JSON.parse(JSON.stringify(uiConfig)); },
      horoscope: function (period) { return seededHoroscope(readProfile(), period || horoPeriod, new Date()); },
      speakHoroscope: speakHoroscope,
      pure: PURE
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
