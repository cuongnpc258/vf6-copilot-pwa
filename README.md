# VF6 Copilot AI v6 — PWA cho iPhone 12 Pro

## Bản v6.3.0 — Phân quyền, cập nhật, Đọc Báo, giao diện sáng, lịch vạn niên

- **Màn chào mừng — kiểm tra phân quyền**: từng mục Cảm biến chuyển động / GPS / Camera Mắt thần / Micro / Âm thanh & giọng nói / Giữ sáng màn hình hiện trạng thái Đã bật / Chưa bật / Bị chặn / Không hỗ trợ, nút **Bật** riêng từng mục + **Bật tất cả** theo thứ tự trong cú chạm của bạn. Mục bị chặn có hướng dẫn mở Cài đặt iPhone → Safari. App không tự bật camera/mic khi mở, và không chặn nút Bắt đầu nếu bạn bỏ qua.
- **Nút tắt full màn hình làm mờ**: Đồng hồ, Chill, LED chữ và LED neon khi toàn màn hình chỉ còn nút **✕ Thoát** nhỏ gọn ở góc dưới, hiện rõ vài giây đầu rồi tự mờ xuống rất thấp để không vướng hình; chạm màn hình là hiện lại, vùng chạm vẫn lớn.
- **Mắt thần ban đêm**: tự đo độ sáng khoang lái, tăng sáng/contrast khung hình trước khi nhận diện (chế độ Tự động/Bật/Tắt trong Cài đặt), hạ FPS để mát máy, độ tin cậy trừ điểm tối minh bạch thay vì thổi phồng %. Quá tối kéo dài app gợi ý tăng sáng taplo/đưa máy gần mặt hơn. Hiệu quả thật cần test trong xe ban đêm.
- **Cập nhật phiên bản ở màn chào**: hiện bản hiện tại + trạng thái, nút **Cập nhật thủ công** và tùy chọn **Tự động cập nhật** (mặc định bật) kiểm tra khi mở app/có mạng/quay lại app, có bản mới thì cập nhật và tải lại đúng 1 lần, không mất cài đặt. Offline thì báo rõ và dùng bản hiện tại.
- **Đọc Báo** cạnh nút Nạp não AI: nguồn RSS Tuổi Trẻ (trang chủ + sức khỏe) và VnExpress (xem nhiều + spotlight), chỉ đọc tiêu đề + mô tả, ghi rõ nguồn. App tự quét/nạp gói báo mỗi ngày khi có mạng, ghi đè gói ngày mới, chưa có data mới thì đọc gói cũ offline. Bài cũ bị lọc theo ngày đăng (mặc định 48 giờ, Spotlight tối đa 7 ngày), khử trùng lặp. Mỗi lô đọc 2 bài, nghỉ 30 giây giữa 2 bài, hết thì ngưng; có Tạm dừng/Tiếp tục/Bài tiếp theo/Dừng. Setup trong Cài đặt: nguồn, tự nạp, số bài mỗi lô, giây nghỉ, tuổi bài tối đa, đọc tiêu đề hay chỉ mô tả. RSS thường chặn CORS từ GitHub Pages nên app dự phòng qua Apps Script proxy allowlist đúng 4 nguồn — **cần deploy lại Apps Script bản v6.3** (new version, giữ nguyên URL).
- **Chill offline + 10 chủ đề mới**: nhạc Chill là âm thanh tổng hợp WebAudio ngay trong code, không cần file nhạc trên GitHub, tắt mạng vẫn nghe được sau lần tải đầu. Thêm: Suối trong rừng, Lửa trại đêm, Chuông gió hiên nhà, Mưa mái tôn quê, Gió biển sớm, Lo-fi quán nhỏ, Piano điện đêm, Sóng Alpha thư giãn, Đêm côn trùng quê, Gió qua rừng tre. Cảnh báo Mắt thần tự giảm/tắt nhạc Chill.
- **Giao diện Sáng / Tối / Auto**: thêm giao diện sáng ban ngày đọc rõ ngoài trời, giữ tối OLED ban đêm, Auto sáng 6h–18h / tối 18h–6h. Chọn trong Cài đặt, lưu + đồng bộ theo passcode.
- **Lịch vạn niên chi tiết**: bấm vào 1 ngày trong lịch âm tháng để xem chi tiết như lịch bloc: Gợi ý trong ngày, ngày hành gì + điểm số, thẻ Trực (ví dụ Trực Phá), Công việc/Tài chính/Học tập/Di chuyển/Gia đạo, Nên làm/Nên tránh, Nên ưu tiên/Nên hạn chế, Can Chi ngày/tháng/năm, nạp âm, giờ hoàng đạo, hướng Hỷ thần/Tài thần. Tính offline giờ Việt Nam, có ngày trước/sau và nút Mochi đọc tóm tắt. Nội dung tham khảo.
- **LED full màn hình**: LED neon nhạc và LED chữ chạy (ngang + dọc) đều có toàn màn hình với nút tắt mờ thống nhất kiểu Chill/Đồng hồ.
- **Đồng hồ +10 theme trending** (tổng 28): Matcha sữa đá, Hoàng hôn neon, Kem vani tối giản, Cyberpunk 2077, Oải hương mơ, Vàng hồng sang, Rừng thông sớm, Bong bóng kẹo, Mực tàu thư pháp, Cầu vồng pastel.
- **Đọc Tử Vi** cạnh nút Đọc Báo: Mochi đọc tử vi cá nhân đầy đủ của 1 ngày theo hồ sơ đang chọn (tổng quan, công việc, tài chính, sức khỏe, gia đạo, di chuyển, nên làm/nên tránh, màu/số/giờ may mắn, lời khuyên lái xe), sinh offline theo hồ sơ + ngày nên trong ngày nhất quán. Có ô giờ sinh tùy chọn trong Cài đặt. App **không cào trực tiếp** trang lá số bên ngoài vì trang đó sinh nội dung bằng JavaScript, thường chặn CORS và link chứa thông tin cá nhân; bạn có thể dán link lá số riêng trong Cài đặt để mở ngoài — link chỉ lưu trên máy, không đồng bộ, đừng đưa lên GitHub.
- File mới: `css/v6_3.css`, `js/v6_3.js`. Cache service worker: `vf6-copilot-v6.3.0`. **Cần deploy lại Apps Script** (`gas/Code.gs` v6.3, tạo new version của deployment cũ để giữ URL) để proxy Đọc Báo hoạt động khi RSS chặn CORS.

---

## Bản v6.2.0 — Phiên bản rõ ràng, Mochi theo tốc độ, lịch âm, LED dọc

- **Dòng tên + phiên bản cuối trang**: `VF6 Copilot · v6.2.0` hiện cố định phía trên thanh điều hướng dưới (cùng một nguồn version, cũng hiện ở màn khởi động và cuối Cài đặt) để dễ phân biệt bản đang chạy.
- **Hai thanh dọc mảnh hơn**: nhãn rút gọn **Tin cậy** (trái, xanh dương) và **Tập trung** (phải, xanh lá), cùng kích thước/kiểu số %/trạng thái `--%`, khung hẹp hơn bản v6.1 và không che linh vật Mochi.
- **Mochi nhí nhảnh theo tốc độ GPS**: tăng tốc thì hào hứng nghiêng/lắc, giảm tốc nhẹ nhàng, tốc độ đều thư thái, dừng xe nghỉ ngơi. Gia tốc suy từ GPS có làm mượt, chặn nhiễu và cooldown bong bóng thoại; không spam giọng nói, chế độ Auto vẫn im lặng.
- **Tiết kiệm pin ngay ở màn Mochi**: công tắc **Tiết kiệm pin: BẬT/TẮT** đặt cạnh chữ **Chế độ** trong thẻ Mắt thần, đồng bộ hai chiều với công tắc trong Cài đặt.
- **Mắt thần nhận diện tốt hơn**: xin camera 640×480@24fps (tự hạ 320×240 nếu máy không đáp ứng), làm mượt EMA theo thời gian thực, chặn outlier pose/mắt, hysteresis 2 ngưỡng cho mắt nhắm/PERCLOS, quality gating (mặt quá nhỏ/mờ/lệch tâm thì hạ độ tin cậy, không kết luận vội; kém kéo dài thì cảnh báo như mất mặt), chỉ học baseline khi mặt rõ và nhìn gần thẳng, FPS thích ứng 5–12 theo tốc độ/trạng thái/nhiệt độ máy. Không hứa phần trăm chính xác cố định: hiệu quả còn phụ thuộc ánh sáng, góc đặt máy và kính râm; hãy test trên iPhone thật ở vị trí taplo quen thuộc.
- **Đồng hồ thêm 12 theme** (tổng 18): Thiên hà tím, Cực quang Bắc, Đại dương sâu, Tên lửa nhí, Kẹo ngọt pastel, Truyện tranh Pop, Arcade 8-bit, Tối giản Pro, Carbon thể thao, Hoàng gia vàng, Pha lê băng, Sakura Nhật — đủ nhóm khoa học/vũ trụ, vui nhộn, trẻ con, tinh nghịch, chuyên nghiệp, sang trọng. **Sửa lỗi mất nút tắt toàn màn hình**: nguyên nhân là nút cũ gắn ngoài phần tử được đưa vào Fullscreen API nên iOS không hiển thị; bản này dùng lớp phủ trong app và nút **✕ Thoát toàn màn hình** lớn ở **dưới** màn hình, trên vùng an toàn, luôn nhìn thấy.
- **Não AI lưu được bao nhiêu**: gói `data/offline-pack.json` hiện tại là 26.214 byte với 136 câu thoại theo ngữ cảnh, 20 chuyện cười, 18 điều thú vị, 18 câu đố và 7 tử vi tuần. Bản v6.2 bổ sung 206 câu mới trong code (nựng/khen/cảnh báo/tốc độ đều). Cài đặt trên máy lưu ở localStorage (giới hạn thực tế Safari iOS thường quanh 5 MB/trang web, kho câu chỉ vài chục KB nên còn chứa hàng nghìn câu), hành trình + gói AI nạp thêm lưu ở IndexedDB theo dung lượng trống của máy, còn cài đặt đồng bộ Google Sheet bị giới hạn 45.000 ký tự/lần lưu trong `gas/Code.gs` hiện tại. Đề xuất lưu thêm theo thứ tự: câu theo ngữ cảnh chuyến đi, nhắc bảo dưỡng/sạc theo quãng đường, địa danh/ẩm thực theo tỉnh thành, rồi kho chuyện cười lớn hơn. **Đã triển khai nói khi tốc độ đều**: GPS ổn định trong ±10 km/h khoảng 75 giây thì Mochi thỉnh thoảng nói câu vui tai/hay (sự thật thú vị, mẹo an toàn, đố vui, văn hóa/ẩm thực Việt, chăm xe VF6, biết ơn, tử vi ngắn), có cooldown dài, chống lặp, tôn trọng 3 chế độ nói và không nói khi cảnh báo.
- **LED chữ ngang + dọc**: chọn hướng rõ ràng, xem trước, chỉnh tốc độ chạy 1–10 và 6 màu chữ, lưu lựa chọn và đồng bộ cài đặt; chữ dọc chạy dọc màn hình, giữ nguyên lịch sử chữ LED cũ, nút đóng bảng LED lớn ở dưới.
- **LED neon nhạc thêm 10 theme** (tổng 19 hiệu ứng): Sóng cực quang, Xoáy thiên hà, Lăng kính pha lê, Mưa neon Tokyo, Bão mặt trời, Bong bóng pop, Lưới laser retro, Sóng tim hồng, Mưa sao băng, Rãnh đĩa than neon. Ngẫu nhiên liên tục vẫn chạy, rời màn LED mic/animation tự dừng như cũ.
- **Lịch âm dạng tháng** ở màn Hôm nay, đặt **bên dưới Chỉ số tham khảo**: lưới tháng dương kèm ngày âm, nổi bật hôm nay/mùng 1/rằm, chuyển tháng trước/sau, ghi tháng âm + Can Chi, tính offline theo lịch âm Việt Nam múi giờ UTC+7 (đã kiểm chứng mùng 1 Tết 29/01/2025 và 17/02/2026).
- **Kho câu chống nhàm**: nựng 24 câu, khen tập trung 16, lơ là 16 + lần hai 12, buồn ngủ 14, buồn ngủ nặng 10, ngáp 10, mất mặt 10, cộng 70 câu khi tốc độ đều. Cơ chế shuffle-bag: rút hết kho mới xáo lại, tránh trùng câu vừa nói, lưu trạng thái qua lần mở app. Cảnh báo vẫn rõ ràng và thúc nhìn đường/dừng nghỉ trước khi dễ thương.
- File mới: `css/v6_2.css`, `js/v6_2.js`. Cache service worker: `vf6-copilot-v6.2.0`. **Không sửa `gas/Code.gs`, không cần deploy lại Apps Script.**

---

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
