import { openNotes } from './links.js';

// Nút tròn góc trái, dùng ở trang lớp học và sổ từ. CSS: .floating-key-btn trong vocab.css (cả hai trang đều nạp)
export const KeyButton = ({ onClick }) => <button className="floating-key-btn" aria-label="Nhập Key Code bài học" onClick={onClick}><span className="key-icon">🔑</span><span className="key-tooltip">Nhập Key Code bài học</span></button>;
// low: không có nút chìa khoá bên dưới
export const NotesButton = ({ folder, lesson, low }) => <button className="floating-note-btn" style={low ? { bottom: 26 } : undefined} aria-label="Sổ tay nháp bài học" onClick={() => openNotes(folder, lesson)}><span className="note-icon">📖</span><span className="note-tooltip">📖 Sổ tay nháp bài học</span></button>;
