// Test tra từ điển (bản React), chạy trên dữ liệu từ điển thật: node tests/dict.test.mjs
import assert from 'node:assert';
import fs from 'node:fs';
import vm from 'node:vm';
import * as L from '../web/src/dict/logic.js';

const window = { dispatchEvent() {} };
vm.createContext(Object.assign(window, { window, CustomEvent: class {} }));
for (const f of ['vocab-dictionary', 'vocab-dictionary-full']) {
  vm.runInContext(fs.readFileSync(new URL(`../public/assets/js/${f}.js`, import.meta.url), 'utf8'), window);
}
const index = L.buildIndex(window.AutoVocabDict, window.AutoVocabDictFull);
const look = (q) => { const e = L.findKorean(index, q); return e && L.toView(e).word; };

// Mọi từ có trong từ điển (từ 2 ký tự) phải ra đúng chính nó
const wrong = window.AutoVocabDictFull.filter((e) => e.w.length > 1 && look(e.w)?.trim().toLowerCase() !== e.w.trim().toLowerCase()).map((e) => `${e.w}→${look(e.w)}`);
// Biến thể tự soạn (vd. 해소하는) được phép trỏ về từ gốc
assert.ok(wrong.length <= 10, `${wrong.length} từ tra sai: ${wrong.slice(0, 10)}`);

for (const [q, want] of Object.entries({ 사과: '사과', 하나: '하나', 냉면: '냉면', 먹어요: '먹다', 갔어요: '가다', 예뻐요: '예쁘다', 학교에서: '학교', 해: '하다', ' 친구 ': '친구' })) {
  assert.equal(look(q), want, `${q} → ${look(q)}`);
}
assert.equal(look('뷁뷁'), null);

const vi = L.findVietnamese(index, 'trường học');
assert.ok(vi.length > 0 && vi.length <= 15);
assert.ok(vi.some((e) => e.w === '학교'), vi.map((e) => e.w).join());
assert.equal(L.findVietnamese(index, 'zzzz').length, 0);

const view = L.toView(index.ko.get('해소하다'));
assert.equal(view.source, 'TOPIK + KRDict');
assert.ok(view.senses.length > 1 && view.senses[0].examples.length === 5);

assert.equal(L.vocabKey('훈훈하다', 'a/ b'), '훈훈하다::a∕ b');
assert.deepEqual(L.folderNames(['A/1', 'A/2', 'B']), ['Đã lưu', 'A', 'B']);
assert.deepEqual(L.lessonsIn(['A', 'A/1', 'A/1', 'AB/2'], 'A'), ['A/1']);
console.log('dict: OK');
