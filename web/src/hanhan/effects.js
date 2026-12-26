// Âm báo, pháo giấy, chuyển cảnh: phần "sân khấu" của trang giảng dạy
import { flushSync } from 'react-dom';

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const scripts = {};
export function loadScript(src) {
  scripts[src] ||= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src; s.onload = resolve;
    s.onerror = () => { delete scripts[src]; s.remove(); reject(new Error('Không tải được, kiểm tra mạng rồi thử lại.')); };
    document.head.appendChild(s);
  });
  return scripts[src];
}

let ctx;
const NOTES = { good: [[659, 0], [988, 0.1]], bad: [[196, 0], [156, 0.12]], tap: [[520, 0]], win: [[523, 0], [659, 0.12], [784, 0.24], [1047, 0.36]] };
export function sound(name) {
  try {
    ctx ||= new AudioContext();
    if (ctx.state === 'suspended') ctx.resume();
    for (const [freq, at] of NOTES[name]) {
      const o = ctx.createOscillator(); const g = ctx.createGain(); const t = ctx.currentTime + at;
      o.type = name === 'bad' ? 'triangle' : 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(name === 'tap' ? 0.05 : 0.13, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.26);
    }
  } catch { /* máy không phát được âm báo: bỏ qua */ }
}

export function celebrate() {
  sound('win');
  if (calm()) return;
  loadScript('https://cdn.jsdelivr.net/npm/canvas-confetti@1.6.0/dist/confetti.browser.min.js')
    .then(() => window.confetti({ particleCount: 140, spread: 100, origin: { y: 0.7 }, colors: ['#b5332a', '#2f6f5e', '#c9962b', '#f2dedb'] })).catch(() => {});
}

// Đổi màn có chuyển cảnh (từ đang bấm bay vào giữa); trình duyệt cũ thì đổi ngay
export function transition(update, dir = '') {
  if (!document.startViewTransition || calm()) { update(); return; }
  document.documentElement.dataset.dir = dir;
  const t = document.startViewTransition(() => flushSync(update));
  t.ready.catch(() => {}); t.finished.catch(() => {});
}
