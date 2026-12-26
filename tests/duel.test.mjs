// Thi đấu 1-1 bản React: node tests/duel.test.mjs
import assert from 'node:assert/strict';
import * as d from '../web/src/duel/logic.js';

assert.deepEqual([d.toGame('quiz'), d.toGame(null), d.toGame('ninja')], ['tug', 'tug', 'ninja']);
assert.deepEqual([d.toMode('mix'), d.toMode('xyz')], ['mix', 'ko2vi']);
assert.equal(d.cleanCode(' k7p2qx '), 'K7P2QX');
assert.equal(d.cleanCode('K7P2'), null);
for (let i = 0; i < 50; i++) assert.match(d.newCode(), /^[A-HJKMNP-Z2-9]{6}$/);

const pool = d.toPool([{ word: '가다', meaning: 'đi' }, { word: '가다', meaning: 'đi tới' }, { word: '__folder_marker__', meaning: 'x' }, { word: 'trống', meaning: '' }]);
assert.deepEqual(pool, [{ w: '가다', m: 'đi tới' }]);

// Mỗi câu 4 nghĩa khác nhau, dù nhiều từ trùng nghĩa
const many = Array.from({ length: 30 }, (_, i) => ({ w: `từ${i}`, m: `nghĩa${i % 6}` }));
const byWord = new Map(many.map((x) => [x.w, x.m]));
for (let i = 0; i < 50; i++) {
  const questions = d.quizQuestions(many);
  assert.equal(new Set(questions.map((q) => q.w)).size, 10);
  for (const q of questions) {
    assert.equal(new Set(q.o).size, 4);
    assert.equal(q.o[q.a], byWord.get(q.w));
  }
}

const ts = (ms) => ({ toMillis: () => ms });
const room = (id, extra) => ({ id, hostId: id, open: true, guestId: null, game: 'tug', createdAt: ts(99_000), ...extra });
const found = d.openRooms([
  room('cũ', { createdAt: ts(0) }), room('còn', { createdAt: ts(0), 's_còn': { hb: ts(95_000) } }), room('mới'),
  room('tôi'), room('riêng', { open: false }), room('đủ', { guestId: 'x' }), room('khác', { game: 'ninja' }),
], 'tôi', 'tug', 100_000);
assert.deepEqual(found.map((r) => r.id), ['mới', 'còn']);

const match = { hostId: 'a', hostName: 'An', guestId: 'b', guestName: '' };
assert.deepEqual([d.opponentOf(match, 'b'), d.opponentOf(match, 'a')], [{ uid: 'a', name: 'An' }, { uid: 'b', name: 'Đối thủ' }]);
assert.deepEqual(['win', 'draw', 'lose'].map((o) => d.rewardOf(o)), [15, 8, 3]);
assert.equal(d.rewardOf('draw', [12, 6, 2]), 6);
assert.deepEqual([d.initials('Nguyễn Văn An'), d.initials('')], ['VA', '?']);

// Bảng kết quả dùng chung: tên người chơi do người khác đặt nên phải thoát ký tự HTML
globalThis.window = { UIIcons: { tile: () => '' } };
const { resultHtml } = await import('../web/src/duel/result.js');
const html = resultHtml({ outcome: 'lose', sub: 'x', me: { name: 'An', score: 2 }, op: { name: '<img src=x>', score: 5 }, rows: [{ word: '배', meaning: 'a < b', who: 'op' }, { word: '눈', meaning: 'mắt', who: null }], reviewTitle: 'Xem lại', nobody: 'Không ai' });
assert.ok(!html.includes('<img') && !html.includes('a < b'));
assert.ok(html.includes('Bạn thua rồi') && html.includes('Không ai') && html.includes('id="duReward"'));
assert.ok(html.includes('Duel.rematch()') && html.includes('Duel.toLobby()'));

console.log('duel: OK');
