// Tra từ, không đụng tới giao diện → test được bằng Node.
import { simpleUnfold } from './unfold.js';

// small = AutoVocabDict (tự soạn: base, meaning, examples…), full = AutoVocabDictFull (KRDict: w, m, d, k, t, x, s)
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

  const vi = new Map();
  for (const e of full) {
    for (const part of (e.m || '').toLowerCase().split(/[;,、]\s*/)) {
      const word = part.trim();
      if (word.length < 2) continue;
      if (!vi.has(word)) vi.set(word, []);
      vi.get(word).push(e);
    }
  }
  return { ko, vi };
}

export const hasHangul = (text) => /[가-힯]/.test(text);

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

// Khớp hẳn > bắt đầu bằng > có chứa; cụm nghĩa ngắn xếp trước
export function findVietnamese(index, query, limit = 15) {
  const q = query.trim().toLowerCase();
  const found = new Map();
  for (const [word, entries] of index.vi) {
    const at = word.indexOf(q);
    if (at === -1) continue;
    const score = (word === q ? 100 : at === 0 ? 50 : 10) + Math.max(0, 50 - word.length);
    for (const e of entries) if (!found.has(e.w)) found.set(e.w, { entry: e, score });
  }
  return [...found.values()].sort((a, b) => b.score - a.score).slice(0, limit).map((r) => r.entry);
}

const exampleText = (x) => (typeof x === 'string' ? x : x.ko || '');

// Đưa hai kiểu mục từ về một dạng để hiển thị. plain: gỡ mã HTML (&lt; …) có trong dữ liệu KRDict
export function toView(entry, plain = (s) => s ?? '') {
  const kr = entry.base ? entry.kr : entry;
  const krSenses = kr ? kr.s || (kr.m ? [{ m: kr.m, d: kr.d, x: kr.x }] : []) : [];
  const senses = entry.base ? [{ m: entry.meaning, x: entry.examples }, ...krSenses] : krSenses;
  return {
    word: plain(entry.base || entry.w).trim(),
    pos: plain(kr?.t || entry.pos || ''),
    definition: plain(kr?.k || ''),
    source: entry.base && kr?.k ? 'TOPIK + KRDict' : 'KRDict',
    senses: senses.map((s) => ({
      meaning: plain(s.m),
      definition: plain(s.d || ''),
      examples: (s.x || []).map((x) => ({ ko: plain(exampleText(x)).trim() })).filter((x) => x.ko),
    })),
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
