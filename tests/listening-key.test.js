// Kiểm tra đề nghe TOPIK II: đủ 50 câu, mỗi câu đúng 1 đáp án đúng và khớp bảng đáp án chính thức.
const fs = require('fs'), path = require('path'), assert = require('assert');
const { keys } = JSON.parse(fs.readFileSync(path.join(__dirname, 'listening-keys.json'), 'utf8'));
let fails = 0;
for (const [n, key] of Object.entries(keys)) {
  const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'listening', 'topik_ii', `topik${n}.html`), 'utf8');
  const parts = html.split(/<div class="question-block" id="q(\d+)"/);
  const got = {};
  for (let i = 1; i < parts.length; i += 2) {
    const flags = [...parts[i + 1].matchAll(/checkAnswer\(this, (true|false)\)/g)].map(m => m[1]);
    const opts = flags.length;
    const idx = flags.indexOf('true');
    const trues = flags.filter(f => f === 'true').length;
    got[+parts[i]] = { opts, idx: idx + 1, trues };
  }
  for (let q = 1; q <= 50; q++) {
    const g = got[q];
    try {
      assert(g, `đề ${n} câu ${q}: thiếu khối câu hỏi`);
      assert.strictEqual(g.opts, 4, `đề ${n} câu ${q}: có ${g.opts} lựa chọn`);
      assert.strictEqual(g.trues, 1, `đề ${n} câu ${q}: có ${g.trues} đáp án đúng`);
      assert.strictEqual(g.idx, +key[q - 1], `đề ${n} câu ${q}: trang ${g.idx} ≠ bảng ${key[q - 1]}`);
    } catch (e) { fails++; console.error('FAIL', e.message); }
  }
}
if (fails) { console.error(fails + ' lỗi'); process.exit(1); }
console.log('listening-key: OK (' + Object.keys(keys).length + ' đề × 50 câu)');
