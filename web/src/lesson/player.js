// Bộ phát tiếng Hàn của trang bài học. Mỗi lúc chỉ có một đoạn được đọc: đọc đoạn mới là dừng đoạn cũ.
// Thứ tự thử: MP3 đọc sẵn (tools/curriculum-tts/gen.py) → Google TTS → giọng của trình duyệt.
import { useEffect, useRef, useSyncExternalStore } from 'react';

const AUDIO_BASE = '/lesson/audio/';
const RATE_KEY = 'cl_rate';
export const RATES = [0.5, 0.6, 0.75, 0.9, 1, 1.25, 1.5];
export const SLOW = 0.75;

const player = new Audio();
let ticket = 0; // mỗi lần dừng / đọc đoạn mới tăng 1 → đoạn cũ biết mình đã bị thay
let ownRate = false; // đoạn đang đọc có tốc độ riêng → không đổi theo nút 🐢 chung

// { rate, sequence: chuỗi đang đọc lần lượt, item: câu đang đọc }
let state = { rate: savedRate(), sequence: null, item: null };
const listeners = new Set();
const set = (part) => { state = { ...state, ...part }; listeners.forEach((f) => f()); };
const subscribe = (f) => { listeners.add(f); return () => listeners.delete(f); };
export const usePlayer = () => useSyncExternalStore(subscribe, () => state);

// ---------- Tốc độ ----------
function savedRate() {
  try {
    const rate = parseFloat(localStorage.getItem(RATE_KEY));
    if (RATES.includes(rate)) return rate;
    return localStorage.getItem('cl_slow') === '1' ? SLOW : 1; // khoá cũ
  } catch { return 1; }
}
function applyRate(audio, rate) {
  audio.defaultPlaybackRate = rate;
  audio.playbackRate = rate;
  audio.preservesPitch = true; // chậm, nhanh mà giọng không bị méo
}
export function setRate(rate) {
  try { localStorage.setItem(RATE_KEY, String(rate)); } catch { /* không lưu được thì thôi */ }
  set({ rate });
  if (!ownRate) applyRate(player, rate);
  document.querySelectorAll('audio').forEach((a) => applyRate(a, rate));
}
export const slowerRate = () => Math.max(0.5, Math.round(state.rate * 70) / 100);
// Thẻ <audio controls> của hội thoại, bài nghe cũng theo tốc độ chung
document.addEventListener('play', (e) => { if (e.target.tagName === 'AUDIO') applyRate(e.target, state.rate); }, true);

// ---------- Nguồn tiếng ----------
// index.json = { w: { từ: file }, d: { 'nhân vật|câu': file } }
const audioIndex = fetch(`${AUDIO_BASE}index.json`, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));

async function sourcesOf(text, speaker) {
  const { w = {}, d = {} } = await audioIndex;
  const file = d[`${speaker}|${text}`] || w[text] || d[`|${text}`];
  const google = `https://translate.google.com/translate_tts?${new URLSearchParams({ ie: 'UTF-8', client: 'tw-ob', tl: 'ko', total: 1, idx: 0, textlen: text.length, q: text })}`;
  return file ? [AUDIO_BASE + file, google] : [google];
}

const playFile = (src, rate) => new Promise((resolve, reject) => {
  player.onended = resolve;
  player.onerror = reject;
  player.src = src; // đổi src sẽ đặt lại tốc độ → gán tốc độ sau khi đổi
  applyRate(player, rate);
  player.play().catch(reject);
});

const browserVoice = (text, rate) => new Promise((resolve) => {
  const synth = window.speechSynthesis;
  if (!synth) { resolve(); return; }
  const u = new SpeechSynthesisUtterance(text);
  const voices = synth.getVoices().filter((v) => v.lang.toLowerCase().startsWith('ko'));
  u.lang = 'ko-KR';
  u.rate = 0.95 * rate;
  u.voice = voices.find((v) => /Google|Heami|Yuna/.test(v.name)) || voices[0] || null;
  u.onend = u.onerror = resolve;
  synth.speak(u);
  setTimeout(resolve, 2500 + text.length * 250); // phòng khi trình duyệt không báo đọc xong
});

// Xong khi đọc hết, hoặc khi bị đoạn khác thay
async function read(text, speaker, rate, mine) {
  const said = String(text || '').trim();
  if (!said) return;
  for (const src of await sourcesOf(said, speaker)) {
    if (mine !== ticket) return;
    try { await playFile(src, rate); return; } catch { /* thử nguồn kế tiếp */ }
  }
  if (mine === ticket) await browserVoice(said, rate);
}

// ---------- Điều khiển ----------
export function stop() {
  ticket++;
  player.pause();
  window.speechSynthesis?.cancel();
  if (state.sequence || state.item) set({ sequence: null, item: null });
  return ticket;
}

// Đọc một câu. id: để phần tử của câu đó tự sáng lên (useSpeaking)
export async function speak(text, { id = null, speaker = '', rate } = {}) {
  const mine = stop();
  ownRate = !!rate;
  set({ item: id });
  await read(text, speaker, rate || state.rate, mine);
  if (mine === ticket) set({ item: null });
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Đọc lần lượt; bấm lại khi đang đọc = dừng. items: [{ id, text, speaker, onStart }]
// yourTurn(i) → true: tới lượt người học nói câu i, chừa thời gian rồi gọi onYourTurnEnd(i)
export async function toggleSequence(sequence, items, { gap = 350, yourTurn, onYourTurnEnd } = {}) {
  if (state.sequence === sequence) { stop(); return; }
  const mine = stop();
  ownRate = false;
  set({ sequence });
  for (const [i, { id, text, speaker = '', onStart }] of items.entries()) {
    set({ item: id });
    onStart?.();
    if (yourTurn?.(i)) {
      await wait(1500 + text.length * 180);
      if (mine !== ticket) return;
      onYourTurnEnd(i);
    } else {
      await read(text, speaker, state.rate, mine);
    }
    if (mine !== ticket) return;
    set({ item: null });
    await wait(gap);
    if (mine !== ticket) return;
  }
  stop();
}

// Gắn vào phần tử của một câu: sáng lên khi câu đang được đọc, tự cuộn tới khi đọc lần lượt
export function useSpeaking(id, { follow = true } = {}) {
  const { item, sequence } = usePlayer();
  const ref = useRef(null);
  const speaking = item === id;
  const scroll = speaking && follow && !!sequence;
  useEffect(() => { if (scroll) ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [scroll]);
  return [speaking, ref];
}
