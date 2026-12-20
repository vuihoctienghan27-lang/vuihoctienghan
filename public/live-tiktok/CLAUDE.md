# Lớp giải đề TOPIK trên TikTok LIVE — ghi chú cho Claude

Dự án con của website **Vui Học Tiếng Hàn** (vuihoctienghan.online) của Hiếu. Đây là màn hình live tương tác cho TikTok: người xem vào live hiện thành học sinh ngồi trong lớp, bình luận 1/2/3/4 để trả lời câu TOPIK, có thầy giáo hoạt hình (mô phỏng Hiếu) đứng cạnh bảng nói chuyện. Trao đổi với Hiếu bằng tiếng Việt.

## Cách chạy
- `npm install` rồi `node server.js --demo --open`: chạy thử với người xem giả (thêm `--autoplay` để tự chạy câu hỏi)
- `node server.js <ten_tiktok> --open`: live thật
- Màn lớp học: http://localhost:8787/overlay.html (khổ 1080×1920, đưa vào LIVE Studio/OBS). Bảng điều khiển: http://localhost:8787/control.html
- Windows: `chay-thu.bat`, `chay-live.bat`, `test-giong.bat` (kiểm tra giọng đọc)

## Cấu trúc
- `server.js`: máy chủ HTTP và WebSocket (`/ws?role=overlay|control`). Gồm trạng thái lớp học (phase: idle → question → closed → reveal), tính điểm, chỗ ngồi, kết nối TikTok qua `tiktok-live-connector` v2 (proto v3: `user.displayId`, `user.nickname`, `user.avatarThumb.urlList[0]`, chat `content`, gift `gift.name`/`gift.diamondCount`/`gift.combo` + `repeatEnd`), người xem giả cho chế độ demo, và endpoint `/tts` tạo giọng đọc (Microsoft Edge qua `msedge-tts` → dự phòng Google Dịch; lưu đệm trong `.tts-cache/`).
- `public/overlay.html`: màn lớp học. Gồm bảng đen, thầy giáo vẽ bằng SVG (các tư thế point / explain / wave / cheer / nod, kiểu `cartoon` hoặc `photo` dùng `teacher-face.png`), học sinh ngồi bàn (tay giơ lên khi đã trả lời), bảng vàng, hiệu ứng, và âm thanh Web Audio (nhạc nền tự nhỏ khi thầy nói, hiệu ứng, giọng thầy tách đoạn Việt/Hàn). `?preview=1` thì tắt tiếng.
- Trang phục thầy: 9 bộ (`caro`, `shirt-tie`, `suit`, `polo`, `hanbok`, `hoodie`, `sweater`, `santa`, `grad`). Danh sách `OUTFITS` trong server.js, hình vẽ trong overlay.html: áo/quần/giày tô bằng biến CSS (`--shirt`, `--pants`…, mặc định đặt trong `:where(#tsvg)` để lớp `o-<id>` ghi đè được), phụ kiện là các nhóm `.acc-*` chỉ hiện với bộ tương ứng. Chọn ở mục "Trang phục thầy giáo" trên bảng điều khiển (lệnh `outfit`), lưu vào `config.teacherOutfit`. Thêm bộ mới = 1 dòng trong `OUTFITS` + 1 khối CSS `.o-<id>` (+ nhóm `.acc-<id>` nếu cần).
- `public/control.html`: bảng điều khiển cho Hiếu (phím Space, Enter, ←, →, H), chỉnh âm lượng, ô "cho thầy nói", mục chẩn đoán âm thanh (overlay gửi `audioStatus` mỗi 2 giây).
- `public/sounds/*.mp3`: nhạc nền và hiệu ứng tự tổng hợp, không bản quyền.
- `questions.json`: bộ đề — 1080 câu đọc thật của website (TOPIK I câu 31–70 và TOPIK II câu 1–50, 12 kỳ mỗi cấp), tạo bằng `node tools/convert-reading.js` (đọc `../reading/topik_i|topik_ii/topik*.html`; tùy chọn `--level 1|2`, `--exam 35,36`, `--out`, `--max-explain`). Định dạng `{ "sets": [{ id, title, questions }] }`: mỗi kỳ thi là một bộ, câu theo đúng thứ tự đề thật (TOPIK II trước, rồi TOPIK I). Server chạy một bộ một lúc (`config.defaultSet`, vd `"ii-35"`, chọn bộ mở sẵn; lệnh `set` để đổi), ô "Bộ đề" trên bảng điều khiển, màn hình hiện số câu thật (`number`). Tự chạy sẽ dừng ở cuối bộ đề. File dạng danh sách câu cũ vẫn đọc được (thành một bộ). Có thêm trường `level`, `exam`, `translation` (server bỏ qua). 10 câu mẫu cũ ở `questions.mau.json`. Hàm `normalizeQuestion` trong server.js nhận nhiều tên trường khác nhau.
- `lib/mini-dom.js`: bộ phân tích HTML tối giản cho script chuyển đề (không cần thư viện).
- Bố cục cố định (overlay.html): bảng đen top 264, cao 1240; vạch sàn 1508; thanh trạng thái 1530; khu học sinh 2 hàng × 5 ghế (`config.seats` = 10) từ 1614. Khi có câu hỏi, `#stage` có lớp `focus`: bảng rộng 1048px, chữ to hơn (đoạn văn 36px, câu hỏi 42px, đáp án 37px). Bảng không bao giờ đè lên học sinh: khi nội dung vẫn tràn (lớp `tall`, kể cả lúc công bố đáp án) thì khu học sinh thu nhỏ 60% về góc dưới trái, bảng cao 1364px, thanh trạng thái xuống 1640.
- Thầy đi lại (`walkTick` trong overlay.html): khi `focus`, thầy thu nhỏ (148×316) đi qua lại trước hàng ghế (inline `left` + transition, lớp `walking` nhún người, `face-r` lật hướng), dừng lại làm động tác ngẫu nhiên khi không nói. Bong bóng lời nói đi cùng một bên của thầy (`placeBubble`). Tư thế: idle, point, explain, wave, cheer, nod, think, clap, bounce, look (thêm tư thế = 1 lớp `.pose-<tên>` + thêm vào danh sách trong `setPose`). Hết câu hỏi thì xoá style inline, thầy về chỗ cạnh bảng.
- Câu dài (`fitBoard`): chữ chỉ thu nhỏ tới 85%; còn tràn thì thêm `tall`, rồi đoạn văn thành khung tự cuộn (`.passage.scroll`, câu hỏi và đáp án đứng yên); lúc công bố đáp án mà vẫn tràn thì ẩn đoạn văn. Bảng không có hiệu ứng đổi kích thước để phép đo chính xác. Server cộng giờ cho câu dài (`durationFor`, `config.extraSecondsPer100Chars`, tối đa +45 giây; gửi `qDuration`). Overlay báo kích thước khung thật (`vw`, `vh`, `dpr` trong `audioStatus`); bảng điều khiển cảnh báo nếu nhỏ hơn 1080×1920.
- Số người & chỗ ngồi: số người lấy từ sự kiện `roomUser` của TikTok (`total` = đang xem). TikTok không báo người rời đi, nên `tidySeats` (15 giây/lần) dọn ghế của người im lặng quá `config.seatIdleMinutes` phút, và khi số ghế có người vượt số người đang xem thì người im lặng lâu nhất đứng dậy (giữ người vừa tương tác trong 1 phút hoặc đang trả lời câu hiện tại).
- `config.json`: tên lớp, thầy giáo, thời gian, điểm, quà 50/50, âm thanh.

## Việc còn dang dở
1. ~~Chuyển bộ đề đọc thật sang `questions.json`~~ — xong (2026-12-17). Chưa xem thử trên overlay những đoạn văn dài (dài nhất ~660 ký tự, câu 46–50 TOPIK II) có vừa bảng không.
2. **Giọng thầy chưa chạy trên máy Hiếu** (nhạc và hiệu ứng thì đã chạy). Đã thêm Google làm dự phòng cùng `test-giong.bat`; cần xem kết quả test để biết lỗi do mạng/tường lửa hay do thư viện.
3. Câu nghe (듣기): chưa hỗ trợ phát file nghe.
4. Tùy chọn: thu giọng thật của Hiếu cho các câu hay dùng thay cho giọng máy.
5. Chưa thử kết nối với live TikTok thật.
