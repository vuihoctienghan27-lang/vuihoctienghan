// Tra từ, không đụng tới giao diện → test được bằng Node.
import { simpleUnfold } from './unfold.js';

// small = AutoVocabDict (tự soạn: base, meaning, examples…), full = AutoVocabDictFull (KRDict: w, m, d, k, t, l, x, s, h — xem convert_krdict.js)
export function buildIndex(small = [], full = []) {
  const krdict = new Map(full.map((e) => [e.w.trim().toLowerCase(), e])); // trùng từ: giữ mục cuối, như bản cũ
  const ko = new Map();
  const add = (word, entry) => { const key = word.trim().toLowerCase(); if (!ko.has(key)) ko.set(key, entry); };

  for (const e of small) {
    const entry = { ...e, kr: krdict.get(e.base.toLowerCase()) };
    ko.set(e.base.toLowerCase(), entry);
    (e.variants || []).forEach((v) => add(v, entry));
  }
  for (const e of full) add(e.w, e);

  return { ko, vi: full.flatMap(viPhrases) };
}

const sensesOf = (e) => e.s || [{ m: e.m, d: e.d, x: e.x }];

// Từ đồng âm (배: bụng / thuyền / quả lê) nằm chung một mục; h cho biết mỗi từ chiếm mấy nghĩa liên tiếp trong s
export function homonyms(entry) {
  const senses = sensesOf(entry);
  if (!entry.h) return [{ t: entry.t, k: entry.k, l: entry.l, senses }];
  let from = 0;
  return entry.h.map((g) => ({ ...g, senses: senses.slice(from, from += g.n) }));
}

// Từng cụm nghĩa tiếng Việt của một mục, kèm điểm ưu tiên: từ dễ và nghĩa chính được cộng, phụ tố bị trừ
const LEVEL_POINTS = { 1: 30, 2: 20, 3: 10 };
// KRDict viết "máy vi tính", người học gõ "máy tính"
const sameWords = (text) => text.replaceAll('máy vi tính', 'máy tính');
function viPhrases(entry) {
  const affix = entry.w.startsWith('-') || entry.w.endsWith('-') ? 40 : 0;
  return homonyms(entry).flatMap((g) => {
    const base = (LEVEL_POINTS[g.l] || 0) - affix;
    const phrases = g.senses.flatMap((s) => sameWords((s.m || '').toLowerCase()).replace(/\([^)]*\)/g, ' ').split(/[;,、]/))
      .map((p) => p.replace(/\s+/g, ' ').trim()).filter((p) => p.length > 1);
    return phrases.map((text, i) => ({ text, entry, points: base - Math.min(i, 10) * 3 }));
  });
}

export const hasHangul = (text) => /[ㄱ-ㆎ가-힣]/.test(text);

// Khớp nguyên từ trước rồi mới bỏ đuôi: 사과 phải ra "quả táo", không phải 사 + trợ từ 과.
// Riêng từ 1 âm tiết thì ngược lại, vì thường là dạng chia (해 → 하다).
export function findKorean(index, query) {
  const q = query.trim().toLowerCase();
  const exact = index.ko.get(q);
  if (exact && q.length > 1) return exact;
  for (const guess of simpleUnfold(q)) {
    if (guess !== q && index.ko.has(guess)) return index.ko.get(guess);
  }
  return exact || null;
}

export const noAccent = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');

// 4 = khớp hẳn, 3 = cụm bắt đầu bằng từ cần tìm, 2 = có từ đó ở giữa, 1 = chỉ là một phần của chữ khác (đang gõ dở), 0 = không có
function matchRank(text, q) {
  if (text === q) return 4;
  if (text.startsWith(`${q} `)) return 3;
  if (` ${text} `.includes(` ${q} `)) return 2;
  return text.includes(q) ? 1 : 0;
}

// Xếp theo độ khớp, rồi tới điểm ưu tiên. Gõ không dấu ("con meo") thì so cả bản bỏ dấu, nhưng cụm khớp đúng dấu đứng trước.
export function findVietnamese(index, query, limit = 15) {
  const q = sameWords(query.trim().toLowerCase().normalize('NFC').replace(/\s+/g, ' '));
  if (!q) return [];
  const plainQuery = noAccent(q) === q;
  const found = new Map();
  for (const phrase of index.vi) {
    let rank = matchRank(phrase.text, q) * 2;
    if (plainQuery && rank < 8) rank = Math.max(rank, matchRank(phrase.plain ??= noAccent(phrase.text), q) * 2 - 1);
    if (rank <= 0) continue;
    const score = rank * 100 + phrase.points;
    const best = found.get(phrase.entry);
    if (best === undefined || score > best) found.set(phrase.entry, score);
  }
  return [...found].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([entry]) => entry);
}

// Âm tiết cuối đang gõ dở vẫn khớp: ㅎ → 하, 학…; 사 → 사, 산, 상…
function prefixPattern(q) {
  const last = q.at(-1);
  const head = q.slice(0, -1).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const initial = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'.indexOf(last);
  const range = (from, count) => `[${String.fromCharCode(from)}-${String.fromCharCode(from + count - 1)}]`;
  const code = last.charCodeAt(0);
  if (initial >= 0) return new RegExp(`^${head}${range(0xac00 + initial * 588, 588)}`);
  if (code >= 0xac00 && code <= 0xd7a3 && (code - 0xac00) % 28 === 0) return new RegExp(`^${head}${range(code, 28)}`);
  return new RegExp(`^${head}${last.replace(/[^가-힣ㄱ-ㆎ\w]/, '\\$&')}`);
}

const wordOf = (entry) => entry.base || entry.w;
function startingWith(index, q, limit) {
  const pattern = prefixPattern(q);
  const found = new Set();
  for (const [key, entry] of index.ko) if (pattern.test(key)) found.add(entry);
  const cost = (e) => {
    const word = wordOf(e);
    return (word === q ? -1000 : word.startsWith(q) ? 0 : 5) + ((e.kr || e).l || 5) * 3 + word.length;
  };
  return [...found].map((e) => [e, cost(e)]).sort((a, b) => a[1] - b[1]).slice(0, limit).map(([e]) => e);
}

// Gợi ý khi đang gõ
export function suggest(index, text, limit = 8) {
  const q = text.trim().toLowerCase();
  if (!q) return [];
  if (!hasHangul(q)) return q.length > 1 ? findVietnamese(index, q, limit) : [];
  const found = startingWith(index, q, limit);
  const base = q.length > 1 && findKorean(index, q); // 먹었어요 → 먹다
  return base ? [...new Set([base, ...found])].slice(0, limit) : found;
}

// Không tìm thấy → từ gần đúng: bỏ dần chữ cuối cho tới khi có kết quả
export function nearby(index, text, limit = 6) {
  const q = text.trim().toLowerCase();
  for (let n = q.length - 1; n > 0; n--) {
    const found = suggest(index, q.slice(0, n), limit);
    if (found.length) return found;
  }
  return [];
}

// KRDict ghi câu này khi không có từ tương ứng: chỉ còn phần giải thích là có ích
export const isBlank = (meaning) => meaning === '(Không có từ tương ứng)' || meaning === '(Tiada Penjelasan Arti)';

// Tóm tắt nghĩa trên một dòng. query (tiếng Việt): nghĩa khớp với từ đang tra lên trước
export function brief(entry, count = 4, query = '') {
  const own = entry.base ? [entry.meaning] : [];
  const from = entry.base ? entry.kr : entry;
  // Từ đồng âm: mỗi từ góp một nghĩa trước đã, để 배 hiện cả thuyền và lê
  const groups = from ? homonyms(from).map((g) => g.senses.map((s) => s.m).filter((m) => m && !isBlank(m))) : [];
  const all = [...new Set([...own, ...groups.map((g) => g[0]), ...groups.flat()])].filter(Boolean);
  if (query && !hasHangul(query)) {
    const q = sameWords(query.trim().toLowerCase().normalize('NFC'));
    const read = noAccent(q) === q ? noAccent : (t) => t;
    const rank = new Map(all.map((m) => [m, Math.max(...sameWords(m.toLowerCase()).split(/[;,、]/).map((p) => matchRank(read(p.trim()), q)))]));
    all.sort((a, b) => rank.get(b) - rank.get(a));
  }
  return all.slice(0, count).join('; ');
}

const POS = {
  명사: 'danh từ', 동사: 'động từ', 형용사: 'tính từ', 부사: 'phó từ', 대명사: 'đại từ', 수사: 'số từ', 관형사: 'định từ', 감탄사: 'thán từ',
  조사: 'trợ từ', 어미: 'đuôi từ', 접사: 'phụ tố', '의존 명사': 'danh từ phụ thuộc', '보조 동사': 'trợ động từ', '보조 형용사': 'tính từ bổ trợ', '품사 없음': '',
};
export const posName = (pos) => POS[pos] ?? pos ?? '';
export const levelName = (level) => ['', 'Sơ cấp', 'Trung cấp', 'Cao cấp'][level] || '';

// Từ vừa tra: mới nhất đứng đầu, không trùng
export const remember = (list, word, max = 10) => [word, ...list.filter((w) => w !== word)].slice(0, max);

const exampleText = (x) => (typeof x === 'string' ? x : x.ko || '');

// Đưa hai kiểu mục từ về một dạng để hiển thị. plain: gỡ mã HTML (&lt; …) có trong dữ liệu KRDict
export function toView(entry, plain = (s) => s ?? '') {
  const kr = entry.base ? entry.kr : entry;
  const read = (s) => ({
    meaning: plain(s.m),
    definition: plain(s.d || ''),
    examples: (s.x || []).map((x) => ({ ko: plain(exampleText(x)).trim() })).filter((x) => x.ko),
  });
  const groups = kr ? homonyms(kr).map((g) => ({ pos: g.t || '', level: g.l || 0, definition: plain(g.k || ''), senses: g.senses.filter((s) => s.m).map(read) })) : [];
  if (entry.base) {
    const own = read({ m: entry.meaning, x: entry.examples });
    if (groups.length) {
      // KRDict có đúng nghĩa đó thì gộp làm một, khỏi hiện hai lần
      const { senses } = groups[0];
      const same = senses.findIndex((s) => s.meaning === own.meaning);
      if (same >= 0) {
        const [twin] = senses.splice(same, 1);
        own.definition = twin.definition;
        if (!own.examples.length) own.examples = twin.examples;
      }
      senses.unshift(own);
    } else groups.push({ pos: entry.pos || '', level: 0, definition: '', senses: [own] });
  }
  return {
    word: plain(entry.base || entry.w).trim(),
    source: entry.base ? (kr?.k ? 'TOPIK + KRDict' : 'TOPIK') : 'KRDict',
    groups, // mỗi từ đồng âm một nhóm
    senses: groups.flatMap((g) => g.senses),
  };
}

// Mã tài liệu trong users/{uid}/vocabulary, cùng quy ước với hover-lookup.js.
// Firestore cấm "/" trong mã → thay bằng ký tự gần giống.
export const vocabKey = (word, meaning) => `${word}::${meaning}`.replaceAll('/', '∕');

export const DEFAULT_FOLDER = 'Đã lưu';
export function folderNames(lists) {
  return [...new Set([DEFAULT_FOLDER, ...lists].map((l) => l.split('/')[0]))];
}
export const lessonsIn = (lists, folder) => [...new Set(lists)].filter((l) => l.startsWith(`${folder}/`));
