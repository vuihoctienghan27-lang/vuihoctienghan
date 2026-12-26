// Kiểm tra đề đọc: đủ câu, mỗi câu 4 lựa chọn, đúng 1 đáp án, khớp bảng đáp án chính thức (tests/reading-keys.json).
// Kiểm tra thêm: đáp án ghi trong giải thích không lệch với đáp án của câu, không còn chữ rác của AI.
// Chạy: node tests/reading-key.test.js
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert');
const { keys, pending } = JSON.parse(fs.readFileSync(path.join(__dirname, 'reading-keys.json'), 'utf8'));
const root = path.join(__dirname, '..', 'public');
const FIRST = { topik_i: 31, topik_ii: 1 };
const JUNK = /\[cite|[Xx]in lỗi bạn|file code|đặt mặc định là/;
let fails = 0, count = 0, skipped = 0;
const check = (fn) => { try { fn(); } catch (e) { fails++; console.error('FAIL', e.message); } };

for (const [level, exams] of Object.entries(keys)) {
  for (const [n, key] of Object.entries(exams)) {
    const html = fs.readFileSync(path.join(root, 'reading', level, `topik${n}.html`), 'utf8');
    const name = `${level} đề ${n}`;
    check(() => assert(!JUNK.test(html), `${name}: còn chữ rác "${(html.match(JUNK) || [])[0]}"`));
    const parts = html.split(/<div class="question-block" id="q(\d+)"/);
    const got = {};
    for (let i = 1; i < parts.length; i += 2) got[+parts[i]] = parts[i + 1];
    const wait = ((pending[level] || {})[n]) || [];
    for (let i = 0; i < key.length; i++) {
      const q = FIRST[level] + i, s = got[q], at = `${name} câu ${q}`;
      check(() => {
        assert(s, `${at}: thiếu khối câu hỏi`);
        const flags = [...s.matchAll(/checkAnswer\(this,\s*(true|false)\)/g)].map((m) => m[1]);
        assert.strictEqual(flags.length, 4, `${at}: có ${flags.length} lựa chọn`);
        assert.strictEqual(flags.filter((f) => f === 'true').length, 1, `${at}: phải có đúng 1 đáp án`);
        const ans = flags.indexOf('true') + 1;
        const said = s.match(/Tại sao chọn (?:vị trí )?\[?\s*([①②③④㉠㉡㉢㉣])/);
        if (said) assert.strictEqual('①②③④㉠㉡㉢㉣'.indexOf(said[1]) % 4 + 1, ans, `${at}: giải thích nói ${said[1]}, đáp án là ${ans}`);
        if (wait.includes(q)) { skipped++; return; }
        assert.strictEqual(ans, +key[i], `${at}: trang ${ans} ≠ bảng ${key[i]}`);
        count++;
      });
    }
  }
}
if (fails) { console.error(fails + ' lỗi'); process.exit(1); }
console.log(`reading-key: OK (${count} câu khớp, ${skipped} câu chờ đề gốc)`);
