// Đọc nội dung giáo viên dán vào: bài tập JSON, và ngữ pháp dạng JSON / Google Docs / chữ thường → từng mục { title, contentHtml }
import { esc, grammarHtml } from './grammarHtml.js';

// ── JSON từ Gemini ── hay có xuống dòng thật trong chuỗi, dấu phẩy thừa, \' và khối ```json
function fixStrings(text) {
  let out = '', inside = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inside && c === '\\') { out += c + (text[i + 1] ?? ''); i += 1; continue; }
    if (c === '"') inside = !inside;
    out += inside && c === '\n' ? '\\n' : inside && c === '\t' ? '\\t' : inside && c === '\r' ? '' : c;
  }
  return out;
}
// → dữ liệu, hoặc undefined nếu không có JSON đọc được
export function looseJson(text) {
  const s = String(text || '').replaceAll('\u00a0', ' ');
  const spans = [['[', ']'], ['{', '}']].map(([open, close]) => [s.indexOf(open), s.lastIndexOf(close)]).filter(([from, to]) => from >= 0 && to > from).sort((a, b) => a[0] - b[0]);
  for (const [from, to] of spans) {
    const raw = s.slice(from, to + 1), fixed = fixStrings(raw).replace(/\\+'+/g, "'").replace(/,\s*([\]}])/g, '$1');
    // lần cuối: thuộc tính HTML trong chuỗi dùng dấu " không có \
    for (const json of [raw, fixed, fixed.replace(/<[^>]+>/g, (tag) => tag.replace(/(\w+)\s*=\s*"([^"]*)"/g, "$1='$2'"))]) {
      try { return JSON.parse(json); } catch { /* thử cách sửa tiếp theo */ }
    }
  }
  return undefined;
}

const TYPES = ['mc', 'tf', 'fill', 'match', 'translate'];
// → { questions, skipped }: các câu dựng được thành đề, và số câu bỏ qua vì không rõ dạng
export function parseExercises(text) {
  const data = looseJson(text);
  const all = Array.isArray(data) ? data : [data?.quiz, data?.questions, data?.exercises].find(Array.isArray) || [];
  const questions = all.filter((q) => q && typeof q === 'object' && TYPES.includes(q.type || 'mc'));
  return { questions, skipped: all.length - questions.length };
}

function fromJson(text) {
  const data = looseJson(text);
  return (data === undefined ? [] : [data].flat()).filter((x) => x && typeof x === 'object' && (x.korean || x.title || x.meaning || x.content || x.rules))
    .map((x, i) => ({ title: x.title || x.korean || `Ngữ pháp ${i + 1}`, contentHtml: grammarHtml(x) }));
}

// ── Chữ thường, Google Docs ── tách theo dòng kẻ (---, <hr>), không có thì theo tiêu đề đánh số 1. 2. 3.
const NUMBER = '([0-9]{1,2}|[①-⑳]|[Ⅰ-Ⅻ])';
const HEADING = new RegExp(`^\\s*(?:(?:Ngữ\\s*pháp|Grammar|Mẫu\\s*câu|Cấu\\s*trúc|Bài|Mục|Phần)\\s*)?(?:\\[\\s*${NUMBER}\\s*\\]|\\(\\s*${NUMBER}\\s*\\)|【\\s*${NUMBER}\\s*】|${NUMBER})[.:)/\\-\\s—]`, 'i');
const RULE = /^\s*(?:-{3,}|={3,}|_{3,}|\*{3,}|#{3,}|[\u2014\u2015]{2,}|(?:–\s*){3,})\s*$/;
const EXAMPLE = /^\s*(?:Ví\s*dụ|VD|예문|예|Example)(?![\p{L}\p{N}])/iu;

const toNumber = (s) => parseInt(s, 10) || (s >= '①' && s <= '⑳' ? s.charCodeAt(0) - 0x245f : s.charCodeAt(0) - 0x215f);
export const isRule = (text) => RULE.test(text);
export function headingNumber(text) {
  const m = !EXAMPLE.test(text) && text.trim().match(HEADING);
  return m ? toNumber(m.slice(1).find(Boolean)) : null;
}

const textOf = (el) => el.textContent.trim();
const titleOf = (text) => text.split('\n')[0].slice(0, 100).trim();
const isDivider = (el) => el.tagName === 'HR' || isRule(el.textContent);
const looksBold = (el) => /^H[1-6]$/.test(el.tagName) || Boolean(el.querySelector('b,strong,h1,h2,h3,h4,h5,h6,font[size="5"],font[size="6"],font[size="7"]'))
  || /font-weight\s*:\s*(bold|[7-9]00)|font-size\s*:\s*([2-9]\dpx|1[89]px|1\.[2-9]em|[2-9]em)/i.test(el.getAttribute('style') || '');
const htmlOf = (els) => els.map((el) => el.outerHTML).join('');
const element = (tag, html = '') => { const e = document.createElement(tag); e.innerHTML = html; return e; };

// Các khối của bài dán. Chữ nằm ngoài khối (dòng đầu gõ tay, các dòng ngăn bằng <br>) gom thành đoạn <p>
const BLOCKS = 'address,article,blockquote,div,dl,figure,h1,h2,h3,h4,h5,h6,hr,iframe,ol,p,pre,section,table,ul';
function split(root) {
  const out = [];
  let line = null;
  for (const node of [...root.childNodes]) {
    if (node.nodeType === 1 && node.matches(BLOCKS)) { out.push(node); line = null; }
    else if (node.nodeType === 1 && node.querySelector(BLOCKS)) { out.push(...split(node)); line = null; } // Google Docs bọc cả bài trong một thẻ <b>
    else if (node.nodeName === 'BR') line = null;
    else if (line || node.textContent.trim() || node.nodeName === 'IMG') { if (!line) out.push(line = element('p')); line.append(node); }
  }
  return out;
}
function blocksOf(html, text) {
  const blocks = split(element('div', html || esc(text).replaceAll('\n', '<br>')));
  return blocks.length === 1 && blocks[0].children.length > 1 && blocks[0].matches('div,section,article') ? split(blocks[0]) : blocks;
}

function byDivider(blocks) {
  const groups = [[]];
  for (const el of blocks) {
    if (isDivider(el)) groups.push([]);
    else if (groups.at(-1).length || textOf(el) || el.querySelector('img,table,iframe')) groups.at(-1).push(el);
  }
  return groups.filter((g) => g.length).map((group) => {
    if (group[0].matches('[data-title]')) return { title: textOf(group[0]), contentHtml: htmlOf(group.slice(1)) };
    let title = '', best = 0;
    group.forEach((el, i) => {
      const text = textOf(el);
      const score = text ? (headingNumber(text) !== null) * 100 + looksBold(el) * 50 + /^H[1-4]$/.test(el.tagName) * 30 + (i === 0) * 20 + 1 : 0;
      if (score > best) { best = score; title = titleOf(text); }
    });
    return { title, contentHtml: htmlOf(group) };
  });
}

function byNumber(blocks) {
  const items = [];
  let next = 1;
  for (const el of blocks) {
    const text = textOf(el), n = text ? headingNumber(text) : null;
    if (n !== null && (looksBold(el) || n === 1 || n === next)) { items.push({ title: titleOf(text), contentHtml: '' }); next = n + 1; }
    else if (!items.length) { if (!text && el.tagName !== 'HR') continue; items.push({ title: titleOf(text), contentHtml: '' }); }
    items.at(-1).contentHtml += el.outerHTML;
  }
  return items;
}

// Chữ dán không có khối riêng cho từng dòng: tách lại theo dòng
function byLine(text) {
  const items = [];
  let fresh = true;
  for (const line of text.split('\n').map((l) => l.trim()).filter(Boolean)) {
    if (isRule(line)) { fresh = true; continue; }
    if (fresh || (headingNumber(line) !== null && (line.length < 80 || /[:-]/.test(line)))) items.push({ title: line.slice(0, 100), contentHtml: '' });
    items.at(-1).contentHtml += `<p>${esc(line)}</p>`;
    fresh = false;
  }
  return items;
}

// html, text = innerHTML và innerText của khung dán → [{ title, contentHtml }]
export function parseGrammar(html, text) {
  if (!text.trim() && !/<(img|table|iframe)\b/i.test(html)) return [];
  const json = fromJson(text);
  if (json.length) return json;
  const blocks = blocksOf(html, text);
  let items = blocks.some(isDivider) ? byDivider(blocks) : byNumber(blocks);
  if (items.length <= 1) { const lines = byLine(text); if (lines.length > items.length) items = lines; }
  return (items.length ? items : [{ title: '', contentHtml: html }]).map((x, i) => ({ ...x, title: x.title || `Ngữ pháp ${i + 1}` }));
}

// ── Bản tổng hợp ── các mục của bài nối bằng dòng kẻ. data-title giữ đúng tiêu đề khi tách lại; dòng kẻ cuối để bài chỉ có một mục không bị tách theo số ở bên trong
export const joinGrammar = (items) => items.map((g) => `<div data-title="1"><b>${esc(g.title)}</b></div><div>${g.contentHtml}</div><hr>`).join('') + (items.length ? '<p><br></p>' : '');
