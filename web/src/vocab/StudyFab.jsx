import { useEffect, useRef, useState } from 'react';
import { GameDialog } from './dialogs.jsx';

const ITEMS = [
  { id: 'flashcard', icon: '🎴', label: 'Flashcard' },
  { id: 'match', icon: '🃏', label: 'Ghép thẻ từ vựng' },
  { id: 'dictation', icon: '🎧', label: 'Nghe viết' },
  { id: 'speaking', icon: '🎤', label: 'Luyện nói' },
  { id: 'games', icon: '🎮', label: 'Trò chơi' },
];

// Nút tròn mở flashcard và trò chơi (vocab-game.js, game-*.js)
export default function StudyFab() {
  const box = useRef(null);
  const [open, setOpen] = useState(false);
  const [games, setGames] = useState(false);
  const [hint, setHint] = useState(true);

  useEffect(() => {
    window.toggleFabMenu = () => setOpen(false); // vocab-game.js gọi mỗi khi bắt đầu học
    const outside = (e) => { if (!box.current.contains(e.target)) setOpen(false); };
    const timer = setTimeout(() => setHint(false), 11000);
    document.addEventListener('click', outside);
    return () => { clearTimeout(timer); document.removeEventListener('click', outside); };
  }, []);

  const start = (id) => {
    setOpen(false);
    if (id === 'games') setGames(true); else window.startStudy(id);
  };
  return (
    <div className={`fab-container${open ? ' open' : ''}`} ref={box}>
      <div className="tooltip-float" style={{ opacity: hint ? 1 : 0, transition: '0.5s' }}>Ấn vào đây để luyện tập 🎮</div>
      <button className="fab-btn" aria-label="Luyện tập" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? '✕' : '📖'}</button>
      <div className="fab-menu">
        {ITEMS.map((i) => (
          <button key={i.id} className="fab-item" tabIndex={open ? 0 : -1} onClick={() => start(i.id)}><span className="fab-item-label">{i.label}</span><span className="fab-item-btn">{i.icon}</span></button>
        ))}
      </div>
      {games && <GameDialog onClose={() => setGames(false)} />}
    </div>
  );
}
