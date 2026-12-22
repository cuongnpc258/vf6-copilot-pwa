(function () {
  'use strict';

  const STORAGE_SETTINGS_KEY = 'vf6_settings';
  const STORAGE_XP_KEY = 'vf6_xp';
  const STORAGE_LED_KEY = 'vf6_led';
  const STORAGE_PROFILE_KEY = 'vf6_profile';
  const STORAGE_LED_HISTORY_KEY = 'vf6_led_history';
  const DEMO_BASE_LAT = 10.7769;
  const DEMO_BASE_LNG = 106.7009;
  const DAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
  const LINE_CATEGORIES = [
    'start', 'brake', 'turn', 'overspeed', 'redlight', 'idle', 'pet',
    'antisleep', 'distracted', 'distracted2', 'drowsy', 'yawn',
    'noface', 'focusBack', 'longDrive', 'night', 'stop'
  ];

  // ---- Dữ liệu thoại dự phòng đầy đủ theo hợp đồng v2 ----
  const FALLBACK_PACK = {
    version: '2.0.0',
    date: '2026-01-01',
    lines: {
      start: [
        'VF6 sẵn sàng! Thắt dây an toàn rồi mình đi thôi.',
        'Đường đẹp, pin căng, chúc bạn một chuyến đi êm ru.',
        'Hôm nay mình lái mượt như lụa nhé, đừng làm tôi rơi cốc nước.'
      ],
      brake: [
        'Ôi phanh gắt quá! Tim tôi muốn văng ra taplo rồi.',
        'Nhè nhẹ chân phanh thôi bạn ơi, khách VIP đang uống nước đó.',
        'Phanh gấp thế này thì cà phê trong ly bay hết mất.'
      ],
      turn: [
        'Ôm cua mượt mà lên nào, tôi đang nghiêng theo xe đây.',
        'Vào cua hơi gắt rồi nhé, giảm nhẹ ga cho êm.',
        'Ái chà, lực ly tâm hơi mạnh đó, giữ vô-lăng chắc nha.'
      ],
      overspeed: [
        'Bạn ơi, hơi quá tốc độ rồi! Nhả nhẹ chân ga cho an toàn.',
        'Đang vượt ngưỡng tốc độ cài đặt kìa, đi chậm một nhịp nhé.',
        'Cẩn thận bắn tốc độ nhé, giảm ga về mức an toàn đi bạn.'
      ],
      redlight: [
        'Đứng đèn đỏ lâu phết nhỉ, thư giãn vai một chút đi.',
        'Tranh thủ dừng xe thả lỏng cổ tay, đèn xanh báo liền.',
        'Đường đông quá ha, cứ kiên nhẫn chút cho nhẹ đầu.'
      ],
      idle: [
        'Đường êm quá, tôi suýt ngủ quên luôn rồi nè.',
        'Vẫn đang canh chừng cùng bạn đây, cần cười thì chạm tôi nha.',
        'Lái đều tay đẹp lắm, cứ giữ phong độ này nhé.'
      ],
      pet: [
        'Hihi nhột quá, cảm ơn đã xoa đầu tôi nha.',
        'Êm ái thích thật đấy, thưởng tinh thần cho cả hai nào.',
        'Mắt tôi sáng rực lên rồi nè, đi tiếp nào!'
      ],
      antisleep: [
        'Tỉnh táo nào bạn ơi! Ngồi thẳng lưng, hít sâu một hơi.',
        'Này, có muốn tôi kể chuyện cười cho tỉnh ngủ không?',
        'Căng thẳng mắt rồi thì tìm chỗ dừng nghỉ uống ngụm nước nhé.'
      ],
      distracted: [
        'Ê, mắt hướng về phía trước đường đi bạn ơi.',
        'Đừng rời mắt khỏi đường lâu quá nhé, tôi lo đó.',
        'Đường trước mặt quan trọng hơn nha, tập trung chút nào.'
      ],
      distracted2: [
        'Nguy hiểm lắm! Nhìn thẳng lên đường ngay đi bạn ơi!',
        'Cảnh báo! Mất tập trung hơi lâu rồi, trả mắt về phía trước ngay!',
        'Đừng nhìn đi chỗ khác nữa, an toàn là số một đó!'
      ],
      drowsy: [
        'Báo động buồn ngủ! Tấp vào lề an toàn nghỉ ngay bạn ơi!',
        'Mắt bạn díp lại rồi kìa! Hãy dừng xe nghỉ 15 phút ngay lập tức!',
        'KHÔNG được ngủ gật lúc lái! Hạ kính gió và tìm chỗ dừng an toàn ngay!'
      ],
      yawn: [
        'Ồ, ngáp to thế! Có vẻ bạn hơi mệt rồi đó.',
        'Hạ nhẹ kính lấy gió tươi hoặc chuẩn bị dừng nghỉ chút nhé.',
        'Ngáp một cái rồi nhớ tập trung lại nha, đừng cố quá sức.'
      ],
      noface: [
        'Ủa bạn đâu mất rồi? Camera không thấy khuôn mặt bạn nữa.',
        'Nghiêng đầu lại một chút nhé, tôi không dõi theo được.',
        'Ánh sáng hơi ngược hay máy lệch góc rồi nhỉ? Chỉnh lại lúc dừng xe nhé.'
      ],
      focusBack: [
        'Tuyệt vời! Tập trung trở lại rồi nè, tiếp tục an toàn nhé.',
        'Tốt lắm, giữ ánh mắt chuẩn phía trước như vậy nhé.',
        'Thế mới đúng chuẩn tài xế xịn của VF6 chứ!'
      ],
      longDrive: [
        'Bạn đã lái liên tục khá lâu rồi, tấp trạm nghỉ duỗi chân nhé.',
        'Một tiếng trên đường rồi đó, uống nước và nghỉ mắt chút đi bạn.',
        'Chặng dài vất vả rồi, nghỉ giải lao vài phút cho khỏe người nha.'
      ],
      night: [
        'Đêm khuya rồi, giảm tốc độ và chú ý bật đèn chuẩn nhé.',
        'Chạy đêm yên tĩnh nhưng cần tỉnh táo gấp đôi đó, có tôi thức cùng bạn.',
        'Đường đêm tầm nhìn hạn chế, giữ khoảng cách rộng hơn bình thường nha.'
      ],
      stop: [
        'Đã dừng xe an toàn. Đừng quên kéo phanh tay và kiểm tra đồ nhé.',
        'Về đích êm ru! Chúc bạn một ngày thật vui vẻ.',
        'Nghỉ ngơi thôi nào, cần lưu vị trí đỗ thì sang màn hành trình nhé.'
      ]
    },
    jokes: [
      'Tại sao cái ghế trong xe ô tô không bao giờ kể bí mật? Vì nó sợ bị bật mí khi đạp phanh.',
      'Hai chiếc bánh xe nói chuyện với nhau: Cậu thấy mệt không? Tớ thì quay cuồng suốt cả ngày!',
      'Xe điện hỏi xe xăng: Sao cậu lúc nào cũng nóng tính thế? Xe xăng đáp: Tại tớ cứ bị đốt cháy hoài đó.'
    ],
    facts: [
      'Phanh tái tạo trên xe điện có thể thu hồi lại một phần năng lượng khi giảm tốc để sạc ngược vào pin.',
      'Lái xe ở tốc độ ổn định, tránh thốc ga và phanh gấp giúp tăng đáng kể quãng đường di chuyển mỗi lần sạc.',
      'Đôi mắt người chỉ mất chưa tới 2 giây rời đường ở tốc độ 60 km/h là xe đã đi qua hơn 33 mét mù tầm nhìn.'
    ],
    quizzes: [
      {
        q: 'Đèn vàng nhấp nháy tại ngã tư báo hiệu điều gì?',
        a: 'Đi chậm, quan sát nhường đường',
        b: 'Tăng ga vượt nhanh qua giao lộ',
        correct: 'a',
        explain: 'Đèn vàng nhấp nháy cảnh báo nguy hiểm, người lái cần giảm tốc và chú ý quan sát.'
      },
      {
        q: 'Nên nghỉ giải lao sau khoảng bao lâu lái xe liên tục?',
        a: 'Khoảng 2 giờ hoặc khi thấy mệt',
        b: 'Cứ chạy hết pin mới cần dừng',
        correct: 'a',
        explain: 'Nghỉ định kỳ giúp duy trì sự tập trung và phản xạ an toàn khi điều khiển xe.'
      }
    ],
    horoscopes: [
      { title: 'Thứ Hai Khởi Đầu', advice: 'Giữ nhịp chậm rãi buổi sáng, đừng vội ở các giao lộ đông đúc.', luckyNumber: '2', mood: 'happy' },
      { title: 'Thứ Ba Mượt Mà', advice: 'Ngày thuận lợi cho các cuộc hẹn, cứ lái đều tay là suôn sẻ.', luckyNumber: '6', mood: 'chill' },
      { title: 'Thứ Tư Tỉnh Táo', advice: 'Chú ý nghỉ mắt giữa ngày, âm nhạc nhẹ sẽ giúp bạn giữ phong độ.', luckyNumber: '9', mood: 'cool' },
      { title: 'Thứ Năm Bứt Phá', advice: 'Công việc hanh thông, nhưng nhớ kiểm tra giới hạn tốc độ trên tuyến quen.', luckyNumber: '4', mood: 'wink' },
      { title: 'Thứ Sáu Thư Thái', advice: 'Đường chiều có thể đông hơn thường lệ, kiên nhẫn sẽ gặp nhiều may mắn.', luckyNumber: '8', mood: 'happy' },
      { title: 'Thứ Bảy Phiêu Lưu', advice: 'Tuyệt vời cho một chuyến dạo phố hoặc đi xa cùng người thương.', luckyNumber: '5', mood: 'love' },
      { title: 'Chủ Nhật Bình Yên', advice: 'Thả lỏng tâm trí, ưu tiên cung đường thông thoáng và nạp lại năng lượng.', luckyNumber: '7', mood: 'chill' }
    ]
  };

  // ---- Bộ icon SVG inline (kiểu Lucide, stroke currentColor) ----
  const SVG_ICONS = {
    'mic': '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/>',
    'mic-off': '<line x1="2" y1="2" x2="22" y2="22"/><path d="M18.89 13.23A7.12 7.12 0 0 0 19 12v-2"/><path d="M5 10v2a7 7 0 0 0 12 5"/><path d="M15 9.34V5a3 3 0 0 0-5.68-1.33"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12"/><line x1="12" y1="19" x2="12" y2="22"/>',
    'volume': '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>',
    'volume-off': '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/>',
    'settings': '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
    'play': '<polygon points="6 3 20 12 6 21 6 3"/>',
    'pause': '<rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/>',
    'cloud': '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>',
    'map-pin': '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    'navigation': '<polygon points="3 11 22 2 13 21 11 13 3 11"/>',
    'maximize': '<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/>',
    'minimize': '<polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/>',
    'x': '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    'chevron-left': '<path d="m15 18-6-6 6-6"/>',
    'chevron-right': '<path d="m9 18 6-6-6-6"/>',
    'eye': '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
    'eye-off': '<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/>',
    'camera': '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
    'sparkles': '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/><path d="M20 3v4"/><path d="M22 5h-4"/>',
    'laugh': '<circle cx="12" cy="12" r="10"/><path d="M18 13a6 6 0 0 1-6 5 6 6 0 0 1-6-5h12Z"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/>',
    'brain': '<path d="M12 5a3 3 0 1 0-5.997.125 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588A4 4 0 1 0 12 18Z"/><path d="M12 5a3 3 0 1 1 5.997.125 4 4 0 0 1 2.526 5.77 4 4 0 0 1-.556 6.588A4 4 0 1 1 12 18Z"/><path d="M12 5v13"/>',
    'moon': '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    'siren': '<path d="M7 18v-6a5 5 0 1 1 10 0v6"/><path d="M5 21a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-1a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2z"/><path d="M21 12h1"/><path d="M18.5 4.5 18 5"/><path d="M2 12h1"/><path d="M12 2v1"/><path d="m4.929 4.929.707.707"/>',
    'flip': '<path d="m3 7 5 5-5 5V7Z"/><path d="m21 7-5 5 5 5V7Z"/><path d="M12 20v2"/><path d="M12 14v2"/><path d="M12 8v2"/><path d="M12 2v2"/>',
    'droplet': '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/>',
    'music': '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    'sun': '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
    'gauge': '<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
    'route': '<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>',
    'parking': '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 17V7h4a3 3 0 0 1 0 6H9"/>',
    'calendar': '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
    'led': '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="7" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="17" cy="12" r="1"/>',
    'refresh': '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
    'chat': '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
    'target': '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
    'shuffle': '<path d="M2 18h1.4c1.3 0 2.5-.6 3.3-1.7l6.1-8.6c.7-1.1 2-1.7 3.3-1.7H22"/><path d="m18 2 4 4-4 4"/><path d="M2 6h1.9c1.5 0 2.9.9 3.6 2.2"/><path d="M22 18h-5.9c-1.3 0-2.6-.7-3.3-1.8l-.5-.8"/><path d="m18 14 4 4-4 4"/>',
    'log-out': '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
    'battery': '<rect x="2" y="7" width="16" height="10" rx="2"/><line x1="22" y1="11" x2="22" y2="13"/><path d="m10 9-2 3h4l-2 3"/>'
  };

  // ---- Tiện ích ----
  function $(id) {
    return document.getElementById(id);
  }

  function todayStr() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function haversineMeters(lat1, lng1, lat2, lng2) {
    const R = 6371000;
    const toRad = Math.PI / 180;
    const dLat = (lat2 - lat1) * toRad;
    const dLng = (lng2 - lng1) * toRad;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) *
      Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function readSavedSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (_) {
      return {};
    }
  }

  function readSavedXP() {
    try {
      const v = parseInt(localStorage.getItem(STORAGE_XP_KEY) || '0', 10);
      return Number.isFinite(v) && v >= 0 ? v : 0;
    } catch (_) {
      return 0;
    }
  }

  function saveSettings() {
    try {
      const payload = {
        chatLevel: state.chatLevel,
        speedLimit: state.speedLimit,
        attnSensitivity: state.attnSensitivity,
        voiceRate: state.voiceRate,
        voiceStyle: state.voiceStyle,
        voiceName: state.voiceName || '',
        showCam: state.showCam,
        ttsEnabled: state.ttsEnabled
      };
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(payload));
    } catch (_) {
      // Bỏ qua nếu bộ nhớ đầy hoặc bị chặn
    }
  }

  // ---- Trạng thái toàn cục ----
  const saved = readSavedSettings();
  const state = {
    started: false,
    demo: false,
    speedKmh: 0,
    altitude: null,
    slopePct: 0,
    lat: null,
    lng: null,
    accuracy: null,
    heading: null,
    gx: 0,
    gy: 0,
    gz: 0,
    gMag: 0,
    activeScreen: 0,
    activeScreenId: 'mochi',
    driveStartTs: null,
    movingSec: 0,
    stoppedSince: null,
    xp: readSavedXP(),
    ttsEnabled: typeof saved.ttsEnabled === 'boolean' ? saved.ttsEnabled : true,
    chatLevel: ['off', 'low', 'medium', 'high'].indexOf(saved.chatLevel) >= 0 ? saved.chatLevel : 'medium',
    speedLimit: [60, 80, 90, 100, 120].indexOf(Number(saved.speedLimit)) >= 0 ? Number(saved.speedLimit) : 80,
    attnSensitivity: ['low', 'medium', 'high'].indexOf(saved.attnSensitivity) >= 0 ? saved.attnSensitivity : 'medium',
    voiceRate: (function () {
      const r = parseFloat(saved.voiceRate);
      return Number.isFinite(r) ? Math.min(1.3, Math.max(0.8, r)) : 1.0;
    })(),
    showCam: Boolean(saved.showCam),
    voiceStyle: ['cute', 'clear', 'warm', 'fun', 'calm', 'natural', 'soft'].indexOf(saved.voiceStyle) >= 0 ? saved.voiceStyle : 'cute',
    voiceName: typeof saved.voiceName === 'string' ? saved.voiceName : '',
    attention: 'off',
    lastGps: null
  };

  // ---- Event Bus ----
  const listeners = Object.create(null);
  const bus = {
    on: function (evt, fn) {
      if (typeof fn !== 'function') return;
      if (!listeners[evt]) listeners[evt] = [];
      if (listeners[evt].indexOf(fn) === -1) listeners[evt].push(fn);
    },
    off: function (evt, fn) {
      const arr = listeners[evt];
      if (!arr) return;
      const idx = arr.indexOf(fn);
      if (idx !== -1) arr.splice(idx, 1);
    },
    emit: function (evt, data) {
      const arr = listeners[evt];
      if (!arr || arr.length === 0) return;
      const copy = arr.slice();
      for (let i = 0; i < copy.length; i++) {
        try {
          copy[i](data);
        } catch (err) {
          console.error('[VF6 bus] lỗi listener sự kiện', evt, err);
        }
      }
    }
  };

  // ---- Tiện ích xuất API ----
  function pick(arr) {
    if (!Array.isArray(arr) || arr.length === 0) return '';
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function toast(msg, ms) {
    const wrap = $('toast-wrap');
    if (!wrap || !msg) return;
    const duration = typeof ms === 'number' && ms > 0 ? ms : 2500;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = String(msg);
    wrap.appendChild(el);
    window.setTimeout(function () {
      el.classList.add('out');
      el.style.opacity = '0';
      window.setTimeout(function () {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 320);
    }, duration);
  }

  function addXP(n) {
    const delta = Number(n);
    if (!Number.isFinite(delta)) return state.xp;
    state.xp = Math.max(0, Math.round(state.xp + delta));
    try {
      localStorage.setItem(STORAGE_XP_KEY, String(state.xp));
    } catch (_) {
      // Bỏ qua lỗi quota
    }
    return state.xp;
  }

  function svgIcon(name) {
    const body = SVG_ICONS[name];
    if (!body) return '';
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" ' +
      'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" ' +
      'stroke-linejoin="round" aria-hidden="true">' + body + '</svg>'
    );
  }

  function renderIcons(root) {
    const scope = root && typeof root.querySelectorAll === 'function' ? root : document;
    const nodes = scope.querySelectorAll('[data-icon]');
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      const name = node.getAttribute('data-icon');
      const markup = svgIcon(name);
      if (markup) node.innerHTML = markup;
    }
  }

  // ---- Chuẩn hoá & nạp gói thoại ----
  function normalizeHoroscopes(rawH) {
    const fb = FALLBACK_PACK.horoscopes;
    const toItem = function (src, idx) {
      const def = fb[idx];
      if (!src || typeof src !== 'object') {
        return { title: def.title, advice: def.advice, luckyNumber: def.luckyNumber, mood: def.mood };
      }
      return {
        title: String(src.title || src.name || def.title),
        advice: String(src.advice || src.text || src.desc || src.message || def.advice),
        luckyNumber: String(src.luckyNumber !== undefined ? src.luckyNumber : (src.lucky !== undefined ? src.lucky : def.luckyNumber)),
        mood: String(src.mood || def.mood)
      };
    };

    const result = new Array(7);
    if (Array.isArray(rawH)) {
      for (let i = 0; i < 7; i++) result[i] = toItem(rawH[i], i);
      return result;
    }

    if (rawH && typeof rawH === 'object') {
      const keyGroups = [
        ['0', 'mon', 'monday', 't2', 'thu2', 'thứ 2', 'thứ hai', 'thu hai'],
        ['1', 'tue', 'tuesday', 't3', 'thu3', 'thứ 3', 'thứ ba', 'thu ba'],
        ['2', 'wed', 'wednesday', 't4', 'thu4', 'thứ 4', 'thứ tư', 'thu tu'],
        ['3', 'thu', 'thursday', 't5', 'thu5', 'thứ 5', 'thứ năm', 'thu nam'],
        ['4', 'fri', 'friday', 't6', 'thu6', 'thứ 6', 'thứ sáu', 'thu sau'],
        ['5', 'sat', 'saturday', 't7', 'thu7', 'thứ 7', 'thứ bảy', 'thu bay'],
        ['6', 'sun', 'sunday', 'cn', 'chu nhat', 'chủ nhật']
      ];
      const lowerMap = Object.create(null);
      const keys = Object.keys(rawH);
      for (let k = 0; k < keys.length; k++) {
        lowerMap[keys[k].trim().toLowerCase()] = rawH[keys[k]];
      }
      for (let i = 0; i < 7; i++) {
        let matched = null;
        const candidates = keyGroups[i];
        for (let c = 0; c < candidates.length; c++) {
          if (Object.prototype.hasOwnProperty.call(lowerMap, candidates[c])) {
            matched = lowerMap[candidates[c]];
            break;
          }
        }
        result[i] = toItem(matched, i);
      }
      return result;
    }

    for (let i = 0; i < 7; i++) result[i] = toItem(null, i);
    return result;
  }

  function normalizeQuizzes(rawQ) {
    if (!Array.isArray(rawQ) || rawQ.length === 0) {
      return FALLBACK_PACK.quizzes.map(function (q) { return Object.assign({}, q); });
    }
    const out = [];
    for (let i = 0; i < rawQ.length; i++) {
      const item = rawQ[i];
      if (!item || typeof item !== 'object' || !item.q) continue;
      let a = item.a;
      let b = item.b;
      if (Array.isArray(item.options) && item.options.length >= 2) {
        if (!a) a = item.options[0];
        if (!b) b = item.options[1];
      }
      let correct = 'a';
      if (item.correct === 'b' || item.correct === 'B' || item.correct === 1) {
        correct = 'b';
      } else if (item.answer === 1 || item.answer === 'b' || item.answer === 'B') {
        correct = 'b';
      }
      if (a !== undefined && b !== undefined) {
        out.push({
          q: String(item.q),
          a: String(a),
          b: String(b),
          correct: correct,
          explain: String(item.explain || '')
        });
      }
    }
    return out.length > 0 ? out : FALLBACK_PACK.quizzes.map(function (q) { return Object.assign({}, q); });
  }

  function normalizePack(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const srcLines = src.lines && typeof src.lines === 'object' ? src.lines : {};
    const lines = {};

    for (let i = 0; i < LINE_CATEGORIES.length; i++) {
      const cat = LINE_CATEGORIES[i];
      const arr = srcLines[cat];
      if (Array.isArray(arr) && arr.length > 0) {
        const clean = arr.filter(function (s) { return typeof s === 'string' && s.trim().length > 0; });
        lines[cat] = clean.length > 0 ? clean : FALLBACK_PACK.lines[cat].slice();
      } else {
        lines[cat] = FALLBACK_PACK.lines[cat].slice();
      }
    }

    const jokes = Array.isArray(src.jokes) && src.jokes.length > 0
      ? src.jokes.filter(function (s) { return typeof s === 'string' && s.trim().length > 0; })
      : FALLBACK_PACK.jokes.slice();

    const facts = Array.isArray(src.facts) && src.facts.length > 0
      ? src.facts.filter(function (s) { return typeof s === 'string' && s.trim().length > 0; })
      : FALLBACK_PACK.facts.slice();

    return {
      version: String(src.version || FALLBACK_PACK.version),
      date: String(src.date || todayStr()),
      lines: lines,
      jokes: jokes.length > 0 ? jokes : FALLBACK_PACK.jokes.slice(),
      facts: facts.length > 0 ? facts : FALLBACK_PACK.facts.slice(),
      quizzes: normalizeQuizzes(src.quizzes),
      horoscopes: normalizeHoroscopes(src.horoscopes)
    };
  }

  let currentPack = normalizePack(FALLBACK_PACK);

  function line(category) {
    const packLines = currentPack && currentPack.lines ? currentPack.lines[category] : null;
    if (Array.isArray(packLines) && packLines.length > 0) return pick(packLines);
    const fbLines = FALLBACK_PACK.lines[category];
    if (Array.isArray(fbLines) && fbLines.length > 0) return pick(fbLines);
    return '';
  }

  function applyPack(raw) {
    currentPack = normalizePack(raw);
    VF6.pack = currentPack;
    bus.emit('pack', { pack: currentPack });
  }

  async function loadInitialPack() {
    const today = todayStr();
    let dbPack = null;
    let filePack = null;

    try {
      if (VF6.db && typeof VF6.db.getPack === 'function') {
        const res = await VF6.db.getPack();
        if (res && typeof res === 'object') dbPack = res;
      }
    } catch (_) {
      dbPack = null;
    }

    if (dbPack && typeof dbPack.version === 'string' && dbPack.version.indexOf('ai-') === 0 && dbPack.date === today) {
      applyPack(dbPack);
      return;
    }

    try {
      const resp = await fetch('data/offline-pack.json', { cache: 'no-cache' });
      if (resp && resp.ok) {
        const json = await resp.json();
        if (json && typeof json === 'object') filePack = json;
      }
    } catch (_) {
      filePack = null;
    }

    if (filePack) {
      applyPack(filePack);
    } else if (dbPack) {
      applyPack(dbPack);
    } else {
      applyPack(FALLBACK_PACK);
    }
  }

  // ---- AudioContext & hiệu ứng âm thanh tổng hợp ----
  function ensureAudio() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      if (!VF6.audioCtx) VF6.audioCtx = new Ctx();
      if (VF6.audioCtx.state === 'suspended') {
        VF6.audioCtx.resume().catch(function () {});
      }
      return VF6.audioCtx;
    } catch (_) {
      return null;
    }
  }

  function scheduleTone(ctx, opts) {
    const now = ctx.currentTime;
    const start = now + (opts.delay || 0);
    const dur = opts.duration || 0.12;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = opts.type || 'sine';
    osc.frequency.setValueAtTime(opts.freq || 440, start);
    if (opts.freqEnd) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, opts.freqEnd), start + dur);
    }
    const vol = opts.volume || 0.12;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(vol, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  function sfx(name) {
    const ctx = ensureAudio();
    if (!ctx) return;
    try {
      if (name === 'chime') {
        scheduleTone(ctx, { type: 'sine', freq: 1046.5, duration: 0.16, volume: 0.11, delay: 0 });
        scheduleTone(ctx, { type: 'sine', freq: 1318.5, duration: 0.28, volume: 0.11, delay: 0.11 });
      } else if (name === 'pop') {
        scheduleTone(ctx, { type: 'sine', freq: 520, freqEnd: 170, duration: 0.09, volume: 0.14 });
      } else if (name === 'boing') {
        scheduleTone(ctx, { type: 'sine', freq: 210, freqEnd: 560, duration: 0.14, volume: 0.12, delay: 0 });
        scheduleTone(ctx, { type: 'sine', freq: 560, freqEnd: 310, duration: 0.18, volume: 0.1, delay: 0.12 });
      } else if (name === 'alert') {
        scheduleTone(ctx, { type: 'triangle', freq: 880, duration: 0.14, volume: 0.16, delay: 0 });
        scheduleTone(ctx, { type: 'triangle', freq: 880, duration: 0.16, volume: 0.16, delay: 0.22 });
      } else if (name === 'alarm') {
        scheduleTone(ctx, { type: 'square', freq: 1000, duration: 0.16, volume: 0.18, delay: 0 });
        scheduleTone(ctx, { type: 'square', freq: 750, duration: 0.16, volume: 0.18, delay: 0.20 });
        scheduleTone(ctx, { type: 'square', freq: 1000, duration: 0.16, volume: 0.18, delay: 0.40 });
        scheduleTone(ctx, { type: 'square', freq: 750, duration: 0.22, volume: 0.18, delay: 0.60 });
      } else if (name === 'tick') {
        scheduleTone(ctx, { type: 'sine', freq: 1200, freqEnd: 700, duration: 0.03, volume: 0.08 });
      }
    } catch (_) {
      // Bỏ qua lỗi audio trên môi trường hạn chế
    }
  }

  // ---- Giọng nói TTS tối ưu Safari iOS ----
  const hasTTS = typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance === 'function';
  let cachedVoices = [];
  let speakQueue = [];
  let isSpeaking = false;
  let lastSpeakEndTs = 0;
  let currentUtterance = null;
  let speakFallbackTimer = null;
  let speakStartDelayTimer = null;
  let activeDoneFn = null;

  function refreshVoices() {
    if (!hasTTS) return;
    try {
      const list = window.speechSynthesis.getVoices();
      if (Array.isArray(list) && list.length > 0) cachedVoices = list;
    } catch (_) {
      // Bỏ qua
    }
  }

  if (hasTTS) {
    refreshVoices();
    if (typeof window.speechSynthesis.addEventListener === 'function') {
      window.speechSynthesis.addEventListener('voiceschanged', refreshVoices);
    } else if ('onvoiceschanged' in window.speechSynthesis) {
      window.speechSynthesis.onvoiceschanged = refreshVoices;
    }
  }

  function pickViVoice() {
    if (cachedVoices.length === 0) refreshVoices();
    /* v6: người dùng chọn giọng cụ thể trong Cài đặt thì ưu tiên tuyệt đối. */
    if (state.voiceName) {
      for (let k = 0; k < cachedVoices.length; k++) {
        if (cachedVoices[k].name === state.voiceName) return cachedVoices[k];
      }
    }
    const femaleNames = ['linh', 'mai', 'thao', 'thảo', 'huong', 'hương', 'lan', 'ngoc', 'ngọc', 'female', 'woman', 'zira', 'samantha'];
    const maleNames = ['nam', 'minh', 'hung', 'hùng', 'dung', 'dũng', 'male', 'man '];
    let best = null;
    let bestScore = -Infinity;
    for (let i = 0; i < cachedVoices.length; i++) {
      const v = cachedVoices[i];
      const lang = String(v.lang || '').toLowerCase();
      const name = String(v.name || '').toLowerCase();
      let score = 0;
      if (lang === 'vi-vn') score += 100;
      else if (lang.indexOf('vi') === 0) score += 80;
      else continue;
      for (let j = 0; j < femaleNames.length; j++) {
        if (name.indexOf(femaleNames[j]) !== -1) score += 60 - j;
      }
      if (name.indexOf('premium') !== -1 || name.indexOf('enhanced') !== -1) score += 30;
      if (name.indexOf('neural') !== -1 || name.indexOf('natural') !== -1) score += 22;
      for (let m = 0; m < maleNames.length; m++) {
        if (name.indexOf(maleNames[m]) !== -1) score -= 50;
      }
      if (v.localService) score += 6;
      if (score > bestScore) { bestScore = score; best = v; }
    }
    return best;
  }

  function unlockTTS() {
    if (!hasTTS) return false;
    try {
      const u = new SpeechSynthesisUtterance('');
      u.volume = 0;
      u.lang = 'vi-VN';
      window.speechSynthesis.speak(u);
      refreshVoices();
      return true;
    } catch (_) {
      return false;
    }
  }

  function cancelSpeechTimers() {
    if (speakFallbackTimer) {
      window.clearTimeout(speakFallbackTimer);
      speakFallbackTimer = null;
    }
    if (speakStartDelayTimer) {
      window.clearTimeout(speakStartDelayTimer);
      speakStartDelayTimer = null;
    }
  }

  function clearSpeakQueue() {
    while (speakQueue.length > 0) {
      const item = speakQueue.shift();
      item.resolve();
    }
  }

  function stopSpeakingNow() {
    cancelSpeechTimers();
    if (hasTTS) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
    const done = activeDoneFn;
    activeDoneFn = null;
    if (done) done(true);
  }

  function pumpSpeakQueue() {
    if (isSpeaking || speakQueue.length === 0) return;
    const item = speakQueue.shift();
    isSpeaking = true;

    const text = item.text;
    const mood = item.mood;
    const rate = Math.min(1.3, Math.max(0.8, Number(state.voiceRate) || 1.0));
    let settled = false;

    const finish = function (aborted) {
      if (settled) return;
      settled = true;
      cancelSpeechTimers();
      currentUtterance = null;
      activeDoneFn = null;
      isSpeaking = false;
      lastSpeakEndTs = Date.now();
      bus.emit('speak:end', {});
      item.resolve();
      if (!aborted) pumpSpeakQueue();
    };

    activeDoneFn = finish;
    bus.emit('speak:start', { text: text, mood: mood });

    if (!state.ttsEnabled || !hasTTS) {
      const simMs = Math.max(1200, Math.min(8000, Math.round((text.length * 65) / rate + 400)));
      speakFallbackTimer = window.setTimeout(function () {
        finish(false);
      }, simMs);
      return;
    }

    const startSpeech = function () {
      if (settled) return;
      try {
        const u = new SpeechSynthesisUtterance(text);
        const voice = pickViVoice();
        if (voice) u.voice = voice;
        u.lang = voice && voice.lang ? voice.lang : 'vi-VN';
        const style = state.voiceStyle || 'cute';
        const VOICE_STYLE_PARAMS = {
          cute: { pitch: 1.30, rateMul: 1.02 }, clear: { pitch: 1.48, rateMul: 1.07 },
          warm: { pitch: 0.94, rateMul: 0.94 }, fun: { pitch: 1.58, rateMul: 1.13 },
          calm: { pitch: 1.00, rateMul: 0.87 }, natural: { pitch: 1.08, rateMul: 1.00 },
          soft: { pitch: 1.16, rateMul: 0.91 }
        };
        const vsp = VOICE_STYLE_PARAMS[style] || VOICE_STYLE_PARAMS.cute;
        u.rate = Math.max(0.75, Math.min(1.25, rate * vsp.rateMul));
        u.pitch = vsp.pitch;
        u.volume = 1.0;
        u.onend = function () { finish(false); };
        u.onerror = function () { finish(false); };
        currentUtterance = u; // Giữ tham chiếu tránh GC trên iOS Safari

        const fallbackMs = Math.max(2000, Math.round((text.length * 85) / rate + 1500));
        const fallbackDeadline = Date.now() + fallbackMs + 30000;
        const fallbackCheck = function () {
          if (settled) return;
          const synth = window.speechSynthesis;
          const stillSpeaking = !!(synth && (synth.speaking || synth.pending));
          if (stillSpeaking && Date.now() < fallbackDeadline) {
            /* Utterance thật còn đang phát: chưa coi là xong, tránh bơm câu
               tiếp theo gây nói chồng/xếp chồng trên iOS. */
            speakFallbackTimer = window.setTimeout(fallbackCheck, 1000);
            return;
          }
          finish(false);
        };
        speakFallbackTimer = window.setTimeout(fallbackCheck, fallbackMs);

        window.speechSynthesis.speak(u);
      } catch (_) {
        finish(false);
      }
    };

    // Delay ngắn sau cancel() để tránh bug nuốt câu trên iOS WebKit
    if (item.afterCancel) {
      speakStartDelayTimer = window.setTimeout(startSpeech, 60);
    } else {
      startSpeech();
    }
  }

  function speak(text, opts) {
    const clean = typeof text === 'string' ? text.trim() : '';
    if (!clean) return Promise.resolve();
    const o = opts && typeof opts === 'object' ? opts : {};
    const priority = o.priority === 1 || o.priority === 3 ? o.priority : 2;
    const mood = o.mood || '';

    if (priority === 1) {
      if (isSpeaking || speakQueue.length > 0 || (Date.now() - lastSpeakEndTs < 4000)) {
        return Promise.resolve();
      }
    }

    return new Promise(function (resolve) {
      if (priority === 3) {
        const hadActive = isSpeaking;
        clearSpeakQueue();
        if (hadActive) stopSpeakingNow();
        speakQueue.unshift({ text: clean, mood: mood, priority: 3, resolve: resolve, afterCancel: hadActive });
        pumpSpeakQueue();
        return;
      }

      if (speakQueue.length >= 4) {
        const dropped = speakQueue.shift();
        if (dropped) dropped.resolve();
      }
      speakQueue.push({ text: clean, mood: mood, priority: priority, resolve: resolve, afterCancel: false });
      pumpSpeakQueue();
    });
  }

  // ---- Khởi tạo đối tượng toàn cục window.VF6 ----
  const VF6 = {
    state: state,
    bus: bus,
    speak: speak,
    toast: toast,
    addXP: addXP,
    pick: pick,
    pack: currentPack,
    line: line,
    normalizePack: normalizePack,
    audioCtx: null,
    ensureAudio: ensureAudio,
    sfx: sfx,
    svgIcon: svgIcon,
    renderIcons: renderIcons,
    goScreen: goScreen,
    attention: null,
    mochi: null,
    chill: null,
    stopSpeaking: function () { clearSpeakQueue(); stopSpeakingNow(); },
    listVoices: function () {
      refreshVoices();
      return cachedVoices.map(function (v) { return { name: v.name, lang: v.lang, localService: !!v.localService }; });
    },
    setVoiceName: function (name) {
      state.voiceName = String(name || '');
      saveSettings();
      bus.emit('settings', { state: state });
    },
    saveProfile: function (profile) { saveProfile(profile); renderDailyHoroscope(); }
  };
  window.VF6 = VF6;

  // ---- Quản lý UI quyền ở màn khởi động ----
  function setPermStatus(key, ok) {
    const li = document.querySelector('#start-perm-list li[data-perm="' + key + '"]');
    if (!li) return;
    li.classList.remove('ok', 'fail');
    li.classList.add(ok ? 'ok' : 'fail');
  }

  // ---- WakeLock ----
  let wakeLockSentinel = null;

  async function requestWakeLock() {
    if (!('wakeLock' in navigator) || typeof navigator.wakeLock.request !== 'function') {
      setPermStatus('wakelock', false);
      return false;
    }
    try {
      wakeLockSentinel = await navigator.wakeLock.request('screen');
      wakeLockSentinel.addEventListener('release', function () {
        wakeLockSentinel = null;
      });
      setPermStatus('wakelock', true);
      return true;
    } catch (_) {
      setPermStatus('wakelock', false);
      return false;
    }
  }

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && state.started && !wakeLockSentinel) {
      requestWakeLock();
    }
  });

  // ---- Đồng hồ & chống burn-in OLED ----
  function updateClock() {
    const el = $('st-clock');
    if (!el) return;
    const d = new Date();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    el.textContent = hh + ':' + mm;
  }

  function shiftOledElements() {
    const els = document.querySelectorAll('.oled-shift');
    const dx = Math.floor(Math.random() * 5) - 2; // -2..2px
    const dy = Math.floor(Math.random() * 5) - 2;
    for (let i = 0; i < els.length; i++) {
      els[i].style.transform = 'translate(' + dx + 'px, ' + dy + 'px)';
    }
  }

  // ---- Phát hiện sự kiện lái ('drive') ----
  const driveCooldowns = Object.create(null);
  let brakeStartTs = 0;
  let turnLeftStartTs = 0;
  let turnRightStartTs = 0;
  let overspeedStartTs = 0;
  let isMovingState = false;
  let hasMovedOnce = false;
  let redlightFiredThisStop = false;
  let lastLongDriveHour = 0;

  function emitDriveEvent(type, value, force) {
    const now = Date.now();
    const cd = type === 'overspeed' ? 60000 : 12000;
    if (!force && driveCooldowns[type] && now - driveCooldowns[type] < cd) return false;
    driveCooldowns[type] = now;
    bus.emit('drive', { type: type, value: value });
    return true;
  }

  function checkMotionDriveEvents(gx, gy) {
    if (!state.started) return;
    const now = Date.now();

    // Phanh gắt: gy < -0.38 giữ >= 200ms khi speed > 8 hoặc demo
    if (gy < -0.38 && (state.speedKmh > 8 || state.demo)) {
      if (!brakeStartTs) brakeStartTs = now;
      else if (now - brakeStartTs >= 200) {
        emitDriveEvent('brake', Number(gy.toFixed(2)), false);
        brakeStartTs = now + 500;
      }
    } else {
      brakeStartTs = 0;
    }

    // Rẽ trái: gx < -0.30 giữ >= 400ms
    if (gx < -0.30) {
      if (!turnLeftStartTs) turnLeftStartTs = now;
      else if (now - turnLeftStartTs >= 400) {
        emitDriveEvent('turn-left', Number(gx.toFixed(2)), false);
        turnLeftStartTs = now + 600;
      }
    } else {
      turnLeftStartTs = 0;
    }

    // Rẽ phải: gx > 0.30 giữ >= 400ms
    if (gx > 0.30) {
      if (!turnRightStartTs) turnRightStartTs = now;
      else if (now - turnRightStartTs >= 400) {
        emitDriveEvent('turn-right', Number(gx.toFixed(2)), false);
        turnRightStartTs = now + 600;
      }
    } else {
      turnRightStartTs = 0;
    }
  }

  function checkSpeedDriveEvents(speed) {
    if (!state.started) return;
    const now = Date.now();

    // Vượt tốc độ liên tục 3s (cooldown 60s)
    if (speed > state.speedLimit) {
      if (!overspeedStartTs) overspeedStartTs = now;
      else if (now - overspeedStartTs >= 3000) {
        emitDriveEvent('overspeed', Math.round(speed), false);
        overspeedStartTs = now;
      }
    } else {
      overspeedStartTs = 0;
    }

    // Bắt đầu lăn bánh / dừng xe
    if (!isMovingState && speed > 8) {
      isMovingState = true;
      hasMovedOnce = true;
      state.stoppedSince = null;
      redlightFiredThisStop = false;
      emitDriveEvent('start-moving', Math.round(speed), false);
    } else if (isMovingState && speed < 3) {
      isMovingState = false;
      state.stoppedSince = now;
      redlightFiredThisStop = false;
      emitDriveEvent('stop', 0, false);
    } else if (!isMovingState && speed < 3 && hasMovedOnce && state.stoppedSince === null) {
      state.stoppedSince = now;
    }
  }

  function tickDriveTimers() {
    if (!state.started) return;
    const now = Date.now();

    if (state.speedKmh > 5) {
      state.movingSec += 1;
      const hours = Math.floor(state.movingSec / 3600);
      if (hours > lastLongDriveHour) {
        lastLongDriveHour = hours;
        emitDriveEvent('long-drive', hours, false);
      }
    }

    if (hasMovedOnce && !isMovingState && state.stoppedSince !== null && !redlightFiredThisStop) {
      const stopSec = (now - state.stoppedSince) / 1000;
      if (stopSec >= 45) {
        if (emitDriveEvent('redlight', Math.round(stopSec), false)) {
          redlightFiredThisStop = true;
        }
      }
    }
  }

  // ---- Cảm biến chuyển động (hệ quy chiếu xe) ----
  let motionAttached = false;
  let gravReady = false;
  let gravX = 0;
  let gravY = 0;
  let gravZ = 0;
  let biasX = 0;
  let biasY = 0;
  let biasZ = 0;
  let lastMotionEmitTs = 0;
  let simMotionActive = false;

  function onDeviceMotion(ev) {
    if (simMotionActive) return;
    const acc = ev.acceleration;
    const accG = ev.accelerationIncludingGravity;
    let ax = 0;
    let ay = 0;
    let az = 0;

    if (acc && acc.x !== null && acc.y !== null && acc.z !== null) {
      ax = acc.x;
      ay = acc.y;
      az = acc.z;
    } else if (accG && accG.x !== null && accG.y !== null && accG.z !== null) {
      if (!gravReady) {
        gravX = accG.x;
        gravY = accG.y;
        gravZ = accG.z;
        gravReady = true;
      } else {
        const gAlpha = 0.85;
        gravX = gAlpha * gravX + (1 - gAlpha) * accG.x;
        gravY = gAlpha * gravY + (1 - gAlpha) * accG.y;
        gravZ = gAlpha * gravZ + (1 - gAlpha) * accG.z;
      }
      ax = accG.x - gravX;
      ay = accG.y - gravY;
      az = accG.z - gravZ;
    } else {
      return;
    }

    const deg = typeof window.orientation === 'number'
      ? window.orientation
      : (window.screen && window.screen.orientation && typeof window.screen.orientation.angle === 'number'
          ? window.screen.orientation.angle
          : 0);
    const theta = (deg * Math.PI) / 180;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);

    const lateral = ax * cosT - ay * sinT;
    const longitudinal = -az;
    const vertical = ax * sinT + ay * cosT;

    const rawGx = lateral / 9.81;
    const rawGy = longitudinal / 9.81;
    const rawGz = vertical / 9.81;

    // Tự hiệu chỉnh bias rất chậm khi xe đứng yên
    if (state.speedKmh < 3) {
      biasX += (rawGx - biasX) * 0.01;
      biasY += (rawGy - biasY) * 0.01;
      biasZ += (rawGz - biasZ) * 0.01;
    }

    // Lọc low-pass alpha = 0.2
    const alpha = 0.2;
    state.gx += alpha * ((rawGx - biasX) - state.gx);
    state.gy += alpha * ((rawGy - biasY) - state.gy);
    state.gz += alpha * ((rawGz - biasZ) - state.gz);
    state.gMag = Math.sqrt(state.gx * state.gx + state.gy * state.gy);

    checkMotionDriveEvents(state.gx, state.gy);

    const now = Date.now();
    if (now - lastMotionEmitTs >= 50) {
      lastMotionEmitTs = now;
      bus.emit('motion', {
        gx: state.gx,
        gy: state.gy,
        gz: state.gz,
        gMag: state.gMag
      });
    }
  }

  function attachMotionListener() {
    if (motionAttached || !('DeviceMotionEvent' in window)) return;
    window.addEventListener('devicemotion', onDeviceMotion, { passive: true });
    motionAttached = true;
  }

  // ---- GPS & demo GPS ----
  let gpsWatchId = null;
  let prevGpsSample = null;
  let slopeAnchor = null;
  let smoothedSpeed = 0;
  let demoGpsTimer = null;
  let demoLat = DEMO_BASE_LAT;
  let demoLng = DEMO_BASE_LNG;
  let demoHeading = 35;
  let demoAlt = 12;

  function setGpsChip(status, text) {
    const chip = $('st-gps');
    if (!chip) return;
    chip.classList.remove('ok', 'wait', 'off');
    chip.classList.add(status);
    chip.textContent = text;
  }

  function updateStatusSpeed(speedKmh) {
    const el = $('st-speed');
    if (!el) return;
    el.textContent = Math.round(speedKmh) + ' km/h';
  }

  function emitGpsPayload(payload) {
    state.lat = payload.lat;
    state.lng = payload.lng;
    state.speedKmh = payload.speedKmh;
    state.altitude = payload.altitude;
    state.accuracy = payload.accuracy;
    state.heading = payload.heading;
    state.slopePct = payload.slopePct;
    state.lastGps = payload;
    updateStatusSpeed(payload.speedKmh);
    bus.emit('gps', payload);
    checkSpeedDriveEvents(payload.speedKmh);
  }

  function handleRealGpsPosition(pos) {
    const c = pos.coords;
    const ts = typeof pos.timestamp === 'number' ? pos.timestamp : Date.now();
    const acc = typeof c.accuracy === 'number' ? c.accuracy : 99;
    const alt = typeof c.altitude === 'number' && Number.isFinite(c.altitude) ? c.altitude : state.altitude;
    const heading = typeof c.heading === 'number' && Number.isFinite(c.heading) ? c.heading : state.heading;

    let rawSpeed = 0;
    if (typeof c.speed === 'number' && Number.isFinite(c.speed) && c.speed >= 0) {
      rawSpeed = c.speed * 3.6;
    } else if (prevGpsSample) {
      const dt = (ts - prevGpsSample.ts) / 1000;
      if (dt > 0.2) {
        const dist = haversineMeters(prevGpsSample.lat, prevGpsSample.lng, c.latitude, c.longitude);
        const calc = (dist / dt) * 3.6;
        if (calc >= 0 && calc < 250) rawSpeed = calc;
      }
    }

    // Làm mượt tốc độ bằng EMA
    const speedAlpha = 0.35;
    smoothedSpeed = smoothedSpeed === 0 ? rawSpeed : (speedAlpha * rawSpeed + (1 - speedAlpha) * smoothedSpeed);
    if (smoothedSpeed < 0.8 && rawSpeed < 0.8) smoothedSpeed = 0;

    // Tính độ dốc (%) khi quãng đường >= 25m
    let slopePct = state.slopePct;
    if (typeof c.altitude === 'number' && Number.isFinite(c.altitude)) {
      if (!slopeAnchor) {
        slopeAnchor = { lat: c.latitude, lng: c.longitude, alt: c.altitude };
      } else {
        const dAnchor = haversineMeters(slopeAnchor.lat, slopeAnchor.lng, c.latitude, c.longitude);
        if (dAnchor >= 25) {
          const rawSlope = ((c.altitude - slopeAnchor.alt) / dAnchor) * 100;
          slopePct = Math.max(-30, Math.min(30, rawSlope));
          slopeAnchor = { lat: c.latitude, lng: c.longitude, alt: c.altitude };
        }
      }
    }

    prevGpsSample = { lat: c.latitude, lng: c.longitude, ts: ts };
    setPermStatus('gps', true);
    setGpsChip('ok', 'GPS ±' + Math.round(acc) + 'm');

    emitGpsPayload({
      lat: c.latitude,
      lng: c.longitude,
      speedKmh: smoothedSpeed,
      altitude: alt,
      accuracy: acc,
      heading: heading,
      slopePct: slopePct,
      timestamp: ts
    });
  }

  let gpsDeniedToastAt = 0;
  function handleRealGpsError(err) {
    if (err && err.code === 1) {
      setPermStatus('gps', false);
      setGpsChip('off', 'Bật GPS');
      if (Date.now() - gpsDeniedToastAt > 12000) {
        gpsDeniedToastAt = Date.now();
        toast('GPS chưa được cấp quyền. Chạm “Bật GPS”, hoặc vào Cài đặt iPhone → Safari → Vị trí → Cho phép.');
      }
    } else if (err && err.code === 3) {
      setGpsChip('wait', 'Đang dò GPS…');
    } else {
      setGpsChip('off', 'Bật GPS');
    }
  }

  function startRealGps() {
    if (window.location.protocol !== 'https:' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
      setPermStatus('gps', false);
      setGpsChip('off', 'GPS cần HTTPS');
      toast('GPS chỉ hoạt động khi mở app qua HTTPS (GitHub Pages) hoặc bản đã cài.');
      return false;
    }
    if (!navigator.geolocation || typeof navigator.geolocation.watchPosition !== 'function') {
      setPermStatus('gps', false);
      setGpsChip('off', 'GPS không hỗ trợ');
      return false;
    }
    setGpsChip('wait', 'Xin quyền GPS…');
    try {
      // getCurrentPosition triggers the iOS permission prompt immediately in the tap gesture.
      navigator.geolocation.getCurrentPosition(handleRealGpsPosition, handleRealGpsError, {
        enableHighAccuracy: true, maximumAge: 0, timeout: 15000
      });
      if (gpsWatchId !== null) navigator.geolocation.clearWatch(gpsWatchId);
      gpsWatchId = navigator.geolocation.watchPosition(
        handleRealGpsPosition,
        handleRealGpsError,
        { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 }
      );
      return true;
    } catch (_) {
      setPermStatus('gps', false);
      setGpsChip('off', 'Bật GPS');
      return false;
    }
  }
  VF6.requestGps = startRealGps;

  function startDemoGpsLoop() {
    if (demoGpsTimer) return;
    setGpsChip('ok', 'DEMO ±3m');
    demoGpsTimer = window.setInterval(function () {
      if (!state.demo || !state.started) return;
      const spdMs = Math.max(0, state.speedKmh) / 3.6;
      const distM = spdMs * 1.0;
      if (distM > 0) {
        demoHeading = (demoHeading + (Math.random() - 0.5) * 4 + 360) % 360;
        const rad = (demoHeading * Math.PI) / 180;
        const dLat = (distM * Math.cos(rad)) / 111320;
        const dLng = (distM * Math.sin(rad)) / (111320 * Math.cos((demoLat * Math.PI) / 180));
        demoLat += dLat;
        demoLng += dLng;
        demoAlt += (Math.random() - 0.48) * 0.4;
      }
      const slopePct = distM > 2 ? ((Math.random() - 0.5) * 2.5) : state.slopePct;
      emitGpsPayload({
        lat: demoLat,
        lng: demoLng,
        speedKmh: state.speedKmh,
        altitude: Number(demoAlt.toFixed(1)),
        accuracy: 3,
        heading: Math.round(demoHeading),
        slopePct: Number(slopePct.toFixed(1)),
        timestamp: Date.now()
      });
    }, 1000);
  }

  // ---- Khởi động qua cú chạm #btn-start / #btn-demo ----
  let isStarting = false;

  function buildGreeting(demo) {
    const h = new Date().getHours();
    if (h >= 22 || h < 4) return line('night');
    let prefix = 'Chào buổi sáng! ';
    if (h >= 11 && h < 14) prefix = 'Chào buổi trưa! ';
    else if (h >= 14 && h < 18) prefix = 'Chào buổi chiều! ';
    else if (h >= 18 && h < 22) prefix = 'Chào buổi tối! ';
    if (demo) prefix = 'Chế độ demo đã sẵn sàng! ';
    return prefix + line('start');
  }

  function startAttentionAsync() {
    if (!VF6.attention || typeof VF6.attention.start !== 'function') {
      setPermStatus('camera', false);
      return;
    }
    try {
      const p = VF6.attention.start();
      if (p && typeof p.then === 'function') {
        p.then(function () {
          setPermStatus('camera', true);
        }).catch(function () {
          setPermStatus('camera', false);
        });
      } else {
        setPermStatus('camera', true);
      }
    } catch (_) {
      setPermStatus('camera', false);
    }
  }

  async function handleStartClick() {
    if (isStarting || state.started) return;
    isStarting = true;

    // iOS: xin GPS + camera + mở khóa âm thanh NGAY trong cú chạm, trước mọi await.
    // Nếu await quyền chuyển động trước, Safari có thể nuốt mất prompt GPS/camera.
    startRealGps();
    startAttentionAsync();
    const ttsOkEarly = unlockTTS();
    setPermStatus('voice', ttsOkEarly);
    ensureAudio();

    // a) Xin quyền cảm biến chuyển động
    try {
      if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
        const perm = await DeviceMotionEvent.requestPermission();
        if (perm === 'granted') {
          attachMotionListener();
          setPermStatus('motion', true);
        } else {
          setPermStatus('motion', false);
        }
      } else if ('DeviceMotionEvent' in window) {
        attachMotionListener();
        setPermStatus('motion', true);
      } else {
        setPermStatus('motion', false);
      }
    } catch (_) {
      setPermStatus('motion', false);
    }

    // GPS/camera/TTS đã được xin đồng bộ ở đầu hàm để giữ user-gesture trên iOS.
    // f) Giữ sáng màn hình WakeLock
    requestWakeLock();

    const overlay = $('start-overlay');
    if (overlay) overlay.classList.remove('open');

    state.started = true;
    state.demo = false;
    state.driveStartTs = Date.now();
    isStarting = false;

    sfx('chime');
    bus.emit('engine:start', { demo: false });
    speak(buildGreeting(false), { priority: 3, mood: 'happy' });
  }

  function handleDemoClick() {
    if (isStarting || state.started) return;
    isStarting = true;

    const ttsOk = unlockTTS();
    setPermStatus('voice', ttsOk);
    ensureAudio();
    startAttentionAsync();
    requestWakeLock();

    const overlay = $('start-overlay');
    if (overlay) overlay.classList.remove('open');

    syncSettingsControls();
    if (VF6.v4 && typeof VF6.v4.goToScreenId === 'function') {
      VF6.v4.goToScreenId('settings');
    }

    state.started = true;
    state.demo = true;
    state.driveStartTs = Date.now();
    isStarting = false;

    startDemoGpsLoop();
    sfx('chime');
    bus.emit('engine:start', { demo: true });
    speak(buildGreeting(true), { priority: 3, mood: 'cool' });
  }

  function endJourney() {
    clearSpeakQueue();
    stopSpeakingNow();
    if (gpsWatchId !== null && navigator.geolocation) {
      try { navigator.geolocation.clearWatch(gpsWatchId); } catch (_) {}
      gpsWatchId = null;
    }
    if (demoGpsTimer) {
      window.clearInterval(demoGpsTimer);
      demoGpsTimer = null;
    }
    if (wakeLockSentinel && typeof wakeLockSentinel.release === 'function') {
      try { wakeLockSentinel.release(); } catch (_) {}
      wakeLockSentinel = null;
    }
    if (window.__vf6WakeLock && typeof window.__vf6WakeLock.release === 'function') {
      try { window.__vf6WakeLock.release(); } catch (_) {}
      window.__vf6WakeLock = null;
    }
    if (VF6.attention && typeof VF6.attention.stop === 'function') {
      try { VF6.attention.stop({ keepPref: true }); } catch (_) {}
    }
    if (VF6.tracker && typeof VF6.tracker.stopTrip === 'function') {
      try { VF6.tracker.stopTrip(); } catch (_) {}
    }
    document.body.classList.remove('v61-clock-full', 'v62-clock-full', 'v63-led-neon-full');
    ['chill-full', 'led-overlay', 'dim-overlay', 'v5-more-sheet'].forEach(function (id) {
      const el = $(id);
      if (el) el.classList.remove('open');
    });
    const alertBox = $('mochi-alert');
    if (alertBox) alertBox.classList.remove('show', 'lv1', 'lv2', 'lv3');

    state.started = false;
    state.demo = false;
    state.speedKmh = 0;
    isStarting = false;
    isMovingState = false;
    state.stoppedSince = null;
    updateStatusSpeed(0);

    const overlay = $('start-overlay');
    if (overlay) overlay.classList.add('open');

    sfx('tick');
    bus.emit('engine:stop', {});
    toast('Đã kết thúc hành trình — nghỉ ngơi nhé bác tài!');
  }
  VF6.endJourney = endJourney;

  // ---- Điều hướng deck ngang (scroll-snap) ----
  let scrollRafId = 0;

  function visibleScreenEls() {
    const deck = $('deck');
    if (!deck) return [];
    return Array.prototype.filter.call(deck.querySelectorAll('.screen'), function (el) {
      return !el.classList.contains('v4-hidden-screen');
    });
  }
  function screenIdAt(idx) {
    const els = visibleScreenEls();
    const el = els[Math.max(0, Math.min(els.length - 1, idx))];
    return el ? (el.getAttribute('data-screen-id') || '') : '';
  }

  function updateNavDots(activeIdx) {
    const dots = document.querySelectorAll('nav.nav-dots .nav-dot');
    for (let i = 0; i < dots.length; i++) {
      const idx = parseInt(dots[i].getAttribute('data-i'), 10);
      dots[i].classList.toggle('active', idx === activeIdx);
    }
  }

  function goScreen(i) {
    const deck = $('deck');
    const count = Math.max(1, visibleScreenEls().length);
    const idx = Math.max(0, Math.min(count - 1, parseInt(i, 10) || 0));
    if (deck && deck.clientWidth > 0) {
      deck.scrollTo({ left: idx * deck.clientWidth, behavior: 'smooth' });
    }
    const id = screenIdAt(idx);
    if (state.activeScreen !== idx || state.activeScreenId !== id) {
      state.activeScreen = idx;
      state.activeScreenId = id;
      updateNavDots(idx);
      bus.emit('screen', { index: idx, id: id });
    } else {
      updateNavDots(idx);
    }
  }

  function initDeckNavigation() {
    const deck = $('deck');
    if (deck) {
      deck.addEventListener('scroll', function () {
        if (scrollRafId) return;
        scrollRafId = window.requestAnimationFrame(function () {
          scrollRafId = 0;
          const w = deck.clientWidth;
          if (w <= 0) return;
          const count = Math.max(1, visibleScreenEls().length);
          const idx = Math.max(0, Math.min(count - 1, Math.round(deck.scrollLeft / w)));
          const id = screenIdAt(idx);
          if (idx !== state.activeScreen || id !== state.activeScreenId) {
            state.activeScreen = idx;
            state.activeScreenId = id;
            updateNavDots(idx);
            bus.emit('screen', { index: idx, id: id });
          }
        });
      }, { passive: true });
    }

    const dots = document.querySelectorAll('nav.nav-dots .nav-dot');
    for (let i = 0; i < dots.length; i++) {
      dots[i].addEventListener('click', function (ev) {
        const idx = parseInt(ev.currentTarget.getAttribute('data-i'), 10);
        if (!Number.isNaN(idx)) {
          sfx('tick');
          goScreen(idx);
        }
      });
    }

    let resizeTimer = null;
    const snapCurrent = function () {
      const d = $('deck');
      if (d && d.clientWidth > 0) {
        d.scrollLeft = state.activeScreen * d.clientWidth;
      }
    };
    window.addEventListener('resize', function () {
      snapCurrent();
      if (resizeTimer) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(snapCurrent, 120);
    });
    window.addEventListener('orientationchange', function () {
      window.setTimeout(snapCurrent, 80);
      window.setTimeout(snapCurrent, 260);
    });

    updateNavDots(state.activeScreen);
  }

  // ---- Cài đặt & nút tắt tiếng ----
  function updateMuteButtonUI() {
    const btn = $('btn-mute');
    if (!btn) return;
    const iconName = state.ttsEnabled ? 'volume' : 'volume-off';
    btn.classList.toggle('muted', !state.ttsEnabled);
    btn.setAttribute('aria-pressed', state.ttsEnabled ? 'false' : 'true');
    const holder = btn.querySelector('.ic, [data-icon]');
    if (holder) {
      holder.setAttribute('data-icon', iconName);
      holder.innerHTML = svgIcon(iconName);
    } else {
      btn.innerHTML = svgIcon(iconName);
    }
  }

  function syncSettingsControls() {
    const chatSel = $('set-chat-level');
    const limitSel = $('set-speed-limit');
    const attnSel = $('set-attn-sensitivity');
    const rateInput = $('set-voice-rate');
    const camChk = $('set-show-cam');
    const voiceStyleSel = $('set-voice-style');

    if (chatSel) chatSel.value = state.chatLevel;
    if (voiceStyleSel) voiceStyleSel.value = state.voiceStyle || 'cute';
    if (limitSel) limitSel.value = String(state.speedLimit);
    if (attnSel) attnSel.value = state.attnSensitivity;
    if (rateInput) rateInput.value = String(state.voiceRate);
    if (camChk) camChk.checked = state.showCam;
    updateMuteButtonUI();
  }

  function emitSettingsChanged() {
    saveSettings();
    bus.emit('settings', { state: state });
  }

  function initSettingsUI() {
    const sheet = $('settings-sheet');
    const btnOpen = $('btn-settings');
    const btnClose = $('btn-settings-close');
    const btnMute = $('btn-mute');
    let prevScreenBeforeSettings = 'mochi';

    function openSettingsScreen() {
      syncSettingsControls();
      const cur = state.activeScreenId || 'mochi';
      if (cur === 'settings') {
        const backTarget = prevScreenBeforeSettings && prevScreenBeforeSettings !== 'settings' ? prevScreenBeforeSettings : 'mochi';
        if (VF6.v4 && typeof VF6.v4.goToScreenId === 'function') {
          if (!VF6.v4.goToScreenId(backTarget)) goScreen(0);
        } else {
          goScreen(0);
        }
        return;
      }
      prevScreenBeforeSettings = cur;
      if (VF6.v4 && typeof VF6.v4.goToScreenId === 'function') {
        if (!VF6.v4.goToScreenId('settings')) {
          const fav = $('v4-fav-only');
          if (fav && fav.checked) { fav.checked = false; fav.dispatchEvent(new Event('change')); }
          const focus = $('v4-focus-preset');
          if (focus && focus.classList.contains('on')) focus.click();
          window.setTimeout(function () { VF6.v4.goToScreenId('settings'); }, 60);
        }
      } else if (sheet) {
        sheet.classList.toggle('open');
      }
    }
    function closeSettingsScreen() {
      const backTarget = prevScreenBeforeSettings && prevScreenBeforeSettings !== 'settings' ? prevScreenBeforeSettings : 'mochi';
      if (VF6.v4 && typeof VF6.v4.goToScreenId === 'function') {
        if (!VF6.v4.goToScreenId(backTarget)) goScreen(0);
      } else if (sheet) {
        sheet.classList.remove('open');
      }
    }
    VF6.openSettings = openSettingsScreen;
    VF6.closeSettings = closeSettingsScreen;

    if (btnOpen) {
      btnOpen.addEventListener('click', function () {
        sfx('tick');
        openSettingsScreen();
      });
    }
    if (btnClose) {
      btnClose.addEventListener('click', function () {
        sfx('tick');
        closeSettingsScreen();
      });
    }
    const btnBack = $('v64-settings-back');
    if (btnBack) {
      btnBack.addEventListener('click', function () {
        sfx('tick');
        closeSettingsScreen();
      });
    }
    bus.on('screen', function (ev) {
      if (ev && ev.id && ev.id !== 'settings') prevScreenBeforeSettings = ev.id;
      if (btnOpen) btnOpen.classList.toggle('on', Boolean(ev && ev.id === 'settings'));
    });
    if (btnMute) {
      btnMute.addEventListener('click', function () {
        state.ttsEnabled = !state.ttsEnabled;
        if (!state.ttsEnabled && hasTTS) {
          try { window.speechSynthesis.cancel(); } catch (_) {}
          stopSpeakingNow();
          clearSpeakQueue();
        }
        updateMuteButtonUI();
        toast(state.ttsEnabled ? 'Đã bật giọng nói' : 'Đã tắt giọng nói');
        emitSettingsChanged();
      });
    }

    const chatSel = $('set-chat-level');
    if (chatSel) {
      chatSel.addEventListener('change', function () {
        state.chatLevel = chatSel.value;
        emitSettingsChanged();
      });
    }
    const limitSel = $('set-speed-limit');
    if (limitSel) {
      limitSel.addEventListener('change', function () {
        const val = parseInt(limitSel.value, 10);
        if (Number.isFinite(val)) state.speedLimit = val;
        emitSettingsChanged();
      });
    }
    const attnSel = $('set-attn-sensitivity');
    if (attnSel) {
      attnSel.addEventListener('change', function () {
        state.attnSensitivity = attnSel.value;
        emitSettingsChanged();
      });
    }
    const rateInput = $('set-voice-rate');
    if (rateInput) {
      rateInput.addEventListener('input', function () {
        const val = parseFloat(rateInput.value);
        if (Number.isFinite(val)) state.voiceRate = Math.min(1.3, Math.max(0.8, val));
        emitSettingsChanged();
      });
    }
    const voiceStyleSel = $('set-voice-style');
    if (voiceStyleSel) {
      voiceStyleSel.addEventListener('change', function () {
        state.voiceStyle = voiceStyleSel.value;
        emitSettingsChanged();
        speak('Mochi đổi giọng rồi nè, nghe có dễ thương hơn không?', { priority: 3, mood: 'happy' });
      });
    }
    const voiceTestBtn = $('btn-voice-test');
    if (voiceTestBtn) {
      voiceTestBtn.addEventListener('click', function () {
        state.ttsEnabled = true;
        updateMuteButtonUI();
        speak('Xin chào bác tài, Mochi đây! Mình sẽ đồng hành thật nhẹ nhàng và tỉnh táo trên mọi cung đường nhé.', { priority: 3, mood: 'happy' });
      });
    }
    const camChk = $('set-show-cam');
    if (camChk) {
      camChk.addEventListener('change', function () {
        state.showCam = Boolean(camChk.checked);
        emitSettingsChanged();
      });
    }

    syncSettingsControls();
  }

  // ---- Bộ giả lập (hoạt động cả khi không demo) ----
  let simMotionTimer = null;
  let simAttnTimers = [];

  function clearSimAttnTimers() {
    while (simAttnTimers.length > 0) {
      window.clearTimeout(simAttnTimers.pop());
    }
  }

  function runSimMotionPulse(targetGx, targetGy, durationMs) {
    if (simMotionTimer) {
      window.clearInterval(simMotionTimer);
      simMotionTimer = null;
    }
    simMotionActive = true;
    const endAt = Date.now() + durationMs;
    const tick = function () {
      const now = Date.now();
      if (now >= endAt) {
        window.clearInterval(simMotionTimer);
        simMotionTimer = null;
        simMotionActive = false;
        state.gx = 0;
        state.gy = 0;
        state.gz = 0;
        state.gMag = 0;
        bus.emit('motion', { gx: 0, gy: 0, gz: 0, gMag: 0 });
        return;
      }
      state.gx = targetGx;
      state.gy = targetGy;
      state.gz = 0;
      state.gMag = Math.sqrt(targetGx * targetGx + targetGy * targetGy);
      bus.emit('motion', {
        gx: state.gx,
        gy: state.gy,
        gz: state.gz,
        gMag: state.gMag
      });
    };
    tick();
    simMotionTimer = window.setInterval(tick, 50);
  }

  function emitSimGpsSpeed(speed) {
    const lat = state.lat !== null ? state.lat : demoLat;
    const lng = state.lng !== null ? state.lng : demoLng;
    const slider = $('sim-speed');
    if (slider) slider.value = String(Math.round(speed));
    emitGpsPayload({
      lat: lat,
      lng: lng,
      speedKmh: speed,
      altitude: state.altitude !== null ? state.altitude : demoAlt,
      accuracy: state.accuracy !== null ? state.accuracy : 5,
      heading: state.heading !== null ? state.heading : 0,
      slopePct: state.slopePct || 0,
      timestamp: Date.now()
    });
  }

  function emitAttentionState(attnState, level, sec) {
    state.attention = attnState;
    bus.emit('attention', { state: attnState, level: level, sec: sec });
  }

  function initSimulators() {
    const simBrake = $('sim-brake');
    const simLeft = $('sim-left');
    const simRight = $('sim-right');
    const simOverspeed = $('sim-overspeed');
    const simRedlight = $('sim-redlight');
    const simDistract = $('sim-distract');
    const simDrowsy = $('sim-drowsy');
    const simSpeed = $('sim-speed');

    if (simBrake) {
      simBrake.addEventListener('click', function () {
        runSimMotionPulse(0, -0.6, 700);
        emitDriveEvent('brake', -0.6, true);
      });
    }
    if (simLeft) {
      simLeft.addEventListener('click', function () {
        runSimMotionPulse(-0.45, 0, 1200);
        emitDriveEvent('turn-left', -0.45, true);
      });
    }
    if (simRight) {
      simRight.addEventListener('click', function () {
        runSimMotionPulse(0.45, 0, 1200);
        emitDriveEvent('turn-right', 0.45, true);
      });
    }
    if (simOverspeed) {
      simOverspeed.addEventListener('click', function () {
        const spd = state.speedLimit + 15;
        emitSimGpsSpeed(spd);
        emitDriveEvent('overspeed', spd, true);
      });
    }
    if (simRedlight) {
      simRedlight.addEventListener('click', function () {
        emitSimGpsSpeed(0);
        emitDriveEvent('redlight', 45, true);
      });
    }
    if (simDistract) {
      simDistract.addEventListener('click', function () {
        clearSimAttnTimers();
        emitAttentionState('distracted', 1, 2);
        simAttnTimers.push(window.setTimeout(function () {
          emitAttentionState('distracted', 2, 3.5);
        }, 1500));
        simAttnTimers.push(window.setTimeout(function () {
          emitAttentionState('focused', 0, 0);
        }, 6500));
      });
    }
    if (simDrowsy) {
      simDrowsy.addEventListener('click', function () {
        clearSimAttnTimers();
        emitAttentionState('drowsy', 3, 1.5);
        simAttnTimers.push(window.setTimeout(function () {
          emitAttentionState('focused', 0, 0);
        }, 6000));
      });
    }
    if (simSpeed) {
      simSpeed.value = String(Math.round(state.speedKmh));
      simSpeed.addEventListener('input', function () {
        const val = parseFloat(simSpeed.value);
        if (Number.isFinite(val)) {
          emitSimGpsSpeed(Math.max(0, Math.min(130, val)));
        }
      });
    }
  }

  // ---- Màn 5: Lịch tuần, tử vi, LED, DIM, SOS ----
  let sosAlarmTimer = null;

  function renderWeekCalendar() {
    const wrap = $('week-calendar');
    if (!wrap) return;
    const now = new Date();
    const todayIdx = (now.getDay() + 6) % 7; // 0 = T2 ... 6 = CN
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - todayIdx);
    wrap.innerHTML = '';
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
      const cell = document.createElement('div');
      cell.className = 'day' + (i === todayIdx ? ' today' : '');
      const lbl = document.createElement('b');
      lbl.textContent = DAY_LABELS[i];
      const num = document.createElement('span');
      num.textContent = String(d.getDate());
      cell.appendChild(lbl);
      cell.appendChild(num);
      wrap.appendChild(cell);
    }
  }

  let cachedProfile = null;
  function readProfile() {
    if (cachedProfile) return { name: cachedProfile.name, dob: cachedProfile.dob };
    try {
      const raw = localStorage.getItem(STORAGE_PROFILE_KEY);
      const p = raw ? JSON.parse(raw) : {};
      cachedProfile = { name: String(p.name || '').trim(), dob: String(p.dob || '').trim() };
    } catch (_) { cachedProfile = { name: '', dob: '' }; }
    return { name: cachedProfile.name, dob: cachedProfile.dob };
  }
  function saveProfile(profile) {
    cachedProfile = { name: String(profile.name || '').trim(), dob: String(profile.dob || '').trim() };
    try { localStorage.setItem(STORAGE_PROFILE_KEY, JSON.stringify(cachedProfile)); } catch (_) {}
  }
  function zodiacInfo(dob) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dob || '');
    if (!m) return null;
    const year = Number(m[1]); const month = Number(m[2]); const day = Number(m[3]);
    const animals = ['Thân','Dậu','Tuất','Hợi','Tý','Sửu','Dần','Mão','Thìn','Tỵ','Ngọ','Mùi'];
    const stems = ['Canh','Tân','Nhâm','Quý','Giáp','Ất','Bính','Đinh','Mậu','Kỷ'];
    const napAm = ['Hải Trung Kim','Lư Trung Hỏa','Đại Lâm Mộc','Lộ Bàng Thổ','Kiếm Phong Kim','Sơn Đầu Hỏa','Giản Hạ Thủy','Thành Đầu Thổ','Bạch Lạp Kim','Dương Liễu Mộc','Tuyền Trung Thủy','Ốc Thượng Thổ','Tích Lịch Hỏa','Tùng Bách Mộc','Trường Lưu Thủy','Sa Trung Kim','Sơn Hạ Hỏa','Bình Địa Mộc','Bích Thượng Thổ','Kim Bạch Kim','Phúc Đăng Hỏa','Thiên Hà Thủy','Đại Dịch Thổ','Thoa Xuyến Kim','Tang Đố Mộc','Đại Khê Thủy','Sa Trung Thổ','Thiên Thượng Hỏa','Thạch Lựu Mộc','Đại Hải Thủy'];
    const cycleIdx = ((year - 1984) % 60 + 60) % 60;
    const signs = [[1,19,'Ma Kết'],[2,18,'Bảo Bình'],[3,20,'Song Ngư'],[4,19,'Bạch Dương'],[5,20,'Kim Ngưu'],[6,20,'Song Tử'],[7,22,'Cự Giải'],[8,22,'Sư Tử'],[9,22,'Xử Nữ'],[10,22,'Thiên Bình'],[11,21,'Bọ Cạp'],[12,21,'Nhân Mã'],[12,31,'Ma Kết']];
    let sign = 'Ma Kết';
    for (let i = 0; i < signs.length; i++) {
      if (month < signs[i][0] || (month === signs[i][0] && day <= signs[i][1])) { sign = signs[i][2]; break; }
    }
    const age = Math.max(0, new Date().getFullYear() - year);
    return { canChi: stems[year % 10] + ' ' + animals[year % 12], element: napAm[Math.floor(cycleIdx / 2)], sign: sign, age: age };
  }
  function renderProfileSummary() {
    const el = $('profile-summary');
    if (!el) return;
    const profile = readProfile();
    const z = zodiacInfo(profile.dob);
    if (!profile.name && !z) {
      el.textContent = 'Chưa có hồ sơ — nhập họ tên và ngày sinh để Mochi chúc riêng cho bạn.';
      return;
    }
    el.textContent = (profile.name || 'Bạn') + (z ? ' • ' + z.canChi + ' • mệnh ' + z.element + ' • ' + z.sign + ' • ' + z.age + ' tuổi' : '') + '. Hồ sơ đã tự lưu trên máy này.';
  }
  function renderDailyHoroscope() {
    const list = currentPack && Array.isArray(currentPack.horoscopes) ? currentPack.horoscopes : FALLBACK_PACK.horoscopes;
    const now = new Date();
    const profile = readProfile();
    const z = zodiacInfo(profile.dob);
    let seed = now.getFullYear() * 372 + (now.getMonth() + 1) * 31 + now.getDate();
    const seedText = profile.name + '|' + profile.dob;
    for (let i = 0; i < seedText.length; i++) seed += seedText.charCodeAt(i) * (i + 3);
    const item = list[Math.abs(seed) % list.length] || list[0];
    if (!item) return;
    const firstName = profile.name ? profile.name.split(/\s+/).pop() : '';
    const t = $('daily-horoscope-title');
    const body = $('daily-horoscope-text');
    const lucky = $('daily-lucky-number');
    if (t) t.textContent = firstName ? ('Lời chúc cho ' + firstName + ' hôm nay') : 'Thông điệp hôm nay';
    if (body) {
      body.textContent = (z ? ('Tuổi ' + z.canChi + ', mệnh ' + z.element + ', cung ' + z.sign + '. ') : '') + (item.advice || '');
    }
    if (lucky) lucky.textContent = String((Math.abs(seed) % 89) + 10);
    renderProfileSummary();
  }
  function initProfileUI() {
    const nameInput = $('profile-name');
    const dobInput = $('profile-dob');
    const profile = readProfile();
    if (nameInput) nameInput.value = profile.name;
    if (dobInput) dobInput.value = profile.dob;
    const onChange = function () {
      saveProfile({ name: nameInput ? nameInput.value.trim() : '', dob: dobInput ? dobInput.value : '' });
      renderDailyHoroscope();
    };
    if (nameInput) nameInput.addEventListener('input', onChange);
    if (dobInput) dobInput.addEventListener('change', onChange);
    renderProfileSummary();
  }
  let cachedLedHistory = null;
  function readLedHistory() {
    if (cachedLedHistory) return cachedLedHistory.slice();
    try {
      const raw = localStorage.getItem(STORAGE_LED_HISTORY_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      cachedLedHistory = Array.isArray(arr) ? arr.filter(function (x) { return typeof x === 'string' && x.trim(); }).slice(0, 8) : [];
    } catch (_) { cachedLedHistory = []; }
    return cachedLedHistory.slice();
  }
  function renderLedHistory() {
    const wrap = $('led-history');
    const input = $('led-text-input');
    if (!wrap) return;
    wrap.innerHTML = '';
    readLedHistory().forEach(function (text) {
      const chip = document.createElement('button');
      chip.type = 'button'; chip.className = 'led-chip'; chip.textContent = text; chip.title = text;
      chip.addEventListener('click', function () {
        if (input) { input.value = text; input.dispatchEvent(new Event('input', { bubbles: true })); }
      });
      wrap.appendChild(chip);
    });
  }
  function rememberLedText(text) {
    const clean = String(text || '').trim();
    if (!clean) return;
    const next = [clean].concat(readLedHistory().filter(function (x) { return x !== clean; })).slice(0, 8);
    cachedLedHistory = next.slice();
    try { localStorage.setItem(STORAGE_LED_HISTORY_KEY, JSON.stringify(next)); } catch (_) {}
    renderLedHistory();
  }

  function stopSosOverlay() {
    const overlay = $('sos-overlay');
    if (overlay) overlay.classList.remove('open');
    if (sosAlarmTimer) {
      window.clearInterval(sosAlarmTimer);
      sosAlarmTimer = null;
    }
  }

  function initScreen5Utilities() {
    renderWeekCalendar();
    initProfileUI();
    renderDailyHoroscope();

    const ledInput = $('led-text-input');
    const ledBtn = $('btn-led-fullscreen');
    const ledOverlay = $('led-overlay');
    const ledText = $('led-marquee-text');
    const ledClose = $('btn-led-close');

    if (ledInput) {
      try {
        ledInput.value = localStorage.getItem(STORAGE_LED_KEY) || 'XIN CHÀO';
      } catch (_) {
        ledInput.value = 'XIN CHÀO';
      }
      renderLedHistory();
      let ledSaveTimer = null;
      ledInput.addEventListener('input', function () {
        try { localStorage.setItem(STORAGE_LED_KEY, ledInput.value); } catch (_) {}
        const saveState = $('led-save-state');
        if (saveState) saveState.textContent = 'Đang tự lưu…';
        window.clearTimeout(ledSaveTimer);
        ledSaveTimer = window.setTimeout(function () {
          rememberLedText(ledInput.value);
          if (saveState) saveState.textContent = 'Đã tự lưu lúc ' + new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
        }, 650);
      });
      const ledClear = $('btn-led-clear');
      if (ledClear) ledClear.addEventListener('click', function () {
        cachedLedHistory = [];
        try { localStorage.removeItem(STORAGE_LED_HISTORY_KEY); } catch (_) {}
        renderLedHistory();
        toast('Đã xóa lịch sử LED');
      });
    }

    if (ledBtn && ledOverlay) {
      ledBtn.addEventListener('click', function () {
        sfx('tick');
        const val = ledInput && ledInput.value.trim() ? ledInput.value.trim() : 'XIN CHÀO';
        if (ledText) ledText.textContent = val;
        rememberLedText(val);
        ledOverlay.classList.add('open');
      });
    }

    if (ledClose && ledOverlay) {
      ledClose.addEventListener('click', function (ev) {
        ev.stopPropagation();
        ledOverlay.classList.remove('open');
      });
    }
    if (ledOverlay) {
      ledOverlay.addEventListener('click', function () {
        ledOverlay.classList.remove('open');
      });
    }

    const dimBtn = $('btn-oled-dim');
    const dimOverlay = $('dim-overlay');
    if (dimBtn && dimOverlay) {
      dimBtn.addEventListener('click', function () {
        dimOverlay.classList.add('open');
      });
      dimOverlay.addEventListener('click', function () {
        dimOverlay.classList.remove('open');
      });
    }

    const sosBtn = $('btn-sos-toggle');
    const sosOverlay = $('sos-overlay');
    const sosClose = $('btn-sos-close');
    if (sosBtn && sosOverlay) {
      sosBtn.addEventListener('click', function () {
        if (sosOverlay.classList.contains('open')) {
          stopSosOverlay();
          return;
        }
        ensureAudio();
        sosOverlay.classList.add('open');
        sfx('alarm');
        if (sosAlarmTimer) window.clearInterval(sosAlarmTimer);
        sosAlarmTimer = window.setInterval(function () {
          sfx('alarm');
        }, 2000);
      });
      sosOverlay.addEventListener('click', stopSosOverlay);
    }
    if (sosClose) {
      sosClose.addEventListener('click', function (ev) {
        ev.stopPropagation();
        stopSosOverlay();
      });
    }
  }

  // ---- Đăng ký Service Worker & chặn zoom iOS ----
  function initServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    try {
      navigator.serviceWorker.register('sw.js').catch(function () {});
      navigator.serviceWorker.addEventListener('controllerchange', function () {
        toast('Đã cập nhật phiên bản mới');
      });
    } catch (_) {
      // Bỏ qua khi không hỗ trợ SW (ví dụ file://)
    }
  }

  function initZoomGuard() {
    document.addEventListener('gesturestart', function (ev) {
      ev.preventDefault();
    }, { passive: false });
    document.addEventListener('gesturechange', function (ev) {
      ev.preventDefault();
    }, { passive: false });
    document.addEventListener('gestureend', function (ev) {
      ev.preventDefault();
    }, { passive: false });

    let lastTouchEnd = 0;
    document.addEventListener('touchend', function (ev) {
      const now = Date.now();
      if (now - lastTouchEnd <= 300) {
        const target = ev.target;
        const isInteractive = target && typeof target.closest === 'function' &&
          target.closest('button, input, select, textarea, a, label');
        if (!isInteractive) {
          ev.preventDefault();
        }
      }
      lastTouchEnd = now;
    }, { passive: false });
  }

  // ---- Lắng nghe sự kiện nội bộ ----
  bus.on('pack', renderDailyHoroscope);
  bus.on('pack:updated', function (data) {
    const raw = data && data.pack && typeof data.pack === 'object' ? data.pack : data;
    if (raw && typeof raw === 'object') applyPack(raw);
  });
  bus.on('attention', function (data) {
    if (data && typeof data.state === 'string') {
      state.attention = data.state;
    }
  });

  // ---- Khởi chạy khi DOM sẵn sàng ----
  let initialized = false;
  function init() {
    if (initialized) return;
    initialized = true;

    renderIcons(document);
    updateClock();
    window.setInterval(updateClock, 5000);
    window.setInterval(shiftOledElements, 120000);
    window.setInterval(tickDriveTimers, 1000);

    const btnStart = $('btn-start');
    const btnDemo = $('btn-demo');
    const gpsChip = $('st-gps');
    if (gpsChip) gpsChip.addEventListener('click', function () {
      sfx('tick');
      startRealGps();
    });
    if (btnStart) btnStart.addEventListener('click', handleStartClick);
    if (btnDemo) btnDemo.addEventListener('click', handleDemoClick);

    initDeckNavigation();
    initSettingsUI();
    initSimulators();
    initScreen5Utilities();
    initZoomGuard();
    initServiceWorker();
    loadInitialPack();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
