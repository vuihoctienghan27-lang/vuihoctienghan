// Chuyển toàn bộ đề đọc (읽기) của website sang questions.json cho lớp live.
//
// Nguồn: public/reading/topik_i/topik*.html (câu 31–70) và public/reading/topik_ii/topik*.html (câu 1–50).
// Mỗi câu là một .question-block; đáp án đúng là .option có onclick="checkAnswer(this, true)".
//
// Cách dùng (chạy trong thư mục live-tiktok):
//   node tools/convert-reading.js                      → ghi questions.json (sao lưu bản cũ một lần sang questions.mau.json)
//   node tools/convert-reading.js --level 2            → chỉ TOPIK II  (--level 1 = chỉ TOPIK I)
//   node tools/convert-reading.js --exam 35,36         → chỉ các kỳ 35 và 36
//   node tools/convert-reading.js --out de-35.json     → ghi ra file khác
//   node tools/convert-reading.js --max-explain 400    → độ dài tối đa phần giải thích (mặc định 320 ký tự)
//
// Kết quả chia theo bộ đề thật: { "sets": [ { id, title, level, exam, questions: [câu 1 → câu 50] } ] }.
// TOPIK II đứng trước, rồi tới TOPIK I (câu 31–70); trên bảng điều khiển chọn bộ đề để chạy.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { parse, findAll, byClass, kids, hasClass, isEl, textOf } from '../lib/mini-dom.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const APP = path.resolve(HERE, '..');
const READING = path.resolve(APP, '..', 'reading');

// ------------------------------------------------------------------ tham số
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : def; };
const levelArg = opt('level', '');
const examArg = opt('exam', '');
const outFile = path.resolve(APP, opt('out', 'questions.json'));
const maxExplain = Number(opt('max-explain', 320));
const examFilter = examArg ? new Set(examArg.split(',').map((s) => s.trim())) : null;

const LEVELS = [
  { dir: 'topik_ii', name: 'TOPIK II', key: 'ii', n: '2' },
  { dir: 'topik_i', name: 'TOPIK I', key: 'i', n: '1' },
].filter((l) => !levelArg || l.n === levelArg || l.key === levelArg.toLowerCase());

// ------------------------------------------------------------------ HTML → chữ
// Giữ <u> và <b> (overlay hiển thị được hai thẻ này), xuống dòng ở <br>/khối, bỏ phần ẩn.
const BLOCK = new Set(['div', 'p', 'li', 'tr', 'ul', 'ol', 'table', 'thead', 'tbody', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6']);
const hidden = (n) => /display\s*:\s*none/i.test(n.attrs.style || '');

function rich(node) {
  let out = '';
  const walk = (n) => {
    if (n.tag === '#text') { out += n.text.replace(/\s+/g, ' '); return; } // xuống dòng trong mã nguồn ≠ xuống dòng thật
    if (!isEl(n) || hidden(n) || n.tag === 'script' || n.tag === 'style' || n.tag === 'button') return;
    if (n.tag === 'br') { out += '\n'; return; }
    if (n.tag === 'img') { return; }
    const underline = n.tag === 'u' || /text-decoration\s*:\s*underline/i.test(n.attrs.style || '');
    const bold = n.tag === 'b' || n.tag === 'strong';
    const block = BLOCK.has(n.tag);
    if (block) out += '\n';
    if (underline) out += '<u>'; else if (bold) out += '<b>';
    if (n.tag === 'td' || n.tag === 'th') {
      // ô bảng: nối các ô của một hàng bằng " | "
      const prev = n.parent.children.filter(isEl);
      if (prev.indexOf(n) > 0) out += ' | ';
    }
    n.children.forEach(walk);
    if (underline) out += '</u>'; else if (bold) out += '</b>';
    if (block) out += '\n';
  };
  if (Array.isArray(node)) node.forEach(walk); else walk(node);
  return tidy(out);
}

function tidy(s) {
  return s
    .replace(/<(u|b)>(\s*)<\/\1>/g, '$2')              // thẻ rỗng
    .split('\n')
    .map((l) => l.replace(/[ \t \r]+/g, ' ').trim())
    .join('\n')
    .replace(/<b>\s*\(\s*([㉠-㉣ㄱ-ㅎ가-힣])\s*\)\s*<\/b>/g, '<b>( $1 )</b>') // "( ㉠\n )" → "( ㉠ )"
    .replace(/\(\s*\n\s*/g, '( ')
    .replace(/\s*\n\s*\)/g, ' )')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

const plain = (n) => textOf(n).replace(/\s+/g, ' ').trim();
const stripNum = (s) => s.replace(/^\s*[①②③④⑤]\s*/, '').trim();

// ------------------------------------------------------------------ một câu hỏi
function questionText(block) {
  const qt = kids(block).find(byClass('question-text'));
  if (!qt) return '';
  // bỏ số câu và "(3점)"
  const parts = qt.children.filter((c) => !(hasClass(c, 'q-number') || (isEl(c) && /^\s*\(\s*\d+\s*점\s*\)\s*$/.test(plain(c)))));
  return rich(parts);
}

function blockPassage(block) {
  const pieces = kids(block).filter((k) =>
    !hasClass(k, 'question-text') && !hasClass(k, 'options') && !hasClass(k, 'action-area') && !hidden(k));
  return pieces.map((p) => rich(p)).filter(Boolean).join('\n');
}

function explanationOf(block) {
  const box = findAll(block, byClass('explain-box'))[0];
  if (!box) return '';
  // lấy chữ của các đoạn <p> (bỏ tiêu đề h4, phần "sai vì", bảng); câu "Tại sao chọn ③?" chỉ là tiêu đề
  const ps = findAll(box, (n) => n.tag === 'p' && !findAll(box, byClass('wrong-reason')).some((w) => w === n.parent));
  let s = (ps.length ? ps.map(plain).join(' ') : plain(box)).replace(/^🎯\s*Phân tích[^:]{0,30}:\s*/, '');
  s = s.replace(/^Tại sao (chọn|là)\s[^?]{0,40}\?\s*/i, '').trim();
  if (s.length > maxExplain) {
    const cut = s.slice(0, maxExplain);
    const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
    s = end > maxExplain * 0.5 ? cut.slice(0, end + 1) : cut.replace(/\s+\S*$/, '') + '…';
  }
  return s;
}

function translationOf(block) {
  const tc = findAll(block, byClass('trans-content'))[0];
  return tc ? plain(tc) : '';
}

function cleanInstruction(s) {
  return s.replace(/^※\s*/, '').replace(/^\[\s*\d+\s*[~～-]\s*\d+\s*\]\s*/, '').replace(/^\[\s*\d+\s*\]\s*/, '')
    .replace(/\s*\(\s*각\s*\d+\s*점\s*\)\s*$/, '').trim();
}

// ------------------------------------------------------------------ một đề
function convertExam(file, level, examNo) {
  const root = parse(fs.readFileSync(file, 'utf8'));
  const container = findAll(root, (n) => n.attrs.id === 'main-container')[0] || root;
  const out = [];
  const problems = [];
  let instruction = '';
  let shared = '';          // đoạn văn chung của nhóm câu, nằm ngoài các block
  let sharedUsed = false;

  const visit = (n) => {
    for (const k of kids(n)) {
      if (k.tag === 'script' || k.tag === 'style' || hidden(k)) continue;
      if (hasClass(k, 'header-wrapper') || hasClass(k, 'header')) continue;
      if (hasClass(k, 'instruction')) { instruction = cleanInstruction(rich(k)); shared = ''; sharedUsed = false; continue; }
      if (hasClass(k, 'question-block')) { out.push(convertBlock(k)); continue; }
      if (findAll(k, byClass('question-block')).length) { visit(k); continue; } // khối bọc ngoài
      // đoạn văn chung nằm giữa hướng dẫn và các câu
      const t = rich(k);
      if (t) { shared = sharedUsed ? t : (shared ? shared + '\n' + t : t); sharedUsed = false; }
    }
  };

  const convertBlock = (b) => {
    const num = Number((b.attrs.id || '').replace(/\D/g, '')) || out.length + 1;
    const opts = findAll(b, byClass('option'));
    const options = opts.map((o) => stripNum(rich(o.children)).replace(/\n+/g, ' '));
    const correct = opts.findIndex((o) => /checkAnswer\s*\(\s*this\s*,\s*true\s*\)/.test(o.attrs.onclick || ''));
    if (opts.length !== 4 || correct < 0 || opts.filter((o) => /true\s*\)/.test(o.attrs.onclick || '')).length !== 1) {
      problems.push(`câu ${num}: ${opts.length} lựa chọn, đáp án ${correct + 1}`);
    }
    let passage = blockPassage(b);
    if (!passage && shared) { passage = shared; sharedUsed = true; }
    else if (passage && shared && !passage.includes(shared.slice(0, 30))) { passage = shared + '\n' + passage; sharedUsed = true; }
    const question = questionText(b);
    if (!question && !passage) problems.push(`câu ${num}: không có đề bài`);
    return {
      id: `${level.key}-${examNo}-${String(num).padStart(2, '0')}`,
      section: `${level.name} 읽기 · 제${examNo}회`,
      level: level.name,
      exam: examNo,
      number: num,
      instruction,
      passage,
      question,
      options,
      answer: correct + 1,               // 1–4 (config.answerZeroBased = false)
      explanation: explanationOf(b),
      translation: translationOf(b),
    };
  };

  visit(container);
  return { questions: out, problems };
}

// ------------------------------------------------------------------ chạy
const sets = [];
let warn = 0;
for (const level of LEVELS) {
  const dir = path.join(READING, level.dir);
  const files = fs.readdirSync(dir)
    .filter((f) => /^topik\d+\.html$/.test(f))
    .map((f) => ({ f, no: Number(f.match(/\d+/)[0]) }))
    .filter(({ no }) => !examFilter || examFilter.has(String(no)))
    .sort((a, b) => a.no - b.no);
  for (const { f, no } of files) {
    const { questions, problems } = convertExam(path.join(dir, f), level, no);
    questions.sort((a, b) => a.number - b.number);
    sets.push({ id: `${level.key}-${no}`, title: `${level.name} 읽기 · 제${no}회`, level: level.name, exam: no, questions });
    console.log(`${level.name} 제${no}회: ${questions.length} câu${problems.length ? '  ⚠️ ' + problems.join('; ') : ''}`);
    warn += problems.length;
  }
}

const total = sets.reduce((n, x) => n + x.questions.length, 0);
if (!total) { console.error('Không có câu nào — kiểm tra --level / --exam.'); process.exit(1); }

const backup = path.join(APP, 'questions.mau.json');
if (outFile === path.join(APP, 'questions.json') && fs.existsSync(outFile) && !fs.existsSync(backup)) {
  fs.copyFileSync(outFile, backup);
  console.log('💾 Đã sao lưu bộ đề cũ sang questions.mau.json');
}
fs.writeFileSync(outFile, JSON.stringify({ sets }, null, 2) + '\n', 'utf8');
console.log(`✅ Ghi ${sets.length} bộ đề, ${total} câu vào ${path.relative(APP, outFile)}${warn ? ` (${warn} cảnh báo)` : ''}`);
