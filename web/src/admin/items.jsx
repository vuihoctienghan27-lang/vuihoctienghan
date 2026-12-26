// Phần chung của các tab: nút đổi chỗ/xoá, nút ảnh, khung danh sách mục
import { addItem, editPicture, removeItem } from './actions.jsx';
import { swapped } from './logic.js';
import { editList } from './store.js';

export function Moves({ kind, i, last, onRemove }) {
  const move = (step) => () => editList(kind, (list) => swapped(list, i, i + step));
  return (
    <>
      <button className="btn ghost sm" title="Lên" disabled={i === 0} onClick={move(-1)}>↑</button>{' '}
      <button className="btn ghost sm" title="Xuống" disabled={last} onClick={move(1)}>↓</button>{' '}
      <button className="btn ghost sm danger" title="Xóa" onClick={onRemove}>✕</button>
    </>
  );
}

export function PictureButton({ kind, item, label, src, what = 'Ảnh minh họa' }) {
  const open = () => editPicture(kind, item, label);
  return src
    ? <button className="pic-btn has" title={`${what} — bấm để đổi`} onClick={open}><img src={src} alt="" /></button>
    : <button className="pic-btn" title={`${what} — bấm để thêm`} onClick={open}>🖼</button>;
}

export const Blank = ({ children }) => <div className="empty" style={{ padding: 30 }}><p>{children}</p></div>;

// name = "bài nghe"…; heading(item, i), tools(item, i), children(item, i, sửa)
export function ItemList({ kind, list, name, hint, blank, heading, tools, children }) {
  return (
    <>
      <div className="toolbar">
        <button className="btn primary" onClick={() => addItem(kind)}>{`＋ Thêm ${name}`}</button>
        <span className="grow" /><span className="hint">{hint}</span>
      </div>
      {list.map((item, i) => (
        <div key={item._k} className="panel" style={{ marginBottom: 12 }}>
          <div className="panel-h">
            <h2>{heading(item, i)}</h2>
            <span>{tools?.(item, i)}{' '}<Moves kind={kind} i={i} last={i === list.length - 1} onRemove={() => removeItem(kind, item._k, `Xóa ${name} này?`)} /></span>
          </div>
          <div className="panel-b" style={{ display: 'grid', gap: 10 }}>{children(item, i)}</div>
        </div>
      ))}
      {!list.length && <Blank>{blank || <>Chưa có {name}. Bấm <b>＋ Thêm {name}</b>, hoặc dùng nút <b>📖 Nhập Đọc · Văn hóa · Phát âm · Bài tập</b> ở trang giáo trình.</>}</Blank>}
    </>
  );
}
