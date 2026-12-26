import { useEffect, useEffectEvent, useState } from 'react';
import { createPortal } from 'react-dom';
import './richEditor.css';

// Cửa sổ lớn chứa khung soạn thảo. tabs: [[tên, nhãn]]. onEscape: việc cần làm khi bấm Esc, nếu khác với đóng cửa sổ
export default function EditorWindow({ badge, name, folder, tabs, tab, onTab, onClose, onEscape = onClose, footer, children }) {
  const [windowed, setWindowed] = useState(false);
  // Bắt phím Esc trước SweetAlert2 và hộp thoại nằm dưới: đang có hộp hỏi hay bảng màu thì chỉ đóng cái đó
  const onKey = useEffectEvent((e) => {
    if (e.key !== 'Escape' || e.isComposing || window.Swal.isVisible()) return;
    e.stopImmediatePropagation();
    const colors = document.querySelector('.gfm-color-popover');
    if (colors) colors.remove(); else onEscape();
  });
  useEffect(() => {
    const listener = (e) => onKey(e);
    document.addEventListener('keydown', listener, true);
    return () => document.removeEventListener('keydown', listener, true);
  }, []);
  return createPortal(
    <div className="rich-modal" role="dialog" aria-modal="true" aria-label={`${badge}: ${name}`}>
      <div className={`gfm-container${windowed ? ' is-windowed' : ''}`}>
        <div className="gfm-header">
          <div className="gfm-title-area"><span className="gfm-badge">{badge}</span><b className="gfm-name">{name}</b><span className="gfm-folder">📁 {folder}</span></div>
          {tabs && <div className="gfm-tabs">{tabs.map(([key, label]) => <button key={key} className={`gfm-tab-btn${tab === key ? ' active' : ''}`} onClick={() => onTab(key)}>{label}</button>)}</div>}
          <div className="gfm-window">
            <button className="gfm-tool-btn gfm-resize" title="Phóng to / Thu nhỏ" aria-label="Phóng to / Thu nhỏ" onClick={() => setWindowed(!windowed)}>{windowed ? '🗖' : '⛶'}</button>
            <button className="gfm-tool-btn gfm-close" title="Đóng" aria-label="Đóng" onClick={onClose}>×</button>
          </div>
        </div>
        {children}
        <div className="gfm-footer">{footer}</div>
      </div>
    </div>,
    document.body,
  );
}

// Hỏi trước khi đóng cửa sổ còn nội dung chưa lưu
export async function leave(changed, onClose) {
  if (changed) {
    const { isConfirmed } = await window.Swal.fire({ title: 'Đóng mà không lưu?', text: 'Nội dung chưa lưu sẽ bị mất!', icon: 'warning', showCancelButton: true, confirmButtonColor: '#ef4444', confirmButtonText: 'Đóng', cancelButtonText: 'Ở lại' });
    if (!isConfirmed) return;
  }
  onClose();
}
