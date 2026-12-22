/**
 * gas/Code.gs
 * Google Apps Script Backend cho VF6 Copilot PWA
 * - doPost(e): Nhận dữ liệu hành trình từ PWA và lưu vào Google Sheet 'Trips';
 *              v4: saveUiConfig/getUiConfig; v5/v6: saveUserSettings/getUserSettings
 *              (cài đặt theo passcode đã băm SHA-256 phía client, server chỉ lưu hash)
 * - doGet(e): Trả gói dữ liệu AI mới qua Gemini 2.5 Flash (hoặc gói fallback nếu chưa cấu hình API key)
 */

const SPREADSHEET_ID = '1Od_KF4WNxkdnxO6YP2B3u6S-FWSUgpICucP1RhQBT2k';
const SHEET_NAME = 'Trips';
const HEADERS = [
  'ID',
  'Ngày giờ',
  'Quãng đường (km)',
  'Thời gian (phút)',
  'Tốc độ Max (km/h)',
  'Điểm êm ái',
  'Tọa độ đầu',
  'Tọa độ cuối'
];

/**
 * Helper trả về JSON chuẩn cho Web App
 */
function jsonResponse(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Mở đúng Google Sheet đã cấu hình theo SPREADSHEET_ID (fallback sang ActiveSpreadsheet)
 */
function getSpreadsheet() {
  try {
    if (SPREADSHEET_ID && SPREADSHEET_ID.trim() !== '') {
      return SpreadsheetApp.openById(SPREADSHEET_ID.trim());
    }
  } catch (err) {
    Logger.log('Không thể mở theo SPREADSHEET_ID, chuyển sang ActiveSpreadsheet: ' + err);
  }
  return SpreadsheetApp.getActiveSpreadsheet();
}

/**
 * Chạy hàm này 1 lần trong Apps Script để cấp quyền và khởi tạo ngay tab 'Trips'
 */
function setupSheet() {
  const sheet = getOrCreateTripsSheet();
  getOrCreateUiConfigSheet_();
  getOrCreateUserSettingsSheet_();
  Logger.log('Đã sẵn sàng Google Sheet: ' + sheet.getParent().getName() + ' -> Tab: ' + sheet.getName());
  return {
    ok: true,
    spreadsheetName: sheet.getParent().getName(),
    sheetName: sheet.getName(),
    rows: sheet.getLastRow()
  };
}

/**
 * Lấy hoặc khởi tạo sheet 'Trips' với dòng tiêu đề chuẩn
 */
function getOrCreateTripsSheet() {
  const ss = getSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);

  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }

  // Nếu sheet trống, ghi dòng header và định dạng cơ bản
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    const headerRange = sheet.getRange(1, 1, 1, HEADERS.length);
    headerRange.setFontWeight('bold');
    headerRange.setBackground('#0f172a');
    headerRange.setFontColor('#ffffff');
    sheet.setFrozenRows(1);
  }

  return sheet;
}

/* ============================================================
   v4 — Cấu hình UI (thứ tự màn hình, yêu thích) trên Google Sheet
   Passcode được xác thực phía Apps Script bằng hash (không lưu dạng rõ).
   Lưu ý: đây vẫn chỉ là khóa setup cho app cá nhân, không thay thế
   phân quyền Google Sheet/Apps Script.
   ============================================================ */
const UI_CONFIG_SHEET_NAME = 'UIConfig';
const UI_SCREEN_IDS = ['mochi', 'trip', 'chill', 'today', 'led', 'flip'];
const LEGACY_SCREEN_MAP = { daily: 'today', horoscope: 'today' };
const ADMIN_CODE_HASH = '5f15730b083f82d6';

function hashAdminCode_(code) {
  const str = 'vf6-admin-v4:' + String(code == null ? '' : code);
  let h1 = 0xdeadbeef ^ 0x9e3779b9;
  let h2 = 0x41c6ce57 ^ 0x9e3779b9;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const hex = function (n) { return ('00000000' + (n >>> 0).toString(16)).slice(-8); };
  return hex(h2) + hex(h1);
}

function isAdminPasscode_(code) {
  return typeof code === 'string' && code.length > 0 && hashAdminCode_(code) === ADMIN_CODE_HASH;
}

function getOrCreateUiConfigSheet_() {
  const ss = getSpreadsheet();
  let sheet = ss.getSheetByName(UI_CONFIG_SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(UI_CONFIG_SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(['Key', 'Value', 'UpdatedAt']);
    const headerRange = sheet.getRange(1, 1, 1, 3);
    headerRange.setFontWeight('bold');
    headerRange.setBackground('#0f172a');
    headerRange.setFontColor('#ffffff');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function normalizeUiConfig_(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const order = [];
  (Array.isArray(src.order) ? src.order : []).forEach(function (rawId) {
    const id = LEGACY_SCREEN_MAP[rawId] || rawId;
    if (UI_SCREEN_IDS.indexOf(id) >= 0 && order.indexOf(id) === -1) order.push(id);
  });
  UI_SCREEN_IDS.forEach(function (id) { if (order.indexOf(id) === -1) order.push(id); });
  const favorites = [];
  (Array.isArray(src.favorites) ? src.favorites : []).forEach(function (rawId) {
    const id = LEGACY_SCREEN_MAP[rawId] || rawId;
    if (UI_SCREEN_IDS.indexOf(id) >= 0 && favorites.indexOf(id) === -1) favorites.push(id);
  });
  return {
    order: order,
    favorites: favorites,
    updatedAt: typeof src.updatedAt === 'string' && src.updatedAt ? src.updatedAt : new Date().toISOString()
  };
}

function saveUiConfig_(config) {
  const clean = normalizeUiConfig_(config);
  const sheet = getOrCreateUiConfigSheet_();
  const rows = [
    ['order', JSON.stringify(clean.order), clean.updatedAt],
    ['favorites', JSON.stringify(clean.favorites), clean.updatedAt],
    ['updatedAt', clean.updatedAt, clean.updatedAt],
    ['version', '6.0.0', clean.updatedAt]
  ];
  // Ghi đè 4 dòng cấu hình ngay dưới header, giữ sheet gọn và dễ đọc
  sheet.getRange(2, 1, rows.length, 3).setValues(rows);
  return clean;
}

function readUiConfig_() {
  const sheet = getOrCreateUiConfigSheet_();
  if (sheet.getLastRow() < 2) return null;
  const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getValues();
  const map = {};
  values.forEach(function (row) { if (row[0]) map[String(row[0])] = String(row[1] || ''); });
  if (!map.order && !map.favorites) return null;
  let order = [];
  let favorites = [];
  try { order = JSON.parse(map.order || '[]'); } catch (e) { order = []; }
  try { favorites = JSON.parse(map.favorites || '[]'); } catch (e) { favorites = []; }
  return normalizeUiConfig_({ order: order, favorites: favorites, updatedAt: map.updatedAt || '' });
}

/* ============================================================
   v5 — Cài đặt người dùng theo passcode (đã băm SHA-256 ở client)
   - Client gửi passcodeHash (64 hex), KHÔNG gửi passcode gốc.
   - Sheet UserSettings chỉ lưu SHA-256(passcodeHash) làm khóa + JSON cài đặt,
     nên đọc được Sheet cũng không dùng lại trực tiếp khóa đó để gọi API.
   - Giới hạn: passcode ngắn vẫn yếu — bản băm bị chặn bắt trên đường truyền
     vẫn dùng lại được, và khóa lưu trên Sheet vẫn có thể bị dò ngược offline
     nếu passcode ngắn. Đây là khóa tiện ích cá nhân, không thay thế tài khoản.
   ============================================================ */
const USER_SETTINGS_SHEET_NAME = 'UserSettings';
const USER_SETTINGS_MAX_CHARS = 45000;

function getOrCreateUserSettingsSheet_() {
  const ss = getSpreadsheet();
  let sheet = ss.getSheetByName(USER_SETTINGS_SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(USER_SETTINGS_SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(['SettingsKeyHash', 'SettingsJSON', 'UpdatedAt', 'Version']);
    const headerRange = sheet.getRange(1, 1, 1, 4);
    headerRange.setFontWeight('bold');
    headerRange.setBackground('#0f172a');
    headerRange.setFontColor('#ffffff');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function isValidPasscodeHash_(hash) {
  return typeof hash === 'string' && /^[a-f0-9]{64}$/.test(hash);
}

/* Khóa lưu trên Sheet = SHA-256 của bản băm client gửi lên (hash của hash),
   để giá trị đọc được từ Sheet không dùng lại trực tiếp làm thông tin xác thực. */
function userSettingsStorageKey_(passcodeHash) {
  const bytes = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256, passcodeHash, Utilities.Charset.UTF_8);
  return bytes.map(function (b) {
    return ('0' + (b & 0xff).toString(16)).slice(-2);
  }).join('');
}

function findUserSettingsRow_(sheet, hash) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return -1;
  const hashes = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  for (let i = 0; i < hashes.length; i++) {
    if (String(hashes[i][0]) === hash) return i + 2;
  }
  return -1;
}

function saveUserSettings_(hash, settings) {
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) {
    return { ok: false, error: 'Dữ liệu cài đặt không hợp lệ' };
  }
  const json = JSON.stringify(settings);
  if (json.length > USER_SETTINGS_MAX_CHARS) {
    return { ok: false, error: 'Cài đặt quá lớn để lưu (' + json.length + ' ký tự)' };
  }
  const sheet = getOrCreateUserSettingsSheet_();
  const updatedAt = new Date().toISOString();
  const storageKey = userSettingsStorageKey_(hash);
  const row = findUserSettingsRow_(sheet, storageKey);
  const values = [[storageKey, json, updatedAt, '5.0.0']];
  if (row > 0) sheet.getRange(row, 1, 1, 4).setValues(values);
  else sheet.appendRow(values[0]);
  return { ok: true, updatedAt: updatedAt };
}

function readUserSettings_(hash) {
  const sheet = getOrCreateUserSettingsSheet_();
  const row = findUserSettingsRow_(sheet, userSettingsStorageKey_(hash));
  if (row < 0) return null;
  const values = sheet.getRange(row, 1, 1, 4).getValues()[0];
  let settings = null;
  try { settings = JSON.parse(String(values[1] || '')); } catch (e) { settings = null; }
  if (!settings || typeof settings !== 'object') return null;
  return { settings: settings, updatedAt: String(values[2] || '') };
}

/**
 * Xử lý POST từ PWA: Ghi log chuyến đi vào Google Sheets
 */
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    // Chờ tối đa 10 giây nếu có nhiều request đồng thời
    lock.waitLock(10000);

    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse({ ok: false, error: 'Empty POST body' });
    }

    const body = JSON.parse(e.postData.contents);

    // v5: cài đặt người dùng theo passcode đã băm SHA-256 phía client
    if (body && (body.action === 'saveUserSettings' || body.action === 'getUserSettings')) {
      if (!isValidPasscodeHash_(body.passcodeHash)) {
        return jsonResponse({ ok: false, error: 'Thiếu bản băm passcode hợp lệ' });
      }
      if (body.action === 'saveUserSettings') {
        return jsonResponse(saveUserSettings_(body.passcodeHash, body.settings));
      }
      const found = readUserSettings_(body.passcodeHash);
      if (!found) {
        return jsonResponse({ ok: false, error: 'Chưa có cài đặt nào lưu cho passcode này. Hãy bấm “Lưu cài đặt lên máy chủ” trước.' });
      }
      return jsonResponse({ ok: true, settings: found.settings, updatedAt: found.updatedAt });
    }

    // Cấu hình UI: v5 nhận passcodeHash, vẫn tương thích passcode cũ của v4
    if (body && (body.action === 'saveUiConfig' || body.action === 'getUiConfig')) {
      const adminOk = (typeof body.passcodeHash === 'string' && body.passcodeHash === ADMIN_CODE_HASH) ||
        isAdminPasscode_(body.passcode);
      if (!adminOk) {
        return jsonResponse({ ok: false, error: 'Passcode Admin không đúng' });
      }
      if (body.action === 'saveUiConfig') {
        const saved = saveUiConfig_(body.config);
        return jsonResponse({ ok: true, config: saved });
      }
      const config = readUiConfig_();
      if (!config) return jsonResponse({ ok: false, error: 'Sheet chưa có cấu hình UI nào. Hãy đẩy cấu hình lên trước.' });
      return jsonResponse({ ok: true, config: config });
    }

    const trip = body.trip ? body.trip : body;

    if (!trip || !trip.id) {
      return jsonResponse({ ok: false, error: 'Thiếu dữ liệu chuyến đi hợp lệ' });
    }

    const sheet = getOrCreateTripsSheet();

    // Kiểm tra chống trùng lặp ID nếu client gửi lại do mạng chập chờn
    const lastRow = sheet.getLastRow();
    if (lastRow > 1) {
      const existingIds = sheet.getRange(2, 1, lastRow - 1, 1).getValues().flat();
      if (existingIds.indexOf(String(trip.id)) !== -1) {
        return jsonResponse({ ok: true, duplicate: true, id: trip.id });
      }
    }

    const formattedDate = trip.dateStr || Utilities.formatDate(
      new Date(trip.timestamp || Date.now()),
      Session.getScriptTimeZone() || 'Asia/Ho_Chi_Minh',
      'dd/MM/yyyy HH:mm'
    );

    const row = [
      String(trip.id),
      formattedDate,
      Number(trip.distanceKm || 0),
      Number(trip.durationMin || 0),
      Number(trip.maxSpeedKmh || 0),
      Number(trip.smoothnessScore || 100),
      String(trip.startCoords || ''),
      String(trip.endCoords || '')
    ];

    sheet.appendRow(row);

    return jsonResponse({ ok: true, id: trip.id });
  } catch (err) {
    return jsonResponse({
      ok: false,
      error: err && err.message ? err.message : String(err)
    });
  } finally {
    lock.releaseLock();
  }
}

/**
 * Xử lý GET từ PWA:
 * - ?action=prefetch -> Gọi Gemini 2.5 Flash sinh gói dữ liệu offline-pack mới
 */
function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) ? String(e.parameter.action) : '';

  if (action === 'prefetch') {
    const apiKey = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');
    if (apiKey && apiKey.trim() !== '') {
      try {
        const aiPack = generatePackWithGemini(apiKey.trim());
        if (aiPack) {
          return jsonResponse(aiPack);
        }
      } catch (err) {
        Logger.log('Gemini API error, falling back to default pack: ' + err);
      }
    }
    // Trả gói fallback nếu chưa cấu hình API key hoặc gọi Gemini lỗi
    return jsonResponse(getFallbackOfflinePack());
  }

  if (action === 'news') {
    return jsonResponse(fetchNewsRss_(e.parameter.sources));
  }

  if (action === 'ping') {
    const sheet = getOrCreateTripsSheet();
    return jsonResponse({
      ok: true,
      service: 'VF6 Copilot GAS Backend',
      spreadsheetId: SPREADSHEET_ID,
      sheetName: SHEET_NAME,
      totalTrips: Math.max(0, sheet.getLastRow() - 1)
    });
  }

  return jsonResponse({
    ok: true,
    service: 'VF6 Copilot GAS Backend',
    spreadsheetId: SPREADSHEET_ID,
    endpoints: ['GET ?action=ping', 'GET ?action=prefetch', 'GET ?action=news (v6.3 RSS proxy allowlist)', 'POST JSON trip', 'POST saveUiConfig/getUiConfig', 'POST saveUserSettings/getUserSettings (v5, passcodeHash SHA-256)']
  });
}

/**
 * v6.3 Đọc Báo: proxy RSS qua Apps Script vì RSS thường chặn CORS từ
 * GitHub Pages. ALLOWLIST cố định đúng 4 nguồn, KHÔNG nhận URL tùy ý
 * từ client (chống SSRF). Chỉ trả title/description/link/pubDate/source,
 * không cào toàn văn. Cache 30 phút bằng CacheService.
 */
var NEWS_RSS_SOURCES_ = {
  'tuoitre-home': { name: 'Tuổi Trẻ', url: 'https://tuoitre.vn/home.rss' },
  'tuoitre-suckhoe': { name: 'Tuổi Trẻ Sức khỏe', url: 'https://tuoitre.vn/suc-khoe.rss' },
  'vnexpress-xemnhieu': { name: 'VnExpress Xem nhiều', url: 'https://vnexpress.net/rss/tin-xem-nhieu.rss' },
  'vnexpress-spotlight': { name: 'VnExpress Spotlight', url: 'https://vnexpress.net/rss/spotlight.rss' }
};

function stripHtmlGas_(s) {
  return String(s || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'").replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, function (_, n) { return String.fromCharCode(Number(n)); })
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ').trim();
}

function rssTagText_(block, tag) {
  var re = new RegExp('<' + tag + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + tag + '>', 'i');
  var m = String(block).match(re);
  return m ? stripHtmlGas_(m[1]) : '';
}

function fetchNewsRss_(sourcesParam) {
  var wanted = String(sourcesParam || '').split(',')
    .map(function (s) { return s.trim(); })
    .filter(function (s) { return NEWS_RSS_SOURCES_.hasOwnProperty(s); });
  if (!wanted.length) wanted = Object.keys(NEWS_RSS_SOURCES_);
  var cache = CacheService.getScriptCache();
  var cacheKey = 'vf6_news_' + wanted.slice().sort().join('_');
  var cached = cache.get(cacheKey);
  if (cached) {
    try {
      var parsed = JSON.parse(cached);
      parsed.cached = true;
      return parsed;
    } catch (e) {}
  }
  var items = [];
  var errors = [];
  wanted.forEach(function (id) {
    var src = NEWS_RSS_SOURCES_[id];
    try {
      var resp = UrlFetchApp.fetch(src.url, {
        muteHttpExceptions: true,
        followRedirects: true,
        headers: { 'User-Agent': 'VF6Copilot/6.3 (+RSS reader)' }
      });
      if (resp.getResponseCode() !== 200) {
        errors.push(id + ':HTTP' + resp.getResponseCode());
        return;
      }
      var xml = resp.getContentText('UTF-8');
      var blocks = xml.match(/<item(?:\s[^>]*)?>[\s\S]*?<\/item>/gi) || [];
      blocks.slice(0, 30).forEach(function (b) {
        var title = rssTagText_(b, 'title');
        var desc = rssTagText_(b, 'description');
        if (!title && !desc) return;
        items.push({
          title: title,
          description: desc,
          link: rssTagText_(b, 'link'),
          pubDate: rssTagText_(b, 'pubDate'),
          source: src.name,
          sourceId: id
        });
      });
    } catch (err) {
      errors.push(id + ':' + String(err && err.message ? err.message : err));
    }
  });
  var out = {
    ok: items.length > 0,
    action: 'news',
    fetchedAt: new Date().toISOString(),
    items: items,
    errors: errors
  };
  if (items.length) {
    try { cache.put(cacheKey, JSON.stringify(out), 1800); } catch (e) {}
  }
  return out;
}

/**
 * Gọi Gemini 2.5 Flash API sinh gói nội dung lái xe hàng ngày đúng schema v2 của offline-pack.json
 */
function generatePackWithGemini(apiKey) {
  const todayStr = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  const url = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=' + encodeURIComponent(apiKey);

  const promptText = [
    'Bạn là trợ lý mascot Mochi kháu khỉnh, tinh nghịch, vui vẻ trên ô tô điện VinFast VF6 tại Việt Nam.',
    'Hôm nay là ngày ' + todayStr + '. Hãy tạo gói dữ liệu đồng hành lái xe bằng tiếng Việt tự nhiên, dí dỏm, văn minh, câu NGẮN (< 18 từ, dễ đọc bằng giọng nói TTS, KHÔNG dùng emoji). Xưng Mochi, gọi bác tài.',
    'Trả về DUY NHẤT một JSON object hợp lệ theo đúng cấu trúc v2 sau:',
    '{',
    '  "version": "ai-' + todayStr + '",',
    '  "date": "' + todayStr + '",',
    '  "lines": {',
    '    "start": ["5 câu chào khởi hành"],',
    '    "brake": ["5 câu phản ứng khi phanh gấp"],',
    '    "turn": ["5 câu khi ôm cua"],',
    '    "overspeed": ["5 câu nhắc quá tốc độ"],',
    '    "redlight": ["5 câu trêu nhẹ khi dừng đèn đỏ lâu"],',
    '    "idle": ["6 câu trò chuyện vui vu vơ"],',
    '    "pet": ["6 câu đáng yêu khi được chạm nựng"],',
    '    "antisleep": ["6 câu đánh thức tỉnh táo, rủ hít thở/nhún vai"],',
    '    "distracted": ["6 câu nhắc nhìn đường nhẹ nhàng tinh nghịch"],',
    '    "distracted2": ["5 câu nhắc lần 2 kiểu giả vờ dỗi đáng yêu"],',
    '    "drowsy": ["5 câu nhắc dứt khoát khi buồn ngủ, khuyên dừng nghỉ"],',
    '    "yawn": ["4 câu khi phát hiện ngáp"],',
    '    "noface": ["4 câu khi không thấy mặt tài xế"],',
    '    "focusBack": ["5 câu khen khi tập trung nhìn đường lại"],',
    '    "longDrive": ["4 câu nhắc nghỉ khi lái liên tục 1 giờ"],',
    '    "night": ["4 câu đồng hành lái xe ban đêm"],',
    '    "stop": ["4 câu khi xe dừng hẳn"]',
    '  },',
    '  "jokes": ["15 câu chuyện cười cực ngắn 1-2 câu về xe điện, lái xe, cuộc sống"],',
    '  "facts": ["12 kiến thức thú vị ngắn về xe điện, giao thông, giấc ngủ, Việt Nam"],',
    '  "quizzes": [',
    '    { "q": "Câu đố vui/đố mẹo ngắn?", "a": "Đáp án A ngắn", "b": "Đáp án B ngắn", "correct": "a", "explain": "Giải thích hài hước 1 câu" }',
    '  ],',
    '  "horoscopes": [',
    '    { "title": "Thứ Hai - ...", "advice": "Lời khuyên lái xe vui", "luckyNumber": "18", "mood": "Hứng khởi" }',
    '  ]',
    '}',
    'Lưu ý: quizzes đúng 12 câu (correct phân bố đều a và b); horoscopes đúng 7 phần tử mảng từ Thứ Hai (0) đến Chủ Nhật (6).'
  ].join('\n');

  const payload = {
    contents: [{ parts: [{ text: promptText }] }],
    generationConfig: {
      temperature: 1.0,
      responseMimeType: 'application/json'
    }
  };

  const options = {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  };

  const res = UrlFetchApp.fetch(url, options);
  if (res.getResponseCode() !== 200) {
    throw new Error('Gemini HTTP ' + res.getResponseCode() + ': ' + res.getContentText());
  }

  const json = JSON.parse(res.getContentText());
  const rawText = json.candidates &&
    json.candidates[0] &&
    json.candidates[0].content &&
    json.candidates[0].content.parts &&
    json.candidates[0].content.parts[0] &&
    json.candidates[0].content.parts[0].text;

  if (!rawText) return null;

  const cleanedText = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
  const parsed = JSON.parse(cleanedText);

  if (!parsed || !parsed.lines || !Array.isArray(parsed.jokes) || !Array.isArray(parsed.quizzes)) {
    return null;
  }

  parsed.version = 'ai-' + todayStr;
  parsed.date = todayStr;
  return parsed;
}

/**
 * Gói dữ liệu dự phòng chuẩn schema v2 để PWA chạy ngay lập tức khi chưa gắn GEMINI_API_KEY
 */
function getFallbackOfflinePack() {
  const todayStr = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  return {
    version: 'gas-fallback-2.0',
    date: todayStr,
    lines: {
      start: [
        'Mochi sẵn sàng rồi bác tài ơi! Chúc bác tài thượng lộ bình an!',
        'Động cơ điện VF6 êm ru, Mochi ngồi gọn trên taplo rồi nè!',
        'Pin đầy, tinh thần phơi phới! Mochi đồng hành cùng bác tài nhé!'
      ],
      brake: [
        'Ối giời ơi! Mochi suýt bay khỏi taplo rồi bác tài ơi!',
        'Phanh gấp thế bác tài, Mochi dính sát kính lái luôn nè!',
        'Phản xạ nhanh lắm bác tài, nhớ giữ khoảng cách thêm chút nha!'
      ],
      turn: [
        'Woa, ôm cua mượt như phim luôn bác tài ơi!',
        'Nghiêng người theo cua nè, Mochi như đang chơi tàu lượn!',
        'Tay lái lụa quá nha bác tài, nhưng ôm cua vừa tốc thôi nhé!'
      ],
      overspeed: [
        'Bác tài ơi, vượt giới hạn tốc độ rồi! Nhẹ chân ga nào!',
        'Chậm lại chút bác tài ơi, Mochi sợ camera phạt nguội lắm!',
        'Xe điện chạy êm nên dễ quá tốc lắm, bác tài liếc đồng hồ nha!'
      ],
      redlight: [
        'Đèn đỏ lâu ghê bác tài, tranh thủ xoay cổ cho đỡ mỏi nha!',
        'Dừng đèn đỏ tí nè, Mochi đứng gác cho bác tài thở sâu một cái!',
        'Đèn đỏ còn dài, bác tài nhấp ngụm nước cho tỉnh táo nhé!'
      ],
      idle: [
        'Đường hôm nay dễ chịu ghê bác tài nhỉ, Mochi thấy vui quá!',
        'Hôm nay bác tài lái êm ghê, Mochi chấm mười điểm thanh lịch!',
        'Chạm nhẹ vào mặt Mochi là Mochi cười tít mắt cho bác tài xem!'
      ],
      pet: [
        'Hí hí, nhột quá bác tài ơi! Nựng nữa đi Mochi thích lắm!',
        'Aaa dễ thương quá! Cộng cho bác tài thêm hai điểm tình cảm!',
        'Chạm nhẹ cái là Mochi nạp đầy năng lượng liền, cảm ơn bác tài!'
      ],
      antisleep: [
        'Bác tài ơi, hít một hơi thật sâu rồi thở mạnh ra cùng Mochi nào!',
        'Tỉnh táo lên bác tài! Nhún vai ba cái cho máu lưu thông liền nè!',
        'Đừng để cơn buồn ngủ thắng nha bác tài, nhấp một ngụm nước mát nào!'
      ],
      distracted: [
        'Ê ê bác tài ơi, đường ở phía trước cơ mà!',
        'Mochi đẹp mấy cũng đừng ngắm lúc đang chạy nha bác tài!',
        'Nhìn đường phía trước đi bác tài ơi, Mochi thấy hết đó nha!'
      ],
      distracted2: [
        'Lại lơ là nữa rồi bác tài ơi! Mochi giận dỗi bây giờ đó nha!',
        'Mochi nhắc lần hai rồi đó! Nhìn thẳng đường ngay đi bác tài!',
        'Bác tài ơi, một giây lơ là là đi cả chục mét rồi, tập trung nhé!'
      ],
      drowsy: [
        'Bác tài ơi! Tỉnh lại ngay nào! Mochi thấy mắt bác đang díp lại rồi!',
        'Cảnh báo buồn ngủ! Bác tài hãy tìm chỗ an toàn tấp vào nghỉ ngơi ngay!',
        'Mochi thấy bác tài nhắm mắt lâu rồi! Tìm trạm dừng nghỉ gần nhất ngay nha!'
      ],
      yawn: [
        'Á à, Mochi thấy bác tài vừa ngáp một cái rõ to nha!',
        'Ngáp rồi là bắt đầu mỏi rồi đó bác tài, uống ngụm nước đi nào!',
        'Một cái ngáp báo hiệu cần nạp oxy rồi, hít thở sâu nha bác tài!'
      ],
      noface: [
        'Bác tài trốn đâu rồi? Mochi không thấy mặt bác trên camera nè!',
        'Mochi mất dấu bác tài rồi, chỉnh lại tư thế ngồi cho đúng nhé!',
        'Không thấy mặt bác tài rồi, nhớ đừng cúi xuống lâu khi xe đang chạy!'
      ],
      focusBack: [
        'Giỏi lắm bác tài ơi! Tập trung thế này Mochi mới yên tâm nè!',
        'Hoan hô bác tài đã quay lại nhìn đường, cộng một điểm ngoan nha!',
        'Tập trung tuyệt vời! Mochi lại cười tươi với bác tài rồi đây!'
      ],
      longDrive: [
        'Bác tài đã lái liên tục một tiếng rồi đó, nghỉ giải lao chút nha!',
        'Một giờ cầm lái rồi bác tài ơi, duỗi chân tay vài phút cho khỏe nhé!',
        'Cả xe và người đều cần nghỉ xíu sau một tiếng chạy, bác tài chú ý nha!'
      ],
      night: [
        'Lái xe ban đêm mắt dễ mỏi, Mochi thức cùng bác tài suốt chặng nha!',
        'Đêm yên tĩnh quá, bật nhạc nhẹ và giữ tốc độ vừa phải nha bác tài!',
        'Mochi bật chế độ canh đêm đây, bác tài cứ yên tâm có bạn đồng hành!'
      ],
      stop: [
        'Xe dừng hẳn rồi bác tài ơi, nhớ kiểm tra về số P và phanh tay nhé!',
        'Tới nơi an toàn rồi! Mochi cảm ơn bác tài vì chuyến đi êm ái!',
        'Dừng xe gọn gàng quá bác tài, nhớ bấm lưu vị trí đỗ ở màn bốn nha!'
      ]
    },
    jokes: [
      'Tại sao xe điện luôn giữ bình tĩnh khi tắc đường? Vì nó không bao giờ bị nóng máy như xe xăng!',
      'Bác tài biết điểm giống nhau giữa ví tiền cuối tháng và pin xe một phần trăm không? Cả hai đều khiến tim đập nhanh!',
      'Thứ gì càng chạy nhanh thì càng mau hết, nhưng ai cũng thích đầy ắp? Đó là phần trăm pin xe điện đó bác tài!',
      'Tại sao gương chiếu hậu nhỏ hơn kính lái? Vì quá khứ chỉ cần liếc qua, còn tương lai phải nhìn thật rộng!',
      'Khi bạn vừa rửa xe bóng loáng thì chuyện gì chắc chắn xảy ra? Ông trời bỗng nhiên tặng ngay một cơn mưa rào!',
      'Bác tài biết khi nào một phút dài bằng một tiếng không? Là khi đứng chờ đèn đỏ chín mươi chín giây giữa trưa nắng!'
    ],
    facts: [
      'Ô tô điện có trọng tâm rất thấp nhờ bộ pin đặt dưới sàn, giúp xe vào cua ổn định hơn.',
      'Phanh tái sinh biến động năng khi giảm tốc thành điện năng nạp ngược lại vào pin.',
      'Một giấc ngủ ngắn mười lăm phút tại trạm dừng nghỉ giúp phục hồi sự tỉnh táo rất hiệu quả.',
      'Giữ điều hòa mát nhẹ khoảng hai mươi ba đến hai mươi bốn độ giúp tài xế tập trung hơn.',
      'Cơ thể mất nước dù chỉ hai phần trăm cũng làm giảm tốc độ phản xạ khi cầm lái.',
      'Giữ khoảng cách an toàn theo quy tắc ba giây giúp tránh hầu hết va chạm bất ngờ.'
    ],
    quizzes: [
      { q: 'Xe điện sử dụng loại phanh nào giúp sạc ngược lại cho pin khi giảm tốc?', a: 'Phanh tái sinh', b: 'Phanh tang trống', correct: 'a', explain: 'Phanh tái sinh biến động năng thành điện năng nạp lại vào pin!' },
      { q: 'Tháng nào trong năm có hai mươi tám ngày?', a: 'Chỉ tháng Hai', b: 'Cả mười hai tháng', correct: 'b', explain: 'Tháng nào chẳng có ít nhất hai mươi tám ngày bác tài ơi!' },
      { q: 'Con gì đầu dê mình ốc?', a: 'Con dốc', b: 'Con ốc sên', correct: 'a', explain: 'Đầu chữ Dê ghép với vần Ốc là con dốc đó!' },
      { q: 'Khi gặp biển tròn viền đỏ nền trắng có số sáu mươi nghĩa là gì?', a: 'Tốc độ tối thiểu', b: 'Tốc độ tối đa', correct: 'b', explain: 'Biển tròn viền đỏ là biển cấm, không được chạy quá sáu mươi!' },
      { q: 'Cái gì bạn càng lấy đi thì nó lại càng to ra?', a: 'Cái hố', b: 'Cục pin', correct: 'a', explain: 'Đào đất lấy đi càng nhiều thì cái hố càng to bác tài ơi!' },
      { q: 'Điểm mù lớn nhất của xe ô tô nằm ở đâu?', a: 'Ngay trước kính lái', b: 'Hai góc chéo phía sau thân xe', correct: 'b', explain: 'Gương chiếu hậu khó quét hết hai góc chéo sau nên chuyển làn nhớ quan sát kỹ nhé!' }
    ],
    horoscopes: [
      { title: 'Thứ Hai - Khởi Đầu Hanh Thông', advice: 'Khởi đầu tuần mới thư thái, giữ đều ga và nghe nhạc nhẹ.', luckyNumber: '18', mood: 'Hứng khởi' },
      { title: 'Thứ Ba - Vững Tay Lái', advice: 'Trực giác lái xe hôm nay rất nhạy bén, ưu tiên lộ trình thoáng.', luckyNumber: '26', mood: 'Tập trung' },
      { title: 'Thứ Tư - Nhịp Điệu Êm Ái', advice: 'Một ly cà phê sáng và chuyến đi êm ru sẽ mang lại nhiều tin vui.', luckyNumber: '35', mood: 'Thư thái' },
      { title: 'Thứ Năm - Năng Lượng Dồi Dào', advice: 'Dễ gặp nhiều đèn xanh bất ngờ, nhớ kiểm tra pin và áp suất lốp.', luckyNumber: '42', mood: 'Tự tin' },
      { title: 'Thứ Sáu - Sẵn Sàng Cuối Tuần', advice: 'Đường chiều đông hơn thường lệ, bật chế độ Chill cùng Mochi cho nhẹ tênh.', luckyNumber: '59', mood: 'Phấn chấn' },
      { title: 'Thứ Bảy - Hành Trình Khám Phá', advice: 'Ngày tuyệt vời cho chuyến đi chơi xa cùng gia đình trên chiếc VF6.', luckyNumber: '77', mood: 'Vui vẻ' },
      { title: 'Chủ Nhật - Nạp Đầy Năng Lượng', advice: 'Nghỉ ngơi, sạc đầy pin cho cả xe và mình để sẵn sàng tuần mới.', luckyNumber: '88', mood: 'Bình yên' }
    ]
  };
}
