import { useRef } from 'react';
import { createPortal } from 'react-dom';
import { useKeydown } from '../shared/useKeydown.js';

export function Dialog({ title, badge, width = 440, className = '', onClose, children }) {
  const overlay = useRef(null);
  // Đang mở menu hoặc hộp thoại khác bên trên thì Esc chỉ đóng cái trên cùng
  useKeydown((e) => { if (e.key === 'Escape' && !document.querySelector('.vb-menu') && [...document.querySelectorAll('.vb-overlay')].at(-1) === overlay.current) onClose(); });
  return createPortal(
    <div ref={overlay} className="modal-overlay vb-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`modal-box vb-dialog ${className}`} style={{ maxWidth: width }} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-header"><h3 className="modal-title">{badge && <span className="grammar-index-badge">{badge}</span>}{title}</h3><button className="close-btn" aria-label="Đóng" onClick={onClose}>×</button></div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

// Thông báo và hỏi nhanh bằng SweetAlert2. titleText/text: tên thư mục, từ vựng luôn hiện như chữ thường, không chạy như HTML
const swal = (options) => window.Swal.fire({ confirmButtonColor: '#3b82f6', cancelButtonText: 'Hủy', ...options });

export const tell = (icon, titleText, text) => swal({ icon, titleText, text, ...(icon === 'success' && { timer: 1800, showConfirmButton: false }) });
export const fail = (e) => { console.warn('[Sổ từ]', e); return tell('error', 'Lỗi', e.message); };

export async function ask(titleText, value = '', confirmButtonText = 'Lưu') {
  const { value: answer } = await swal({ titleText, input: 'text', inputValue: value, showCancelButton: true, confirmButtonText });
  return (answer || '').trim();
}

export async function confirmDelete(titleText, text) {
  const { isConfirmed } = await swal({ titleText, text, icon: 'warning', showCancelButton: true, confirmButtonColor: '#ef4444', confirmButtonText: 'Xóa' });
  return isConfirmed;
}
