/* VF6 Copilot v6.2.0 — dòng phiên bản, 2 thanh Tin cậy/Tập trung mảnh,
   Mochi phản ứng theo tốc độ GPS, công tắc tiết kiệm pin ở màn Mochi,
   hỗ trợ Mắt thần (quality gating/smoothing), đồng hồ full có nút tắt
   ở dưới, nói khi tốc độ đều, LED chữ ngang/dọc, lịch âm tháng,
   kho câu shuffle-bag chống lặp.
   Phần thuần ở đầu file test được bằng Node (module.exports). */
(function () {
  'use strict';

  /* ================= Phần thuần (test được) ================= */
  var APP_NAME = 'VF6 Copilot';
  var VERSION = '6.4.0';
  function versionLabel() { return APP_NAME + ' · v' + VERSION; }

  var BAR_LABELS = { confidence: 'Tin cậy', focus: 'Tập trung' };
  /* Hai thanh dùng CHUNG một hàm hiển thị để luôn tương đương nhau. */
  function barValue(running, val) {
    if (!running || typeof val !== 'number' || !isFinite(val)) {
      return { text: '--%', pct: 0, dim: true };
    }
    var pct = Math.max(0, Math.min(100, Math.round(val)));
    return { text: pct + '%', pct: pct, dim: false };
  }

  function clamp(v, min, max) { return v < min ? min : (v > max ? max : v); }

  /* --- Mắt thần: helper thuần dùng chung với js/attention.js --- */
  /* Alpha EMA theo thời gian thực: cùng một tau cho kết quả như nhau
     bất kể vòng detect chạy 4, 8 hay 12 fps. */
  function emaAlpha(dtSec, tauSec) {
    var dt = clamp(Number(dtSec) || 0, 0, 1);
    var tau = Number(tauSec) > 0 ? Number(tauSec) : 0.2;
    return 1 - Math.exp(-dt / tau);
  }
  /* Chặn outlier: giá trị thô nhảy quá xa trong 1 frame bị kéo về
     tối đa maxDelta quanh giá trị trước (chống giật pose/mắt). */
  function clampDelta(prev, raw, maxDelta) {
    var p = Number(prev) || 0;
    var r = Number(raw);
    if (!isFinite(r)) return p;
    var d = Math.abs(Number(maxDelta) || 0);
    return p + clamp(r - p, -d, d);
  }
  /* Hysteresis 2 ngưỡng: vào trạng thái ở enter, chỉ ra ở exit thấp hơn,
     chống nhấp nháy quanh một ngưỡng duy nhất. */
  function hysteresis(prevOn, value, enter, exit) {
    var v = Number(value) || 0;
    return prevOn ? v > exit : v >= enter;
  }
  function qualityGate(quality) {
    var q = Number(quality) || 0;
    if (q >= 55) return 'good';
    if (q >= 35) return 'fair';
    return 'poor';
  }
  /* Điểm chất lượng khuôn mặt 0-100: diện tích mặt trong khung, độ lệch
     tâm, góc đầu quá cực đoan và bất đối xứng chớp mắt đều làm giảm điểm
     để app hạ độ tin cậy thay vì kết luận sai khi hình ảnh kém. */
  function faceQualityScore(o) {
    var s = o || {};
    var area = Math.max(0, Number(s.area) || 0);
    var centerDist = Math.max(0, Number(s.centerDist) || 0);
    var yawDev = Math.abs(Number(s.yawDev) || 0);
    var pitchDev = Math.abs(Number(s.pitchDev) || 0);
    var blinkAsym = clamp(Math.abs(Number(s.blinkAsym) || 0), 0, 1);
    var score = clamp((area / 0.16) * 62, 0, 62)
      + (1 - clamp(centerDist / 0.42, 0, 1)) * 24
      + 14;
    if (area < 0.035) score -= 22;           /* mặt quá nhỏ / máy quá xa */
    if (area > 0.42) score -= 10;            /* mặt quá gần camera */
    if (yawDev > 42) score -= Math.min(18, (yawDev - 42) * 0.8);
    if (pitchDev > 34) score -= Math.min(14, (pitchDev - 34) * 0.7);
    score -= blinkAsym * 12;
    return Math.round(clamp(score, 0, 100));
  }

  /* --- Phản ứng theo tốc độ GPS ---
     Gia tốc suy từ tốc độ GPS đã làm mượt EMA + chặn nhảy nhiễu.
     Trạng thái: stopped / accelerating / decelerating / steady / cruising.
     Có hysteresis (ngưỡng vào cao hơn ngưỡng ra) + giữ trạng thái tối
     thiểu để Mochi không đổi biểu cảm chập chờn theo nhiễu GPS. */
  function createSpeedReactor(cfg) {
    var c = Object.assign({
      accelEnter: 1.6, accelExit: 0.7,     /* km/h mỗi giây */
      decelEnter: -1.9, decelExit: -0.8,
      stopKmh: 2, moveKmh: 5, cruiseKmh: 25,
      minHoldMs: 1400, maxAccuracyM: 60
    }, cfg || {});
    var smooth = null;
    var prevSmooth = null;
    var prevAt = null;
    var state = 'stopped';
    var stateSince = 0;
    var accel = 0;
    function classify(speed, a, cur) {
      if (speed < c.stopKmh && Math.abs(a) < 1.2) return 'stopped';
      if (cur === 'accelerating' && a > c.accelExit && speed >= c.moveKmh) return 'accelerating';
      if (cur === 'decelerating' && a < c.decelExit && speed >= c.stopKmh) return 'decelerating';
      if (a >= c.accelEnter && speed >= c.moveKmh) return 'accelerating';
      if (a <= c.decelEnter && speed >= c.stopKmh) return 'decelerating';
      if (speed >= c.cruiseKmh) return 'cruising';
      if (speed >= c.moveKmh) return 'steady';
      return cur === 'stopped' ? 'stopped' : 'steady';
    }
    return {
      update: function (s) {
        var now = Number(s && s.now) || 0;
        var raw = Math.max(0, Number(s && s.speedKmh) || 0);
        var acc = Number(s && s.accuracy);
        if (isFinite(acc) && acc > c.maxAccuracyM && smooth !== null) {
          return { state: state, speed: smooth, accel: accel, changed: false, ignored: true };
        }
        if (smooth === null || prevAt === null || now - prevAt > 6000) {
          smooth = raw; prevSmooth = raw; prevAt = now; accel = 0;
          var init = classify(smooth, 0, 'stopped');
          var changed0 = init !== state;
          state = init; stateSince = now;
          return { state: state, speed: smooth, accel: 0, changed: changed0 };
        }
        var dt = Math.max(0.2, (now - prevAt) / 1000);
        /* Chặn nhảy GPS phi lý: tốc độ thật không đổi quá ~14 km/h/giây
           trong lái xe thường; phần vượt coi là nhiễu. */
        var capped = clampDelta(smooth, raw, 14 * dt + 2);
        var alpha = emaAlpha(dt, 1.1);
        prevSmooth = smooth;
        smooth = smooth + alpha * (capped - smooth);
        if (smooth < 0.8 && raw < 0.8) smooth = 0;
        var rawAccel = (smooth - prevSmooth) / dt;
        accel = accel + emaAlpha(dt, 0.9) * (rawAccel - accel);
        prevAt = now;
        var next = classify(smooth, accel, state);
        var changed = false;
        if (next !== state && now - stateSince >= c.minHoldMs) {
          state = next; stateSince = now; changed = true;
        }
        return { state: state, speed: smooth, accel: accel, changed: changed };
      },
      getState: function () { return state; },
      reset: function () { smooth = null; prevSmooth = null; prevAt = null; accel = 0; state = 'stopped'; stateSince = 0; }
    };
  }

  /* --- Cửa sổ tốc độ đều: đủ lâu, đang chạy thật, mọi mẫu nằm trong
     ±bandKmh quanh trung vị (mặc định ±10 km/h trong 75 giây). --- */
  function medianOf(arr) {
    if (!arr.length) return 0;
    var s = arr.slice().sort(function (a, b) { return a - b; });
    var m = s.length >> 1;
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }
  function createSteadyCruise(cfg) {
    var c = Object.assign({ windowMs: 75000, bandKmh: 10, minSpeedKmh: 15, maxGapMs: 15000 }, cfg || {});
    var samples = [];
    return {
      update: function (s) {
        var now = Number(s && s.now) || 0;
        var speed = Number(s && s.speedKmh);
        if (!isFinite(speed)) return { ready: false, reason: 'no-speed' };
        if (samples.length && now - samples[samples.length - 1].t > c.maxGapMs) samples = [];
        samples.push({ t: now, v: speed });
        while (samples.length && now - samples[0].t > c.windowMs) samples.shift();
        if (samples.length < 8 || now - samples[0].t < c.windowMs * 0.92) {
          return { ready: false, reason: 'warming', spanMs: samples.length ? now - samples[0].t : 0 };
        }
        var vals = samples.map(function (x) { return x.v; });
        var med = medianOf(vals);
        if (med < c.minSpeedKmh) return { ready: false, reason: 'too-slow', median: med };
        for (var i = 0; i < vals.length; i++) {
          if (Math.abs(vals[i] - med) > c.bandKmh) {
            return { ready: false, reason: 'varying', median: med };
          }
        }
        return { ready: true, median: med, spanMs: now - samples[0].t };
      },
      reset: function () { samples = []; },
      sampleCount: function () { return samples.length; }
    };
  }
  function cruiseCooldownMs(talkMode) {
    if (talkMode === 'frequent') return 3.5 * 60 * 1000;
    if (talkMode === 'default') return 8 * 60 * 1000;
    return Infinity; /* Auto: im lặng */
  }

  /* --- Shuffle-bag chống lặp: xáo trộn, rút hết mới xáo lại;
     lần xáo mới tránh trùng câu vừa nói nếu kho có >1 câu. --- */
  function shuffledIndices(n, rng, avoidFirst) {
    var idx = [];
    for (var i = 0; i < n; i++) idx.push(i);
    var rand = typeof rng === 'function' ? rng : Math.random;
    for (var j = idx.length - 1; j > 0; j--) {
      var k = Math.floor(rand() * (j + 1));
      var tmp = idx[j]; idx[j] = idx[k]; idx[k] = tmp;
    }
    if (n > 1 && typeof avoidFirst === 'number' && idx[0] === avoidFirst) {
      var t = idx[0]; idx[0] = idx[1]; idx[1] = t;
    }
    return idx;
  }
  function createShuffleBag(items, opts) {
    var o = opts || {};
    var list = Array.isArray(items) ? items.slice() : [];
    var rng = o.rng;
    var remaining = [];
    var last = -1;
    if (o.saved && Array.isArray(o.saved.remaining) && o.saved.n === list.length) {
      remaining = o.saved.remaining.filter(function (i) {
        return typeof i === 'number' && i >= 0 && i < list.length;
      });
      last = typeof o.saved.last === 'number' ? o.saved.last : -1;
      /* Loại trùng lặp trong trạng thái đã lưu (phòng dữ liệu hỏng). */
      remaining = remaining.filter(function (v, pos) { return remaining.indexOf(v) === pos; });
    }
    function refill() {
      remaining = shuffledIndices(list.length, rng, last);
    }
    return {
      next: function () {
        if (!list.length) return '';
        if (!remaining.length) refill();
        last = remaining.shift();
        return list[last];
      },
      remainingCount: function () { return remaining.length; },
      size: function () { return list.length; },
      serialize: function () { return { n: list.length, remaining: remaining.slice(), last: last }; }
    };
  }

  /* --- LED chữ: hướng/tốc độ/màu --- */
  var LED_COLORS = [
    { id: 'amber', label: 'Hổ phách', value: '#FFAB1A' },
    { id: 'green', label: 'Xanh lá', value: '#4ADE80' },
    { id: 'pink', label: 'Hồng', value: '#F9A8D4' },
    { id: 'blue', label: 'Xanh dương', value: '#38BDF8' },
    { id: 'purple', label: 'Tím', value: '#C084FC' },
    { id: 'white', label: 'Trắng', value: '#F8FAFC' }
  ];
  function normalizeLedTextPrefs(raw) {
    var r = raw && typeof raw === 'object' ? raw : {};
    var color = LED_COLORS.some(function (c) { return c.id === r.color; }) ? r.color : 'amber';
    return {
      dir: r.dir === 'vertical' ? 'vertical' : 'horizontal',
      speed: clamp(Math.round(isFinite(Number(r.speed)) && r.speed !== null && r.speed !== '' ? Number(r.speed) : 5), 1, 10),
      color: color
    };
  }
  function ledDurationSec(prefs) {
    var p = normalizeLedTextPrefs(prefs);
    /* speed 1 (chậm) -> 16s một vòng; speed 10 (nhanh) -> 4s */
    return Math.round((17.3 - p.speed * 1.33) * 10) / 10;
  }
  function ledColorValue(id) {
    for (var i = 0; i < LED_COLORS.length; i++) if (LED_COLORS[i].id === id) return LED_COLORS[i].value;
    return LED_COLORS[0].value;
  }

  /* --- Công tắc tiết kiệm pin: một trạng thái, hai nơi điều khiển --- */
  function ecoToggleState(enabled) {
    return { enabled: !!enabled, label: 'Tiết kiệm pin: ' + (enabled ? 'BẬT' : 'TẮT'),
      ariaPressed: enabled ? 'true' : 'false' };
  }

  /* ================= Lịch âm Việt Nam (offline, UTC+7) =================
     Thuật toán âm lịch Hồ Ngọc Đức: ngày sóc + kinh độ mặt trời để
     xác định tháng nhuận; múi giờ Việt Nam quyết định ngày mùng 1
     (khác lịch Trung Quốc ở một số năm). */
  var LUNAR_TZ = 7;
  function jdFromDate(dd, mm, yy) {
    var a = Math.floor((14 - mm) / 12);
    var y = yy + 4800 - a;
    var m = mm + 12 * a - 3;
    var jd = dd + Math.floor((153 * m + 2) / 5) + 365 * y
      + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) - 32045;
    return jd;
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
    var deltat;
    if (T < -11) {
      deltat = 0.000278 + 0.000265 * T + 0.000262 * T2;
    } else {
      deltat = -0.00017 + 0.00038 * T + 0.0000056 * T2;
    }
    var JdNew = Jd1 + C1 - deltat;
    return Math.floor(JdNew + 0.5 + timeZone / 24);
  }
  function getSunLongitude(jdn, timeZone) {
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
    var sunLong = getSunLongitude(nm, timeZone);
    if (sunLong >= 9) nm = getNewMoonDay(k - 1, timeZone);
    return nm;
  }
  function getLeapMonthOffset(a11, timeZone) {
    var k = Math.floor((a11 - 2415021.076998695) / 29.530588853 + 0.5);
    var last = 0;
    var i = 1;
    var arc = getSunLongitude(getNewMoonDay(k + i, timeZone), timeZone);
    do {
      last = arc;
      i += 1;
      arc = getSunLongitude(getNewMoonDay(k + i, timeZone), timeZone);
    } while (arc !== last && i < 14);
    return i - 1;
  }
  var CAN = ['Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ', 'Canh', 'Tân', 'Nhâm', 'Quý'];
  var CHI = ['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi'];
  function canChiYear(lunarYear) {
    return CAN[((lunarYear + 6) % 10 + 10) % 10] + ' ' + CHI[((lunarYear + 8) % 12 + 12) % 12];
  }
  function solarToLunar(dd, mm, yy, timeZone) {
    var tz = typeof timeZone === 'number' ? timeZone : LUNAR_TZ;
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
    return { day: lunarDay, month: lunarMonth, year: lunarYear, leap: lunarLeap,
      canChi: canChiYear(lunarYear) };
  }

  /* ================= Kho câu v6.2 (shuffle-bag, chống lặp) =================
     Cảnh báo luôn rõ ràng, ngắn, thúc nhìn đường/dừng nghỉ trước khi
     dễ thương. Câu nựng/khen đa dạng ngữ cảnh để không nhàm. */
  var LINES = {
    pet: [
      'Ưm~ đã quá đi! Mochi tan chảy luôn rồi nè.',
      'Hí hí, nhột quá bác tài ơi, nhưng Mochi thích lắm!',
      'Được cưng một cái là pin tinh thần của Mochi đầy luôn!',
      'Xoa đầu nữa đi, Mochi đang ngoan ngoãn canh đường nè.',
      'Ái chà, bàn tay này ấm ghê, Mochi gửi lại một trái tim nhé.',
      'Mochi được nựng rồi, giờ tỉnh táo gấp đôi để canh bác tài!',
      'Hihi, má Mochi đỏ hết lên rồi đây này.',
      'Cưng thế này thì Mochi hát vu vơ một đoạn luôn nhé?',
      'Một cái chạm thôi mà Mochi vui cả chặng đường dài.',
      'Bác tài cưng Mochi, Mochi cưng bác tài bằng sự tỉnh táo nè.',
      'Ưm, đúng chỗ ngứa luôn! Bác tài hiểu Mochi ghê.',
      'Mochi lắc lư theo nhịp cưng nè, vui quá đi mất.',
      'Được yêu thương rồi, Mochi hứa không ngủ gật đâu.',
      'Hí hí, đừng cù nữa, Mochi cười rung cả ăng-ten rồi!',
      'Chạm một cái, may mắn nhân đôi cho chuyến đi này nhé.',
      'Mochi mềm như bánh mochi thật luôn rồi, tại bác tài đó.',
      'Cảm ơn bác tài đã nựng, Mochi nạp đầy năng lượng dễ thương.',
      'Ôi, tim Mochi đập thình thịch vì được cưng nè.',
      'Nựng nữa là Mochi làm thơ tặng bác tài luôn đó.',
      'Mochi ngoan nè, bác tài cũng lái ngoan như vậy nhé.',
      'Một giây được cưng, cả giờ Mochi nhớ mãi luôn.',
      'Hihi, Mochi đang vẫy đuôi tưởng tượng đây này.',
      'Bác tài chạm nhẹ thôi, Mochi dễ tan chảy lắm đó nha.',
      'Được cưng rồi thì mình cùng lái thật êm, thật an toàn nhé.'
    ],
    focusBack: [
      'Giỏi quá! Mắt đã về đúng đường rồi, giữ phong độ này nhé bác tài.',
      'Đúng rồi đó! Tập trung như vậy là Mochi yên tâm hẳn.',
      'Tuyệt vời, ánh mắt chuẩn tài xế xịn luôn nè!',
      'Mochi tự hào về bác tài lắm, cứ nhìn thẳng như vậy nhé.',
      'Hay quá, mình vừa lấy lại nhịp tập trung rất đẹp.',
      'Chuẩn không cần chỉnh! Đường phía trước là của mình.',
      'Bác tài tỉnh táo lại rồi, Mochi thưởng một ngôi sao nhé.',
      'Đó, thế mới là lái xe an toàn nè, Mochi vỗ tay đây.',
      'Mắt sáng, tay vững, mình đi tiếp thật êm nhé.',
      'Mochi thấy bác tài tập trung lại rồi, vui ghê luôn.',
      'Giữ khoảng cách và nhìn xa như vậy là điểm mười nhé.',
      'Một pha lấy lại tập trung rất mượt, Mochi khen thật lòng đó.',
      'Đúng nhịp rồi bác tài ơi, cứ thong thả mà chắc chắn.',
      'Mochi yên tâm rồi nè, bác tài đang làm rất tốt.',
      'Tỉnh táo thế này thì chặng nào cũng bình an thôi.',
      'Khen bác tài một câu nè: lái có tâm, nhìn có tầm!'
    ],
    distracted: [
      'Bác tài ơi, nhìn thẳng phía trước giúp Mochi nhé!',
      'Mắt mình đang đi lạc rồi, đưa về đường trước mặt nào.',
      'Phía trước đang cần bác tài nhất đó, nhìn thẳng nhé!',
      'Ơ kìa, đường ở phía trước nè bác tài ơi.',
      'Mochi nhắc nhẹ: mắt về đường, tay giữ vững vô-lăng nhé.',
      'Một giây nhìn đường thôi cũng quý lắm, mình tập trung lại nào.',
      'Bác tài liếc đi đâu thế, Mochi bắt quả tang rồi nha.',
      'Nhìn xa phía trước, thả lỏng vai, mình lái tiếp thật êm nhé.',
      'Đường đang chờ bác tài đó, đừng để Mochi lo nhé.',
      'Tập trung lại nào bác tài, phía trước quan trọng nhất.',
      'Mắt thẳng, đầu thẳng, Mochi tin bác tài làm được.',
      'Hít một hơi, nhìn thẳng, mình lấy lại nhịp an toàn nhé.',
      'Bác tài ơi, đừng rời mắt khỏi đường lâu quá nhé.',
      'Phía trước có gì hay hơn Mochi không, mà liếc mãi thế?',
      'Mochi nhắc yêu thương thôi: nhìn đường giúp Mochi nhé.',
      'Quay lại với con đường nào bác tài, Mochi đang canh cùng đây.'
    ],
    distracted2: [
      'Bác tài, lơ là lần nữa rồi. Nhìn thẳng phía trước ngay giúp Mochi!',
      'Nguy hiểm đó bác tài ơi, mắt phải về đường ngay bây giờ.',
      'Mochi lo thật rồi nè, tập trung nhìn đường ngay nhé!',
      'Lại mất tập trung rồi, mình dừng việc khác và nhìn đường thôi.',
      'Phía trước không chờ mình đâu bác tài, nhìn thẳng ngay nhé.',
      'Mochi nhắc nghiêm túc nè: mắt về đường, giữ khoảng cách an toàn.',
      'Bác tài ơi, an toàn là trên hết, tập trung lại ngay nào.',
      'Đừng liếc nữa nhé, con đường cần bác tài toàn tâm toàn ý.',
      'Mochi đếm một hai ba, mắt mình về đúng đường nhé!',
      'Lơ là lâu là rủi ro cao đó, mình tỉnh táo lại ngay thôi.',
      'Nhìn thẳng, giảm nhẹ tốc độ nếu cần, Mochi ở đây nhắc bác tài.',
      'Bác tài thương Mochi thì nhìn đường thật chăm nhé.'
    ],
    drowsy: [
      'Bác tài đang buồn ngủ rồi. Mở to mắt, hít sâu và chuẩn bị dừng nghỉ nhé!',
      'Mắt díp lại rồi kìa, mình tìm chỗ an toàn dừng nghỉ thôi bác tài.',
      'Buồn ngủ khi lái rất nguy hiểm, bác tài hạ kính lấy gió và dừng nghỉ nhé.',
      'Mochi thấy bác tài mệt rồi, đừng cố lái nữa, nghỉ một chút thôi.',
      'Tỉnh lại nào bác tài ơi, rửa mặt uống nước rồi mình đi tiếp.',
      'Ngáp và mắt nặng là tín hiệu cần nghỉ đó, mình dừng an toàn nhé.',
      'Bác tài ơi, giấc ngủ ngắn 15 phút quý hơn cố chạy thêm một đoạn.',
      'Mắt mình sắp sụp rồi, tấp vào chỗ an toàn nghỉ ngay nhé bác tài.',
      'Mochi lo lắm, bác tài ngồi thẳng, hít sâu và tìm điểm dừng nhé.',
      'Đừng chống lại cơn buồn ngủ bằng ý chí, mình nghỉ thật sự thôi.',
      'Cà phê chỉ đỡ một lúc thôi, nghỉ ngơi mới là cách an toàn nhất.',
      'Bác tài mệt rồi, Mochi xin mình dừng nghỉ cho khỏe nhé.',
      'Tỉnh táo lại nào, nhưng nếu vẫn buồn ngủ thì dừng xe ngay nhé.',
      'Mình còn cả chặng dài phía trước, nghỉ một chút để đi cho trọn vẹn.'
    ],
    drowsySevere: [
      'Bác tài ơi! Tỉnh lại ngay! Nhìn thẳng phía trước và dừng xe ở chỗ an toàn!',
      'Cảnh báo buồn ngủ nặng! Mở mắt ra, giảm tốc và tấp vào nơi an toàn ngay!',
      'Nguy hiểm! Bác tài vừa nhắm mắt quá lâu. Dừng xe nghỉ ngay giúp Mochi!',
      'Tỉnh lại nào bác tài! Giữ vô-lăng, nhìn đường và tìm chỗ dừng an toàn!',
      'Mochi báo động thật rồi: buồn ngủ nặng, phải dừng nghỉ ngay bây giờ!',
      'Bác tài ơi, đừng lái tiếp lúc này. Tấp vào lề an toàn và nghỉ nhé!',
      'Mở to mắt, hít thật sâu, giảm tốc độ và dừng xe an toàn ngay!',
      'Cơn buồn ngủ này nguy hiểm lắm, mình dừng xe ngay thôi bác tài!',
      'Tỉnh! Tỉnh! Nhìn thẳng phía trước, rồi dừng nghỉ 15 phút nhé bác tài!',
      'An toàn trên hết: bác tài dừng xe ở chỗ an toàn và chợp mắt một chút nhé!'
    ],
    yawn: [
      'Ngáp to thế bác tài ơi, hít thở sâu cho tỉnh người nhé!',
      'Một cái ngáp là tín hiệu mệt nhẹ đó, mình uống ngụm nước nhé.',
      'Bác tài ngáp rồi, Mochi cũng muốn ngáp theo đây này.',
      'Duỗi cổ nhẹ, hít sâu, mình lấy lại sự tỉnh táo nào.',
      'Ngáp xong nhớ nhìn đường thật chăm nhé bác tài.',
      'Cơ thể đang nhắc mình nghỉ ngơi đó, đừng bỏ qua nhé.',
      'Hạ kính lấy chút gió tươi cho tỉnh táo hơn nhé bác tài.',
      'Ngáp một cái rồi tập trung lại, Mochi tin bác tài.',
      'Nếu ngáp liên tục thì mình nên dừng nghỉ sớm nhé.',
      'Mochi đếm cùng bác tài: hít vào, thở ra, tỉnh táo lại nào.'
    ],
    noface: [
      'Bác tài ơi, Mochi không thấy khuôn mặt nữa. Chỉnh lại vị trí máy khi dừng xe nhé!',
      'Ơ, bác tài đi đâu khỏi khung hình rồi? Mochi không canh được nè.',
      'Camera mất mặt rồi, bác tài ngồi thẳng lại giúp Mochi nhé.',
      'Ánh sáng hay góc máy đang làm Mochi khó nhìn, mình kiểm tra lúc dừng nhé.',
      'Mochi không thấy mắt bác tài, nên chưa dám kết luận gì đâu.',
      'Khuôn mặt bị che rồi kìa, Mochi chờ bác tài quay lại khung hình.',
      'Máy đang lệch góc thì Mochi nhìn kém lắm, chỉnh lại khi an toàn nhé.',
      'Bác tài ơi, đưa khuôn mặt về giữa khung hình giúp Mochi nhé.',
      'Mất tín hiệu khuôn mặt rồi, mình vẫn nhìn đường thật chăm nhé.',
      'Mochi đang tìm bác tài trong khung hình đây, chờ một chút nhé.'
    ],
    speedAccel: [
      'Xe tăng tốc êm ghê, Mochi nghiêng theo nè!',
      'Đi nào bác tài, giữ khoảng cách an toàn phía trước nhé!',
      'Tăng tốc mượt quá, Mochi bám chặt ăng-ten đây!',
      'Vút nhẹ một cái, đường thoáng thì mình đi thong thả nhé.',
      'Mochi thích cảm giác lăn bánh này ghê luôn!',
      'Ga lên từ từ thôi, êm ái là phong cách của mình nhé.'
    ],
    speedDecel: [
      'Giảm tốc nhẹ nhàng, Mochi gật gù theo nhịp nè.',
      'Chậm lại một chút cho an toàn, bác tài làm tốt lắm.',
      'Phanh êm quá, Mochi không bị giật mình chút nào.',
      'Mình đang chậm lại, mắt vẫn nhìn xa phía trước nhé.',
      'Giảm tốc chủ động là dấu hiệu tài xế xịn đó bác tài.',
      'Êm ru luôn, Mochi thư giãn theo nhịp xe nè.'
    ],
    speedCruise: [
      'Tốc độ đều đều, Mochi ngồi ngoan ngắm đường nè.',
      'Nhịp lái ổn định quá, cứ giữ phong độ này nhé bác tài.',
      'Đường êm, xe êm, Mochi cũng êm theo luôn.',
      'Lái đều tay thế này pin cũng vui, người cũng khỏe nè.',
      'Mochi lắc lư nhẹ theo nhịp đường, thích ghê.',
      'Ổn định là an toàn, bác tài đang làm rất chuẩn.'
    ],
    speedStop: [
      'Xe dừng rồi, bác tài thở phào và thả lỏng vai nhé.',
      'Nghỉ chân một chút nào, Mochi cũng nghỉ theo đây.',
      'Dừng xe rồi, tranh thủ uống ngụm nước nhé bác tài.',
      'Mochi ngồi ngoan chờ đèn xanh cùng bác tài nè.',
      'Một khoảng lặng dễ chịu, mình thư giãn một chút nhé.',
      'Xe đứng yên, Mochi tranh thủ vươn vai tưởng tượng đây.'
    ]
  };

  /* Câu nói khi tốc độ đều đều: nhiều chủ đề, mỗi chủ đề một túi riêng. */
  var CRUISE_LINES = {
    fact: [
      'Mochi kể nghe nè: bạch tuộc có tới ba trái tim đó bác tài.',
      'Điều thú vị nè: mật ong thật có thể để rất lâu mà không hỏng.',
      'Bác tài biết không, một đám mây trắng có thể nặng hàng trăm tấn nước.',
      'Chim hồng hạc không sinh ra màu hồng, màu đến từ thức ăn của chúng.',
      'Trái tim của tôm nằm ngay ở phần đầu, nghe lạ ghê bác tài nhỉ.',
      'Cá ngựa đực là bên mang thai và sinh con đó bác tài.',
      'Một ngày trên sao Kim dài hơn một năm của chính nó luôn đó.',
      'Ong mật có thể nhận diện khuôn mặt người ở mức cơ bản đó bác tài.',
      'Nước nóng đôi khi đóng băng nhanh hơn nước lạnh trong điều kiện đặc biệt.',
      'Cây tre có thể lớn rất nhanh, có loài vươn cao cả mét trong một ngày.'
    ],
    safety: [
      'Mẹo nhỏ nè bác tài: nhìn xa phía trước giúp mình phản ứng sớm và lái êm hơn.',
      'Giữ khoảng cách an toàn là cách mua thêm thời gian xử lý đó bác tài.',
      'Khi đường ướt, mình giảm tốc sớm một chút để phanh luôn chủ động nhé.',
      'Thả lỏng vai và cổ tay một chút, lái lâu sẽ đỡ mỏi hơn nhiều đó.',
      'Đèn xi-nhan sớm vài giây giúp xe sau hiểu ý mình và đường êm hơn.',
      'Uống nước đều đặn cũng là cách giữ tỉnh táo khi lái đường dài đó bác tài.',
      'Nếu mắt bắt đầu nặng, nghỉ ngắn luôn tốt hơn cố thêm một đoạn nhé.',
      'Chỉnh gương và ghế ngồi đúng tư thế giúp mình quan sát thoải mái hơn.',
      'Qua giao lộ mình nhả ga nhẹ, quan sát hai bên rồi đi tiếp cho chắc nhé.',
      'Điện thoại để yên một chỗ, con đường mới là màn hình quan trọng nhất.'
    ],
    quiz: [
      'Đố vui nè bác tài: con gì có đầu mà không có cổ? Là con tem thư đó!',
      'Câu đố nhanh: cái gì càng lấy đi càng lớn? Là cái hố đó bác tài.',
      'Đố bác tài: tháng nào có 28 ngày? Tháng nào cũng có ít nhất 28 ngày hết!',
      'Nghe nè: quả gì càng bỏ vào nước nóng càng cứng? Quả trứng gà đó.',
      'Đố vui: cái gì đi thì nằm, đứng thì nằm, nằm lại đứng? Bàn chân đó bác tài.',
      'Câu này dễ nè: loài nào có ba trái tim? Bạch tuộc đó bác tài ơi.',
      'Đố bác tài: xe điện sợ nhất điều gì? Sợ hết pin giữa đường vắng đó!',
      'Nghe câu đố nè: cái gì có mắt mà không nhìn thấy? Cây kim đó bác tài.',
      'Đố nhanh: con đường nào không ai đi được? Con đường sữa trên bầu trời đó.',
      'Câu đố vui: cái gì càng rửa càng bẩn? Là nước rửa đó bác tài.'
    ],
    culture: [
      'Ẩm thực Việt mình hay ghê: một tô phở ngon là cân bằng nước dùng, bánh và thịt.',
      'Bác tài biết không, cà phê Việt Nam nổi tiếng nhờ cách pha phin chậm rãi.',
      'Một ly trà đá vỉa hè đôi khi là hương vị rất riêng của phố phường Việt Nam.',
      'Bánh mì Việt Nam được nhiều du khách khen vì giòn, thơm và đầy đặn.',
      'Chợ quê buổi sớm có mùi rau thơm và tiếng rao nghe rất thương bác tài nhỉ.',
      'Món gỏi cuốn ngon ở chỗ tươi, nhẹ và nước chấm vừa miệng đó bác tài.',
      'Hủ tiếu, mì Quảng, bún bò, mỗi vùng một vị mà vùng nào cũng đáng nhớ.',
      'Một bữa cơm nhà đơn giản đôi khi ngon hơn mọi sơn hào hải vị đó bác tài.',
      'Trái cây miền Tây ngọt lành, nhắc tới là Mochi muốn đi một chuyến ngay.',
      'Văn hóa chào hỏi lễ phép làm chuyến đi nào cũng ấm áp hơn đó bác tài.'
    ],
    vf6: [
      'Mẹo xe điện nè: tăng tốc đều và phanh tái tạo nhẹ giúp tiết kiệm pin hơn.',
      'Khi sạc, mình tranh thủ kiểm tra lốp và kính lái cho chuyến sau nhé bác tài.',
      'Áp suất lốp đúng chuẩn giúp xe êm hơn và đi xa hơn mỗi lần sạc đó.',
      'Điều hòa vừa phải và đóng kín cửa khi chạy nhanh giúp pin bền bỉ hơn.',
      'Trước chuyến dài, sạc đủ và xem trước điểm dừng nghỉ là yên tâm nhất.',
      'Lái đều tốc độ trên đường thoáng là bạn thân của pin xe điện đó bác tài.',
      'Kính lái sạch giúp mắt đỡ mỏi khi chạy đêm, bác tài nhớ lau thường xuyên nhé.',
      'Một chiếc khăn nhỏ và chai nước trong xe luôn hữu ích trên mọi hành trình.',
      'Khi dừng lâu, đỗ chỗ mát một chút cũng tốt cho pin và cho mình nữa.',
      'Mochi thích xe điện ở chỗ êm ru, nghe rõ cả tiếng gió ngoài cửa sổ.'
    ],
    gratitude: [
      'Mochi biết ơn bác tài vì luôn lái cẩn thận cho cả hai đứa mình.',
      'Một chuyến đi bình an là món quà lớn nhất của ngày hôm nay đó bác tài.',
      'Cảm ơn bác tài đã cho Mochi đồng hành trên con đường đẹp này.',
      'Hít một hơi thật sâu nè, mình đang làm rất tốt rồi đó bác tài.',
      'Chậm rãi một chút cũng được, miễn là mình về đích an toàn và vui vẻ.',
      'Mochi gửi bác tài một lời chúc: đường thoáng, lòng nhẹ, việc thuận.',
      'Nhìn bầu trời ngoài kia kìa bác tài, hôm nay cũng là một ngày đáng quý.',
      'Mình đã đi được một đoạn rồi, cứ đều đều như vậy là giỏi lắm.',
      'Một nụ cười nhẹ khi lái xe làm cả khoang xe dễ chịu hơn đó bác tài.',
      'Biết ơn những con đường đã đưa mình đi và sẽ đưa mình về bình an.'
    ],
    horo: [
      'Tử vi ngắn nè: hôm nay hợp với sự thong thả, xuất phát sớm là mọi việc êm.',
      'Mochi nhắc vui: giữ hòa khí hôm nay, may mắn sẽ tự tìm đến bác tài.',
      'Vận trình nhẹ nhàng lắm, mình làm việc gọn gàng là suôn sẻ thôi.',
      'Hôm nay hợp để sắp xếp lại kế hoạch và dành chút thời gian cho bản thân.',
      'Một tin vui nhỏ có thể đến từ việc tưởng như rất bình thường đó bác tài.',
      'Tử vi vui nè: chậm một nhịp ở giao lộ, an toàn cả chặng đường dài.',
      'Năng lượng hôm nay thiên về ổn định, càng bình tĩnh càng thấy cơ hội.',
      'Mochi thấy hôm nay hợp uống đủ nước, nghỉ mắt và mỉm cười nhiều hơn.',
      'Tài lộc đến từ sự gọn gàng, mình chi tiêu có kế hoạch là đẹp nhất.',
      'Hôm nay là ngày tốt để gọi một cuộc điện thoại thăm người thân khi dừng xe.'
    ]
  };

  var PURE = {
    APP_NAME: APP_NAME, VERSION: VERSION, versionLabel: versionLabel,
    BAR_LABELS: BAR_LABELS, barValue: barValue,
    emaAlpha: emaAlpha, clampDelta: clampDelta, hysteresis: hysteresis,
    qualityGate: qualityGate, faceQualityScore: faceQualityScore,
    createSpeedReactor: createSpeedReactor, createSteadyCruise: createSteadyCruise,
    cruiseCooldownMs: cruiseCooldownMs, medianOf: medianOf,
    shuffledIndices: shuffledIndices, createShuffleBag: createShuffleBag,
    LED_COLORS: LED_COLORS, normalizeLedTextPrefs: normalizeLedTextPrefs,
    ledDurationSec: ledDurationSec, ledColorValue: ledColorValue,
    ecoToggleState: ecoToggleState,
    jdFromDate: jdFromDate, solarToLunar: solarToLunar, canChiYear: canChiYear,
    LINES: LINES, CRUISE_LINES: CRUISE_LINES
  };
  if (typeof module !== 'undefined' && module.exports) { module.exports = PURE; return; }

  /* ================= DOM / ứng dụng ================= */
  var VF6 = window.VF6 = window.VF6 || {};
  VF6.v62pure = PURE;
  var LS_BAGS = 'vf6_v62_bags';
  var LS_LED = 'vf6_v62_ledtext';
  var LS_ECO = 'vf6_v6_eco';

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
  function talkMode() {
    return (VF6.state && VF6.state.talkMode) || 'default';
  }
  var attnLevel = 0;
  var attnState = 'off';
  function alertActive() { return attnLevel >= 2; }
  function isSpeakingNow() {
    try {
      var s = window.speechSynthesis;
      return !!(s && (s.speaking || s.pending));
    } catch (_) { return false; }
  }

  /* ---------- Shuffle-bag lưu trạng thái qua lần mở app ---------- */
  var bags = {};
  var savedBags = readJSON(LS_BAGS, {}) || {};
  function persistBags() {
    var out = {};
    Object.keys(bags).forEach(function (k) { out[k] = bags[k].serialize(); });
    writeJSON(LS_BAGS, out);
  }
  function bagFor(key, items) {
    var sig = key + ':' + items.length + ':' + (items[0] ? String(items[0]).slice(0, 24) : '');
    if (!bags[sig]) {
      bags[sig] = createShuffleBag(items, { saved: savedBags[sig] });
    }
    return bags[sig];
  }
  function nextLine(key, items) {
    if (!items || !items.length) return '';
    var line = bagFor(key, items).next();
    persistBags();
    return line;
  }
  /* Câu theo nhóm: ưu tiên kho v6.2, nhóm khác dùng gói AI/offline
     nhưng vẫn qua shuffle-bag để không lặp nhàm. */
  function lineFor(category) {
    if (LINES[category]) return nextLine('line:' + category, LINES[category]);
    var pack = VF6.pack;
    if (pack && pack.lines && Array.isArray(pack.lines[category]) && pack.lines[category].length) {
      return nextLine('pack:' + category, pack.lines[category]);
    }
    return '';
  }
  VF6.v62line = lineFor;
  var origLine = typeof VF6.line === 'function' ? VF6.line : null;
  VF6.line = function (category) {
    var v = lineFor(category);
    if (v) return v;
    return origLine ? origLine(category) : '';
  };

  /* ---------- 1) Dòng tên + phiên bản ở cuối trang ---------- */
  function buildVersionFooter() {
    if ($('v62-version-footer')) return;
    var footer = document.createElement('footer');
    footer.id = 'v62-version-footer';
    footer.setAttribute('aria-label', 'Tên và phiên bản ứng dụng');
    footer.innerHTML = '<span data-v62-version>' + esc(versionLabel()) + '</span>';
    var nav = document.querySelector('nav.nav-dots');
    if (nav && nav.parentNode) nav.parentNode.insertBefore(footer, nav);
    else document.body.appendChild(footer);
    /* Cùng một nguồn version cho màn khởi động + cuối Cài đặt. */
    var tagline = document.querySelector('.start-tagline');
    if (tagline && !$('v62-start-version')) {
      var sv = document.createElement('p');
      sv.id = 'v62-start-version';
      sv.className = 'v62-start-version';
      sv.setAttribute('data-v62-version', '');
      sv.textContent = versionLabel();
      tagline.parentNode.insertBefore(sv, tagline.nextSibling);
    }
    var sheetBody = document.querySelector('#settings-sheet .sheet-body');
    if (sheetBody && !$('v62-settings-version')) {
      var g = document.createElement('div');
      g.className = 'setting-group v62-settings-version';
      g.id = 'v62-settings-version';
      g.innerHTML = '<label>Phiên bản ứng dụng</label>' +
        '<p class="v62-version-big" data-v62-version>' + esc(versionLabel()) + '</p>' +
        '<p class="setting-help">Dòng này cũng hiện ở cuối trang để dễ phân biệt bản đang chạy trên iPhone.</p>';
      sheetBody.appendChild(g);
    }
    document.querySelectorAll('[data-v62-version]').forEach(function (el) {
      el.textContent = versionLabel();
    });
    document.title = APP_NAME;
  }

  /* ---------- 2) Hai thanh Tin cậy / Tập trung mảnh, tương đương ---------- */
  function polishBars() {
    var conf = $('v61-col-confidence');
    var focus = $('v61-col-focus');
    if (conf) {
      conf.classList.add('v62-col');
      var cl = conf.querySelector('.v61-col-label');
      if (cl) cl.textContent = BAR_LABELS.confidence;
      conf.setAttribute('aria-label', 'Tin cậy Mắt thần');
    }
    if (focus) {
      focus.classList.add('v62-col');
      var fl = focus.querySelector('.v61-col-label');
      if (fl) fl.textContent = BAR_LABELS.focus;
      focus.setAttribute('aria-label', 'Tập trung');
    }
  }
  function setBar(id, v) {
    var col = $(id);
    if (!col) return;
    var val = col.querySelector('.v61-col-val');
    var fill = col.querySelector('.v61-col-fill');
    if (val) val.textContent = v.text;
    if (fill) fill.style.height = v.pct + '%';
    col.classList.toggle('dim', v.dim);
  }
  function tickBars() {
    polishBars();
    var running = !!(VF6.attention && VF6.attention.isRunning && VF6.attention.isRunning());
    var m = (VF6.attention && VF6.attention.stats) ? VF6.attention.stats.metrics : null;
    setBar('v61-col-confidence', barValue(running, m ? m.confidence : null));
    setBar('v61-col-focus', barValue(running, m ? m.score : null));
    var panel = $('attn-confidence');
    if (panel) {
      var cv = barValue(running, m ? m.confidence : null);
      panel.textContent = BAR_LABELS.confidence + ' ' + cv.text;
    }
  }

  /* ---------- 4) Công tắc Tiết kiệm pin cạnh chữ Chế độ ---------- */
  function ecoEnabled() {
    var box = $('v61-eco-on');
    if (box) return !!box.checked;
    var cfg = readJSON(LS_ECO, {}) || {};
    return cfg.enabled !== false;
  }
  function renderEcoToggle() {
    var btn = $('v62-eco-toggle');
    if (!btn) return;
    var st = ecoToggleState(ecoEnabled());
    var lbl = btn.querySelector('.lbl');
    if (lbl) lbl.textContent = st.label;
    else btn.textContent = st.label;
    btn.setAttribute('aria-pressed', st.ariaPressed);
    btn.classList.toggle('on', st.enabled);
  }
  function setEcoEnabled(on) {
    var box = $('v61-eco-on');
    if (box) {
      if (box.checked !== !!on) {
        box.checked = !!on;
        box.dispatchEvent(new Event('change', { bubbles: true }));
      }
    } else {
      var cfg = readJSON(LS_ECO, {}) || {};
      cfg.enabled = !!on;
      writeJSON(LS_ECO, cfg);
      if (VF6.bus) VF6.bus.emit('settings', {});
    }
    renderEcoToggle();
  }
  function buildEcoToggle() {
    var existing = $('v62-eco-toggle');
    if (existing) {
      if (!existing.dataset.v62Bound) {
        existing.dataset.v62Bound = '1';
        existing.addEventListener('click', function () {
          var next = !ecoEnabled();
          setEcoEnabled(next);
          toast(next
            ? 'Đã BẬT tiết kiệm pin: xe dừng 1 phút Mắt thần tự nghỉ, chạy lại tự bật.'
            : 'Đã TẮT tiết kiệm pin: Mắt thần chạy liên tục khi bạn bật.');
        });
      }
      var box0 = $('v61-eco-on');
      if (box0 && !box0.dataset.v62Sync) {
        box0.dataset.v62Sync = '1';
        box0.addEventListener('change', renderEcoToggle);
      }
      renderEcoToggle();
      return;
    }
    var modes = $('attn-modes');
    if (!modes) { renderEcoToggle(); return; }
    var host = modes.closest('span') || modes.parentNode;
    if (!host || !host.parentNode) return;
    /* Sắp lại hàng: "Chế độ" + nút Tiết kiệm pin cùng dòng, tên chế độ dòng dưới. */
    var row = document.createElement('div');
    row.className = 'v62-modes-row';
    var label = document.createElement('span');
    label.textContent = 'Chế độ';
    row.appendChild(label);
    host.parentNode.replaceChild(row, host);
    host = row;
    var btn = document.createElement('button');
    btn.id = 'v62-eco-toggle';
    btn.type = 'button';
    btn.className = 'v62-eco-toggle';
    btn.setAttribute('aria-label', 'Bật hoặc tắt tiết kiệm pin theo GPS');
    btn.addEventListener('click', function () {
      var next = !ecoEnabled();
      setEcoEnabled(next);
      toast(next
        ? 'Đã BẬT tiết kiệm pin: xe dừng 1 phút Mắt thần tự nghỉ, chạy lại tự bật.'
        : 'Đã TẮT tiết kiệm pin: Mắt thần chạy liên tục khi bạn bật.');
    });
    host.appendChild(btn);
    host.appendChild(modes);
    var box = $('v61-eco-on');
    if (box && !box.dataset.v62Sync) {
      box.dataset.v62Sync = '1';
      box.addEventListener('change', renderEcoToggle);
    }
    renderEcoToggle();
  }

  /* ---------- 3) Mochi phản ứng nhí nhảnh theo tốc độ GPS ---------- */
  var speedReactor = createSpeedReactor();
  var lastBubbleAt = 0;
  var SPEED_UI = {
    accelerating: { mood: 'celebrating', tilt: -4, bubbleCat: 'speedAccel', label: 'Đang tăng tốc' },
    decelerating: { mood: 'chill', tilt: 3, bubbleCat: 'speedDecel', label: 'Đang giảm tốc' },
    cruising: { mood: 'happy', tilt: 0, bubbleCat: 'speedCruise', label: 'Tốc độ đều' },
    steady: { mood: 'wink', tilt: 0, bubbleCat: 'speedCruise', label: 'Đang lăn bánh' },
    stopped: { mood: 'chill', tilt: 0, bubbleCat: 'speedStop', label: 'Xe đang dừng' }
  };
  function applySpeedReaction(res) {
    var stage = document.querySelector('.mochi-stage');
    var canvas = $('mochi-canvas');
    var ui = SPEED_UI[res.state] || SPEED_UI.steady;
    if (stage) {
      stage.setAttribute('data-v62-speed', res.state);
      stage.style.setProperty('--v62-tilt', ui.tilt + 'deg');
    }
    if (canvas) canvas.classList.toggle('v62-speed-wiggle', res.state === 'accelerating');
    if (!res.changed || alertActive()) return;
    if (VF6.bus) VF6.bus.emit('mochi:mood', { mood: ui.mood, ms: 2600 });
    /* Bong bóng thoại có cooldown dài, không phát giọng cho phản ứng
       tốc độ, và chế độ Auto thì im lặng hoàn toàn. */
    var now = Date.now();
    if (talkMode() === 'auto') return;
    if (now - lastBubbleAt < 20000 || isSpeakingNow()) return;
    var bubble = $('mochi-bubble');
    if (!bubble) return;
    lastBubbleAt = now;
    bubble.textContent = nextLine('line:' + ui.bubbleCat, LINES[ui.bubbleCat]);
    bubble.classList.add('show');
    window.setTimeout(function () {
      if (!isSpeakingNow()) bubble.classList.remove('show');
    }, 4200);
  }

  /* ---------- 7) Nói khi tốc độ đều đều ±10 km/h ---------- */
  var steadyCruise = createSteadyCruise();
  var lastCruiseSpeakAt = 0;
  var cruiseCats = Object.keys(CRUISE_LINES);
  function maybeCruiseSpeak(now) {
    var mode = talkMode();
    var cooldown = cruiseCooldownMs(mode);
    if (!isFinite(cooldown)) return;
    if (alertActive() || isSpeakingNow()) return;
    if (now - lastCruiseSpeakAt < cooldown) return;
    if (!(VF6.state && VF6.state.started)) return;
    var cat = nextLine('cruise:cat', cruiseCats);
    var line = nextLine('cruise:' + cat, CRUISE_LINES[cat]);
    if (!line) return;
    lastCruiseSpeakAt = now;
    steadyCruise.reset();
    if (VF6.speak) {
      VF6.speak(line, { priority: 1, mood: cat === 'quiz' ? 'curious' : 'happy' });
    }
  }
  function onGps(p) {
    if (!p || typeof p.speedKmh !== 'number') return;
    var now = Date.now();
    var res = speedReactor.update({ speedKmh: p.speedKmh, accuracy: p.accuracy, now: now });
    applySpeedReaction(res);
    var steady = steadyCruise.update({ speedKmh: res.speed, now: now });
    if (steady.ready) maybeCruiseSpeak(now);
  }

  /* ---------- 6) Đồng hồ full: nút tắt LỚN ở DƯỚI, luôn nhìn thấy ----------
     Nguyên nhân bản cũ mất nút trên iPhone: nút thoát được gắn vào
     <body>, trong khi Fullscreen API đưa riêng <section> đồng hồ vào
     toàn màn hình — phần tử ngoài section không được hiển thị.
     Bản này gắn nút VÀO TRONG màn đồng hồ, đặt ở dưới trên safe-area,
     và chỉ dùng lớp phủ trong app làm chính (iOS Safari/PWA không hỗ
     trợ Fullscreen API cho phần tử thường như desktop). */
  function clockFull62(on) {
    document.body.classList.toggle('v61-clock-full', !!on);
    document.body.classList.toggle('v62-clock-full', !!on);
    if (!on && document.fullscreenElement && document.exitFullscreen) {
      try { document.exitFullscreen(); } catch (_) {}
    }
    var exit = $('v62-clock-exit');
    if (exit) exit.hidden = !on;
  }
  function buildClockExit() {
    var scr = document.querySelector('[data-screen-id="flip"]');
    if (!scr) return;
    var old = $('v61-clock-exit');
    if (old) old.remove();
    if (!$('v62-clock-exit')) {
      var exit = document.createElement('button');
      exit.id = 'v62-clock-exit';
      exit.type = 'button';
      exit.hidden = true;
      exit.textContent = '✕ Thoát toàn màn hình';
      exit.setAttribute('aria-label', 'Thoát toàn màn hình đồng hồ');
      exit.addEventListener('click', function (ev) {
        ev.stopPropagation();
        clockFull62(false);
      });
      scr.appendChild(exit);
    }
    var fullBtn = $('v61-clock-full-btn');
    if (fullBtn && !fullBtn.dataset.v62) {
      fullBtn.dataset.v62 = '1';
      /* Chặn handler cũ (requestFullscreen trên section làm mất nút),
         thay bằng lớp phủ trong app + nút tắt ở dưới trong section. */
      fullBtn.addEventListener('click', function (ev) {
        ev.stopImmediatePropagation();
        ev.preventDefault();
        clockFull62(true);
      }, true);
    }
    document.addEventListener('fullscreenchange', function () {
      if (!document.fullscreenElement && document.body.classList.contains('v62-clock-full')) {
        /* Lớp phủ trong app vẫn giữ nguyên kèm nút tắt ở dưới. */
        var exit2 = $('v62-clock-exit');
        if (exit2) exit2.hidden = false;
      }
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && document.body.classList.contains('v62-clock-full')) {
        clockFull62(false);
      }
    });
  }

  /* ---------- 8) LED chữ ngang / dọc + tốc độ + màu ---------- */
  var ledPrefs = normalizeLedTextPrefs(readJSON(LS_LED, null));
  function applyLedPrefs() {
    ledPrefs = normalizeLedTextPrefs(ledPrefs);
    writeJSON(LS_LED, ledPrefs);
    var overlay = $('led-overlay');
    var text = $('led-marquee-text');
    if (overlay) {
      overlay.classList.toggle('v62-led-vertical', ledPrefs.dir === 'vertical');
      overlay.classList.toggle('v62-led-horizontal', ledPrefs.dir !== 'vertical');
      overlay.style.setProperty('--v62-led-color', ledColorValue(ledPrefs.color));
      overlay.style.setProperty('--v62-led-dur', ledDurationSec(ledPrefs) + 's');
    }
    if (text) {
      text.style.animationDuration = ledDurationSec(ledPrefs) + 's';
      text.style.color = ledColorValue(ledPrefs.color);
    }
    document.querySelectorAll('[data-v62-led-dir]').forEach(function (b) {
      var on = b.getAttribute('data-v62-led-dir') === ledPrefs.dir;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    document.querySelectorAll('[data-v62-led-color]').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-v62-led-color') === ledPrefs.color);
    });
    var speed = $('v62-led-speed');
    if (speed && Number(speed.value) !== ledPrefs.speed) speed.value = ledPrefs.speed;
    var speedLbl = $('v62-led-speed-label');
    if (speedLbl) speedLbl.textContent = 'Tốc độ chạy: ' + ledPrefs.speed + '/10';
    var preview = $('v62-led-preview-text');
    if (preview) {
      var input = $('led-text-input');
      preview.textContent = (input && input.value.trim()) || 'VF6 COPILOT';
      preview.style.color = ledColorValue(ledPrefs.color);
      preview.style.animationDuration = ledDurationSec(ledPrefs) + 's';
    }
    var previewBox = $('v62-led-preview');
    if (previewBox) previewBox.classList.toggle('vertical', ledPrefs.dir === 'vertical');
    if (VF6.bus) VF6.bus.emit('settings', {});
  }
  function buildLedTextControls() {
    var pane = $('v4-led-text-pane');
    if (!pane || $('v62-led-controls')) { applyLedPrefs(); return; }
    var box = document.createElement('div');
    box.id = 'v62-led-controls';
    box.className = 'card v62-led-controls';
    box.innerHTML =
      '<h2>Hướng &amp; kiểu chữ LED</h2>' +
      '<div class="v62-seg" role="group" aria-label="Hướng chữ LED">' +
      '<button type="button" data-v62-led-dir="horizontal">Chữ ngang →</button>' +
      '<button type="button" data-v62-led-dir="vertical">Chữ dọc ↓</button></div>' +
      '<div id="v62-led-preview" aria-label="Xem trước bảng LED"><span id="v62-led-preview-text">VF6 COPILOT</span></div>' +
      '<label class="v4-field-label" id="v62-led-speed-label" for="v62-led-speed">Tốc độ chạy</label>' +
      '<input id="v62-led-speed" type="range" min="1" max="10" step="1" value="' + ledPrefs.speed + '">' +
      '<p class="card-subtitle">Màu chữ LED</p>' +
      '<div class="v62-led-colors">' + LED_COLORS.map(function (c) {
        return '<button type="button" data-v62-led-color="' + c.id + '" ' +
          'style="--sw:' + c.value + '" aria-label="Màu ' + esc(c.label) + '">' + esc(c.label) + '</button>';
      }).join('') + '</div>' +
      '<p class="card-subtitle">Chữ dọc chạy từ dưới lên trên, đọc dọc theo màn hình — hợp khi đặt máy dọc trên taplo. ' +
      'Lịch sử chữ LED cũ vẫn giữ nguyên.</p>';
    pane.appendChild(box);
    box.querySelectorAll('[data-v62-led-dir]').forEach(function (b) {
      b.addEventListener('click', function () {
        ledPrefs.dir = b.getAttribute('data-v62-led-dir');
        applyLedPrefs();
        toast(ledPrefs.dir === 'vertical' ? 'LED chữ dọc: chữ chạy dọc màn hình.' : 'LED chữ ngang như cũ.');
      });
    });
    box.querySelectorAll('[data-v62-led-color]').forEach(function (b) {
      b.addEventListener('click', function () {
        ledPrefs.color = b.getAttribute('data-v62-led-color');
        applyLedPrefs();
      });
    });
    $('v62-led-speed').addEventListener('input', function () {
      ledPrefs.speed = Number(this.value) || 5;
      applyLedPrefs();
    });
    var input = $('led-text-input');
    if (input) input.addEventListener('input', applyLedPrefs);
    var openBtn = $('btn-led-fullscreen');
    if (openBtn) openBtn.addEventListener('click', function () {
      window.setTimeout(applyLedPrefs, 30);
    });
    var overlay = $('led-overlay');
    if (overlay && !$('v62-led-close-bottom')) {
      var close = document.createElement('button');
      close.id = 'v62-led-close-bottom';
      close.type = 'button';
      close.textContent = '✕ Đóng bảng LED';
      close.addEventListener('click', function (ev) {
        ev.stopPropagation();
        overlay.classList.remove('open');
      });
      overlay.appendChild(close);
    }
    applyLedPrefs();
  }

  /* ---------- 10) Lịch âm dạng tháng dưới “Chỉ số tham khảo” ---------- */
  var lunarCursor = null; /* {y, m} tháng dương đang xem */
  function renderLunarMonth() {
    var grid = $('v62-lunar-grid');
    var title = $('v62-lunar-title');
    var sub = $('v62-lunar-sub');
    if (!grid || !lunarCursor) return;
    var y = lunarCursor.y;
    var m = lunarCursor.m;
    var first = new Date(y, m - 1, 1);
    var daysInMonth = new Date(y, m, 0).getDate();
    var lead = (first.getDay() + 6) % 7; /* T2 = 0 */
    var today = new Date();
    var midLunar = solarToLunar(15, m, y);
    if (title) title.textContent = 'Lịch âm tháng ' + m + '/' + y;
    if (sub) {
      var tl = solarToLunar(today.getDate(), today.getMonth() + 1, today.getFullYear());
      sub.textContent = 'Tháng này chủ yếu là tháng ' + midLunar.month +
        (midLunar.leap ? ' nhuận' : '') + ' âm lịch, năm ' + midLunar.canChi +
        '. Hôm nay ' + today.getDate() + '/' + (today.getMonth() + 1) +
        ' dương lịch = ' + tl.day + '/' + tl.month + (tl.leap ? ' nhuận' : '') +
        ' âm lịch, năm ' + tl.canChi + '.';
    }
    var html = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map(function (d) {
      return '<span class="v62-lunar-dow">' + d + '</span>';
    }).join('');
    for (var i = 0; i < lead; i++) html += '<span class="v62-lunar-cell empty"></span>';
    for (var d = 1; d <= daysInMonth; d++) {
      var lu = solarToLunar(d, m, y);
      var isToday = d === today.getDate() && m === today.getMonth() + 1 && y === today.getFullYear();
      var dow = new Date(y, m - 1, d).getDay();
      var lunarText = lu.day === 1 ? ('1/' + lu.month + (lu.leap ? 'N' : '')) : String(lu.day);
      html += '<span class="v62-lunar-cell' + (isToday ? ' today' : '') +
        (dow === 0 ? ' sunday' : '') + (lu.day === 1 || lu.day === 15 ? ' special' : '') +
        '" title="' + d + '/' + m + '/' + y + ' = ' + lu.day + '/' + lu.month +
        (lu.leap ? ' nhuận' : '') + ' âm lịch, năm ' + lu.canChi + '">' +
        '<b>' + d + '</b><small>' + lunarText + '</small></span>';
    }
    grid.innerHTML = html;
  }
  function buildLunarCalendar() {
    if ($('v62-lunar-card')) { renderLunarMonth(); return; }
    var score = $('v4-score-luck');
    var anchorCard = score ? score.closest('.card') : null;
    if (!anchorCard) return;
    var now = new Date();
    lunarCursor = { y: now.getFullYear(), m: now.getMonth() + 1 };
    var card = document.createElement('div');
    card.className = 'card v62-lunar-card';
    card.id = 'v62-lunar-card';
    card.innerHTML =
      '<div class="v62-lunar-head"><h2 id="v62-lunar-title">Lịch âm</h2>' +
      '<div class="v62-lunar-nav">' +
      '<button type="button" id="v62-lunar-prev" aria-label="Tháng trước">‹ Trước</button>' +
      '<button type="button" id="v62-lunar-today">Hôm nay</button>' +
      '<button type="button" id="v62-lunar-next" aria-label="Tháng sau">Sau ›</button>' +
      '</div></div>' +
      '<p id="v62-lunar-sub" class="card-subtitle"></p>' +
      '<div id="v62-lunar-grid" class="v62-lunar-grid" aria-label="Lịch tháng dương kèm ngày âm"></div>' +
      '<p class="card-subtitle">Số lớn là ngày dương, số nhỏ bên dưới là ngày âm. ' +
      'Mùng 1 hiện dạng 1/tháng, ngày rằm và mùng 1 được làm nổi bật. ' +
      'Tính offline theo lịch âm Việt Nam (múi giờ UTC+7), không cần mạng.</p>';
    anchorCard.parentNode.insertBefore(card, anchorCard.nextSibling);
    function shift(delta) {
      var m = lunarCursor.m + delta;
      var y = lunarCursor.y;
      while (m < 1) { m += 12; y -= 1; }
      while (m > 12) { m -= 12; y += 1; }
      lunarCursor = { y: y, m: m };
      renderLunarMonth();
    }
    $('v62-lunar-prev').addEventListener('click', function () { shift(-1); });
    $('v62-lunar-next').addEventListener('click', function () { shift(1); });
    $('v62-lunar-today').addEventListener('click', function () {
      var n = new Date();
      lunarCursor = { y: n.getFullYear(), m: n.getMonth() + 1 };
      renderLunarMonth();
    });
    renderLunarMonth();
  }

  /* ---------- 7) Thông tin Não AI trong Cài đặt (số đo thật) ---------- */
  function countPack() {
    var pack = VF6.pack || {};
    var lines = 0;
    if (pack.lines) {
      Object.keys(pack.lines).forEach(function (k) {
        if (Array.isArray(pack.lines[k])) lines += pack.lines[k].length;
      });
    }
    var v62 = 0;
    Object.keys(LINES).forEach(function (k) { v62 += LINES[k].length; });
    Object.keys(CRUISE_LINES).forEach(function (k) { v62 += CRUISE_LINES[k].length; });
    return {
      packLines: lines,
      jokes: Array.isArray(pack.jokes) ? pack.jokes.length : 0,
      facts: Array.isArray(pack.facts) ? pack.facts.length : 0,
      quizzes: Array.isArray(pack.quizzes) ? pack.quizzes.length : 0,
      v62Lines: v62
    };
  }
  function buildBrainInfo() {
    var body = document.querySelector('#settings-sheet .sheet-body');
    if (!body) return;
    var old = $('v62-brain-group');
    if (old) old.remove(); /* đếm lại khi gói thoại offline nạp xong */
    var g = document.createElement('div');
    g.className = 'setting-group';
    g.id = 'v62-brain-group';
    var c = countPack();
    var lsBytes = 0;
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        var v = localStorage.getItem(k) || '';
        lsBytes += (String(k).length + v.length) * 2;
      }
    } catch (_) {}
    g.innerHTML =
      '<label>Não AI của Mochi lưu được bao nhiêu?</label>' +
      '<p class="setting-help">Gói thoại offline hiện có khoảng <b>' + c.packLines + ' câu thoại</b>, ' +
      c.jokes + ' chuyện cười, ' + c.facts + ' điều thú vị, ' + c.quizzes + ' câu đố; ' +
      'bản v6.2 bổ sung <b>' + c.v62Lines + ' câu mới</b> (nựng, khen, cảnh báo, nói khi tốc độ đều) ' +
      'với cơ chế xáo túi chống lặp. Toàn bộ kho câu chỉ vài chục KB.</p>' +
      '<p class="setting-help">Bộ nhớ cài đặt trên máy (localStorage) đang dùng khoảng ' +
      Math.max(1, Math.round(lsBytes / 1024)) + ' KB; giới hạn thực tế của Safari iOS thường quanh 5 MB ' +
      'cho mỗi trang web, nên kho câu còn chứa được hàng nghìn câu nữa. Hành trình và gói AI nạp thêm ' +
      'lưu ở IndexedDB theo dung lượng trống của máy. Cài đặt đồng bộ lên Google Sheet bị giới hạn ' +
      '45.000 ký tự mỗi lần lưu trong code Apps Script hiện tại.</p>' +
      '<p class="setting-help">Nên lưu thêm theo thứ tự giá trị: câu theo ngữ cảnh chuyến đi, ' +
      'nhắc bảo dưỡng/sạc theo quãng đường, địa danh và ẩm thực theo tỉnh thành, ' +
      'rồi mới tới kho chuyện cười lớn hơn. Khi tốc độ đều trong ±10 km/h khoảng 75 giây, ' +
      'Mochi sẽ thỉnh thoảng nói một câu vui tai (chế độ Auto vẫn im lặng).</p>' +
      '<p id="v62-brain-quota" class="v5-status" aria-live="polite"></p>';
    var versionGroup = $('v62-settings-version');
    if (versionGroup) body.insertBefore(g, versionGroup);
    else body.appendChild(g);
    if (navigator.storage && navigator.storage.estimate) {
      navigator.storage.estimate().then(function (est) {
        var el = $('v62-brain-quota');
        if (el && est && est.quota) {
          el.textContent = 'Trình duyệt báo hạn mức lưu trữ của app khoảng ' +
            Math.round(est.quota / 1048576) + ' MB, đang dùng khoảng ' +
            Math.round((est.usage || 0) / 1024) + ' KB (số ước lượng của Safari).';
        }
      }).catch(function () {});
    }
  }

  function init() {
    buildVersionFooter();
    polishBars();
    buildEcoToggle();
    buildClockExit();
    buildLedTextControls();
    buildLunarCalendar();
    buildBrainInfo();
    setTimeout(buildBrainInfo, 3000);
    tickBars();
    renderEcoToggle();
    if (VF6.bus) {
      VF6.bus.on('gps', onGps);
      VF6.bus.on('attention', function (ev) {
        attnState = (ev && ev.state) || 'off';
        attnLevel = Number(ev && ev.level) || 0;
        if (attnState === 'off') attnLevel = 0;
      });
      VF6.bus.on('pack', function () { buildBrainInfo(); });
    }
    window.setInterval(function () {
      tickBars();
      renderEcoToggle();
      polishBars();
    }, 700);
  }

  VF6.v62 = {
    version: VERSION, pure: PURE, lineFor: lineFor,
    clockFull: clockFull62, setEcoEnabled: setEcoEnabled,
    ledPrefs: function () { return Object.assign({}, ledPrefs); },
    renderLunarMonth: renderLunarMonth
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
