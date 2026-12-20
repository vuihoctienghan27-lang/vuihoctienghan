# Lớp giải đề TOPIK trên TikTok LIVE

Người xem vào live sẽ hiện lên **ngồi trong lớp học** (ảnh đại diện + tên). Họ trả lời bằng cách **bình luận 1, 2, 3 hoặc 4**. Hết giờ, màn hình công bố đáp án, tỉ lệ chọn từng phương án, lời giải thích tiếng Việt và **Bảng vàng** điểm số. Người tặng quà từ 30 kim cương trở lên sẽ kích hoạt **50/50**, loại bớt 2 đáp án sai.

## 1. Cài đặt (làm một lần)

1. Cài **Node.js** bản LTS từ https://nodejs.org
2. Giải nén thư mục này, mở Terminal (hoặc Command Prompt) ngay trong thư mục, rồi chạy:
   ```
   npm install
   ```

## 2. Chạy thử, không cần live

```
npm run demo
```
Sau đó mở trình duyệt:
- **Bảng điều khiển:** http://localhost:8787/control.html
- **Màn hình lớp học:** http://localhost:8787/overlay.html

Người xem giả sẽ tự vào lớp và trả lời. **Âm thanh chỉ phát ở trang lớp học `overlay.html`**; khung xem trước trong bảng điều khiển luôn tắt tiếng. Mục "Âm thanh" trên bảng điều khiển cho biết trang lớp học đã có tiếng chưa và nếu lỗi thì sửa thế nào. Chạy `npm run demo:auto` nếu muốn câu hỏi tự chạy liên tục.
Trên Windows có thể bấm đúp file `chay-thu.bat`.

## 3. Live thật

1. Bật live trên TikTok bằng **LIVE Studio** trên máy tính, khổ dọc 1080×1920.
2. Trong LIVE Studio, thêm nguồn **Link** (hoặc Browser Source nếu dùng OBS) với địa chỉ
   `http://localhost:8787/overlay.html`, kích thước 1080×1920.
3. Khi đã lên live, chạy lệnh sau với tên TikTok của bạn (không cần dấu @):
   ```
   node server.js ten_tiktok_cua_ban
   ```
   Hoặc sửa tên trong file `chay-live.bat` rồi bấm đúp.
4. Điều khiển lớp học từ http://localhost:8787/control.html

### Phím tắt trên bảng điều khiển
| Phím | Việc |
|---|---|
| Space | Bắt đầu câu hỏi (bắt đầu đếm giờ) |
| Enter | Công bố đáp án |
| → / ← | Câu tiếp / câu trước |
| H | 50/50 do cô giáo tặng |

## 4. Thay bằng bộ đề của bạn

Mở file `questions.json` và thay bằng câu hỏi trên web của bạn. Mỗi câu có dạng:
```json
{
  "id": "83-읽기-5",
  "section": "읽기 · Chủ đề",
  "instruction": "다음은 무엇에 대한 글인지 고르십시오.",
  "passage": "Đoạn văn (nếu có), xuống dòng bằng \\n",
  "question": "Câu hỏi, có thể <u>gạch chân</u>",
  "options": ["phương án 1", "phương án 2", "phương án 3", "phương án 4"],
  "answer": 2,
  "explanation": "Giải thích tiếng Việt, hiện ra khi công bố đáp án"
}
```
- `answer` có thể viết là 1–4, "①", "B" hoặc nguyên văn phương án đúng.
- Nếu web của bạn đánh số đáp án từ 0, đổi `"answerZeroBased": true` trong `config.json`.
- Chương trình tự nhận một số tên trường khác như `choices`, `correct`, `giaiThich`… Câu nào không đọc được đáp án sẽ bị bỏ qua và báo trong Terminal.
- Sửa đề trong lúc chạy thì bấm **↻ Nạp lại đề** trên bảng điều khiển.

Câu nghe (듣기) cần phát âm thanh, nên bản này tạm thời phù hợp nhất với câu đọc (읽기).

## 5. Tùy chỉnh trong `config.json`
- `className`, `brand`: tên lớp và tên web hiện ở đầu màn hình
- `timerSeconds`: số giây cho mỗi câu
- `hintGiftMinDiamonds`: số kim cương tối thiểu của quà để kích hoạt 50/50
- `points`: điểm cho câu đúng, thưởng trả lời nhanh, thưởng chuỗi đúng liên tiếp
- `seats`: số chỗ ngồi (mặc định 25). Hết chỗ thì người im lặng lâu nhất nhường chỗ.

## 6. Thầy giáo trên màn hình
Thầy giáo đứng bên phải bảng và tự phản ứng theo lớp học:
- Lúc ra câu hỏi: cầm thước chỉ bảng, đọc đề cho cả lớp
- Khi có người mới vào: vẫy tay chào tên người đó
- Khi có người tặng quà: cười, gật đầu cảm ơn
- Lúc công bố đáp án: giơ hai tay reo, khen người trả lời nhanh nhất
- Còn 5 giây: nhắc "빨리빨리!"

Trong `config.json`:
- `teacherName`: tên hiện trên bong bóng lời thoại (mặc định "Thầy Hiếu")
- `teacherStyle`: `"cartoon"` là thầy giáo hoạt hình, `"photo"` là thân hoạt hình gắn mặt thật
- `teacherPhoto`: ảnh mặt dùng cho kiểu `"photo"`, đặt trong thư mục `public/` (ảnh vuông, mặt ở giữa)

Muốn đổi câu thầy nói, mở `public/overlay.html` và tìm hàm `teacherReact`.

## 7. Âm thanh: giọng thầy, nhạc nền, hiệu ứng
- **Giọng thầy** đọc mọi lời thoại trong bong bóng. Phần tiếng Việt dùng giọng nam `vi-VN-NamMinhNeural`, phần tiếng Hàn dùng giọng nam `ko-KR-InJoonNeural`. Giọng do dịch vụ đọc của Microsoft Edge tạo ra, nên **máy cần có Internet**. Câu nào đã đọc một lần sẽ được lưu vào thư mục `.tts-cache` để lần sau phát ngay. Nếu không tạo được giọng, trang sẽ thử dùng giọng tiếng Việt có sẵn trên máy; không có thì thầy chỉ hiện chữ.
- **Cho thầy nói câu bất kỳ**: gõ vào ô "Gõ câu cho thầy nói…" trên bảng điều khiển rồi bấm Nói.
- **Nhạc nền** (`public/sounds/bgm.mp3`) phát lặp liên tục và tự nhỏ lại khi thầy nói. Bản nhạc này do máy tự tổng hợp, không vướng bản quyền. Bạn có thể thay bằng nhạc riêng (đặt cùng tên, hoặc sửa `audio.musicFile`). **Đừng dùng bài hát có bản quyền**, vì TikTok có thể tắt tiếng hoặc hạn chế buổi live.
- **Hiệu ứng** nằm trong `public/sounds/`: `question` (chuông ra câu hỏi), `tick` (đếm 5 giây cuối), `timeup` (hết giờ), `drumroll` (trống dồn), `reveal` (công bố đáp án), `join` (người vào), `answer` (có người trả lời), `gift` (tặng quà), `hint` (50/50). Muốn đổi tiếng nào thì thay file mp3 cùng tên.
- Chỉnh âm lượng, bật/tắt nhạc và giọng ngay trên bảng điều khiển. Đổi giọng đọc trong `config.json`, mục `audio` (`voiceVi`, `voiceKo`, `voiceRate`). Ví dụ đổi sang giọng nữ: `vi-VN-HoaiMyNeural`, `ko-KR-SunHiNeural`.

**Đưa âm thanh lên live:**
- Âm thanh chỉ phát từ trang lớp học (`overlay.html`). Khung xem trước trên bảng điều khiển luôn tắt tiếng để không bị vang đôi.
- Dùng **OBS**: trong Browser Source, tick "Control audio via OBS" thì tiếng vào thẳng buổi live.
- Dùng **LIVE Studio**: nếu nguồn Link không có tiếng, bật thu âm thanh hệ thống (desktop audio) trong phần cài đặt âm thanh của LIVE Studio.
- Mở overlay bằng Chrome thường thì Chrome có thể chặn tự phát âm thanh: bấm một lần vào nút "🔊 Bấm vào đây để bật âm thanh".

## Lưu ý
- Phần đọc bình luận dùng thư viện **không chính thức** `tiktok-live-connector`. Nếu TikTok thay đổi hệ thống, thư viện có thể tạm ngừng chạy cho đến khi được cập nhật. Khi đó chạy `npm update`.
- Giao diện TikTok che phần dưới màn hình (khung bình luận) và mép phải (các nút). Vì vậy câu hỏi được đặt ở nửa trên; vài hàng ghế cuối có thể bị che một phần.
- Quà tặng chỉ tạo hiệu ứng và gợi ý 50/50, **không cộng điểm**, để Bảng vàng công bằng.
