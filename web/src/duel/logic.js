// Phần tính toán của trang thi đấu, không đụng tới giao diện → test được bằng Node.
import { shuffle } from '../shared/shuffle.js';

const QUESTIONS = 10;
const HOST_ALIVE_MS = 40 * 1000; // phòng chờ quá lâu không có tín hiệu → chủ phòng đã đi mất
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // bỏ I, L, O, 0, 1 cho khỏi đọc nhầm

export const MODES = [
  { id: 'ko2vi', label: '한 → Nghĩa Việt' },
  { id: 'vi2ko', label: 'Việt → 한국어' },
  { id: 'mix', label: 'Ngẫu nhiên' },
];
// 'quiz' (trò trắc nghiệm cũ, có thể còn lưu trong máy) nay là kéo co
export const toGame = (saved) => (saved === 'ninja' ? 'ninja' : 'tug');
export const toLevel = (saved) => (['easy', 'medium', 'hard'].includes(saved) ? saved : 'medium');
export const toMode = (saved) => (MODES.some((m) => m.id === saved) ? saved : 'ko2vi');

export const newCode = () => Array.from({ length: 6 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
export const cleanCode = (text) => {
  const code = String(text || '').trim().toUpperCase();
  return /^[A-Z0-9]{6}$/.test(code) ? code : null;
};

// Từ có nghĩa trong sổ, mỗi từ một lần: [{ w, m }]
export function toPool(words) {
  const real = words.filter((v) => v.word && v.meaning && v.word !== '__folder_marker__');
  return [...new Map(real.map((v) => [v.word, { w: v.word, m: v.meaning }])).values()];
}

// Kéo co: mỗi câu một từ và 4 nghĩa khác nhau. a = vị trí đáp án đúng
export function quizQuestions(pool) {
  const meanings = [...new Set(pool.map((x) => x.m))];
  return shuffle(pool).slice(0, QUESTIONS).map(({ w, m }) => {
    const options = shuffle([m, ...shuffle(meanings.filter((x) => x !== m)).slice(0, 3)]);
    return { w: String(w).slice(0, 60), o: options.map((o) => String(o).slice(0, 120)), a: options.indexOf(m) };
  });
}

const millis = (ts) => ts?.toMillis?.() || 0;
const lastSign = (r) => Math.max(millis(r.createdAt), millis(r[`s_${r.hostId}`]?.hb));

// Phòng ghép ngẫu nhiên vào được, chủ phòng còn hoạt động gần nhất đứng trước
export function openRooms(rooms, uid, game, now = Date.now()) {
  return rooms
    .filter((r) => r.open && r.hostId !== uid && !r.guestId && r.game === game && now - lastSign(r) < HOST_ALIVE_MS)
    .sort((a, b) => lastSign(b) - lastSign(a));
}

export const opponentOf = (room, uid) => (room.hostId === uid
  ? { uid: room.guestId, name: room.guestName || 'Đối thủ' }
  : { uid: room.hostId, name: room.hostName || 'Đối thủ' });

// Đấu với máy: EXP theo mức [thắng, hoà, thua]. Đấu với người: 15 / 8 / 3
export const rewardOf = (outcome, botExp) => (botExp || [15, 8, 3])[['win', 'draw', 'lose'].indexOf(outcome)];

export const initials = (name) => String(name || '').trim().split(/\s+/).slice(-2).map((w) => w[0] || '').join('').toUpperCase() || '?';
