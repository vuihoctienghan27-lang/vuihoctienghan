import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Tile } from '../shared/icons.jsx';
import { toGame, toLevel, toMode } from './logic.js';
import { createSession } from './session.js';
import Lobby from './Lobby.jsx';
import Waiting from './Waiting.jsx';

const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key, value) => { try { localStorage.setItem(key, value); } catch { /* không lưu được thì thôi */ } };

export default function Duel() {
  const [user, setUser] = useState(undefined); // undefined = chưa biết, null = chưa đăng nhập
  const [view, setView] = useState({ screen: 'lobby', room: null });
  const [setup, setSetup] = useState({ game: toGame(read('duel_game')), mode: toMode(read('duel_ninja_mode')), level: toLevel(read('duel_bot_level')), source: 'topik' });
  const session = useRef(null);
  const busy = useRef(false);

  useEffect(() => window.auth.onAuthStateChanged(setUser), []);

  const uid = user?.uid;
  useEffect(() => {
    if (!uid) return undefined;
    const name = user.displayName || user.email?.split('@')[0] || 'Bạn';
    session.current = createSession({ me: user, name, show: (next) => flushSync(() => setView(next)) });
    const code = new URLSearchParams(window.location.search).get('room');
    if (code) session.current.joinRoom(code);
    return () => session.current.close();
  }, [uid]); // eslint-disable-line react-hooks/exhaustive-deps

  // Sang màn hình khác thì về đầu trang (không làm khi phòng chờ chỉ cập nhật dữ liệu)
  useLayoutEffect(() => { window.scrollTo(0, 0); }, [view.screen]);

  const change = (part) => {
    setSetup((old) => ({ ...old, ...part }));
    if (part.game) write('duel_game', part.game);
    if (part.mode) write('duel_ninja_mode', part.mode);
    if (part.level) write('duel_bot_level', part.level);
  };

  // Bấm đúp trên điện thoại dễ tạo hai phòng → làm xong việc này mới nhận việc khác.
  // Trình duyệt chỉ cho phát nhạc sau một thao tác của người dùng → mở khoá âm thanh ngay khi bấm.
  const run = async (action) => {
    window.DuelTug.unlockAudio();
    if (busy.current) return;
    busy.current = true;
    try { await action(session.current); } finally { busy.current = false; }
  };

  // Bảng kết quả do duel-tug.js, duel-ninja.js vẽ, hai nút trong đó gọi window.Duel
  useEffect(() => {
    window.Duel = {
      toLobby: () => session.current.toLobby(),
      rematch: () => run((s) => {
        const { game, ninjaMode } = s.currentRoom();
        const next = { ...setup, game, mode: ninjaMode || setup.mode };
        change({ game: next.game, mode: next.mode });
        return s.rematch(next);
      }),
    };
  });

  const hide = (screen) => (user && view.screen === screen ? '' : 'du-hide');
  return (
    <div className="du-page lx">
      <div className="lx-glass lx-in">
        {user === null && (
          <div className="lx-card"><div className="lx-empty"><Tile name="lock" tone="navy" size="lg" /><b>Bạn chưa đăng nhập</b><span>Vui lòng đăng nhập để thi đấu từ vựng.</span></div></div>
        )}
        {user && view.screen === 'lobby' && <Lobby uid={uid} setup={setup} onChange={change} run={run} />}
        {user && view.screen === 'waiting' && (
          <Waiting
            key={view.room.id} uid={uid} room={view.room} onInvite={(id) => session.current.invite(id)} onCancel={() => session.current.toLobby()}
            onBot={() => run((s) => { s.toLobby(); return s.playBot(setup, setup.level); })} />
        )}
        {/* Ba khung để trống cho duel-ninja.js và duel-tug.js tự vẽ */}
        <div id="duNinja" className={hide('duNinja')} />
        <div id="duTug" className={hide('duTug')} />
        <div id="duResult" className={hide('duResult')} />
      </div>
    </div>
  );
}
