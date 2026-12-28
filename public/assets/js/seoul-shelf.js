/* Kệ sách ở mục Giáo trình (classes.html): khung dùng chung cho mọi bộ sách.
   - Giáo viên (admin): thấy toàn bộ sách và mọi bài đã nhập lên Kho giáo trình.
   - Học viên: chỉ thấy các cuốn đã được GÁN cho lớp mình (CurriculumAccess.listCurricula), bấm vào để xem sách và mở thẳng bài được giao.
   Bộ sách khai báo ở seoul-shelf.js (cuối file), tonghop-shelf.js, yonsei-shelf.js; dữ liệu sách ở *-books.js; bìa ở assets/img/<bộ>/<code>.jpg.
   Gọi: SeoulShelf.mount(elementĐứngSau) — chèn kệ ngay trước phần tử đó. */
(function () {
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const S = { list: [], loaded: false, loading: null, uid: null }; // dùng chung: chỉ tải danh sách giáo trình một lần
    const ADMIN_EMAILS = ['nmhieu2526@gmail.com', 'vuihoctienghan27@gmail.com'];
    const currentUser = () => (window.firebase && firebase.auth && firebase.auth().currentUser) || null;
    const isAdmin = () => {
        const u = currentUser();
        if (window.CurriculumAccess && window.CurriculumAccess.isAdmin) return window.CurriculumAccess.isAdmin(u);
        return !!(u && u.email && ADMIN_EMAILS.includes(u.email.toLowerCase()));
    };

    (function css() {
        if (document.getElementById('seoulShelfCss')) return;
        const l = document.createElement('link');
        l.id = 'seoulShelfCss'; l.rel = 'stylesheet'; l.href = 'assets/css/seoul-shelf.css';
        document.head.appendChild(l);
    })();

    function unitOf(cur, no) {
        if (!cur) return null;
        return (cur.units || []).find(u => { const m = String(u.title || '').match(/^\s*(?:bài|lesson|제)?\s*0*(\d+(?:\.\d+)?)/i); return m && m[1] === String(no); }) || null;
    }
    const canOpen = (cur, u) => !!(u && cur && (!cur.allowed || cur.allowed.has(u.id)));
    const lessonUrl = (cid, lid) => `lesson/lesson.html?c=${encodeURIComponent(cid)}&l=${encodeURIComponent(lid)}`;

    /* cfg: id (id phần tử), dir (thư mục bìa), name (tên bộ), kr (tên là tiếng Hàn), range, icon, intro, books() → danh sách sách,
       key(code) → chuỗi hoặc RegExp để tìm giáo trình theo tên đã bỏ khoảng trắng, title(b) → tên ngắn, wrap (lớp CSS thêm), grid (lớp bọc các kệ) */
    window.makeBookShelf = function (cfg) {
        const full = (b) => `${cfg.name} ${cfg.title(b)}`;
        const kr = cfg.kr ? ' class="kr"' : '';
        function curOf(code) {
            const key = cfg.key(code);
            return S.list.find(c => { const t = String(c.title || '').replace(/\s+/g, '').toLowerCase(); return typeof key === 'string' ? t.includes(key) : key.test(t); }) || null;
        }
        const cover = (b, cls) => `<span class="sb-cover ${cls || ''}"><img src="assets/img/${cfg.dir}/${b.code.toLowerCase()}.jpg" alt="Bìa ${esc(full(b))}"${cls ? '' : ' loading="lazy"'}><i class="sb-spine"></i><i class="sb-shine"></i></span>`;
        const haveCount = (b) => { const cur = curOf(b.code); return cur ? b.lessons.filter(l => canOpen(cur, unitOf(cur, l.no))).length : 0; };

        function bookCard(b, admin) {
            const have = S.loaded ? haveCount(b) : 0;
            let badge;
            if (!S.loaded) badge = '<span class="sb-have">…</span>';
            else if (admin) badge = `<span class="sb-have ${have ? (have >= b.lessons.length ? 'full' : 'part') : ''}">${have ? `✓ ${have}/${b.lessons.length} bài có trên web` : 'Chưa nhập'}</span>`;
            else badge = `<span class="sb-have ${have ? (have >= b.lessons.length ? 'full' : 'part') : ''}">${have ? `✓ ${have}/${b.lessons.length} bài được giao` : 'Đã gán cho lớp'}</span>`;
            return `<button type="button" class="sb-book" style="--bk:${b.color};--ac:${b.accent}" data-code="${b.code}" aria-label="Mở sách ${esc(full(b))}">
                ${cover(b)}
                <span class="sb-info"><b class="kr">${esc(cfg.title(b))}</b><small>${esc(b.level)} · ${b.lessons.length} ${isNaN(parseFloat(b.lessons[0].no)) ? 'chủ đề' : 'bài'}</small>${badge}</span>
            </button>`;
        }

        function shelfHtml(admin) {
            const books = cfg.books() || [];
            if (!admin) {
                const mine = books.filter(b => !!curOf(b.code));
                if (!mine.length) return '';
                return `<div class="sb-head">
                        <div><div class="sb-eyebrow">${cfg.icon} Sách của bạn</div><h2${kr}>${cfg.name}</h2></div>
                        <p>Bấm vào sách để xem các bài được giao và vào học ngay.</p>
                    </div>
                    <div class="sb-shelf">
                        <div class="sb-row sb-row-student">${mine.map(b => bookCard(b, false)).join('')}</div>
                        <div class="sb-plank"></div>
                    </div>`;
            }
            const n = books.length / 3, shelves = [['🌱 Sơ cấp', 0], ['🌿 Trung cấp', 1], ['🌳 Cao cấp', 2]];
            return `<div class="sb-head">
                    <div><div class="sb-eyebrow">${cfg.icon} Bộ giáo trình</div><h2${kr}>${cfg.name} <span>${cfg.range}</span></h2></div>
                    <p>${cfg.intro}</p>
                </div>
                <div class="${cfg.grid || ''}">${shelves.map(([name, k]) => `<div class="sb-shelf">
                    <div class="sb-tag">${name}</div>
                    <div class="sb-row">${books.slice(k * n, (k + 1) * n).map(b => bookCard(b, true)).join('')}</div>
                    <div class="sb-plank"></div>
                </div>`).join('')}</div>`;
        }

        function openBook(code) {
            const admin = isAdmin();
            const b = (cfg.books() || []).find(x => x.code === code); if (!b) return;
            const cur = curOf(code);
            if (!admin && !cur) return;
            const isUnit = isNaN(parseFloat(b.lessons[0].no));
            let stage = null;
            const rows = b.lessons.map(l => {
                const u = unitOf(cur, l.no);
                const openable = canOpen(cur, u);
                let head = '';
                if (l.stage && l.stage !== stage) { stage = l.stage; head = `<div class="sb-stage kr">${esc(stage)}</div>`; }
                const offLabel = admin ? 'Chưa có trên web' : (u ? 'Chưa được giao' : 'Chưa có trên web');
                const inner = `<span class="sb-no">${l.no}</span>
                    <span class="sb-body">
                        <span class="sb-kr kr">${esc(l.kr)}</span>
                        <span class="sb-vi">${esc(l.vi)}</span>
                        ${l.topic ? `<span class="sb-topic">🎯 <b>Chủ đề:</b> ${esc(l.topic)}</span>` : ''}
                        ${l.task ? `<span class="sb-topic">🧩 <b>Nhiệm vụ:</b> ${esc(l.task)}</span>` : ''}
                        ${l.points && l.points.length ? `<span class="sb-points"><span class="lb">${l.pl || (isUnit ? '📌 Nội dung' : '📗 Ngữ pháp')}</span>${l.points.map(p => `<em class="kr">${esc(p)}</em>`).join('')}</span>` : ''}
                    </span>
                    <span class="sb-go">${openable ? `<b>Học bài này →</b><small>${u.wordCount || 0} từ · ${u.grammarCount || 0} NP${u.dialogueCount ? ' · ' + u.dialogueCount + ' HT' : ''}</small>` : `<small class="off">${offLabel}</small>`}</span>`;
                return head + (openable ? `<a class="sb-lesson" href="${lessonUrl(cur.id, u.id)}">${inner}</a>` : `<div class="sb-lesson off">${inner}</div>`);
            }).join('');
            const have = haveCount(b);
            const progText = admin
                ? (have ? `${have}/${b.lessons.length} bài đã có trên web` : 'Chưa nhập lên Kho giáo trình')
                : (have ? `${have}/${b.lessons.length} bài được giao` : 'Đã gán cho lớp — chờ giao bài');
            closeBook();
            const m = document.createElement('div');
            m.className = 'sb-modal'; m.id = 'sbModal';
            m.innerHTML = `<div class="sb-dialog" role="dialog" aria-modal="true" aria-label="${esc(full(b))}" style="--bk:${b.color};--ac:${b.accent}">
                <button type="button" class="sb-x" aria-label="Đóng">✕</button>
                <aside class="sb-side">
                    ${cover(b, 'big')}
                    <div class="sb-side-t">
                        <h3${kr}>${esc(full(b))}</h3>
                        <div class="sb-meta">${esc(b.level)} · ${b.lessons.length} ${isUnit ? 'chủ đề' : 'bài'}</div>
                        <div class="sb-prog"><i style="width:${Math.round(have / b.lessons.length * 100)}%"></i></div>
                        <div class="sb-meta">${progText}</div>
                        ${cur ? `<a class="sb-btn pri" href="lesson/index.html?c=${encodeURIComponent(cur.id)}">📘 Mở giáo trình</a>` : (admin ? '<a class="sb-btn" href="lesson/admin.html">＋ Nhập ở Kho giáo trình</a>' : '')}
                    </div>
                </aside>
                <div class="sb-list">
                    <div class="sb-list-h">${isUnit ? 'Các chủ đề trong sách' : 'Danh sách bài học'}</div>
                    ${rows}
                </div>
            </div>`;
            m.addEventListener('click', e => { if (e.target === m || e.target.closest('.sb-x')) closeBook(); });
            document.body.appendChild(m);
            document.body.classList.add('sb-lock');
            requestAnimationFrame(() => m.classList.add('show'));
            document.addEventListener('keydown', escBook);
            m.querySelector('.sb-x').focus();
        }
        function escBook(e) { if (e.key === 'Escape') closeBook(); }
        function closeBook() {
            const m = document.getElementById('sbModal');
            if (m) m.remove();
            document.body.classList.remove('sb-lock');
            document.removeEventListener('keydown', escBook);
        }

        function load() {
            const user = currentUser();
            const uid = user ? user.uid : '';
            if (S.loading && S.uid === uid) return S.loading;
            S.uid = uid; S.loaded = false;
            S.loading = (window.CurriculumAccess && user ? window.CurriculumAccess.listCurricula(user) : Promise.resolve([]))
                .then(list => { S.list = list || []; }).catch(() => { S.list = []; })
                .then(() => { S.loaded = true; });
            return S.loading;
        }
        function mount(before) {
            const user = currentUser();
            if (!before || !before.parentNode || !(cfg.books() || []).length || !user) return;
            const admin = isAdmin();
            let el = document.getElementById(cfg.id);
            if (el) el.remove();
            el = document.createElement('section');
            el.id = cfg.id;
            el.className = 'sb-wrap ' + (cfg.wrap || '');
            el.style.gridColumn = '1 / -1';
            if (admin) {
                el.innerHTML = shelfHtml(true);
            } else {
                el.style.display = 'none';
            }
            el.addEventListener('click', e => { const b = e.target.closest('.sb-book'); if (b) openBook(b.dataset.code); });
            before.parentNode.insertBefore(el, before);
            load().then(() => {
                if (!el.isConnected) return;
                const html = shelfHtml(admin);
                if (!html) { el.style.display = 'none'; el.innerHTML = ''; }
                else { el.style.display = ''; el.innerHTML = html; }
            });
        }
        return { mount, open: openBook, close: closeBook };
    };

    window.SeoulShelf = window.makeBookShelf({
        id: '_seoulShelf', dir: 'seoul', name: '서울대 한국어', kr: true, range: '1A – 6B', icon: '📚',
        intro: 'Bấm vào một cuốn để xem danh sách bài, chủ đề và nội dung chính.',
        books: () => window.SEOUL_BOOKS, title: (b) => b.code, key: (code) => ('서울대한국어' + code).toLowerCase(),
    });
})();
