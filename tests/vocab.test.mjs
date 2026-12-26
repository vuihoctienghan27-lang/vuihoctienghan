// Sổ từ vựng bản React: node tests/vocab.test.mjs
import assert from 'node:assert/strict';
import * as v from '../web/src/vocab/logic.js';

const doc = (id, word, listName, extra) => ({ id, word, meaning: '', listName, ...extra });
const words = v.toWords([
  doc('w2', '하나', 'A/Bài 10', { order: 1, status: '3' }), doc('w1', '사과', 'A/Bài 10', { order: 0 }),
  doc('w3', '물', 'A/Bài 2', { order: 2 }), doc('m', v.MARKER, 'B/Trống', { order: 3 }), doc('w4', '꽃', undefined, { order: 4 }),
]);

// Dữ liệu đời cũ: chỉ sửa từ chưa có bài, không đụng tới thư mục
assert.deepEqual(words.map((w) => w.id), ['w1', 'w2', 'w3', 'm', 'w4']);
assert.equal(words[1].status, 3);
assert.deepEqual(v.migration([doc('a', '', 'Riêng'), doc('b', '', 'Mặc định'), doc('c', '', 'A/B')]).map((o) => [o.id, o.data.listName]), [['a', 'Riêng/Riêng'], ['b', 'Đã lưu/Đã lưu']]);

// Thư mục bị bản cũ xoá khỏi vocabLists vẫn hiện nhờ từ bên trong
assert.deepEqual(v.folderNames(['Đã lưu', 'Daily Vocab'], words), ['Đã lưu', 'Daily Vocab', 'A', 'B']);
assert.deepEqual(v.folderNames(['X/Bài'], []), ['Đã lưu', 'X', 'Daily Vocab']);
assert.deepEqual(v.lessons(['A/Rỗng'], words).map((l) => [l.path, l.size]), [['A/Bài 2', 1], ['A/Bài 10', 2], ['A/Rỗng', 0], ['B/Trống', 0], ['Đã lưu/Đã lưu', 1]]);
assert.equal(v.lessonName('A/B/C'), 'B/C');
assert.deepEqual(v.countByStatus(v.realWords(words)), [3, 0, 0, 1]);

// Mã tài liệu
assert.equal(v.wordId('A/Bài 1', '가다/오다'), 'A_Bài_1_가다∕오다');
assert.equal(v.markerId('A/Bài 1'), '__folder__A_Bài_1');
assert.equal(v.freeId('w1', 'A/Bài 10', words), 'w1');
assert.equal(v.freeId('w1', 'C/Khác', words), 'w1~2');

// Từ vựng mỗi ngày: giữ từ đã có, thêm từ thiếu, xoá ngày cũ
const days = v.dailyLessons((offset) => [{ word: `từ${-offset}`, meaning: 'n' }], new Date(2026, 0, 2));
assert.deepEqual([days.length, days[0].path, days[2].title], [10, 'Daily Vocab/Ngày 02/01', 'Ngày 31/12']);
const all = v.dailySync([], days);
assert.equal(all.length, 10);
const stored = all.map((o) => ({ id: o.id, ...o.data, status: 2 }));
assert.deepEqual(v.dailySync(stored, days), []);
const old = doc('cu', 'x', 'Daily Vocab/Ngày 01/12');
assert.deepEqual(v.dailySync([...stored.slice(1), old, words[0]], days).map((o) => [o.type, o.id]), [['set', stored[0].id], ['delete', 'cu']]);
assert.equal(v.dailyWords(days[0], v.toWords(stored))[0].status, 2);

// Đổi tên, chuyển, xoá, kéo thả
assert.deepEqual(v.moveFolder(words, 'A', 'Z').map((o) => o.data.listName), ['Z/Bài 10', 'Z/Bài 10', 'Z/Bài 2']);
assert.deepEqual(v.moveLesson(words, 'A/Bài 2', 'B/Bài 2'), [{ type: 'update', id: 'w3', data: { listName: 'B/Bài 2' } }]);
assert.deepEqual(v.removeWhere(words, (w) => v.folderOf(w.listName) === 'B').map((o) => o.id), ['m']);
assert.deepEqual(v.reorder(words, 2, 0).map((o) => [o.id, o.data.order]), [['w3', 0], ['w1', 1], ['w2', 2]]);
assert.deepEqual(v.reorder(words, 1, 1), []);

assert.deepEqual(v.parsePairs('가다:đi\nsai\n:x\n산: núi: cao\n물:'), [{ word: '가다', meaning: 'đi' }, { word: '산', meaning: 'núi: cao' }]);
assert.equal(v.cleanName(' A/B '), 'A-B');

console.log('vocab: OK');
