// Tạo public/sitemap.xml từ các trang đang có. Chạy lại khi thêm / xoá trang: node tools/build-sitemap.js
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', 'public');
const BASE = 'https://vuihoctienghan2027.web.app/';
// Thư mục gốc '' và các mục cho khách xem; bỏ public/home (bản sao trang chủ), live-tiktok, bài học socap1/2 cũ
const DIRS = ['', 'games', 'grammar', 'grammar/socap', 'grammar/trungcap', 'lesson', 'listening', 'listening/topik_i', 'listening/topik_ii',
  'reading', 'reading/topik_i', 'reading/topik_ii', 'video', 'writing', 'writing/topik_ii'];
// Trang của riêng từng người, hoặc cần tham số ?id= mới có nội dung
const SKIP = new Set(['vocab.html', 'mistakes.html', 'news-article.html', 'lesson/lesson.html', 'video/lesson.html', 'grammar/admin.html']);

const urls = DIRS.flatMap((dir) => fs.readdirSync(path.join(ROOT, dir))
  .filter((f) => f.endsWith('.html')).sort()
  .map((f) => (dir ? dir + '/' : '') + f))
  .filter((p) => !SKIP.has(p) && !/<meta name="robots"[^>]*noindex/i.test(fs.readFileSync(path.join(ROOT, p), 'utf8')))
  .map((p) => BASE + encodeURI(p.replace(/(^|\/)index\.html$/, '$1')));

fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
  + urls.map((u) => `  <url><loc>${u}</loc></url>\n`).join('') + '</urlset>\n');
console.log(urls.length + ' trang');
