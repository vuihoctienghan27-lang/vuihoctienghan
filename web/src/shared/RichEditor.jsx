import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import './richEditor.css';

const GROUPS = [
  [['bold', 'In đậm', <b>B</b>], ['italic', 'In nghiêng', <i>I</i>], ['underline', 'Gạch chân', <u>U</u>], ['strikeThrough', 'Gạch ngang', <s>S</s>]],
  [['justifyLeft', 'Căn trái', '⇤'], ['justifyCenter', 'Căn giữa', '≡'], ['justifyRight', 'Căn phải', '⇥']],
  [['insertUnorderedList', 'Danh sách •', '•≡'], ['insertOrderedList', 'Danh sách số', '1≡']],
  [['undo', 'Hoàn tác', '↶'], ['redo', 'Làm lại', '↷'], ['removeFormat', 'Xóa định dạng', 'Tx']],
];
const FONTS = ["'Pretendard', sans-serif", "'Nanum Gothic', sans-serif", "'Nanum Myeongjo', serif", 'Inter, sans-serif', 'Roboto, sans-serif', 'Arial, sans-serif', "'Times New Roman', serif", "'Courier New', monospace"];
const SIZES = [['13px', '13px - Nhỏ'], ['15px', '15px'], ['16px', '16px - Chuẩn'], ['18px', '18px - Vừa'], ['20px', '20px - Lớn'], ['24px', '24px - Tiêu đề']];
const COLORS = [['#dc2626', 'Đỏ'], ['#2563eb', 'Xanh'], ['#16a34a', 'Xanh lá'], ['#7c3aed', 'Tím'], ['#0f172a', 'Đen']];
const MARKS = [['#fef08a', 'Vàng nhạt'], ['#bae6fd', 'Xanh nhạt'], ['#bbf7d0', 'Xanh lá nhạt'], ['#fbcfe8', 'Hồng nhạt']];
const keepFocus = (e) => e.preventDefault(); // bấm nút không làm mất vùng chữ đang chọn

// Khung soạn thảo có thanh công cụ. ref trỏ thẳng tới vùng gõ: đọc innerHTML / innerText khi cần lưu.
// React không quản phần chữ bên trong; html chỉ dùng lúc mở.
// tools(vùngĐangChọn): hàng nút riêng đặt trên thanh công cụ; vùngĐangChọn() trả về Range trong khung, null nếu chưa bấm vào khung. children: phần đặt dưới vùng gõ.
export default function RichEditor({ ref, html, onChange = () => {}, onPaste, badge, placeholder, hidden, tools, children }) {
  const area = useRef(null), example = useRef(null), range = useRef(null);
  const [more, setMore] = useState(false);
  useImperativeHandle(ref, () => area.current, []);

  useEffect(() => { area.current.innerHTML = html; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Ô ví dụ (lesson-notes.js): bấm để chèn, ấn giữ để chọn màu
  useEffect(() => { window.setupHorizontalExampleTool?.({ btn: example.current, getEditor: () => area.current, getSavedRange: () => range.current, defaultBadge: badge }); }, [badge]);
  useEffect(() => { window.updateAllTelexUI?.(); }, []);

  const keepRange = () => {
    const sel = window.getSelection();
    if (sel.rangeCount && area.current.contains(sel.anchorNode)) range.current = sel.getRangeAt(0).cloneRange();
  };
  const getRange = () => { keepRange(); return range.current && area.current.contains(range.current.commonAncestorContainer) ? range.current : null; };
  const run = (command, value = null) => {
    area.current.focus();
    if (range.current) { const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(range.current); }
    document.execCommand(command, false, value);
    keepRange();
  };
  const setSize = (size) => {
    run('fontSize', '7');
    area.current.querySelectorAll('font[size="7"]').forEach((f) => { f.removeAttribute('size'); f.style.fontSize = size; });
    onChange();
  };
  const tool = ([command, title, label]) => <button key={command} type="button" className="gfm-tool-btn" title={title} aria-label={title} onMouseDown={keepFocus} onClick={() => run(command)}>{label}</button>;
  return (
    <div className="gfm-editor-col" hidden={hidden}>
      {tools?.(getRange)}
      <div className="gfm-toolbar">
        {GROUPS.map((group) => <div key={group[0][0]} className="gfm-tool-group">{group.map(tool)}</div>)}
        <button type="button" className={`gfm-more${more ? ' active' : ''}`} title="Font, Màu sắc, Kích thước chữ" aria-expanded={more} onMouseDown={keepFocus} onClick={() => setMore(!more)}>🎨 Định dạng ▾</button>
        <button type="button" className="gfm-tool-btn gfm-example" ref={example} title="Bấm: Chèn ô ví dụ | Ấn giữ: Chọn màu ô">💡 Ô ví dụ <span className="gfm-color-dot-indicator" /> ▾</button>
        <button type="button" className="gfm-tool-btn gfm-telex-toggle-btn" onMouseDown={keepFocus} onClick={() => window.toggleWebTelex()} title="Bộ gõ Telex tích hợp: khi bật, để EVKey ở chữ E rồi bấm Alt để đổi giữa tiếng Hàn (가) và tiếng Việt (A)"><span className="telex-status-icon">🇻🇳</span> <span className="telex-status-text">Telex: BẬT</span></button>
      </div>
      {more && (
        <div className="gfm-panel">
          <label className="gfm-tool-group">Font: <select className="gfm-select" defaultValue={FONTS[0]} onChange={(e) => run('fontName', e.target.value)}>{FONTS.map((f) => <option key={f} value={f}>{f.split(',')[0].replaceAll("'", '')}</option>)}</select></label>
          <label className="gfm-tool-group">Cỡ: <select className="gfm-select" defaultValue="16px" onChange={(e) => setSize(e.target.value)}>{SIZES.map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select></label>
          <div className="gfm-tool-group">Chữ: <input type="color" aria-label="Chọn màu chữ" defaultValue="#0f172a" onInput={(e) => run('foreColor', e.target.value)} />
            {COLORS.map(([c, name]) => <button key={c} type="button" className="gfm-tool-btn" title={name} aria-label={`Chữ ${name}`} style={{ color: c }} onMouseDown={keepFocus} onClick={() => run('foreColor', c)}>A</button>)}
          </div>
          <div className="gfm-tool-group">Nền: <input type="color" aria-label="Chọn màu nền" defaultValue="#fef08a" onInput={(e) => run('hiliteColor', e.target.value)} />
            {MARKS.map(([c, name]) => <button key={c} type="button" className="gfm-mark" title={name} aria-label={`Nền ${name}`} style={{ background: c }} onMouseDown={keepFocus} onClick={() => run('hiliteColor', c)} />)}
            <button type="button" className="gfm-tool-btn" title="Xóa nền" aria-label="Xóa nền" onMouseDown={keepFocus} onClick={() => run('hiliteColor', 'transparent')}>✕</button>
          </div>
          <div className="gfm-tool-group">{tool(['insertHorizontalRule', 'Đường kẻ ngang', '―'])}</div>
          <button type="button" className="gfm-panel-close" onClick={() => setMore(false)}>✕ Đóng</button>
        </div>
      )}
      <div className={`gfm-editor-scroll-wrap${children ? ' has-more' : ''}`}>
        <div ref={area} className="gfm-editor-content" contentEditable suppressContentEditableWarning placeholder={placeholder}
          onInput={onChange} onPaste={onPaste} onKeyUp={keepRange} onMouseUp={keepRange} onTouchEnd={keepRange} onBlur={keepRange} />
        {children}
      </div>
    </div>
  );
}
