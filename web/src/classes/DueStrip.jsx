import { dueStatus, dueText, searchOf } from './logic.js';

// Dải "Bài tập cần làm" của học viên, dùng ở trang lớp học và sổ từ. onOpen: chuyển ngay trong trang lớp học, không có thì mở trang đó
export default function DueStrip({ items, onOpen }) {
  if (!items.length) return null;
  return (
    <div className="dl-strip">
      <div className="dl-strip-title">📌 Bài tập cần làm ({items.length})</div>
      {items.slice(0, 5).map((x) => {
        const status = dueStatus(x, Date.now());
        const open = { folderId: x.folder.id, lesson: x.lesson, tab: 'exercise' };
        return (
          <a key={`${x.folder.id}/${x.lesson}`} className={`dl-strip-item dl-${status.tone}`} href={`classes.html${searchOf(open)}`}
            onClick={(e) => { if (!onOpen || e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); onOpen(open); }}>
            <span><b>{x.lesson}</b> <span className="cl-muted">· {x.folder.name}</span></span>
            <span className="dl-strip-due">{status.text} · {dueText(x.due)}</span>
          </a>
        );
      })}
    </div>
  );
}
