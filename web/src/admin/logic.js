// Tính toán thuần của trang soạn giáo trình: đọc/viết định dạng soạn thảo, dọn dữ liệu, ghép file nhập.
// Không đụng DOM hay Firestore; tools/curriculum-listening/build.js cũng dùng parseScript và parseQuestions.
//
// Dữ liệu trên Firestore:
//   curricula/{id}: title, icon, level, description, order, stages: [tên], version, source?,
//                   units: [{ id, title, stage, wordCount, grammarCount, dialogueCount, listeningCount, readingCount }]
//                   (thứ tự bài = thứ tự trong units)
//   curricula/{id}/lessons/{id}: title, stage, version, words, grammar, dialogues, listening, reading, culture, pron, exercises
//   curricula/{id}/media/{id}: lesson, part, items: { id mục: ảnh }, credits, kind 'wb' = ảnh bài tập
// ID từ vựng phải giữ ổn định: lớp học đồng bộ và tiến độ học viên bám theo ID này.

export const LEVELS = {
  socap1: 'Sơ cấp 1', socap2: 'Sơ cấp 2', trungcap3: 'Trung cấp 3', trungcap4: 'Trung cấp 4',
  caocap5: 'Cao cấp 5', caocap6: 'Cao cấp 6', topik1: 'TOPIK I', topik2: 'TOPIK II', other: 'Khác',
};
export const GRAMMAR_LEVELS = { 1: 'Sơ cấp 1', 2: 'Sơ cấp 2', 3: 'Trung cấp 3', 4: 'Trung cấp 4', 5: 'Cao cấp 5', 6: 'Cao cấp 6', 7: 'TOPIK' };
export const LISTS = ['words', 'grammar', 'dialogues', 'listening', 'reading', 'culture', 'pron', 'exercises'];
const ID_PREFIX = { words: 'w', grammar: 'g', dialogues: 'd', listening: 'ls', reading: 'rd', culture: 'ct', pron: 'pr', exercises: 'ex' };
export const MAX_LESSON_BYTES = 900 * 1024; // Firestore giới hạn 1 MiB / doc
export const MEDIA_DOC_BYTES = 850 * 1024;

export const newId = (prefix) => prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const itemId = (kind) => newId(ID_PREFIX[kind]);
export const bytesOf = (value) => new TextEncoder().encode(JSON.stringify(value)).length;
export const normWord = (word) => String(word || '').trim().replace(/\s+/g, ' ');
const trim = (value) => String(value || '').trim();
const rows = (text) => String(text || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
const sum = (list, field) => (list || []).reduce((n, x) => n + (x[field] || 0), 0);
const byName = (field) => (a, b) => String(a[field] || '').localeCompare(String(b[field] || ''), 'vi');

export function swapped(list, i, j) {
  const next = [...list];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}
export function movedTo(list, from, to) {
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

// ---------- giáo trình và lớp học
export const sortCurricula = (list) => [...list].sort((a, b) => (a.order ?? 999) - (b.order ?? 999) || byName('title')(a, b));
export const sortFolders = (list) => [...list].sort(byName('name'));
export const classesOf = (folders, curId) => folders.filter((f) => f.curLinks?.[curId]);
export const totals = (cur) => ({ lessons: (cur.units || []).length, words: sum(cur.units, 'wordCount'), grammar: sum(cur.units, 'grammarCount') });

// Bài gom theo giai đoạn; idx = vị trí thật trong units, no = số thứ tự hiện trên màn hình
export function groupedUnits(cur) {
  const units = cur.units || [];
  const groups = (cur.stages || []).map((stage) => ({ stage, items: [] }));
  const loose = { stage: '', items: [] };
  units.forEach((unit, idx) => (groups.find((g) => g.stage === unit.stage) || loose).items.push({ unit, idx }));
  if (loose.items.length || !groups.length) groups.push(loose);
  let no = 0;
  groups.forEach((g) => g.items.forEach((item) => { item.no = ++no; }));
  return groups;
}

// Đổi chỗ với bài kế bên; khác giai đoạn thì bài đi theo sang giai đoạn kia (moved = bài phải đổi giai đoạn)
export function moveUnit(units, idx, step) {
  const to = idx + step;
  if (to < 0 || to >= units.length) return null;
  const next = swapped(units, idx, to);
  if (next[to].stage === next[idx].stage) return { units: next, moved: null };
  next[to] = { ...next[to], stage: next[idx].stage };
  return { units: next, moved: next[to] };
}
// Chèn ngay sau bài cuối của cùng giai đoạn
export function insertUnit(units, unit) {
  const last = units.findLastIndex((u) => u.stage === unit.stage);
  return units.toSpliced(last < 0 ? units.length : last + 1, 0, unit);
}

// ---------- kịch bản hội thoại / bài nghe
//   A: 안녕하세요?
//   = Xin chào?          ← bản dịch của câu ngay trên
//   (두 사람이 웃는다)      ← lời dẫn / chuyển cảnh
// Dòng không có "Tên:" được nối vào câu trước (hoặc thành lời dẫn nếu là dòng đầu).
export function parseScript(text) {
  const lines = [];
  rows(text).forEach((s) => {
    const last = lines[lines.length - 1];
    if (/^[=＝]/.test(s)) {
      const vi = s.replace(/^[=＝]\s*/, '');
      if (last) last.vi = (last.vi ? last.vi + ' ' : '') + vi;
      return;
    }
    if (/^[(（][^)）]*[)）]$/.test(s)) { lines.push({ s: '', kr: s, vi: '' }); return; }
    const m = s.match(/^([^:：]{1,15})\s*[:：]\s*(.+)$/);
    if (m && !/[.?!。]/.test(m[1]) && !/^\d+$/.test(m[1].trim())) lines.push({ s: m[1].trim(), kr: m[2].trim(), vi: '' });
    else if (last?.s) last.kr += ' ' + s;
    else lines.push({ s: '', kr: s, vi: '' });
  });
  return lines;
}
export const serializeScript = (lines) => (lines || []).map((l) => (l.s ? l.s + ': ' : '') + l.kr + (l.vi ? '\n= ' + l.vi : '')).join('\n');
export function scriptInfo(lines = []) {
  return { lines: lines.length, speakers: [...new Set(lines.map((l) => l.s).filter(Boolean))], untranslated: lines.filter((l) => !l.vi).length };
}

// ---------- câu hỏi trắc nghiệm
//   ? câu hỏi   = dịch (tùy chọn)   - đáp án sai   * đáp án đúng (đúng 1 dòng)   > giải thích (tùy chọn)
export function parseQuestions(text) {
  const questions = [];
  rows(text).forEach((s) => {
    const m = s.match(/^([?？=＝\-*＊>＞])\s*(.*)$/);
    const cur = questions[questions.length - 1];
    if (!m) {
      if (!cur) return;
      if (cur.options.length) cur.options[cur.options.length - 1] += ' ' + s; else cur.q += ' ' + s;
      return;
    }
    const mark = m[1], value = m[2].trim();
    const append = (field) => { cur[field] = (cur[field] ? cur[field] + ' ' : '') + value; };
    if ('?？'.includes(mark)) questions.push({ q: value, qvi: '', options: [], answer: -1, explain: '' });
    else if (!cur) return;
    else if ('=＝'.includes(mark)) append('qvi');
    else if ('>＞'.includes(mark)) append('explain');
    else { if (mark !== '-') cur.answer = cur.options.length; cur.options.push(value); }
  });
  return questions;
}
export const serializeQuestions = (questions) => (questions || []).map((q) => [
  '? ' + q.q, q.qvi ? '= ' + q.qvi : '',
  ...(q.options || []).map((o, i) => (i === q.answer ? '* ' : '- ') + o), q.explain ? '> ' + q.explain : '',
].filter(Boolean).join('\n')).join('\n\n');
export const badQuestions = (questions) => (questions || []).filter((q) => q.options.length < 2 || q.answer < 0).length;

// ---------- đoạn văn (đọc, văn hóa): mỗi câu một dòng, dòng "= …" ngay dưới là bản dịch
export function parsePassage(text) {
  const out = [];
  rows(text).forEach((s) => {
    if (!/^[=＝]/.test(s)) { out.push({ kr: s, vi: '' }); return; }
    const vi = s.replace(/^[=＝]\s*/, ''), last = out[out.length - 1];
    if (last && !last.vi) last.vi = vi; else out.push({ kr: '', vi });
  });
  return out;
}
export const serializePassage = (lines) => (lines || []).map((l) => (l.kr || '') + (l.vi ? (l.kr ? '\n' : '') + '= ' + l.vi : '')).join('\n');

// ---------- ví dụ phát âm: 한국어 [한구거] = nghĩa, nhóm bằng dòng "# Từ mẫu" (w) / "# Luyện câu" (s) / "# Hội thoại" (d)
const PRON_GROUPS = { w: 'Từ mẫu', s: 'Luyện câu', d: 'Hội thoại' };
function pronGroup(heading) {
  const h = heading.toLowerCase();
  return /hội|thoại|dialog/.test(h) ? 'd' : /câu|sentence/.test(h) ? 's' : /từ|word/.test(h) ? 'w' : '';
}
export function parsePronExamples(text) {
  let g = '';
  return rows(text).map((s) => {
    if (s.startsWith('#')) { g = pronGroup(s.replace(/^#+\s*/, '')); return null; }
    const m = s.match(/^(.*?)\s*(?:\[([^\]]*)\])?\s*(?:[=＝]\s*(.*))?$/);
    return { kr: trim(m ? m[1] : s), pr: trim(m?.[2]), vi: trim(m?.[3]), ...(g && { g }) };
  }).filter((e) => e?.kr);
}
export function serializePron(examples) {
  let g = '';
  return (examples || []).map((e) => {
    const head = e.g && e.g !== g ? `# ${PRON_GROUPS[e.g] || e.g}\n` : '';
    g = e.g || g;
    return head + e.kr + (e.pr ? ` [${e.pr}]` : '') + (e.vi ? ' = ' + e.vi : '');
  }).join('\n');
}

// ---------- bài tập: { id, part, sub, no, kr, vi, kind, ex, opts, imgs, items: [{ q, a, o, t, p }] }
//   fill:   q có "___" (mỗi chỗ trống một ô), a = [đáp án từng ô], nhiều cách viết cách nhau "/"
//   choice: o = [lựa chọn], a = số thứ tự đáp án đúng
//   match:  a = một trong opts
//   free:   a = câu trả lời mẫu (không chấm)
//   t = câu cho máy đọc; p = 1 khi câu có ảnh riêng (media[id + '_i' + số câu]); imgs = số ảnh của cả bài
export const EX_KINDS = { fill: '✏️ Điền', choice: '🔘 Chọn', match: '🔗 Nối', free: '💬 Tự do' };
export const EX_PARTS = ['어휘', '문법과 표현', '문형 연습'];
const splitList = (text) => text.split(';').map((x) => x.trim()).filter(Boolean);
export const parseOptions = splitList;

// Mỗi câu một dòng:  câu hỏi | đáp án | 🔊 câu cho máy đọc (tùy chọn)
//   Điền: đáp án từng chỗ trống cách nhau "||".  Chọn: lựa chọn cách nhau ";", dấu * trước đáp án đúng
export function serializeExItems({ kind, items }) {
  return (items || []).map((it) => {
    const answer = kind === 'fill' ? (Array.isArray(it.a) ? it.a : [it.a || '']).join(' || ')
      : kind === 'choice' ? (it.o || []).map((o, k) => (k === it.a ? '*' : '') + o).join(' ; ')
        : it.a || '';
    return `${it.q} | ${answer}${it.t ? ' | 🔊 ' + it.t : ''}`;
  }).join('\n');
}
export function parseExItems(text, kind) {
  return String(text || '').split(/\r?\n/).map((raw) => {
    const parts = raw.split(' | ');
    const q = parts.shift().trim();
    if (!q) return null;
    const speak = /^\s*🔊/.test(parts.at(-1) || '') ? parts.pop().replace(/^\s*🔊\s*/, '').trim() : '';
    const rest = parts.join(' | ').trim();
    const item = { q };
    if (kind === 'fill') item.a = rest.split('||').map((x) => x.trim());
    else if (kind === 'choice') {
      const options = splitList(rest);
      item.a = Math.max(0, options.findIndex((o) => o.startsWith('*')));
      item.o = options.map((o) => o.replace(/^\*\s*/, ''));
    } else item.a = rest;
    if (speak) item.t = speak;
    return item;
  }).filter(Boolean);
}
// Sửa chữ thì giữ dấu "có ảnh riêng" của câu cùng vị trí
export function editExItems(exercise, text) {
  return parseExItems(text, exercise.kind).map((it, k) => (exercise.items?.[k]?.p ? { ...it, p: 1 } : it));
}
export const changeKind = (exercise, kind) => ({ kind, items: parseExItems(serializeExItems(exercise), kind) });
export function exImageIds(e) {
  const ids = [e.id];
  for (let k = 2; k <= (e.imgs || 1); k++) ids.push(`${e.id}_${k}`);
  (e.items || []).forEach((it, k) => { if (it.p) ids.push(`${e.id}_i${k + 1}`); });
  return ids;
}

// ---------- mục mới
export function blankItem(kind, list = []) {
  const id = itemId(kind), last = list.at(-1) || {};
  switch (kind) {
    case 'words': return { id, word: '', meaning: '', ex_kr: '', ex_vn: '' };
    case 'grammar': return { id, libId: null, title: '', contentHtml: '' };
    case 'dialogues': return { id, title: '', audio: '', lines: [] };
    case 'listening': return { id, title: '', audio: '', lines: [], questions: [] };
    case 'reading': return { id, title: '', lines: [], questions: [], task: '', taskVi: '' };
    case 'culture': return { id, title: '', lines: [] };
    case 'pron': return { id, title: '', rule: '', examples: [] };
    default: return { id, part: last.part || '어휘', sub: last.sub || '', no: `연습 ${list.length + 1}`, kr: '', vi: '', kind: 'fill', ex: '', items: [] };
  }
}
export const fromLibrary = (g) => ({ id: itemId('grammar'), libId: g.id, title: g.korean + (g.vietnamese ? ' - ' + g.vietnamese : ''), contentHtml: g.content || '' });

// ---------- dọn trước khi lưu: bỏ mục trống, cắt khoảng trắng, chỉ giữ trường đã biết
function cleanWord(w) {
  return {
    id: w.id || itemId('words'), word: normWord(w.word), meaning: trim(w.meaning), ex_kr: trim(w.ex_kr), ex_vn: trim(w.ex_vn),
    ...(w.definition && { definition: String(w.definition) }),
  };
}
const cleanGrammar = (g) => ({ id: g.id || itemId('grammar'), title: trim(g.title), contentHtml: String(g.contentHtml || ''), libId: g.libId || null });
const cleanDialogue = (d, kind = 'dialogues') => ({
  id: d.id || itemId(kind), title: trim(d.title), audio: trim(d.audio),
  lines: (d.lines || []).map((l) => ({ s: trim(l.s), kr: trim(l.kr), vi: trim(l.vi) })).filter((l) => l.kr),
});
// Câu hỏi thiếu đáp án không được lưu; màn hình soạn đã cảnh báo trước
function cleanQuestions(questions) {
  return (questions || []).map((q) => {
    const options = (q.options || []).map(trim).filter(Boolean);
    const answer = Number.isInteger(q.answer) && q.answer >= 0 && q.answer < options.length ? q.answer : -1;
    return { q: trim(q.q), qvi: trim(q.qvi), options, answer, explain: trim(q.explain) };
  }).filter((q) => q.q && q.options.length >= 2 && q.answer >= 0);
}
const cleanListening = (list) => (list || []).map((d) => ({ ...cleanDialogue(d, 'listening'), questions: cleanQuestions(d.questions) }))
  .filter((d) => d.lines.length || d.questions.length);
const cleanLines = (lines) => (lines || []).map((l) => ({ kr: trim(l.kr), vi: trim(l.vi) })).filter((l) => l.kr || l.vi);
const cleanReading = (list) => (list || []).map((r) => ({
  id: r.id || itemId('reading'), title: trim(r.title), lines: cleanLines(r.lines), questions: cleanQuestions(r.questions), task: trim(r.task), taskVi: trim(r.taskVi),
})).filter((r) => r.lines.length || r.questions.length || r.task);
const cleanCulture = (list) => (list || []).map((c) => ({ id: c.id || itemId('culture'), title: trim(c.title), lines: cleanLines(c.lines) })).filter((c) => c.lines.length);
const cleanPron = (list) => (list || []).map((x) => ({
  id: x.id || itemId('pron'), title: trim(x.title), rule: trim(x.rule), formula: trim(x.formula),
  examples: (x.examples || []).map((e) => ({ kr: trim(e.kr), pr: trim(e.pr), vi: trim(e.vi), ...(PRON_GROUPS[e.g] && { g: e.g }) })).filter((e) => e.kr),
  quiz: cleanQuestions(x.quiz),
})).filter((x) => x.rule || x.examples.length);
export function cleanExercises(list) {
  const cut = (v, n = 2000) => String(v ?? '').trim().slice(0, n);
  return (list || []).filter(Boolean).map((e) => {
    const kind = EX_KINDS[e.kind] ? e.kind : 'fill';
    const options = kind === 'match' ? (e.opts || []).map((o) => cut(o, 200)).filter(Boolean) : [];
    const items = (e.items || []).filter(Boolean).map((it) => {
      const out = { q: cut(it.q) };
      if (kind === 'fill') {
        const answers = (Array.isArray(it.a) ? it.a : [it.a]).map((x) => cut(x, 500));
        out.a = Array.from({ length: Math.max(1, (out.q.match(/___/g) || []).length) }, (_, k) => answers[k] || '');
      } else if (kind === 'choice') {
        out.o = (it.o || []).map((x) => cut(x, 300)).filter(Boolean);
        out.a = Math.min(Math.max(0, parseInt(it.a, 10) || 0), Math.max(0, out.o.length - 1));
      } else out.a = cut(it.a, 1000);
      if (it.t) out.t = cut(it.t, 500);
      if (it.p) out.p = 1;
      return out;
    }).filter((it) => it.q && (kind !== 'choice' || it.o.length >= 2));
    const images = parseInt(e.imgs, 10);
    return {
      id: e.id || itemId('exercises'), part: cut(e.part, 60), sub: cut(e.sub, 120), no: cut(e.no, 40), kr: cut(e.kr, 300), vi: cut(e.vi, 300), kind, ex: cut(e.ex, 600), items,
      ...(options.length && { opts: options }), ...(images > 0 && { imgs: Math.min(9, images) }),
    };
  }).filter((e) => e.items.length || e.kr);
}
const cleanExtra = (l) => ({ reading: cleanReading(l.reading), culture: cleanCulture(l.culture), pron: cleanPron(l.pron), exercises: cleanExercises(l.exercises) });
export function cleanLesson(l) {
  return {
    title: trim(l.title), stage: trim(l.stage),
    words: (l.words || []).map(cleanWord).filter((w) => w.word),
    grammar: (l.grammar || []).map(cleanGrammar).filter((g) => g.title),
    dialogues: (l.dialogues || []).map((d) => cleanDialogue(d)).filter((d) => d.lines.length),
    listening: cleanListening(l.listening), ...cleanExtra(l),
  };
}
const counts = (l) => ({ wordCount: l.words.length, grammarCount: l.grammar.length, dialogueCount: l.dialogues.length, listeningCount: l.listening.length });
export const updateUnit = (units, id, lesson) => (units || []).map((u) => (u.id === id
  ? { ...u, title: lesson.title, stage: lesson.stage, ...counts(lesson), readingCount: lesson.reading.length } : u));

// Bài đang soạn. _k = khoá riêng cho React (id trong dữ liệu cũ có thể thiếu hoặc trùng); bị bỏ khi dọn
let keys = 0;
export const keyed = (item) => ({ ...item, _k: ++keys });
export function editableLesson(id, data) {
  const lesson = { id, title: data.title || '', stage: data.stage || '', version: data.version || 0 };
  LISTS.forEach((kind) => { lesson[kind] = (data[kind] || []).map(keyed); });
  return lesson;
}

// ---------- từ vựng
export function duplicateWords(words) {
  const first = new Map(), dup = new Set();
  words.forEach((w, i) => {
    const key = normWord(w.word);
    if (!key) return;
    if (first.has(key)) { dup.add(i); dup.add(first.get(key)); } else first.set(key, i);
  });
  return dup;
}
export function withoutDuplicates(words) {
  const seen = new Set();
  return words.filter((w) => {
    const key = normWord(w.word);
    if (!key) return true;
    return !seen.has(key) && seen.add(key);
  });
}
// "từ<TAB>nghĩa[<TAB>ví dụ<TAB>dịch]" hoặc "từ : nghĩa" / "từ - nghĩa" / "từ = nghĩa"
export function parseLine(line) {
  const s = line.replace(/^\s*(\d+[.)]|[-•*])\s+/, '').trim();
  if (!s) return null;
  const m = s.includes('\t') ? null : s.match(/^(.+?)\s*(?:\s[-–—]\s|:|=)\s*(.+)$/);
  const [word, meaning, ex_kr = '', ex_vn = ''] = s.includes('\t') ? s.split('\t').map((x) => x.trim()) : m ? [m[1].trim(), m[2].trim()] : [s];
  return word && meaning ? { word: normWord(word), meaning, ex_kr, ex_vn } : { bad: true, raw: line };
}
// Mỗi dòng: từ dùng được, { bad } = không tách được nghĩa, { skip } = trùng
export function parsePaste(text, words, skipExisting) {
  const seen = new Set(skipExisting ? words.map((w) => normWord(w.word)) : []);
  return text.split(/\r?\n/).map(parseLine).filter(Boolean).map((x) => {
    if (x.bad) return x;
    if (seen.has(x.word)) return { ...x, skip: true };
    seen.add(x.word);
    return x;
  });
}

export const searchLibrary = (library, query, level) => {
  const q = query.trim().toLowerCase();
  return library.filter((g) => (!level || String(g.level) === level) && (!q || `${g.korean} ${g.vietnamese} ${g.id}`.toLowerCase().includes(q)));
};

// ---------- ảnh
export const isImageValue = (v) => /^https:\/\/\S+$/i.test(v) || /^data:image\/(png|jpe?g|gif|webp);base64,/i.test(v);
// Chia ảnh thành nhiều phần, mỗi phần vừa một doc Firestore
export function splitMedia(items, limit = MEDIA_DOC_BYTES) {
  const parts = [];
  let size = Infinity;
  Object.entries(items).forEach(([id, url]) => {
    if (size + url.length > limit) { parts.push({}); size = 0; }
    parts.at(-1)[id] = url;
    size += url.length + id.length;
  });
  return parts;
}
// credits: { id: { t: 'tên ảnh — tác giả · giấy phép', u: 'link trang gốc' } }
export function creditsFor(items, credits = {}) {
  const out = {};
  Object.keys(items).forEach((id) => {
    const c = credits[id];
    if (typeof c?.t === 'string') out[id] = { t: c.t.slice(0, 300), u: /^https:\/\//.test(c.u || '') ? String(c.u).slice(0, 500) : '' };
  });
  return out;
}
// Ghép ảnh trong file với bài theo id từ / hội thoại / bài đọc. lessons: [{ id, ...dữ liệu bài }]
export function planMedia(items, lessons) {
  const owner = {}, byLesson = {};
  lessons.forEach((l) => ['words', 'dialogues', 'listening', 'reading', 'culture'].forEach((kind) => (l[kind] || []).forEach((x) => { if (x?.id) owner[x.id] = l.id; })));
  let total = 0, unmatched = 0;
  Object.entries(items).forEach(([id, url]) => {
    if (typeof url !== 'string' || !isImageValue(url)) return;
    if (!Object.hasOwn(owner, id)) { unmatched++; return; }
    (byLesson[owner[id]] ||= {})[id] = url;
    total++;
  });
  return { byLesson, total, unmatched };
}

// ---------- ghép file nhập với bài đã có: theo tên bài (bỏ qua hoa/thường, khoảng trắng), không khớp thì theo số "Bài N"
const lessonKey = (t) => normWord(t).toLowerCase();
const lessonNo = (t) => String(t || '').match(/^\s*(?:bài|lesson|제)?\s*(\d+)/i)?.[1];
export function unitFinder(units) {
  const byKey = new Map(), byNo = new Map();
  units.forEach((u) => {
    byKey.set(lessonKey(u.title), u);
    const no = lessonNo(u.title);
    if (no && !byNo.has(no)) byNo.set(no, u);
  });
  return (title) => byKey.get(lessonKey(title)) || byNo.get(lessonNo(title));
}
// → { plan: [{ id, set, pics }], missed: [tên bài không khớp] }; set = các phần được thay mới của bài
export function planListening(data, units) {
  const find = unitFinder(units), plan = [], missed = [];
  data.lessons.forEach((l) => {
    const unit = find(l.title), listening = cleanListening(l.listening);
    if (!unit) missed.push(l.title);
    else if (listening.length) plan.push({ id: unit.id, set: { listening }, pics: {} });
  });
  return { plan, missed };
}
export function planExtra(data, units) {
  const find = unitFinder(units), plan = [], missed = [];
  data.lessons.forEach((l) => {
    const unit = find(l.title);
    if (!unit) { missed.push(l.title); return; }
    const clean = cleanExtra(l), set = {}, pics = {};
    Object.keys(clean).forEach((kind) => { if (Array.isArray(l[kind])) set[kind] = clean[kind]; });
    (set.exercises || []).forEach((e) => Object.entries(data.media || {}).forEach(([id, url]) => {
      if ((id === e.id || id.startsWith(e.id + '_')) && typeof url === 'string' && isImageValue(url)) pics[id] = url;
    }));
    if (Object.keys(set).length) plan.push({ id: unit.id, set, pics });
  });
  return { plan, missed };
}
export const planned = (plan, kind) => plan.reduce((n, x) => n + (x.set[kind] || []).length, 0);
export function plannedUnits(units, plan) {
  const sets = new Map(plan.map((x) => [x.id, x.set]));
  return units.map((u) => {
    const { listening, reading } = sets.get(u.id) || {};
    return { ...u, ...(listening && { listeningCount: listening.length }), ...(reading && { readingCount: reading.length }) };
  });
}

// ---------- tạo giáo trình từ file / từ lớp
export function buildLessons(list) {
  const stages = [], units = [], lessons = [];
  list.forEach((raw) => {
    const lesson = { ...cleanLesson(raw), version: 1 };
    lesson.title ||= 'Bài';
    if (bytesOf(lesson) > MAX_LESSON_BYTES) throw new Error(`Bài "${lesson.title}" vượt giới hạn 1MB — hãy tách nhỏ.`);
    if (lesson.stage && !stages.includes(lesson.stage)) stages.push(lesson.stage);
    const id = newId('l_');
    units.push({ id, title: lesson.title, stage: lesson.stage, ...counts(lesson) });
    lessons.push({ id, lesson });
  });
  return { stages, units, lessons };
}
// Tên bài của lớp có thể mang tên giai đoạn ở đầu: "Giai đoạn 1/Bài 2" (tên giai đoạn dài được ưu tiên)
export function classLessons(folder, words, grammar, library) {
  const subs = [...(folder.subFolders || [])].sort((a, b) => b.length - a.length);
  const byOrder = (a, b) => (a.order || 0) - (b.order || 0);
  const wordsBy = Map.groupBy(words.filter((w) => w.word && w.word !== '__folder_marker__'), (w) => w.listName);
  const grammarBy = Map.groupBy(grammar.filter((g) => !g.id.startsWith('raw_') && (g.title || g.contentHtml)), (g) => g.listName); // raw_ = bản nháp dán thô
  const libId = (title) => library.find((x) => title === x.korean || title.startsWith(x.korean + ' - '))?.id || null;
  return folder.lessons.map((name) => {
    const stage = subs.find((s) => name.startsWith(s + '/')) || '';
    return {
      title: stage ? name.slice(stage.length + 1) : name, stage,
      // giữ nguyên ID từ của lớp gốc để liên kết lại lớp mà không mất tiến độ
      words: (wordsBy.get(name) || []).sort(byOrder)
        .map((w) => ({ id: w.id, word: w.word, meaning: w.meaning || '', ex_kr: w.ex_kr || '', ex_vn: w.ex_vn || '', definition: w.definition || '' })),
      grammar: (grammarBy.get(name) || []).sort(byOrder)
        .map((g) => ({ id: g.id, title: g.title || '(Không tiêu đề)', contentHtml: g.contentHtml || '', libId: libId(trim(g.title)) })),
    };
  });
}

// ---------- xuất file
export function exportData(cur, lessons, now) {
  const byId = new Map(lessons.map((l) => [l.id, l]));
  return {
    format: 'vht-curriculum', formatVersion: 1, exportedAt: now,
    curriculum: { title: cur.title, level: cur.level, icon: cur.icon, description: cur.description || '', stages: cur.stages || [] },
    lessons: (cur.units || []).map((u) => byId.get(u.id)).filter(Boolean)
      .map((l) => ({ title: l.title, stage: l.stage || '', ...Object.fromEntries(LISTS.map((kind) => [kind, l[kind] || []])) })),
  };
}
export const exportName = (title) => `giao-trinh-${title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase()}.json`;
