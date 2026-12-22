# VF6 Copilot AI — PWA cho iPhone 12 Pro

Web App PWA thuần **HTML5 + CSS3 + Vanilla JavaScript**, thiết kế riêng cho màn hình OLED iPhone 12 Pro (tự xoay Dọc `390×844` ↔ Ngang `844×390`) đặt trên taplo xe VF6, chạy **100% offline** sau lần tải đầu tiên.

## 5 Màn hình (Vuốt ngang)

1. **Màn 1 — Robot Mochi AI (`js/mochi.js`)**: Khuôn mặt pixel biểu cảm theo lực G-Force (phanh gấp, ôm cua, quá tốc độ, đèn đỏ), giọng nói tiếng Việt offline (`speechSynthesis`), chạm "nựng" để nghe chuyện cười, và chế độ **Đánh thức chống buồn ngủ** (đố vui 2 lựa chọn cỡ lớn + cộng XP).
2. **Màn 2 — Cockpit & Ly nước (`js/cockpit.js`)**: Đồng hồ tốc độ GPS cỡ đại, chế độ **Lật gương HUD** chiếu kính lái ban đêm, mini-game vật lý **Ly nước không đổ** chấm điểm độ êm ái & cộng XP.
3. **Màn 3 — Chill & Sóng nhạc (`js/chill.js`)**: Thu âm loa xe qua Microphone (`Web Audio API`) hiển thị 3 chế độ: **Sóng nhạc Neon**, **Đĩa than xoay**, và **Đường Pixel Synthwave** chạy theo tốc độ & độ dốc thật.
4. **Màn 4 — Hành trình & Đỗ xe (`js/tracker.js`, `js/sync.js`)**: Ghi quãng đường A→B lưu `IndexedDB`, thẻ đỗ xe đếm giờ, mở thẳng **Waze / Google Maps** 1 chạm, đồng bộ lịch sử lên Google Sheets.
5. **Màn 5 — Daily & Car Deck (`js/core.js + js/upgrade.js`)**: Lịch tuần & tử vi/lời khuyên ngày, **Bảng LED chữ chạy SĐT đỗ xe** phóng to toàn màn hình, nút **Dim OLED** ban đêm & **Đèn SOS khẩn cấp**.

## Triển khai lên GitHub Pages (Bắt buộc HTTPS cho cảm biến iOS)

1. Tạo repository mới trên GitHub (ví dụ `vf6-copilot-pwa`) và đẩy toàn bộ nội dung thư mục `vf6-copilot-pwa/` lên nhánh `main`.
2. Vào **Settings → Pages → Source: Deploy from a branch (`main` / `/root`)**.
3. Mở link HTTPS trên **Safari iPhone 12 Pro** → bấm **Chia sẻ (Share)** → **Thêm vào Màn hình chính (Add to Home Screen)**.
4. Mở app từ màn hình chính → bấm nút **"BẮT ĐẦU HÀNH TRÌNH"** để cấp cùng lúc 4 quyền (Gia tốc kế, Giọng nói, Micro, GPS & Wake Lock).
   - *Mẹo test tại bàn*: Bấm **"Chạy thử không cần cảm biến"** hoặc biểu tượng mô phỏng trên thanh trạng thái để thử phanh gấp, ôm cua, quá tốc độ, đánh thức ngay lập tức.

## Tự động mở khi lên xe (iOS Shortcuts)

1. Mở app **Phím tắt (Shortcuts)** trên iPhone → tab **Tự động hóa (Automation)** → `+`.
2. Chọn kích hoạt: **Bluetooth** (kết nối với xe VF6) hoặc **Bộ sạc (Charger — Is Connected)**.
3. Chọn **Chạy ngay lập tức (Run Immediately)** → thêm tác vụ **Mở URL (Open URLs)** trỏ tới link GitHub Pages của bạn.

## Kết nối Google Sheets & Nạp não AI (`gas/Code.gs`)

1. Tạo một Google Sheet mới → **Tiện ích mở rộng → Apps Script**.
2. Dán toàn bộ nội dung file `gas/Code.gs` vào trình soạn thảo.
3. (Tùy chọn AI) Vào **Project Settings → Script Properties** → thêm khóa `GEMINI_API_KEY` để mỗi ngày tự sinh gói câu thoại, đố vui, chuyện cười & tử vi mới.
4. Bấm **Deploy → New deployment → Web app** (Execute as: *Me*, Who has access: *Anyone*).
5. Copy URL Web App dán vào ô cấu hình ở **Màn 4** trong PWA → bấm **Lưu URL** → dùng nút **Nạp não AI** (Màn 1) khi có Wi-Fi hoặc **Đồng bộ Sheets** (Màn 4).


## Bản nâng cấp v3

- Giao diện portrait-first cho iPhone 12 Pro (390×844), dùng hết chiều cao màn hình; màn Mochi có dải tổng quan tốc độ/tập trung/XP, màn Cockpit được thiết kế lại dễ đọc khi lái.
- Nút **Cài app lên iPhone** ở màn khởi động và trong Cài đặt. Trên iOS Safari, bấm **Chia sẻ → Thêm vào Màn hình chính**; trên trình duyệt hỗ trợ `beforeinstallprompt`, nút sẽ mở hộp cài đặt gốc.
- Giọng Mochi mặc định là giọng nữ dễ thương, ưu tiên giọng tiếng Việt **Linh** trên iOS, có thể đổi kiểu giọng và nghe thử trong Cài đặt.
- Chill Studio có 16 chủ đề theo nhóm Thư giãn / Tập trung lái / Ru ngủ nhẹ / Theo nhạc.
- Màn Hành trình được làm lại theo dạng thẻ hiện đại; màn Daily có hồ sơ họ tên + ngày sinh để cá nhân hóa tử vi, nội dung LED tự lưu và có lịch sử chọn nhanh.
- Mắt thần v3 bổ sung PERCLOS, tốc độ chớp mắt, phát hiện microsleep, gật đầu, cúi nhìn điện thoại, hướng nhìn và chất lượng khuôn mặt. Toàn bộ xử lý camera vẫn diễn ra trên thiết bị.

## Bản sửa v3.1 (theo ảnh iPhone thật)

- Sửa chồng lấn ở màn Hành trình/Daily và cắt nội dung màn Mochi khi mở bằng Safari.
- GPS được xin quyền ngay trong cú chạm Bắt đầu; chạm chip GPS để xin lại quyền.
- Mochi có nơ, hào quang sao, đổi màu theo theme, hành động lém lỉnh ngẫu nhiên và câu thoại theo ngữ cảnh tốc độ/GPS/độ tập trung.
- Cảnh báo Mắt thần mức cao hiển thị nền đỏ-cam rõ ràng, có nút **Tôi đã tỉnh** và **Tắt chuông 60 giây** (Mắt thần vẫn tiếp tục canh).
- Thêm 7 theme giao diện/màu Mochi trong Cài đặt, tự lưu lựa chọn.
