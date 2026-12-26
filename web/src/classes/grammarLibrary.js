// Thư viện ngữ pháp dùng chung (grammar-library.js): { id, korean, vietnamese, level, content }
import { esc } from './grammarHtml.js';

const SIGNS = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ' };
const plain = (html) => String(html || '').replace(/<[^>]*>/g, ' ').replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (x) => SIGNS[x]).replace(/\s+/g, ' ').trim();
// key: thứ tự trong file, vì id có thể trùng
export const libraryRows = (library) => library.map((g, key) => { const text = plain(g.content); return { ...g, key, preview: text && `${text.slice(0, 85)}...`, title: `${g.korean || ''} ${g.vietnamese || ''}`.toLowerCase(), text: text.toLowerCase() }; });

export function searchLibrary(rows, { query, scope, level }) {
  const q = query.trim().toLowerCase();
  return rows.filter((g) => (!level || g.level === level) && (!q || (scope !== 'content' && g.title.includes(q)) || (scope !== 'title' && g.text.includes(q))));
}

// Mục thư viện → mục ngữ pháp của bài
export const fromLibrary = (g) => ({
  title: g.korean + (g.vietnamese ? ` - ${g.vietnamese}` : ''),
  libId: g.id,
  contentHtml: g.content?.trim() ? g.content : `<p><b>Cấu trúc:</b> ${esc(g.korean)}</p><p><b>Ý nghĩa:</b> ${esc(g.vietnamese)}</p>`
    + '<div class="h-example-box" style="margin:12px 0;padding:12px 16px;background:#f8fafc;border-left:4px solid #4f46e5;border-radius:8px;border:1px solid #e2e8f0;"><div style="font-weight:700;color:#4f46e5;font-size:0.85em;margin-bottom:6px;">💡 Ví dụ:</div><div style="line-height:1.6;">Nhập ví dụ cho học viên ở đây...</div></div>',
});
