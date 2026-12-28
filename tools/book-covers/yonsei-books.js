// Tạo public/assets/js/yonsei-books.js từ các file giáo trình đã nhập: node tools/book-covers/yonsei-books.js <thư mục giao-trinh-yonsei-*.json>
const fs = require('fs'), path = require('path');
const dir = process.argv[2];
const COLOR = { 1: ['#1f4fa3', '#d97a1a'], 2: ['#0f766e', '#c2632a'], 3: ['#4d7c2f', '#c9502f'], 4: ['#b4532a', '#2a6f97'], 5: ['#7b2d5b', '#b07714'], 6: ['#2b2f4a', '#d1495b'] };
const LEVEL = { 1: 'Sơ cấp 1', 2: 'Sơ cấp 2', 3: 'Trung cấp 3', 4: 'Trung cấp 4', 5: 'Cao cấp 5', 6: 'Cao cấp 6' };
const q = JSON.stringify;
const books = [1, 2, 3, 4, 5, 6].flatMap((lv) => [1, 2].map((part) => {
  const code = `${lv}-${part}`, data = JSON.parse(fs.readFileSync(path.join(dir, `giao-trinh-yonsei-${code}.json`), 'utf8'));
  const lessons = data.lessons.map((l) => {
    const m = l.title.match(/^Bài (\d+\.\d+)\. (.+?) — (.+)$/);
    if (!m) throw Error(`${code}: ${l.title}`);
    return `                L(${[m[1], m[2], m[3], l.stage].map(q).join(', ')}, ${q((l.grammar || []).map((g) => g.title.split(' - ')[0]))})`;
  });
  return `        {\n            code: '${code}', level: '${LEVEL[lv]}', color: '${COLOR[lv][0]}', accent: '${COLOR[lv][1]}', lessons: [\n${lessons.join(',\n')}\n            ]\n        }`;
}));
fs.writeFileSync(path.join(__dirname, '../../public/assets/js/yonsei-books.js'), `/* Bộ giáo trình 연세 한국어 — 12 cuốn 1-1 … 6-2, cho kệ sách ở mục Giáo trình (yonsei-shelf.js).
   Tạo bằng tools/book-covers/yonsei-books.js từ giáo trình đã nhập, đừng sửa tay. Mỗi bài: no ("1.1" = 1과 1항), kr, vi, stage (과), points (ngữ pháp).
   Ảnh bìa: /assets/img/yonsei/<code>.jpg. */
(function () {
    const L = (no, kr, vi, stage, points) => ({ no, kr, vi, stage, points });
    window.YONSEI_BOOKS = [
${books.join(',\n')}
    ];
})();
`);
console.log(books.length, 'cuốn');
