# VF6 Copilot AI v6 — PWA cho iPhone 12 Pro

## Bản v6.1.0 — Đồng hồ full màn hình, cột dọc 2 bên Mochi, tiết kiệm pin, ảnh đỗ xe

- **Đồng hồ toàn màn hình dọc**: nút *Toàn màn hình dọc* trong màn Đồng hồ (Fullscreen API nếu iOS hỗ trợ, kèm lớp phủ toàn màn hình trong app), nút **✕ Thoát toàn màn hình** đỏ lớn ở góc trên. Đã sửa chữ/ngày/theme chồng lắp nhau ở cả 6 theme Flip/LED, thường và full.
- **Hai cột dọc 2 bên linh vật**: bên **trái xanh dương** là *% Độ tin cậy Mắt thần*, bên **phải xanh lá** là *% Độ tập trung* — thanh dọc + số % lớn, cập nhật liên tục, Mắt thần tắt hiện `--%`. Chữ độ tin cậy cũ che linh vật đã bỏ.
- **Mochi thêm 12 biểu cảm** (tổng 28): Ngạc nhiên, Tự hào, Xấu hổ, Lo lắng, Quyết tâm, Nghịch ngợm, Mơ mộng, Hát vu vơ, Đang nghĩ, Ăn mừng, Biết ơn, Tò mò — gắn vào khen tập trung, đố vui, điều thú vị, đọc tử vi, lưu đỗ xe/ảnh, chạm nựng và biểu cảm ngẫu nhiên khi rảnh.
- **Tiết kiệm điện & mát máy theo GPS** (Cài đặt → Mắt thần, **mặc định BẬT**): xe chạy GPS ≥ 5 km/h (xác nhận 3 giây chống nhiễu) Mắt thần tự bật; xe dừng 1 chỗ 60 giây tự tắt camera; chạy lại tự bật. Bạn tắt Mắt thần thủ công thì app không tự bật lại; đang cảnh báo buồn ngủ nặng không tự tắt; không có GPS giữ nguyên như cũ. Chỉ tự bật khi bạn đã từng bật Mắt thần (không tự mở camera bất ngờ). Trạng thái hiện trong thẻ Mắt thần.
- **Ảnh vị trí đỗ xe** (màn Hành trình): chụp/chọn ảnh, app tự nén tối đa 1280px JPEG, xem lại + chia sẻ ảnh kèm link vị trí (share sheet iOS, fallback tải ảnh/sao chép link). Ảnh **chỉ lưu trên máy, không đồng bộ Google Sheet** (giới hạn dung lượng cài đặt). Xóa vị trí đỗ xe thì xóa cả ảnh.
- **Hôm nay & Tử vi**: mặc định sẵn 2 hồ sơ theo yêu cầu (chỉ điền khi chưa có hồ sơ nào, không ghi đè hồ sơ đã sửa), chạm chip tên để chuyển tử vi giữa 2 người, sửa tên/ngày sinh/giới tính lưu cho người đang chọn, đồng bộ theo passcode.
- **Phong cách giọng mới** (Cài đặt → Giọng Mochi): Dễ thương / Trong trẻo / Ấm áp / Vui nhộn / Điềm đạm / Tự nhiên / Nhẹ nhàng, chạm chip để nghe thử từng phong cách. Vẫn chọn được giọng cụ thể trên máy; giọng gốc phụ thuộc giọng tiếng Việt iOS cài sẵn.
- File mới: `css/v6_1.css`, `js/v6_1.js`. Cache service worker: `vf6-copilot-v6.1.0`. Không cần deploy lại Apps Script cho bản này.

---

## Bản v6.0.0 — Đăng nhập 1 lần, Mắt thần 2 chế độ, gọn menu

- **Đăng nhập passcode 1 lần duy nhất** (Cài đặt → Tài khoản passcode): chỉ còn MỘT ô nhập passcode trong toàn app (đã bỏ ô Admin riêng và ô đồng bộ cũ). App chỉ lưu bản băm SHA-256 trên máy, mở app tự đăng nhập lại; chỉ khi bấm **Đăng xuất** mới phải nhập lại. Đăng nhập xong tự khôi phục cài đặt từ Google Sheet, thay đổi cài đặt/menu/vị trí đỗ xe tự lưu lên Sheet khi có mạng (gộp chờ ~45 giây, không đồng bộ dồn dập).
- **Offline là mặc định**: không mạng app chạy đầy đủ, không toast lỗi làm phiền; chip **Online/Offline** ở thanh trên. Có mạng thì tự đồng bộ Google Sheet và tự nạp thêm bộ nhớ AI tối đa mỗi 15 phút.
- **Mắt thần 2 chế độ riêng** (Cài đặt → Mắt thần — 2 chế độ riêng):
  - *Tập trung* (lơ là): lơ là liên tục **3 giây chớp màn hình → 5 giây đổ chuông → trên 10 giây cảnh báo mạnh** (đỏ + chuông + giọng). Ba mốc và độ nhạy chỉnh được. Thang này không còn bị chặn khi xe đứng yên/GPS chưa có tốc độ. Lưu ý: chế độ tự nói **Auto** vẫn chặn thang lơ là để không xao nhãng (Auto thắng); muốn nghe thang lơ là hãy dùng Mặc định/Thường xuyên.
  - *Cảnh báo buồn ngủ*: ngưỡng/độ nhạy riêng (nhắm mắt, PERCLOS, ngáp, gật đầu). Buồn ngủ nặng luôn cảnh báo ngay, kể cả ở Auto. Tắt chế độ nào thì nhóm cảnh báo đó không phát.
  - **% Độ tin cậy Mắt thần** (từ chất lượng khuôn mặt camera nhận diện được) hiện ngay trên màn Mochi, không cần cuộn; thẻ Mắt thần cuộn thấy trọn, không bị thanh dưới che.
- **Menu sửa là trang chính đổi ngay**: sắp xếp/yêu thích trong Cài đặt (cần đăng nhập) cập nhật bottom nav + sheet Thêm tức thì và tự đồng bộ Sheet. 4 màn đầu hiện ở thanh dưới, còn lại trong Thêm.
- **Xóa màn Lái xe và Xe & Sạc** (kèm `js/cockpit.js` — hãy xóa file này trên GitHub). Còn 6 màn: Mochi · Hành trình · Chill · Hôm nay & Tử vi · LED · Đồng hồ. Cấu hình menu cũ tự được chuyển đổi, không vỡ app.
- **Hôm nay + Tử vi gộp 1 màn**: lịch tuần + thông điệp ở trên, tử vi + hồ sơ ở dưới; bỏ tiện ích nhanh/tối OLED/SOS khỏi trang này.
- **Vị trí đỗ xe** (màn Hành trình): nút Lưu đổi màu xanh khi đã lưu kèm thời gian lưu, cập nhật/xóa vị trí, mở Waze/Google Maps, chia sẻ khác qua share sheet iOS (fallback sao chép link). Vị trí đồng bộ theo passcode.
- **Đồng hồ nhiều theme**: Flip cổ điển/neon/hồng cute + LED điện tử xanh lá/hổ phách/cầu vồng vui nhộn, chọn ngay trong màn Đồng hồ, lưu lựa chọn.
- **Giọng Mochi dễ thương hơn**: ưu tiên giọng nữ tiếng Việt chất lượng cao (premium/enhanced/neural) nếu iOS có, pitch cao hơn; chọn giọng cụ thể trong Cài đặt nếu máy liệt kê được. Giọng thực tế phụ thuộc iOS.
- File mới: `css/v6.css`, `js/v6.js`. File xóa: `js/cockpit.js`. Cache service worker: `vf6-copilot-v6.0.0`. Nên deploy lại Apps Script (`gas/Code.gs` v6, tạo new version của deployment cũ để giữ URL) để cấu hình menu phía Sheet cũng hiểu 6 màn mới; đồng bộ cài đặt vẫn chạy với bản GAS v5.

---



Web App PWA thuần **HTML5 + CSS3 + Vanilla JavaScript**, thiết kế riêng cho màn hình OLED iPhone 12 Pro (tự xoay Dọc `390×844` ↔ Ngang `844×390`) đặt trên taplo xe VF6, chạy **100% offline** sau lần tải đầu tiên.

## 8 Màn hình (Vuốt ngang / thanh điều hướng nhanh)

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

6. **Màn 6 — Tử vi (`js/v4.js`)**: Thẻ Ngày/Tuần/Tháng/Năm sinh offline theo họ tên + ngày sinh, chỉ số may mắn/tập trung/tài lộc/sức khỏe, số/màu/giờ tốt và nút nghe Mochi đọc.
7. **Màn 7 — LED (`js/v4.js`)**: Tab LED chữ chạy (dữ liệu cũ giữ nguyên) và tab LED Neon theo nhịp nhạc loa xe qua micro với 9 hiệu ứng, chế độ ngẫu nhiên liên tục và chỉnh độ nhạy mic.
8. **Màn 8 — Flip Clock (`js/v4.js`)**: Đồng hồ lật HH:MM:SS, thứ/ngày/tháng/năm tiếng Việt, chạm ẩn/hiện điều hướng, tối OLED và hít thở tỉnh táo 1 phút.

## Bản nâng cấp v4.0.0

- **Mochi nói tử vi offline, thưa và không gây khó chịu**: kho câu lưu sẵn trong `js/v4.js`, sinh xác định theo seed họ tên + ngày sinh + kỳ (ngày/tuần/tháng/năm). Mặc định khoảng 15 phút/câu khi xe đang chạy, chọn được 10/15/25 phút hoặc tắt, tối đa 4 câu/giờ, không nói khi Mắt thần đang cảnh báo hoặc Mochi đang nói việc khác. Có nút nghe thử. Nội dung chỉ để vui/nhắc tỉnh táo, không khẳng định mê tín chắc chắn.
- **LED neon theo nhạc**: micro nghe loa xe (dùng lại micro Chill nếu đang bật), phát hiện bass/beat, 9 hiệu ứng (cột EQ, sóng sine, vòng pulse, pháo hoa, đường hầm, mưa matrix, tim đập, vòng dot-matrix, sóng gương), ngẫu nhiên đổi hiệu ứng khoảng 15 giây, màu theo theme. Rời màn LED sẽ dừng animation và tắt mic riêng của LED.
- **Mochi nhìn theo khuôn mặt**: Mắt thần xuất tín hiệu gaze/head-pose đã làm mượt qua `window.VF6Gaze`; đồng tử, khuôn mặt và độ nghiêng đầu của Mochi dịch theo hướng liếc/ngó ngang/ngó dọc, mất mặt thì quay về giữa và trở lại hành động lém lỉnh cũ.
- **Điều hướng thuận tiện**: vuốt ngang, chấm vị trí bấm được, thanh điều hướng nhanh dưới cùng (icon + tên, cuộn ngang), phím mũi tên khi test máy tính.
- **Yêu thích + sắp xếp màn hình**: 8 màn có id ổn định; trong Cài đặt, khu vực Admin (mở bằng passcode Admin của chủ xe, không ghi passcode trong tài liệu này) cho đánh dấu sao yêu thích và đưa màn lên/xuống. Áp dụng ngay, lưu `localStorage`, có chế độ chỉ lướt qua màn yêu thích.
- **Đồng bộ cấu hình lên Google Sheet**: nút “Đẩy cấu hình lên Sheet” / “Tải cấu hình từ Sheet” dùng URL Apps Script đã cấu hình trong app; `gas/Code.gs` bản v4 lưu vào sheet `UIConfig` và xác thực passcode phía Apps Script. **Cần deploy lại Apps Script bản mới** thì đồng bộ cấu hình mới hoạt động. Passcode phía app chỉ là khóa giao diện, không phải bảo mật thật.
- **Sáng tạo thêm đã làm**: nhắc nghỉ khi lái liên tục (45/60/90 phút), preset “Tập trung lái” chỉ giữ Mochi/Cockpit/LED, tự giảm sáng buổi tối 19h–6h, hít thở tỉnh táo 1 phút ở màn Flip Clock.
- **Ý tưởng đề xuất cho bản sau**: nhật ký chuyến đi bằng giọng nói khi dừng xe; chế độ đèn đỏ thư giãn; cảnh báo nắng/mưa theo cảm biến; thẻ đỗ xe có ảnh + ghi chú tầng/khu; Chill tự đổi cảnh theo nhịp nhạc/tốc độ; thử thách lái êm theo tuần; trò chơi cho hành khách; nhắc bảo dưỡng theo quãng đường.
- Service worker cache `vf6-copilot-v4.0.0`, đã thêm `js/v4.js` vào danh sách offline. Khi đẩy GitHub nhớ đẩy cả file mới `js/v4.js`.
