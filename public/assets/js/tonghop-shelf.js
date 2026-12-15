/* Kệ sách Giáo trình Tiếng Hàn tổng hợp (Quyển 1 … 6) ở mục Giáo trình (vocab.html?view=classes).
   - Giáo viên (admin): thấy toàn bộ 6 quyển và mọi bài đã nhập lên Kho giáo trình.
   - Học viên: chỉ thấy các quyển đã được GÁN cho lớp mình (CurriculumAccess.listCurricula), bấm vào để xem sách và mở thẳng bài được giao.
   Dữ liệu sách: tonghop-books.js (window.TONGHOP_BOOKS).
   Giáo trình trên hệ thống ghép theo tên chứa "tổng hợp <số>" / "종합한국어 <số>" / "tiếng hàn tổng hợp <số>" + số bài.
   Gọi: TonghopShelf.mount(elementĐứngSau) — chèn kệ ngay trước phần tử đó. */
(function () {
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const S = { list: [], loaded: false, loading: null, uid: null };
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

    function curOf(code) {
        const c = String(code).trim();
        const re = new RegExp(`(?:tiếnghàntổnghợp|tổnghợp|tonghop|종합한국어|종합)\\s*(?:quyển|quyen|tập|tap|q)?\\s*${c}(?!\\d)`, 'i');
        return S.list.find(x => re.test(String(x.title || '').replace(/\s+/g, '').toLowerCase())) || null;
    }
    function unitOf(cur, no) {
        if (!cur) return null;
        return (cur.units || []).find(u => { const m = String(u.title || '').match(/^\s*(?:bài|lesson|제)?\s*(\d+)/i); return m && +m[1] === +no; }) || null;
    }
    const canOpen = (cur, u) => !!(u && cur && (!cur.allowed || cur.allowed.has(u.id)));
    const lessonUrl = (cid, lid) => `lesson/lesson.html?c=${encodeURIComponent(cid)}&l=${encodeURIComponent(lid)}`;
    const cover = (b, cls) => `<span class="sb-cover th-cover ${cls || ''}" style="--bk:${b.color};--ac:${b.accent}">
        <span class="th-inner">
            <span class="th-brand kr">종합 한국어</span>
            <span class="th-sub">Tiếng Hàn<br>Tổng Hợp</span>
            <span class="th-num">${esc(b.code)}</span>
            <span class="th-lv kr">${esc(b.krTitle)} · ${esc(b.level)}</span>
        </span>
        <i class="sb-spine"></i><i class="sb-shine"></i>
    </span>`;
    const haveCount = (b) => { const cur = curOf(b.code); return cur ? b.lessons.filter(l => canOpen(cur, unitOf(cur, l.no))).length : 0; };

    function bookCard(b, admin) {
        const have = S.loaded ? haveCount(b) : 0;
        let badge;
        if (!S.loaded) badge = '<span class="sb-have">…</span>';
        else if (admin) badge = `<span class="sb-have ${have ? (have >= b.lessons.length ? 'full' : 'part') : ''}">${have ? `✓ ${have}/${b.lessons.length} bài có trên web` : 'Chưa nhập'}</span>`;
        else badge = `<span class="sb-have ${have ? (have >= b.lessons.length ? 'full' : 'part') : ''}">${have ? `✓ ${have}/${b.lessons.length} bài được giao` : 'Đã gán cho lớp'}</span>`;
        return `<button type="button" class="sb-book" style="--bk:${b.color};--ac:${b.accent}" data-code="${b.code}" aria-label="Mở sách Tiếng Hàn tổng hợp ${b.title}">
            ${cover(b)}
            <span class="sb-info"><b class="kr">${esc(b.title)}</b><small>${esc(b.level)} · ${b.lessons.length} bài</small>${badge}</span>
        </button>`;
    }

    function shelfHtml(admin) {
        const books = window.TONGHOP_BOOKS || [];
        if (!admin) {
            const mine = books.filter(b => !!curOf(b.code));
            if (!mine.length) return '';
            return `<div class="sb-head">
                    <div><div class="sb-eyebrow">📘 Sách của bạn</div><h2>Tiếng Hàn tổng hợp</h2></div>
                    <p>Bấm vào sách để xem các bài được giao và vào học ngay.</p>
                </div>
                <div class="sb-shelf">
                    <div class="sb-row sb-row-student">${mine.map(b => bookCard(b, false)).join('')}</div>
                    <div class="sb-plank"></div>
                </div>`;
        }
        const shelves = [['🌱 Sơ cấp', 0, 2], ['🌿 Trung cấp', 2, 4], ['🌳 Cao cấp', 4, 6]];
        return `<div class="sb-head">
                <div><div class="sb-eyebrow">📘 Bộ giáo trình</div><h2>Tiếng Hàn tổng hợp <span>Quyển 1 – 6</span></h2></div>
                <p>Bấm vào một cuốn để xem danh sách 15 bài, chủ đề và ngữ pháp trọng tâm.</p>
            </div>
            <div class="th-grid">
            ${shelves.map(([name, a, z]) => `<div class="sb-shelf">
                <div class="sb-tag">${name}</div>
                <div class="sb-row th-row">${books.slice(a, z).map(b => bookCard(b, true)).join('')}</div>
                <div class="sb-plank"></div>
            </div>`).join('')}
            </div>`;
    }

    function openBook(code) {
        const admin = isAdmin();
        const b = (window.TONGHOP_BOOKS || []).find(x => x.code === code); if (!b) return;
        const cur = curOf(code);
        if (!admin && !cur) return;
        const rows = b.lessons.map(l => {
            const u = unitOf(cur, l.no);
            const openable = canOpen(cur, u);
            const offLabel = admin ? 'Chưa có trên web' : (u ? 'Chưa được giao' : 'Chưa có trên web');
            const inner = `<span class="sb-no">${l.no}</span>
                <span class="sb-body">
                    <span class="sb-kr kr">${esc(l.kr)}</span>
                    <span class="sb-vi">${esc(l.vi)}</span>
                    <span class="sb-topic">🎯 <b>Chủ đề:</b> ${esc(l.topic)}</span>
                    ${l.points && l.points.length ? `<span class="sb-points"><span class="lb">📗 Ngữ pháp</span>${l.points.map(p => `<em class="kr">${esc(p)}</em>`).join('')}</span>` : ''}
                </span>
                <span class="sb-go">${openable ? `<b>Học bài này →</b><small>${u.wordCount || 0} từ · ${u.grammarCount || 0} NP${u.dialogueCount ? ' · ' + u.dialogueCount + ' HT' : ''}</small>` : `<small class="off">${offLabel}</small>`}</span>`;
            return openable ? `<a class="sb-lesson" href="${lessonUrl(cur.id, u.id)}">${inner}</a>` : `<div class="sb-lesson off">${inner}</div>`;
        }).join('');
        const have = haveCount(b);
        const progText = admin
            ? (have ? `${have}/${b.lessons.length} bài đã có trên web` : 'Chưa nhập lên Kho giáo trình')
            : (have ? `${have}/${b.lessons.length} bài được giao` : 'Đã gán cho lớp — chờ giao bài');
        closeBook();
        const m = document.createElement('div');
        m.className = 'sb-modal'; m.id = 'sbModal';
        m.innerHTML = `<div class="sb-dialog" role="dialog" aria-modal="true" aria-label="Tiếng Hàn tổng hợp ${esc(b.title)}" style="--bk:${b.color};--ac:${b.accent}">
            <button type="button" class="sb-x" aria-label="Đóng">✕</button>
            <aside class="sb-side">
                ${cover(b, 'big')}
                <div class="sb-side-t">
                    <h3>Tiếng Hàn tổng hợp ${esc(b.title)}</h3>
                    <div class="sb-meta">${esc(b.level)} · ${b.lessons.length} bài</div>
                    <div class="sb-prog"><i style="width:${Math.round(have / b.lessons.length * 100)}%"></i></div>
                    <div class="sb-meta">${progText}</div>
                    ${cur ? `<a class="sb-btn pri" href="lesson/index.html?c=${encodeURIComponent(cur.id)}">📘 Mở giáo trình</a>` : (admin ? '<a class="sb-btn" href="lesson/admin.html">＋ Nhập ở Kho giáo trình</a>' : '')}
                </div>
            </aside>
            <div class="sb-list">
                <div class="sb-list-h">Danh sách bài học</div>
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
        if (!before || !before.parentNode || !(window.TONGHOP_BOOKS || []).length || !user) return;
        const admin = isAdmin();
        let el = document.getElementById('_tonghopShelf');
        if (el) el.remove();
        el = document.createElement('section');
        el.id = '_tonghopShelf';
        el.className = 'sb-wrap th-wrap';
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
    window.TonghopShelf = { mount, open: openBook, close: closeBook };
})();
