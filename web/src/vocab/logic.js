// Phần tính toán của Sổ từ vựng, không đụng tới giao diện → test được bằng Node.
// Cấu trúc: thư mục → bài học → từ. listName của một từ luôn là "Thư mục/Bài học".
import { addDays } from '../shared/dates.js';

export const HOME = 'Đã lưu';
export const DAILY = 'Daily Vocab';
export const MARKER = '__folder_marker__'; // "từ" giả giữ chỗ cho bài học chưa có từ nào
export const DAILY_DAYS = 10;

export const STATUSES = [
  { label: 'Mới', cls: 'bg-moi' },
  { label: 'Đang học', cls: 'bg-hoc' },
  { label: 'Đang ôn', cls: 'bg-on' },
  { label: 'Thành thạo', cls: 'bg-thanh' },
];

export const folderOf = (path) => path.split('/')[0];
export const lessonName = (path) => path.slice(folderOf(path).length + 1) || path;
export const isDaily = (path) => path.startsWith(`${DAILY}/`);
export const cleanName = (name) => name.replaceAll('/', '-').trim(); // "/" ngăn cách thư mục với bài học

// Từ lưu thẳng vào thư mục X (hoặc dữ liệu đời cũ) chỉ ghi "X" → xếp vào bài cùng tên trong thư mục đó
export function fullPath(listName) {
  const name = !listName || listName === 'Mặc định' ? HOME : listName;
  return name.includes('/') ? name : `${name}/${name}`;
}

// docs: [{ id, ...dữ liệu Firestore }]
export function toWords(docs) {
  const words = docs.map((d, i) => ({
    ...d, listName: fullPath(d.listName), order: d.order ?? i, status: Number(d.status) || 0,
  }));
  const saved = (w) => w.savedAt?.toMillis?.() || 0;
  return words.sort((a, b) => a.order - b.order || (saved(a) && saved(b) ? saved(b) - saved(a) : 0));
}

export const realWords = (words) => words.filter((w) => w.word !== MARKER);

// Thư mục ghi trong vocabLists + thư mục suy ra từ chính các từ đã lưu
export function folderNames(lists, words) {
  const names = [...lists, ...words.map((w) => w.listName)].map((n) => (n === 'Mặc định' ? HOME : folderOf(n)));
  const unique = new Set(names);
  return [...(unique.has(HOME) ? [] : [HOME]), ...unique, ...(unique.has(DAILY) ? [] : [DAILY])];
}

const compare = (a, b) => a.localeCompare(b, 'vi', { numeric: true });

// Mọi bài học cá nhân (trừ Daily Vocab), kèm số từ
export function lessons(lists, words) {
  const count = new Map();
  for (const l of lists) if (l.includes('/') && !isDaily(l)) count.set(l, 0);
  for (const w of words) if (!isDaily(w.listName)) count.set(w.listName, (count.get(w.listName) || 0) + (w.word === MARKER ? 0 : 1));
  return [...count].map(([path, size]) => ({ path, size })).sort((a, b) => compare(a.path, b.path));
}

export function countByStatus(words) {
  const counts = [0, 0, 0, 0];
  for (const w of words) if (counts[w.status] !== undefined) counts[w.status]++;
  return counts;
}

// ---------- Mã tài liệu ----------
const safeId = (path) => path.replace(/[/\s]/g, '_');
export const wordId = (path, word) => `${safeId(path)}_${word.replaceAll('/', '∕')}`;
export const markerId = (path) => `__folder__${safeId(path)}`;

// Bài đổi tên hay chuyển chỗ vẫn giữ mã cũ → mã mới có thể trùng với một từ ở bài khác, ghi vào sẽ mất từ đó
export function freeId(id, path, words) {
  const taken = new Set(words.filter((w) => w.listName !== path).map((w) => w.id));
  let free = id;
  for (let n = 2; taken.has(free); n++) free = `${id}~${n}`;
  return free;
}

// ---------- Việc cần ghi ----------
// Trả về danh sách { type: 'update'|'set'|'delete', id, data } cho users/{uid}/vocabulary

export const migration = (docs) => docs
  .filter((d) => d.listName !== fullPath(d.listName))
  .map((d) => ({ type: 'update', id: d.id, data: { listName: fullPath(d.listName) } }));

export function dailyLessons(getDailyVocab, now = new Date()) {
  return Array.from({ length: DAILY_DAYS }, (_, i) => {
    const d = addDays(now, -i);
    const title = `Ngày ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
    const path = `${DAILY}/${title}`;
    return { path, title, words: getDailyVocab(-i).map((w, order) => ({ ...w, id: wordId(path, w.word), order })) };
  });
}

// Chỉ thêm từ còn thiếu và xoá từ của những ngày đã qua → giữ được mức ghi nhớ, và không tốn 200 lượt ghi mỗi lần mở trang
export function dailySync(docs, days) {
  const byId = new Map(docs.map((d) => [d.id, d]));
  const wanted = new Set();
  const ops = [];
  for (const { path, words } of days) {
    for (const w of words) {
      wanted.add(w.id);
      const old = byId.get(w.id);
      if (!old) ops.push({ type: 'set', id: w.id, data: { word: w.word, meaning: w.meaning, listName: path, status: 0, order: w.order }, stamp: true });
    }
  }
  for (const d of docs) if (isDaily(d.listName || '') && !wanted.has(d.id)) ops.push({ type: 'delete', id: d.id });
  return ops;
}

// Ghép danh sách của ngày với mức ghi nhớ đã lưu
export function dailyWords(day, words) {
  const saved = new Map(words.filter((w) => w.listName === day.path).map((w) => [w.word, w]));
  return day.words.map((w) => ({ ...w, id: saved.get(w.word)?.id || w.id, listName: day.path, status: saved.get(w.word)?.status || 0 }));
}

export const moveLesson = (words, from, to) => words.filter((w) => w.listName === from).map((w) => ({ type: 'update', id: w.id, data: { listName: to } }));

export const moveFolder = (words, from, to) => words.filter((w) => folderOf(w.listName) === from)
  .map((w) => ({ type: 'update', id: w.id, data: { listName: `${to}/${lessonName(w.listName)}` } }));

export const removeWhere = (words, test) => words.filter(test).map((w) => ({ type: 'delete', id: w.id }));

export const entriesOf = (lists, folder) => lists.filter((l) => folderOf(l) === folder);

// Kéo từ ở vị trí from sang vị trí to: chỉ ghi những từ đổi số thứ tự
export function reorder(words, from, to) {
  const list = [...words];
  list.splice(to, 0, ...list.splice(from, 1));
  return list.flatMap((w, order) => (w.order === order ? [] : [{ type: 'update', id: w.id, data: { order } }]));
}

// "từ:nghĩa" mỗi dòng một cặp; dòng không đúng dạng thì bỏ qua
export function parsePairs(text) {
  return text.split('\n').flatMap((line) => {
    const at = line.indexOf(':');
    const word = line.slice(0, at).trim();
    const meaning = line.slice(at + 1).trim();
    return at > 0 && word && meaning ? [{ word, meaning }] : [];
  });
}
