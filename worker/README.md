# Chấm AI qua Cloudflare Worker (giữ gói Spark)

Khoá AI không còn nằm trong Firestore hay trình duyệt. Trình duyệt gọi Worker kèm Firebase ID token;
Worker kiểm token, giới hạn lượt/ngày rồi gọi Groq → Gemini → OpenRouter.

Các file: `grade-worker.js` (Worker), `wrangler.toml` (cấu hình), `gemini-grader.client.js` (bản thay cho
`public/assets/js/gemini-grader.js`). Kiểm thử: `node tests/worker-grade.test.js`.

## Triển khai (làm một lần)

1. Tạo tài khoản Cloudflare (miễn phí), cài Node, rồi trong thư mục `worker/`:
   ```
   npx wrangler login
   ```
2. (Khuyên dùng) tạo KV để giới hạn 60 lượt/người/ngày, dán `id` vào `wrangler.toml` và bỏ dấu `#`:
   ```
   npx wrangler kv namespace create QUOTA
   ```
3. Sửa `ALLOWED_ORIGINS` trong `wrangler.toml` cho đúng tên miền thật của site.
4. Nạp khoá (thu hồi khoá cũ đang nằm ở Firestore, tạo khoá mới; nhiều khoá thì ngăn cách bằng dấu phẩy):
   ```
   npx wrangler secret put GROQ_KEYS
   npx wrangler secret put GEMINI_KEYS
   npx wrangler secret put OPENROUTER_KEY
   ```
5. `npx wrangler deploy` → nhận địa chỉ dạng `https://topik-cham-diem.<tên>.workers.dev`.

## Chuyển trang web sang Worker

1. Chép `worker/gemini-grader.client.js` đè lên `public/assets/js/gemini-grader.js`, sửa `GRADE_ENDPOINT` thành địa chỉ Worker.
2. Trong `firestore.rules`, đổi `app_config` thành `allow read, write: if isAdmin();`
3. `firebase deploy --only hosting,firestore:rules`
4. Xoá document `app_config/ai_grader` trên Firestore.

Lưu ý: bản `gemini-grader.js` hiện tại (đọc khoá từ Firestore) vẫn hoạt động cho đến khi bạn làm bước chuyển này.
Nếu sau này bật Blaze có thể dùng `functions/` + `server-mode/` thay cho Worker.
