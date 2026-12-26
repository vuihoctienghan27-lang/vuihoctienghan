// Test trang giảng dạy Hán Hàn: node tests/hanhan-teach.test.mjs
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { buildIndex, buildLookup, fromDocs, layoutMap, makeBuild, makeMemory, makeQuiz, plain, search, strokeChar, syllables, toDocs, validate } from '../web/src/hanhan/logic.js';

const roots = validate(JSON.parse(readFileSync(new URL('../tools/hanhan/teaching.json', import.meta.url), 'utf8')));
assert.equal(roots.length, 200);
assert.equal(roots.reduce((n, r) => n + r.words.length, 0), 1360);
assert.throws(() => validate({ roots: [] }));
assert.throws(() => validate({ kind: 'hanhan-teach', roots: [{ root: '학', tip: 'x', hanja: [{ c: '學' }], words: [{ w: '학교', h: '校學', i: 0, vi: 'x' }] }] }));

// Lưu rồi đọc lại phải y nguyên, kể cả khi Firestore trả về sai thứ tự; mỗi tài liệu dưới 1 MB
const docs = toDocs(roots);
assert.deepEqual(fromDocs([...docs].reverse()), roots);
assert.ok(docs.every((d) => Buffer.byteLength(d.json) < 900_000));

assert.equal(plain('Đại học Trưởng'), 'dai hoc truong');
const word = (w) => roots.flatMap((r) => r.words).find((x) => x.w === w);
assert.deepEqual(syllables(word('학교')), [{ ko: '학', han: '學', hv: 'học' }, { ko: '교', han: '校', hv: 'hiệu' }]);

const index = buildIndex(roots);
const top = (q) => search(index, q)[0];
assert.deepEqual([top('학').kind, top('학').title], ['root', '학']);
assert.equal(top('학교').title, '학교');
assert.deepEqual([top('學').kind, top('學').title], ['hanja', '學']);
assert.equal(top('trường học').title, '학교');
assert.equal(top('truong hoc').title, '학교');
assert.equal(top('  TRƯỜNG   HỌC ').title, '학교');
assert.equal(top('học hiệu').title, '학교');
assert.ok(search(index, 'nhật ký').some((x) => x.title === '일기'));
assert.ok(search(index, '시장에').some((x) => x.title === '시장'), 'tìm được trong câu ví dụ');
assert.deepEqual(search(index, '   '), []);
assert.deepEqual(search(index, 'zzzzq'), []);
const titles = search(index, '학', 100).filter((x) => x.kind === 'word').map((x) => x.title);
assert.equal(new Set(titles).size, titles.length, 'không lặp từ');

const look = buildLookup(roots);
assert.equal(roots[look.byRoot.get('교')].root, '교');
assert.ok(look.byHanja.get('校').has('교장'));

// Câu đố: đáp án luôn có mặt đúng một lần, không trùng lựa chọn, mỗi từ một câu
for (let ri = 0; ri < roots.length; ri++) {
  const quiz = makeQuiz(roots, ri);
  assert.equal(quiz.length, roots[ri].words.length);
  for (const q of quiz) {
    assert.equal(q.options.filter((o) => o === q.answer).length, 1, `${roots[ri].root} ${q.show}`);
    assert.equal(new Set(q.options).size, q.options.length);
    assert.ok(q.options.length >= 2 && q.options.length <= 4);
    if (q.kind === 'word') for (const o of q.options) if (o !== q.answer) assert.notEqual(word(o).vi, q.show);
  }
}
// Sơ đồ: đủ mọi từ, nằm trong khung, không từ nào trùng chỗ
for (const r of roots) {
  const { words, hanja } = layoutMap(r);
  assert.deepEqual(words.map((w) => w.wi).sort((a, b) => a - b), r.words.map((_, i) => i));
  assert.ok([...words, ...hanja].every((p) => p.x >= 5 && p.x <= 95 && p.y >= 5 && p.y <= 95));
  // khung nhỏ nhất 820 x 540: hai từ cạnh nhau không đè lên nhau (ô từ chưa mở nghĩa khoảng 120 x 50)
  for (const a of words) for (const b of words) if (a !== b) assert.ok(Math.abs(a.x - b.x) * 8.2 > 90 || Math.abs(a.y - b.y) * 5.4 > 48, `${r.root}: ${r.words[a.wi].w} đè ${r.words[b.wi].w}`);
}

// Lật thẻ: mỗi thẻ có đúng một cặp. Ghép chữ: luôn ghép được, mảnh nhiễu không trùng âm tiết của từ
roots.forEach((r, ri) => {
  const cards = makeMemory(r);
  assert.ok(cards.length >= 4 && cards.length <= 12);
  assert.equal(new Set(cards.map((c) => c.text)).size, cards.length);
  for (const c of cards) assert.equal(cards.filter((x) => x.id === c.id).length, 2);
  for (const q of makeBuild(roots, ri)) {
    const tiles = q.tiles.map((t) => t.ko);
    for (const ko of q.word) assert.ok(tiles.includes(ko));
    assert.ok(q.tiles.length >= q.parts.length + 3);
    const own = q.tiles.filter((t) => q.word.includes(t.ko));
    assert.equal(own.length, [...q.word].length, `${q.word}: mảnh nhiễu trùng âm tiết`);
  }
});
assert.equal(strokeChar('學'), '學');
assert.equal(strokeChar('敎'), '教');
assert.equal(strokeChar('雰'), null);
console.log('hanhan-teach: OK');
