import { useEffect, useEffectEvent, useRef, useState } from 'react';
import Menu from './Menu.jsx';
import { STATUSES } from './logic.js';

const PAGE = 200; // vẽ dần để danh sách vài nghìn từ không làm chậm trang

// onReorder có giá trị → cho kéo thả đổi thứ tự (SortableJS)
export default function WordGrid({ words, onReorder, onEdit, onMove, onDelete }) {
  const grid = useRef(null);
  const [limit, setLimit] = useState(PAGE);
  const shown = words.slice(0, limit);
  const sortable = !!onReorder && !!window.Sortable;

  const drop = useEffectEvent(({ from, item, oldIndex, newIndex }) => {
    if (oldIndex === newIndex) return;
    // Trả thẻ về chỗ cũ rồi để React vẽ thứ tự mới, nếu không hai bên cùng giữ một danh sách sẽ lệch nhau
    item.remove();
    from.insertBefore(item, from.children[oldIndex] || null);
    onReorder(oldIndex, newIndex);
  });
  useEffect(() => {
    if (!sortable) return undefined;
    const s = window.Sortable.create(grid.current, { handle: '.drag-handle', animation: 150, ghostClass: 'sortable-ghost', onEnd: (e) => drop(e) });
    return () => s.destroy();
  }, [sortable]);

  return (
    <>
      <div className="v-grid-2col" ref={grid}>
        {shown.map((w) => (
          <div key={w.id} className="v-card">
            {sortable && <DragIcon />}
            <button className={`v-status-dot ${STATUSES[w.status]?.cls}`} title="Chu kỳ: Mới → Đang học → Đang ôn → Thành thạo"
              aria-label={`Mức ghi nhớ: ${STATUSES[w.status]?.label}`} onClick={() => window.cycleWordStatus(w.id, w.status)} />
            <button className="v-open" onClick={() => window.openWordFlashcard(w.id)}><span className="v-word">{w.word}</span><span className="v-mean">{w.meaning}</span></button>
            {onDelete && (
              <div className="v-actions">
                <Menu className="btn-icon-flat v-more" label={`Tùy chọn cho ${w.word}`}
                  items={[{ label: 'Sửa nghĩa', onSelect: () => onEdit(w) }, ...(onMove ? [{ label: 'Chuyển Bài học', onSelect: () => onMove(w) }] : [])]}><DotsIcon /></Menu>
                <button className="btn-icon-flat" aria-label={`Xóa ${w.word}`} onClick={() => onDelete(w)}><TrashIcon /></button>
              </div>
            )}
          </div>
        ))}
      </div>
      {!words.length && <p className="vb-empty">Danh sách trống.</p>}
      {words.length > limit && <button className="btn-edit vb-more" onClick={() => setLimit(limit + PAGE)}>{`Xem thêm (còn ${words.length - limit} từ)`}</button>}
    </>
  );
}

const DragIcon = () => <svg className="drag-handle" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" /></svg>;
const DotsIcon = () => <svg width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="5" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="12" cy="19" r="1.5" /></svg>;
const TrashIcon = () => <svg width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></svg>;
