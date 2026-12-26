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

// Từ thông dụng phải đứng đầu, không bị phụ tố và từ hiếm chen lên
for (const [q, want, within] of [['tốt', '좋다', 3], ['ăn', '먹다', 3], ['nước', '물', 3], ['đi', '가다', 3], ['nhà', '집', 3], ['đẹp', '예쁘다', 5], ['thuyền', '배', 3], ['tuyết', '눈', 3], ['con ngựa', '말', 2], ['cây cầu', '다리', 2], ['máy tính', '컴퓨터', 3], ['con meo', '고양이', 1], ['nuoc', '물', 5]]) {
  const got = L.findVietnamese(index, q).map((e) => e.w);
  assert.ok(got.slice(0, within).includes(want), `${q}: cần ${want} trong ${within} từ đầu, được ${got.slice(0, 6)}`);
}

// Từ đồng âm: đủ mọi từ, từ dễ trước; từ mượn có cách viết khác cũng phải có mặt
for (const [w, wants] of Object.entries({ 배: ['bụng', 'thuyền', 'quả lê'], 눈: ['mắt', 'tuyết'], 말: ['tiếng nói', 'con ngựa'], 다리: ['chân', 'cây cầu'], 사과: ['táo', 'xin lỗi'], 먹다: ['ăn', 'mất', 'điếc'], 쓰다: ['viết', 'đắng'] })) {
  const { groups } = L.toView(L.findKorean(index, w));
  assert.ok(groups.length > 1, w);
  for (const m of wants) assert.ok(groups.some((g) => g.senses.some((s) => s.meaning.includes(m))), `${w} thiếu "${m}"`);
}
assert.ok(look('컴퓨터') && look('초콜릿'));
for (const e of window.AutoVocabDictFull) {
  if (e.h) assert.equal(e.h.reduce((n, g) => n + g.n, 0), e.s.length, e.w);
}

const view = L.toView(index.ko.get('해소하다'));
assert.equal(view.source, 'TOPIK + KRDict');
assert.ok(view.senses.length > 1 && view.senses[0].examples.length === 5);

assert.equal(L.vocabKey('훈훈하다', 'a/ b'), '훈훈하다::a∕ b');
assert.deepEqual(L.folderNames(['A/1', 'A/2', 'B']), ['Đã lưu', 'A', 'B']);
assert.deepEqual(L.lessonsIn(['A', 'A/1', 'A/1', 'AB/2'], 'A'), ['A/1']);
// Gợi ý khi gõ: từ dễ và ngắn trước, âm tiết cuối gõ dở vẫn ra, dạng chia ra dạng gốc
const names = (list) => list.map((e) => e.base || e.w);
assert.equal(names(L.suggest(index, '학교'))[0], '학교');
assert.ok(names(L.suggest(index, '학ㄱ')).includes('학교'));
assert.ok(names(L.suggest(index, '사라')).includes('사람'));
assert.equal(names(L.suggest(index, '먹었어요'))[0], '먹다');
assert.ok(names(L.suggest(index, 'con meo')).includes('고양이'));
assert.deepEqual(L.suggest(index, ' '), []);
for (const odd of ['(', '학(', '[ㄱ', '학\\', '*']) L.suggest(index, odd);
assert.ok(names(L.nearby(index, '학교뷁')).includes('학교'));
assert.ok(names(L.nearby(index, 'con meoo')).includes('고양이'));
assert.ok(L.nearby(index, 'trường học zzzz').length > 0);

assert.equal(L.brief(index.ko.get('배'), 3), 'bụng; tàu, thuyền, xuồng, ghe; quả lê');
assert.ok(L.brief(index.ko.get('배'), 1, 'thuyen').includes('thuyền'));
assert.ok(!L.brief(index.ko.get('물')).includes('Không có từ'));
assert.equal(L.posName('의존 명사'), 'danh từ phụ thuộc');
assert.deepEqual(L.remember(['a', 'b', 'c'], 'c', 2), ['c', 'a']);
for (const w of ['먹다', '좋다']) { // nghĩa tự soạn trùng KRDict không hiện hai lần
  const [g] = L.toView(L.findKorean(index, w)).groups;
  assert.equal(new Set(g.senses.map((x) => x.meaning)).size, g.senses.length, w);
}
console.log('dict: OK');
