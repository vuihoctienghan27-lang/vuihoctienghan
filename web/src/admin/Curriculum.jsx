// Trang một giáo trình: thông tin, các nút nhập/xuất và danh sách bài theo giai đoạn
import {
  assignClasses, createLesson, createStage, deleteCurriculum, deleteLesson, deleteStage, editCurriculum, exportCurriculum,
  importExtra, importListening, importPictures, moveLesson, openLesson, renameStage,
} from './actions.jsx';
import { ClassBadge } from './Admin.jsx';
import { classesOf, groupedUnits, LEVELS, totals } from './logic.js';

export default function Curriculum({ cur, folders }) {
  const { lessons, words, grammar } = totals(cur);
  const classes = classesOf(folders, cur.id);
  return (
    <>
      <div className="cur-head">
        <span className="ic">{cur.icon || '📘'}</span>
        <div style={{ minWidth: 0 }}>
          <h1>{cur.title}</h1>
          <div><span className="badge">{LEVELS[cur.level] || ''}</span> <ClassBadge n={classes.length} />{classes.length > 0 && <> <span className="hint">{classes.map((f) => f.name || f.id).join(', ')}</span></>}</div>
          {cur.description && <p className="desc">{cur.description}</p>}
          <div className="stats">
            <span>{`📄 ${lessons} bài`}</span><span>{`🔤 ${words} từ vựng`}</span><span>{`📗 ${grammar} ngữ pháp`}</span>
            {cur.source?.folderName && <span>{`⭐ Chuyển từ lớp “${cur.source.folderName}”`}</span>}
          </div>
        </div>
        <div className="actions">
          <button className="btn primary" onClick={() => assignClasses(cur)} title="Chọn lớp và các bài học viên được học">👥 Gán cho lớp</button>
          <button className="btn" onClick={() => editCurriculum(cur)}>✎ Thông tin</button>
          <button className="btn" onClick={() => importPictures(cur)} title="Nhập file ảnh minh họa (tranh từ vựng, tranh hội thoại)">🖼 Nhập ảnh</button>
          <button className="btn" onClick={() => importListening(cur)} title="Nhập file bài nghe (lời thoại + câu hỏi) vào các bài đã có">🎧 Nhập bài nghe</button>
          <button className="btn" onClick={() => importExtra(cur)} title="Nhập file Đọc · Văn hóa · Phát âm · Bài tập vào các bài đã có">📖 Nhập Đọc · Văn hóa · Phát âm · Bài tập</button>
          <button className="btn" onClick={() => exportCurriculum(cur)}>⬇ Xuất JSON</button>
          <button className="btn danger" onClick={() => deleteCurriculum(cur)}>🗑 Xóa</button>
        </div>
      </div>
      <div className="panel-b" style={{ borderTop: '1px solid var(--border)' }}>
        <div className="toolbar">
          <button className="btn primary" onClick={() => createLesson(cur)}>＋ Bài học</button>
          <button className="btn" onClick={() => createStage(cur)}>＋ Giai đoạn</button>
          <span className="grow" />
          <span className="hint">Bấm vào một bài để soạn từ vựng & ngữ pháp.</span>
        </div>
        {groupedUnits(cur).map(({ stage, items }) => (
          <div key={stage} className="stage">
            <StageHead cur={cur} stage={stage} />
            {items.map((item) => <LessonRow key={item.unit.id} cur={cur} {...item} last={item.idx === lessons - 1} />)}
            {!items.length && <div className="hint" style={{ padding: '6px 4px' }}>Chưa có bài nào.</div>}
          </div>
        ))}
      </div>
    </>
  );
}

function StageHead({ cur, stage }) {
  if (!stage) return cur.stages?.length > 0 && <div className="stage-h"><h3>Chưa phân giai đoạn</h3><div className="line" /></div>;
  return (
    <div className="stage-h">
      <h3>{stage}</h3><div className="line" />
      <button className="btn ghost sm" title="Thêm bài vào giai đoạn này" onClick={() => createLesson(cur, stage)}>＋ Bài</button>
      <button className="btn ghost sm" title="Đổi tên" onClick={() => renameStage(cur, stage)}>✎</button>
      <button className="btn ghost sm danger" title="Xóa giai đoạn" onClick={() => deleteStage(cur, stage)}>🗑</button>
    </div>
  );
}

function LessonRow({ cur, unit, idx, no, last }) {
  const parts = [`${unit.wordCount || 0} từ`, `${unit.grammarCount || 0} NP`, unit.dialogueCount && `${unit.dialogueCount} HT`, unit.listeningCount && `${unit.listeningCount} nghe`];
  return (
    <div className="lesson-row" onClick={() => openLesson(cur.id, unit.id)}>
      <span className="n">{no}</span><span className="t">{unit.title}</span><span className="c">{parts.filter(Boolean).join(' · ')}</span>
      <span className="ops" onClick={(e) => e.stopPropagation()}>
        <button className="btn ghost sm" title="Lên" disabled={idx === 0} onClick={() => moveLesson(cur, idx, -1)}>↑</button>
        <button className="btn ghost sm" title="Xuống" disabled={last} onClick={() => moveLesson(cur, idx, 1)}>↓</button>
        <button className="btn ghost sm danger" title="Xóa bài" onClick={() => deleteLesson(cur, unit.id)}>🗑</button>
      </span>
    </div>
  );
}
