import { useEffect, useRef, useState } from 'react';
import { userDoc } from '../shared/firebase.js';
import { Icon, Tile } from '../shared/icons.jsx';
import { MODES } from './logic.js';

const GAMES = [
  { id: 'tug', title: 'Kéo co trắc nghiệm', how: '10 câu, mỗi câu 10 giây. Ai chọn đúng nghĩa trước thì kéo được dây về phía mình.' },
  { id: 'ninja', title: 'Ninja phi tiêu', how: '15 từ rơi xuống. Ai gõ đúng trước thì phi tiêu phá từ và được 1 điểm.' },
];

export default function Lobby({ uid, setup, onChange, run }) {
  const code = useRef(null);
  const levels = window.DuelBot.LEVELS;
  const pickGame = (game) => { window.DuelTug.unlockAudio(); onChange({ game }); };

  return (
    <div>
      <section className="lx-banner duel">
        <div className="du-hero">
          <div>
            <span className="lx-eyebrow"><Icon name="bolt" />Đấu trường từ vựng</span>
            <h1>Thi Đấu 1-1</h1>
            <p>Kéo co trắc nghiệm hoặc Ninja phi tiêu — trả lời <b>đúng và nhanh</b> hơn đối thủ để giành chiến thắng!</p>
            <Stats uid={uid} />
          </div>
          <div className="du-hero-art"><Tile name="swords" tone="orange" size="a1" /><Tile name="trophy" tone="amber" size="a2" /></div>
        </div>
      </section>

      <section className="lx-card">
        <h2 className="du-h">Trò chơi</h2>
        <div className="du-games">
          {GAMES.map((g) => (
            <button key={g.id} className="du-game" aria-pressed={setup.game === g.id} onClick={() => pickGame(g.id)}>
              {g.id === 'tug' ? <TugArt /> : <NinjaArt />}
              <span className="du-game-text"><b>{g.title}</b><small>{g.how}</small></span>
            </button>
          ))}
        </div>

        <div className="du-options">
          {setup.game === 'ninja' && <Choice label="Cách gõ" options={MODES} value={setup.mode} onChange={(mode) => onChange({ mode })} />}
          <Choice
            label="Bộ từ vựng" value={setup.source} onChange={(source) => onChange({ source })}
            options={[{ id: 'topik', label: '300 từ TOPIK II' }, { id: 'mine', label: 'Sổ từ của tôi' }]}
          />
        </div>
      </section>

      <section className="lx-card">
        <h2 className="du-h">Đối thủ</h2>
        <ul className="du-rivals">
          <li>
            <Tile name="bolt" tone="orange" />
            <div className="du-rival"><b>Người ngẫu nhiên</b><small>Vào phòng đang chờ. Chưa có ai thì bạn đợi người tiếp theo.</small></div>
            <button className="lx-btn du-primary" onClick={() => run((s) => s.quickMatch(setup))}>Tìm đối thủ</button>
          </li>
          <li>
            <Tile name="sparkle" tone="violet" />
            <div className="du-rival">
              <b>Máy</b><small>{`Vào trận ngay. Thắng được +${levels[setup.level].exp[0]} EXP.`}</small>
              <Choice label="Mức của máy" hideLabel options={Object.entries(levels).map(([id, l]) => ({ id, label: l.name }))} value={setup.level} onChange={(level) => onChange({ level })} />
            </div>
            <button className="lx-btn" onClick={() => run((s) => s.playBot(setup, setup.level))}>Đấu với máy</button>
          </li>
          <li>
            <Tile name="home" tone="blue" />
            <div className="du-rival"><b>Bạn bè</b><small>Tạo phòng rồi gửi mã hoặc link mời.</small></div>
            <button className="lx-btn" onClick={() => run((s) => s.createRoom(setup))}>Tạo phòng</button>
          </li>
          <li>
            <form className="du-join" onSubmit={(e) => { e.preventDefault(); run((s) => s.joinRoom(code.current.value)); }}>
              <Tile name="key" tone="green" />
              <label htmlFor="duCodeInput"><b>Có mã phòng</b><small>Trò chơi và bộ từ theo người tạo phòng.</small></label>
              <input ref={code} id="duCodeInput" className="lx-input" maxLength={6} placeholder="VD: K7P2QX" autoComplete="off" autoCapitalize="characters" spellCheck="false" />
              <button className="lx-btn">Vào phòng</button>
            </form>
          </li>
        </ul>
        <p className="du-reward-note">Đấu với người: thắng +15, hoà +8, thua +3 EXP.</p>
      </section>
    </div>
  );
}

function Stats({ uid }) {
  const [stats, setStats] = useState(null);
  useEffect(() => {
    let stale = false;
    userDoc(uid).get().then((doc) => { if (!stale) setStats(doc.data() || {}); }, () => {});
    return () => { stale = true; };
  }, [uid]);
  const played = stats?.duelPlayed || 0;
  const wins = stats?.duelWins || 0;
  return (
    <div className="lx-bstats du-hero-stats">
      {stats && <><Stat label="Số trận" value={played} /><Stat label="Thắng" value={wins} /></>}
      {played > 0 && <Stat label="Tỉ lệ thắng" value={<>{Math.round((wins / played) * 100)}<small>%</small></>} />}
    </div>
  );
}

const Stat = ({ label, value }) => <div className="lx-bstat"><div className="lx-bstat-l">{label}</div><div className="lx-bstat-v">{value}</div></div>;

function Choice({ label, hideLabel, options, value, onChange }) {
  return (
    <div className="du-choice" role="group" aria-label={label}>
      {!hideLabel && <span className="du-choice-l">{label}</span>}
      <div className="lx-seg">
        {options.map((o) => <button key={o.id} type="button" className={o.id === value ? 'active' : ''} aria-pressed={o.id === value} onClick={() => onChange(o.id)}>{o.label}</button>)}
      </div>
    </div>
  );
}

// Hai hình nhỏ lấy từ cảnh trong trận. Phần chính nằm giữa (x 12–84) vì trên điện thoại hình bị cắt hai bên.
const TugArt = () => (
  <svg className="du-art" viewBox="-71 0 238 72" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <path fill="#bae6fd" d="M-80 0H176V72H-80Z" /><path d="M-80 44Q-30 32 20 44T110 42T176 40V72H-80Z" fill="#86efac" /><path d="M-80 60Q48 48 176 60V72H-80Z" fill="#4ade80" />
    <path d="M-80 37H176" stroke="#92400e" strokeWidth="2" /><path d="M48 40V64" stroke="#dc2626" strokeWidth="2.5" /><path d="M44 45 48 36 52 45Z" fill="#dc2626" />
    <circle cx="24" cy="22" r="5" fill="#1f2937" /><path d="M20 29H28L34 61H16Z" fill="#2563eb" /><circle cx="72" cy="22" r="5" fill="#1f2937" /><path d="M68 29H76L80 61H62Z" fill="#e11d48" />
  </svg>
);
const NinjaArt = () => (
  <svg className="du-art" viewBox="-71 0 238 72" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <path fill="#1e1b4b" d="M-80 0H176V72H-80Z" /><circle cx="76" cy="16" r="6" fill="#fde68a" /><path d="M-80 62-40 48-6 60 30 50 62 62 100 47 140 60 176 50V72H-80Z" fill="#0f172a" />
    <path transform="translate(28 12) scale(1.6)" d="M12 0 14.6 9.4 24 12 14.6 14.6 12 24 9.4 14.6 0 12 9.4 9.4Z" fill="#e2e8f0" /><circle cx="47.2" cy="31.2" r="3.4" fill="#1e1b4b" />
  </svg>
);
