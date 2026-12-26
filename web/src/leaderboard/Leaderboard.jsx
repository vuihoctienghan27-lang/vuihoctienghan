import { useEffect, useMemo, useState } from 'react';
import { db, useUid } from '../shared/firebase.js';
import { useKeydown } from '../shared/useKeydown.js';
import { FILTERS, levelName, podiumOrder, rankUsers, toUser } from './logic.js';

const MEDALS = { 1: '🥇', 2: '🥈', 3: '🥉' };

export default function Leaderboard() {
  const me = useUid();
  const [users, setUsers] = useState(null); // null = đang tải
  const [failed, setFailed] = useState(false);
  const [filterId, setFilterId] = useState('exp');
  const [selected, setSelected] = useState(null);

  // Chờ biết trạng thái đăng nhập rồi mới tải; tải lại khi đổi tài khoản (giống bản cũ)
  useEffect(() => {
    if (me === undefined) return;
    let stale = false;
    setFailed(false);
    db().collection('users').get().then(
      (snap) => { if (!stale) setUsers(snap.docs.map((d) => toUser(d.id, d.data()))); },
      () => { if (!stale) setFailed(true); },
    );
    return () => { stale = true; };
  }, [me]);

  const ranked = useMemo(() => (users ? rankUsers(users, filterId) : []), [users, filterId]);
  const mine = ranked.find((u) => u.uid === me);
  const filter = FILTERS.find((f) => f.id === filterId);
  const valueOf = (u) => filter.format(filter.value(u));

  return (
    <>
      <TopNav signedOut={me === null} />
      <div className="page">
        <div className="hero">
          <h1>🏆 Bảng Xếp Hạng</h1>
          <p>Top học viên xuất sắc theo điểm EXP tích lũy</p>
        </div>

        {mine && <MyRank user={mine} />}

        <div className="filter-row">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              className={`filter-btn${f.id === filterId ? ' active' : ''}`}
              aria-pressed={f.id === filterId}
              onClick={() => setFilterId(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="lb-card">
          {failed ? (
            <div className="loading"><p className="load-error">Lỗi tải dữ liệu. Vui lòng thử lại.</p></div>
          ) : !users ? (
            <div className="loading"><div className="spinner" />Đang tải bảng xếp hạng...</div>
          ) : (
            <>
              {ranked.length > 0 && (
                <div className="podium">
                  {podiumOrder(ranked).map((u) => (
                    <PodiumItem key={u.uid} user={u} value={valueOf(u)} onOpen={setSelected} />
                  ))}
                </div>
              )}
              <div className="lb-list">
                {ranked.slice(3).map((u) => (
                  <Row key={u.uid} user={u} value={valueOf(u)} isMe={u.uid === me} onOpen={setSelected} />
                ))}
              </div>
            </>
          )}
        </div>
      </div>
      {selected && <ProfileModal user={selected} onClose={() => setSelected(null)} />}
    </>
  );
}

function TopNav({ signedOut }) {
  return (
    <nav className="nav">
      <div className="nav-inner">
        <a href="index.html" className="nav-logo">
          <img src="/assets/img/logo-navbar.png" alt="Vui Học Tiếng Hàn" />
        </a>
        <div className="nav-links">
          <a href="index.html" className="nav-btn">🏠 Trang chủ</a>
          <a href={signedOut ? 'index.html' : 'mypage.html'} className="nav-btn primary">
            {signedOut ? '🔑 Đăng nhập' : '👤 Trang cá nhân'}
          </a>
        </div>
      </div>
    </nav>
  );
}

function MyRank({ user }) {
  return (
    <div className="my-rank-banner">
      <div>
        <div className="rank-lbl">Hạng của bạn</div>
        <div className="rank-name">{user.name || 'Học viên'}</div>
        <div className="rank-level">{levelName(user.exp)}</div>
      </div>
      <div className="rank-right">
        <div className="rank-lbl">EXP</div>
        <div className="rank-exp">{`${user.exp} ⭐`}</div>
      </div>
      <div className="rank-mid">
        <div className="rank-lbl">Hạng</div>
        <div className="rank-num">{`#${user.rank}`}</div>
      </div>
    </div>
  );
}

function PodiumItem({ user, value, onOpen }) {
  return (
    <button className={`podium-item rank-${user.rank}`} onClick={() => onOpen(user)}>
      <div className="podium-avatar">{user.sticker}</div>
      <div className="podium-name">{user.name || 'Ẩn danh'}</div>
      <div className="podium-exp">{value}</div>
      <div className="podium-base">{MEDALS[user.rank]}</div>
    </button>
  );
}

function Row({ user, value, isMe, onOpen }) {
  return (
    <button className={`lb-row${isMe ? ' me' : ''}`} onClick={() => onOpen(user)}>
      <div className="lb-rank">{user.rank}</div>
      <div className="lb-avatar">{user.sticker}</div>
      <div className="lb-info">
        <div className="lb-name">
          {user.name || 'Ẩn danh'}
          {isMe && <span className="lb-you"> (Bạn)</span>}
        </div>
        <div className="lb-sub">{levelName(user.exp)}</div>
      </div>
      <div className="lb-exp">{value}</div>
      <div className="lb-streak">{`🔥${user.streak}`}</div>
    </button>
  );
}

function ProfileModal({ user, onClose }) {
  useKeydown((e) => { if (e.key === 'Escape') onClose(); });

  return (
    <div className="modal-bg" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-box" role="dialog" aria-modal="true" aria-label={user.name || 'Ẩn danh'}>
        <button className="modal-close" aria-label="Đóng" onClick={onClose}>×</button>
        <div className="modal-avatar">{user.sticker}</div>
        <div className="modal-name">{user.name || 'Ẩn danh'}</div>
        <div className="modal-level"><span className="level-badge">{levelName(user.exp)}</span></div>
        <div className="modal-stats">
          <Stat value={user.exp} label="⭐ EXP" color="#7c3aed" />
          <Stat value={user.streak} label="🔥 Chuỗi" color="#f59e0b" />
          <Stat value={user.minutes} label="⏱️ Phút học" color="#10b981" />
        </div>
      </div>
    </div>
  );
}

function Stat({ value, label, color }) {
  return (
    <div className="stat-box">
      <div className="stat-val" style={{ color }}>{value}</div>
      <div className="stat-lbl">{label}</div>
    </div>
  );
}
