// Tra nghĩa và câu ví dụ trong các từ điển có sẵn: VOCAB_DATA (vocab-daily.js), AutoVocabDict (soạn tay), AutoVocabDictFull (KRDict).
import { translate } from '../shared/translate.js';

let index = null;
function fullEntry(word) {
  const all = window.AutoVocabDictFull;
  if (!index && Array.isArray(all)) index = new Map(all.map((e) => [e.w, e]));
  return index?.get(word);
}
const handEntry = (word) => window.AutoVocabDict?.find((e) => e.base === word);
const sensesOf = (entry) => entry.s || [{ m: entry.m, d: entry.d, x: entry.x }];
const firstExample = (list) => (typeof list?.[0] === 'string' ? list[0] : list?.[0]?.ko || '');
const overlaps = (a, b) => !!a && !!b && (a.includes(b) || b.includes(a));

// Nghĩa trong từ điển gần nhất với nghĩa người học nhập
function bestSense(word, meaning) {
  const hand = handEntry(word);
  if (hand && overlaps(hand.meaning, meaning)) return { definition: '', example: firstExample(hand.examples) };
  const entry = fullEntry(word);
  if (!entry) return null;
  const senses = sensesOf(entry);
  const sense = senses.find((s) => s.m === meaning) || senses.find((s) => overlaps(s.m, meaning)) || senses[0];
  return { definition: sense.d || '', example: firstExample(sense.x) };
}

function anyExample(word) {
  const daily = window.VOCAB_DATA?.find((v) => v.word === word);
  if (daily?.ex_kr) return daily.ex_kr;
  const entry = fullEntry(word);
  return firstExample(handEntry(word)?.examples) || (entry ? firstExample(entry.x) || firstExample(entry.s?.[0]?.x) : '');
}

// Gợi ý khi gõ: [{ word, meaning, note, icon, extra? }]
export async function suggest(text) {
  if (!/[\u3131-\uD79D]/.test(text)) {
    const word = await translate(text, 'vi', 'ko');
    return word && word.toLowerCase() !== text.toLowerCase() ? [{ word, meaning: text, label: word, icon: '✨' }] : [];
  }
  const found = [];
  const hand = handEntry(text);
  if (hand) found.push({ word: text, meaning: hand.meaning, icon: '✏️', note: 'Thủ công', extra: { definition: '', example: firstExample(hand.examples) } });
  const entry = fullEntry(text);
  if (entry) {
    sensesOf(entry).forEach((s, i) => {
      if (!s.m || found.some((f) => f.meaning === s.m)) return;
      found.push({ word: text, meaning: s.m, icon: '📚', note: `NGHĨA ${i + 1}`, extra: { definition: s.d || entry.d || '', example: firstExample(s.x) } });
    });
  }
  if (found.length) return found;
  const meaning = await translate(text);
  return meaning && meaning.toLowerCase() !== text.toLowerCase() ? [{ word: text, meaning, icon: '✨' }] : [];
}

// Câu ví dụ + định nghĩa lưu kèm từ mới. picked: gợi ý người học đã chọn
export async function enrich(word, meaning, picked) {
  if (!picked) {
    const daily = window.VOCAB_DATA?.find((v) => v.word === word);
    if (daily?.ex_kr) return { ex_kr: daily.ex_kr, ex_vn: daily.ex_vn || '', definition: '' };
  }
  const found = picked || bestSense(word, meaning);
  const example = found?.example || '';
  return { ex_kr: example, ex_vn: await translate(example), definition: found?.definition || '' };
}

// Nhập hàng loạt: không dịch câu ví dụ để khỏi gọi mạng cho từng từ
export function enrichOffline(word, meaning) {
  const sense = bestSense(word, meaning);
  return { ex_kr: sense?.example || anyExample(word), ex_vn: '', definition: sense?.definition || '' };
}
