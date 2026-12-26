import { useEffect, useState } from 'react';
import { db } from '../shared/firebase.js';
import { Icon } from '../shared/icons.jsx';
import { initials } from './logic.js';

export default function Waiting({ uid, room, onInvite, onCancel, onBot }) {
  return (
    <div className="lx-card du-wait">
      <div className="du-radar" aria-hidden="true"><i /></div>
      <div className="du-wait-t">{room.open ? 'Đang tìm đối thủ…' : 'Đang chờ bạn bè vào phòng…'}</div>
      <div className="du-wait-s">{room.open ? 'Trận tự bắt đầu khi có người vào. Bạn cứ để mở trang này.' : 'Gửi mã phòng hoặc link mời cho bạn bè.'}</div>
      {!room.open && (
        <div className="du-roombox">
          <div className="du-code-l">Mã phòng</div>
          <div className="du-code" aria-label={room.id}>{[...room.id].map((c, i) => <span key={i}>{c}</span>)}</div>
          <div className="du-row du-center"><button className="lx-btn du-primary" onClick={() => copyLink(room.id)}><Icon name="link" />Sao chép link mời</button></div>
          <Friends uid={uid} onInvite={onInvite} />
        </div>
      )}
      <div className="du-actions">
        {room.open && <button className="lx-btn" onClick={onBot}>Đấu với máy luôn</button>}
        <button className="lx-btn lx-btn-soft" onClick={onCancel}>{room.open ? 'Ngừng tìm' : 'Huỷ phòng'}</button>
      </div>
    </div>
  );
}

async function copyLink(code) {
  const url = `${window.location.origin}${window.location.pathname}?room=${code}`;
  try {
    await navigator.clipboard.writeText(url);
    window.Swal.fire({ icon: 'success', title: 'Đã sao chép link mời', text: url, timer: 1800, showConfirmButton: false });
  } catch {
    window.Swal.fire('Link mời', url, 'info'); // trình duyệt không cho sao chép → để người dùng tự chép
  }
}

function Friends({ uid, onInvite }) {
  const [friends, setFriends] = useState(null); // null = đang tải hoặc lỗi
  useEffect(() => {
    let stale = false;
    db().collection('friendships').where('users', 'array-contains', uid).get().then((snap) => {
      if (stale) return;
      setFriends(snap.docs.flatMap((d) => {
        const { users = [], userNames } = d.data();
        const id = users.find((u) => u !== uid);
        return id ? [{ uid: id, name: userNames?.[id] || 'Bạn bè' }] : [];
      }));
    }, () => {});
    return () => { stale = true; };
  }, [uid]);

  return (
    <div className="du-invite">
      {friends?.length === 0 && <div className="du-nofriend">Chưa có bạn bè — hãy gửi link mời ở trên nhé.</div>}
      {friends?.length > 0 && (
        <><div className="du-label">Mời bạn bè</div><div className="du-friends">{friends.map((f) => <Friend key={f.uid} friend={f} onInvite={onInvite} />)}</div></>
      )}
    </div>
  );
}

function Friend({ friend, onInvite }) {
  const [sent, setSent] = useState(false);
  const send = async () => {
    setSent(true);
    try { await onInvite(friend.uid); } catch (e) { setSent(false); window.Swal.fire('Lỗi', e.message, 'error'); }
  };
  return (
    <div className="du-friend">
      <span className="du-friend-n"><span className="du-av">{initials(friend.name)}</span><span>{friend.name}</span></span>
      <button className="lx-btn lx-btn-sm" disabled={sent} onClick={send}><Icon name={sent ? 'check' : 'send'} />{sent ? 'Đã mời' : 'Mời'}</button>
    </div>
  );
}
