/* Kệ sách Tiếng Hàn tổng hợp (Quyển 1 … 6) ở mục Giáo trình. Khung chung: seoul-shelf.js; dữ liệu: tonghop-books.js.
   Giáo trình trên hệ thống ghép theo tên chứa "tổng hợp <số>" / "종합한국어 <số>" + số bài. */
window.TonghopShelf = window.makeBookShelf({
    id: '_tonghopShelf', dir: 'tonghop', name: 'Tiếng Hàn tổng hợp', range: 'Quyển 1 – 6', icon: '📘', wrap: 'th-wrap', grid: 'th-grid',
    intro: 'Bấm vào một cuốn để xem danh sách 15 bài, chủ đề và ngữ pháp trọng tâm.',
    books: () => window.TONGHOP_BOOKS, title: (b) => b.title,
    key: (code) => new RegExp(`(?:tiếnghàntổnghợp|tổnghợp|tonghop|종합한국어|종합)(?:quyển|quyen|tập|tap|q)?${code}(?!\\d)`, 'i'),
});
