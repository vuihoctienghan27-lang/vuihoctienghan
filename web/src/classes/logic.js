// Mục Giáo trình (lớp học 1:1). Lớp = shared_folders/{id}: lessons là mảng tên bài, bài thuộc giai đoạn có dạng "Giai đoạn/Tên bài".
const DAY = 86400000;
const WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

// Tên có "/" sẽ bị hiểu thành giai đoạn
export const cleanName = (name) => String(name || '').trim().replaceAll('/', '-');
export const cleanCode = (code) => String(code || '').trim().toUpperCase().replace(/\s+/g, '-');
export const codeError = (code) => (code.length < 3 ? 'Mã Key Code phải có ít nhất 3 ký tự!' : code.includes('/') ? 'Mã Key Code không được có dấu "/"!' : '');

// Id bài tập và bản gốc ngữ pháp suy ra từ tên bài, nên đổi tên bài là phải chuyển cả hai
const idPart = (lesson) => lesson.replace(/[/\s.'":#?&=+]/g, '_');
export const exerciseId = (lesson) => `ex_${idPart(lesson)}`;
export const rawGrammarId = (lesson) => `raw_${idPart(lesson)}`;

export const stagesOf = (folder) => (Array.isArray(folder.subFolders) ? [...folder.subFolders].sort() : []);
export const lessonsIn = (folder, stage) => (folder.lessons || []).filter((l) => l.startsWith(`${stage}/`));
export const stageOf = (folder, lesson) => stagesOf(folder).find((s) => lesson.startsWith(`${s}/`)) || '';
export const looseLessons = (folder) => (folder.lessons || []).filter((l) => !stageOf(folder, l));
export const shortName = (folder, lesson) => { const stage = stageOf(folder, lesson); return stage ? lesson.slice(stage.length + 1) : lesson; };
export const lessonPath = (stage, name) => (stage ? `${stage}/${name}` : name);

// Đổi tên giai đoạn → các cặp [tên bài cũ, tên bài mới]
export const stageRenames = (folder, from, to) => lessonsIn(folder, from).map((l) => [l, to + l.slice(from.length)]);
export const renamed = (lessons, pairs) => { const map = new Map(pairs); return (lessons || []).map((l) => map.get(l) || l); };

// Nơi có thể chép / chuyển bài tới: [{ label, options: [{ value: 'idLớp|giai đoạn', label }] }]
export function destinations(folders, from, lesson) {
  const here = stageOf(from, lesson);
  const places = (f) => ['', ...stagesOf(f)].map((stage) => ({ value: `${f.id}|${stage}`, stage }));
  const same = places(from).filter((p) => p.stage !== here).map((p) => ({ value: p.value, label: p.stage ? `📂 ${p.stage}` : '📁 Ngoài giai đoạn (bài độc lập)' }));
  const others = folders.filter((f) => f.id !== from.id).flatMap((f) => places(f).map((p) => ({ value: p.value, label: `🎓 ${f.name} → ${p.stage ? `📂 ${p.stage}` : '📁 Bài độc lập'}` })));
  return [{ label: `Trong lớp: ${from.name}`, options: same }, { label: 'Sang lớp khác', options: others }].filter((g) => g.options.length);
}
export const parseDestination = (value) => { const at = value.indexOf('|'); return { folderId: value.slice(0, at), stage: value.slice(at + 1) }; };

const byCreated = (f) => (f.createdAt?.toMillis ? f.createdAt.toMillis() : 0);
export const newestFirst = (folders) => [...folders].sort((a, b) => byCreated(b) - byCreated(a));
export const countWords = (words) => words.reduce((n, w) => { n[w.listName] = (n[w.listName] || 0) + 1; return n; }, {});

// Bảng folder_keys/{mã} → { folderId }: học viên chỉ tra được đúng 1 mã, không liệt kê được
export function keyChanges(folders, keys) {
  const want = {};
  for (const f of folders) { const code = String(f.keyCode || '').trim(); if (code && !code.includes('/')) want[code] = f.id; }
  return { set: Object.entries(want).filter(([code, id]) => keys[code] !== id), remove: Object.keys(keys).filter((code) => !(code in want)) };
}

// ── Hạn nộp bài tập ──
export const millis = (t) => (typeof t === 'number' ? t : t?.toMillis ? t.toMillis() : 0);
export function dueText(ms) {
  const d = new Date(ms), two = (n) => String(n).padStart(2, '0');
  return `${two(d.getHours())}:${two(d.getMinutes())} ${WEEKDAYS[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}`;
}
export function leftText(diff) {
  const a = Math.abs(diff);
  if (a < 3600000) return `${Math.max(1, Math.round(a / 60000))} phút`;
  return a < DAY ? `${Math.round(a / 3600000)} giờ` : `${Math.round(a / DAY)} ngày`;
}
// { due, done, at } → { tone, text } cho nhãn trên thẻ bài
export function dueStatus({ due, done, at }, now) {
  if (done) return at > due ? { tone: 'late-done', text: '✅ Đã hoàn thành (muộn)' } : { tone: 'done', text: '✅ Đã làm' };
  if (now > due) return { tone: 'overdue', text: `⛔ Quá hạn ${leftText(now - due)}` };
  return due - now < DAY ? { tone: 'urgent', text: `⏳ Còn ${leftText(due - now)}` } : { tone: 'normal', text: `⏰ Còn ${leftText(due - now)}` };
}
export const oldestDue = (now) => now - 30 * DAY;

// Học viên đã xong bài chưa: làm hết câu bài tương tác, hoặc đã nộp bài viết
export function completion(attempt, submission) {
  if (submission && ['submitted', 'graded'].includes(submission.status)) return { done: true, at: millis(submission.submittedAt) };
  if (attempt?.total && attempt.answered >= attempt.total) return { done: true, at: millis(attempt.updatedAt) };
  return { done: false, at: 0 };
}

// ── Giáo viên theo dõi bài tập ──
export const studentName = (s) => s.teacherName || s.studentName || s.displayName || (s.studentEmail || s.email || '').split('@')[0] || 'Học viên';
// Bài tương tác: học viên đã làm (mới nhất trước) rồi tới học viên trong lớp chưa làm. total = số câu chấm điểm của đề hiện tại
export function quizRows(attempts, roster, total) {
  const seen = new Set(attempts.map((a) => a.id));
  const rows = attempts.map((a) => {
    const answered = a.answered || 0, correct = a.correct || 0, all = total || a.total || 0;
    return { id: a.id, name: studentName(a), email: a.studentEmail || '', attempt: a, at: millis(a.updatedAt), answered, correct, total: all, finished: total > 0 && answered >= total, right: answered ? Math.round((correct / answered) * 100) : null };
  }).sort((a, b) => b.at - a.at);
  return [...rows, ...roster.filter((s) => !seen.has(s.id)).map((s) => ({ id: s.id, name: studentName(s), email: s.email || '', attempt: null, at: 0, finished: false }))];
}
export function averageRight(rows) {
  const parts = rows.filter((r) => r.answered).map((r) => r.correct / r.answered);
  return parts.length ? Math.round((parts.reduce((a, b) => a + b, 0) / parts.length) * 100) : null;
}
// Bài chờ chấm lên trước, rồi tới bài nộp gần nhất
export const toGrade = (submissions) => [...submissions].sort((a, b) => (b.status === 'submitted') - (a.status === 'submitted') || millis(b.submittedAt) - millis(a.submittedAt));
// Học viên cần nhắc: chưa làm hết bài tương tác và cũng chưa nộp bài viết
export function unfinished(roster, attempts, submissions, total) {
  const done = new Set([...attempts.filter((a) => total && (a.answered || 0) >= total), ...submissions.filter((s) => ['submitted', 'graded'].includes(s.status))].map((x) => x.id));
  return roster.filter((s) => !done.has(s.id));
}
export function agoText(ms, now) {
  const minutes = Math.floor(Math.max(0, now - ms) / 60000);
  if (minutes < 1) return 'vừa xong';
  if (minutes < 60) return `${minutes} phút trước`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} giờ trước`;
  return minutes < 10080 ? `${Math.floor(minutes / 1440)} ngày trước` : new Date(ms).toLocaleDateString('vi-VN');
}
// Giá trị cho ô chọn ngày giờ, theo giờ của máy
export function inputTime(ms) { const d = new Date(ms); return new Date(ms - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); }
export function dueAfter(days, now) { const d = new Date(now + days * DAY); d.setHours(21, 0, 0, 0); return d.getTime(); }

// Bản tổng hợp đã lưu chỉ dùng khi còn khớp với các mục trên trang: sau đó mà thêm, sửa, xoá mục nào thì phải dựng lại từ các mục
export const rawIsCurrent = (raw, count, items) => Boolean(raw?.contentHtml) && count === items.length && items.every((g) => millis(g.updatedAt) <= millis(raw.updatedAt));

// Bài chưa làm, sắp đến hạn trong 7 ngày hoặc mới quá hạn trong 7 ngày
export function upcoming(folders, deadlines, now) {
  return folders.flatMap((folder) => Object.entries(deadlines[folder.id] || {}).map(([lesson, d]) => ({ folder, lesson, ...d })))
    .filter((d) => !d.done && Math.abs(d.due - now) < 7 * DAY)
    .sort((a, b) => a.due - b.due);
}

// ── Quyền của học viên ── students/{uid}.access: không có = xem được hết; { locked: true } = tạm khoá; { grammar: false } = không xem phần đó. firestore.rules chặn theo đúng các khoá này
export const RIGHTS = [['words', '🎴 Từ vựng'], ['grammar', '📘 Ngữ pháp'], ['exercise', '📝 Bài tập'], ['book', '📚 Giáo trình']];
// x: lớp kèm access của người đang xem (giáo viên thì không có access), hoặc bản ghi học viên
export const allows = (x, part) => !x.access?.locked && x.access?.[part] !== false;
// Chỉ lưu những gì khác mặc định. null = trở về mặc định
export function changedAccess(access, key, on) {
  const { [key]: _, ...rest } = access || {};
  const next = on === (key !== 'locked') ? rest : { ...rest, [key]: on };
  return Object.keys(next).length ? next : null;
}
// Bài làm ghi tên theo tài khoản; giáo viên đã đặt tên thì dùng tên đó
export function withNames(docs, roster) {
  const names = new Map(roster.filter((s) => s.teacherName).map((s) => [s.id, s.teacherName]));
  return docs && docs.map((d) => (names.has(d.id) ? { ...d, studentName: names.get(d.id) } : d));
}

// ── Tiến độ học viên ── progress: { wordId: 0..3 }
export function studentReport(student, words, progress) {
  const counts = [0, 0, 0, 0];
  const levels = words.map((w) => { const level = counts[progress[w.id]] === undefined ? 0 : Number(progress[w.id]); counts[level] += 1; return level; });
  return { ...student, counts, levels, percent: words.length ? Math.round((counts[3] / words.length) * 100) : 0 };
}

// ── Trong buổi học ──
export const byOrder = (items) => [...items].sort((a, b) => (a.order || 0) - (b.order || 0));
export const nextOrder = (items) => items.reduce((max, x) => Math.max(max, (x.order || 0) + 1), 0);
// statuses: { wordId: 0..3 }, mức ghi nhớ riêng của người đang xem
export const lessonWords = (words, statuses) => byOrder(words).map((w) => ({ ...w, status: Number(statuses[w.id]) || 0 }));

// Bài gốc trong Kho giáo trình: ghi ở curLinks của lớp; bài đã đổi tên thì dò theo nguồn của từ vựng
export function bookLink(folder, lesson, words) {
  const books = Object.entries(folder.curLinks || {});
  for (const [book, link] of books) {
    const found = Object.entries(link?.lessons || {}).find(([, l]) => l?.name === lesson);
    if (found) return { book, lesson: found[0], title: link.title || '' };
  }
  const src = words.find((w) => w.src?.c && w.src.l && folder.curLinks?.[w.src.c])?.src;
  return src ? { book: src.c, lesson: src.l, title: folder.curLinks[src.c].title || '' } : null;
}

// ── Địa chỉ trang ── classes.html?f=<lớp>&sub=<giai đoạn> hoặc ?f=<lớp>&lesson=<bài>&tab=grammar|exercise. Link bài tập gửi từ trước: ?sf=<lớp>&sl=<bài>
export function viewOf(search) {
  const q = new URLSearchParams(search);
  return { folderId: q.get('f') || q.get('sf') || '', stage: q.get('sub') || '', tab: ['lessons', 'grammar', 'exercise'].includes(q.get('tab')) ? q.get('tab') : q.get('sl') ? 'exercise' : 'stages', lesson: q.get('lesson') || q.get('sl') || '' };
}
export function searchOf({ folderId, stage, lesson, tab }) {
  if (!folderId) return '';
  const q = new URLSearchParams({ f: folderId });
  if (lesson) { q.set('lesson', lesson); if (['grammar', 'exercise'].includes(tab)) q.set('tab', tab); } else if (stage) q.set('sub', stage); else if (tab === 'lessons') q.set('tab', 'lessons');
  return `?${q}`;
}
