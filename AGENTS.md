# AGENTS.md — vuihoctienghan

TOPIK exam prep platform (Vietnamese). Static HTML/CSS/JS, no framework, no build step — except pages being migrated one by one to React in `web/` (Vite; built output is committed in `public/assets/react/`, never edit it by hand). Read `web/README.md` before touching those pages.

## Tech & hosting

- **Hosting**: Firebase Hosting (`firebase.json` serves `public/`)
- **Project**: `vuihoctienghan2027` (`.firebaserc`)
- **Auth / DB**: Firebase Auth (Google sign-in) + Firestore — loaded via CDN compat SDKs, **all pages pinned to `firebasejs/10.8.1`** (keep one version when adding pages)
- **CDN deps**: SweetAlert2, canvas-confetti, Pretendard/Inter fonts

## Project layout

```
public/
  index.html                # Landing page
  404.html                  # Custom error page
  auth.js                   # Firebase init & Google Auth (in root, not assets/js/)
  dict.html                 # Dictionary lookup
  forum.html                # Forum / community
  leaderboard.html          # Leaderboard / xếp hạng
  mypage.html               # User profile / My Page
  vocab.html                # Sổ từ vựng cá nhân (React, web/src/vocab)
  classes.html              # Mục Giáo trình: lớp học 1:1, từ vựng, ngữ pháp, bài tập; giáo viên soạn đề, chấm bài, soạn ngữ pháp ngay trong buổi học (React, web/src/classes); link cũ vocab.html?view=classes và class-lesson.html tự chuyển về đây
  hanhan.html               # Hán Hàn cho học viên: lưới 200 gốc + cửa sổ sơ đồ (assets/js/hanhan.js, assets/css/hanhan.css); chữ Hán từng từ ở assets/js/hanhan-hanja.js, tạo bằng node tools/hanhan/build-hanja.js
  hanhan-day.html           # Dạy Hán Hàn, chỉ admin (React, web/src/hanhan): 200 gốc, tìm kiếm, che nội dung, sơ đồ kéo thả, viết chữ Hán (hanzi-writer qua CDN), 3 trò chơi chia đội; dữ liệu ở Firestore teaching_hanhan, nạp từ tools/hanhan/teaching.json
  duel.html                 # Thi đấu 1-1 (React, web/src/duel): kéo co trắc nghiệm, Ninja phi tiêu, đấu bot
  assets/js/                # ~85 vanilla JS modules, no bundler
  assets/css/               # 13 CSS files
  grammar/                  # Grammar home + socap/trungcap/caocap pages, admin.html
  listening/home.html       # Listening sub-home page
  listening/topik_i/        # TOPIK I listening (topik*.html + transcript .txt)
  listening/topik_ii/       # TOPIK II listening
  reading/topik_i/          # TOPIK I reading (type_* and topik* pages)
  reading/topik_ii/         # TOPIK II reading
  writing/topik_ii/         # TOPIK II writing (topik*, type51–54, wongoji53.html = 원고지 câu 53)
  lesson/, video/, games/   # Bài giảng, học qua video, minigame từ vựng
  lesson/index.html, lesson.html, admin.html  # Kho giáo trình: index + lesson là React (web/src/lesson), admin.html = trang soạn, React (web/src/admin); /curriculum/* chuyển hướng về đây
  grammar/audio/            # MP3 máy chia ngữ pháp (tools/grammar-tts/gen.py) + index.json
  lesson/audio/             # MP3 đọc sẵn (tools/curriculum-tts/gen.py) + bảng tra index.json
  home/                     # Copied index.html for sub-skill home pages
  implementation_plan.md    # Historical carousel implementation spec
```

## Key JS modules (how the app wires together)

| Category | File | Role |
|----------|------|------|
| **Core** | `auth.js` (root) | Firebase `initializeApp`, Google sign-in, streak tracking |
| **Core** | `navbar.js` | Auto-injects sticky glassmorphism navbar + side drawer into every page |
| **Core** | `script.js` | Global state, dark mode, text cleanup, vocab folders |
| **Core** | `menu.js` | Drawer toggle for navbar |
| **Core** | `theme-picker.js` | 30+ gradient backgrounds, user pickable via `window.THEME` |
| **Core** | `theme.js` | Auto-injects footer into every page |
| **Exam** | `exam.js` | Exam start screen (practice/exam mode), timer, scoring, auth guard |
| **Exam** | `navigator.js` | Question navigator panel for full exam pages |
| **Exam** | `type-navigator.js` | Question navigator for type-practice pages (listens to `typeQuestionsLoaded`) |
| **Exam** | `block1.js` / `block2.js` | Question block rendering for type-practice pages |
| **Exam** | `activity-tracker.js` | Study time tracking → Firestore (10min blocks → +5 EXP) |
| **Exam** | `explain-i18n.js` | Giải thích đề bằng tiếng Indonesia CHỈ cho tài khoản admin gán `user_private/{uid}.lang = "id"` (người dùng không tự ghi được); bản dịch `public/i18n/<skill>/<level>/topikNN.id.json` tạo bằng `tools/i18n/i18n.py`; `exam.js` đổi nhãn popup theo `<html data-explain-lang>`. Đang gắn ở 12 đề đọc TOPIK II |
| **Core** | `ui-i18n.js` | Giao diện tiếng Indonesia (menu, nút, hộp thoại, từ vựng hôm nay…) cho cùng các tài khoản có `user_private.lang`; `navbar.js` tự nạp trên mọi trang; từ điển `public/i18n/ui.id.json` (gom chữ bằng `tools/i18n/ui-extract.py`). Chỉ thay một đoạn chữ khi dịch hết được, không đụng `.explanation-content` |
| **Exam** | `audio.js` | YouTube IFrame API audio playback for listening pages |
| **Writing** | `writing.js` | Writing question keyword checking and scoring |
| **Writing** | `grading-engine.js` | Chấm câu 51/52 theo cấu hình (exact = 5, khớp ý = 4, stems+grammar = 3, stems = 2, grammar = 1) |
| **Writing** | `wongoji.js` | Xếp chữ 원고지, kiểm tra nhanh + bản sửa 1 chạm, ước lượng điểm câu 53 theo thang NIIED |
| **Writing** | `gemini-grader.js` | `callWritingAI()` — gọi AI chấm bài (khoá đọc từ Firestore `app_config` cho tới khi bật Blaze) |
| **Grammar** | `grammar-conjugator.js` + `-rules.js` + `-ui.js` | Bảng quy tắc + Máy chia ngữ pháp ở 3 nơi (mục "Quy tắc chia"): cửa sổ chi tiết `grammar/home.html`, tab Ngữ pháp giáo trình (`web/src/lesson/Grammar.jsx`, theo `libId`), ngữ pháp lớp ở `classes.html` (`web/src/shared/GrammarContent.jsx`), ghép theo tên bằng `keyFor`. Engine chia dùng chung, bảng cấu hình theo id ngữ pháp trong `grammar-library.js` (thêm ngữ pháp = thêm 1 dòng), nút "Từng bước"; MP3 giọng SunHi ở `grammar/audio/` (tạo bằng `tools/grammar-tts/gen.py`) |
| **Duel** | `duel-ninja.js` / `ninja-match.js` | Trò Ninja phi tiêu (claims/{i} chỉ tạo 1 lần) và so khớp đáp án |
| **Classes** | `web/src/classes/` | Thư mục lớp học 1:1 (Key Code qua `folder_keys`, bài tập, bài nộp, chấm bài); sổ từ dùng lại nút nhập mã, sổ tay nháp, dải "Bài tập cần làm" từ đây |
| **Classes** | `seoul-shelf.js` + `tonghop-shelf.js` + `yonsei-shelf.js` | Kệ sách ở mục Giáo trình: khung chung `makeBookShelf()` trong `seoul-shelf.js`, mỗi bộ sách một cấu hình, dữ liệu ở `*-books.js`. Bìa Tổng hợp và Yonsei vẽ ở `tools/book-covers/covers.html`, xuất JPG bằng `python tools/book-covers/build.py` |
| **Leaderboard** | `leaderboard.js` | Leaderboard V2 display with confetti animation |
| **Vocab** | `mypage-vocab.js` | Sổ từ bản cũ, không trang nào nạp nữa; sổ từ cá nhân nay ở `web/src/vocab/` |
| **Vocab** | `vocab-autowrap.js` | Auto-wrapping vocab highlighting in text |
| **Vocab** | `vocab-dictionary.js` | Dictionary data array (Korean vocabulary) |
| **Vocab** | `home-progress.js` | User exam progress for home pages (reading/listening/writing) |
| **Vocab** | `vocab-external.js` | External dictionary API integration (Naver) |
| **Vocab** | `vocab-tooltip.js` | Smart vocab popup tooltip (SweetAlert2) |
| **Audio** | `tts-read.js` | `window.readKorean(text, rate, speaker)` dùng chung cho flashcard/game/tra từ: MP3 đọc sẵn `/lesson/audio/` (bảng tra `index.json`, tạo bằng `tools/curriculum-tts/gen.py`) → Google TTS → giọng trình duyệt |
| **Games** | `game-dictation.js` | Dictation minigame |
| **Games** | `game-speaking.js` | Speaking minigame |

## Quirks & gotchas

- `auth.js` is at `public/auth.js` (not in assets/js) — loaded before all other scripts to ensure Firebase readiness
- All fix scripts in root (`fix.js`, `fix-exam.js`, `fix-type.js`) have **hardcoded absolute paths** to another machine — they will not work without editing
- `.github/`, `.cursor*`, and `opencode.json` do not exist; key instruction files: `AGENTS.md` (primary), `README.md` (project overview), `public/implementation_plan.md` (historical carousel spec)
- `public/temp_navbar.js` is a variant of `navbar.js` used by exam pages
- Everything in `public/` is deployed publicly — keep tests, logs, `.env` and other apps out of it. `topik-writing-app/` (Next.js, not deployed) lives at the repo root.
- `public/assets/js/vocab-dictionary-full.js` is ~27 MB (lazy-loaded by hover/click lookup) — avoid loading it eagerly. Mỗi từ là một mục, từ đồng âm gộp chung và chia nhóm bằng `h` (định dạng ở đầu `convert_krdict.js`).
- `vocab-dictionary-full.id.js` (~25 MB) = cùng KRDict nhưng nghĩa tiếng Indonesia (`node convert_krdict.js id`, đọc `Dict Json/`); tài khoản có `localStorage.uiLang = 'id'` (ui-i18n.js) nạp file này thay bản tiếng Việt, và câu ví dụ được Google dịch sang `tl=id` (hover-lookup, vocab-external, dict.html).
- Firestore rules: users can only read a class (`shared_folders`) after enrolling with the right Key Code; teachers' folder list keeps `folder_keys/{code}` in sync automatically.
- Quyền từng học viên trong lớp: `shared_folders/{id}/students/{uid}.access` (không có = xem hết; `locked: true`; `words|grammar|exercise|book: false`), chỉ giáo viên ghi; xoá khỏi lớp = chuyển bản ghi sang `removed_students/{uid}` (chặn nhập mã lại). Giao diện `web/src/classes/Students.jsx`, rules `studentMay()`.
- Collection `users` đọc công khai: email và ngày sinh (`dob`) chỉ được để ở `user_private/{uid}`, rules chặn ghi vào `users`. `data.html` có nút chuyển dữ liệu cũ.
- Thêm / xoá trang thì chạy `node tools/build-sitemap.js` để cập nhật `public/sitemap.xml`; trang nội bộ gắn `<meta name="robots" content="noindex">`.

## Tests

No bundler/test runner in the app itself; tests are plain Node scripts:

```bash
node tests/wongoji.test.js          # 원고지 layout / quick check / câu 53 assessment
node tests/ninja-match.test.js      # Ninja answer matching
node tests/grading-engine.test.js   # câu 51/52 grading
node tests/grammar-conjugator.test.js  # máy chia ngữ pháp (bất quy tắc ㅂ/ㄷ/ㅅ/르/ㅎ/ㄹ/ㅡ)
node tests/leaderboard.test.mjs     # bảng xếp hạng bản React (web/src/leaderboard/logic.js)
node tests/mistakes.test.mjs        # sổ câu sai bản React (web/src/mistakes/logic.js)
node tests/dict.test.mjs            # tra từ điển bản React, chạy trên từ điển thật (web/src/dict/logic.js)
node tests/mypage.test.mjs          # trang cá nhân bản React (web/src/mypage/logic.js)
node tests/vocab.test.mjs           # sổ từ vựng bản React (web/src/vocab/logic.js)
node tests/duel.test.mjs            # thi đấu 1-1 bản React (web/src/duel/logic.js)
node tests/lesson.test.mjs          # trang giáo trình + bài học bản React (web/src/lesson/logic.js)
node tests/classes.test.mjs         # mục Giáo trình / lớp học bản React (web/src/classes/logic.js)
node tests/admin.test.mjs           # trang soạn giáo trình bản React (web/src/admin/logic.js)
node tests/hanhan.test.js          # trang Hán Hàn: mỗi từ có chữ Hán, nằm đúng nhóm trên sơ đồ
node tests/hanhan-teach.test.mjs    # trang giảng dạy Hán Hàn (web/src/hanhan/logic.js) + dữ liệu tools/hanhan/teaching.json
node tests/listening-key.test.js    # đề nghe TOPIK II: 50 câu, 1 đáp án đúng, khớp bảng đáp án (tests/listening-keys.json)
node tests/reading-score.test.js    # đọc TOPIK I: bảng điểm khớp điểm in trên đề, tổng 100
node tests/reading-key.test.js      # đề đọc: 1 đáp án đúng, khớp bảng đáp án (tests/reading-keys.json)
node tests/login-name.test.js       # đăng nhập lại không đè tên tự đặt (auth.js)
node tests/ko-deconj.test.js        # tra từ: tách đuôi/cấu trúc (assets/js/ko-deconj.js, dùng bởi hover-lookup.js & vocab-click-lookup.js)
cd tests/rules && npm install && npm test   # Firestore rules (emulator, needs Java 11+)
node tests/worker-grade.test.js    # Worker chấm AI (worker/): CORS, xác thực Firebase token, quota, prompt 51/52
```

On this machine port 8080 is often taken: run the emulator with a config file that sets another port (`firebase emulators:exec --config <file> ...`) and, if Java fails with a Unix-socket error, set `JAVA_TOOL_OPTIONS=-Djdk.net.unixdomain.tmpdir=<temp dir>`.

## Deployment

```bash
firebase serve    # local dev (or the "hosting" entry in .claude/launch.json, port 5053)
firebase deploy --only hosting,firestore:rules   # production
```

- Project đang ở gói **Spark** (miễn phí): `functions/` (gradeWriting, listAuthUsers) **không** được khai báo trong `firebase.json` vì deploy functions cần Secret Manager → bắt buộc gói Blaze. Khi bật Blaze, thêm lại mục `"functions": [{ "source": "functions", "codebase": "default" }]` rồi làm theo hướng dẫn ở đầu `functions/index.js` và `server-mode/README.md`.

## Page conventions

- Landing: `lang="vi"`, type-practice pages: `lang="vi"`, exam pages: `lang="ko"`
- Relative asset paths from content pages: `../../assets/js/`, `../../assets/css/`
- Random gradients via `--random-bg-gradient` CSS variable (set by `script.js`)
- Exam pages have `.container` → `exam.js` injects start screen before it
- `window.learningActive = true` must be set for activity tracking to work
