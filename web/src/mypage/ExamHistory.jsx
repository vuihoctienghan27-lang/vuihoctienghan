import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { userDoc } from '../shared/firebase.js';
import { useKeydown } from '../shared/useKeydown.js';
import { Icon, Tile } from '../shared/icons.jsx';
import { attemptSummary, clock, duration, groupByDay, SKILLS, tier, toAttempt } from './logic.js';

// Cửa sổ 50 lần nộp bài gần nhất
export default function ExamHistory({ uid, onClose }) {
  const [attempts, setAttempts] = useState(null); // null = đang tải
  const [failed, setFailed] = useState(false);
  useKeydown((e) => { if (e.key === 'Escape') onClose(); });

  useEffect(() => {
    let stale = false;
    userDoc(uid).collection('examAttempts').orderBy('submittedAt', 'desc').limit(50).get().then(
      (snap) => { if (!stale) setAttempts(snap.docs.map((d) => toAttempt(d.id, d.data()))); },
      (e) => { console.error(e); if (!stale) setFailed(true); },
    );
    return () => { stale = true; };
  }, [uid]);

  const sub = failed ? 'Không tải được dữ liệu' : !attempts ? 'Đang tải…'
    : attempts.length ? `${attempts.length} lần nộp bài gần nhất · bấm vào một đề để xem lại` : 'Chưa có lần nộp bài nào';

  return createPortal(
    <div className="eh-bg" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="eh-box" role="dialog" aria-modal="true" aria-label="Lịch sử làm đề">
        <button className="eh-close" aria-label="Đóng" autoFocus onClick={onClose}>×</button>
        <div className="eh-head">
          <Tile name="exam" tone="blue" />
          <div className="eh-head-t"><div className="eh-title">Lịch sử làm đề</div><div className="eh-sub">{sub}</div></div>
        </div>
        {failed ? (
          <div className="eh-empty"><Tile name="alert" tone="coral" size="lg" /><b>Lỗi tải lịch sử làm đề</b><span>Vui lòng kiểm tra kết nối mạng rồi thử lại.</span></div>
        ) : !attempts ? (
          <div className="eh-body">{[0, 1, 2].map((i) => <Skeleton key={i} />)}</div>
        ) : attempts.length ? (
          <History attempts={attempts} />
        ) : (
          <div className="eh-empty">
            <Tile name="exam" tone="slate" size="lg" /><b>Bạn chưa làm đề thi nào</b><span>Làm thử một đề để theo dõi tiến bộ của bạn tại đây.</span>
            <a className="eh-btn" href="reading/home.html">Bắt đầu luyện đề <Icon name="arrow" /></a>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

function History({ attempts }) {
  const [filter, setFilter] = useState('all');
  const { average, best } = attemptSummary(attempts);
  const skills = Object.keys(SKILLS).filter((k) => attempts.some((a) => a.skill === k));
  const shown = attempts.filter((a) => filter === 'all' || a.skill === filter);
  const show = (p) => (p === null ? '—' : `${p}%`);
  return (
    <>
      <div className="eh-sum">
        <Sum icon="layers" tone="violet" value={attempts.length} label="lần nộp bài" />
        <Sum icon="target" tone="cyan" value={show(average)} label="đúng trung bình" />
        <Sum icon="trophy" tone="amber" value={show(best)} label="cao nhất" />
      </div>
      {skills.length > 1 && (
        <div className="eh-chips">
          {['all', ...skills].map((k) => (
            <button key={k} className={`eh-chip${k === filter ? ' on' : ''}`} aria-pressed={k === filter} onClick={() => setFilter(k)}>
              {k === 'all' ? 'Tất cả' : SKILLS[k].label}<span>{attempts.filter((a) => k === 'all' || a.skill === k).length}</span>
            </button>
          ))}
        </div>
      )}
      <div className="eh-body" key={filter}>
        {groupByDay(shown).map((g) => (
          <div key={g.items[0].id}><div className="eh-day">{g.day}</div>{g.items.map((a) => <Attempt key={a.id} attempt={a} />)}</div>
        ))}
      </div>
    </>
  );
}

function Attempt({ attempt: a }) {
  const skill = SKILLS[a.skill];
  return (
    <a className="eh-row" href={a.url}>
      <Tile name={skill.icon} tone={skill.tone} size="sm" />
      <div className="eh-main">
        <div className="eh-name">{a.name}</div>
        <div className="eh-meta">
          <span className={`eh-tag eh-${a.skill}`}>{skill.label}</span>
          <span><Icon name="clock" />{clock(a.at)}</span>
          <span><Icon name="hourglass" />{duration(a.seconds)}</span>
          {a.score > 0 && <span><Icon name="star" />{`${a.score} điểm`}</span>}
        </div>
      </div>
      <div className="eh-res">
        <div className={`eh-ring eh-${tier(a.percent)}`} style={{ '--p': a.percent || 0 }}><b>{a.percent === null ? '—' : `${a.percent}%`}</b></div>
        <div className="eh-res-t"><b>{`${a.correct}/${a.total}`}</b><span>câu đúng</span></div>
      </div>
      <span className="eh-go"><Icon name="arrow" /></span>
    </a>
  );
}

function Sum({ icon, tone, value, label }) {
  return <div className="eh-sum-i"><Tile name={icon} tone={tone} size="xs" /><div><b>{value}</b><span>{label}</span></div></div>;
}

function Skeleton() {
  return (
    <div className="eh-row eh-row-sk">
      <span className="eh-sk" style={{ width: 38, height: 38, borderRadius: 11 }} />
      <div style={{ flex: 1 }}><span className="eh-sk" style={{ width: '60%' }} /><span className="eh-sk" style={{ width: '35%', marginTop: 8 }} /></div>
      <span className="eh-sk" style={{ width: 52, height: 52, borderRadius: '50%' }} />
    </div>
  );
}
