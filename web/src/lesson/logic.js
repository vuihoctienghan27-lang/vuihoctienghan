// Phần tính toán của trang giáo trình, không đụng tới giao diện → test được bằng Node.

export const LEVELS = {
  socap1: 'Sơ cấp 1', socap2: 'Sơ cấp 2', trungcap3: 'Trung cấp 3', trungcap4: 'Trung cấp 4',
  caocap5: 'Cao cấp 5', caocap6: 'Cao cấp 6', topik1: 'TOPIK I', topik2: 'TOPIK II',
};

// ---------- Giáo trình và bài ----------
// "Bài 1. 안녕하세요? — Xin chào" → { main: 'Bài 1. 안녕하세요?', sub: 'Xin chào' }
export function splitTitle(title, mark = ' — ') {
  const t = String(title || '');
  const i = t.indexOf(mark);
  return i > 0 ? { main: t.slice(0, i), sub: t.slice(i + mark.length) } : { main: t, sub: '' };
}

// Bài được xem, kèm số thứ tự trong sách. allowed = null: admin, xem tất cả
export const visibleUnits = ({ units = [], allowed }) => units
  .map((u, i) => ({ ...u, no: i + 1 }))
  .filter((u) => !allowed || allowed.has(u.id));

export const sum = (list, key) => list.reduce((n, x) => n + (x[key] || 0), 0);

export function lessonUrl(cid, lid, { from, tab } = {}) {
  const query = new URLSearchParams({ c: cid, l: lid, ...(from?.folder && { from: from.folder, fl: from.lesson }) });
  return `lesson.html?${query}${tab ? `#${tab}` : ''}`;
}

const list = (a) => (a || []).filter(Boolean);
const passage = (a) => list(a).filter((l) => l.kr || l.vi).map((l) => ({ kr: String(l.kr || ''), vi: String(l.vi || '') }));

// Dữ liệu soạn tay có thể thiếu mục hoặc có mục rỗng → bỏ bớt cho phần hiển thị khỏi phải dò
export function cleanLesson(raw) {
  return {
    ...raw,
    words: list(raw.words).filter((w) => w.word),
    grammar: list(raw.grammar),
    dialogues: list(raw.dialogues).filter((d) => d.lines?.length),
    listening: list(raw.listening).map((d) => ({ ...d, lines: d.lines || [], questions: d.questions || [] })).filter((d) => d.lines.length || d.questions.length),
    reading: list(raw.reading)
      .map((r) => ({ ...r, lines: passage(r.lines), questions: list(r.questions).filter((q) => q.options?.length >= 2) }))
      .filter((r) => r.lines.length || r.questions.length || r.task),
    culture: list(raw.culture).map((c) => ({ ...c, lines: passage(c.lines) })).filter((c) => c.lines.length || c.title),
    pron: list(raw.pron).map((p) => ({ ...p, examples: list(p.examples).filter((e) => e.kr), quiz: p.quiz || [] })).filter((p) => p.rule || p.examples.length),
    exercises: list(raw.exercises).filter((e) => e.id).map((e) => ({ ...e, items: list(e.items).filter((it) => it.q) })).filter((e) => e.items.length),
  };
}

// Ảnh cùng nguồn (vd. Twemoji) gom thành một dòng. items: [{ id, label }]
export function groupCredits(items, media, credits) {
  const groups = new Map();
  for (const { id, label } of items) {
    const credit = credits[id];
    if (!credit || !media[id]) continue;
    const key = `${credit.t}|${credit.u}`;
    if (!groups.has(key)) groups.set(key, { ...credit, labels: [] });
    groups.get(key).labels.push(label);
  }
  return [...groups.values()].map(({ t, u, labels }) => ({
    text: t, url: u, names: labels.slice(0, 6).join(', ') + (labels.length > 6 ? ` … (+${labels.length - 6})` : ''),
  }));
}

// ---------- Tô từ vựng của bài trong câu ----------
// Từ khoá: bỏ phần trong ngoặc; động từ, tính từ bỏ đuôi 다 / 하다. Khoá dài đứng trước
export function vocabKeys(words) {
  const keys = [];
  words.forEach((w, i) => {
    for (const part of String(w.word).replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').split(/\s+[-–]\s+|\//)) {
      let k = part.trim();
      if (k.length > 2) k = k.replace(/하다$|다$/, '');
      if (k.replace(/\s/g, '').length >= 2) keys.push({ k, i });
    }
  });
  return keys.sort((a, b) => b.k.length - a.k.length);
}

// Câu → [{ text, word }], word = chỉ số từ vựng (không có = chữ thường)
export function highlight(text, keys) {
  const marks = [];
  for (const { k, i } of keys) {
    for (let at = text.indexOf(k); at !== -1; at = text.indexOf(k, at + k.length)) {
      const end = at + k.length;
      if (!marks.some((m) => at < m.end && end > m.start)) marks.push({ start: at, end, word: i });
    }
  }
  marks.sort((a, b) => a.start - b.start);
  const out = [];
  let pos = 0;
  for (const { start, end, word } of marks) {
    if (start > pos) out.push({ text: text.slice(pos, start) });
    out.push({ text: text.slice(start, end), word });
    pos = end;
  }
  if (pos < text.length) out.push({ text: text.slice(pos) });
  return out;
}

export const speakersOf = (lines) => [...new Set(lines.map((l) => l.s).filter(Boolean))];

// ---------- Khảo bài từ vựng ----------
// marks: { chỉ số từ: 'ok' | 'no' }, last: lần chấm gần nhất
export function quizScore(marks, total) {
  const all = Object.values(marks);
  const ok = all.filter((m) => m === 'ok').length;
  return { total, done: all.length, ok, no: all.length - ok, percent: all.length ? Math.round((ok / all.length) * 100) : 0 };
}

export function quizFace({ total, done, percent }, last) {
  if (total && done === total) {
    if (percent >= 80) return { face: 'ok', message: `Xuất sắc! ${percent}% 🎉` };
    if (percent >= 50) return { face: 'ok', message: `Khá lắm! ${percent}% 👍` };
    return { face: 'no', message: `Cố lên nhé! ${percent}% 💪` };
  }
  if (last === 'ok') return { face: 'ok', message: 'Giỏi quá! ✨' };
  if (last === 'no') return { face: 'no', message: 'Không sao, ôn lại nhé!' };
  return { face: 'idle', message: 'Chấm ✓ / ✗ bên cạnh từng từ nhé!' };
}

// ---------- Bài tập ----------
// { id, part, sub, no, kr, vi, kind: 'fill' | 'choice' | 'match' | 'free', ex, opts, imgs, items: [{ q, a, o, t, p }] }
export const isGraded = (e) => e.kind !== 'free';
export const optionsOf = (e, item) => (e.kind === 'match' ? e.opts : item.o) || [];
export const answersOf = (a) => String(a || '').split('/').map((x) => x.trim()).filter(Boolean);
export const norm = (s) => String(s || '').normalize('NFC').toLowerCase().replace(/[\s.,?!~·…'"“”‘’()[\]{}:;\-–—]/g, '');
export const imageIds = (e) => [e.id, ...Array.from({ length: (e.imgs || 1) - 1 }, (_, i) => `${e.id}_${i + 2}`)];
export const rightOption = (e, item) => (e.kind === 'match' ? optionsOf(e, item).findIndex((o) => norm(o) === norm(item.a)) : item.a);
export const isRightOption = (e, item, picked) => (e.kind === 'match' ? norm(optionsOf(e, item)[picked]) === norm(item.a) : picked === item.a);

// "3) 저는 ___" → { no: '3', text: '저는 ___' }: số câu theo sách hiện ở ô số
export function splitNumber(q, index) {
  const m = String(q).match(/^\s*(\d+)\)\s*/);
  return m ? { no: m[1], text: String(q).slice(m[0].length) } : { no: String(index + 1), text: String(q) };
}

// Câu ngắn (vd. "② ___국") → xếp lưới nhiều cột cho gọn
export const isShort = (e) => isGraded(e) && e.items.length > 2 && e.items.every((it) => !it.p && !it.t && String(it.q).length <= 22
  && (e.kind !== 'fill' || (it.a || []).every((a) => answersOf(a).every((x) => x.length <= 8)))
  && (e.kind !== 'choice' || (it.o || []).join('').length <= 14));

// Chấm từng ô trống. Chấp nhận cả khi gõ luôn chữ dính liền trước / sau ô (vd. ô "___국" gõ 한국)
export function checkBlanks(item, values) {
  const parts = String(item.q).split('___');
  return values.map((value, j) => {
    const before = norm((String(parts[j] || '').trim().split(/\s+/).pop() || '').replace(/^[\d)①-⑳]+/, ''));
    const after = norm(String(parts[j + 1] || '').trim().split(/\s+/)[0]);
    const typed = norm(value);
    return answersOf(item.a?.[j]).map(norm).some((a) => [a, before + a, a + after, before + a + after].includes(typed));
  });
}

export function exerciseStats(exercises, okMap) {
  const keys = exercises.filter(isGraded).flatMap((e) => e.items.map((_, k) => `${e.id}:${k}`));
  return { got: keys.filter((k) => okMap[k]).length, all: keys.length };
}

// ---------- Phát âm ----------
// { id, title, formula, rule, examples: [{ kr, pr, vi, g: 'w' | 's' | 'd' }], quiz: [{ q, qvi, options, answer, explain }] }
export const isHangul = (c) => c >= '가' && c <= '힣';

function syllable(c) {
  const n = c.charCodeAt(0) - 0xac00;
  return [Math.floor(n / 588), Math.floor((n % 588) / 28)];
}
function likeness(a, b) {
  if (a === b) return 3;
  const [a1, a2] = syllable(a);
  const [b1, b2] = syllable(b);
  return (a1 === b1) + (a2 === b2);
}

// Tìm đoạn trong câu (chữ viết) ứng với phần đọc: [{ at: vị trí trong kr, same }]
function align(kr, spoken) {
  const written = [...kr].map((c, at) => ({ c, at })).filter((x) => isHangul(x.c));
  const said = [...spoken].filter(isHangul);
  let best = -1;
  let start = 0;
  for (let s = 0; s + said.length <= written.length; s++) {
    const score = said.reduce((n, c, j) => n + likeness(written[s + j].c, c), 0);
    if (score > best) { best = score; start = s; }
  }
  if (!said.length || best < said.length * 1.5) return null;
  return said.map((c, j) => ({ at: written[start + j].at, same: written[start + j].c === c }));
}

const toParts = (chars, changed) => chars.reduce((out, c, i) => {
  const last = out.at(-1);
  if (last && last.changed === changed(i)) last.text += c;
  else out.push({ text: c, changed: changed(i) });
  return out;
}, []);

// Âm tiết đọc khác chữ viết → { kr, pr }, mỗi bên là [{ text, changed }]
export function markSounds(kr, pr) {
  const changedInText = new Set();
  const spoken = String(pr || '').split(/\s*…\s*/).filter(Boolean).map((chunk) => {
    const chars = [...chunk];
    const pairs = align(kr, chunk);
    if (!pairs) return [{ text: chunk, changed: false }];
    pairs.forEach((p) => { if (!p.same) changedInText.add(p.at); });
    const positions = chars.flatMap((c, i) => (isHangul(c) ? [i] : []));
    const changed = new Set(positions.filter((_, j) => !pairs[j].same));
    return toParts(chars, (i) => changed.has(i));
  });
  return {
    kr: toParts([...kr], (i) => changedInText.has(i)),
    pr: spoken.flatMap((parts, i) => (i ? [{ text: ' … ', changed: false }, ...parts] : parts)),
  };
}

export const exampleKind = (e) => e.g || (!/[.?!—]/.test(e.kr) && e.kr.length <= 12 ? 'w' : 's');

// "ㄱ + ㄴ → [ㅇ_ㄴ] | …" → các dòng, mỗi dòng là [{ type: 'op' | 'arrow' | 'tone' | 'chip', text, out, wide }]
export const parseFormula = (formula) => String(formula || '').split('|').map((row) => row.trim()).filter(Boolean).map((row) => row.split(/\s+/).map((t) => {
  if (t === '+') return { type: 'op', text: '+' };
  if (t === '→') return { type: 'arrow', text: '➜' };
  if (/^[↗↘]+$/.test(t)) return { type: 'tone', text: t };
  const inner = t.match(/^\[(.+)\]$/)?.[1];
  const text = (inner ?? t).replace(/_/g, ' ');
  return { type: 'chip', text: inner ? `[${text}]` : text, out: !!inner, wide: !inner && text.length > 3 };
}));

// Câu có ngữ cảnh "(…) câu" → chỉ phần câu
export const quizText = (q) => String(q || '').replace(/^\(.*?\)\s*/, '').trim();

// "Nghe & chọn chữ viết": đáp án nhiễu là cách viết theo âm nghe được, lấy từ các phương án của "Đọc thế nào?"
export const LISTEN_COUNT = 4;
export function listenPool(p) {
  const pool = new Map();
  for (const q of p.quiz) {
    const text = quizText(q.q);
    const options = q.options || [];
    if (!text || pool.has(text) || !options.every((o) => /^\[.*\]$/.test(o))) continue;
    const bare = options.map((o) => o.slice(1, -1).trim());
    const said = bare[q.answer];
    const wrong = [...new Set([said, ...bare])].filter((o) => o && o.replace(/\s/g, '') !== text.replace(/\s/g, '')).slice(0, 2);
    if (wrong.length === 2) pool.set(text, { text, said, options: [text, ...wrong] });
  }
  return [...pool.values()];
}

// saved: { h: câu đã nghe, q: câu "Đọc thế nào?" đã đúng, l: số câu nghe đúng nhiều nhất }
export function pronStats(pron, saved) {
  const heard = pron.flatMap((p) => p.examples.map((_, i) => !!saved.h[`${p.id}:${i}`]));
  const read = pron.flatMap((p) => p.quiz.map((_, i) => !!saved.q[`${p.id}:${i}`]));
  const listen = pron.map((p) => [saved.l[p.id] || 0, Math.min(LISTEN_COUNT, listenPool(p).length)]).filter(([, all]) => all >= 2);
  const parts = [
    { icon: '🔊', label: 'Đã nghe', got: heard.filter(Boolean).length, all: heard.length },
    { icon: '🧩', label: 'Đọc thế nào?', got: read.filter(Boolean).length, all: read.length },
    { icon: '👂', label: 'Nghe & chọn', got: listen.reduce((n, [got, all]) => n + Math.min(got, all), 0), all: listen.reduce((n, [, all]) => n + all, 0) },
  ];
  return { parts, got: sum(parts, 'got'), all: sum(parts, 'all') };
}

export const cheer = (ok, total) => (ok === total ? '🎉' : ok * 2 >= total ? '👍' : '💪');
