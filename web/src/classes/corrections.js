// Dấu sửa bài kiểu Google Docs, gắn thẳng vào bài làm của học viên: chữ sai gạch đỏ, chữ thêm tô xanh, ghi chú tô vàng.
// Học viên xem lại đúng HTML này, nên tên lớp phải giữ nguyên.
const MARKS = '.doc-strike, .doc-insert, .doc-comment';
const markOf = (node) => (node.nodeType === 3 ? node.parentElement : node)?.closest(MARKS);
const mark = (tag, className, text) => { const e = document.createElement(tag); e.className = className; e.textContent = text; return e; };
const gap = () => document.createTextNode('\u00a0'); // để gõ tiếp thì chữ không dính vào dấu sửa

// Đặt các phần tử ngay sau node rồi đưa con trỏ ra sau chúng
function placeAfter(node, ...added) {
  node.after(...added);
  const range = document.createRange();
  range.setStartAfter(added.at(-1));
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
}

// Từng đoạn chữ trong vùng chọn, bỏ khoảng trắng hai đầu và chữ đã gạch
function pieces(range) {
  const top = range.commonAncestorContainer, nodes = [];
  if (top.nodeType === 3) nodes.push(top);
  else for (const walk = document.createTreeWalker(top, NodeFilter.SHOW_TEXT); walk.nextNode();) if (range.intersectsNode(walk.currentNode)) nodes.push(walk.currentNode);
  return nodes.flatMap((node) => {
    const start = node === range.startContainer ? range.startOffset : 0, end = node === range.endContainer ? range.endOffset : node.length;
    const text = node.data.slice(start, end), from = start + text.length - text.trimStart().length, to = start + text.trimEnd().length;
    return from < to && !node.parentElement.closest('.doc-strike, .doc-comment') ? [{ node, from, to }] : [];
  });
}

// Gạch từng đoạn riêng, nên chọn qua nhiều dòng vẫn giữ nguyên xuống dòng và chữ đậm
function strike(range) {
  return pieces(range).map(({ node, from, to }) => {
    const word = from ? node.splitText(from) : node;
    word.splitText(to - from);
    const del = mark('del', 'doc-strike', word.data);
    word.replaceWith(del);
    return del;
  }).at(-1);
}

// Chèn ở cuối vùng chọn; con trỏ đang nằm trong một dấu sửa thì chèn ra ngoài dấu đó
function insertAt(range, element) {
  const end = range.cloneRange();
  end.collapse(false);
  const inside = markOf(end.startContainer);
  const spot = document.createTextNode('');
  if (inside) inside.after(spot); else end.insertNode(spot);
  placeAfter(spot, gap(), element, gap());
}

// type: delete | replace | insert | comment | clear. Trả về false nếu không có gì để sửa
export function correct(type, range, text = '') {
  if (type === 'insert') insertAt(range, mark('ins', 'doc-insert', text));
  else if (type === 'comment') insertAt(range, mark('span', 'doc-comment', `💬 [GV: ${text}]`));
  else if (type === 'clear') return clear(range);
  else {
    const last = strike(range);
    if (!last) return false;
    placeAfter(last, gap(), ...(type === 'replace' ? [mark('ins', 'doc-insert', text), gap()] : []));
  }
  return true;
}

// Trả các chỗ đã sửa trong vùng chọn về chữ học viên viết: bỏ gạch, bỏ chữ giáo viên thêm và ghi chú
function clear(range) {
  const top = range.commonAncestorContainer, own = markOf(top);
  const found = own ? [own] : [...(top.querySelectorAll?.(MARKS) || [])].filter((m) => range.intersectsNode(m));
  found.forEach((m) => { if (m.matches('.doc-strike')) m.replaceWith(...m.childNodes); else m.remove(); });
  return found.length > 0;
}
