// Đọc tiếng Hàn bằng MP3 đọc sẵn (assets/js/tts-read.js), chỉ nạp khi bấm lần đầu
export function speak(text) {
  if (!text) return;
  if (window.readKorean) { window.readKorean(text, 0.9); return; }
  const s = document.createElement('script');
  s.src = '/assets/js/tts-read.js';
  s.onload = () => window.readKorean?.(text, 0.9);
  document.head.appendChild(s);
}
