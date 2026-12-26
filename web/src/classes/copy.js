import { fail, tell } from '../vocab/Dialog.jsx';

// Dựng tạm ngoài màn hình rồi đọc innerText, để chữ lấy ra vẫn xuống dòng đúng
export function plainText(html) {
  const box = document.createElement('div');
  box.style.cssText = 'position:absolute;left:-9999px;width:800px';
  box.innerHTML = html;
  document.body.append(box);
  const text = box.innerText.trim();
  box.remove();
  return text;
}
export async function copyText(text, message) {
  try { await navigator.clipboard.writeText(text); tell('success', message); } catch (e) { fail(e); }
}
