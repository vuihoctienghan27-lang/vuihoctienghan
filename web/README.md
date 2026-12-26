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
   `translate.js` (Google dịch), `level.js` (EXP, danh hiệu), `dates.js` (ngày dạng YYYY-MM-DD).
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
| 4c | `lesson/admin.html` (`curriculum-admin.js`) | Chưa làm |
| 4d | `classes.html` (`shared-vocab.js`, hơn 10.000 dòng) | Chưa làm |

### Sổ từ và lớp học

Trang thi đấu: `src/duel/session.js` lo phòng và phần thưởng; diễn biến trận vẫn do `duel-tug.js`, `duel-ninja.js`, `duel-bot.js` vẽ vào `#duTug`, `#duNinja`, `#duResult` và gọi `window.Duel.rematch()`, `toLobby()`.

Trang giáo trình: `src/lesson/` (`logic.js` tính toán, `player.js` phát tiếng, mỗi tab một file). Kiểu dáng vẫn ở `public/assets/css/curriculum-learn.css`; HTML ngữ pháp do giáo viên soạn được gắn thẳng vào khung trống trong `Grammar.jsx`.

Trang `vocab.html` cũ có hai phần, nay tách đôi: `vocab.html` (React) là sổ từ cá nhân, `classes.html` (HTML cũ, `shared-vocab.js` điều khiển) là mục "Giáo trình".
Link cũ `vocab.html?view=classes`, `?f=`, `?sf=` tự chuyển sang `classes.html`. `classes.html` không được ghi `vocabLists` hay Daily Vocab: việc đó của `useNotebook.js`.

`vocab-game.js`, `srs.js`, `curriculum-personal.js` đọc sổ từ qua biến toàn cục (`_allVocabData`, `currentStudyList`, `activeStatusFilter`…), do `src/vocab/Notebook.jsx` và `useNotebook.js` đặt.

Giữ HTML tĩnh: đề đọc/nghe/viết, ngữ pháp, trang chủ. Logic có sẵn (`grading-engine.js`, `grammar-conjugator.js`,
`ninja-match.js`, `ko-deconj.js`) dùng lại, không viết lại.
