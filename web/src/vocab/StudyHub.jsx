import { Icon } from '../shared/icons.jsx';
import { countByStatus, STATUSES } from './logic.js';

// Ôn tập hôm nay (srs.js tự vẽ vào #studyHubCard) + thống kê ghi nhớ
export default function StudyHub({ words, filter, onFilter }) {
  const counts = countByStatus(words);
  const share = (n) => (words.length ? (n / words.length) * 100 : 0);
  return (
    <>
      <div id="deadlineStrip" className="dl-strip" style={{ display: 'none' }} />
      <div className="vh-card">
        <div id="studyHubCard" className="vh-today" style={{ display: 'none' }} />
        <div className="vh-mem">
          <div className="vh-mem-head">
            <div className="vh-mem-t"><Icon name="layers" /><span>Thống kê ghi nhớ</span><span className="vh-total"><b>{words.length}</b> từ</span></div>
            {filter !== null && <button className="vh-clear" onClick={() => onFilter(null)}>Hủy lọc ✕</button>}
          </div>
          <div className="vh-bar">
            {STATUSES.map((s, i) => <div key={s.cls} className={`prog-seg ${s.cls}`} style={{ width: `${share(counts[i])}%` }} />)}
          </div>
          <div className="vh-legend">
            {STATUSES.map((s, i) => (
              <button key={s.cls} className={`legend-item${filter === i ? ' filter-active' : ''}`} aria-pressed={filter === i} onClick={() => onFilter(filter === i ? null : i)}>
                <span className={`l-dot ${s.cls}`} /><span className="l-txt"><span className="l-lbl">{s.label}</span><b>{counts[i]}</b></span>
                <span className="l-pct">{words.length ? `${Math.round(share(counts[i]))}%` : ''}</span>
              </button>
            ))}
          </div>
          <div className="vh-hint">Bấm vào một mức để lọc danh sách từ bên dưới.</div>
        </div>
      </div>
    </>
  );
}
