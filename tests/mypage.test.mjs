// Trang cá nhân bản React: node tests/mypage.test.mjs
import assert from 'node:assert/strict';
import * as m from '../web/src/mypage/logic.js';

// Thanh EXP
assert.deepEqual([0, 50, 51, 3001].map((e) => m.expProgress(e).level.name), ['Thường Dân', 'Thường Dân', 'Sĩ Tử', 'Trạng Nguyên']);
assert.equal(m.expProgress(401).percent, 0);
assert.match(m.expProgress(400).hint, /^Còn 1 EXP nữa là lên Tú Tài/);
assert.deepEqual([m.expProgress(5000).percent, m.expProgress(5000).hint], [100, 'Đã đạt cấp độ cao nhất']);

// Tổng hợp đề thi
assert.deepEqual(m.examSummary(undefined), { exams: 0, questions: 0, correct: 0, best: 0, average: 0, accuracy: 0, vocab: 0 });
assert.deepEqual(m.examSummary({ vocabLearned: 7, exams: { a: { best: 80, answered: [1, 2, 3, 4], correct: [1, 2, 3] }, b: { best: 61, answered: [1], correct: [] } } }),
  { exams: 2, questions: 5, correct: 3, best: 80, average: 71, accuracy: 60, vocab: 7 });
assert.equal(m.formatDob('2000-02-03'), '03/02/2000');
assert.equal(m.formatDob(''), '—');

// Lịch sử làm đề
const now = new Date(2026, 0, 1, 9, 5);
const attempt = (id, date, extra) => m.toAttempt(id, { examId: 'reading/topik_ii/topik60', submittedAt: { toDate: () => date }, ...extra });
const a = attempt('x 1', now, { correctCount: 40, totalQuestions: 50 });
assert.equal(a.url, 'reading/topik_ii/topik60.html?review=x%201');
assert.equal(a.percent, 80);
assert.equal(attempt('x', now, { skill: 'constructor' }).skill, 'reading');
assert.equal(attempt('x', now, {}).percent, null);
assert.deepEqual(m.groupByDay([a, attempt('b', new Date(2025, 11, 31, 23)), attempt('c', new Date(2025, 11, 1))], now).map((g) => g.day), ['Hôm nay', 'Hôm qua', 'Ngày 1/12/2025']);
assert.deepEqual(m.attemptSummary([a, attempt('b', now, {}), attempt('c', now, { correctCount: 1, totalQuestions: 2 })]), { average: 65, best: 80 });
assert.deepEqual([m.clock(now), m.duration(754), m.duration(60), m.duration(9)], ['09:05', '12 phút 34 giây', '1 phút', '9 giây']);
assert.deepEqual([null, 70, 50, 49].map(m.tier), ['na', 'good', 'mid', 'low']);

// Bảng thành viên
const member = (uid, d) => m.toMember(uid, d, now);
assert.equal(member('ab12', {}).name, 'Học viên #AB12');
assert.equal(member('u', { fullName: 'Nguyễn Văn An' }).initials, 'VA');
assert.equal(member('u', { streakDays: 5, lastLoginDate: '2025-12-30' }).streak, 5);
assert.equal(member('u', { streakDays: 5, lastLoginDate: '2025-12-29' }).streak, 0);
const ranked = m.rankMembers([member('a', { bonusEXP: 10 }), member('b', { bonusEXP: 90 })]);
assert.deepEqual(ranked.map((r) => [r.uid, r.rank]), [['b', 1], ['a', 2]]);
assert.equal(m.chaseText(ranked, ranked[1]), 'Còn 81 EXP để vượt lên hạng 1');
assert.equal(m.chaseText(ranked, ranked[0]), 'Bạn đang dẫn đầu bảng xếp hạng!');

console.log('mypage: OK');
