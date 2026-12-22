/* VF6 Copilot v6.4.0 — Màn hình Cài đặt riêng, Lịch âm & Lịch vạn niên
   chuẩn nguồn LunarV (phamhungtien.com/huong-dan/topic/lunarv/),
   nút Kết thúc Hành trình & Tiết kiệm pin trên hàng nút chính,
   và Auto Trip Today (km theo ngày + tốc độ TB, tự xóa qua ngày).
   Phần thuần ở đầu file test được độc lập (module.exports). */
(function () {
  'use strict';

  /* ================= Phần thuần (test được độc lập) ================= */
  var VERSION = '6.4.0';
  var DEG2RAD = Math.PI / 180;
  var DEFAULT_TZ = 7;

  var CAN = ['Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ', 'Canh', 'Tân', 'Nhâm', 'Quý'];
  var CHI = ['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi'];
  var NAP_AM = [
    'Hải Trung Kim', 'Lư Trung Hỏa', 'Đại Lâm Mộc', 'Lộ Bàng Thổ', 'Kiếm Phong Kim',
    'Sơn Đầu Hỏa', 'Giản Hạ Thủy', 'Thành Đầu Thổ', 'Bạch Lạp Kim', 'Dương Liễu Mộc',
    'Tuyền Trung Thủy', 'Ốc Thượng Thổ', 'Tích Lịch Hỏa', 'Tùng Bách Mộc', 'Trường Lưu Thủy',
    'Sa Trung Kim', 'Sơn Hạ Hỏa', 'Bình Địa Mộc', 'Bích Thượng Thổ', 'Kim Bạch Kim',
    'Phú Đăng Hỏa', 'Thiên Hà Thủy', 'Đại Trạch Thổ', 'Thoa Xuyến Kim', 'Tang Đố Mộc',
    'Đại Khê Thủy', 'Sa Trung Thổ', 'Thiên Thượng Hỏa', 'Thạch Lựu Mộc', 'Đại Hải Thủy'
  ];

  /* 24 Tiết khí theo đúng thứ tự trong năm dương lịch & bảng LunarV (phamhungtien.com). */
  var SOLAR_TERMS_24 = [
    { deg: 285, m: 1,  d: 6,  kind: 'tiet',  name: 'Tiểu hàn',    desc: 'Rét đậm bắt đầu' },
    { deg: 300, m: 1,  d: 20, kind: 'trung', name: 'Đại hàn',     desc: 'Rét nhất năm' },
    { deg: 315, m: 2,  d: 4,  kind: 'tiet',  name: 'Lập xuân',    desc: 'Bắt đầu mùa xuân, thường gần Tết' },
    { deg: 330, m: 2,  d: 19, kind: 'trung', name: 'Vũ thủy',     desc: 'Mưa ẩm, mưa phùn đầu xuân' },
    { deg: 345, m: 3,  d: 6,  kind: 'tiet',  name: 'Kinh trập',   desc: 'Sâu bọ thức giấc, sấm đầu mùa' },
    { deg: 0,   m: 3,  d: 21, kind: 'trung', name: 'Xuân phân',   desc: 'Ngày và đêm dài bằng nhau' },
    { deg: 15,  m: 4,  d: 5,  kind: 'tiet',  name: 'Thanh minh',  desc: 'Trời trong sáng; dịp tảo mộ' },
    { deg: 30,  m: 4,  d: 20, kind: 'trung', name: 'Cốc vũ',      desc: 'Mưa cho lúa và hoa màu' },
    { deg: 45,  m: 5,  d: 6,  kind: 'tiet',  name: 'Lập hạ',      desc: 'Bắt đầu mùa hè' },
    { deg: 60,  m: 5,  d: 21, kind: 'trung', name: 'Tiểu mãn',    desc: 'Lúa bắt đầu chắc hạt' },
    { deg: 75,  m: 6,  d: 6,  kind: 'tiet',  name: 'Mang chủng',  desc: 'Thời vụ gieo trồng lúa' },
    { deg: 90,  m: 6,  d: 21, kind: 'trung', name: 'Hạ chí',      desc: 'Ngày dài nhất năm ở Bắc bán cầu' },
    { deg: 105, m: 7,  d: 7,  kind: 'tiet',  name: 'Tiểu thử',    desc: 'Nắng nóng bắt đầu' },
    { deg: 120, m: 7,  d: 23, kind: 'trung', name: 'Đại thử',     desc: 'Nóng nhất năm' },
    { deg: 135, m: 8,  d: 8,  kind: 'tiet',  name: 'Lập thu',     desc: 'Bắt đầu mùa thu' },
    { deg: 150, m: 8,  d: 23, kind: 'trung', name: 'Xử thử',      desc: 'Hết nóng, trời dịu dần' },
    { deg: 165, m: 9,  d: 8,  kind: 'tiet',  name: 'Bạch lộ',     desc: 'Sương trắng buổi sáng' },
    { deg: 180, m: 9,  d: 23, kind: 'trung', name: 'Thu phân',    desc: 'Ngày và đêm dài bằng nhau' },
    { deg: 195, m: 10, d: 8,  kind: 'tiet',  name: 'Hàn lộ',      desc: 'Sương lạnh bắt đầu' },
    { deg: 210, m: 10, d: 23, kind: 'trung', name: 'Sương giáng', desc: 'Sương muối ở vùng cao' },
    { deg: 225, m: 11, d: 7,  kind: 'tiet',  name: 'Lập đông',    desc: 'Bắt đầu mùa đông' },
    { deg: 240, m: 11, d: 22, kind: 'trung', name: 'Tiểu tuyết',  desc: 'Trời lạnh dần' },
    { deg: 255, m: 12, d: 7,  kind: 'tiet',  name: 'Đại tuyết',   desc: 'Lạnh nhiều hơn' },
    { deg: 270, m: 12, d: 22, kind: 'trung', name: 'Đông chí',    desc: 'Đêm dài nhất năm ở Bắc bán cầu' }
  ];

  /* 12 Sao Hoàng Đạo / Hắc Đạo theo Ngọc Hạp Thông Thư (bảng LunarV). */
  var HOANG_DAO_12 = [
    { name: 'Thanh Long', good: true,  desc: 'Sao Hoàng đạo tốt hàng đầu, thuận khởi sự, xuất hành, khai trương.' },
    { name: 'Minh Đường', good: true,  desc: 'Sao Hoàng đạo sáng sủa, thuận giao dịch, ký kết, gặp gỡ.' },
    { name: 'Thiên Hình', good: false, desc: 'Sao Hắc đạo, nên thận trọng trong giấy tờ và tránh tranh chấp.' },
    { name: 'Chu Tước',   good: false, desc: 'Sao Hắc đạo, dễ phát sinh bất hòa khẩu thiệt, tránh việc trọng đại.' },
    { name: 'Kim Quỹ',    good: true,  desc: 'Sao Hoàng đạo, thuận cưới hỏi, tài chính, nhập trạch, cầu phúc.' },
    { name: 'Bảo Quang (Thiên Đức)', good: true, desc: 'Sao Hoàng đạo cát lành, hợp hỷ sự và công việc quan trọng.' },
    { name: 'Bạch Hổ',    good: false, desc: 'Sao Hắc đạo, nên tránh khởi công lớn và chú ý an toàn đi lại.' },
    { name: 'Ngọc Đường', good: true,  desc: 'Sao Hoàng đạo, thuận học hành, ký kết, khai trương, xuất hành.' },
    { name: 'Thiên Lao',  good: false, desc: 'Sao Hắc đạo, dễ gặp trở ngại, không thuận khởi sự việc lớn.' },
    { name: 'Huyền Vũ',   good: false, desc: 'Sao Hắc đạo, cần cẩn trọng tài sản, giấy tờ và đi xa.' },
    { name: 'Tư Mệnh',    good: true,  desc: 'Sao Hoàng đạo, thuận việc gia đạo, giao tế và ổn định công việc.' },
    { name: 'Câu Trận',   good: false, desc: 'Sao Hắc đạo, dễ trì trệ, không thuận động thổ hay ký kết lớn.' }
  ];

  /* 12 Trực bám sát bảng giải thích của LunarV (phamhungtien.com/huong-dan/ngay-hoang-dao-la-gi/). */
  var TRUC_12 = [
    { name: 'Kiến',  level: 'Tốt',        scoreDelta: 8,  meaning: 'Lập dựng, khởi đầu',
      good: ['Khai trương', 'Xuất hành', 'Khởi sự việc mới'],
      bad: ['Động thổ lớn', 'Tranh chấp'],
      note: 'Tốt cho khai trương, xuất hành, lập kế hoạch mới.' },
    { name: 'Trừ',   level: 'Trung bình', scoreDelta: 2,  meaning: 'Trừ bỏ, dọn dẹp',
      good: ['Dọn dẹp, thanh lọc', 'Chữa bệnh', 'Xử lý việc tồn đọng'],
      bad: ['Cưới hỏi', 'Khai trương lớn'],
      note: 'Trung bình; hợp dọn dẹp, chữa bệnh, loại bỏ điều cũ.' },
    { name: 'Mãn',   level: 'Tốt',        scoreDelta: 8,  meaning: 'Đầy đủ',
      good: ['Cầu tài', 'Hội họp', 'Khai trương, tổng kết'],
      bad: ['Khởi kiện', 'Vay nợ rủi ro'],
      note: 'Tốt cho cầu tài, hội họp và hoàn thiện công việc.' },
    { name: 'Bình',  level: 'Trung bình', scoreDelta: 1,  meaning: 'Bằng phẳng',
      good: ['Việc thường ngày', 'Hòa giải, sắp xếp', 'Sửa chữa nhỏ'],
      bad: ['Quyết định vội vàng', 'Kiện tụng'],
      note: 'Trung bình; ngày bình hòa, phù hợp công việc hằng ngày.' },
    { name: 'Định',  level: 'Tốt',        scoreDelta: 10, meaning: 'Ổn định',
      good: ['Cưới hỏi', 'Ký kết hợp đồng', 'Làm nhà, nhập trạch'],
      bad: ['Thay đổi đột ngột', 'Kiện tụng'],
      note: 'Tốt cho cưới hỏi, ký kết, làm nhà và chốt việc dài hạn.' },
    { name: 'Chấp',  level: 'Trung bình', scoreDelta: 2,  meaning: 'Giữ, nắm',
      good: ['Ký kết, giao dịch', 'Giữ gìn thành quả', 'Theo đuổi mục tiêu cũ'],
      bad: ['Xuất tiền lớn vội vàng', 'Di chuyển xa gấp'],
      note: 'Trung bình; hợp ký kết, giao dịch và giữ vững kế hoạch.' },
    { name: 'Phá',   level: 'Xấu',        scoreDelta: -14, meaning: 'Phá vỡ',
      good: ['Tháo dỡ, sửa sai quy trình', 'Dọn bỏ phần hư hỏng'],
      bad: ['Cưới hỏi', 'Khai trương', 'Ký kết việc lớn'],
      note: 'Xấu cho việc lớn; ngay cả khi gặp Hoàng đạo vẫn thường tránh.' },
    { name: 'Nguy',  level: 'Xấu',        scoreDelta: -12, meaning: 'Nguy hiểm',
      good: ['Việc nhẹ, quan sát', 'Kiểm tra an toàn, nghỉ ngơi'],
      bad: ['Mạo hiểm', 'Đi xa vội', 'Đầu tư rủi ro'],
      note: 'Xấu, nên tránh việc lớn và chú ý an toàn khi di chuyển.' },
    { name: 'Thành', level: 'Tốt',        scoreDelta: 12, meaning: 'Thành tựu',
      good: ['Hầu hết mọi việc', 'Cưới hỏi, khai trương', 'Ký kết, hoàn thành dự án'],
      bad: ['Kiện tụng', 'Tranh cãi'],
      note: 'Tốt cho hầu hết mọi việc, đặc biệt được ưa chuộng khi gặp Hoàng đạo.' },
    { name: 'Thu',   level: 'Tốt',        scoreDelta: 7,  meaning: 'Thu hoạch',
      good: ['Thu tiền, thu hồi công nợ', 'Nhập kho, tích lũy', 'Tổng kết'],
      bad: ['Xuất hành xa', 'Chi tiêu lớn thiếu kế hoạch'],
      note: 'Tốt cho thu tiền, nhập kho, gom góp thành quả.' },
    { name: 'Khai',  level: 'Tốt',        scoreDelta: 12, meaning: 'Mở ra',
      good: ['Khai trương', 'Nhập học', 'Xuất hành, ký kết'],
      bad: ['Động thổ đào huyệt', 'An táng'],
      note: 'Tốt cho khai trương, nhập học, xuất hành và mở đầu thuận lợi.' },
    { name: 'Bế',    level: 'Xấu',        scoreDelta: -12, meaning: 'Đóng lại',
      good: ['Tổng kết nội bộ', 'Lưu trữ, nghỉ ngơi tĩnh dưỡng'],
      bad: ['Khởi sự việc mới', 'Khai trương', 'Xuất hành quan trọng'],
      note: 'Xấu cho khởi sự; hợp khép lại và nghỉ ngơi.' }
  ];

  var HOANG_DAO_HOURS = {
    0: [0, 1, 3, 6, 8, 9],   6: [0, 1, 3, 6, 8, 9],
    1: [2, 3, 5, 8, 10, 11], 7: [2, 3, 5, 8, 10, 11],
    2: [0, 1, 4, 5, 7, 10],  8: [0, 1, 4, 5, 7, 10],
    3: [0, 2, 3, 6, 7, 9],   9: [0, 2, 3, 6, 7, 9],
    4: [2, 4, 5, 8, 9, 11],  10: [2, 4, 5, 8, 9, 11],
    5: [1, 4, 6, 7, 10, 11], 11: [1, 4, 6, 7, 10, 11]
  };
  var HY_THAN = ['Đông Bắc', 'Tây Bắc', 'Tây Nam', 'Chính Nam', 'Đông Nam',
    'Đông Bắc', 'Tây Bắc', 'Tây Nam', 'Chính Nam', 'Đông Nam'];
  var TAI_THAN = ['Đông Nam', 'Chính Đông', 'Chính Bắc', 'Chính Tây', 'Chính Bắc',
    'Đông Nam', 'Chính Đông', 'Chính Bắc', 'Chính Tây', 'Chính Bắc'];

  var TAM_NUONG_DAYS = [3, 7, 13, 18, 22, 27];
  var NGUYET_KY_DAYS = [5, 14, 23];

  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function clamp(v, lo, hi) {
    v = Number(v);
    if (!isFinite(v)) v = lo;
    return v < lo ? lo : (v > hi ? hi : v);
  }
  function normDeg(deg) {
    var r = deg % 360;
    return r < 0 ? r + 360 : r;
  }
  function formatDateYMD(d) {
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function toDateObj(input) {
    if (!input) return new Date();
    if (input instanceof Date) return new Date(input.getTime());
    if (typeof input === 'number') return new Date(input);
    if (typeof input === 'string') {
      var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.trim());
      if (m) return new Date(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10), 12, 0, 0, 0);
      var parsed = new Date(input);
      if (!isNaN(parsed.getTime())) return parsed;
    }
    return new Date();
  }

  /* ---- Âm lịch Việt Nam (Hồ Ngọc Đức, UTC+7) ---- */
  function jdFromDate(dd, mm, yy) {
    var a = Math.floor((14 - mm) / 12);
    var y = yy + 4800 - a;
    var m = mm + 12 * a - 3;
    var jd = dd + Math.floor((153 * m + 2) / 5) + 365 * y +
      Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) - 32045;
    if (jd < 2299161) {
      jd = dd + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - 32083;
    }
    return jd;
  }
  function jdToDate(jd) {
    var a, b, c, d, e, m, day, month, year;
    if (jd > 2299160) {
      a = jd + 32044;
      b = Math.floor((4 * a + 3) / 146097);
      c = a - Math.floor((b * 146097) / 4);
    } else {
      b = 0;
      c = jd + 32082;
    }
    d = Math.floor((4 * c + 3) / 1461);
    e = c - Math.floor((1461 * d) / 4);
    m = Math.floor((5 * e + 2) / 153);
    day = e - Math.floor((153 * m + 2) / 5) + 1;
    month = m + 3 - 12 * Math.floor(m / 10);
    year = b * 100 + d - 4800 + Math.floor(m / 10);
    return { d: day, m: month, y: year };
  }
  function getNewMoonDay(k, timeZone) {
    var T = k / 1236.85;
    var T2 = T * T;
    var T3 = T2 * T;
    var dr = Math.PI / 180;
    var Jd1 = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3;
    Jd1 += 0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * dr);
    var M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3;
    var Mpr = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3;
    var F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3;
    var C1 = (0.1734 - 0.000393 * T) * Math.sin(M * dr) + 0.0021 * Math.sin(2 * dr * M);
    C1 -= 0.4068 * Math.sin(Mpr * dr) + 0.0161 * Math.sin(dr * 2 * Mpr);
    C1 -= 0.0004 * Math.sin(dr * 3 * Mpr);
    C1 += 0.0104 * Math.sin(dr * 2 * F) - 0.0051 * Math.sin(dr * (M + Mpr));
    C1 -= 0.0074 * Math.sin(dr * (M - Mpr)) + 0.0004 * Math.sin(dr * (2 * F + M));
    C1 -= 0.0004 * Math.sin(dr * (2 * F - M)) - 0.0006 * Math.sin(dr * (2 * F + Mpr));
    C1 += 0.0010 * Math.sin(dr * (2 * F - Mpr)) + 0.0005 * Math.sin(dr * (2 * Mpr + M));
    var deltat = T < -11
      ? (0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T2 * T2)
      : (-0.000278 + 0.000265 * T + 0.000262 * T2);
    return Math.floor(Jd1 + C1 - deltat + 0.5 + timeZone / 24);
  }
  function getSunLongitudeSector(jdn, timeZone) {
    var T = (jdn - 2451545.5 - timeZone / 24) / 36525;
    var T2 = T * T;
    var dr = Math.PI / 180;
    var M = 357.52910 + 35999.05030 * T - 0.0001559 * T2 - 0.00000048 * T2 * T;
    var L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2;
    var DL = (1.914600 - 0.004817 * T - 0.000014 * T2) * Math.sin(dr * M);
    DL += (0.019993 - 0.000101 * T) * Math.sin(dr * 2 * M) + 0.000290 * Math.sin(dr * 3 * M);
    var L = (L0 + DL) * dr;
    L = L - Math.PI * 2 * Math.floor(L / (Math.PI * 2));
    return Math.floor(L / Math.PI * 6);
  }
  function getLunarMonth11(yy, timeZone) {
    var off = jdFromDate(31, 12, yy) - 2415021;
    var k = Math.floor(off / 29.530588853);
    var nm = getNewMoonDay(k, timeZone);
    if (getSunLongitudeSector(nm, timeZone) >= 9) nm = getNewMoonDay(k - 1, timeZone);
    return nm;
  }
  function getLeapMonthOffset(a11, timeZone) {
    var k = Math.floor((a11 - 2415021.076998695) / 29.530588853 + 0.5);
    var last = 0, i = 1;
    var arc = getSunLongitudeSector(getNewMoonDay(k + i, timeZone), timeZone);
    do {
      last = arc;
      i += 1;
      arc = getSunLongitudeSector(getNewMoonDay(k + i, timeZone), timeZone);
    } while (arc !== last && i < 14);
    return i - 1;
  }
  function canChiYear(lunarYear) {
    return CAN[((lunarYear + 6) % 10 + 10) % 10] + ' ' + CHI[((lunarYear + 8) % 12 + 12) % 12];
  }
  function solarToLunar(dd, mm, yy, timeZone) {
    var tz = typeof timeZone === 'number' ? timeZone : DEFAULT_TZ;
    var dayNumber = jdFromDate(dd, mm, yy);
    var k = Math.floor((dayNumber - 2415021.076998695) / 29.530588853);
    var monthStart = getNewMoonDay(k + 1, tz);
    if (monthStart > dayNumber) monthStart = getNewMoonDay(k, tz);
    var a11 = getLunarMonth11(yy, tz);
    var b11 = a11;
    var lunarYear;
    if (a11 >= monthStart) {
      lunarYear = yy;
      a11 = getLunarMonth11(yy - 1, tz);
    } else {
      lunarYear = yy + 1;
      b11 = getLunarMonth11(yy + 1, tz);
    }
    var lunarDay = dayNumber - monthStart + 1;
    var diff = Math.floor((monthStart - a11) / 29);
    var lunarLeap = 0;
    var lunarMonth = diff + 11;
    if (b11 - a11 > 365) {
      var leapMonthDiff = getLeapMonthOffset(a11, tz);
      if (diff >= leapMonthDiff) {
        lunarMonth = diff + 10;
        if (diff === leapMonthDiff) lunarLeap = 1;
      }
    }
    if (lunarMonth > 12) lunarMonth -= 12;
    if (lunarMonth >= 11 && diff < 4) lunarYear -= 1;
    return {
      day: lunarDay,
      month: lunarMonth,
      year: lunarYear,
      leap: lunarLeap,
      canChi: canChiYear(lunarYear),
      jd: dayNumber,
      monthStartJd: monthStart
    };
  }
  function lunarMonthLength(lunarMonth, lunarYear, lunarLeap, timeZone) {
    var tz = typeof timeZone === 'number' ? timeZone : DEFAULT_TZ;
    var first = lunarToSolar(1, lunarMonth, lunarYear, lunarLeap ? 1 : 0, tz);
    if (!first) return 30;
    var d30 = jdToDate(first.jd + 29);
    var chk = solarToLunar(d30.d, d30.m, d30.y, tz);
    return (chk.month === lunarMonth && chk.year === lunarYear && Boolean(chk.leap) === Boolean(lunarLeap)) ? 30 : 29;
  }
  function lunarToSolar(lunarDay, lunarMonth, lunarYear, lunarLeap, timeZone) {
    var tz = typeof timeZone === 'number' ? timeZone : DEFAULT_TZ;
    var isLeap = Boolean(lunarLeap);
    var approxJdn = jdFromDate(15, clamp(lunarMonth, 1, 12), lunarYear) + 28;
    var matchedStart = null;
    for (var offset = -90; offset <= 90; offset += 25) {
      var probe = jdToDate(approxJdn + offset);
      var lu = solarToLunar(probe.d, probe.m, probe.y, tz);
      if (lu.year === lunarYear && lu.month === lunarMonth && Boolean(lu.leap) === isLeap) {
        matchedStart = lu.monthStartJd;
        break;
      }
    }
    if (matchedStart === null) {
      /* Quét tinh quanh vùng mục tiêu (đặc biệt tháng 11, 12 hoặc tháng nhuận). */
      var startJdn = jdFromDate(1, 1, lunarYear);
      for (var step = 0; step < 430; step += 14) {
        var p2 = jdToDate(startJdn + step);
        var l2 = solarToLunar(p2.d, p2.m, p2.y, tz);
        if (l2.year === lunarYear && l2.month === lunarMonth && Boolean(l2.leap) === isLeap) {
          matchedStart = l2.monthStartJd;
          break;
        }
      }
    }
    if (matchedStart === null) return null;
    var nextCheckDate = jdToDate(matchedStart + 29);
    var nextCheck = solarToLunar(nextCheckDate.d, nextCheckDate.m, nextCheckDate.y, tz);
    var len = (nextCheck.year === lunarYear && nextCheck.month === lunarMonth && Boolean(nextCheck.leap) === isLeap) ? 30 : 29;
    var dayClamped = clamp(Math.round(Number(lunarDay) || 1), 1, len);
    var targetJd = matchedStart + dayClamped - 1;
    var sol = jdToDate(targetJd);
    return { d: sol.d, m: sol.m, y: sol.y, jd: targetJd, monthLength: len, clamped: dayClamped !== lunarDay };
  }
  function lunarMonthDisplayName(lunarMonth, lunarLeap) {
    var names = {
      1: 'Tháng Giêng', 2: 'Tháng Hai', 3: 'Tháng Ba', 4: 'Tháng Tư',
      5: 'Tháng Năm', 6: 'Tháng Sáu', 7: 'Tháng Bảy', 8: 'Tháng Tám',
      9: 'Tháng Chín', 10: 'Tháng Mười', 11: 'Tháng Một (11)', 12: 'Tháng Chạp'
    };
    var base = names[lunarMonth] || ('Tháng ' + lunarMonth);
    return lunarLeap ? base + ' nhuận' : base;
  }

  /* ---- 24 Tiết khí chính xác đến phút theo UTC+7 (VSOP87D + Nutation + Aberration) ---- */
  var VSOP_L0 = [
    [175347046, 0, 0], [3341656, 4.6692568, 6283.0758500], [34894, 4.62610, 12566.15170],
    [3497, 2.7441, 5753.3849], [3418, 2.8289, 3.5231], [3136, 3.6277, 77713.7715],
    [2676, 4.4181, 7860.4194], [2343, 6.1352, 3930.2097], [1324, 0.7425, 11506.7698],
    [1273, 2.0371, 529.6910], [1199, 1.1096, 1577.3435], [990, 5.233, 5884.927],
    [902, 2.045, 26.298], [857, 3.508, 398.149], [780, 1.179, 5223.694],
    [753, 2.533, 5507.553], [505, 4.583, 18849.228], [492, 4.205, 775.523],
    [357, 2.920, 0.067], [317, 5.849, 11790.629], [284, 1.899, 796.298],
    [271, 0.315, 10977.079], [243, 0.345, 5486.778], [206, 4.806, 2544.314]
  ];
  var VSOP_L1 = [
    [628331966747, 0, 0], [206059, 2.678235, 6283.075850], [4303, 2.6351, 12566.1517],
    [425, 1.590, 3.523], [119, 5.796, 26.298], [109, 2.966, 1577.344]
  ];
  var VSOP_L2 = [[52919, 0, 0], [8720, 1.0721, 6283.0758], [309, 0.867, 12566.152]];
  var VSOP_L3 = [[289, 5.844, 6283.076]];
  function sumVsop(arr, tau) {
    var s = 0;
    for (var i = 0; i < arr.length; i++) s += arr[i][0] * Math.cos(arr[i][1] + arr[i][2] * tau);
    return s;
  }
  function estimateDeltaTSec(year) {
    if (year >= 2005 && year <= 2050) {
      var t = year - 2000;
      return 62.92 + 0.32217 * t + 0.005589 * t * t;
    }
    return 69.2;
  }
  function sunLongitudeDeg(jdUT) {
    var approxYear = 2000 + (jdUT - 2451545.0) / 365.25;
    var jdTD = jdUT + estimateDeltaTSec(approxYear) / 86400.0;
    var tau = (jdTD - 2451545.0) / 365250.0;
    var T = tau * 10.0;
    var Lrad = (sumVsop(VSOP_L0, tau) + sumVsop(VSOP_L1, tau) * tau +
      sumVsop(VSOP_L2, tau) * tau * tau + sumVsop(VSOP_L3, tau) * tau * tau * tau) / 1e8;
    var sunDeg = normDeg((Lrad * 180 / Math.PI) + 180.0 - 0.09033 / 3600.0);
    var omega = (125.04452 - 1934.136261 * T) * DEG2RAD;
    var Lsun = (280.4665 + 36000.7698 * T) * DEG2RAD;
    var Lmoon = (218.3165 + 481267.8813 * T) * DEG2RAD;
    var dPsi = (-17.20 * Math.sin(omega) - 1.32 * Math.sin(2 * Lsun) -
      0.23 * Math.sin(2 * Lmoon) + 0.21 * Math.sin(2 * omega)) / 3600.0;
    var M = (357.52911 + 35999.05029 * T) * DEG2RAD;
    var R = 1.00014 - 0.01671 * Math.cos(M) - 0.00014 * Math.cos(2 * M);
    var ab = (-20.4898 / R) / 3600.0;
    return normDeg(sunDeg + dPsi + ab);
  }
  function angularDiffDeg(currentDeg, targetDeg) {
    var d = (currentDeg - targetDeg) % 360;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    return d;
  }
  function jdFromLocal(y, m, d, hour, minute, tz) {
    var timezone = typeof tz === 'number' ? tz : DEFAULT_TZ;
    var utcHour = (hour || 0) + (minute || 0) / 60 - timezone;
    return jdFromDate(d, m, y) + (utcHour - 12) / 24;
  }
  function localFromJdUT(jdUT, tz) {
    var timezone = typeof tz === 'number' ? tz : DEFAULT_TZ;
    var shifted = jdUT + timezone / 24 + 0.5;
    var jdn = Math.floor(shifted);
    var frac = shifted - jdn;
    var cal = jdToDate(jdn);
    var totalMin = Math.round(frac * 1440);
    if (totalMin >= 1440) {
      totalMin -= 1440;
      jdn += 1;
      cal = jdToDate(jdn);
    }
    var h = Math.floor(totalMin / 60);
    var min = totalMin % 60;
    return { y: cal.y, m: cal.m, d: cal.d, hour: h, minute: min, jdn: jdn,
      timeStr: pad2(h) + ':' + pad2(min) };
  }
  function findSolarTermJdUT(approxJdUT, targetDeg) {
    var lo = approxJdUT - 3.5;
    var hi = approxJdUT + 3.5;
    for (var i = 0; i < 48; i++) {
      var mid = 0.5 * (lo + hi);
      var fMid = angularDiffDeg(sunLongitudeDeg(mid), targetDeg);
      if (Math.abs(fMid) < 1e-7 || (hi - lo) < 1e-6) return mid;
      if (fMid <= 0) lo = mid; else hi = mid;
    }
    return 0.5 * (lo + hi);
  }
  var solarTermsCache = {};
  function solarTermsForYear(year, tz) {
    var timezone = typeof tz === 'number' ? tz : DEFAULT_TZ;
    var key = year + '@' + timezone;
    if (solarTermsCache[key]) return solarTermsCache[key];
    var out = SOLAR_TERMS_24.map(function (term, idx) {
      var approx = jdFromLocal(year, term.m, term.d, 12, 0, timezone);
      var exact = findSolarTermJdUT(approx, term.deg);
      var loc = localFromJdUT(exact, timezone);
      return {
        index: idx, name: term.name, deg: term.deg, kind: term.kind, desc: term.desc,
        jdUT: exact, jdn: loc.jdn, y: loc.y, m: loc.m, d: loc.d,
        hour: loc.hour, minute: loc.minute, timeStr: loc.timeStr,
        dateTimeStr: loc.d + '/' + loc.m + '/' + loc.y + ', ' + loc.timeStr
      };
    });
    out.sort(function (a, b) { return a.jdUT - b.jdUT; });
    solarTermsCache[key] = out;
    return out;
  }
  function solarTermForDate(d, m, y, tz) {
    var timezone = typeof tz === 'number' ? tz : DEFAULT_TZ;
    var targetJdn = jdFromDate(d, m, y);
    var all = solarTermsForYear(y - 1, timezone)
      .concat(solarTermsForYear(y, timezone))
      .concat(solarTermsForYear(y + 1, timezone));
    var current = null, exactToday = null, next = null;
    for (var i = 0; i < all.length; i++) {
      var t = all[i];
      if (t.jdn <= targetJdn) current = t;
      if (t.jdn === targetJdn && !exactToday) exactToday = t;
      if (!next && t.jdn > targetJdn) { next = t; break; }
    }
    return { current: current, exactToday: exactToday, next: next };
  }

  /* ---- Can Chi, Hoàng đạo/Hắc đạo, 12 Trực, Ngày kỵ, Tuổi xung, Lễ ---- */
  function hanhOfNapAm(nap) {
    if (/Kim$/.test(nap)) return 'Kim';
    if (/Mộc$/.test(nap)) return 'Mộc';
    if (/Thủy$/.test(nap)) return 'Thủy';
    if (/Hỏa$/.test(nap)) return 'Hỏa';
    return 'Thổ';
  }
  function canChiDay(jd) {
    var can = ((jd + 9) % 10 + 10) % 10;
    var chi = ((jd + 1) % 12 + 12) % 12;
    var cycle = ((jd + 49) % 60 + 60) % 60;
    if (cycle % 10 !== can || cycle % 12 !== chi) {
      for (var i = 0; i < 60; i++) if (i % 10 === can && i % 12 === chi) { cycle = i; break; }
    }
    var nap = NAP_AM[Math.floor(cycle / 2)];
    return { can: can, chi: chi, canName: CAN[can], chiName: CHI[chi],
      name: CAN[can] + ' ' + CHI[chi], cycle: cycle, napAm: nap, hanh: hanhOfNapAm(nap) };
  }
  function canChiMonth(lunarMonth, lunarYear) {
    var yearCan = ((lunarYear + 6) % 10 + 10) % 10;
    var can = ((yearCan * 2 + Number(lunarMonth) + 1) % 10 + 10) % 10;
    var chi = ((Number(lunarMonth) + 1) % 12 + 12) % 12;
    return { can: can, chi: chi, name: CAN[can] + ' ' + CHI[chi] };
  }
  function hoangDaoHours(dayChiIdx) {
    return (HOANG_DAO_HOURS[dayChiIdx] || []).map(function (c) {
      var start = (c * 2 + 23) % 24;
      var end = (start + 2) % 24;
      return { chi: CHI[c], range: pad2(start) + ':00–' + pad2(end) + ':00' };
    });
  }
  function hoangDaoDay(lunarMonth, dayChiIdx) {
    var mIdx = ((Number(lunarMonth) - 1) % 12 + 12) % 12;
    var chiIdx = ((Number(dayChiIdx) % 12) + 12) % 12;
    var startThanhLong = (mIdx % 6) * 2;
    var starIdx = ((chiIdx - startThanhLong) % 12 + 12) % 12;
    var star = HOANG_DAO_12[starIdx];
    return {
      starIndex: starIdx, starName: star.name, isHoangDao: star.good,
      typeLabel: star.good ? 'Hoàng đạo' : 'Hắc đạo', desc: star.desc
    };
  }
  function trucInfo(lunarMonth, dayChiIdx) {
    var monthChi = ((Number(lunarMonth) + 1) % 12 + 12) % 12;
    var idx = ((Number(dayChiIdx) - monthChi) % 12 + 12) % 12;
    return { index: idx, monthChi: monthChi, monthChiName: CHI[monthChi], truc: TRUC_12[idx] };
  }
  function tabooDays(lunarDay, lunarMonth, lunarLeap) {
    var d = Number(lunarDay), m = Number(lunarMonth);
    var list = [];
    if (TAM_NUONG_DAYS.indexOf(d) >= 0) {
      list.push({ id: 'tam-nuong', name: 'Ngày Tam nương', scoreDelta: -14,
        note: 'Mùng 3, 7, 13, 18, 22, 27 âm lịch — dân gian kiêng khởi sự, cưới hỏi, xuất hành.' });
    }
    if (NGUYET_KY_DAYS.indexOf(d) >= 0) {
      list.push({ id: 'nguyet-ky', name: 'Ngày Nguyệt kỵ', scoreDelta: -12,
        note: 'Mùng 5, 14, 23 âm lịch (“mùng năm, mười bốn, hai ba”) — tránh khai trương, việc lớn.' });
    }
    if (m === 7) {
      list.push({ id: 'thang-7', name: lunarLeap ? 'Tháng 7 nhuận âm' : 'Tháng 7 âm lịch', scoreDelta: -4,
        note: 'Nhiều gia đình tránh cưới hỏi, động thổ, về nhà mới trong tháng 7 âm.' });
    }
    return list;
  }
  function resolveBirthLunarChi(userDob) {
    var str = typeof userDob === 'string' ? userDob.trim() : (userDob && userDob.dob ? String(userDob.dob).trim() : '');
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
    if (!m) return null;
    var lu = solarToLunar(Number(m[3]), Number(m[2]), Number(m[1]), DEFAULT_TZ);
    var chiIdx = ((lu.year + 8) % 12 + 12) % 12;
    return { lunarYear: lu.year, chiIdx: chiIdx, chiName: CHI[chiIdx], canChi: lu.canChi };
  }
  function conflictInfo(dayChiIdx, userDob) {
    var dChi = ((Number(dayChiIdx) % 12) + 12) % 12;
    var xungIdx = (dChi + 6) % 12;
    var user = resolveBirthLunarChi(userDob);
    var matches = !!(user && user.chiIdx === xungIdx);
    return {
      dayChiName: CHI[dChi],
      conflictChiIdx: xungIdx,
      conflictChiName: CHI[xungIdx],
      pairLabel: CHI[dChi] + ' – ' + CHI[xungIdx],
      user: user,
      userMatchesConflict: matches,
      scoreDelta: matches ? -10 : 0
    };
  }
  function holidaysForDate(solar, lunar, monthLen) {
    var out = [];
    var sd = solar.d, sm = solar.m;
    var ld = lunar.day, lm = lunar.month, leap = Boolean(lunar.leap);
    var len = monthLen || 30;
    /* Ngày nghỉ lễ chính thức VN (theo bài Lịch âm 2027 trên LunarV) */
    if (sm === 1 && sd === 1) out.push({ name: 'Tết Dương lịch', kind: 'public' });
    if (sm === 4 && sd === 30) out.push({ name: 'Ngày Chiến thắng', kind: 'public' });
    if (sm === 5 && sd === 1) out.push({ name: 'Quốc tế Lao động', kind: 'public' });
    if (sm === 7 && sd === 27) out.push({ name: 'Ngày Thương binh, liệt sĩ', kind: 'public' });
    if (sm === 9 && sd === 2) out.push({ name: 'Quốc khánh', kind: 'public' });
    if (sm === 11 && sd === 24) out.push({ name: 'Ngày Văn hóa Việt Nam', kind: 'public' });
    /* Ngày lễ âm lịch truyền thống */
    if (!leap) {
      if (lm === 1 && ld === 1) out.push({ name: 'Tết Nguyên đán (Mùng 1)', kind: 'public' });
      else if (lm === 1 && ld === 2) out.push({ name: 'Tết Nguyên đán (Mùng 2)', kind: 'public' });
      else if (lm === 1 && ld === 3) out.push({ name: 'Tết Nguyên đán (Mùng 3)', kind: 'public' });
      else if (lm === 1 && ld === 10) out.push({ name: 'Vía Thần Tài', kind: 'lunar' });
      else if (lm === 1 && ld === 15) out.push({ name: 'Rằm tháng Giêng', kind: 'lunar' });
      else if (lm === 3 && ld === 3) out.push({ name: 'Tết Hàn thực', kind: 'lunar' });
      else if (lm === 3 && ld === 10) out.push({ name: 'Giỗ Tổ Hùng Vương', kind: 'public' });
      else if (lm === 4 && ld === 15) out.push({ name: 'Lễ Phật đản', kind: 'lunar' });
      else if (lm === 5 && ld === 5) out.push({ name: 'Tết Đoan ngọ', kind: 'lunar' });
      else if (lm === 7 && ld === 15) out.push({ name: 'Rằm tháng Bảy · Lễ Vu Lan', kind: 'lunar' });
      else if (lm === 8 && ld === 15) out.push({ name: 'Tết Trung thu', kind: 'lunar' });
      else if (lm === 9 && ld === 9) out.push({ name: 'Tết Trùng cửu', kind: 'lunar' });
      else if (lm === 12 && ld === 23) out.push({ name: 'Ông Công ông Táo', kind: 'lunar' });
      else if (lm === 12 && ld === len) out.push({ name: 'Tất niên · Đêm giao thừa', kind: 'public' });
    }
    return out;
  }

  function vanNienV64(solar, lunarOpt, jdOpt, userProfile) {
    var s = { d: Number(solar.d), m: Number(solar.m), y: Number(solar.y) };
    var lu = lunarOpt && lunarOpt.day ? lunarOpt : solarToLunar(s.d, s.m, s.y, DEFAULT_TZ);
    var jd = typeof jdOpt === 'number' ? jdOpt : (lu.jd || jdFromDate(s.d, s.m, s.y));
    var monthLen = lunarMonthLength(lu.month, lu.year, lu.leap, DEFAULT_TZ);
    var dayCC = canChiDay(jd);
    var monthCC = canChiMonth(lu.month, lu.year);
    var hd = hoangDaoDay(lu.month, dayCC.chi);
    var tr = trucInfo(lu.month, dayCC.chi);
    var taboos = tabooDays(lu.day, lu.month, lu.leap);
    var conflict = conflictInfo(dayCC.chi, userProfile);
    var term = solarTermForDate(s.d, s.m, s.y, DEFAULT_TZ);
    var holidays = holidaysForDate(s, lu, monthLen);

    var rawScore = 66 + (hd.isHoangDao ? 14 : -10) + tr.truc.scoreDelta + conflict.scoreDelta;
    taboos.forEach(function (tb) { rawScore += tb.scoreDelta; });
    var score = Math.round(clamp(rawScore, 25, 98));
    var summaryLevel = score >= 80 ? 'Rất tốt' : (score >= 66 ? 'Tốt' : (score >= 52 ? 'Trung bình' : 'Thận trọng'));

    return {
      solar: s,
      lunar: {
        day: lu.day, month: lu.month, year: lu.year, leap: Boolean(lu.leap),
        canChi: lu.canChi || canChiYear(lu.year),
        monthName: lunarMonthDisplayName(lu.month, Boolean(lu.leap)),
        monthLength: monthLen
      },
      jd: jd,
      dayCanChi: dayCC,
      monthCanChi: monthCC,
      yearCanChi: lu.canChi || canChiYear(lu.year),
      hoangDaoDay: hd,
      truc: tr.truc,
      trucIndex: tr.index,
      monthChiName: tr.monthChiName,
      taboos: taboos,
      conflict: conflict,
      solarTerm: term,
      holidays: holidays,
      hoangDaoHours: hoangDaoHours(dayCC.chi),
      hyThan: HY_THAN[dayCC.can],
      taiThan: TAI_THAN[dayCC.can],
      hanh: dayCC.hanh,
      napAm: dayCC.napAm,
      score: score,
      level: summaryLevel
    };
  }

  /* ---- Auto Trip Today: ghi km + tốc độ TB theo ngày, tự xóa qua ngày ---- */
  function haversineMeters(lat1, lng1, lat2, lng2) {
    var R = 6371000;
    var dLat = (lat2 - lat1) * DEG2RAD;
    var dLng = (lng2 - lng1) * DEG2RAD;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * DEG2RAD) * Math.cos(lat2 * DEG2RAD) *
      Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }
  function createAutoTripToday(initialState, opts) {
    var init = initialState && typeof initialState === 'object' ? initialState : {};
    var now0 = toDateObj((opts && opts.now) || new Date());
    var today0 = formatDateYMD(now0);
    var sameInit = init.date === today0;
    var st = {
      date: today0,
      distanceMeters: sameInit && isFinite(Number(init.distanceMeters)) ? Math.max(0, Number(init.distanceMeters)) : 0,
      movingSec: sameInit && isFinite(Number(init.movingSec)) ? Math.max(0, Number(init.movingSec)) : 0,
      maxSpeedKmh: sameInit && isFinite(Number(init.maxSpeedKmh)) ? Math.max(0, Number(init.maxSpeedKmh)) : 0,
      speedSumKmh: sameInit && isFinite(Number(init.speedSumKmh)) ? Math.max(0, Number(init.speedSumKmh)) : 0,
      speedSamples: sameInit && isFinite(Number(init.speedSamples)) ? Math.max(0, Math.round(Number(init.speedSamples))) : 0,
      updatedAt: sameInit && init.updatedAt ? Number(init.updatedAt) : 0
    };
    var lastFix = null;

    function reset(nowDate) {
      var target = formatDateYMD(toDateObj(nowDate || new Date()));
      st.date = target;
      st.distanceMeters = 0;
      st.movingSec = 0;
      st.maxSpeedKmh = 0;
      st.speedSumKmh = 0;
      st.speedSamples = 0;
      st.updatedAt = 0;
      lastFix = null;
      return true;
    }
    function ensureDate(nowDate) {
      var target = formatDateYMD(toDateObj(nowDate || new Date()));
      if (st.date !== target) {
        reset(nowDate || new Date());
        return true;
      }
      return false;
    }
    function ingestGps(sample, nowDate) {
      var ts = (sample && typeof sample.timestamp === 'number' && isFinite(sample.timestamp))
        ? sample.timestamp
        : toDateObj(nowDate || new Date()).getTime();
      var resetHappened = ensureDate(nowDate || new Date(ts));
      if (!sample || typeof sample.lat !== 'number' || typeof sample.lng !== 'number' ||
          !isFinite(sample.lat) || !isFinite(sample.lng)) {
        return { accepted: false, reset: resetHappened, reason: 'invalid' };
      }
      if (typeof sample.accuracy === 'number' && isFinite(sample.accuracy) && sample.accuracy > 50) {
        return { accepted: false, reset: resetHappened, reason: 'low-accuracy' };
      }
      var spd = typeof sample.speedKmh === 'number' && isFinite(sample.speedKmh) ? Math.max(0, sample.speedKmh) : 0;
      if (spd > 234) spd = 0;
      var prev = lastFix;
      lastFix = { lat: sample.lat, lng: sample.lng, ts: ts };
      if (!prev) {
        if (spd >= 3 && spd > st.maxSpeedKmh) st.maxSpeedKmh = spd;
        st.updatedAt = ts;
        return { accepted: true, reset: resetHappened, reason: 'anchor' };
      }
      var dtSec = (ts - prev.ts) / 1000;
      if (!isFinite(dtSec) || dtSec < 0.3 || dtSec > 30) {
        return { accepted: false, reset: resetHappened, reason: 'dt-gap' };
      }
      var distM = haversineMeters(prev.lat, prev.lng, sample.lat, sample.lng);
      var impliedMps = distM / dtSec;
      if (impliedMps > 65) {
        return { accepted: false, reset: resetHappened, reason: 'teleport' };
      }
      var moved = distM >= 4 && (spd >= 2.5 || distM >= 12);
      if (moved) {
        st.distanceMeters += distM;
        st.movingSec += dtSec;
        var effSpd = spd >= 2.5 ? spd : impliedMps * 3.6;
        if (effSpd > st.maxSpeedKmh && effSpd <= 234) st.maxSpeedKmh = effSpd;
        st.speedSumKmh += effSpd;
        st.speedSamples += 1;
        st.updatedAt = ts;
        return { accepted: true, reset: resetHappened, reason: 'moving', distM: distM, dtSec: dtSec };
      }
      if (spd >= 3) {
        st.movingSec += dtSec;
        st.speedSumKmh += spd;
        st.speedSamples += 1;
        if (spd > st.maxSpeedKmh) st.maxSpeedKmh = spd;
        st.updatedAt = ts;
        return { accepted: true, reset: resetHappened, reason: 'speed-only', distM: 0, dtSec: dtSec };
      }
      return { accepted: false, reset: resetHappened, reason: 'stationary' };
    }
    function summary(nowDate) {
      ensureDate(nowDate || new Date());
      var km = st.distanceMeters / 1000;
      var avg = 0;
      if (st.movingSec >= 5 && st.distanceMeters >= 20) {
        avg = km / (st.movingSec / 3600);
      } else if (st.speedSamples > 0) {
        avg = st.speedSumKmh / st.speedSamples;
      }
      return {
        date: st.date,
        distanceKm: Math.round(km * 100) / 100,
        avgSpeedKmh: Math.round(avg * 10) / 10,
        movingSec: Math.round(st.movingSec),
        maxSpeedKmh: Math.round(st.maxSpeedKmh)
      };
    }
    function serialize() {
      return {
        date: st.date,
        distanceMeters: Math.round(st.distanceMeters * 10) / 10,
        movingSec: Math.round(st.movingSec * 10) / 10,
        maxSpeedKmh: Math.round(st.maxSpeedKmh * 10) / 10,
        speedSumKmh: Math.round(st.speedSumKmh * 10) / 10,
        speedSamples: st.speedSamples,
        updatedAt: st.updatedAt
      };
    }
    return { ensureDate: ensureDate, ingestGps: ingestGps, summary: summary, serialize: serialize, reset: reset };
  }

  var PURE = {
    VERSION: VERSION, CAN: CAN, CHI: CHI,
    SOLAR_TERMS_24: SOLAR_TERMS_24, HOANG_DAO_12: HOANG_DAO_12, TRUC_12: TRUC_12,
    jdFromDate: jdFromDate, jdToDate: jdToDate,
    solarToLunar: solarToLunar, lunarToSolar: lunarToSolar,
    lunarMonthLength: lunarMonthLength, lunarMonthDisplayName: lunarMonthDisplayName,
    sunLongitudeDeg: sunLongitudeDeg, solarTermsForYear: solarTermsForYear, solarTermForDate: solarTermForDate,
    canChiDay: canChiDay, canChiMonth: canChiMonth, canChiYear: canChiYear,
    hoangDaoDay: hoangDaoDay, hoangDaoHours: hoangDaoHours,
    trucInfo: trucInfo, tabooDays: tabooDays, conflictInfo: conflictInfo,
    holidaysForDate: holidaysForDate, vanNienV64: vanNienV64,
    haversineMeters: haversineMeters, createAutoTripToday: createAutoTripToday
  };
  if (typeof module !== 'undefined' && module.exports) { module.exports = PURE; return; }

  /* ================= DOM / Ứng dụng ================= */
  var VF6 = window.VF6 = window.VF6 || {};
  var LS_AUTO_TRIP = 'vf6_v64_auto_trip_today';
  function $(id) { return document.getElementById(id); }
  function readJSON(key, fb) {
    try { var r = localStorage.getItem(key); return r ? JSON.parse(r) : fb; } catch (_) { return fb; }
  }
  function writeJSON(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (_) {} }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function activeProfile() {
    var profiles = readJSON('vf6_profiles', null);
    var p = null;
    if (profiles && Array.isArray(profiles.list) && profiles.list.length) {
      p = profiles.list.filter(function (x) { return x.id === profiles.active; })[0] || profiles.list[0];
    }
    if (!p) p = readJSON('vf6_profile', null) || {};
    return { name: p.name || '', dob: p.dob || '', gender: p.gender || '' };
  }

  /* ---------- (a) Thanh quick-jump cho Màn hình Cài đặt riêng ---------- */
  function buildSettingsQuickTabs() {
    var tabs = $('v64-settings-tabs');
    var body = document.querySelector('#settings-sheet .sheet-body');
    if (!tabs || !body) return;
    var specs = [
      { id: 'auth',  label: 'Tài khoản',  find: function () { return $('v6-auth-group'); } },
      { id: 'ui',    label: 'Cỡ chữ & Nói', find: function () { return $('v5-settings-group'); } },
      { id: 'theme', label: 'Giao diện',  find: function () { var el = $('set-theme'); return el && el.closest('.setting-group'); } },
      { id: 'voice', label: 'Giọng Mochi', find: function () { var el = $('set-voice-style'); return el && el.closest('.setting-group'); } },
      { id: 'attn',  label: 'Mắt thần',   find: function () { return $('v6-attn-group'); } },
      { id: 'news',  label: 'Đọc Báo',    find: function () { return $('v63-settings'); } },
      { id: 'menu',  label: 'Menu',       find: function () { return body.querySelector('.v4-admin-group'); } },
      { id: 'sim',   label: 'Giả lập',    find: function () { return body.querySelector('.sim-section'); } }
    ];
    tabs.innerHTML = '';
    specs.forEach(function (sp, idx) {
      var target = sp.find();
      if (!target) return;
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'v64-quick-tab' + (idx === 0 ? ' active' : '');
      b.textContent = sp.label;
      b.addEventListener('click', function () {
        tabs.querySelectorAll('.v64-quick-tab').forEach(function (x) { x.classList.remove('active'); });
        b.classList.add('active');
        var t = sp.find();
        if (t && typeof t.scrollIntoView === 'function') {
          t.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
      tabs.appendChild(b);
    });
  }

  /* ---------- (c + d) Nút Kết thúc Hành trình & giữ Tiết kiệm pin ở hàng nút chính ---------- */
  function bindJourneyControls() {
    var endBtn = $('btn-end-journey');
    if (endBtn && !endBtn.dataset.v64) {
      endBtn.dataset.v64 = '1';
      endBtn.addEventListener('click', function () {
        if (typeof VF6.endJourney === 'function') VF6.endJourney();
      });
    }
    var grid = document.querySelector('#scr-0 .action-grid');
    var horo = $('btn-horo-read');
    var eco = $('v62-eco-toggle');
    if (grid && horo && endBtn && eco) {
      if (horo.nextElementSibling !== endBtn) horo.insertAdjacentElement('afterend', endBtn);
      if (endBtn.nextElementSibling !== eco) endBtn.insertAdjacentElement('afterend', eco);
    }
  }

  /* ---------- (e) Auto Trip Today ---------- */
  var autoTrip = createAutoTripToday(readJSON(LS_AUTO_TRIP, null));
  var lastTripSaveAt = 0;

  function renderAutoTripTodayUI() {
    var s = autoTrip.summary(new Date());
    var kmEl = $('v64-trip-km');
    var avgEl = $('v64-trip-avg');
    var dateEl = $('v64-trip-date');
    if (kmEl) kmEl.textContent = s.distanceKm.toFixed(s.distanceKm >= 100 ? 0 : 1) + ' km';
    if (avgEl) avgEl.textContent = Math.round(s.avgSpeedKmh) + ' km/h';
    if (dateEl) {
      var parts = s.date.split('-');
      dateEl.textContent = parts[2] + '/' + parts[1] + ' · tự xóa qua ngày';
    }
  }
  function persistAutoTrip(force) {
    var now = Date.now();
    if (!force && now - lastTripSaveAt < 3000) return;
    lastTripSaveAt = now;
    writeJSON(LS_AUTO_TRIP, autoTrip.serialize());
  }
  function initAutoTripToday() {
    if (autoTrip.ensureDate(new Date())) persistAutoTrip(true);
    renderAutoTripTodayUI();
    if (VF6.bus && typeof VF6.bus.on === 'function') {
      VF6.bus.on('gps', function (payload) {
        if (!payload) return;
        var res = autoTrip.ingestGps(payload, new Date());
        if (res.reset || res.accepted) {
          persistAutoTrip(res.reset);
          renderAutoTripTodayUI();
        }
      });
    }
    window.setInterval(function () {
      if (autoTrip.ensureDate(new Date())) {
        persistAutoTrip(true);
        renderAutoTripTodayUI();
      }
    }, 30000);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') {
        if (autoTrip.ensureDate(new Date())) persistAutoTrip(true);
        renderAutoTripTodayUI();
      }
    });
  }

  /* ---------- (b) Lịch âm tháng & Lịch vạn niên chuẩn LunarV ---------- */
  var lunarCursor = null;

  function renderLunarMonthV64() {
    var grid = $('v62-lunar-grid');
    var title = $('v62-lunar-title');
    var sub = $('v62-lunar-sub');
    if (!grid || !lunarCursor) return;
    var y = lunarCursor.y, m = lunarCursor.m;
    var first = new Date(y, m - 1, 1);
    var daysInMonth = new Date(y, m, 0).getDate();
    var lead = (first.getDay() + 6) % 7;
    var today = new Date();
    var midLunar = solarToLunar(15, m, y, DEFAULT_TZ);
    var todayLunar = solarToLunar(today.getDate(), today.getMonth() + 1, today.getFullYear(), DEFAULT_TZ);
    var todayVn = vanNienV64(
      { d: today.getDate(), m: today.getMonth() + 1, y: today.getFullYear() },
      todayLunar, todayLunar.jd, activeProfile()
    );

    if (title) title.textContent = 'Lịch âm tháng ' + m + '/' + y;
    if (sub) {
      var termTxt = todayVn.solarTerm && todayVn.solarTerm.current
        ? (' · Tiết ' + todayVn.solarTerm.current.name) : '';
      sub.textContent = 'Tháng ' + m + '/' + y + ' chủ yếu là ' +
        lunarMonthDisplayName(midLunar.month, Boolean(midLunar.leap)) + ', năm ' + midLunar.canChi +
        '. Hôm nay ' + today.getDate() + '/' + (today.getMonth() + 1) + ' = ' +
        todayLunar.day + '/' + todayLunar.month + (todayLunar.leap ? ' nhuận' : '') +
        ' âm (' + todayVn.hoangDaoDay.typeLabel + termTxt + ').';
    }

    var termsYear = solarTermsForYear(y, DEFAULT_TZ);
    var termByJdn = {};
    termsYear.forEach(function (t) { termByJdn[t.jdn] = t; });

    var html = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map(function (d) {
      return '<span class="v62-lunar-dow">' + d + '</span>';
    }).join('');
    for (var i = 0; i < lead; i++) html += '<span class="v62-lunar-cell empty"></span>';

    for (var d = 1; d <= daysInMonth; d++) {
      var lu = solarToLunar(d, m, y, DEFAULT_TZ);
      var dayCC = canChiDay(lu.jd);
      var hd = hoangDaoDay(lu.month, dayCC.chi);
      var monthLen = lunarMonthLength(lu.month, lu.year, lu.leap, DEFAULT_TZ);
      var hols = holidaysForDate({ d: d, m: m, y: y }, lu, monthLen);
      var exactTerm = termByJdn[lu.jd] || null;
      var isToday = d === today.getDate() && m === today.getMonth() + 1 && y === today.getFullYear();
      var dow = new Date(y, m - 1, d).getDay();
      var hasPublic = hols.some(function (h) { return h.kind === 'public'; });
      var hasLunarHol = hols.some(function (h) { return h.kind === 'lunar'; });
      var lunarText = lu.day === 1 ? ('1/' + lu.month + (lu.leap ? 'N' : '')) : String(lu.day);
      var tag = '';
      if (hols.length) tag = hols[0].name;
      else if (exactTerm) tag = exactTerm.name;

      var dots = '<span class="v64-cell-dots">' +
        (hd.isHoangDao ? '<i class="dot-hd" title="Ngày Hoàng đạo"></i>' : '') +
        (exactTerm ? '<i class="dot-tk" title="Tiết ' + esc(exactTerm.name) + '"></i>' : '') +
        (hasPublic ? '<i class="dot-pub" title="Nghỉ lễ / Tết"></i>' : (hasLunarHol ? '<i class="dot-lun" title="Lễ âm lịch"></i>' : '')) +
        '</span>';

      html += '<span class="v62-lunar-cell' +
        (isToday ? ' today' : '') +
        (dow === 0 ? ' sunday' : '') +
        (lu.day === 1 || lu.day === 15 ? ' special' : '') +
        (hasPublic ? ' v64-pub-hol' : (hasLunarHol ? ' v64-lun-hol' : '')) +
        (exactTerm ? ' v64-has-term' : '') +
        '" data-v64-y="' + y + '" data-v64-m="' + m + '" data-v64-d="' + d + '"' +
        ' title="' + d + '/' + m + '/' + y + ' = ' + lu.day + '/' + lu.month +
        (lu.leap ? ' nhuận' : '') + ' âm · ' + hd.typeLabel + ' (' + hd.starName + ')' +
        (tag ? ' · ' + esc(tag) : '') + '">' +
        '<b>' + d + '</b><small>' + lunarText + '</small>' + dots + '</span>';
    }
    grid.innerHTML = html;
  }

  function enhanceLunarCard() {
    var card = $('v62-lunar-card');
    if (!card || card.dataset.v64Lunar) return;
    card.dataset.v64Lunar = '1';
    var now = new Date();
    lunarCursor = { y: now.getFullYear(), m: now.getMonth() + 1 };

    /* Chú thích màu chuẩn LunarV */
    var grid = $('v62-lunar-grid');
    if (grid && !$('v64-lunar-legend')) {
      var legend = document.createElement('div');
      legend.id = 'v64-lunar-legend';
      legend.className = 'v64-lunar-legend';
      legend.innerHTML =
        '<span><i class="dot-hd"></i>Hoàng đạo</span>' +
        '<span><i class="dot-pub"></i>Lễ / Tết</span>' +
        '<span><i class="dot-lun"></i>Lễ âm</span>' +
        '<span><i class="dot-tk"></i>Tiết khí</span>' +
        '<span><i class="dot-sp"></i>Mùng 1 · Rằm</span>';
      grid.parentNode.insertBefore(legend, grid);
    }

    /* Đổi ngày nhanh Dương -> Âm / Âm -> Dương */
    if (!$('v64-lunar-converter')) {
      var conv = document.createElement('div');
      conv.id = 'v64-lunar-converter';
      conv.className = 'v64-lunar-converter';
      conv.innerHTML =
        '<div class="v64-conv-head"><strong>Đổi ngày Dương ↔ Âm nhanh</strong>' +
        '<span class="v64-source-tag">Chuẩn LunarV · UTC+7</span></div>' +
        '<div class="v64-conv-row">' +
        '<input id="v64-conv-solar" type="date" aria-label="Chọn ngày dương lịch">' +
        '<button type="button" id="v64-conv-open" class="mini-btn">Xem vạn niên</button></div>' +
        '<p id="v64-conv-result" class="card-subtitle"></p>';
      card.appendChild(conv);

      var inp = $('v64-conv-solar');
      inp.value = formatDateYMD(now);
      var updateConv = function () {
        var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(inp.value || '');
        var out = $('v64-conv-result');
        if (!m || !out) return;
        var y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
        var vn = vanNienV64({ d: d, m: mo, y: y }, null, null, activeProfile());
        var termTxt = vn.solarTerm && vn.solarTerm.exactToday
          ? (' · Tiết ' + vn.solarTerm.exactToday.name + ' (' + vn.solarTerm.exactToday.timeStr + ')')
          : (vn.solarTerm && vn.solarTerm.current ? (' · Tiết ' + vn.solarTerm.current.name) : '');
        out.textContent = d + '/' + mo + '/' + y + ' DL = ' + vn.lunar.day + ' ' +
          vn.lunar.monthName + ' năm ' + vn.yearCanChi + ' (' + vn.lunar.monthLength + ' ngày) · ' +
          vn.hoangDaoDay.typeLabel + ' (' + vn.hoangDaoDay.starName + ') · Trực ' + vn.truc.name + termTxt + '.';
      };
      inp.addEventListener('change', updateConv);
      $('v64-conv-open').addEventListener('click', function () {
        var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(inp.value || '');
        if (!m) return;
        var dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
        lunarCursor = { y: dt.getFullYear(), m: dt.getMonth() + 1 };
        renderLunarMonthV64();
        openDayDetailV64(dt);
      });
      updateConv();
    }

    /* Thay nút chuyển tháng để luôn dùng renderLunarMonthV64 */
    function rebind(id, fn) {
      var old = $(id);
      if (!old || !old.parentNode) return;
      var clone = old.cloneNode(true);
      old.parentNode.replaceChild(clone, old);
      clone.addEventListener('click', fn);
    }
    function shift(delta) {
      var m = lunarCursor.m + delta, y = lunarCursor.y;
      while (m < 1) { m += 12; y -= 1; }
      while (m > 12) { m -= 12; y += 1; }
      lunarCursor = { y: y, m: m };
      renderLunarMonthV64();
    }
    rebind('v62-lunar-prev', function () { shift(-1); });
    rebind('v62-lunar-next', function () { shift(1); });
    rebind('v62-lunar-today', function () {
      var n = new Date();
      lunarCursor = { y: n.getFullYear(), m: n.getMonth() + 1 };
      renderLunarMonthV64();
    });

    /* Cập nhật mô tả nguồn dưới lưới lịch */
    var subs = card.querySelectorAll(':scope > .card-subtitle');
    if (subs.length > 1) {
      subs[subs.length - 1].textContent =
        'Số lớn là ngày dương, số nhỏ là ngày âm (mùng 1 ghi 1/tháng). Bấm vào một ngày để xem Lịch vạn niên chi tiết (Hoàng đạo, 12 Trực, 24 Tiết khí, Ngày kỵ, Tuổi xung — bám sát quy chuẩn LunarV / phamhungtien.com, UTC+7).';
    }

    renderLunarMonthV64();
  }

  function renderDayDetailV64(date) {
    var box = $('v63-day-detail-body');
    if (!box) return;
    var dt = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    var profile = activeProfile();
    var vn = vanNienV64(
      { d: dt.getDate(), m: dt.getMonth() + 1, y: dt.getFullYear() },
      null, null, profile
    );
    var dow = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'][dt.getDay()];
    var circ = 2 * Math.PI * 34;
    var filled = circ * clamp(vn.score, 0, 100) / 100;
    function listHtml(items) {
      return '<ul>' + items.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
    }
    var holHtml = vn.holidays.length
      ? '<div class="v64-vn-pills">' + vn.holidays.map(function (h) {
          return '<span class="v64-vn-pill ' + h.kind + '">' + esc(h.name) + '</span>';
        }).join('') + '</div>'
      : '';
    var termLine = vn.solarTerm && vn.solarTerm.exactToday
      ? ('<b>Giao tiết ' + esc(vn.solarTerm.exactToday.name) + '</b> lúc ' +
          esc(vn.solarTerm.exactToday.timeStr) + ' (giờ VN) — ' + esc(vn.solarTerm.exactToday.desc))
      : (vn.solarTerm && vn.solarTerm.current
          ? ('Đang trong tiết <b>' + esc(vn.solarTerm.current.name) + '</b> (' +
              esc(vn.solarTerm.current.desc) + ')' +
              (vn.solarTerm.next ? ' · Tiết kế tiếp: ' + esc(vn.solarTerm.next.name) + ' (' + esc(vn.solarTerm.next.dateTimeStr) + ')' : ''))
          : '');
    var tabooHtml = vn.taboos.length
      ? '<div class="v64-vn-warn-box"><b>Lưu ý ngày kỵ dân gian</b>' +
        vn.taboos.map(function (tb) {
          return '<p>• <b>' + esc(tb.name) + ':</b> ' + esc(tb.note) + '</p>';
        }).join('') + '</div>'
      : '<p class="v64-vn-ok-line">✓ Không phạm Tam nương, Nguyệt kỵ hay tháng 7 âm lịch.</p>';
    var conflictLine = vn.conflict.userMatchesConflict
      ? '<div class="v64-vn-warn-box"><b>Xung tuổi hồ sơ đang chọn</b><p>Ngày ' +
        esc(vn.conflict.dayChiName) + ' lục xung với tuổi <b>' + esc(vn.conflict.user.chiName) +
        ' (' + esc(vn.conflict.user.canChi) + ')</b> của ' + esc(profile.name || 'bạn') +
        '. Việc trọng đại nên cân nhắc ngày khác hoặc chọn giờ Hoàng đạo.</p></div>'
      : '<p class="v64-vn-conflict-line"><b>Tuổi xung trong ngày:</b> ' + esc(vn.conflict.conflictChiName) +
        ' (cặp lục xung ' + esc(vn.conflict.pairLabel) + ')' +
        (vn.conflict.user ? ' · Không xung tuổi ' + esc(vn.conflict.user.canChi) + ' của bạn.' : '.') + '</p>';

    box.innerHTML =
      '<p class="v63-vn-date">' + dow + ', ' + vn.solar.d + '/' + vn.solar.m + '/' + vn.solar.y +
      ' · Âm lịch <b>' + vn.lunar.day + ' ' + esc(vn.lunar.monthName) + '</b> năm ' +
      esc(vn.yearCanChi) + ' (tháng ' + (vn.lunar.monthLength === 30 ? 'đủ 30' : 'thiếu 29') + ' ngày)</p>' +
      holHtml +
      '<div class="v63-vn-head"><div>' +
      '<span class="v64-hd-badge ' + (vn.hoangDaoDay.isHoangDao ? 'good' : 'bad') + '">' +
      esc(vn.hoangDaoDay.typeLabel) + ' · Sao ' + esc(vn.hoangDaoDay.starName) + '</span>' +
      '<h3 class="v63-vn-hanh">Ngày ' + esc(vn.dayCanChi.name) + ' · Hành ' + esc(vn.hanh) + '</h3>' +
      '<p class="v63-vn-level">' + esc(vn.level) + ' · Nạp âm ' + esc(vn.napAm) + '</p></div>' +
      '<div class="v63-vn-score"><svg viewBox="0 0 84 84" aria-hidden="true">' +
      '<circle cx="42" cy="42" r="34" class="v63-vn-ring-bg"></circle>' +
      '<circle cx="42" cy="42" r="34" class="v63-vn-ring" stroke-dasharray="' +
      filled.toFixed(1) + ' ' + circ.toFixed(1) + '"></circle></svg>' +
      '<span><b>' + vn.score + '</b><small>điểm</small></span></div></div>' +
      '<p class="v63-vn-intro">' + esc(vn.hoangDaoDay.desc) + '</p>' +
      (termLine ? '<div class="v64-vn-term"><span>24 Tiết khí</span><p>' + termLine + '</p></div>' : '') +
      tabooHtml +
      conflictLine +
      '<div class="v63-vn-truc"><div class="v63-vn-truc-head"><b>Trực ' + esc(vn.truc.name) +
      ' (' + esc(vn.truc.meaning) + ')</b>' +
      '<span class="v63-vn-badge">' + esc(vn.truc.level) + '</span></div>' +
      '<p>Tháng ' + esc(vn.monthChiName) + ' gặp ngày ' + esc(vn.dayCanChi.chiName) +
      ' → Trực ' + esc(vn.truc.name) + '.</p>' +
      '<p>' + esc(vn.truc.note) + '</p></div>' +
      '<h4 class="v63-vn-h good">Nên làm theo Trực ' + esc(vn.truc.name) + '</h4>' + listHtml(vn.truc.good) +
      '<h4 class="v63-vn-h bad">Nên tránh</h4>' + listHtml(vn.truc.bad) +
      '<div class="v63-vn-meta">' +
      '<p><b>Can Chi:</b> Ngày ' + esc(vn.dayCanChi.name) + ' · Tháng ' + esc(vn.monthCanChi.name) +
      ' · Năm ' + esc(vn.yearCanChi) + '</p>' +
      '<p><b>Giờ Hoàng đạo (6 canh giờ):</b> ' + vn.hoangDaoHours.map(function (h) {
        return esc(h.chi) + ' (' + esc(h.range) + ')';
      }).join(', ') + '</p>' +
      '<p><b>Hướng xuất hành:</b> Hỷ thần ' + esc(vn.hyThan) + ' · Tài thần ' + esc(vn.taiThan) + '</p>' +
      '<p class="setting-help">Tính offline theo giờ Việt Nam (UTC+7), bám sát quy chuẩn âm lịch Việt Nam, 12 sao Hoàng đạo, 12 Trực, ngày kỵ &amp; 24 tiết khí tham chiếu từ LunarV (phamhungtien.com/huong-dan/topic/lunarv/). Chỉ mang tính tham khảo truyền thống.</p></div>';

    var title = $('v63-day-detail-title');
    if (title) title.textContent = 'Lịch vạn niên ' + vn.solar.d + '/' + vn.solar.m + '/' + vn.solar.y;
  }

  function openDayDetailV64(date) {
    var modal = $('v63-day-detail');
    if (!modal) return;
    renderDayDetailV64(date);
    modal.hidden = false;
    modal.classList.add('open');
  }

  function init() {
    bindJourneyControls();
    initAutoTripToday();
    /* Chờ các module v5/v6/v6.1/v6.2/v6.3 dựng xong phần tử trong DOM rồi hoàn thiện v6.4 */
    window.setTimeout(function () {
      buildSettingsQuickTabs();
      bindJourneyControls();
      enhanceLunarCard();
      if (typeof VF6.renderIcons === 'function') VF6.renderIcons(document);
    }, 60);
    window.setTimeout(function () {
      buildSettingsQuickTabs();
      enhanceLunarCard();
    }, 600);
  }

  VF6.v64 = {
    version: VERSION,
    pure: PURE,
    renderDayDetail: renderDayDetailV64,
    renderLunarMonth: renderLunarMonthV64,
    getAutoTripSummary: function () { return autoTrip.summary(new Date()); },
    resetAutoTripToday: function () { autoTrip.reset(new Date()); persistAutoTrip(true); renderAutoTripTodayUI(); }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
