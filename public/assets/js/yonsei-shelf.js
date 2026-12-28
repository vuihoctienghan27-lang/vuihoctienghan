/* Kệ sách 연세 한국어 (1-1 … 6-2) ở mục Giáo trình. Khung chung: seoul-shelf.js; dữ liệu: yonsei-books.js.
   Giáo trình trên hệ thống ghép theo tên "연세 한국어 1-1" + số bài "Bài 1.1". */
window.YonseiShelf = window.makeBookShelf({
    id: '_yonseiShelf', dir: 'yonsei', name: '연세 한국어', kr: true, range: '1-1 – 6-2', icon: '📗',
    intro: 'Bấm vào một cuốn để xem danh sách bài theo từng chủ đề và ngữ pháp trọng tâm.',
    books: () => window.YONSEI_BOOKS, title: (b) => b.code, key: (code) => '연세한국어' + code,
});
