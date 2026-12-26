// Test quy tắc Sổ câu sai (bản React): node tests/mistakes.test.mjs
import assert from 'node:assert';
import * as L from '../web/src/mistakes/logic.js';

const ts = (n) => ({ toMillis: () => n });
const ids = (list) => list.map((m) => m.id).join('');
const items = [
  { id: 'a', skill: 'reading', streak: 1, wrongCount: 5, lastWrongAt: ts(10) },
  { id: 'b', skill: 'listening', streak: 0, wrongCount: 1, lastWrongAt: ts(30) },
  { id: 'c', source: 'quiz', skill: 'quiz', wrongCount: 3, lastWrongAt: ts(20) },
  { id: 'd', skill: 'reading', wrongCount: 1, lastWrongAt: ts(5) },
  { id: 'e', skill: 'reading', mastered: true, masteredAt: ts(1000), lastWrongAt: ts(1) },
];

assert.equal(ids(L.reviewQueue(items, 'all')), 'cdba');
assert.equal(ids(L.reviewQueue(items, 'reading')), 'da');
assert.equal(L.reviewQueue(Array.from({ length: 50 }, (_, i) => ({ id: i })), 'all').length, L.REVIEW_LIMIT);
assert.equal(ids(L.listFor(items, 'need', 'all')), 'bcad');
assert.equal(ids(L.listFor(items, 'mastered', 'all')), 'e');
assert.equal(ids(items), 'abcde', 'không được làm đổi mảng gốc');

assert.deepEqual(L.summary(items, 1000), { need: 4, mastered: 1, week: 1, percent: 20 });
assert.equal(L.summary(items, 1001 + 7 * 86400000).week, 0);
assert.equal(L.summary([]).percent, 0);

const FV = { increment: (n) => `+${n}`, serverTimestamp: () => 'now' };
assert.deepEqual(L.reviewUpdate({ streak: 1 }, false, FV), { streak: 0, wrongCount: '+1', lastWrongAt: 'now', lastReviewAt: 'now' });
assert.deepEqual(L.reviewUpdate({}, true, FV), { streak: 1, lastReviewAt: 'now' });
assert.deepEqual(L.reviewUpdate({ streak: 1 }, true, FV), { streak: 2, lastReviewAt: 'now', mastered: true, masteredAt: 'now' });

assert.ok(L.isFillCorrect({ correctText: '학교 | School' }, ' school '));
assert.ok(!L.isFillCorrect({ correctText: '학교' }, '학'));
assert.equal(L.refLabel({ refName: 'Đề 60', qNum: '5' }), 'Đề 60 · Câu 5');
assert.equal(L.refLabel({ qNum: '5' }), 'Câu 5');
assert.equal(L.ago(0), '');
assert.equal(L.ago(1, 86400001), 'hôm qua');
console.log('mistakes: OK');
