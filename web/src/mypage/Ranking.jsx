import { useEffect, useState } from 'react';
import { db } from '../shared/firebase.js';
import { Icon, Tile } from '../shared/icons.jsx';
import { chaseText, formatNumber, rankMembers, toMember } from './logic.js';

const openProfile = (m) => window.showGlobalUserProfile?.(m.uid, m.name); // user-profile-popup.js (navbar.js nạp)

export default function Ranking({ me }) {
  const [ranked, setRanked] = useState(null); // null = đang tải
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let stale = false;
    db().collection('users').get().then((snap) => {
      if (stale) return;
      setRanked(rankMembers(snap.docs.map((d) => toMember(d.id, d.data()))));
      window.confetti?.({ particleCount: 150, spread: 80, origin: { y: 0.5 }, disableForReducedMotion: true });
    }, () => { if (!stale) setFailed(true); });
    return () => { stale = true; };
  }, []);

  const mine = ranked?.find((m) => m.uid === me);
  return (
    <div className="lb">
      <div className="lb-head">
        <div className="lb-head-l">
          <Tile name="trophy" tone="amber" />
          <div><div className="lb-title-t">Bảng xếp hạng</div><div className="lb-sub">{ranked || failed ? 'Top 10 thành viên theo điểm EXP' : 'Đang tải…'}</div></div>
        </div>
        <span className="lb-chip"><Icon name="star" />10 phút học = 5 EXP</span>
      </div>
      {failed ? (
        <div className="lb-err"><Tile name="alert" tone="coral" size="lg" /><b>Không tải được bảng xếp hạng</b><span>Vui lòng kiểm tra kết nối mạng rồi thử lại.</span></div>
      ) : !ranked ? <Loading /> : (
        <>
          <div className="lb-podium">
            {[1, 0, 2].map((i) => (ranked[i] ? <Podium key={i} member={ranked[i]} /> : <div key={i} />))}
          </div>
          <div className="lb-rows">{ranked.slice(3, 10).map((m) => <Row key={m.uid} member={m} isMe={m.uid === me} top={Math.max(1, ranked[0].exp)} />)}</div>
          {mine && <Mine member={mine} chase={chaseText(ranked, mine)} />}
        </>
      )}
    </div>
  );
}

function Avatar({ member }) {
  return <span className="lb-av" style={{ background: `linear-gradient(135deg,${member.colors.join(',')})` }}>{member.initials}</span>;
}

function Podium({ member }) {
  return (
    <button className={`lb-pd r${member.rank}`} onClick={() => openProfile(member)}>
      {member.rank === 1 && <span className="lb-pd-crown"><Icon name="crown" /></span>}
      <div className="lb-pd-avwrap"><Avatar member={member} /><span className="lb-pd-rank">{member.rank}</span></div>
      <div className="lb-pd-name">{member.name}</div>
      <div className="lb-pd-lv">{member.level}</div>
      <div className="lb-pd-exp"><Icon name="star" />{formatNumber(member.exp)}</div>
      <div className="lb-pd-stk"><Icon name="flame" />{`${member.streak} ngày`}</div>
      <div className="lb-pd-base">{member.rank}</div>
    </button>
  );
}

function Score({ member }) {
  return (
    <div className="lb-right">
      <div className="lb-exp"><Icon name="star" />{formatNumber(member.exp)}</div>
      <div className="lb-stk"><Icon name="flame" />{`${member.streak} ngày`}</div>
    </div>
  );
}

function Row({ member, isMe, top }) {
  return (
    <button className={`lb-row${isMe ? ' me' : ''}`} onClick={() => openProfile(member)}>
      <span className="lb-no">{member.rank}</span>
      <Avatar member={member} />
      <div className="lb-main">
        <div className="lb-name"><span>{member.name}</span>{isMe && <em className="lb-you">Bạn</em>}</div>
        <div className="lb-meta">
          {`${member.level}${member.badges ? ` · ${Math.min(member.badges, 99)} huy hiệu` : ''}`}
          <span className="lb-bar"><i style={{ width: `${Math.round((member.exp / top) * 100)}%` }} /></span>
        </div>
      </div>
      <Score member={member} />
    </button>
  );
}

function Mine({ member, chase }) {
  return (
    <button className="lb-me" onClick={() => openProfile(member)}>
      <div className="lb-me-rank"><small>Hạng</small><b>{member.rank}</b></div>
      <Avatar member={member} />
      <div className="lb-main">
        <div className="t">{member.ownName || 'Bạn'}<span className="lb-me-lv">{` · ${member.level}`}</span></div>
        <div className="s">{chase}</div>
      </div>
      <Score member={member} />
    </button>
  );
}

function Loading() {
  const Block = (style) => <span className="lb-sk" style={style} />;
  return (
    <>
      <div className="lb-podium">{[180, 210, 160].map((height) => <Block key={height} height={height} borderRadius={18} />)}</div>
      <div className="lb-rows">
        {[0, 1, 2].map((i) => (
          <div key={i} className="lb-row">
            <Block width={28} height={28} /><Block width={42} height={42} borderRadius="50%" /><div className="lb-main"><Block width="45%" height={14} /></div>
          </div>
        ))}
      </div>
    </>
  );
}
