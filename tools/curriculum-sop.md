# SOP — Soạn giáo trình 서울대 한국어 từ PDF sách

Áp dụng từ 3A/3B trở đi. **Nguyên tắc: chép từ sách, không tự soạn.** Chỉ tự soạn phần sách không có, và báo lại cho người dùng.

## 0. Chuẩn bị
- PDF sách học (`서울대 <sách> student book.pdf`) nằm trong `Downloads`. Workbook (nếu có) làm ở bước 13.
- Worktree: `git merge --ff-only update-code` trước khi làm (nhánh chạy thật là `update-code`).
- Thư mục soạn: `Downloads/soan-seoul-<cặp sách>/<sách>/`. File nhập xuất ra `Downloads/giao-trinh-seoul-<sách>.json` và `Downloads/anh-seoul-<sách>-day-du.json`.
- PDF là bản scan, không có lớp chữ: dựng ảnh trang bằng PyMuPDF rồi đọc và chép tay. Nên ghép 2 trang một ảnh ở 95 dpi.

## 1. Bản đồ trang
- Dựng dải tiêu đề (`clip 0,5,260,75`, 60 dpi) của mọi trang thành ảnh lưới, rồi ghi số trang PDF của từng phần trong mỗi bài: 어휘, 문법과 표현, 말하기, 읽고 말하기, 듣고 말하기, 읽고 쓰기, 과제, 문화 산책, 발음.
- Ghi vị trí các phần cuối sách: 문법 해설, 번역, 문화 해설, 듣기 지문, 모범 답안, 어휘 색인.
- **Ghi lại trang sách bị thiếu trong PDF** (đối chiếu số trang in ở lề) để báo người dùng.

## 2. Khung giáo trình (từ vựng + ngữ pháp)
- Tên bài lấy theo 교재 구성표.
- Từ vựng lấy theo bảng 어휘 색인, ghi dạng `trang|từ|nghĩa Việt|emoji` vào `words.txt`. Bài của từ suy ra từ số trang.
- Ngữ pháp theo 구성표, ghép với thư viện `public/assets/js/grammar-library.js` qua `libmap.txt` (`libId`). Mục nào thư viện chưa có thì soạn mục mới, kèm cấu hình máy chia (`grammar-conjugator-rules.js`), và tạo MP3 bằng `tools/grammar-tts/gen.py`.
- Dựng file bằng `book.py` (trong `soan-seoul-3a-3b/`).

## 3. Ảnh từ vựng
- Cắt tranh từ trang 어휘 của sách (như 1A–2B), key là ID từ (vd `snu4a_l1_w001`).
- Từ nào sách không có tranh thì dùng Twemoji (`media.py`, có ghi nguồn).

## 4. Hội thoại (tab 💬)
- Chép các đoạn 말하기 (và 읽고 말하기 nếu đó là hội thoại) theo dạng `người nói: câu Hàn = bản dịch Việt`. Lời chỉ dẫn sân khấu để trong `(…)`, lời dẫn cảnh dùng nhân vật `해설`.
- Cắt tranh cảnh tự động theo khung viền màu (dò đường viền dọc trái/phải), key `snu<sách>_l<bài>_d<n>`.

## 5. Nghe (tab 🎧)
- Lời nghe chép từ 듣기 지문 cuối sách, câu hỏi chép từ trang 듣고 말하기, đáp án lấy từ 모범 답안.
- Câu viết tự do hoặc điền bảng thì đổi thành trắc nghiệm, đáp án đúng giữ theo sách.
- Câu có tranh: cắt vùng tranh, key `snu<sách>_l<bài>_ls<n>` (trang học hiện ảnh theo id bài nghe).
- Đáp án sách mâu thuẫn với lời nghe thì chọn theo lời nghe và ghi chú lại.

## 6. Đọc (tab 📖)
- Chép bài 읽고 쓰기 (và 읽고 말하기 nếu là bài đọc) theo từng câu/đoạn kèm bản dịch, cùng câu hỏi và đề 쓰기 (`task`/`taskVi`).
- Tranh minh họa key `..._rd<n>`.

## 7. Văn hóa (tab 🏮)
- Chép 문화 산책 (chú thích bảng biểu/truyện tranh đưa thành từng dòng), tranh key `..._cu<n>`.

## 8. Phát âm (tab 🗣)
- Ghi tiêu đề, `formula`, `rule` (bản Hàn kèm giải thích Việt).
- Ví dụ của sách chia nhóm W (từ) / S (câu) / D (hội thoại `A — B`). Phiên âm `[…]` tự thêm.
- Thêm 3–4 câu đố `Z: từ | đáp án đúng* | sai | sai`.

## 9. Ghép và soát
- Định dạng nguồn và script ghép: `soan-seoul-3a-3b/sach-nghe-doc/` (`<sách>_scripts.txt`, `<sách>_book2.txt`, `crops_extra.txt`, `build2.py`). Script báo các lỗi: thiếu ` = `, câu hỏi thiếu đáp án, tranh không khớp mục nào.
- Ghép mọi tranh thành ảnh lưới để soát vùng cắt bị lệch hoặc lẹm chữ.
- Giữ bản sao lưu file cũ trước khi ghi đè.

## 10. MP3
- Thêm nhân vật mới vào `tools/curriculum-tts/speakers.json` (F = SunHi, M = InJoon).
- Chạy `python -I tools/curriculum-tts/gen.py <giao-trinh.json>…`. Lời chỉ dẫn `(…)` trong câu sẽ không được đọc.
- Commit trong worktree, rồi `git -C <thư mục chính> merge --ff-only <nhánh>`. Nếu thư mục chính có MP3 chưa commit trùng tên thì đối chiếu nội dung trước, giống nhau mới dọn.

## 11. Nhập lên web (lesson/admin.html, `firebase serve` cổng 5053, tài khoản admin)
- Giáo trình mới: dùng nút "Nhập JSON" (tạo bản riêng tư). Giáo trình đã có: cập nhật tại chỗ từng bài (ghi `dialogues/listening/reading/culture/pron` theo tên bài) để không tạo bản trùng.
- "Nhập ảnh": file thay **toàn bộ** ảnh của các bài khớp, nên luôn dùng file ảnh đầy đủ. **Chờ popup "Đã nhập N ảnh" rồi mới mở giáo trình khác.**
- Mở trang học kiểm tra vài bài (ảnh, câu hỏi, câu thoại). Xoá `public/__import_tmp/`.

## 12. Deploy
- `firebase deploy --only hosting` từ thư mục chính (nhánh `update-code`, không có thay đổi lạ).
- Kiểm tra trên web thật: một file MP3 mới, `lesson/audio/index.json`, JS mới.

## 13. (Tùy chọn) Bài tập workbook
- Nếu có PDF workbook: chép thành spec, build file `vht-curriculum-extra` có `exercises` + `media`, nhập bằng nút "Nhập Đọc · Văn hóa · Phát âm · Bài tập".
- Mỗi bài: 어휘 / 문법과 표현 / 표현 연습 (đáp án trong phần 정답 cuối sách; 표현 연습 tự viết đáp án mẫu, câu mở để kiểu `free`). Bỏ 복습 (không khớp bài nào).
- Ảnh: cắt theo từng câu (`icrop`), soát bằng contact sheet trước khi nhập.
- Đã nhập: 1A–2B; 4A (9 bài, 185 bài tập, 593 câu, 87 ảnh) và 4B (9 bài, 136 bài tập, 514 câu, 114 ảnh) ngày 2026-12-05. Workbook 4B: trang PDF = trang sách; bài 18 không có 표현 연습.
- 3A (9 bài, 837 câu, 65 ảnh) và 3B (9 bài, 820 câu, 45 ảnh) ngày 2026-12-05, file `bai-tap-seoul-3a/3b.json`. Workbook 3A/3B có 어휘 / 문법과 표현 / 문형 연습 (track, đáp án có trong 모범 답안). Workbook 3B: trang PDF = trang sách; bài 18 chỉ có 2 ngữ pháp. PDF 3A: trang 97 và 98 bị đảo thứ tự.
- Bỏ thêm: bảng tự kiểm tra (checklist). Câu nói/viết tự do sách không có đáp án thì tự viết đáp án mẫu, báo lại người dùng.

## Ghi chú theo sách
- 3A/3B: mỗi bài có 말하기 1, 2. 3B bài 18 là vở kịch (읽고 말하기). PDF 3A thiếu tr. 176–177, PDF 3B thiếu tr. 222–223.
- 4A/4B: mỗi bài có **một** 말하기 (→ tab Hội thoại) và **một** 읽고 말하기, mà ở 4A đây là bài đọc kèm câu hỏi (→ tab Đọc, thành bài đọc 1; 읽고 쓰기 là bài đọc 2). Sau đó là 듣고 말하기 (듣기 1, 2), 읽고 쓰기, 과제, 문화 산책, 발음. Trang 어휘 là bài tập chữ, không có tranh theo từng từ.
- Bản đồ trang PDF 4A (trang chương mỗi bài): 23, 43, 63, 83, 103, 123, 143, 163, 183; mỗi phần cách trang chương: 어휘 +2, 문법1 +4, 말하기 +6, 문법2 +8, 읽고 말하기 +10, 듣고 말하기 +12, 읽고 쓰기 +14, 과제 +16, 문화 +17, 발음 +18. Cuối sách: 문법 해설 214, 번역 228, 문화 해설 233, 듣기 지문 235, 과제 도움말 242, 모범 답안 245, 어휘 색인 249–260.
- Bản đồ trang PDF 4B (bài 10–18, trang chương): 23, 43, 63, 81, 101, 121, 141, 159, 179. Có bài lệch nhịp: bài 12 không có trang 문법 2, bài 16 không có trang 어휘 (có thể PDF thiếu trang), bài 18 chỉ có 어휘, 문법 1, 말하기, 과제. Cuối sách: 문법 해설 195, 번역 208, 문화 해설 215, 듣기 지문 219, 과제 도움말 226, 모범 답안 229, 어휘 색인 232–242.
  - Vì PDF 4B thiếu trang, số trang PDF (đếm từ 0) = trang sách − 1 tới hết bài 11, − 3 từ bài 12, − 5 từ bài 16. Không đoán theo nhịp: dò lại bằng cách so ảnh thu nhỏ (script `findidx.py` trong `Downloads/soan-seoul-4a-4b/`). Từ vựng (어휘 색인 ghi trang sách) chia bài theo trang sách: bài = (trang − 24) // 20 + bài đầu.
- Thư viện ngữ pháp: cấp 3 (TC3) = ngữ pháp 3A, cấp 4 (TC4) = ngữ pháp 3B + 51 mục mới của 4A/4B (thêm năm 2026-12, có máy chia); một số mục trùng với nhóm TOPIK (cấp 7). Bảng ngữ pháp từng bài 4A/4B nằm trong `build4.py` (biến `GR`).
- Bài hát trong sách (Arirang 4A bài 6, '이등병의 편지' 4B bài 17): chỉ tóm tắt nội dung, không chép lời.
- 5A/5B: **cấu trúc khác 1–4**. Mỗi đơn vị (단원, số La Mã Ⅰ–ⅩⅢ) có 2–3 bài con; mỗi bài con thành một Bài trên web (5A: 15 bài, 5B: 17 bài), đơn vị thành chặng (`stage`). Không có trang 말하기 hội thoại: tab Hội thoại lấy từ kịch bản nghe có ≥ 2 người nói (듣기 지문, không có lời 해설), dùng chung tranh với bài nghe. Từ vựng lấy từ ô 어휘와 표현 (không có tranh theo từng từ). 과제 đưa vào bài đọc đầu, bài tập từ vựng thành câu trắc nghiệm. Phát âm: sách không có, để trống.
  - Thư viện ngữ pháp cấp 5 (CC5): 91 mục mới (2026-12), cộng 8 mục đã có ở cấp khác. Bảng ngữ pháp từng bài trong `build5.py` (`NEWCNT` + `OLD`). Nguồn và script: `Downloads/soan-seoul-5a-5b/` (`5a_book2.txt`, `5b_book2.txt`, `crops5_rects.txt`, `build5.py`).
  - PDF thiếu trang: 5A tr. 220–221; 5B tr. 78–79, 84–85, 92–95, 156–157, 208–213. Đáp án câu hỏi ở trang thiếu lấy từ 모범 답안.
  - Thơ, tiểu thuyết, bài hát, trích đoạn phim: chỉ tóm tắt "(원문 요약)", không chép nguyên văn.
