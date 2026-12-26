// Phần tính toán của bảng xếp hạng, không đụng tới giao diện → test được bằng Node.
import { calcExp, levelName } from '../shared/level.js';

export { calcExp, levelName };

const STICKERS = ['🐶', '🐱', '🦊', '🐻', '🐼', '🐨', '🐯', '🐰', '🦄', '🐧', '🦉', '🐢', '🦖', '🐸', '🐙', '🦋'];

export const FILTERS = [
  { id: 'exp', label: '⭐ Điểm EXP', value: (u) => u.exp, format: (n) => `${n} ⭐` },
  { id: 'streak', label: '🔥 Chuỗi dài', value: (u) => u.streak, format: (n) => `${n} 🔥` },
  { id: 'minutes', label: '⏱️ Giờ học', value: (u) => u.minutes, format: (n) => `${n} ph` },
];

export function toUser(uid, data) {
  return {
    uid,
    name: data.fullName ? String(data.fullName) : '',
    sticker: STICKERS[uid.charCodeAt(0) % STICKERS.length],
    exp: calcExp(data),
    streak: data.streakDays || 0,
    minutes: data.totalStudyMinutes || 0,
  };
}

export function rankUsers(users, filterId) {
  const { value } = FILTERS.find((f) => f.id === filterId);
  return [...users].sort((a, b) => value(b) - value(a)).map((u, i) => ({ ...u, rank: i + 1 }));
}

// Bục vinh danh xếp hạng 2 – 1 – 3; chưa đủ 3 người thì xếp theo thứ tự hạng
export function podiumOrder(ranked) {
  const [a, b, c] = ranked;
  return c ? [b, a, c] : ranked.slice(0, 3);
}
