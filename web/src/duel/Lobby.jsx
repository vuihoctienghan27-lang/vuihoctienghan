import { useEffect, useRef, useState } from 'react';
import { userDoc } from '../shared/firebase.js';
import { Icon, Tile } from '../shared/icons.jsx';
import { MODES } from './logic.js';

const RULES = {
  tug: [['list', 'blue', '10 câu hỏi', 'Chọn nghĩa đúng · 10 giây'], ['bolt', 'orange', 'Đúng trước', 'người kia mất lượt'], ['users', 'coral', 'Kéo dây', 'ít điểm hơn bị kéo ngã']],
  ninja: [['list', 'violet', '15 từ rơi', 'cùng lúc cho cả 2 người'], ['bolt', 'orange', 'Gõ đúng trước', 'Ninja phi tiêu phá từ'], ['target', 'coral', 'Mỗi từ 1 điểm', 'chỉ người nhanh nhất']],
};
const REWARD = ['star', 'amber', 'Thắng +15 EXP', 'Hoà +8 · Thua +3'];
const LEVEL_KEY = 'duel_bot_level';

async function askLevel(game) {
  const L = window.DuelBot.LEVELS;
  const { isConfirmed, value } = await window.Swal.fire({
    title: 'Chơi với máy',
    html: `<div style="font-size:.92em;color:var(--text-sub,#64748b);margin-bottom:6px;">Trò: <b>${game === 'ninja' ? 'Ninja phi tiêu' : 'Kéo co trắc nghiệm'}</b> · chọn mức của máy</div>`
      + `<div style="font-size:.8em;color:#94a3b8;">Thắng máy: Dễ +${L.easy.exp[0]} · Vừa +${L.medium.exp[0]} · Khó +${L.hard.exp[0]} EXP</div>`,
    input: 'radio', inputOptions: { easy: 'Dễ', medium: 'Vừa', hard: 'Khó' }, inputValue: localStorage.getItem(LEVEL_KEY) || 'medium',
    showCancelButton: true, confirmButtonText: 'Bắt đầu', cancelButtonText: 'Huỷ', confirmButtonColor: '#7c3aed',
  });
  if (!isConfirmed || !value) return null;
  localStorage.setItem(LEVEL_KEY, value);
  return value;
}

export default function Lobby({ uid, setup, onChange, run }) {
  const code = useRef(null);
  const playBot = (s) => askLevel(setup.game).then((level) => {
    if (!level) return undefined;
    window.DuelTug.unlockAudio();
    return s.playBot(setup, level);
  });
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
          <div className="du-art"><Tile name="swords" tone="orange" size="a1" /><Tile name="trophy" tone="amber" size="a2" /></div>
        </div>
      </section>

      <div className="lx-card">
        <Section icon="swords" tone="coral" title="Chọn trò chơi" sub="Áp dụng khi bạn tạo phòng hoặc ghép ngẫu nhiên" />
        <div className="du-games">
          <Game active={setup.game === 'tug'} onClick={() => pickGame('tug')} icon={<Tile name="users" tone="blue" />} title="Kéo co trắc nghiệm" sub="10 câu · ai chọn đúng trước kéo dây về phía mình" />
          <Game active={setup.game === 'ninja'} onClick={() => pickGame('ninja')} icon={<Shuriken />} title="Ninja phi tiêu" sub="Từ rơi xuống · gõ đúng trước để phi tiêu phá từ" />
        </div>
        {setup.game === 'ninja' && (
          <div className="du-nmodes">
            <div className="du-label"><Icon name="key" />Chế độ gõ (chủ phòng chọn)</div>
            <div className="lx-seg">
              {MODES.map((m) => <button key={m.id} className={m.id === setup.mode ? 'active' : ''} aria-pressed={m.id === setup.mode} onClick={() => onChange({ mode: m.id })}>{m.label}</button>)}
            </div>
          </div>
        )}
      </div>

      <div className="lx-card">
        <Section icon="sparkle" tone="violet" title="Chọn chế độ" sub="Ghép ngẫu nhiên, đấu riêng với bạn bè hoặc luyện với máy" />
        <div className="du-modes">
          <Mode kind="bot" icon="sparkle" tone="violet" title="Chơi với máy" sub="Luyện ngay, không cần chờ người khác · 3 mức" onClick={() => run(playBot)} />
          <Mode kind="hot" icon="bolt" tone="orange" title="Ghép ngẫu nhiên" sub="Đấu ngay với người đang chờ trận" onClick={() => run((s) => s.quickMatch(setup))} live />
          <Mode kind="room" icon="home" tone="blue" title="Tạo phòng riêng" sub="Nhận mã phòng và mời bạn bè vào đấu" onClick={() => run((s) => s.createRoom(setup))} />
        </div>
      </div>

      <div className="lx-card">
        <div className="du-form">
          <form onSubmit={(e) => { e.preventDefault(); run((s) => s.joinRoom(code.current.value)); }}>
            <label className="du-label" htmlFor="duCodeInput"><Icon name="key" />Vào phòng bằng mã</label>
            <div className="du-row">
              <input ref={code} id="duCodeInput" className="lx-input" maxLength={6} placeholder="VD: K7P2QX" autoComplete="off" />
              <button className="lx-btn lx-btn-primary">Vào phòng</button>
            </div>
          </form>
          <div>
            <label className="du-label" htmlFor="duSource"><Icon name="book" />Bộ từ vựng (khi bạn tạo phòng)</label>
            <select id="duSource" className="lx-input" value={setup.source} onChange={(e) => onChange({ source: e.target.value })}>
              <option value="topik">TOPIK II — 300 từ thông dụng</option>
              <option value="mine">Sổ từ vựng của tôi</option>
            </select>
          </div>
        </div>
      </div>

      <div className="lx-card">
        <div className="du-rules">
          {[...RULES[setup.game], REWARD].map(([icon, tone, title, sub]) => (
            <div key={title} className="du-rule"><Tile name={icon} tone={tone} size="sm" /><div>{title}<small>{sub}</small></div></div>
          ))}
        </div>
      </div>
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

const Section = ({ icon, tone, title, sub }) => (
  <div className="lx-sec"><Tile name={icon} tone={tone} size="sm" /><div><div className="lx-sec-t">{title}</div><div className="lx-sec-s">{sub}</div></div></div>
);

const Game = ({ active, onClick, icon, title, sub }) => (
  <button className={`du-game${active ? ' active' : ''}`} aria-pressed={active} onClick={onClick}>{icon}<span><b>{title}</b><small>{sub}</small></span></button>
);

const Mode = ({ kind, icon, tone, title, sub, live, onClick }) => (
  <button className={`du-mode fill ${kind}`} onClick={onClick}>
    {live && <span className="du-live"><i />NHANH</span>}
    <Tile name={icon} tone={tone} />
    <div><div className="du-mode-t">{`${title} `}<Icon name="arrow" /></div><div className="du-mode-d">{sub}</div></div>
  </button>
);

const Shuriken = () => (
  <span className="du-ninja-ic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0 L14.6 9.4 L24 12 L14.6 14.6 L12 24 L9.4 14.6 L0 12 L9.4 9.4Z" fill="#e2e8f0" /><circle cx="12" cy="12" r="2.2" fill="#4c1d95" /></svg></span>
);
