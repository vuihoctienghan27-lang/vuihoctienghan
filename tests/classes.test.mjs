// Mục Giáo trình (lớp học) bản React: node tests/classes.test.mjs
import assert from 'node:assert/strict';
import * as l from '../web/src/classes/logic.js';
import { exerciseHtml, grammarHtml } from '../web/src/classes/grammarHtml.js';
import * as q from '../web/src/classes/quizAttempt.js';
import { headingNumber, isRule, looseJson, parseExercises } from '../web/src/classes/pasted.js';
import { fromLibrary, libraryRows, searchLibrary } from '../web/src/classes/grammarLibrary.js';

// Hàm băm của bản cũ: dữ liệu đã lưu dùng khoá này
function oldHash(s) {
    let h = 5381;
    s = String(s || '');
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36);
}
const eq = assert.deepEqual;
const H = 3600000, D = 24 * H, now = new Date(2026, 11, 25, 9, 5).getTime();
const A = { id: 'A', name: 'A', lessons: ['Bài 1', 'GĐ 1/Bài 1', 'GĐ 1/x/y', 'GĐ 10/Bài 1', 'lạ/Bài'], subFolders: ['GĐ 10', 'GĐ 1'] };

// Bài và giai đoạn
eq(l.stagesOf(A), ['GĐ 1', 'GĐ 10']);
eq(l.stagesOf({}), []);
eq(l.lessonsIn(A, 'GĐ 1'), ['GĐ 1/Bài 1', 'GĐ 1/x/y']); // không lẫn GĐ 10
eq(l.looseLessons(A), ['Bài 1', 'lạ/Bài']); // có "/" nhưng không khớp giai đoạn nào vẫn phải hiện
eq([l.shortName(A, 'GĐ 1/x/y'), l.shortName(A, 'Bài 1'), l.lessonPath('', 'a'), l.lessonPath('G', 'a')], ['x/y', 'Bài 1', 'a', 'G/a']);
eq(l.renamed(A.lessons, l.stageRenames(A, 'GĐ 1', 'Mới')), ['Bài 1', 'Mới/Bài 1', 'Mới/x/y', 'GĐ 10/Bài 1', 'lạ/Bài']); // giữ thứ tự
eq([l.cleanName(' a/b '), l.cleanCode(' lan topik '), l.codeError('ab') !== '', l.codeError('A/BC') !== '', l.codeError('ABC')], ['a-b', 'LAN-TOPIK', true, true, '']);
// Id phải giữ nguyên cách đặt của bản cũ, vì dữ liệu đã lưu theo tên này
const oldId = (s) => s.replace(/[\/\s\.'":#?&=+]/g, '_');
for (const s of ['Bài 2: thử?', "a/b 'c' \"d\"", 'x.y#z&t=1+2']) eq([l.exerciseId(s), l.rawGrammarId(s)], [`ex_${oldId(s)}`, `raw_${oldId(s)}`]);

// Chép / chuyển
eq(l.destinations([A, { id: 'B', name: 'B' }], A, 'GĐ 1/Bài 1').map((g) => g.options.map((o) => o.value)), [['A|', 'A|GĐ 10'], ['B|']]);
eq(l.destinations([{ id: 'B', name: 'B' }], { id: 'B', name: 'B' }, 'x'), []);
eq(l.parseDestination('A|a|b'), { folderId: 'A', stage: 'a|b' });

// Bảng tra mã
eq(l.keyChanges([{ id: '1', keyCode: ' X ' }, { id: '2', keyCode: 'a/b' }, { id: '3', keyCode: 'Y' }], { X: '1', Y: 'cũ', Z: '9' }), { set: [['Y', '3']], remove: ['Z'] });

// Hạn nộp
assert.equal(l.dueText(now), '09:05 T6 25/12');
eq([l.leftText(10), l.leftText(-2 * H), l.leftText(3 * D)], ['1 phút', '2 giờ', '3 ngày']);
const tone = (due, done, at) => l.dueStatus({ due, done, at }, now).tone;
eq([tone(now - 1), tone(now + H), tone(now + 2 * D), tone(now, true, now - 1), tone(now - 5, true, now)], ['overdue', 'urgent', 'normal', 'done', 'late-done']);
eq(l.completion({ total: 5, answered: 5, updatedAt: 7 }, null), { done: true, at: 7 });
eq(l.completion({ total: 5, answered: 4 }, { status: 'draft' }), { done: false, at: 0 });
eq(l.completion(null, { status: 'graded', submittedAt: { toMillis: () => 9 } }), { done: true, at: 9 });
eq(l.completion({ total: 0, answered: 0 }, false).done, false);
eq(l.upcoming([A], { A: { a: { due: now + D }, b: { due: now - D }, c: { due: now + 8 * D }, d: { due: now, done: true } } }, now).map((x) => x.lesson), ['b', 'a']);

// Tiến độ
const report = l.studentReport({ id: 's' }, [{ id: 1 }, { id: 2 }, { id: 3 }], { 1: 3, 2: '2', 3: 99, 4: 3 });
eq([report.counts, report.levels, report.percent], [[1, 0, 1, 1], [3, 2, 0], 33]);
assert.equal(l.studentReport({}, [], {}).percent, 0);

// Địa chỉ trang
eq(l.viewOf(l.searchOf({ folderId: 'A', stage: 'a & b' })), { folderId: 'A', stage: 'a & b', tab: 'stages', lesson: '' });
eq(l.viewOf('?sf=A&sl=B%2F1'), { folderId: 'A', stage: '', tab: 'exercise', lesson: 'B/1' });
eq(l.viewOf(l.searchOf({ folderId: 'A', lesson: 'x', tab: 'exercise' })).tab, 'exercise');
eq([l.searchOf({}), l.searchOf({ folderId: 'A', tab: 'lessons' })], ['', '?f=A&tab=lessons']);
eq(l.searchOf({ folderId: 'A', lesson: 'G/1', tab: 'grammar' }), '?f=A&lesson=G%2F1&tab=grammar');
eq(l.viewOf('?f=A&lesson=G%2F1&tab=grammar'), { folderId: 'A', stage: '', tab: 'grammar', lesson: 'G/1' });
eq(l.searchOf({ folderId: 'A', lesson: 'x', tab: 'words' }), '?f=A&lesson=x');

// Trong buổi học
eq(l.lessonWords([{ id: 'b', order: 2 }, { id: 'a' }], { b: '3' }), [{ id: 'a', status: 0 }, { id: 'b', order: 2, status: 3 }]);
eq([l.nextOrder([]), l.nextOrder([{ order: 4 }, {}])], [0, 5]);
const linked = { curLinks: { bk: { title: 'Seoul', lessons: { l1: { name: 'Bài 1' } } } } };
eq(l.bookLink(linked, 'Bài 1', []), { book: 'bk', lesson: 'l1', title: 'Seoul' });
eq(l.bookLink(linked, 'Đổi tên', [{ src: { c: 'gỡ rồi', l: 'x' } }, { src: { c: 'bk', l: 'l2' } }]), { book: 'bk', lesson: 'l2', title: 'Seoul' });
eq([l.bookLink(linked, 'Khác', []), l.bookLink({}, 'Bài 1', [{ src: { c: 'bk', l: 'l' } }])], [null, null]);

// Nội dung ngữ pháp
const has = (g, ...parts) => { const html = grammarHtml(g); for (const x of parts) assert.ok(html.includes(x), `thiếu ${x}\n${html}`); return html; };
has({ meaning: 'a: b <i>\n- **x** y' }, '<p><strong>a:</strong> b &lt;i&gt;</p><ul><li><strong>x</strong> y</li></ul>');
has({ content: '[{"rules":[{"type":"có","form":"으면"}]}]' }, '<strong>으면</strong>');
has({ content: '{"content":"<p>x</p>"}' }, '<p>x</p>');
has({}, 'Chưa có nội dung');
assert.equal(grammarHtml({ contentHtml: '<p>[1] giữ nguyên</p>' }), '<p>[1] giữ nguyên</p>');
assert.equal(grammarHtml({ content: '{ "korean": "x", "content": "<p>\\"a\\"</p>\n" }' }), '<p>"a"</p>\n'); // JSON hỏng vì xuống dòng trong chuỗi
const fixed = grammarHtml({ content: '<div class="ex-box"><div>1<div class="ex-box red"><div>2' });
assert.equal(fixed.match(/<div/g).length, fixed.match(/<\/div>/g).length);
const quiz = has({ quiz: [{ question: 'q', options: ['a'], answer: 1 }, { type: 'tf', answer: false }, { type: 'match', pairs: [1, 2, 3].map((n) => ({ left: n, right: n })) }] }, 'data-answer="1"', 'data-answer="f"');
const cells = [...quiz.matchAll(/data-pair="(\d)"/g)].map((m) => m[1]);
for (let i = 0; i < cells.length; i += 2) assert.notEqual(cells[i], cells[i + 1]); // không cặp nào nằm sẵn ngang hàng

// Bài làm bài tập: mã băm và tên khoá phải khớp dữ liệu đã lưu từ bản cũ
assert.equal(q.hash('A|ex_Bài_1|0_x'), oldHash('A|ex_Bài_1|0_x'));
assert.equal(q.itemKey(' Câu 1: 저는 ', 3), `3_${oldHash('Câu 1: 저는')}`);
eq([q.attemptKey('A', 'ex', 'u'), q.draftKey('A', 'ex')], ['quiz_attempt_A_ex_u', 'draft_ws_A_ex']);
eq([{ quiz: [1] }, { promptHtml: '<div class="quiz-q" data-type="mc">' }, { promptHtml: '<p>đề</p>', quiz: [] }, null].map(q.isInteractive), [true, true, false, false]);
const pick = (...args) => { const { attempt, at, local } = q.newerAttempt(...args); return [attempt, at, local]; };
eq(pick({ savedAt: 9 }, { r: 1 }, 5), [{ savedAt: 9 }, 9, true]);
eq(pick({ savedAt: 5 }, { r: 1 }, 5), [{ r: 1 }, 5, false]);
eq(pick({ savedAt: 5 }, null, 0), [{ savedAt: 5 }, 5, true]);
eq(pick(null, null, 0), [null, 0, false]);

// Phần giáo viên: đọc JSON từ Gemini, dấu đầu mục
eq(looseJson('Đây:\n```json\n[{"a":"x\ny",},]\n```'), [{ a: 'x\ny' }]);
eq(looseJson('[{"a":"<p class="x">y</p>"}]'), [{ a: "<p class='x'>y</p>" }]);
assert.equal(looseJson('không có gì'), undefined);
const ex = parseExercises('[{"type":"mc","question":"q <b>","options":["a","b"],"answer":2},{"type":"lạ","question":"x"},{"type":"translate","question":"d","answer":"t"}]');
eq([ex.questions.length, ex.skipped, parseExercises('').questions.length], [2, 1, 0]);
const made = exerciseHtml(ex.questions);
assert.ok(made.includes('q &lt;b&gt;') && made.includes('quiz-translate-card') && q.isInteractive({ promptHtml: made }));
eq(['---', '— — —', 'a---'].map(isRule), [true, isRule('— — —'), false]);
eq(['1. A-고', '② -아서', '1) phụ', 'Ví dụ 1. abc', 'chữ'].map(headingNumber), [1, 2, 1, null, null]);

// Tiến độ, hạn nộp, bản gốc của bản tổng hợp
const at = (ms) => ({ toMillis: () => ms });
const rows = l.quizRows([{ id: 'a', studentName: 'A', answered: 5, correct: 4, total: 5, updatedAt: at(9) }, { id: 'b', answered: 1, correct: 1, total: 5 }], [{ id: 'a' }, { id: 'c', email: 'cu@x' }], 5);
eq([rows.length, rows.filter((r) => r.finished).length, rows.find((r) => r.id === 'c').name, l.averageRight(rows)], [3, 1, 'cu', 90]);
eq(l.unfinished([{ id: 'a' }, { id: 'b' }, { id: 'c' }], [{ id: 'a', answered: 5, total: 5 }, { id: 'b', answered: 1, total: 5 }], [{ id: 'c', status: 'submitted' }], 5).map((s) => s.id), ['b']);
eq(l.toGrade([{ id: 1, status: 'graded', submittedAt: at(9) }, { id: 2, status: 'submitted', submittedAt: at(1) }]).map((s) => s.id), [2, 1]);
assert.equal(new Date(l.inputTime(1767225600000)).getTime(), 1767225600000);
eq([new Date(l.dueAfter(7, Date.now())).getHours(), new Date(l.dueAfter(7, Date.now())).getMinutes()], [21, 0]);
const raw = { contentHtml: 'x', updatedAt: at(5) };
eq([l.rawIsCurrent(raw, 1, [{ updatedAt: at(4) }]), l.rawIsCurrent(raw, 1, [{ updatedAt: at(6) }]), l.rawIsCurrent(raw, 2, [{}]), l.rawIsCurrent(null, 0, [])], [true, false, false, false]);

// Thư viện ngữ pháp
const lib = libraryRows([{ id: 'a', korean: '은/는', vietnamese: 'chủ đề', level: 1, content: '<p>A &amp; B</p>' }, { id: 'a', korean: '면', vietnamese: 'nếu <x>', level: 2 }]);
assert.equal(lib[0].preview, 'A & B...');
eq([searchLibrary(lib, { query: 'a & b', scope: 'content', level: 0 }).length, searchLibrary(lib, { query: 'a & b', scope: 'title', level: 0 }).length, searchLibrary(lib, { query: '', scope: 'both', level: 2 })[0].key], [1, 0, 1]);
eq([fromLibrary(lib[0]).title, fromLibrary(lib[0]).libId], ['은/는 - chủ đề', 'a']);
assert.ok(fromLibrary(lib[1]).contentHtml.includes('nếu &lt;x&gt;'));

// Quyền của học viên
eq([l.allows({}, 'words'), l.allows({ access: { grammar: false } }, 'grammar'), l.allows({ access: { grammar: false } }, 'words'), l.allows({ access: { locked: true } }, 'words')], [true, false, true, false]);
eq(l.changedAccess(null, 'grammar', false), { grammar: false });
eq(l.changedAccess({ grammar: false }, 'locked', true), { grammar: false, locked: true });
eq([l.changedAccess({ grammar: false }, 'grammar', true), l.changedAccess({ locked: true }, 'locked', false), l.changedAccess({ locked: true, book: false }, 'locked', false)], [null, null, { book: false }]);
eq([l.studentName({ teacherName: 'Lan', displayName: 'x' }), l.withNames(null, [])], ['Lan', null]);
eq(l.withNames([{ id: 'a', studentName: 'x' }, { id: 'b', studentName: 'y' }], [{ id: 'a', teacherName: 'Lan' }, { id: 'b' }]).map((s) => s.studentName), ['Lan', 'y']);

console.log('classes: OK');
