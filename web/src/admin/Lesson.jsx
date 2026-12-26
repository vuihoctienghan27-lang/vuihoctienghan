// Khung soạn một bài: tên, giai đoạn, các tab và thanh lưu
import { closeLesson, deleteLesson, saveLesson } from './actions.jsx';
import Exercises from './Exercises.jsx';
import { Input, Select, StageOptions } from './fields.jsx';
import Grammar from './Grammar.jsx';
import { Dialogues, Listening, Passages, Pron } from './Scripts.jsx';
import { editLesson, set } from './store.js';
import Words from './Words.jsx';

const TABS = [
  ['words', '🔤 Từ vựng', Words], ['grammar', '📗 Ngữ pháp', Grammar], ['dialogues', '💬 Hội thoại', Dialogues], ['listening', '🎧 Nghe', Listening],
  ['reading', '📖 Đọc', Passages], ['culture', '🏮 Văn hóa', Passages], ['pron', '🗣 Phát âm', Pron], ['exercises', '📝 Bài tập', Exercises],
];

export default function Lesson({ cur, lesson, media, tab, dirty, saving, rev }) {
  const Tab = TABS.find(([kind]) => kind === tab)[2];
  const no = (cur.units || []).findIndex((u) => u.id === lesson.id) + 1;
  return (
    <>
      <div className="crumbs"><a role="button" tabIndex={0} onClick={closeLesson} onKeyDown={(e) => { if (e.key === 'Enter') closeLesson(); }}>{`${cur.icon || '📘'} ${cur.title}`}</a> <span>›</span> <span>{`Bài ${no}`}</span></div>
      <div className="editor-head">
        <Input label="Tên bài" value={lesson.title} onText={(title) => editLesson({ title })} />
        <Select label="Giai đoạn" value={lesson.stage} onText={(stage) => editLesson({ stage })}><StageOptions stages={cur.stages} /></Select>
        <div style={{ display: 'flex', gap: 6 }}>
          <a className="btn" href={`lesson.html?c=${encodeURIComponent(cur.id)}&l=${encodeURIComponent(lesson.id)}`} target="_blank" rel="noopener" title="Mở trang học của bài này (bản đã lưu)">👁 Xem</a>
          <button className="btn danger" onClick={() => deleteLesson(cur, lesson.id)}>🗑 Xóa bài</button>
        </div>
      </div>
      <div className="tabs">
        {TABS.map(([kind, label]) => (
          <button key={kind} className={`tab${kind === tab ? ' active' : ''}`} onClick={() => set({ tab: kind })}>{`${label} (${lesson[kind].length})`}</button>
        ))}
      </div>
      <div className="tab-b"><Tab key={`${tab}${rev}`} kind={tab} list={lesson[tab]} media={media} /></div>
      <div className="savebar">
        <span className={`status${dirty ? ' dirty' : ''}`}>{dirty ? '● Có thay đổi chưa lưu' : `Đã lưu · phiên bản ${lesson.version}`}</span>
        <button className="btn" onClick={closeLesson}>← Danh sách bài</button>
        <button className="btn primary" disabled={saving} onClick={() => saveLesson(cur)}>{saving ? 'Đang lưu…' : '💾 Lưu bài'}</button>
      </div>
    </>
  );
}
