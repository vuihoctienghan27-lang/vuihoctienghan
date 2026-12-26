// Hộp thoại SweetAlert2 của trang soạn; nội dung nhiều ô nhập thì vẽ bằng React
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';

const Swal = window.Swal;
const CANCEL = { showCancelButton: true, cancelButtonText: 'Hủy' };

export const alert = (titleText, text = '', icon = 'info') => Swal.fire({ titleText, text, icon });
export const fail = (error) => { console.error(error); return alert('Lỗi', error?.message || String(error), 'error'); };
export const toast = (titleText, icon = 'success') => Swal.fire({ toast: true, position: 'bottom-end', icon, titleText, timer: 1800, showConfirmButton: false });
export const success = (titleText) => Swal.fire({ icon: 'success', titleText, timer: 1800, showConfirmButton: false });
export const loading = (titleText = 'Đang xử lý…') => { Swal.fire({ titleText, allowOutsideClick: false, didOpen: () => Swal.showLoading() }); };
export const close = () => Swal.close();

function render(node) {
  const host = document.createElement('div');
  const root = createRoot(host);
  flushSync(() => root.render(node));
  return { host, unmount: () => root.unmount() };
}

// Hỏi có/không. body: chữ hoặc JSX
export async function ask({ title, body, icon = 'question', confirm, danger, cancel = 'Hủy' }) {
  const view = render(body);
  const result = await Swal.fire({
    ...CANCEL, titleText: title, html: view.host, icon, confirmButtonText: confirm, cancelButtonText: cancel, ...(danger && { confirmButtonColor: '#dc2626' }),
  });
  view.unmount();
  return result.isConfirmed;
}

// Lỗi nhập liệu: hiện ngay trong hộp thoại, không đóng
export class Invalid extends Error {}

// Hộp thoại có biểu mẫu. form.read (do Form gán) trả giá trị hoặc ném Invalid. → SweetAlertResult
export async function openForm({ title, width = 560, Form, ...options }, props = {}) {
  const form = { read: () => true };
  const view = render(<Form form={form} {...props} />);
  const result = await Swal.fire({
    ...CANCEL, titleText: title, width: `min(${width}px, 96vw)`, html: view.host, focusConfirm: false, ...options,
    didOpen: () => view.host.querySelector('[data-focus]')?.focus(),
    preConfirm: async () => {
      try { return await form.read(); } catch (error) {
        Swal.showValidationMessage(error instanceof Invalid ? error.message : `Lỗi: ${error.message}`);
        return false;
      }
    },
  });
  view.unmount();
  return result;
}

// Hỏi một dòng chữ. check(chữ) trả câu báo lỗi hoặc ''
export async function askText({ title, body, value = '', placeholder = '', confirm, check, danger }) {
  const view = body && render(body);
  const result = await Swal.fire({
    ...CANCEL, titleText: title, input: 'text', inputValue: value, inputPlaceholder: placeholder, confirmButtonText: confirm,
    ...(view && { html: view.host }), ...(danger && { icon: 'warning', confirmButtonColor: '#dc2626' }),
    preConfirm: (raw) => {
      const text = (raw || '').trim(), error = check(text);
      if (error) { Swal.showValidationMessage(error); return false; }
      return text;
    },
  });
  view?.unmount();
  return result.value;
}

// Chọn file JSON từ máy → { name, data }; null nếu bỏ qua hoặc file sai (đã báo)
export async function pickJson(isValid, wrong) {
  const file = await new Promise((resolve) => {
    const input = Object.assign(document.createElement('input'), { type: 'file', accept: 'application/json,.json' });
    input.onchange = () => resolve(input.files[0]);
    input.oncancel = () => resolve(null);
    input.click();
  });
  if (!file) return null;
  let data;
  try { data = JSON.parse(await file.text()); } catch { alert('File không hợp lệ', 'Không đọc được JSON.', 'error'); return null; }
  if (!data || !isValid(data)) { alert('Sai định dạng', wrong, 'error'); return null; }
  return { name: file.name, data };
}
