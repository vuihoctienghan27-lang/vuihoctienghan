// Phần tính toán của trang giảng dạy Hán Hàn (không đụng tới DOM, test ở tests/hanhan-teach.test.mjs)

// Bỏ dấu tiếng Việt để gõ "truong hoc" vẫn ra "trường học"; chữ Hàn giữ nguyên
export const plain = (s) => String(s || '').toLowerCase().replace(/[\u00c0-\u1ef9]/g, (c) => c.normalize('NFD').replace(/[\u0300-\u036f]/g, '')).replace(/đ/g, 'd').trim();
const hasMarks = (s) => plain(s) !== String(s).toLowerCase().trim();

// Tách âm Hán Việt theo từng âm tiết; null khi từ có phần thuần Hàn (양파, 색깔…)
export function syllables(word) {
  const ko = [...word.w];
  const han = [...word.h];
  const hv = word.hv.split(' ');
  const mixed = /[가-힣]/.test(word.h) || han.length !== ko.length || hv.length !== ko.length;
  return ko.map((k, i) => ({ ko: k, han: mixed ? (i === word.i ? han[i] : '') : han[i], hv: mixed ? '' : hv[i] }));
}

export function validate(pack) {
  const roots = pack?.roots;
  if (pack?.kind !== 'hanhan-teach' || !Array.isArray(roots) || !roots.length) throw new Error('Đây không phải file bài giảng Hán Hàn (teaching.json).');
  for (const r of roots) {
    if (!r.root || !r.tip || !r.hanja?.length || !r.words?.length) throw new Error(`Gốc "${r.root || '?'}" thiếu nội dung.`);
    for (const w of r.words) if (!w.w || !w.h || !w.vi || !r.hanja.some((h) => h.c === [...w.h][w.i])) throw new Error(`Từ "${w.w || '?'}" ở gốc "${r.root}" bị lỗi.`);
  }
  return roots;
}

// Mỗi tài liệu Firestore tối đa 1 MB: chia 20 gốc một tài liệu
export const CHUNK = 20;
export function toDocs(roots) {
  const docs = [];
  for (let i = 0; i < roots.length; i += CHUNK) docs.push({ order: docs.length, json: JSON.stringify(roots.slice(i, i + CHUNK)) });
  return docs;
}
export const fromDocs = (docs) => [...docs].sort((a, b) => a.order - b.order).flatMap((d) => JSON.parse(d.json));

export const hanjaOf = (word) => [...word.h][word.i];

// Bảng tra: từ → chỗ đầu tiên có từ đó; chữ Hán → mọi từ chứa chữ đó
export function buildLookup(roots) {
  const byRoot = new Map(roots.map((r, i) => [r.root, i]));
  const byWord = new Map();
  const byHanja = new Map();
  roots.forEach((r, ri) => r.words.forEach((w, wi) => {
    if (!byWord.has(w.w)) byWord.set(w.w, { ri, wi });
    for (const c of new Set([...w.h].filter((x) => !/[가-힣]/.test(x)))) {
      if (!byHanja.has(c)) byHanja.set(c, new Map());
      if (!byHanja.get(c).has(w.w)) byHanja.get(c).set(w.w, { ri, wi, w: w.w, vi: w.vi });
    }
  }));
  return { byRoot, byWord, byHanja };
}

export function buildIndex(roots) {
  const out = [];
  roots.forEach((r, ri) => {
    out.push({ kind: 'root', ri, title: r.root, sub: r.hanja.map((h) => `${h.c} ${h.hv}`).join(', '), keys: [r.root] });
    r.hanja.forEach((h) => out.push({ kind: 'hanja', ri, c: h.c, title: h.c, sub: `${r.root} · ${h.hv}: ${h.g}`, keys: [h.c, ...h.hv.split(' / '), ...h.g.split(/[,;]\s*/)] }));
    r.words.forEach((w, wi) => out.push({ kind: 'word', ri, wi, title: w.w, sub: `${w.vi} · ${w.h} (${w.hv})`, keys: [w.w, w.h, w.hv, ...w.vi.split(/[,;]\s*/)], more: [w.ex, w.t] }));
  });
  for (const it of out) {
    it.raw = it.keys.map((k) => k.toLowerCase());
    it.flat = it.keys.map(plain);
    it.moreFlat = (it.more || []).map(plain);
  }
  return out;
}

const KIND_RANK = { root: 0, word: 1, hanja: 2 };
const matchScore = (keys, q) => {
  let best = 0;
  for (const k of keys) {
    const at = k.indexOf(q);
    if (at < 0) continue;
    const s = k === q ? 100 : at === 0 ? 70 : k[at - 1] === ' ' ? 55 : /[가-힣㐀-鿿]/.test(q) ? 50 : 20; // tiếng Việt khớp giữa chữ ("hoc" trong "choc") xếp cuối
    if (s > best) best = s;
  }
  return best;
};

// Tìm theo chữ Hàn, chữ Hán, âm Hán Việt, nghĩa tiếng Việt (có dấu hoặc không), cuối cùng mới tới câu ví dụ
export function search(index, query, limit = 30) {
  const raw = String(query || '').normalize('NFC').toLowerCase().trim().replace(/\s+/g, ' ');
  const q = plain(raw);
  if (!q) return [];
  const exactMarks = hasMarks(raw);
  const found = [];
  const seen = new Set();
  for (const it of index) {
    let score = matchScore(it.flat, q);
    if (exactMarks) { const withMarks = matchScore(it.raw, raw); score = withMarks ? withMarks + 100 : score / 2; }
    if (!score && it.moreFlat.some((k) => k.includes(q))) score = 5;
    if (score) found.push({ it, score });
  }
  found.sort((a, b) => b.score - a.score || KIND_RANK[a.it.kind] - KIND_RANK[b.it.kind] || a.it.title.length - b.it.title.length || a.it.ri - b.it.ri);
  const out = [];
  for (const { it } of found) {
    if (it.kind === 'word') { if (seen.has(it.title)) continue; seen.add(it.title); } // 학생 nằm ở cả gốc 학 và 생
    out.push(it);
    if (out.length >= limit) break;
  }
  return out;
}

export function shuffle(list, rnd = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

const pick = (answer, pool, rnd) => shuffle([answer, ...shuffle([...new Set(pool)].filter((x) => x !== answer), rnd).slice(0, 3)], rnd);

// Câu đố cho một gốc: chọn nghĩa, chọn từ theo âm Hán Việt, và chọn chữ Hán (nếu gốc có từ 2 chữ trở lên)
export function makeQuiz(roots, ri, rnd = Math.random) {
  const r = roots[ri];
  const near = [1, 2, 3].flatMap((d) => [roots[(ri + d) % roots.length], roots[(ri - d + roots.length) % roots.length]]).flatMap((x) => x.words);
  const list = r.words.map((w, wi) => {
    const kinds = ['vi', 'word', ...(r.hanja.length > 1 ? ['hanja'] : [])];
    const kind = kinds[wi % kinds.length];
    const others = r.words.filter((x) => x.w !== w.w);
    if (kind === 'hanja') {
      const label = (h) => `${h.c} ${h.hv}`;
      return { kind, wi, ask: `Âm “${r.root}” trong từ này là chữ Hán nào?`, show: w.w, sub: w.vi, answer: label(r.hanja.find((h) => h.c === hanjaOf(w))), options: pick(label(r.hanja.find((h) => h.c === hanjaOf(w))), r.hanja.map(label), rnd) };
    }
    if (kind === 'word') {
      // bỏ các từ cùng nghĩa hoặc cùng âm Hán Việt, nếu không sẽ có hai đáp án đúng
      const pool = [...others, ...near].filter((x) => x.vi !== w.vi && x.hv !== w.hv).map((x) => x.w);
      return { kind, wi, ask: 'Từ nào có nghĩa và âm Hán Việt này?', show: w.vi, sub: w.hv, answer: w.w, options: pick(w.w, pool.slice(0, 12), rnd) };
    }
    const first = (x) => x.vi.split(/[,;]/)[0].trim();
    const pool = [...others, ...near].filter((x) => x.w !== w.w && first(x) !== first(w)).map((x) => x.vi);
    return { kind, wi, ask: 'Từ này nghĩa là gì?', show: w.w, sub: w.h, answer: w.vi, options: pick(w.vi, pool.slice(0, 12), rnd) };
  });
  return shuffle(list, rnd);
}

// ===== Sơ đồ =====
// Toạ độ tính theo % khung: gốc ở giữa, chữ Hán vòng trong, từ vòng ngoài và nằm cạnh chữ Hán của nó
export function layoutMap(root) {
  const groups = root.hanja.map((h) => ({ c: h.c, words: root.words.map((w, wi) => ({ wi, w })).filter(({ w }) => hanjaOf(w) === h.c) })).filter((g) => g.words.length);
  const total = root.words.length;
  const at = (turn, r) => { const a = (turn - 0.25) * 2 * Math.PI; return { x: 50 + 50 * r * Math.cos(a), y: 50 + 50 * r * Math.sin(a) }; };
  const hanja = [];
  const words = [];
  let n = 0;
  for (const g of groups) {
    const mid = (n + (g.words.length - 1) / 2) / total;
    if (groups.length > 1) hanja.push({ c: g.c, ...at(mid, 0.45) });
    g.words.forEach(({ wi }, k) => words.push({ wi, c: g.c, ...at((n + k) / total, total > 10 && (n + k) % 2 ? 0.68 : 0.86) }));
    n += g.words.length;
  }
  return { hanja, words };
}

// ===== Trò chơi =====
export const nearWords = (roots, ri) => [1, 2, 3].flatMap((d) => [roots[(ri + d) % roots.length], roots[(ri - d + roots.length) % roots.length]]).flatMap((r) => r.words);

// Lật thẻ: tối đa 6 cặp từ – nghĩa; không lấy hai từ trùng nghĩa để mỗi thẻ chỉ có một cặp
export function makeMemory(root, rnd = Math.random) {
  const used = new Set();
  const pairs = shuffle(root.words, rnd).filter((w) => !used.has(w.vi) && used.add(w.vi)).slice(0, 6);
  return shuffle(pairs.flatMap((w) => [{ id: w.w, side: 'ko', text: w.w }, { id: w.w, side: 'vi', text: w.vi }]), rnd);
}

// Ghép chữ: cho nghĩa, chọn đúng các âm tiết theo thứ tự; mảnh nhiễu lấy từ các từ khác
export function makeBuild(roots, ri, rnd = Math.random) {
  const root = roots[ri];
  const pool = [...root.words, ...nearWords(roots, ri)].flatMap(syllables).filter((s) => s.hv);
  return shuffle(root.words, rnd).map((w) => {
    const parts = syllables(w);
    const seen = new Set(parts.map((p) => p.ko));
    const noise = shuffle(pool, rnd).filter((p) => !seen.has(p.ko) && seen.add(p.ko)).slice(0, Math.max(3, 6 - parts.length));
    return { word: w.w, vi: w.vi, hv: w.hv, parts, tiles: shuffle([...parts, ...noise], rnd).map((p, id) => ({ id, ko: p.ko, han: p.han })) };
  });
}

// ===== Viết chữ Hán =====
// Dữ liệu nét (hanzi-writer) theo dạng Trung Quốc; vài chữ dạng Hàn phải mượn dạng gần nhất
const STROKE_AS = { 敎: '教', 査: '查', 飮: '飲', 硏: '研', 値: '值', 敍: '敘', 淸: '清', 眞: '真', 窓: '窗', 卽: '即' };
const NO_STROKES = '雰';
export const strokeChar = (c) => (NO_STROKES.includes(c) ? null : STROKE_AS[c] || c);
