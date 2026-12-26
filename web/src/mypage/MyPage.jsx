import { useState } from 'react';
import { Icon, Tile } from '../shared/icons.jsx';
import { dayKey } from '../shared/dates.js';
import { calcExp } from '../shared/level.js';
import { examSummary, expProgress } from './logic.js';
import { useProfile } from './useProfile.js';
import Profile from './Profile.jsx';
import ExamHistory from './ExamHistory.jsx';
import Ranking from './Ranking.jsx';

const TABS = [
  { id: 'info', icon: 'user', tone: 'blue', label: 'Thông tin', sub: 'Hồ sơ cá nhân' },
  { id: 'progress', icon: 'chart', tone: 'violet', label: 'Tiến trình', sub: 'Báo cáo & thành tích' },
  { id: 'vocab', icon: 'book', tone: 'orange', label: 'Sổ từ vựng', sub: 'Mở trang riêng', href: 'vocab.html' },
  { id: 'rank', icon: 'trophy', tone: 'amber', label: 'Xếp hạng', sub: 'Bảng thành viên' },
];

export default function MyPage() {
  const { user, data, dob, ready } = useProfile();
  const [tab, setTab] = useState('progress');
  const [history, setHistory] = useState(false);

  return (
    <>
      <div className="wrapper">
        <Banner user={user} data={data} />
        <div className="tabs-2x2">
          {TABS.map((t) => <TabButton key={t.id} tab={t} active={t.id === tab} onSelect={() => setTab(t.id)} />)}
        </div>
        <div className={`tab-content${tab === 'info' ? ' active' : ''}`}>
          <div className="profile-card">{user && ready && <Profile user={user} data={{ ...data, dob }} />}</div>
        </div>
        {/* Luôn giữ trong trang: weekly-report.js và badges.js tự vẽ vào hai ô bên trong */}
        <div id="tab-progress" className={`tab-content${tab === 'progress' ? ' active' : ''}`}>
          <Progress stats={data?.stats} onHistory={() => setHistory(true)} />
        </div>
        {tab === 'rank' && (
          <div className="tab-content active">
            <div className="profile-card rank-card"><Ranking me={user?.uid} /></div>
          </div>
        )}
      </div>
      {history && user && <ExamHistory uid={user.uid} onClose={() => setHistory(false)} />}
    </>
  );
}

function Banner({ user, data }) {
  const exp = data ? calcExp(data) : 0;
  const { level, percent, hint } = expProgress(exp);
  return (
    <div className="blue-banner">
      <div className="banner-left">
        <div className="greeting-small">Xin chào,</div>
        <h2>{data ? data.fullName || 'Học viên' : 'Đang tải...'}</h2>
        <p>{user ? user.email : 'Đang tải dữ liệu...'}</p>
        <div className="banner-level">
          <span className="banner-level-icon">{level.icon}</span>
          <span className="banner-level-name">{level.name}</span>
        </div>
      </div>
      <div className="banner-right">
        <Stat label="Chuỗi" value={data?.streakDays || 0} icon="🔥" color="#fde047" />
        <Stat label="Hôm nay" value={data?.dailyStudyData?.[dayKey()] || 0} icon="⏱️" color="#a7f3d0" />
        <Stat label="EXP" value={exp} icon="⭐" color="#c084fc" />
      </div>
      <div className="banner-exp">
        <div className="banner-exp-bar"><div className="banner-exp-fill" style={{ width: `${data ? percent : 0}%` }} /></div>
        <div className="banner-exp-hint">{data ? hint : 'Đang tải...'}</div>
      </div>
    </div>
  );
}

function Stat({ label, value, icon, color }) {
  return (
    <div className="stat-box">
      <div className="stat-label">{label}</div>
      <div className="stat-val" style={{ color }}>{`${value} `}<span>{icon}</span></div>
    </div>
  );
}

function TabButton({ tab, active, onSelect }) {
  const content = (
    <>
      <Tile name={tab.icon} tone={tab.tone} size="sm" />
      <span className="tab-txt"><span className="tab-lbl">{tab.label}</span><span className="tab-sub">{tab.sub}</span></span>
      {tab.href && <span className="tab-ext"><Icon name="external" /></span>}
    </>
  );
  if (tab.href) return <a className="tab-btn-flat" href={tab.href}>{content}</a>;
  return <button className={`tab-btn-flat${active ? ' active' : ''}`} aria-pressed={active} onClick={onSelect}>{content}</button>;
}

function Progress({ stats, onHistory }) {
  const s = examSummary(stats);
  return (
    <>
      <div id="weeklyReportBox" style={{ display: 'none' }} />
      <div className="ach-box">
        <div className="ach-head">
          <Heading icon="exam" tone="blue" title="Kết quả luyện thi" sub="Tổng hợp từ các đề thi bạn đã làm" />
          <button className="ach-link" onClick={onHistory}>Lịch sử đề thi <Icon name="arrow" /></button>
        </div>
        <div className="ach-kpis">
          <Kpi icon="trophy" tone="amber" label="Điểm cao nhất"><div className="ach-kpi-v c-blue"><span>{s.best}</span><small>/100</small></div></Kpi>
          <Kpi icon="chart" tone="green" label="Điểm trung bình"><div className="ach-kpi-v c-green"><span>{s.average}</span><small>/100</small></div></Kpi>
          <Kpi icon="target" tone="cyan" label="Độ chính xác"><div className="ach-ring" style={{ '--p': s.accuracy }}><b>{`${s.accuracy}%`}</b></div></Kpi>
        </div>
        <div className="ach-mini-row">
          <button className="ach-mini ach-mini-link" onClick={onHistory} title="Xem lịch sử các đề thi đã làm">
            <Mini icon="layers" tone="violet" value={s.exams} label="đề đã làm" />
          </button>
          <div className="ach-mini"><Mini icon="list" tone="slate" value={s.questions} label="câu đã làm" /></div>
          <div className="ach-mini"><Mini icon="checkCircle" tone="green" value={s.correct} label="câu đúng" /></div>
        </div>
      </div>
      <div className="ach-box">
        <div className="ach-head">
          <Heading icon="book" tone="orange" title="Vốn từ vựng" sub="Số từ bạn đã lưu vào sổ từ vựng" />
          <a className="ach-link" href="vocab.html?tab=folders">Mở sổ từ vựng <Icon name="arrow" /></a>
        </div>
        <a className="ach-vocab" href="vocab.html?tab=folders" title="Mở sổ từ vựng (thư mục)">
          <div className="ach-vocab-l">
            <div className="ach-vocab-num"><span>{s.vocab}</span><small>từ</small></div>
            <div className="ach-vocab-text">đã tích lũy · ôn tập đều đặn để ghi nhớ lâu hơn</div>
          </div>
        </a>
      </div>
      <div id="badgeBox" style={{ display: 'none' }} />
    </>
  );
}

function Heading({ icon, tone, title, sub }) {
  return (
    <div className="ach-head-l">
      <Tile name={icon} tone={tone} />
      <div><div className="ach-title">{title}</div><div className="ach-sub">{sub}</div></div>
    </div>
  );
}

function Kpi({ icon, tone, label, children }) {
  return (
    <div className="ach-kpi">
      <div className="ach-kpi-top"><Tile name={icon} tone={tone} size="sm" /><span className="ach-kpi-l">{label}</span></div>
      {children}
    </div>
  );
}

function Mini({ icon, tone, value, label }) {
  return (
    <>
      <Tile name={icon} tone={tone} size="xs" />
      <div><span className="ach-mini-num">{value}</span><span className="ach-mini-lbl">{label}</span></div>
    </>
  );
}
