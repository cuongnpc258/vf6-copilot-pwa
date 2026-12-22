/**
 * gas/Code.gs
 * Google Apps Script Backend cho VF6 Copilot PWA
 * - doPost(e): Nhận dữ liệu hành trình từ PWA và lưu vào Google Sheet 'Trips'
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
    endpoints: ['GET ?action=ping', 'GET ?action=prefetch', 'POST JSON trip']
  });
}

/**
 * Gọi Gemini 2.5 Flash API sinh gói nội dung lái xe hàng ngày đúng schema offline-pack.json
 */
function generatePackWithGemini(apiKey) {
  const todayStr = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  const url = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=' + encodeURIComponent(apiKey);

  const promptText = [
    'Bạn là trợ lý AI thông minh, hài hước trên ô tô điện VinFast VF6 tại Việt Nam.',
    'Hôm nay là ngày ' + todayStr + '. Hãy tạo một gói dữ liệu giải trí & đồng hành lái xe bằng tiếng Việt tự nhiên, dí dỏm, văn minh.',
    'Trả về DUY NHẤT một JSON object hợp lệ (không bọc markdown ```json) theo đúng cấu trúc sau:',
    '{',
    '  "version": "' + todayStr + '",',
    '  "generatedAt": "' + new Date().toISOString() + '",',
    '  "source": "gemini-2.5-flash",',
    '  "lines": {',
    '    "greeting": ["5 câu chào buổi sáng / khởi hành vui vẻ trên xe điện VF6"],',
    '    "driving": ["5 câu nhắc nhở giữ khoảng cách, chạy êm ái, tiết kiệm pin"],',
    '    "night": ["4 câu động viên lái xe ban đêm tỉnh táo"],',
    '    "charging": ["4 câu vui khi đang cắm sạc pin"] ',
    '  },',
    '  "quizzes": [',
    '    // Đúng 15 câu đố vui mẹo / kiến thức giao thông / văn hóa Việt Nam 2 lựa chọn để chống buồn ngủ khi lái xe:',
    '    { "q": "Câu hỏi ngắn gọn dễ nghe qua loa?", "options": ["Lựa chọn A", "Lựa chọn B"], "answer": 0, "explain": "Giải thích ngắn 1 câu hài hước" }',
    '  ],',
    '  "jokes": [',
    '    // Đúng 15 mẩu chuyện cười cực ngắn (2-4 câu) dễ đọc bằng giọng nói TTS khi đang lái xe',
    '    "Nội dung chuyện cười..."',
    '  ],',
    '  "horoscopes": {',
    '    // Tử vi vui 7 ngày trong tuần cho tài xế',
    '    "mon": { "title": "Thứ Hai", "luck": "85%", "advice": "Lời khuyên lái xe & tài lộc ngắn gọn" },',
    '    "tue": { "title": "Thứ Ba", "luck": "88%", "advice": "..." },',
    '    "wed": { "title": "Thứ Tư", "luck": "90%", "advice": "..." },',
    '    "thu": { "title": "Thứ Năm", "luck": "82%", "advice": "..." },',
    '    "fri": { "title": "Thứ Sáu", "luck": "95%", "advice": "..." },',
    '    "sat": { "title": "Thứ Bảy", "luck": "92%", "advice": "..." },',
    '    "sun": { "title": "Chủ Nhật", "luck": "96%", "advice": "..." }',
    '  }',
    '}'
  ].join('\n');

  const payload = {
    contents: [
      {
        parts: [{ text: promptText }]
      }
    ],
    generationConfig: {
      temperature: 0.9,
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

  // Xác thực các trường cốt lõi
  if (!parsed.lines || !Array.isArray(parsed.quizzes) || !Array.isArray(parsed.jokes)) {
    return null;
  }

  return parsed;
}

/**
 * Gói dữ liệu dự phòng chuẩn schema để PWA chạy ngay lập tức khi chưa gắn GEMINI_API_KEY
 */
function getFallbackOfflinePack() {
  const todayStr = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  return {
    version: todayStr + '-fallback',
    generatedAt: new Date().toISOString(),
    source: 'fallback-pack',
    lines: {
      greeting: [
        'Chào cơ trưởng VF6! Pin đã sẵn sàng, mời bạn thắt dây an toàn và lên đường!',
        'Một ngày mới tuyệt vời để lướt êm không tiếng ồn cùng VF6!',
        'Hệ thống trợ lý ảo đã sẵn sàng. Hôm nay chúng ta vi vu hướng nào đây?',
        'Chúc bạn vạn dặm bình an, gặp toàn đèn xanh và không kẹt xe!',
        'Khởi động mượt mà rồi! Nhớ giữ nụ cười tươi trên suốt hành trình nhé.'
      ],
      driving: [
        'Giữ khoảng cách an toàn phía trước giúp hành trình êm ái và tiết kiệm pin hơn.',
        'Chân ga nhẹ nhàng, xe lướt như mây, hành khách phía sau khen nức nở.',
        'Đường đẹp nhưng đừng quên liếc gương chiếu hậu thường xuyên nhé!',
        'Tận dụng phanh tái sinh thông minh giúp thu hồi năng lượng cực hiệu quả.',
        'Bạn đang lái rất mượt! Điểm êm ái hôm nay chắc chắn đạt hạng xuất sắc.'
      ],
      night: [
        'Trời tối rồi, nhớ kiểm tra đèn chiếu sáng và giữ tốc độ vừa phải nhé.',
        'Nếu thấy hơi mỏi mắt, hãy gọi tôi kể chuyện cười hoặc đố vui cho tỉnh táo!',
        'Lái xe ban đêm cần tập trung cao độ, tôi luôn thức cùng bạn.',
        'Đường đêm vắng vẻ nhưng đừng chủ quan ở các ngã tư khuất tầm nhìn nhé.'
      ],
      charging: [
        'Xe đang nạp năng lượng, bạn cũng tranh thủ làm ngụm cà phê thư giãn đi nào!',
        'Sạc pin từ 20% lên 80% là tối ưu nhất cho tuổi thọ pin LFP đấy.',
        'Đang sạc rồi! Thời gian này rất hợp để làm vài câu đố vui giải trí.',
        'Năng lượng đang tràn đầy trở lại, chuẩn bị cho cung đường tiếp theo!'
      ]
    },
    quizzes: [
      { q: 'Con gì đập thì sống, không đập thì chết?', options: ['Con tim', 'Con quay'], answer: 0, explain: 'Con tim ngừng đập là nguy to rồi!' },
      { q: 'Biển báo hình tam giác viền đỏ nền vàng có ý nghĩa gì?', options: ['Biển báo nguy hiểm', 'Biển báo cấm'], answer: 0, explain: 'Tam giác viền đỏ nền vàng là nhóm biển báo nguy hiểm và cảnh báo.' },
      { q: 'Cái gì càng rửa càng bẩn?', options: ['Nước', 'Khăn lau'], answer: 0, explain: 'Rửa đồ xong thì nước đục ngầu luôn!' },
      { q: 'Xe điện sử dụng loại phanh nào giúp sạc ngược lại cho pin khi giảm tốc?', options: ['Phanh tái sinh', 'Phanh tang trống'], answer: 0, explain: 'Phanh tái sinh biến động năng thành điện năng nạp lại vào pin.' },
      { q: 'Bánh gì ăn được nhưng không nuốt được?', options: ['Bánh xe', 'Bánh chưng'], answer: 0, explain: 'Bánh xe ăn đường chứ không ăn bằng miệng được!' },
      { q: 'Tháng nào trong năm có 28 ngày?', options: ['Tháng nào cũng có', 'Chỉ tháng 2'], answer: 0, explain: 'Tháng nào cũng có ít nhất 28 ngày cả!' },
      { q: 'Khi thấy đèn vàng nhấp nháy tại giao lộ, tài xế phải làm gì?', options: ['Giảm tốc độ, chú ý quan sát', 'Tăng tốc vượt nhanh'], answer: 0, explain: 'Đèn vàng nhấp nháy báo hiệu được đi nhưng phải giảm tốc và nhường đường.' },
      { q: 'Cái gì của mình nhưng người khác dùng nhiều hơn mình?', options: ['Tên của mình', 'Chiếc điện thoại'], answer: 0, explain: 'Mọi người gọi tên bạn nhiều hơn bạn tự gọi chính mình!' },
      { q: 'Đường nào dài nhất Việt Nam?', options: ['Đường đời', 'Quốc lộ 1A'], answer: 0, explain: 'Đường đời là con đường dài và nhiều trải nghiệm nhất!' },
      { q: 'Con gì mang được cả miếng gỗ lớn nhưng không mang nổi một hòn sỏi?', options: ['Con sông', 'Con voi'], answer: 0, explain: 'Con sông thả trôi được cả bè gỗ nhưng sỏi thì chìm nghỉm!' },
      { q: 'Áp suất lốp xe quá non sẽ gây ra hậu quả gì?', options: ['Tốn điện và mòn mép lốp', 'Xe chạy bốc hơn'], answer: 0, explain: 'Lốp non làm tăng ma sát lăn, gây tiêu hao pin nhanh hơn.' },
      { q: 'Cái gì đi nằm, đứng nằm, nhưng nằm lại đứng?', options: ['Bàn chân', 'Cái ghế'], answer: 0, explain: 'Khi ta đứng thì bàn chân nằm ngang, khi ta nằm thì bàn chân dựng đứng!' },
      { q: 'Ở Việt Nam, xe ô tô đi bên nào đường?', options: ['Bên phải', 'Bên trái'], answer: 0, explain: 'Giao thông đường bộ Việt Nam quy định đi bên phải theo chiều đi của mình.' },
      { q: 'Càng kéo càng ngắn là cái gì?', options: ['Điếu thuốc lá', 'Sợi dây thun'], answer: 0, explain: 'Điếu thuốc càng hút càng ngắn lại!' },
      { q: 'Môn thể thao nào càng thắng càng thua?', options: ['Đua xe đạp chậm', 'Bóng đá'], answer: 0, explain: 'Đua xe đạp chậm thì ai về đích sau cùng mới là người thắng!' }
    ],
    jokes: [
      'Vợ hỏi chồng: Anh ơi, nếu em và mẹ anh cùng rơi xuống nước anh cứu ai? Chồng đáp: Anh không biết bơi, nhưng anh sẽ gọi cứu hộ thật nhanh!',
      'Bác sĩ bảo bệnh nhân: Từ nay anh phải bỏ rượu, bỏ thuốc và tránh xa thức khuya. Bệnh nhân gật gù: Vâng, thế còn tiền viện phí thì sao ạ? Bác sĩ: Cũng bỏ nốt nếu anh không trả!',
      'Thầy giáo hỏi: Tí, tại sao em đi học muộn? Tí đáp: Dạ tại biển báo trước cổng trường ghi "Trường học, đi chậm" nên em đi rón rén từ sáng tới giờ ạ!',
      'Hai người bạn nói chuyện: Hôm qua tao mới mua chiếc xe tiết kiệm nhiên liệu cực kỳ! - Hãng nào thế? - Xe đạp!',
      'Chồng khoe với vợ: Hôm nay anh lái xe siêu tiết kiệm điện! Vợ cười: Giỏi quá, thế anh đi đường nào? Chồng: Anh nhờ xe cứu hộ kéo về!',
      'Khách hỏi phục vụ: Ở đây có món gì đặc biệt không? Phục vụ đáp: Dạ có món "Chờ đợi", khách nào vào cũng được thưởng thức miễn phí 30 phút đầu ạ!',
      'Sếp hỏi nhân viên: Sao cậu cứ nhìn đồng hồ mãi thế? Nhân viên đáp: Dạ em đang kiểm tra xem thời gian trôi nhanh hay đồng hồ nhà sếp chạy chậm ạ!',
      'Con hỏi bố: Bố ơi tại sao tóc bố lại bạc? Bố thở dài: Mỗi lần con nghịch ngợm là tóc bố bạc đi một sợi. Con ngẫm nghĩ: À, thảo nào tóc ông nội bạc trắng cả đầu!',
      'Đi khám mắt, bác sĩ chỉ bảng chữ cái: Anh đọc được dòng dưới cùng không? Bệnh nhân: Đọc được chứ, ghi là "In tại nhà in Tiến Bộ"!',
      'Cô giáo hỏi: Em hãy đặt câu có từ "đường". Học sinh giơ tay: Thưa cô, hôm nay đường kẹt quá nên em quên làm bài tập ạ!',
      'Vợ nhắn tin cho chồng: Anh đang ở đâu đấy? Chồng nhắn lại: Anh đang trên đường về với tình yêu của đời anh! Vợ: Thế anh nhớ mua trà sữa cho em nhé, đừng rẽ nhầm sang quán nhậu!',
      'Hai con ốc sên nói chuyện với nhau: Cậu đi đâu mà vội thế? - Tớ đang chạy trốn, vừa nãy có con rùa rượt theo tớ nhanh như chớp!',
      'Anh chàng vào tiệm cắt tóc: Cắt cho tôi kiểu nào trông thông minh lên một chút. Thợ cắt tóc: Xin lỗi anh, tiệm em chỉ cắt tóc chứ không phẫu thuật não!',
      'Mẹ dặn con: Ra đường thấy đèn đỏ phải dừng lại nhé! Con: Dạ vâng, thế thấy đèn xanh thì sao ạ? Mẹ: Thì nhìn xem có ai vượt đèn đỏ không rồi mới đi!',
      'Tài xế nói với hành khách: Yên tâm, tôi lái xe 20 năm chưa bao giờ gây tai nạn. Hành khách thở phào: Tuyệt vời! Tài xế nói tiếp: Hôm nay là ngày đầu tiên tôi lái xe tải!'
    ],
    horoscopes: {
      mon: { title: 'Thứ Hai', luck: '86%', advice: 'Khởi đầu tuần mới suôn sẻ, ưu tiên xuất phát sớm 10 phút để tránh kẹt xe.' },
      tue: { title: 'Thứ Ba', luck: '89%', advice: 'Vận quý nhân vượng, dễ tìm được chỗ đỗ xe râm mát ngay lần đầu.' },
      wed: { title: 'Thứ Tư', luck: '91%', advice: 'Tinh thần minh mẫn, thích hợp cho những chuyến công tác hoặc gặp gỡ đối tác.' },
      thu: { title: 'Thứ Năm', luck: '84%', advice: 'Giữ tâm lý thư thái, bật một bản nhạc nhẹ giúp hành trình trôi qua êm ả.' },
      fri: { title: 'Thứ Sáu', luck: '95%', advice: 'Tài lộc gõ cửa cuối tuần, chạy xe mượt mà, gặp nhiều niềm vui bất ngờ.' },
      sat: { title: 'Thứ Bảy', luck: '93%', advice: 'Ngày tuyệt vời cho những chuyến dã ngoại cùng gia đình trên chiếc VF6.' },
      sun: { title: 'Chủ Nhật', luck: '96%', advice: 'Năng lượng dồi dào, pin đầy ắp, tận hưởng trọn vẹn ngày nghỉ bình yên.' }
    }
  };
}
