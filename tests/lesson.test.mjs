// Trang giáo trình và bài học bản React: node tests/lesson.test.mjs
import assert from 'node:assert/strict';
import * as l from '../web/src/lesson/logic.js';

assert.deepEqual(l.splitTitle('Bài 1. 안녕? — Xin chào'), { main: 'Bài 1. 안녕?', sub: 'Xin chào' });
assert.deepEqual(l.splitTitle('Bài 1'), { main: 'Bài 1', sub: '' });
const units = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
assert.deepEqual(l.visibleUnits({ units, allowed: new Set(['c']) }), [{ id: 'c', no: 3 }]); // giữ số thứ tự trong sách
assert.equal(l.visibleUnits({ units, allowed: null }).length, 3);
assert.equal(l.lessonUrl('c 1', 'l&2', { from: { folder: 'f', lesson: 'Bài 1' }, tab: 'pron' }), 'lesson.html?c=c+1&l=l%262&from=f&fl=B%C3%A0i+1#pron');

const clean = l.cleanLesson({ words: [null, { word: '' }, { word: '물' }], dialogues: [{ lines: [] }], listening: [{ questions: [{}] }], reading: [{ lines: [{}] }], exercises: [{ id: 'e', items: [{ q: '' }] }] });
assert.deepEqual([clean.words.length, clean.dialogues.length, clean.listening[0].lines.length, clean.reading.length, clean.exercises.length, clean.pron.length], [1, 0, 0, 0, 0, 0]);

// Tô từ vựng: khoá dài trước, không chồng nhau, động từ bỏ đuôi
const keys = l.vocabKeys([{ word: '공부' }, { word: '공부하다' }, { word: '먹다' }, { word: '한국 사람' }, { word: '한국' }, { word: '물' }]);
assert.deepEqual(keys.map((k) => k.k), ['한국 사람', '공부', '공부', '먹다', '한국']); // từ 2 chữ giữ đuôi, từ 1 chữ bỏ qua
assert.deepEqual(l.highlight('저는 한국 사람, 한국어', keys), [{ text: '저는 ' }, { text: '한국 사람', word: 3 }, { text: ', ' }, { text: '한국', word: 4 }, { text: '어' }]);
assert.deepEqual(l.highlight('없음', keys), [{ text: '없음' }]);

// Khảo bài
assert.deepEqual(l.quizScore({ 0: 'ok', 3: 'no' }, 5), { total: 5, done: 2, ok: 1, no: 1, percent: 50 });
assert.equal(l.quizFace(l.quizScore({ 0: 'ok' }, 1), 'ok').message, 'Xuất sắc! 100% 🎉');
assert.equal(l.quizFace(l.quizScore({ 0: 'no' }, 1), 'no').face, 'no');
assert.equal(l.quizFace(l.quizScore({}, 5), '').face, 'idle');

// Chấm bài điền
const country = { q: '① ___국, ___', a: ['한', '일본/일본국'] };
assert.deepEqual(l.checkBlanks(country, ['한', '일본']), [true, true]);
assert.deepEqual(l.checkBlanks(country, ['한국,', ' 일본국. ']), [true, true]); // gõ cả chữ dính sau ô, đáp án khác, dấu câu thừa
assert.deepEqual(l.checkBlanks(country, ['중', '']), [false, false]);
assert.deepEqual(l.splitNumber('3) 저는 ___', 0), { no: '3', text: '저는 ___' });
assert.deepEqual(l.splitNumber('저는', 4), { no: '5', text: '저는' });
const match = { kind: 'match', opts: ['가', '나다'] };
assert.equal(l.rightOption(match, { a: '나 다' }), 1);
assert.equal(l.isRightOption(match, { a: '나 다' }, 1), true);
assert.equal(l.isRightOption({ kind: 'choice' }, { o: ['가', '나'], a: 0 }, 1), false);
assert.deepEqual(l.imageIds({ id: 'e', imgs: 3 }), ['e', 'e_2', 'e_3']);
assert.deepEqual(l.exerciseStats([{ id: 'a', kind: 'fill', items: [1, 2] }, { id: 'b', kind: 'free', items: [1] }], { 'a:1': 1 }), { got: 1, all: 2 });

// Phát âm
const text = (parts) => parts.map((p) => (p.changed ? `<${p.text}>` : p.text)).join('');
const sounds = l.markSounds('저는 학년이에요', '항녀니에요');
assert.equal(text(sounds.kr), '저는 <학년이>에요');
assert.equal(text(sounds.pr), '<항녀니>에요');
assert.equal(text(l.markSounds('가 나', 'abc').pr), 'abc'); // không khớp → để nguyên
assert.deepEqual(l.parseFormula('ㄱ + ㄴ → [ㅇ_ㄴ] | ↗'), [
  [{ type: 'chip', text: 'ㄱ', out: false, wide: false }, { type: 'op', text: '+' }, { type: 'chip', text: 'ㄴ', out: false, wide: false }, { type: 'arrow', text: '➜' }, { type: 'chip', text: '[ㅇ ㄴ]', out: true, wide: false }],
  [{ type: 'tone', text: '↗' }]]);
const rule = { id: 'p', examples: [{}, {}], quiz: [
  { q: '(chào) 학년', options: ['[학년]', '[항년]', '[한년]'], answer: 1 },
  { q: '국물', options: ['[궁물]', '[국물]', '[굼물]'], answer: 0 },
  { q: '없음', options: ['không ngoặc', '[x]'], answer: 0 }] };
assert.deepEqual(l.listenPool(rule), [{ text: '학년', said: '항년', options: ['학년', '항년', '한년'] }, { text: '국물', said: '궁물', options: ['국물', '궁물', '굼물'] }]);
const stats = l.pronStats([rule], { h: { 'p:0': 1 }, q: { 'p:1': 1 }, l: { p: 9 } });
assert.deepEqual([stats.got, stats.all], [4, 7]); // nghe & chọn không vượt quá số câu

assert.deepEqual(l.groupCredits([{ id: 1, label: 'a' }, { id: 2, label: 'b' }, { id: 3, label: 'c' }], { 1: 'x', 2: 'x' }, { 1: { t: 'T', u: 'u' }, 2: { t: 'T', u: 'u' }, 3: { t: 'T', u: 'u' } }), [{ text: 'T', url: 'u', names: 'a, b' }]);

console.log('lesson: OK');
