# web/ — các trang viết bằng React

Site vẫn là HTML tĩnh trong `public/`. Thư mục này chứa mã nguồn của những trang đã chuyển sang React;
`npm run build` xuất ra `public/assets/react/` (được commit, nên deploy không cần cài Node).

```bash
cd web
npm install        # lần đầu
npm run watch      # tự build lại khi sửa code; mở trang bằng firebase serve như bình thường
npm run build      # build bản chính thức — chạy trước khi commit / deploy
```

**Không sửa tay** file trong `public/assets/react/`: mỗi lần build là bị xoá và ghi lại.

## Thêm một trang

1. Tạo `src/<tên>/main.jsx` (gắn vào `#root`) và thêm 1 dòng vào `pages` trong `vite.config.js`.
2. Tạo `public/<tên>-react.html` theo mẫu `leaderboard.html`: các script cũ (`auth.js`, `navbar.js`…) nạp trước,
   rồi `<script type="module" src="/assets/react/<tên>.js">`. Thêm `<meta name="robots" content="noindex">` khi còn chạy thử.
3. Dùng lại đồ trong `src/shared/`: `firebase.js` (`useUid`, `userDoc` — không khởi tạo Firebase lần hai), `mount.jsx`,
   `icons.jsx` (bộ `ui-icons.js`), `useKeydown.js`, `text.js` (HTML → chữ thuần), `shuffle.js`, `speak.js` (đọc tiếng Hàn),
   `tabScroll.js` (thanh tab dính đỉnh, nhớ chỗ cuộn từng tab), `translate.js` (Google dịch), `level.js` (EXP, danh hiệu), `dates.js` (ngày dạng YYYY-MM-DD).
   Cửa sổ nổi phải dùng `createPortal(…, document.body)`: khung kính mờ (`backdrop-filter`) nhốt phần tử `position: fixed`.
4. Tách phần tính toán ra file `.js` riêng, viết test ở `tests/<tên>.test.mjs`.
5. So với trang cũ (máy tính + điện thoại, đăng nhập + chưa đăng nhập), rồi mới thay trang cũ và bỏ `noindex`.

## Lộ trình

| Giai đoạn | Trang | Trạng thái |
|---|---|---|
| 1 | Nền Vite + React, `leaderboard.html` | Xong, đã thay trang cũ |
| 2 | `mistakes.html`, `dict.html` | Xong, đã thay trang cũ |
| 3 | `vocab.html` (sổ từ cá nhân), `mypage.html` | Xong, đã thay trang cũ |
| 4a | `duel.html` | Xong, đã thay trang cũ |
| 4b | `lesson/index.html`, `lesson/lesson.html` | Xong, đã thay trang cũ, `curriculum-learn.js` đã xoá |
| 4c | `lesson/admin.html` | Xong, đã thay trang cũ, `curriculum-admin.js` đã xoá |
| 4d-1 | `classes.html`: danh sách lớp, giai đoạn, danh sách buổi học, nhập mã, hạn nộp, tiến độ học viên | Xong, đã thay trang cũ (`src/classes/`) |
| 4d-2 | Trong buổi học: từ vựng, xem ngữ pháp (`Lesson.jsx`) | Xong, đã thay trang cũ |
| 4d-3 | Học viên làm và nộp bài tập (`Exercise.jsx`, `Worksheet.jsx`) | Xong, đã thay trang cũ |
| 4d-4 | Giáo viên soạn ngữ pháp, bài tập và chấm bài (`TeacherExercise.jsx`, `Grading.jsx`, `GrammarEditors.jsx`, `Library.jsx`) | Xong, đã thay trang cũ; `class-lesson.html` và `shared-vocab.js` đã xoá |

Trang giảng dạy Hán Hàn: `hanhan-day.html`, `src/hanhan/` (chỉ admin). Nội dung ở Firestore `teaching_hanhan`, bản gốc là `tools/hanhan/teaching.json`; sửa file rồi bấm "Nạp lại dữ liệu" trên trang.

### Sổ từ và lớp học

Trang thi đấu: `src/duel/session.js` lo phòng và phần thưởng; diễn biến trận vẫn do `duel-tug.js`, `duel-ninja.js`, `duel-bot.js` vẽ vào `#duTug`, `#duNinja`, `#duResult` và gọi `window.Duel.rematch()`, `toLobby()`.

Trang giáo trình: `src/lesson/` (`logic.js` tính toán, `player.js` phát tiếng, mỗi tab một file). Kiểu dáng vẫn ở `public/assets/css/curriculum-learn.css`; HTML ngữ pháp do giáo viên soạn được gắn thẳng vào khung trống trong `src/shared/GrammarContent.jsx` (trang lớp học cũng dùng).

Trang lớp học: `src/classes/` (`logic.js` tính toán, `data.js` ghi Firestore, `Classes.jsx` lớp và danh sách buổi học, `Lesson.jsx` trong buổi học, `grammarHtml.js` đổi các kiểu lưu ngữ pháp thành HTML). Lưới từ, ô thêm từ, nút luyện tập lấy từ `src/vocab/`; `vocab-game.js` gọi `window.saveSharedWordStatus` do `Lesson.jsx` đặt. Bài tập: `Exercise.jsx` (tab của học viên: bài tương tác tự lưu, bài viết nộp để chấm), `quizAttempt.js` (đọc / điền lại câu trả lời, mã băm phải giữ nguyên), `Worksheet.jsx` (cửa sổ làm bài viết), `src/shared/RichEditor.jsx` (khung soạn thảo dùng chung), `src/shared/grammarQuiz.js` (bộ chạy bài tập, chung với ngữ pháp). Phần giáo viên: `TeacherExercise.jsx` (đề, hạn nộp, tiến độ), `Grading.jsx` + `corrections.js` (chấm bài), `GrammarEditors.jsx` + `pasted.js` (soạn ngữ pháp, tách bài dán), `Library.jsx` (thư viện ngữ pháp). HTML của học viên phải qua `src/shared/cleanHtml.js` trước khi hiện cho giáo viên. Sổ từ dùng lại `Floating.jsx`, `DueStrip.jsx`, `JoinDialog`; CSS của chúng nằm ở `src/vocab/vocab.css` vì cả hai trang cùng nạp file đó. Link cũ `class-lesson.html` chuyển hướng trong `firebase.json`.

Trang soạn giáo trình: `src/admin/` (`logic.js` định dạng soạn thảo và dọn dữ liệu, `data.js` ghi Firestore, `actions.jsx` các việc có hộp thoại, `store.js` trạng thái chung vì hộp thoại SweetAlert2 vẽ ở cây React riêng). `curriculum-sync.js` vẫn là script thường, `classes.html` cũng dùng.

Trang `vocab.html` cũ có hai phần, nay tách đôi: `vocab.html` (React) là sổ từ cá nhân, `classes.html` (React) là mục "Giáo trình".
Link cũ `vocab.html?view=classes`, `?f=`, `?sf=` tự chuyển sang `classes.html`. `classes.html` không được ghi `vocabLists` hay Daily Vocab: việc đó của `useNotebook.js`.

`vocab-game.js`, `srs.js`, `curriculum-personal.js` đọc sổ từ qua biến toàn cục (`_allVocabData`, `currentStudyList`, `activeStatusFilter`…), do `src/vocab/Notebook.jsx` và `useNotebook.js` đặt.

Giữ HTML tĩnh: đề đọc/nghe/viết, ngữ pháp, trang chủ. Logic có sẵn (`grading-engine.js`, `grammar-conjugator.js`,
`ninja-match.js`, `ko-deconj.js`) dùng lại, không viết lại.
