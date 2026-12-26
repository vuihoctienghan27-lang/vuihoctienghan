// Test phần tính toán bảng xếp hạng (bản React): node tests/leaderboard.test.mjs
import assert from 'node:assert';
import { calcExp, levelName, toUser, rankUsers, podiumOrder } from '../web/src/leaderboard/logic.js';

assert.equal(calcExp({}), 0);
assert.equal(calcExp({ totalStudyMinutes: 29, bonusEXP: 50 }), 60);
assert.equal(calcExp({ bonusEXP: -10 }), 0);

for (const [exp, name] of [[50, 'Thường Dân'], [51, 'Sĩ Tử'], [400, 'Sĩ Tử'], [401, 'Tú Tài'], [1000, 'Tú Tài'],
  [1001, 'Thượng Thư'], [3000, 'Thượng Thư'], [3001, 'Trạng Nguyên']]) {
  assert.ok(levelName(exp).startsWith(name), `${exp} → ${levelName(exp)}`);
}

assert.equal(toUser('abc', {}).name, '');

const users = [
  toUser('a', { bonusEXP: 10, streakDays: 9, totalStudyMinutes: 5 }),
  toUser('b', { bonusEXP: 30, streakDays: 1, totalStudyMinutes: 1 }),
  toUser('c', { bonusEXP: 20, streakDays: 5, totalStudyMinutes: 9 }),
];
const ids = (list) => list.map((u) => u.uid).join('');
assert.equal(ids(rankUsers(users, 'exp')), 'bca');
assert.equal(ids(rankUsers(users, 'streak')), 'acb');
assert.equal(ids(rankUsers(users, 'minutes')), 'cab');
assert.equal(ids(users), 'abc', 'không được làm đổi mảng gốc');
assert.deepEqual(rankUsers(users, 'exp').map((u) => u.rank), [1, 2, 3]);

assert.equal(ids(podiumOrder(rankUsers(users, 'exp'))), 'cba');
assert.equal(ids(podiumOrder(rankUsers(users.slice(0, 2), 'exp'))), 'ba');
assert.equal(podiumOrder([]).length, 0);

console.log('leaderboard: OK');
