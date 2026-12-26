// Lọc HTML do người khác gửi (bài làm của học viên) trước khi gắn vào trang của giáo viên:
// chỉ giữ thẻ trình bày; bỏ mã lệnh, khung nhúng, sự kiện on… và link lạ.
const KEEP = new Set(('a abbr audio b big blockquote br button caption center code col colgroup dd del div dl dt em figcaption figure font h1 h2 h3 h4 h5 h6 hr i img input ins kbd label li mark ol p pre '
  + 's small source span strike strong sub sup table tbody td textarea tfoot th thead tr tt u ul video').split(' '));
const DROP = new Set('script style template noscript iframe object embed svg math link meta base title xmp plaintext noembed noframes frame frameset'.split(' '));
const URL_OK = /^(https?:|data:image\/(png|jpe?g|gif|webp);|\/(?!\/)|[^:/?#]+([/?#]|$))/i;
const ATTRS = new Set('class style title alt width height align valign color face size colspan rowspan start type value placeholder controls disabled checked readonly dir lang'.split(' '));

export function cleanHtml(html) {
  const { body } = new DOMParser().parseFromString(String(html || ''), 'text/html'); // tài liệu tách rời: không chạy mã, không tải ảnh
  for (const el of [...body.querySelectorAll('*')]) {
    const tag = el.localName;
    if (DROP.has(tag) || el.namespaceURI !== 'http://www.w3.org/1999/xhtml') { el.remove(); continue; }
    if (!KEEP.has(tag)) { el.replaceWith(...el.childNodes); continue; }
    for (const { name, value } of [...el.attributes]) {
      const link = name === 'href' || name === 'src';
      if (!(link ? URL_OK.test(value.trim()) : ATTRS.has(name) || name.startsWith('data-'))) el.removeAttribute(name);
    }
  }
  return body.innerHTML;
}
