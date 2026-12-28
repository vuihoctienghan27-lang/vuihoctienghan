import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useKeydown } from '../shared/useKeydown.js';

// Nút mở menu. Menu gắn vào body vì thẻ có backdrop-filter sẽ nhốt phần tử position: fixed bên trong.
// items: [{ label, danger, onSelect }]
export default function Menu({ items, className, label, children }) {
  const button = useRef(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button ref={button} className={className} aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>{children}</button>
      {open && <Items items={items} anchor={button} onClose={() => setOpen(false)} />}
    </>
  );
}

function Items({ items, anchor, onClose }) {
  const box = useRef(null);
  useKeydown((e) => { if (e.key === 'Escape') { onClose(); anchor.current.focus(); } });

  useLayoutEffect(() => {
    const at = anchor.current.getBoundingClientRect();
    const { offsetWidth: w, offsetHeight: h, style } = box.current;
    style.left = `${Math.max(8, Math.min(at.right - w, window.innerWidth - w - 8))}px`;
    style.top = `${at.bottom + 4 + h > window.innerHeight - 8 ? at.top - h - 4 : at.bottom + 4}px`;
    box.current.querySelector('button').focus({ preventScroll: true });
  }, [anchor]);

  useEffect(() => {
    const outside = (e) => { if (!box.current.contains(e.target) && !anchor.current.contains(e.target)) onClose(); };
    document.addEventListener('pointerdown', outside);
    window.addEventListener('scroll', onClose, { once: true, capture: true }); // capture: cả khi cuộn bên trong hộp thoại
    return () => { document.removeEventListener('pointerdown', outside); window.removeEventListener('scroll', onClose, { capture: true }); };
  });

  return createPortal(
    <div ref={box} className="vb-menu" role="menu">
      {items.map((i) => (
        <button key={i.label} role="menuitem" className={`folder-menu-item${i.danger ? ' danger' : ''}`} onClick={() => { onClose(); i.onSelect(); }}>{i.label}</button>
      ))}
    </div>,
    document.body,
  );
}
