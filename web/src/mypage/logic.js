// Phần tính toán của trang cá nhân, không đụng tới giao diện → test được bằng Node.
import { addDays, dayKey, toDate } from '../shared/dates.js';
import { calcExp, levelName, levelOf } from '../shared/level.js';

const percent = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

// Thanh EXP: đi được bao nhiêu phần của cấp hiện tại
export function expProgress(exp) {
  const level = levelOf(exp);
  if (!level.next) return { level, percent: 100, hint: 'Đã đạt cấp độ cao nhất' };
  const done = percent(exp - level.min, level.next - level.min);
  return { level, percent: Math.max(0, Math.min(100, done)), hint: `Còn ${level.next - exp} EXP nữa là lên ${levelName(level.next)}` };
}

export function examSummary(stats = {}) {
  const exams = Object.values(stats.exams || {});
  const sum = (value) => exams.reduce((total, e) => total + value(e), 0);
  const questions = sum((e) => e.answered?.length || 0);
  const correct = sum((e) => e.correct?.length || 0);
  return {
    exams: exams.length,
    questions,
    correct,
    best: exams.reduce((max, e) => Math.max(max, e.best || 0), 0),
    average: exams.length ? Math.round(sum((e) => e.best || 0) / exams.length) : 0,
    accuracy: percent(correct, questions),
    vocab: stats.vocabLearned || 0,
  };
}

export function formatDob(value) {
  if (!value) return '—';
  const parts = value.split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : value;
}

// ---------- Lịch sử làm đề ----------
export const SKILLS = {
  reading: { label: 'Đọc', icon: 'book', tone: 'blue' },
  listening: { label: 'Nghe', icon: 'headphones', tone: 'violet' },
  writing: { label: 'Viết', icon: 'feather', tone: 'amber' },
};

export function toAttempt(id, d) {
  const parts = String(d.examId || '').split('/');
  const base = parts[2] || '';
  const path = parts[0] && parts[1] ? `${parts[0]}/${parts[1]}/${base}` : base;
  const total = d.totalQuestions || d.answeredCount || 0;
  const correct = d.correctCount || 0;
  const skill = d.skill || parts[0];
  return {
    id,
    name: d.examName || 'Đề thi',
    url: `${path}.html?review=${encodeURIComponent(id)}`,
    skill: Object.hasOwn(SKILLS, skill) ? skill : 'reading',
    at: toDate(d.submittedAt),
    seconds: d.durationSeconds || 0,
    score: d.score || 0,
    total,
    correct,
    percent: total ? percent(correct, total) : null,
  };
}

export function attemptSummary(attempts) {
  const scored = attempts.filter((a) => a.percent !== null).map((a) => a.percent);
  return {
    average: scored.length ? Math.round(scored.reduce((x, y) => x + y, 0) / scored.length) : null,
    best: scored.length ? Math.max(...scored) : null,
  };
}

export const tier = (p) => (p === null ? 'na' : p >= 70 ? 'good' : p >= 50 ? 'mid' : 'low');

export function dayLabel(date, now = new Date()) {
  if (!date) return 'Không rõ ngày';
  if (dayKey(date) === dayKey(now)) return 'Hôm nay';
  if (dayKey(date) === dayKey(addDays(now, -1))) return 'Hôm qua';
  return `Ngày ${date.getDate()}/${date.getMonth() + 1}/${date.getFullYear()}`;
}

export const clock = (date) => (date ? `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}` : '');

export function duration(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m > 0 ? `${m} phút${s ? ` ${s} giây` : ''}` : `${s} giây`;
}

// Các lần làm liên tiếp trong cùng một ngày gom thành một nhóm
export function groupByDay(attempts, now = new Date()) {
  const groups = [];
  for (const a of attempts) {
    const day = dayLabel(a.at, now);
    if (groups.at(-1)?.day !== day) groups.push({ day, items: [] });
    groups.at(-1).items.push(a);
  }
  return groups;
}

// ---------- Bảng thành viên ----------
const hash = (text) => { let h = 0; for (const c of text) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };
const COLORS = [['#60a5fa', '#2563eb'], ['#a78bfa', '#7c3aed'], ['#f472b6', '#db2777'], ['#34d399', '#059669'],
  ['#fbbf24', '#d97706'], ['#22d3ee', '#0891b2'], ['#fb7185', '#e11d48'], ['#818cf8', '#4f46e5']];

function initials(name) {
  const words = name.split(/\s+/);
  const last = [...words.at(-1)][0];
  return ((words.length > 1 ? [...words.at(-2)][0] : '') + last).toUpperCase();
}

export function toMember(uid, d, now = new Date()) {
  const name = typeof d.fullName === 'string' ? d.fullName.trim() : '';
  const exp = calcExp(d);
  // Chuỗi còn hiệu lực nếu đăng nhập trong hôm nay, hôm qua hoặc hôm kia
  const alive = [0, -1, -2].some((n) => d.lastLoginDate === dayKey(addDays(now, n)));
  return {
    uid,
    ownName: name,
    name: name || `Học viên #${uid.slice(0, 4).toUpperCase()}`, // chưa có tên → lấy từ mã tài khoản, không lộ email
    initials: name ? initials(name) : 'HV',
    colors: COLORS[hash(uid) % COLORS.length],
    exp,
    level: levelOf(exp).name,
    streak: alive ? d.streakDays || 0 : 0,
    badges: d.badges && typeof d.badges === 'object' ? Object.keys(d.badges).length : 0,
  };
}

export const rankMembers = (members) => [...members].sort((a, b) => b.exp - a.exp).map((m, i) => ({ ...m, rank: i + 1 }));

export function chaseText(ranked, me) {
  if (me.rank === 1) return 'Bạn đang dẫn đầu bảng xếp hạng!';
  const gap = Math.max(1, ranked[me.rank - 2].exp - me.exp + 1);
  return `Còn ${formatNumber(gap)} EXP để vượt lên hạng ${me.rank - 1}`;
}

export const formatNumber = (n) => Number(n || 0).toLocaleString('vi-VN');
