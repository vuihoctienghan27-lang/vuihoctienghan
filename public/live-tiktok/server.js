// Lớp giải đề TOPIK tương tác cho TikTok LIVE
// Chạy thử:  node server.js --demo            (người xem giả, không cần live)
//            node server.js --demo --autoplay (tự chạy câu hỏi)
// Live thật: node server.js ten_tiktok_cua_ban
// Màn lớp học: http://localhost:8787/overlay.html   ·  Bảng điều khiển: http://localhost:8787/control.html

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import crypto from 'node:crypto';
import { exec } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const argValue = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };

const DEMO = flag('--demo');
let AUTOPLAY = flag('--autoplay');
const USERNAME = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--port')?.replace(/^@/, '');
const PORT = Number(argValue('--port') || process.env.PORT || 8787);

const config = JSON.parse(fs.readFileSync(path.join(__dirname, 'config.json'), 'utf8'));

// trang phục thầy giáo (hình vẽ nằm trong overlay.html, lớp CSS o-<id>)
const OUTFITS = [
  { id: 'caro', label: '👔 Sơ mi caro' },
  { id: 'shirt-tie', label: '👨‍🏫 Sơ mi trắng + cà vạt' },
  { id: 'suit', label: '🤵 Vest công sở' },
  { id: 'polo', label: '🟢 Áo đồng phục Vui Học Tiếng Hàn' },
  { id: 'hanbok', label: '🌸 Hanbok' },
  { id: 'hoodie', label: '🧥 Áo hoodie 한국어' },
  { id: 'sweater', label: '🧣 Áo len + khăn quàng' },
  { id: 'santa', label: '🎅 Ông già Noel' },
  { id: 'grad', label: '🎓 Áo tốt nghiệp' },
];
function saveConfig() {
  try { fs.writeFileSync(path.join(__dirname, 'config.json'), JSON.stringify(config, null, 2) + '\n', 'utf8'); }
  catch (e) { console.warn('⚠️  Không lưu được config.json:', e.message); }
}

// ---------------------------------------------------------------- câu hỏi
const CIRCLED = ['①', '②', '③', '④', '⑤'];

function normalizeQuestion(raw, i) {
  const pick = (...keys) => { for (const k of keys) { const v = raw[k]; if (v !== undefined && v !== null && v !== '') return v; } };
  let options = pick('options', 'choices', 'answers', 'opts', 'luaChon', 'lua_chon');
  if (!Array.isArray(options)) {
    options = [pick('option1', 'a', 'A'), pick('option2', 'b', 'B'), pick('option3', 'c', 'C'), pick('option4', 'd', 'D')].filter((x) => x !== undefined);
  }
  options = options.map((o) => String(typeof o === 'object' && o ? (o.text ?? o.label ?? o.content ?? '') : o).replace(/^\s*[①②③④⑤]\s*|^\s*[1-5][.)]\s+/, '').trim());

  let ans = pick('answer', 'correct', 'correctAnswer', 'correct_answer', 'dapAn', 'dap_an', 'ans', 'key');
  let index = -1;
  if (typeof ans === 'number') index = config.answerZeroBased ? ans : ans - 1;
  else if (typeof ans === 'string') {
    const s = ans.trim();
    if (CIRCLED.includes(s[0])) index = CIRCLED.indexOf(s[0]);
    else if (/^[1-5]$/.test(s)) index = config.answerZeroBased ? Number(s) : Number(s) - 1;
    else if (/^[A-Ea-e]$/.test(s)) index = s.toUpperCase().charCodeAt(0) - 65;
    else index = options.findIndex((o) => o === s.replace(/^\s*[①②③④⑤]\s*/, ''));
  }
  if (index < 0 || index >= options.length) {
    console.warn(`⚠️  Câu ${i + 1}: không đọc được đáp án (${JSON.stringify(ans)}), bỏ qua.`);
    return null;
  }
  return {
    id: String(pick('id', 'qid') ?? i + 1),
    number: Number(pick('number', 'no', 'cau')) || i + 1,   // số câu trong đề thật (TOPIK I đọc: 31–70)
    section: String(pick('section', 'type', 'part', 'dang') ?? 'TOPIK'),
    instruction: String(pick('instruction', 'direction', 'huongDan', 'yeuCau') ?? ''),
    passage: String(pick('passage', 'text', 'context', 'doanVan', 'bai_doc') ?? ''),
    question: String(pick('question', 'q', 'title', 'cauHoi', 'cau_hoi') ?? ''),
    image: pick('image', 'img', 'hinh') ?? null,
    options,
    answer: index,
    explanation: String(pick('explanation', 'explain', 'giaiThich', 'giai_thich', 'note') ?? ''),
  };
}

// questions.json có thể là danh sách câu (một bộ) hoặc { sets: [{ id, title, questions: [...] }] } (nhiều bộ đề)
function loadSets() {
  const file = path.join(__dirname, config.questionsFile || 'questions.json');
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  let sets;
  if (Array.isArray(data?.sets)) sets = data.sets;
  else sets = [{ id: 'all', title: 'Bộ đề', questions: Array.isArray(data) ? data : data.questions || data.items || data.data || [] }];
  sets = sets.map((x, k) => {
    const questions = (x.questions || []).map(normalizeQuestion).filter(Boolean);
    if (config.shuffleQuestions) questions.sort(() => Math.random() - 0.5);
    return { id: String(x.id ?? k + 1), title: String(x.title ?? x.name ?? `Bộ ${k + 1}`), questions };
  }).filter((x) => x.questions.length);
  const total = sets.reduce((n, x) => n + x.questions.length, 0);
  console.log(`📚 Đã nạp ${sets.length} bộ đề, ${total} câu hỏi từ ${path.basename(file)}`);
  return sets;
}

// ---------------------------------------------------------------- trạng thái lớp học
const game = {
  sets: loadSets(),
  setIndex: 0,
  questions: [],
  qIndex: -1,
  phase: 'idle',            // idle | question | closed | reveal
  deadline: 0,
  startedAt: 0,
  timerSeconds: config.timerSeconds,
  answers: new Map(),       // userId -> { choice, at }
  hidden: [],               // phương án bị loại bởi quà 50/50
  hintBy: null,
  lastResult: null,
  users: new Map(),         // userId -> hồ sơ
  seats: new Array(config.seats).fill(null),
  likes: 0,
  viewers: 0,               // số người đang xem thật (TikTok gửi qua roomUser)
  viewersKnown: false,
  audio: { ...config.audio },
  live: { mode: DEMO ? 'demo' : 'live', status: DEMO ? 'demo' : 'connecting', username: USERNAME || null },
};
let timer = null;
let autoTimer = null;

const now = () => Date.now();

function upsertUser(u) {
  if (!u || !u.id) return null;
  let user = game.users.get(u.id);
  if (!user) {
    user = { id: u.id, name: u.name || u.handle || 'Bạn', handle: u.handle || '', avatar: u.avatar || '', score: 0, streak: 0, correct: 0, answered: 0, gifts: 0, lastSeen: now() };
    game.users.set(u.id, user);
  } else {
    if (u.name) user.name = u.name;
    if (u.avatar) user.avatar = u.avatar;
  }
  user.lastSeen = now();
  seat(user.id);
  return user;
}

function seat(userId) {
  if (game.seats.includes(userId)) return;
  let i = game.seats.indexOf(null);
  if (i < 0) {
    // nhường chỗ của người im lặng lâu nhất
    let oldest = Infinity;
    game.seats.forEach((id, k) => { const t = game.users.get(id)?.lastSeen ?? 0; if (t < oldest) { oldest = t; i = k; } });
  }
  game.seats[i] = userId;
}

// TikTok không báo khi người xem rời live, nên ghế được dọn theo 2 cách:
//  1) ai im lặng quá config.seatIdleMinutes phút (không bình luận/thả tim/tặng quà) thì đứng dậy
//  2) số ghế có người không được vượt số người đang xem thật: thừa thì người im lặng lâu nhất đứng dậy
function tidySeats() {
  const idleMs = (Number(config.seatIdleMinutes) || 5) * 60000;
  const t = now();
  let changed = false;
  game.seats.forEach((id, k) => {
    if (id && t - (game.users.get(id)?.lastSeen ?? 0) > idleMs && !game.answers.has(id)) { game.seats[k] = null; changed = true; }
  });
  if (game.viewersKnown) {
    const taken = game.seats.map((id, k) => ({ id, k })).filter((x) => x.id)
      .sort((a, b) => (game.users.get(a.id)?.lastSeen ?? 0) - (game.users.get(b.id)?.lastSeen ?? 0));
    while (taken.length > Math.max(0, game.viewers)) {
      const x = taken.shift();
      // đang trả lời câu này, hoặc vừa tương tác trong 1 phút (số người xem của TikTok cập nhật chậm) thì giữ chỗ
      if (game.answers.has(x.id) || t - (game.users.get(x.id)?.lastSeen ?? 0) < 60000) continue;
      game.seats[x.k] = null; changed = true;
    }
  }
  if (changed) broadcastState();
}
setInterval(tidySeats, 15000);

// câu dài thì cộng thêm giờ đọc: config.extraSecondsPer100Chars giây cho mỗi 100 ký tự quá 150 (tối đa +45 giây)
function durationFor(q) {
  if (!q) return game.timerSeconds;
  const len = [q.passage, q.question, ...q.options].join('').replace(/<[^>]+>/g, '').replace(/\s+/g, '').length;
  const per = Number(config.extraSecondsPer100Chars ?? 5);
  return game.timerSeconds + Math.min(45, Math.round(Math.max(0, len - 150) / 100 * per));
}

// bộ đề mở sẵn khi chạy: config.defaultSet (vd "ii-35"), không có thì bộ đầu tiên
game.setIndex = Math.max(0, game.sets.findIndex((x) => x.id === config.defaultSet));
game.questions = game.sets[game.setIndex]?.questions || [];

function useSet(k) {
  if (!game.sets[k]) return;
  clearTimeout(timer); clearTimeout(autoTimer);
  game.setIndex = k;
  game.questions = game.sets[k].questions;
  game.qIndex = -1; game.phase = 'idle'; game.deadline = 0;
  game.answers.clear(); game.hidden = []; game.hintBy = null; game.lastResult = null;
  broadcastState();
}

function currentQuestion() { return game.questions[game.qIndex] || null; }

function parseAnswer(text) {
  const t = String(text || '').trim();
  if (!t || t.length > 14) return -1;
  const m = t.match(/^(?:số|so|đáp án|dap an|câu|cau|chọn|chon|#)?\s*([1-5]|[①②③④⑤])(?![0-9])/i);
  if (!m) return -1;
  const c = m[1];
  return CIRCLED.includes(c) ? CIRCLED.indexOf(c) : Number(c) - 1;
}

// ---------------------------------------------------------------- sự kiện từ live
function onJoin(u) {
  const user = upsertUser(u);
  if (!user) return;
  if (DEMO) game.viewers++;
  fx({ type: 'join', userId: user.id });
  broadcastState();
}

function onChat(u, text) {
  const user = upsertUser(u);
  if (!user) return;
  const q = currentQuestion();
  const choice = parseAnswer(text);
  if (game.phase === 'question' && q && choice >= 0 && choice < q.options.length) {
    if (!game.answers.has(user.id)) {
      game.answers.set(user.id, { choice, at: now() });
      user.answered++;
      // không lộ đáp án người khác chọn
      fx({ type: 'bubble', userId: user.id, text: '✋', answered: true });
      broadcastState();
    }
    return;
  }
  fx({ type: 'bubble', userId: user.id, text: String(text).slice(0, 40) });
  broadcastState();
}

function onGift(u, gift) {
  const user = upsertUser(u);
  if (!user) return;
  const total = (gift.diamonds || 1) * (gift.count || 1);
  user.gifts += total;
  let hint = false;
  const q = currentQuestion();
  if (game.phase === 'question' && q && !game.hintBy && total >= config.hintGiftMinDiamonds && q.options.length >= 4) {
    const wrong = q.options.map((_, k) => k).filter((k) => k !== q.answer).sort(() => Math.random() - 0.5);
    game.hidden = wrong.slice(0, 2);
    game.hintBy = user.name;
    hint = true;
  }
  fx({ type: 'gift', userId: user.id, name: user.name, gift: gift.name || 'quà', count: gift.count || 1, image: gift.image || '', diamonds: total, hint });
  broadcastState();
}

function onLike(u, count) {
  const user = u ? upsertUser(u) : null;
  game.likes += Number(count) || 1;
  if (user) fx({ type: 'like', userId: user.id, count });
  broadcastState();
}

// ---------------------------------------------------------------- điều khiển câu hỏi
function goto(index) {
  clearTimeout(timer); clearTimeout(autoTimer);
  if (!game.questions.length) return;
  game.qIndex = (index + game.questions.length) % game.questions.length;
  game.phase = 'idle';
  game.answers.clear();
  game.hidden = []; game.hintBy = null; game.lastResult = null;
  game.deadline = 0;
  broadcastState();
}

function start() {
  if (game.qIndex < 0) goto(0);
  clearTimeout(timer); clearTimeout(autoTimer);
  game.answers.clear();
  game.hidden = []; game.hintBy = null; game.lastResult = null;
  game.phase = 'question';
  game.startedAt = now();
  const dur = durationFor(currentQuestion());
  game.deadline = now() + dur * 1000;
  timer = setTimeout(() => {
    game.phase = 'closed';
    broadcastState();
    if (config.autoRevealWhenTimeUp || AUTOPLAY) timer = setTimeout(reveal, 1200);
  }, dur * 1000);
  fx({ type: 'start' });
  broadcastState();
}

function reveal() {
  const q = currentQuestion();
  if (!q || game.phase === 'reveal' || game.phase === 'idle') return;
  clearTimeout(timer);
  game.phase = 'reveal';
  const counts = new Array(q.options.length).fill(0);
  const correctIds = [];
  const span = game.deadline - game.startedAt || 1;
  for (const [id, a] of game.answers) {
    counts[a.choice]++;
    const user = game.users.get(id);
    if (!user) continue;
    if (a.choice === q.answer) {
      const speed = Math.max(0, Math.min(1, (game.deadline - a.at) / span));
      user.streak++;
      user.correct++;
      user.score += config.points.correct + Math.round(config.points.speedBonusMax * speed) + config.points.streakBonus * (user.streak - 1);
      correctIds.push(id);
    } else user.streak = 0;
  }
  // người đầu tiên trả lời đúng
  let first = null;
  for (const [id, a] of [...game.answers].sort((x, y) => x[1].at - y[1].at)) if (a.choice === q.answer) { first = game.users.get(id)?.name; break; }
  game.lastResult = { counts, total: game.answers.size, correctIds, first };
  fx({ type: 'reveal' });
  broadcastState();
  if (AUTOPLAY) {
    if (game.qIndex >= game.questions.length - 1) { AUTOPLAY = false; broadcastState(); } // hết bộ đề thì dừng tự chạy
    else autoTimer = setTimeout(() => { goto(game.qIndex + 1); setTimeout(start, 2500); }, config.autoplayNextDelaySeconds * 1000);
  }
}

function hint() {
  const q = currentQuestion();
  if (game.phase !== 'question' || !q || game.hintBy) return;
  game.hidden = q.options.map((_, k) => k).filter((k) => k !== q.answer).sort(() => Math.random() - 0.5).slice(0, 2);
  game.hintBy = 'Cô giáo';
  fx({ type: 'gift', name: 'Cô giáo', gift: 'gợi ý 50/50', hint: true, count: 1, diamonds: 0 });
  broadcastState();
}

function handleCommand(msg) {
  switch (msg.cmd) {
    case 'start': start(); break;
    case 'reveal': reveal(); break;
    case 'next': goto(game.qIndex + 1); break;
    case 'prev': goto(game.qIndex - 1); break;
    case 'goto': goto(Number(msg.index) || 0); break;
    case 'hint': hint(); break;
    case 'timer': game.timerSeconds = Math.max(5, Math.min(180, Number(msg.seconds) || config.timerSeconds)); broadcastState(); break;
    case 'autoplay': AUTOPLAY = !!msg.on; if (AUTOPLAY && game.phase !== 'question') { if (game.phase === 'reveal') goto(game.qIndex + 1); start(); } broadcastState(); break;
    case 'resetScores': for (const u of game.users.values()) { u.score = 0; u.streak = 0; u.correct = 0; u.answered = 0; } broadcastState(); break;
    case 'clearSeats': game.seats.fill(null); broadcastState(); break;
    case 'reload': { const id = game.sets[game.setIndex]?.id; game.sets = loadSets(); useSet(Math.max(0, game.sets.findIndex((x) => x.id === id))); break; }
    case 'set': useSet(Number(msg.index) || 0); break;
    case 'outfit': if (OUTFITS.some((o) => o.id === msg.id)) { config.teacherOutfit = msg.id; saveConfig(); broadcastState(); } break;
    case 'audio': for (const k of ['music', 'sfx', 'voice']) if (msg[k] !== undefined) game.audio[k] = Math.max(0, Math.min(1, Number(msg[k])));
      for (const k of ['musicOn', 'voiceOn']) if (msg[k] !== undefined) game.audio[k] = !!msg[k];
      broadcastState(); break;
    case 'say': if (msg.text) fx({ type: 'say', text: String(msg.text).slice(0, 200) }); break;
  }
}

// ---------------------------------------------------------------- phát trạng thái
function publicUser(id) {
  const u = game.users.get(id);
  if (!u) return null;
  return { id: u.id, name: u.name, avatar: u.avatar, score: u.score, streak: u.streak };
}

function snapshot(forHost) {
  const q = currentQuestion();
  const showAnswer = forHost || game.phase === 'reveal';
  const leaderboard = [...game.users.values()].filter((u) => u.score > 0).sort((a, b) => b.score - a.score).slice(0, forHost ? 10 : 5)
    .map((u) => ({ id: u.id, name: u.name, avatar: u.avatar, score: u.score, correct: u.correct }));
  return {
    type: 'state',
    className: config.className, brand: config.brand,
    teacher: { name: config.teacherName || 'Thầy giáo', style: config.teacherStyle || 'cartoon', photo: config.teacherPhoto || '', outfit: config.teacherOutfit || 'caro' },
    outfits: forHost ? OUTFITS : undefined,
    phase: game.phase, deadline: game.deadline, serverNow: now(), timerSeconds: game.timerSeconds, qDuration: durationFor(q),
    qIndex: game.qIndex, qTotal: game.questions.length,
    setIndex: game.setIndex, setTitle: game.sets[game.setIndex]?.title || '',
    sets: forHost ? game.sets.map((x, k) => ({ k, id: x.id, title: x.title, count: x.questions.length })) : undefined,
    question: q ? { ...q, answer: showAnswer ? q.answer : undefined, explanation: showAnswer ? q.explanation : undefined } : null,
    hidden: game.hidden, hintBy: game.hintBy,
    answeredCount: game.answers.size,
    answeredIds: [...game.answers.keys()],
    answersByUser: game.phase === 'reveal' ? Object.fromEntries([...game.answers].map(([id, a]) => [id, a.choice])) : (forHost ? Object.fromEntries([...game.answers].map(([id, a]) => [id, a.choice])) : undefined),
    result: game.phase === 'reveal' || forHost ? game.lastResult : null,
    seats: game.seats.map((id) => (id ? publicUser(id) : null)),
    leaderboard,
    likes: game.likes, likeGoal: config.likeGoal,
    people: game.viewersKnown ? game.viewers : game.seats.filter(Boolean).length,
    live: game.live, autoplay: AUTOPLAY, audio: game.audio,
    audioReport: forHost ? audioReport() : undefined,
    questionList: forHost ? game.questions.map((x, k) => ({ k, id: x.id, number: x.number, section: x.section, text: (x.question || x.passage).replace(/<[^>]+>/g, '').slice(0, 60) })) : undefined,
  };
}

const clients = new Set();
let ttsLib = 'checking';
import('msedge-tts').then(() => { ttsLib = 'ok'; }).catch(() => {
  ttsLib = 'missing';
  console.warn('⚠️  Thiếu thư viện giọng Microsoft Edge (chạy npm install). Tạm dùng giọng Google.');
});
function audioReport() {
  const overlays = [...clients].filter((c) => c.role === 'overlay' && c.audioStatus && !c.audioStatus.preview).map((c) => c.audioStatus);
  return { overlays, ttsLib, ttsError: lastTtsError, ttsEngine: lastEngine, ttsMode: game.audio.voiceEngine };
}
let stateQueued = false;
function broadcastState() {
  if (stateQueued) return;
  stateQueued = true;
  setTimeout(() => {
    stateQueued = false;
    for (const c of clients) send(c, snapshot(c.role === 'control'));
  }, 60);
}
function fx(event) { for (const c of clients) send(c, { ...event, fx: true }); }
function send(ws, obj) { if (ws.readyState === 1) ws.send(JSON.stringify(obj)); }

// ---------------------------------------------------------------- web server
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  let url = decodeURIComponent((req.url || '/').split('?')[0]);
  if (url === '/') { res.writeHead(302, { Location: '/control.html' }); return res.end(); }
  if (url === '/tts') return handleTTS(req, res);
  const file = path.join(__dirname, 'public', path.normalize(url).replace(/^([/\\])+/, ''));
  if (!file.startsWith(path.join(__dirname, 'public'))) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(buf);
  });
});

const wss = new WebSocketServer({ server, path: '/ws' });
wss.on('error', () => {}); // lỗi cổng đã được báo ở server.on('error')
wss.on('connection', (ws, req) => {
  ws.role = new URL(req.url, 'http://x').searchParams.get('role') === 'control' ? 'control' : 'overlay';
  clients.add(ws);
  send(ws, snapshot(ws.role === 'control'));
  ws.on('message', (data) => {
    try {
      const msg = JSON.parse(data);
      if (msg.type === 'cmd' && ws.role === 'control') handleCommand(msg);
      if (msg.type === 'test' && ws.role === 'control') simulate(msg.what);
      if (msg.type === 'audioStatus' && ws.role === 'overlay') { ws.audioStatus = { ...msg, at: Date.now() }; broadcastState(); }
    } catch { /* bỏ qua */ }
  });
  ws.on('close', () => { clients.delete(ws); broadcastState(); });
});

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    console.error(`\n❌ Cổng ${PORT} đang bị chiếm: có lẽ chương trình cũ vẫn đang chạy.\n   Hãy đóng cửa sổ chạy lần trước (hoặc khởi động lại máy) rồi chạy lại.\n`);
  } else console.error(e);
  process.exit(1);
});
server.listen(PORT, () => {
  console.log(`\n🏫 ${config.className}`);
  console.log(`   Màn lớp học (đưa vào LIVE Studio/OBS): http://localhost:${PORT}/overlay.html`);
  console.log(`   Bảng điều khiển:                      http://localhost:${PORT}/control.html\n`);
  if (DEMO) { console.log('🧪 Chế độ chạy thử: người xem giả sẽ vào lớp.'); startDemo(); }
  else if (USERNAME) connectLive();
  else console.log('⚠️  Chưa có tên TikTok. Chạy: node server.js ten_tiktok_cua_ban   (hoặc --demo để thử)');
  if (AUTOPLAY) setTimeout(start, 3000);
  if (flag('--open')) {
    const open = (u) => exec(process.platform === 'win32' ? `start "" "${u}"` : process.platform === 'darwin' ? `open "${u}"` : `xdg-open "${u}"`);
    open(`http://localhost:${PORT}/control.html`);
    if (DEMO) setTimeout(() => open(`http://localhost:${PORT}/overlay.html`), 800);
  }
});

// ---------------------------------------------------------------- giọng thầy (Microsoft Edge TTS, cần Internet)
const TTS_DIR = path.join(__dirname, '.tts-cache');
fs.mkdirSync(TTS_DIR, { recursive: true });
const ttsClients = {};
const ttsPending = new Map();
const xmlEsc = (s) => s.replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c]));

async function ttsClient(voice) {
  if (ttsClients[voice]) return ttsClients[voice];
  const m = await import('msedge-tts');
  const { MsEdgeTTS, OUTPUT_FORMAT } = m.MsEdgeTTS ? m : m.default;
  const c = new MsEdgeTTS({ connectionTimeoutMs: 6000, synthesisTimeoutMs: 15000 });
  await c.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);
  ttsClients[voice] = c;
  return c;
}

async function synthEdge(text, lang) {
  const voice = lang === 'ko' ? game.audio.voiceKo : game.audio.voiceVi;
  const rate = game.audio.voiceRate || '+0%';
  let lastErr;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const client = await ttsClient(voice);
      const { audioStream } = client.toStream(xmlEsc(text), { rate });
      const chunks = [];
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('quá thời gian chờ')), 15000);
        audioStream.on('data', (d) => chunks.push(d));
        audioStream.on('end', () => { clearTimeout(timer); resolve(); });
        audioStream.on('close', () => { clearTimeout(timer); resolve(); });
        audioStream.on('error', (e) => { clearTimeout(timer); reject(e); });
      });
      const buf = Buffer.concat(chunks);
      if (buf.length < 500) throw new Error('âm thanh rỗng');
      return buf;
    } catch (e) {
      lastErr = e;
      try { ttsClients[voice]?.close(); } catch {}
      delete ttsClients[voice];
    }
  }
  throw lastErr;
}

// Giọng dự phòng: Google Dịch (giọng nữ, không chính thức, tối đa ~200 ký tự mỗi lần)
async function synthGoogle(text, lang) {
  const pieces = [];
  let rest = text;
  while (rest.length > 180) { let cut = rest.lastIndexOf(' ', 180); if (cut < 60) cut = 180; pieces.push(rest.slice(0, cut)); rest = rest.slice(cut).trim(); }
  if (rest) pieces.push(rest);
  const bufs = [];
  for (const p of pieces) {
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${lang === 'ko' ? 'ko' : 'vi'}&q=${encodeURIComponent(p)}`;
    const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0', Referer: 'https://translate.google.com/' }, signal: AbortSignal.timeout(10000) });
    if (!r.ok) throw new Error('Google TTS HTTP ' + r.status);
    const b = Buffer.from(await r.arrayBuffer());
    if (b.length < 300) throw new Error('Google TTS rỗng');
    bufs.push(b);
  }
  return Buffer.concat(bufs);
}

let lastEngine = '';
async function synth(text, lang) {
  const mode = game.audio.voiceEngine || 'auto';
  const engines = mode === 'google' ? ['google'] : mode === 'edge' ? ['edge'] : ['edge', 'google'];
  const voice = lang === 'ko' ? game.audio.voiceKo : game.audio.voiceVi;
  const rate = game.audio.voiceRate || '+0%';
  const errors = [];
  for (const eng of engines) {
    const key = crypto.createHash('md5').update(eng + '|' + (eng === 'edge' ? voice + '|' + rate : lang) + '|' + text).digest('hex');
    const file = path.join(TTS_DIR, key + '.mp3');
    if (fs.existsSync(file) && fs.statSync(file).size > 300) { lastEngine = eng; return file; }
    if (eng === 'edge' && edgeDownUntil > Date.now()) { errors.push('Edge: ' + edgeLastError); continue; }
    try {
      let job = ttsPending.get(key);
      if (!job) { job = eng === 'edge' ? synthEdge(text, lang) : synthGoogle(text, lang); ttsPending.set(key, job); }
      const buf = await job.finally(() => ttsPending.delete(key));
      fs.writeFileSync(file, buf);
      if (lastEngine !== eng) console.log(`🗣️  Giọng thầy đang dùng: ${eng === 'edge' ? 'Microsoft Edge (giọng nam)' : 'Google Dịch (giọng nữ, dự phòng)'}`);
      lastEngine = eng;
      return file;
    } catch (e) {
      const msg = String(e?.message || e);
      errors.push((eng === 'edge' ? 'Edge: ' : 'Google: ') + msg);
      if (eng === 'edge') { edgeLastError = msg; edgeDownUntil = Date.now() + 60000; console.warn('⚠️  Giọng Microsoft Edge lỗi:', msg); }
      else console.warn('⚠️  Giọng Google lỗi:', msg);
    }
  }
  throw new Error(errors.join(' | '));
}
let edgeDownUntil = 0, edgeLastError = '';

let ttsWarned = false;
let lastTtsError = '';
async function handleTTS(req, res) {
  const q = new URL(req.url, 'http://x').searchParams;
  const text = (q.get('text') || '').slice(0, 300).trim();
  const lang = q.get('lang') === 'ko' ? 'ko' : 'vi';
  if (!text) { res.writeHead(400); return res.end(); }
  try {
    const file = await synth(text, lang);
    lastTtsError = '';
    res.writeHead(200, { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'max-age=86400' });
    fs.createReadStream(file).pipe(res);
  } catch (e) {
    lastTtsError = String(e?.message || e).slice(0, 160);
    if (!ttsWarned) { ttsWarned = true; console.warn('⚠️  Không tạo được giọng đọc (cần Internet):', e?.message || e, '— trang lớp học sẽ dùng giọng của trình duyệt nếu có.'); }
    res.writeHead(502); res.end();
  }
}

// ---------------------------------------------------------------- kết nối TikTok LIVE
function userFrom(u = {}) {
  const avatar = u.avatarThumb?.urlList?.[0] || u.avatarMedium?.urlList?.[0] || u.profilePicture?.url?.[0] || u.profilePicture?.urls?.[0] || u.profilePictureUrl || '';
  const handle = u.displayId || u.uniqueId || '';
  return { id: String(u.id || u.userId || handle || ''), handle, name: u.nickname || handle, avatar };
}

async function connectLive(attempt = 0) {
  let lib;
  try { lib = await import('tiktok-live-connector'); }
  catch { console.error('❌ Chưa cài thư viện. Chạy: npm install'); return; }
  const { TikTokLiveConnection, WebcastEvent, ControlEvent } = lib;
  const conn = new TikTokLiveConnection(USERNAME, { enableExtendedGiftInfo: true });

  conn.on(WebcastEvent.MEMBER, (d) => onJoin(userFrom(d.user)));
  conn.on(WebcastEvent.CHAT, (d) => onChat(userFrom(d.user), d.content ?? d.comment ?? ''));
  conn.on(WebcastEvent.LIKE, (d) => onLike(userFrom(d.user), d.count ?? d.likeCount ?? 1));
  conn.on(WebcastEvent.GIFT, (d) => {
    const g = d.gift || d.extendedGiftInfo || {};
    const combo = g.combo ?? (g.type === 1);
    if (combo && !d.repeatEnd) return; // quà tặng liên tiếp: chỉ tính khi chuỗi kết thúc
    onGift(userFrom(d.user), {
      name: g.name || d.giftDetails?.giftName || 'quà',
      diamonds: g.diamondCount ?? d.giftDetails?.diamondCount ?? 1,
      count: d.repeatCount || 1,
      image: g.image?.urlList?.[0] || g.icon?.urlList?.[0] || d.giftDetails?.giftImage?.giftPictureUrl || '',
    });
  });
  // số người đang xem thật (total); ranks = người xem đang có mặt → giữ chỗ cho họ
  conn.on(WebcastEvent.ROOM_USER, (d) => {
    const n = Number(d.total ?? d.viewerCount);
    if (Number.isFinite(n) && n >= 0) { game.viewers = n; game.viewersKnown = true; }
    for (const r of [...(d.ranks || []), ...(d.topViewers || [])]) {
      const id = r?.user && userFrom(r.user).id; const u = id && game.users.get(id);
      if (u) u.lastSeen = now();
    }
    tidySeats();
    broadcastState();
  });
  conn.on(WebcastEvent.STREAM_END, () => {
    game.live.status = 'ended'; game.viewersKnown = false; broadcastState();
    console.log('📴 Live đã kết thúc. Sẽ tự kết nối lại khi bạn lên live lần nữa…');
    try { conn.disconnect(); } catch {}
    setTimeout(() => connectLive(0), 30000);
  });
  conn.on(ControlEvent.DISCONNECTED, () => {
    if (game.live.status === 'ended') return;
    game.live.status = 'reconnecting'; broadcastState();
    console.log('🔌 Mất kết nối, thử lại sau 10 giây…');
    setTimeout(() => connectLive(attempt + 1), 10000);
  });
  conn.on('error', (e) => console.warn('⚠️ ', e?.message || e));

  try {
    const state = await conn.connect();
    game.live.status = 'connected';
    console.log(`✅ Đã kết nối live của @${USERNAME} (room ${state?.roomId ?? '?'})`);
  } catch (e) {
    game.live.status = 'error';
    const wait = Math.min(60, 10 + attempt * 10);
    console.error(`❌ Không kết nối được @${USERNAME}: ${e?.message || e}\n   Bạn đã bật live chưa? Thử lại sau ${wait} giây…`);
    setTimeout(() => connectLive(attempt + 1), wait * 1000);
  }
  broadcastState();
}

// ---------------------------------------------------------------- người xem giả (chạy thử)
const DEMO_NAMES = ['Linh Kpop', 'Minh Anh', 'Tuấn TOPIK', 'Hà My', 'Bảo Ngọc', 'Quang Huy', 'Thu Trang', 'Đức Anh', 'Ngọc Hân', 'Phương Thảo', 'Gia Bảo', 'Khánh Vy', 'Hoàng Nam', 'Mai Chi', 'Thanh Tâm', 'Yến Nhi', 'Trọng Nghĩa', 'Diệu Linh', 'Văn Long', 'Kim Ngân', 'Hải Đăng', 'Tú Anh', 'Lan Hương', 'Nhật Minh', 'Bích Phương', 'Thảo Vy', 'Công Danh', 'Mỹ Duyên', 'Anh Thư', 'Đình Phúc', 'Hồng Nhung', 'Quốc Bảo', 'Như Ý', 'Xuân Mai', 'Phúc Lâm', 'Thùy Dung'];
const DEMO_CHAT = ['안녕하세요 cô ơi', 'Em mới học sơ cấp 2', 'Câu này khó quá 😵', 'Hay quá ạ', 'Em thi TOPIK tháng sau', '화이팅!', 'Cô giải thích lại được không ạ', 'Em ở Hà Nội', '감사합니다 ❤️', 'Ngữ pháp này em hay nhầm'];
const DEMO_GIFTS = [{ name: 'Hoa hồng', diamonds: 1 }, { name: 'Tim tay', diamonds: 5 }, { name: 'Bánh donut', diamonds: 30 }, { name: 'Mũ tốt nghiệp', diamonds: 99 }];
let demoCount = 0;
const rand = (n) => Math.floor(Math.random() * n);
function demoUser(k) { return { id: 'demo' + k, handle: 'demo' + k, name: DEMO_NAMES[k % DEMO_NAMES.length], avatar: '' }; }

function simulate(what) {
  const k = demoCount ? rand(demoCount) : 0;
  if (what === 'join' || !demoCount) { onJoin(demoUser(demoCount++)); return; }
  if (what === 'chat') onChat(demoUser(k), DEMO_CHAT[rand(DEMO_CHAT.length)]);
  if (what === 'gift') onGift(demoUser(k), DEMO_GIFTS[rand(DEMO_GIFTS.length)]);
  if (what === 'biggift') onGift(demoUser(k), DEMO_GIFTS[3]);
  if (what === 'like') onLike(demoUser(k), 15 + rand(40));
}

function startDemo() {
  const tick = () => {
    if (demoCount < 34 && Math.random() < 0.7) onJoin(demoUser(demoCount++));
    const q = currentQuestion();
    if (demoCount) {
      const u = demoUser(rand(demoCount));
      if (game.phase === 'question' && q && Math.random() < 0.85) {
        const choice = Math.random() < 0.6 ? q.answer : rand(q.options.length);
        onChat(u, String(choice + 1));
      } else if (Math.random() < 0.25) onChat(u, DEMO_CHAT[rand(DEMO_CHAT.length)]);
      if (Math.random() < 0.06) onGift(demoUser(rand(demoCount)), DEMO_GIFTS[rand(DEMO_GIFTS.length)]);
      if (Math.random() < 0.3) onLike(u, 5 + rand(30));
    }
    setTimeout(tick, 350 + rand(700));
  };
  tick();
}
