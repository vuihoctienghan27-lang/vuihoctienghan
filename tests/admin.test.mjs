// Trang soạn giáo trình bản React: node tests/admin.test.mjs
import assert from 'node:assert/strict';
import * as l from '../web/src/admin/logic.js';
const eq = assert.deepEqual;

// Kịch bản
const script = l.parseScript('mở đầu\nA: 안녕\n= chào\n= bạn\n(웃는다)\nB： 네\ntiếp\n12: giờ');
eq(script, [{ s: '', kr: 'mở đầu', vi: '' }, { s: 'A', kr: '안녕', vi: 'chào bạn' }, { s: '', kr: '(웃는다)', vi: '' }, { s: 'B', kr: '네 tiếp 12: giờ', vi: '' }]);
eq(l.parseScript(l.serializeScript(script)), script);
eq(l.scriptInfo(script), { lines: 4, speakers: ['A', 'B'], untranslated: 3 });

// Câu hỏi
const questions = l.parseQuestions('rác\n? q1\n= dịch\n- a\n nối\n* b\n> vì\n\n? thiếu\n- a');
eq(questions[0], { q: 'q1', qvi: 'dịch', options: ['a nối', 'b'], answer: 1, explain: 'vì' });
eq(l.parseQuestions(l.serializeQuestions(questions)), questions);
assert.equal(l.badQuestions(questions), 1);
assert.equal(l.cleanLesson({ listening: [{ questions }] }).listening[0].questions.length, 1); // câu thiếu đáp án không được lưu

// Đoạn văn, phát âm
const passage = l.parsePassage('가\n= a\n= b\n나');
eq(passage, [{ kr: '가', vi: 'a' }, { kr: '', vi: 'b' }, { kr: '나', vi: '' }]);
eq(l.parsePassage(l.serializePassage(passage)), passage);
const examples = l.parsePronExamples('다\n# Từ mẫu\n가 [ga] = a\n# Luyện câu\n나 = b');
eq(examples, [{ kr: '다', pr: '', vi: '' }, { kr: '가', pr: 'ga', vi: 'a', g: 'w' }, { kr: '나', pr: '', vi: 'b', g: 's' }]);
eq(l.parsePronExamples(l.serializePron(examples)), examples);

// Bài tập
const text = { fill: '___ 가 ___ | 는 || 요/오 | 🔊 저는', choice: '가 | 은 ; *는', match: '가 | ①', free: '가 | dài | có gạch' };
for (const kind in text) assert.equal(l.serializeExItems({ kind, items: l.parseExItems(text[kind], kind) }), text[kind]);
eq(l.parseExItems(text.choice, 'choice'), [{ q: '가', a: 1, o: ['은', '는'] }]);
eq(l.editExItems({ kind: 'match', items: [{ q: 'x', a: '', p: 1 }] }, 'y | 1\nz | 2').map((i) => i.p), [1, undefined]); // giữ dấu "có ảnh riêng"
eq(l.cleanExercises([{ id: 'e', kind: 'fill', items: [{ q: '___ ___', a: 'a' }, { q: '' }] }])[0].items, [{ q: '___ ___', a: ['a', ''] }]);
eq(l.exImageIds({ id: 'e', imgs: 2, items: [{}, { p: 1 }] }), ['e', 'e_2', 'e_i2']);

// Lưu bài: bỏ dòng trống, giữ id, không để lọt khoá _k
const lesson = l.editableLesson('l1', { title: ' Bài 1 ', words: [{ id: 'w1', word: ' 한국  사람 ', meaning: 'a', definition: 'đn' }, { word: '' }] });
eq(l.cleanLesson(lesson).words, [{ id: 'w1', word: '한국 사람', meaning: 'a', ex_kr: '', ex_vn: '', definition: 'đn' }]);
eq(l.updateUnit([{ id: 'l1', x: 1 }, { id: 'l2' }], 'l1', l.cleanLesson(lesson)), [{ id: 'l1', x: 1, title: 'Bài 1', stage: '', wordCount: 1, grammarCount: 0, dialogueCount: 0, listeningCount: 0, readingCount: 0 }, { id: 'l2' }]);

// Từ vựng
const words = ['가', '나', ' 가 ', '', ''].map((word) => ({ word }));
eq([...l.duplicateWords(words)].sort(), [0, 2]);
assert.equal(l.withoutDuplicates(words).length, 4);
eq(l.parseLine('1. 바다 : biển'), { word: '바다', meaning: 'biển', ex_kr: '', ex_vn: '' });
eq(l.parseLine('산\tnúi\tví dụ\tdịch'), { word: '산', meaning: 'núi', ex_kr: 'ví dụ', ex_vn: 'dịch' });
eq(l.parsePaste('가 = a\n다 - b\n다 - c\nhỏng', words, true).map((x) => (x.bad ? 'hỏng' : x.skip ? 'trùng' : 'ok')), ['trùng', 'ok', 'trùng', 'hỏng']);

// Thứ tự bài và giai đoạn
const units = [{ id: 1, stage: 'A' }, { id: 2, stage: 'A' }, { id: 3, stage: 'B' }];
eq(l.moveUnit(units, 0, 1), { units: [units[1], units[0], units[2]], moved: null });
eq(l.moveUnit(units, 1, 1), { units: [units[0], units[2], { id: 2, stage: 'B' }], moved: { id: 2, stage: 'B' } });
assert.equal(l.moveUnit(units, 2, 1), null);
eq(l.insertUnit(units, { id: 4, stage: 'A' }).map((u) => u.id), [1, 2, 4, 3]);
eq(l.insertUnit(units, { id: 4, stage: '' }).map((u) => u.id), [1, 2, 3, 4]);
eq(l.groupedUnits({ stages: ['B', 'C'], units }).map((g) => [g.stage, g.items.map((x) => [x.no, x.idx])]), [['B', [[1, 2]]], ['C', []], ['', [[2, 0], [3, 1]]]]);
eq(l.movedTo([1, 2, 3, 4], 0, 2), [2, 3, 1, 4]);

// Ảnh
eq(l.splitMedia({ a: 'xxxx', b: 'xx', c: 'xxxxxxxxxxxx' }, 8), [{ a: 'xxxx', b: 'xx' }, { c: 'xxxxxxxxxxxx' }]);
eq(l.splitMedia({}), []);
eq(l.creditsFor({ a: 1, b: 1 }, { a: { t: 'T', u: 'javascript:x' }, z: { t: 'Z' } }), { a: { t: 'T', u: '' } });
eq(l.planMedia({ w: 'https://x/y', d: 'data:image/png;base64,A', z: 'https://x/z', bad: 'http://x' }, [{ id: 'l1', words: [{ id: 'w' }] }, { id: 'l2', culture: [{ id: 'd' }] }]),
  { byLesson: { l1: { w: 'https://x/y' }, l2: { d: 'data:image/png;base64,A' } }, total: 2, unmatched: 1 });

// Ghép file nhập
const find = l.unitFinder([{ id: 1, title: 'Bài 1. 소개' }, { id: 2, title: 'Bài 2' }]);
eq([find('bài 1.  소개')?.id, find('Lesson 2 — x')?.id, find('Bài 3')?.id, find('không số')?.id], [1, 2, undefined, undefined]);
const extra = l.planExtra({ lessons: [{ title: 'Bài 1', reading: [], exercises: [{ id: 'e', kr: 'k', items: [] }] }, { title: 'Bài 9' }], media: { e_2: 'https://x/a', f: 'https://x/b' } }, [{ id: 'u', title: 'Bài 1' }]);
eq([Object.keys(extra.plan[0].set), extra.plan[0].pics, extra.missed], [['reading', 'exercises'], { e_2: 'https://x/a' }, ['Bài 9']]); // phần không có trong file thì để yên
eq(l.plannedUnits([{ id: 'u', readingCount: 5 }, { id: 'v' }], extra.plan), [{ id: 'u', readingCount: 0 }, { id: 'v' }]);

// Chuyển lớp thành giáo trình
const [one] = l.classLessons({ lessons: ['P 1/Bài 1'], subFolders: ['P', 'P 1'] }, [{ id: 'b', word: 'b', listName: 'P 1/Bài 1', order: 1 }, { id: 'a', word: 'a', listName: 'P 1/Bài 1', order: 0 }],
  [{ id: 'g', title: '은/는 - chủ đề', listName: 'P 1/Bài 1' }, { id: 'raw_x', title: 'nháp', listName: 'P 1/Bài 1' }], [{ id: 'L', korean: '은/는' }]);
eq([one.title, one.stage, one.words.map((w) => w.id), one.grammar.map((g) => g.libId)], ['Bài 1', 'P 1', ['a', 'b'], ['L']]);
assert.throws(() => l.buildLessons([{ title: 'To', grammar: [{ title: 'x', contentHtml: '가'.repeat(400000) }] }]), /vượt giới hạn/);
assert.equal(l.exportName('Tiếng Hàn Đ 1!'), 'giao-trinh-tieng-han-d-1.json');

console.log('admin: OK');
