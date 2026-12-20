// Bộ phân tích HTML tối giản (không cần thư viện) — đủ dùng cho các trang đề của website.
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const RAW = new Set(['script', 'style', 'textarea']);
// Thẻ tự đóng khi gặp thẻ cùng loại/thẻ cha đóng (HTML viết thiếu thẻ đóng)
const AUTO_CLOSE = { li: ['li'], p: ['p', 'div', 'ul', 'ol', 'table', 'h1', 'h2', 'h3', 'h4'], tr: ['tr'], td: ['td', 'th', 'tr'], th: ['td', 'th', 'tr'], option: ['option'] };

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', middot: '·', hellip: '…', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', times: '×', rarr: '→', larr: '←', bull: '•' };
export function decode(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
    return ENT[e.toLowerCase()] ?? m;
  });
}

function parseAttrs(s) {
  const attrs = {};
  const re = /([^\s=\/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
  let m;
  while ((m = re.exec(s))) attrs[m[1].toLowerCase()] = decode(m[2] ?? m[3] ?? m[4] ?? '');
  return attrs;
}

export function parse(html) {
  const root = { tag: '#root', attrs: {}, children: [], parent: null };
  let cur = root;
  const re = /<!--[\s\S]*?-->|<!\w[^>]*>|<\/([a-zA-Z0-9]+)\s*>|<([a-zA-Z][a-zA-Z0-9]*)((?:\s+[^\s=>\/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>/g;
  let last = 0, m;
  const text = (t) => { if (t) cur.children.push({ tag: '#text', text: decode(t), parent: cur }); };
  while ((m = re.exec(html))) {
    text(html.slice(last, m.index));
    last = re.lastIndex;
    if (m[1]) { // thẻ đóng
      const tag = m[1].toLowerCase();
      let n = cur;
      while (n && n.tag !== tag) n = n.parent;
      if (n && n.parent) cur = n.parent; // bỏ qua thẻ đóng lạc
    } else if (m[2]) {
      const tag = m[2].toLowerCase();
      const closers = Object.entries(AUTO_CLOSE);
      for (const [t, triggers] of closers) if (cur.tag === t && triggers.includes(tag)) cur = cur.parent;
      const el = { tag, attrs: parseAttrs(m[3] || ''), children: [], parent: cur };
      cur.children.push(el);
      if (RAW.has(tag)) {
        const end = html.toLowerCase().indexOf(`</${tag}`, last);
        const stop = end < 0 ? html.length : end;
        el.children.push({ tag: '#text', text: html.slice(last, stop), parent: el });
        re.lastIndex = last = stop;
      } else if (!VOID.has(tag) && !m[4]) cur = el;
    }
  }
  text(html.slice(last));
  return root;
}

export const isEl = (n) => n && n.tag && n.tag[0] !== '#';
export const hasClass = (n, c) => isEl(n) && (' ' + (n.attrs.class || '') + ' ').includes(' ' + c + ' ');
export const kids = (n) => n.children.filter(isEl);

export function findAll(n, pred, out = []) {
  for (const c of n.children || []) {
    if (isEl(c)) { if (pred(c)) out.push(c); findAll(c, pred, out); }
  }
  return out;
}
export const find = (n, pred) => findAll(n, pred)[0];
export const byClass = (c) => (n) => hasClass(n, c);

export function textOf(n) {
  if (n.tag === '#text') return n.text;
  if (!isEl(n) && n.tag !== '#root') return '';
  if (n.tag === 'script' || n.tag === 'style') return '';
  return n.children.map(textOf).join('');
}
