/* ==========================================================================
   KHO GIÁO TRÌNH — Trang soạn thảo (lesson/admin.html)
   --------------------------------------------------------------------------
   Firestore:
     curricula/{curId}
       title, icon, level, description, (visibility — trường cũ, không còn dùng: chỉ admin và lớp được gán mới xem),
       order, stages: [tên giai đoạn], units: [{ id, title, stage, wordCount, grammarCount }],
       version, source?, ownerUid, createdAt, updatedAt
     curricula/{curId}/lessons/{lessonId}
       title, stage, version, updatedAt,
       words:   [{ id, word, meaning, ex_kr, ex_vn, definition }]
       grammar: [{ id, title, contentHtml, libId }]   // libId = id trong GrammarLibrary (nếu lấy từ thư viện)
   Thứ tự bài = thứ tự trong mảng units. ID từ vựng ổn định để Giai đoạn 2
   (nhập vào lớp + đồng bộ) không làm mất tiến độ học của học viên.
   ========================================================================== */
(function () {
    'use strict';

    // Phải khớp với isAdmin() trong firestore.rules
    const ADMIN_EMAILS = ['nmhieu2526@gmail.com', 'vuihoctienghan27@gmail.com'];

    const LEVELS = {
        socap1: 'Sơ cấp 1', socap2: 'Sơ cấp 2', trungcap3: 'Trung cấp 3', trungcap4: 'Trung cấp 4',
        caocap5: 'Cao cấp 5', caocap6: 'Cao cấp 6', topik1: 'TOPIK I', topik2: 'TOPIK II', other: 'Khác'
    };
    const GRAMMAR_LEVELS = { 1: 'Sơ cấp 1', 2: 'Sơ cấp 2', 3: 'Trung cấp 3', 4: 'Trung cấp 4', 5: 'Cao cấp 5', 6: 'Cao cấp 6', 7: 'TOPIK' };
    const NO_STAGE = '';
    const MAX_LESSON_BYTES = 900 * 1024; // Firestore giới hạn 1 MiB / doc

    const auth = firebase.auth();
    const db = firebase.firestore();
    const FV = firebase.firestore.FieldValue;
    const curCol = () => db.collection('curricula');

    const S = { curricula: [], folders: [], cur: null, lesson: null, dirty: false, tab: 'words' };

    // ------------------------------------------------------------------ helpers
    const $ = (id) => document.getElementById(id);
    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }
    const arg = (v) => esc(JSON.stringify(v)); // an toàn trong onclick="..."
    function newId(prefix) { return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
    function clone(o) { return JSON.parse(JSON.stringify(o)); }
    function toast(title, icon) {
        Swal.fire({ toast: true, position: 'bottom-end', icon: icon || 'success', title, timer: 1800, showConfirmButton: false });
    }
    function fail(err) { console.error(err); Swal.fire('Lỗi', (err && err.message) || String(err), 'error'); }
    function loading(text) { Swal.fire({ title: text || 'Đang xử lý…', allowOutsideClick: false, didOpen: () => Swal.showLoading() }); }
    function levelOptions(sel) {
        return Object.entries(LEVELS).map(([k, v]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${v}</option>`).join('');
    }
    function stageOptions(stages, sel) {
        return `<option value="">— Chưa phân giai đoạn —</option>` +
            stages.map(s => `<option value="${esc(s)}" ${s === sel ? 'selected' : ''}>${esc(s)}</option>`).join('');
    }
    function bytesOf(obj) { return new Blob([JSON.stringify(obj)]).size; }
    async function commitInChunks(ops) {
        // ops: [(batch) => void]; Firestore cho tối đa 500 thao tác / batch
        for (let i = 0; i < ops.length; i += 400) {
            const b = db.batch();
            ops.slice(i, i + 400).forEach(fn => fn(b));
            await b.commit();
        }
    }
    function normWord(w) { return String(w || '').trim().replace(/\s+/g, ' '); }
    function libLookup() { return Array.isArray(window.GrammarLibrary) ? window.GrammarLibrary : []; }

    async function confirmDiscard() {
        if (!S.dirty) return true;
        const r = await Swal.fire({
            icon: 'warning', title: 'Bài học chưa lưu', text: 'Bỏ các thay đổi chưa lưu?',
            showCancelButton: true, confirmButtonText: 'Bỏ thay đổi', cancelButtonText: 'Ở lại', confirmButtonColor: '#dc2626'
        });
        if (r.isConfirmed) { S.dirty = false; return true; }
        return false;
    }
    window.addEventListener('beforeunload', (e) => { if (S.dirty) { e.preventDefault(); e.returnValue = ''; } });

    // ------------------------------------------------------------------ auth
    function isAdmin(u) { return !!(u && u.email && ADMIN_EMAILS.includes(u.email.toLowerCase())); }

    $('googleSignInBtn').addEventListener('click', () => {
        auth.signInWithPopup(new firebase.auth.GoogleAuthProvider()).catch(err => { $('authMessage').textContent = '❌ ' + err.message; });
    });

    auth.onAuthStateChanged(user => {
        if (user && isAdmin(user)) {
            $('authOverlay').style.display = 'none';
            $('app').style.display = 'block';
            $('whoAmI').textContent = user.email;
            loadCurricula();
        } else {
            $('app').style.display = 'none';
            $('authOverlay').style.display = 'flex';
            $('googleSignInBtn').style.display = 'inline-flex';
            $('authMessage').textContent = user
                ? '⛔ Tài khoản ' + user.email + ' không có quyền soạn giáo trình.'
                : 'Đăng nhập bằng tài khoản giáo viên để soạn giáo trình.';
        }
    });

    async function logout() {
        if (!(await confirmDiscard())) return;
        auth.signOut();
    }

    // ------------------------------------------------------------------ danh sách giáo trình
    async function loadCurricula(selectId) {
        try {
            const [snap] = await Promise.all([curCol().get(), loadFolders()]);
            S.curricula = snap.docs.map(d => ({ id: d.id, ...d.data() }))
                .sort((a, b) => (a.order ?? 999) - (b.order ?? 999) || String(a.title).localeCompare(String(b.title), 'vi'));
            const keepId = selectId || (S.cur && S.cur.id);
            S.cur = keepId ? (S.curricula.find(c => c.id === keepId) || null) : S.cur;
            renderSidebar();
            if (selectId && S.cur) { S.lesson = null; renderCurriculum(); }
        } catch (err) {
            $('curList').innerHTML = `<li class="hint" style="padding:10px;color:var(--danger)">Không tải được: ${esc(err.message)}<br>Đã deploy firestore.rules mới chưa?</li>`;
        }
    }

    function renderSidebar() {
        $('curCount').textContent = S.curricula.length;
        if (!S.curricula.length) {
            $('curList').innerHTML = '<li class="hint" style="padding:10px">Chưa có giáo trình nào.</li>';
            return;
        }
        $('curList').innerHTML = S.curricula.map(c => {
            const units = c.units || [];
            const words = units.reduce((n, u) => n + (u.wordCount || 0), 0);
            return `<li class="cur-item ${S.cur && S.cur.id === c.id ? 'active' : ''}" onclick="CA.openCurriculum(${arg(c.id)})">
                <span class="ic">${esc(c.icon || '📘')}</span>
                <div style="min-width:0">
                    <div class="t">${esc(c.title)}</div>
                    <div class="m">${esc(LEVELS[c.level] || '')} · ${units.length} bài · ${words} từ</div>
                    <div style="margin-top:4px">${classBadge(c.id)}</div>
                </div></li>`;
        }).join('');
    }

    // ------------------------------------------------------------------ lớp học (shared_folders) được gán giáo trình
    async function loadFolders() {
        try {
            const snap = await db.collection('shared_folders').get();
            S.folders = snap.docs.map(d => ({ id: d.id, ...d.data() }))
                .sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'vi'));
        } catch (err) { console.warn('Không tải được danh sách lớp:', err); S.folders = []; }
    }
    function classesOf(curId) {
        return S.folders.filter(f => f.curLinks && f.curLinks[curId]);
    }
    function classBadge(curId) {
        const n = classesOf(curId).length;
        return n ? `<span class="badge students">👥 ${n} lớp</span>` : '<span class="badge private">🔒 Chưa gán lớp</span>';
    }
    async function assignDialog() {
        const c = S.cur; if (!c) return;
        if (!(await confirmDiscard())) return;
        if (!window.CurriculumSync) return Swal.fire('Thiếu curriculum-sync.js', '', 'error');
        await loadFolders();
        if (!S.folders.length) return Swal.fire('Chưa có lớp nào', 'Hãy tạo lớp trong Sổ từ vựng trước.', 'info');
        const linked = classesOf(c.id);
        const unitsN = (c.units || []).length;
        const rows = linked.length ? linked.map(f => {
            const n = Object.keys((f.curLinks[c.id] || {}).lessons || {}).length;
            return `<div class="as-row"><span class="t">👥 ${esc(f.name || f.id)}</span><span class="m">${n}/${unitsN} bài</span>
                <button type="button" class="btn sm" data-act="add" data-f="${esc(f.id)}">＋ Thêm bài</button>
                <button type="button" class="btn sm" data-act="sync" data-f="${esc(f.id)}">🔄 Đồng bộ</button>
                <button type="button" class="btn sm danger" data-act="unlink" data-f="${esc(f.id)}">Gỡ</button></div>`;
        }).join('') : '<div class="hint" style="padding:6px 0">Chưa gán cho lớp nào — học viên chưa xem được giáo trình này.</div>';
        const others = S.folders.filter(f => !(f.curLinks && f.curLinks[c.id]));
        let picked = null;
        await Swal.fire({
            title: '👥 Gán “' + esc(c.title) + '” cho lớp', width: 'min(640px, 96vw)',
            html: `<div class="assign" style="text-align:left">
                <div class="lbl">Đang gán</div>${rows}
                ${others.length ? `<div class="lbl" style="margin-top:12px">Gán thêm cho lớp</div>
                <div style="display:flex;gap:8px"><select id="asNew" style="flex:1">${others.map(f => `<option value="${esc(f.id)}">${esc(f.name || f.id)}</option>`).join('')}</select>
                <button type="button" class="btn primary" data-act="add" data-new="1">Chọn bài…</button></div>` : ''}
                <p class="hint" style="margin-top:12px">Học viên chỉ xem được giáo trình đã gán cho lớp mình và chỉ thấy các bài đã chọn. Từ vựng và ngữ pháp của bài được chép vào lớp; sửa giáo trình xong bấm <b>🔄 Đồng bộ</b>.</p>
            </div>`,
            showConfirmButton: false, showCloseButton: true,
            didOpen: (pop) => {
                pop.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => {
                    const fid = b.dataset.new ? pop.querySelector('#asNew').value : b.dataset.f;
                    picked = { act: b.dataset.act, fid };
                    Swal.close();
                }));
            }
        });
        if (!picked) return;
        const f = S.folders.find(x => x.id === picked.fid);
        if (picked.act === 'add') await window.CurriculumSync.importDialog(picked.fid, c.id);
        else if (picked.act === 'sync') await window.CurriculumSync.syncDialog(picked.fid, c.id);
        else if (picked.act === 'unlink') await window.CurriculumSync.unlinkDialog(picked.fid, c.id, (f && f.name) || '');
        await loadFolders();
        renderSidebar();
        if (S.cur && !S.lesson) renderCurriculum();
    }

    async function openCurriculum(id) {
        if (!(await confirmDiscard())) return;
        S.cur = S.curricula.find(c => c.id === id) || null;
        S.lesson = null;
        renderSidebar();
        renderCurriculum();
    }

    function metaForm(c) {
        c = c || {};
        return `<div class="sw-form">
            <div class="row2">
                <div class="field" style="grid-column:span 2"><label>Tên giáo trình</label>
                    <input id="fTitle" value="${esc(c.title || '')}" placeholder="VD: Tiếng Hàn Tổng hợp 1"></div>
            </div>
            <div class="row2">
                <div class="field"><label>Cấp độ</label><select id="fLevel">${levelOptions(c.level || 'socap1')}</select></div>
                <div class="field"><label>Biểu tượng (emoji)</label><input id="fIcon" value="${esc(c.icon || '📘')}" maxlength="4"></div>
            </div>
            <p class="hint" style="margin:0 0 10px">🔒 Chỉ giáo viên thấy toàn bộ kho. Học viên chỉ xem được khi giáo trình được <b>gán cho lớp</b> của mình (nút 👥 Gán cho lớp).</p>
            <div class="field"><label>Mô tả ngắn</label><textarea id="fDesc" rows="2" placeholder="Giáo trình dùng cho lớp…">${esc(c.description || '')}</textarea></div>
            <div class="field"><label>Thứ tự hiển thị</label><input id="fOrder" type="number" value="${esc(c.order ?? '')}" placeholder="Nhỏ hiện trước"></div>
        </div>`;
    }
    function readMetaForm() {
        const title = $('fTitle').value.trim();
        if (!title) { Swal.showValidationMessage('Vui lòng nhập tên giáo trình'); return false; }
        const order = $('fOrder').value.trim();
        return {
            title, level: $('fLevel').value, icon: $('fIcon').value.trim() || '📘',
            description: $('fDesc').value.trim(),
            order: order === '' ? 999 : Number(order)
        };
    }

    async function createCurriculum() {
        if (!(await confirmDiscard())) return;
        const { value } = await Swal.fire({
            title: '📚 Giáo trình mới', html: metaForm({}), width: 'min(560px, 94vw)',
            showCancelButton: true, confirmButtonText: 'Tạo', cancelButtonText: 'Hủy', focusConfirm: false, preConfirm: readMetaForm
        });
        if (!value) return;
        try {
            const id = newId('cur_');
            await curCol().doc(id).set({
                ...value, stages: [], units: [], version: 1,
                ownerUid: auth.currentUser.uid, createdAt: FV.serverTimestamp(), updatedAt: FV.serverTimestamp()
            });
            toast('Đã tạo giáo trình');
            await loadCurricula(id);
        } catch (err) { fail(err); }
    }

    async function editCurriculum() {
        const c = S.cur; if (!c) return;
        const { value } = await Swal.fire({
            title: '✎ Thông tin giáo trình', html: metaForm(c), width: 'min(560px, 94vw)',
            showCancelButton: true, confirmButtonText: 'Lưu', cancelButtonText: 'Hủy', focusConfirm: false, preConfirm: readMetaForm
        });
        if (!value) return;
        try {
            await curCol().doc(c.id).update({ ...value, updatedAt: FV.serverTimestamp() });
            Object.assign(c, value);
            renderSidebar(); renderCurriculum();
            toast('Đã lưu');
        } catch (err) { fail(err); }
    }

    async function deleteCurriculum() {
        const c = S.cur; if (!c) return;
        const { value } = await Swal.fire({
            icon: 'warning', title: 'Xóa giáo trình?',
            html: `Toàn bộ <b>${(c.units || []).length} bài</b> của <b>${esc(c.title)}</b> sẽ bị xóa vĩnh viễn, không khôi phục được.<br>
                   Các lớp đã nhập từ giáo trình này vẫn giữ bản sao của họ.<br><br>Gõ lại tên giáo trình để xác nhận:`,
            input: 'text', inputPlaceholder: c.title, showCancelButton: true, confirmButtonText: 'Xóa vĩnh viễn',
            cancelButtonText: 'Hủy', confirmButtonColor: '#dc2626',
            preConfirm: (v) => { if ((v || '').trim() !== c.title) { Swal.showValidationMessage('Tên chưa khớp'); return false; } return true; }
        });
        if (!value) return;
        try {
            loading('Đang xóa…');
            const [snap, media] = await Promise.all([curCol().doc(c.id).collection('lessons').get(), curCol().doc(c.id).collection('media').get()]);
            await commitInChunks(snap.docs.concat(media.docs).map(d => (b) => b.delete(d.ref)));
            await curCol().doc(c.id).delete();
            S.cur = null; S.lesson = null;
            Swal.close();
            $('main').innerHTML = '<div class="empty"><div class="big">🗑</div><p>Đã xóa giáo trình.</p></div>';
            await loadCurricula();
        } catch (err) { fail(err); }
    }

    // ------------------------------------------------------------------ trang giáo trình (danh sách bài)
    function groupedUnits(c) {
        const stages = [...(c.stages || [])];
        const groups = stages.map(s => ({ stage: s, items: [] }));
        const loose = { stage: NO_STAGE, items: [] };
        (c.units || []).forEach((u, idx) => {
            const g = groups.find(x => x.stage === u.stage) || loose;
            g.items.push({ u, idx });
        });
        if (loose.items.length || !groups.length) groups.push(loose);
        return groups;
    }

    function renderCurriculum() {
        const c = S.cur;
        if (!c) { $('main').innerHTML = '<div class="empty"><div class="big">📖</div><p>Chọn một giáo trình bên trái.</p></div>'; return; }
        const units = c.units || [];
        const words = units.reduce((n, u) => n + (u.wordCount || 0), 0);
        const gram = units.reduce((n, u) => n + (u.grammarCount || 0), 0);
        let num = 0;
        const body = groupedUnits(c).map(g => {
            const head = g.stage === NO_STAGE
                ? (c.stages && c.stages.length ? `<div class="stage-h"><h3>Chưa phân giai đoạn</h3><div class="line"></div></div>` : '')
                : `<div class="stage-h"><h3>${esc(g.stage)}</h3><div class="line"></div>
                    <button class="btn ghost sm" title="Thêm bài vào giai đoạn này" onclick="CA.createLesson(${arg(g.stage)})">＋ Bài</button>
                    <button class="btn ghost sm" title="Đổi tên" onclick="CA.renameStage(${arg(g.stage)})">✎</button>
                    <button class="btn ghost sm danger" title="Xóa giai đoạn" onclick="CA.deleteStage(${arg(g.stage)})">🗑</button></div>`;
            const rows = g.items.length ? g.items.map(({ u, idx }) => {
                num++;
                return `<div class="lesson-row" onclick="CA.openLesson(${arg(u.id)})">
                    <span class="n">${num}</span>
                    <span class="t">${esc(u.title)}</span>
                    <span class="c">${u.wordCount || 0} từ · ${u.grammarCount || 0} NP${u.dialogueCount ? ' · ' + u.dialogueCount + ' HT' : ''}${u.listeningCount ? ' · ' + u.listeningCount + ' nghe' : ''}</span>
                    <span class="ops" onclick="event.stopPropagation()">
                        <button class="btn ghost sm" title="Lên" ${idx === 0 ? 'disabled' : ''} onclick="CA.moveLesson(${idx},-1)">↑</button>
                        <button class="btn ghost sm" title="Xuống" ${idx === units.length - 1 ? 'disabled' : ''} onclick="CA.moveLesson(${idx},1)">↓</button>
                        <button class="btn ghost sm danger" title="Xóa bài" onclick="CA.deleteLesson(${arg(u.id)})">🗑</button>
                    </span></div>`;
            }).join('') : `<div class="hint" style="padding:6px 4px">Chưa có bài nào.</div>`;
            return `<div class="stage">${head}${rows}</div>`;
        }).join('');

        $('main').innerHTML = `
            <div class="cur-head">
                <span class="ic">${esc(c.icon || '📘')}</span>
                <div style="min-width:0">
                    <h1>${esc(c.title)}</h1>
                    <div><span class="badge">${esc(LEVELS[c.level] || '')}</span> ${classBadge(c.id)}${classesOf(c.id).length ? ` <span class="hint">${classesOf(c.id).map(f => esc(f.name || f.id)).join(', ')}</span>` : ''}</div>
                    ${c.description ? `<p class="desc">${esc(c.description)}</p>` : ''}
                    <div class="stats"><span>📄 ${units.length} bài</span><span>🔤 ${words} từ vựng</span><span>📗 ${gram} ngữ pháp</span>
                        ${c.source && c.source.folderName ? `<span>⭐ Chuyển từ lớp “${esc(c.source.folderName)}”</span>` : ''}</div>
                </div>
                <div class="actions">
                    <button class="btn primary" onclick="CA.assignDialog()" title="Chọn lớp và các bài học viên được học">👥 Gán cho lớp</button>
                    <button class="btn" onclick="CA.editCurriculum()">✎ Thông tin</button>
                    <button class="btn" onclick="CA.importMedia()" title="Nhập file ảnh minh họa (tranh từ vựng, tranh hội thoại)">🖼 Nhập ảnh</button>
                    <button class="btn" onclick="CA.importListening()" title="Nhập file bài nghe (lời thoại + câu hỏi) vào các bài đã có">🎧 Nhập bài nghe</button>
                    <button class="btn" onclick="CA.importExtra()" title="Nhập file Đọc · Văn hóa · Phát âm · Bài tập vào các bài đã có">📖 Nhập Đọc · Văn hóa · Phát âm · Bài tập</button>
                    <button class="btn" onclick="CA.exportJson()">⬇ Xuất JSON</button>
                    <button class="btn danger" onclick="CA.deleteCurriculum()">🗑 Xóa</button>
                </div>
            </div>
            <div class="panel-b" style="border-top:1px solid var(--border)">
                <div class="toolbar">
                    <button class="btn primary" onclick="CA.createLesson('')">＋ Bài học</button>
                    <button class="btn" onclick="CA.createStage()">＋ Giai đoạn</button>
                    <span class="grow"></span>
                    <span class="hint">Bấm vào một bài để soạn từ vựng & ngữ pháp.</span>
                </div>
                ${body}
            </div>`;
    }

    async function saveUnits(units, extra) {
        const c = S.cur;
        await curCol().doc(c.id).update({ units, ...(extra || {}), version: FV.increment(1), updatedAt: FV.serverTimestamp() });
        c.units = units;
        if (extra) Object.assign(c, extra);
        c.version = (c.version || 0) + 1;
    }

    async function moveLesson(idx, dir) {
        const units = clone(S.cur.units || []);
        const j = idx + dir;
        if (j < 0 || j >= units.length) return;
        // Đổi chỗ trong cùng giai đoạn; nếu khác giai đoạn thì bài đi theo sang giai đoạn kia
        [units[idx], units[j]] = [units[j], units[idx]];
        const moved = units[j];
        if (moved.stage !== units[idx].stage) {
            moved.stage = units[idx].stage;
            try { await curCol().doc(S.cur.id).collection('lessons').doc(moved.id).update({ stage: moved.stage }); } catch (err) { return fail(err); }
        }
        try { await saveUnits(units); renderCurriculum(); } catch (err) { fail(err); }
    }

    async function createStage() {
        const { value } = await Swal.fire({
            title: '＋ Giai đoạn mới', input: 'text', inputPlaceholder: 'VD: Giai đoạn 1 — Bài 1–5',
            showCancelButton: true, confirmButtonText: 'Thêm', cancelButtonText: 'Hủy',
            preConfirm: (v) => {
                v = (v || '').trim();
                if (!v) { Swal.showValidationMessage('Nhập tên giai đoạn'); return false; }
                if ((S.cur.stages || []).includes(v)) { Swal.showValidationMessage('Giai đoạn đã tồn tại'); return false; }
                return v;
            }
        });
        if (!value) return;
        try {
            const stages = [...(S.cur.stages || []), value];
            await curCol().doc(S.cur.id).update({ stages, updatedAt: FV.serverTimestamp() });
            S.cur.stages = stages; renderCurriculum();
        } catch (err) { fail(err); }
    }

    async function restageLessons(fromStage, toStage) {
        const units = clone(S.cur.units || []);
        const ref = curCol().doc(S.cur.id);
        const ops = [];
        units.forEach(u => { if (u.stage === fromStage) { u.stage = toStage; ops.push(b => b.update(ref.collection('lessons').doc(u.id), { stage: toStage })); } });
        await commitInChunks(ops);
        return units;
    }

    async function renameStage(oldName) {
        const { value } = await Swal.fire({
            title: '✎ Đổi tên giai đoạn', input: 'text', inputValue: oldName,
            showCancelButton: true, confirmButtonText: 'Lưu', cancelButtonText: 'Hủy',
            preConfirm: (v) => {
                v = (v || '').trim();
                if (!v) { Swal.showValidationMessage('Nhập tên giai đoạn'); return false; }
                if (v !== oldName && (S.cur.stages || []).includes(v)) { Swal.showValidationMessage('Giai đoạn đã tồn tại'); return false; }
                return v;
            }
        });
        if (!value || value === oldName) return;
        try {
            loading('Đang đổi tên…');
            const units = await restageLessons(oldName, value);
            await saveUnits(units, { stages: (S.cur.stages || []).map(s => s === oldName ? value : s) });
            Swal.close(); renderCurriculum();
        } catch (err) { fail(err); }
    }

    async function deleteStage(name) {
        const n = (S.cur.units || []).filter(u => u.stage === name).length;
        const r = await Swal.fire({
            icon: 'question', title: 'Xóa giai đoạn “' + name + '”?',
            text: n ? `${n} bài trong giai đoạn này sẽ chuyển sang "Chưa phân giai đoạn" (không bị xóa).` : 'Giai đoạn đang trống.',
            showCancelButton: true, confirmButtonText: 'Xóa giai đoạn', cancelButtonText: 'Hủy', confirmButtonColor: '#dc2626'
        });
        if (!r.isConfirmed) return;
        try {
            loading();
            const units = await restageLessons(name, NO_STAGE);
            await saveUnits(units, { stages: (S.cur.stages || []).filter(s => s !== name) });
            Swal.close(); renderCurriculum();
        } catch (err) { fail(err); }
    }

    // ------------------------------------------------------------------ bài học
    async function createLesson(stage) {
        if (!(await confirmDiscard())) return;
        const c = S.cur;
        const { value } = await Swal.fire({
            title: '＋ Bài học mới', width: 'min(480px, 94vw)',
            html: `<div class="sw-form">
                <div class="field"><label>Tên bài</label><input id="fLTitle" placeholder="VD: Bài 1. 소개 — Giới thiệu"></div>
                <div class="field"><label>Giai đoạn</label><select id="fLStage">${stageOptions(c.stages || [], stage || NO_STAGE)}</select></div>
            </div>`,
            showCancelButton: true, confirmButtonText: 'Tạo & soạn', cancelButtonText: 'Hủy', focusConfirm: false,
            didOpen: () => $('fLTitle').focus(),
            preConfirm: () => {
                const title = $('fLTitle').value.trim();
                if (!title) { Swal.showValidationMessage('Nhập tên bài'); return false; }
                return { title, stage: $('fLStage').value };
            }
        });
        if (!value) return;
        try {
            const id = newId('l_');
            const units = clone(c.units || []);
            // Chèn ngay sau bài cuối cùng của cùng giai đoạn để danh sách không bị xáo trộn
            let at = units.length;
            for (let i = units.length - 1; i >= 0; i--) { if (units[i].stage === value.stage) { at = i + 1; break; } }
            units.splice(at, 0, { id, title: value.title, stage: value.stage, wordCount: 0, grammarCount: 0 });
            const b = db.batch();
            b.set(curCol().doc(c.id).collection('lessons').doc(id), {
                title: value.title, stage: value.stage, words: [], grammar: [], version: 1, updatedAt: FV.serverTimestamp()
            });
            b.update(curCol().doc(c.id), { units, version: FV.increment(1), updatedAt: FV.serverTimestamp() });
            await b.commit();
            c.units = units;
            renderSidebar();
            await openLesson(id, true);
        } catch (err) { fail(err); }
    }

    async function deleteLesson(id) {
        const u = (S.cur.units || []).find(x => x.id === id);
        if (!u) return;
        const r = await Swal.fire({
            icon: 'warning', title: 'Xóa bài “' + u.title + '”?',
            text: `${u.wordCount || 0} từ vựng và ${u.grammarCount || 0} ngữ pháp của bài sẽ bị xóa vĩnh viễn, không khôi phục được.`,
            showCancelButton: true, confirmButtonText: 'Xóa vĩnh viễn', cancelButtonText: 'Hủy', confirmButtonColor: '#dc2626'
        });
        if (!r.isConfirmed) return;
        try {
            const units = (S.cur.units || []).filter(x => x.id !== id);
            const media = await curCol().doc(S.cur.id).collection('media').where('lesson', '==', id).get();
            const b = db.batch();
            media.docs.forEach(d => b.delete(d.ref));
            b.delete(curCol().doc(S.cur.id).collection('lessons').doc(id));
            b.update(curCol().doc(S.cur.id), { units, version: FV.increment(1), updatedAt: FV.serverTimestamp() });
            await b.commit();
            S.cur.units = units;
            if (S.lesson && S.lesson.id === id) { S.lesson = null; S.dirty = false; }
            renderSidebar(); renderCurriculum();
            toast('Đã xóa bài');
        } catch (err) { fail(err); }
    }

    async function openLesson(id, skipConfirm) {
        if (!skipConfirm && !(await confirmDiscard())) return;
        try {
            const d = await curCol().doc(S.cur.id).collection('lessons').doc(id).get();
            if (!d.exists) return Swal.fire('Không tìm thấy bài', 'Bài học này không còn tồn tại.', 'warning');
            const data = d.data();
            S.lesson = {
                id, title: data.title || '', stage: data.stage || NO_STAGE, version: data.version || 0,
                words: clone(data.words || []), grammar: clone(data.grammar || []), dialogues: clone(data.dialogues || []),
                listening: clone(data.listening || []),
                reading: clone(data.reading || []), culture: clone(data.culture || []), pron: clone(data.pron || []),
                exercises: clone(data.exercises || [])
            };
            S.dirty = false;
            S.media = {}; S.credits = {};
            renderLesson();
            loadLessonMedia(id);
        } catch (err) { fail(err); }
    }

    async function backToCurriculum() {
        if (!(await confirmDiscard())) return;
        S.lesson = null;
        renderCurriculum();
    }

    function markDirty() {
        S.dirty = true;
        const st = $('saveStatus');
        if (st) { st.textContent = '● Có thay đổi chưa lưu'; st.classList.add('dirty'); }
    }

    function renderLesson() {
        const L = S.lesson, c = S.cur;
        const idx = (c.units || []).findIndex(u => u.id === L.id);
        $('main').innerHTML = `
            <div class="crumbs"><a onclick="CA.backToCurriculum()">${esc(c.icon || '📘')} ${esc(c.title)}</a> <span>›</span> <span>Bài ${idx + 1}</span></div>
            <div class="editor-head">
                <div class="field"><label>Tên bài</label><input id="lTitle" value="${esc(L.title)}"></div>
                <div class="field"><label>Giai đoạn</label><select id="lStage">${stageOptions(c.stages || [], L.stage)}</select></div>
                <div style="display:flex;gap:6px">
                    <a class="btn" href="lesson.html?c=${encodeURIComponent(c.id)}&l=${encodeURIComponent(L.id)}" target="_blank" rel="noopener" title="Mở trang học của bài này (bản đã lưu)">👁 Xem</a>
                    <button class="btn danger" onclick="CA.deleteLesson(${arg(L.id)})">🗑 Xóa bài</button></div>
            </div>
            <div class="tabs">
                <button class="tab ${S.tab === 'words' ? 'active' : ''}" data-tab="words" onclick="CA.switchTab('words')">🔤 Từ vựng (<span id="wCount">${L.words.length}</span>)</button>
                <button class="tab ${S.tab === 'grammar' ? 'active' : ''}" data-tab="grammar" onclick="CA.switchTab('grammar')">📗 Ngữ pháp (<span id="gCount">${L.grammar.length}</span>)</button>
                <button class="tab ${S.tab === 'dialogues' ? 'active' : ''}" data-tab="dialogues" onclick="CA.switchTab('dialogues')">💬 Hội thoại (<span id="dCount">${L.dialogues.length}</span>)</button>
                <button class="tab ${S.tab === 'listening' ? 'active' : ''}" data-tab="listening" onclick="CA.switchTab('listening')">🎧 Nghe (<span id="lsCount">${(L.listening || []).length}</span>)</button>
                <button class="tab ${S.tab === 'reading' ? 'active' : ''}" data-tab="reading" onclick="CA.switchTab('reading')">📖 Đọc (<span id="rdCount">${(L.reading || []).length}</span>)</button>
                <button class="tab ${S.tab === 'culture' ? 'active' : ''}" data-tab="culture" onclick="CA.switchTab('culture')">🏮 Văn hóa (<span id="ctCount">${(L.culture || []).length}</span>)</button>
                <button class="tab ${S.tab === 'pron' ? 'active' : ''}" data-tab="pron" onclick="CA.switchTab('pron')">🗣 Phát âm (<span id="prCount">${(L.pron || []).length}</span>)</button>
                <button class="tab ${S.tab === 'exercises' ? 'active' : ''}" data-tab="exercises" onclick="CA.switchTab('exercises')">📝 Bài tập (<span id="exCount">${(L.exercises || []).length}</span>)</button>
            </div>
            <div class="tab-b" id="tabBody"></div>
            <div class="savebar">
                <span class="status" id="saveStatus">Đã lưu · phiên bản ${L.version}</span>
                <button class="btn" onclick="CA.backToCurriculum()">← Danh sách bài</button>
                <button class="btn primary" id="saveBtn" onclick="CA.saveLesson()">💾 Lưu bài</button>
            </div>`;
        $('lTitle').addEventListener('input', e => { L.title = e.target.value; markDirty(); });
        $('lStage').addEventListener('change', e => { L.stage = e.target.value; markDirty(); });
        renderTab();
    }

    function switchTab(t) {
        S.tab = t;
        document.querySelectorAll('.tab').forEach(el => el.classList.toggle('active', el.dataset.tab === t));
        renderTab();
    }
    function renderTab() {
        if (S.tab === 'grammar') renderGrammar();
        else if (S.tab === 'dialogues') renderDialogues();
        else if (S.tab === 'listening') renderListening();
        else if (S.tab === 'reading') renderExtra('reading');
        else if (S.tab === 'culture') renderExtra('culture');
        else if (S.tab === 'pron') renderExtra('pron');
        else if (S.tab === 'exercises') renderExercises();
        else renderWords();
    }

    // ---------- tab hội thoại
    // Định dạng soạn thảo (mỗi câu một dòng):
    //   A: 안녕하세요?
    //   = Xin chào?            ← dòng bắt đầu bằng "=" là bản dịch của câu ngay trên
    //   B: 네, 안녕하세요.
    // Dòng không có "Tên:" được nối vào câu trước (hoặc thành lời dẫn nếu là dòng đầu).
    function parseScript(text) {
        const lines = [];
        String(text || '').split(/\r?\n/).forEach(raw => {
            const s = raw.trim();
            if (!s) return;
            if (/^[=＝]/.test(s)) {
                const vi = s.replace(/^[=＝]\s*/, '');
                if (lines.length) lines[lines.length - 1].vi = (lines[lines.length - 1].vi ? lines[lines.length - 1].vi + ' ' : '') + vi;
                return;
            }
            // Dòng nằm trọn trong ngoặc, VD "(…)" hay "(두 사람이 웃는다)" → lời dẫn / chuyển cảnh
            if (/^[(（][^)）]*[)）]$/.test(s)) { lines.push({ s: '', kr: s, vi: '' }); return; }
            const m = s.match(/^([^:：]{1,15})\s*[:：]\s*(.+)$/);
            if (m && !/[.?!。]/.test(m[1]) && !/^\d+$/.test(m[1].trim())) lines.push({ s: m[1].trim(), kr: m[2].trim(), vi: '' });
            else if (lines.length && lines[lines.length - 1].s) lines[lines.length - 1].kr += ' ' + s;
            else lines.push({ s: '', kr: s, vi: '' });
        });
        return lines;
    }
    function serializeScript(lines) {
        return (lines || []).map(l => (l.s ? l.s + ': ' : '') + l.kr + (l.vi ? '\n= ' + l.vi : '')).join('\n');
    }

    function renderDialogues() {
        const D = S.lesson.dialogues;
        $('dCount') && ($('dCount').textContent = D.length);
        $('tabBody').innerHTML = `
            <div class="toolbar">
                <button class="btn primary" onclick="CA.addDialogue()">＋ Thêm đoạn hội thoại</button>
                <span class="grow"></span>
                <span class="hint">Mỗi câu một dòng dạng <code>A: 안녕하세요?</code>, dòng <code>= …</code> ngay dưới là bản dịch, dòng <code>(…)</code> là lời dẫn / chuyển cảnh.</span>
            </div>
            ${D.length ? D.map((d, i) => `<div class="panel" style="margin-bottom:12px">
                <div class="panel-h">
                    <h2>💬 Đoạn ${i + 1}</h2>
                    <span>
                        ${picButton(d.id, i, "dialogue")}
                        <button class="btn ghost sm" ${i === 0 ? 'disabled' : ''} onclick="CA.moveDialogue(${i},-1)">↑</button>
                        <button class="btn ghost sm" ${i === D.length - 1 ? 'disabled' : ''} onclick="CA.moveDialogue(${i},1)">↓</button>
                        <button class="btn ghost sm danger" onclick="CA.removeDialogue(${i})">✕</button>
                    </span>
                </div>
                <div class="panel-b" style="display:grid;gap:10px">
                    <div class="editor-head" style="padding:0;grid-template-columns:1fr 1fr">
                        <div class="field"><label>Tiêu đề (tùy chọn)</label><input data-d="${i}" data-f="title" value="${esc(d.title || '')}" placeholder="VD: 말하기 1 — Ở quán cà phê"></div>
                        <div class="field"><label>Link audio mp3 (tùy chọn)</label><input data-d="${i}" data-f="audio" value="${esc(d.audio || '')}" placeholder="https://… (để trống thì web tự đọc)"></div>
                    </div>
                    <div class="field"><label>Kịch bản</label>
                        <textarea data-d="${i}" data-f="script" rows="8" class="kr" placeholder="A: 안녕하세요? 저는 마리코예요.&#10;= Xin chào, tôi là Mariko.&#10;B: 안녕하세요? 저는 스티븐이에요.">${esc(serializeScript(d.lines))}</textarea></div>
                    <div class="hint" id="dInfo${i}">${dialogueInfo(d)}</div>
                </div></div>`).join('')
                : `<div class="empty" style="padding:30px"><p>Chưa có hội thoại. Bấm <b>＋ Thêm đoạn hội thoại</b> rồi dán kịch bản.</p></div>`}`;
        $('tabBody').querySelectorAll('[data-d]').forEach(el => el.addEventListener('input', () => {
            const d = D[+el.dataset.d];
            if (el.dataset.f === 'script') d.lines = parseScript(el.value);
            else d[el.dataset.f] = el.value;
            const info = $('dInfo' + el.dataset.d); if (info) info.innerHTML = dialogueInfo(d);
            markDirty();
        }));
    }
    function dialogueInfo(d) {
        const lines = d.lines || [];
        if (!lines.length) return 'Chưa có câu nào.';
        const speakers = [...new Set(lines.map(l => l.s).filter(Boolean))];
        const noVi = lines.filter(l => !l.vi).length;
        return `${lines.length} câu · nhân vật: ${speakers.length ? speakers.map(esc).join(', ') : '(không có)'}` +
            (noVi ? ` · <span style="color:var(--warn)">${noVi} câu chưa có bản dịch</span>` : ' · đủ bản dịch');
    }
    function addDialogue() { S.lesson.dialogues.push({ id: newId('d'), title: '', audio: '', lines: [] }); markDirty(); renderDialogues(); }
    function moveDialogue(i, d) {
        const D = S.lesson.dialogues, j = i + d;
        if (j < 0 || j >= D.length) return;
        [D[i], D[j]] = [D[j], D[i]]; markDirty(); renderDialogues();
    }
    async function removeDialogue(i) {
        const r = await Swal.fire({ icon: 'question', title: 'Xóa đoạn hội thoại này?', showCancelButton: true, confirmButtonText: 'Xóa', cancelButtonText: 'Hủy', confirmButtonColor: '#dc2626' });
        if (!r.isConfirmed) return;
        S.lesson.dialogues.splice(i, 1); markDirty(); renderDialogues();
    }
    function cleanDialogue(d) {
        return {
            id: d.id || newId('d'), title: String(d.title || '').trim(), audio: String(d.audio || '').trim(),
            lines: (d.lines || []).map(l => ({ s: String(l.s || '').trim(), kr: String(l.kr || '').trim(), vi: String(l.vi || '').trim() })).filter(l => l.kr)
        };
    }

    // ---------- tab nghe
    // Mỗi bài nghe: { id, title, audio, lines (cùng định dạng kịch bản hội thoại), questions }
    // Câu hỏi soạn dạng:
    //   ? 남자는 어디에 가요?        ← câu hỏi
    //   = Người nam đi đâu?          ← (tùy chọn) dịch câu hỏi
    //   - 학교                       ← đáp án sai
    //   * 도서관                     ← đáp án đúng (đúng 1 dòng *)
    //   > Người nam nói 도서관에 가요. ← (tùy chọn) giải thích
    function parseQuestions(text) {
        const qs = [];
        String(text || '').split(/\r?\n/).forEach(raw => {
            const s = raw.trim(); if (!s) return;
            const m = s.match(/^([?？=＝\-*＊>＞])\s*(.*)$/);
            const cur = qs[qs.length - 1];
            if (!m) { if (cur) { if (cur.options.length) cur.options[cur.options.length - 1] += ' ' + s; else cur.q += ' ' + s; } return; }
            const k = m[1], v = m[2].trim();
            if (k === '?' || k === '？') qs.push({ q: v, qvi: '', options: [], answer: -1, explain: '' });
            else if (!cur) return;
            else if (k === '=' || k === '＝') cur.qvi = (cur.qvi ? cur.qvi + ' ' : '') + v;
            else if (k === '>' || k === '＞') cur.explain = (cur.explain ? cur.explain + ' ' : '') + v;
            else { if (k !== '-') cur.answer = cur.options.length; cur.options.push(v); }
        });
        return qs;
    }
    function serializeQuestions(qs) {
        return (qs || []).map(q => ['? ' + q.q, q.qvi ? '= ' + q.qvi : '',
            ...(q.options || []).map((o, i) => (i === q.answer ? '* ' : '- ') + o), q.explain ? '> ' + q.explain : '']
            .filter(Boolean).join('\n')).join('\n\n');
    }
    function renderListening() {
        const D = S.lesson.listening || (S.lesson.listening = []);
        $('lsCount') && ($('lsCount').textContent = D.length);
        $('tabBody').innerHTML = `
            <div class="toolbar">
                <button class="btn primary" onclick="CA.addListening()">＋ Thêm bài nghe</button>
                <span class="grow"></span>
                <span class="hint">Lời thoại soạn giống hội thoại. Câu hỏi: <code>? câu hỏi</code>, <code>= dịch</code>, <code>- đáp án sai</code>, <code>* đáp án đúng</code>, <code>&gt; giải thích</code>.</span>
            </div>
            ${D.length ? D.map((d, i) => `<div class="panel" style="margin-bottom:12px">
                <div class="panel-h">
                    <h2>🎧 Bài nghe ${i + 1}</h2>
                    <span>
                        <button class="btn ghost sm" ${i === 0 ? 'disabled' : ''} onclick="CA.moveListening(${i},-1)">↑</button>
                        <button class="btn ghost sm" ${i === D.length - 1 ? 'disabled' : ''} onclick="CA.moveListening(${i},1)">↓</button>
                        <button class="btn ghost sm danger" onclick="CA.removeListening(${i})">✕</button>
                    </span>
                </div>
                <div class="panel-b" style="display:grid;gap:10px">
                    <div class="editor-head" style="padding:0;grid-template-columns:1fr 1fr">
                        <div class="field"><label>Tiêu đề (tùy chọn)</label><input data-ls="${i}" data-f="title" value="${esc(d.title || '')}" placeholder="VD: 듣기 1 — Ở thư viện"></div>
                        <div class="field"><label>Link audio mp3 (tùy chọn)</label><input data-ls="${i}" data-f="audio" value="${esc(d.audio || '')}" placeholder="https://… (để trống thì web đọc theo vai)"></div>
                    </div>
                    <div class="editor-head" style="padding:0;grid-template-columns:1fr 1fr;align-items:start">
                        <div class="field"><label>Lời thoại</label>
                            <textarea data-ls="${i}" data-f="script" rows="10" class="kr" placeholder="정우: 어디에 가요?&#10;= Bạn đi đâu thế?&#10;유진: 도서관에 가요.">${esc(serializeScript(d.lines))}</textarea></div>
                        <div class="field"><label>Câu hỏi</label>
                            <textarea data-ls="${i}" data-f="questions" rows="10" class="kr" placeholder="? 유진 씨는 어디에 가요?&#10;= Yu-jin đi đâu?&#10;- 학교&#10;* 도서관&#10;- 식당&#10;> 유진: 도서관에 가요.">${esc(serializeQuestions(d.questions))}</textarea></div>
                    </div>
                    <div class="hint" id="lsInfo${i}">${listeningInfo(d)}</div>
                </div></div>`).join('')
                : `<div class="empty" style="padding:30px"><p>Chưa có bài nghe. Bấm <b>＋ Thêm bài nghe</b> rồi dán lời thoại và câu hỏi.</p></div>`}`;
        $('tabBody').querySelectorAll('[data-ls]').forEach(el => el.addEventListener('input', () => {
            const d = D[+el.dataset.ls];
            if (el.dataset.f === 'script') d.lines = parseScript(el.value);
            else if (el.dataset.f === 'questions') d.questions = parseQuestions(el.value);
            else d[el.dataset.f] = el.value;
            const info = $('lsInfo' + el.dataset.ls); if (info) info.innerHTML = listeningInfo(d);
            markDirty();
        }));
    }
    function listeningInfo(d) {
        const qs = d.questions || [];
        const bad = qs.filter(q => q.options.length < 2 || q.answer < 0).length;
        return dialogueInfo(d) + ` · ${qs.length} câu hỏi` +
            (bad ? ` · <span style="color:var(--warn)">${bad} câu hỏi thiếu đáp án (cần ≥ 2 lựa chọn và đúng 1 dòng *)</span>` : '');
    }
    function addListening() { (S.lesson.listening = S.lesson.listening || []).push({ id: newId('ls'), title: '', audio: '', lines: [], questions: [] }); markDirty(); renderListening(); }
    function moveListening(i, d) {
        const D = S.lesson.listening, j = i + d;
        if (j < 0 || j >= D.length) return;
        [D[i], D[j]] = [D[j], D[i]]; markDirty(); renderListening();
    }
    async function removeListening(i) {
        const r = await Swal.fire({ icon: 'question', title: 'Xóa bài nghe này?', showCancelButton: true, confirmButtonText: 'Xóa', cancelButtonText: 'Hủy', confirmButtonColor: '#dc2626' });
        if (!r.isConfirmed) return;
        S.lesson.listening.splice(i, 1); markDirty(); renderListening();
    }
    function cleanListening(d) {
        const base = cleanDialogue({ ...d, id: d.id || newId('ls') });
        base.questions = (d.questions || []).map(q => {
            const options = (q.options || []).map(o => String(o || '').trim()).filter(Boolean);
            const answer = Number.isInteger(q.answer) && q.answer >= 0 && q.answer < options.length ? q.answer : -1;
            return { q: String(q.q || '').trim(), qvi: String(q.qvi || '').trim(), options, answer, explain: String(q.explain || '').trim() };
        }).filter(q => q.q && q.options.length >= 2 && q.answer >= 0);
        return base;
    }
    const keepListening = (d) => d.lines.length || d.questions.length;

    // ---------- tab Đọc / Văn hóa / Phát âm (읽고 쓰기 · 문화 산책 · 발음)
    // reading: { id, title, lines (soạn như kịch bản, không cần tên nhân vật), questions, task, taskVi }
    // culture: { id, title, lines }
    // pron:    { id, title, rule, examples: [{ kr, pr, vi }] } — mỗi ví dụ một dòng: 한국어 [한구거] = nghĩa
    // Nhóm ví dụ: dòng tiêu đề "# Từ mẫu" (w) / "# Luyện câu" (s) / "# Hội thoại" (d); không có tiêu đề thì trang học tự đoán
    const PRON_GROUPS = { w: 'Từ mẫu', s: 'Luyện câu', d: 'Hội thoại' };
    function pronGroupOf(h) { h = h.toLowerCase(); return /hội|thoại|dialog/.test(h) ? 'd' : /câu|sentence/.test(h) ? 's' : /từ|word/.test(h) ? 'w' : ''; }
    function parsePronExamples(text) {
        let g = '';
        return String(text || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean).map(s => {
            if (/^#/.test(s)) { g = pronGroupOf(s.replace(/^#+\s*/, '')); return null; }
            const m = s.match(/^(.*?)\s*(?:\[([^\]]*)\])?\s*(?:[=＝]\s*(.*))?$/);
            const e = { kr: (m ? m[1] : s).trim(), pr: (m && m[2] || '').trim(), vi: (m && m[3] || '').trim() };
            if (g) e.g = g;
            return e;
        }).filter(e => e && e.kr);
    }
    const serializePron = (ex) => {
        let g = '';
        return (ex || []).map(e => {
            const head = e.g && e.g !== g ? `# ${PRON_GROUPS[e.g] || e.g}\n` : '';
            g = e.g || g;
            return head + e.kr + (e.pr ? ` [${e.pr}]` : '') + (e.vi ? ' = ' + e.vi : '');
        }).join('\n');
    };
    function cleanLines(lines) {
        return (lines || []).map(l => ({ kr: String(l.kr || '').trim(), vi: String(l.vi || '').trim() })).filter(l => l.kr || l.vi);
    }
    function cleanExtra(L) {
        const reading = (L.reading || []).map(r => ({
            id: r.id || newId('rd'), title: String(r.title || '').trim(), lines: cleanLines(r.lines),
            questions: cleanListening({ lines: [], questions: r.questions || [] }).questions,
            task: String(r.task || '').trim(), taskVi: String(r.taskVi || '').trim()
        })).filter(r => r.lines.length || r.questions.length || r.task);
        const culture = (L.culture || []).map(c => ({ id: c.id || newId('ct'), title: String(c.title || '').trim(), lines: cleanLines(c.lines) }))
            .filter(c => c.lines.length);
        const pron = (L.pron || []).map(x => ({
            id: x.id || newId('pr'), title: String(x.title || '').trim(), rule: String(x.rule || '').trim(),
            formula: String(x.formula || '').trim(),
            examples: (x.examples || []).map(e => {
                const o = { kr: String(e.kr || '').trim(), pr: String(e.pr || '').trim(), vi: String(e.vi || '').trim() };
                if (PRON_GROUPS[e.g]) o.g = e.g;
                return o;
            }).filter(e => e.kr),
            quiz: cleanListening({ lines: [], questions: x.quiz || [] }).questions
        })).filter(x => x.rule || x.examples.length);
        return { reading, culture, pron, exercises: cleanExercises(L.exercises) };
    }

    // ---------- Bài tập (sách bài tập / workbook)
    // exercises: [{ id, part, sub, no, kr, vi, kind: 'fill'|'choice'|'match'|'free', ex, opts, imgs, items: [{ q, a, o, t }] }]
    //   fill:   q có "___" (mỗi chỗ trống một ô), a = [đáp án từng ô], mỗi đáp án nhiều cách viết cách nhau "/"
    //   choice: o = [lựa chọn], a = số thứ tự đáp án đúng
    //   match:  a = một trong opts (ví dụ ①…④)
    //   free:   a = câu trả lời mẫu (không chấm)
    //   t: câu cho máy đọc (문형 연습). Ảnh minh họa: media[id], media[id + '_2'] … (doc kind 'wb'), imgs = số ảnh
    const EX_KINDS = { fill: '✏️ Điền', choice: '🔘 Chọn', match: '🔗 Nối', free: '💬 Tự do' };
    const EX_PARTS = ['어휘', '문법과 표현', '문형 연습'];
    function cleanExercises(list) {
        const str = (v, n) => String(v == null ? '' : v).trim().slice(0, n || 2000);
        return (list || []).filter(Boolean).map(e => {
            const kind = EX_KINDS[e.kind] ? e.kind : 'fill';
            const opts = kind === 'match' ? (e.opts || []).map(o => str(o, 200)).filter(Boolean) : [];
            const items = (e.items || []).filter(Boolean).map(it => {
                const o = { q: str(it.q) };
                if (kind === 'fill') {
                    const n = Math.max(1, (o.q.match(/___/g) || []).length);
                    const a = (Array.isArray(it.a) ? it.a : [it.a]).map(x => str(x, 500));
                    o.a = Array.from({ length: n }, (_, k) => a[k] || '');
                } else if (kind === 'choice') {
                    o.o = (it.o || []).map(x => str(x, 300)).filter(Boolean);
                    o.a = Math.min(Math.max(0, parseInt(it.a, 10) || 0), Math.max(0, o.o.length - 1));
                } else o.a = str(it.a, 1000);
                if (it.t) o.t = str(it.t, 500);
                if (it.p) o.p = 1; // có ảnh riêng: media[exId + '_i' + (số câu)]
                return o;
            }).filter(it => it.q && (kind !== 'choice' || it.o.length >= 2));
            const out = { id: e.id || newId('ex'), part: str(e.part, 60), sub: str(e.sub, 120), no: str(e.no, 40), kr: str(e.kr, 300), vi: str(e.vi, 300), kind, ex: str(e.ex, 600), items };
            if (opts.length) out.opts = opts;
            const n = parseInt(e.imgs, 10);
            if (n > 0) out.imgs = Math.min(9, n);
            return out;
        }).filter(e => e.items.length || e.kr);
    }
    // Mỗi câu một dòng:  câu hỏi | đáp án | 🔊 câu cho máy đọc (tùy chọn)
    //   Điền: nhiều chỗ trống "___" → đáp án cách nhau "||", nhiều cách viết cách nhau "/"
    //   Chọn: lựa chọn cách nhau ";" — đánh dấu * trước đáp án đúng
    function serializeExItems(e) {
        return (e.items || []).map(it => {
            let a;
            if (e.kind === 'fill') a = (Array.isArray(it.a) ? it.a : [it.a || '']).join(' || ');
            else if (e.kind === 'choice') a = (it.o || []).map((o, k) => (k === it.a ? '*' : '') + o).join(' ; ');
            else a = it.a || '';
            return it.q + ' | ' + a + (it.t ? ' | 🔊 ' + it.t : '');
        }).join('\n');
    }
    function parseExItems(text, kind) {
        return String(text || '').split(/\r?\n/).map(raw => {
            const parts = raw.split(' | ');
            const q = (parts.shift() || '').trim(); if (!q) return null;
            let t = '';
            if (parts.length && /^\s*🔊/.test(parts[parts.length - 1])) t = parts.pop().replace(/^\s*🔊\s*/, '').trim();
            const rest = parts.join(' | ').trim();
            const it = { q };
            if (kind === 'fill') it.a = rest.split('||').map(x => x.trim());
            else if (kind === 'choice') {
                const opts = rest.split(';').map(x => x.trim()).filter(Boolean);
                it.a = Math.max(0, opts.findIndex(o => o.startsWith('*')));
                it.o = opts.map(o => o.replace(/^\*\s*/, ''));
            } else it.a = rest;
            if (t) it.t = t;
            return it;
        }).filter(Boolean);
    }
    function exImgIds(e) { const ids = [e.id]; for (let k = 2; k <= (e.imgs || 1); k++) ids.push(e.id + '_' + k); (e.items || []).forEach((it, k) => { if (it.p) ids.push(e.id + '_i' + (k + 1)); }); return ids; }
    function renderExercises() {
        const D = S.lesson.exercises || (S.lesson.exercises = []);
        $('exCount') && ($('exCount').textContent = D.length);
        const thumbs = (e) => {
            const ids = exImgIds(e).filter(id => S.media && S.media[id]);
            return ids.slice(0, 4).map(id => `<img src="${esc(S.media[id])}" alt="" title="Ảnh minh họa (từ file nhập)" style="height:34px;border-radius:6px;border:1px solid var(--line);vertical-align:middle;margin-right:4px">`).join('')
                + (ids.length > 4 ? `<span class="hint" style="margin-right:6px">+${ids.length - 4} ảnh</span>` : '');
        };
        const ph = {
            fill: '1) 저는 ___ 사람이에요. | 한국\n2) ___ 반갑___. | 만나서 || 습니다\n3) T: 안녕히 가세요. → S: ___. | 안녕히 계세요 | 🔊 안녕히 가세요.',
            choice: '1) 나나(___) 중국 사람이에요. | 은 ; *는', match: '1) 카말 · 요리사 | ②', free: '___ 씨, 한국 사람입니까? | 네, 한국 사람입니다.'
        };
        $('tabBody').innerHTML = `
            <div class="toolbar">
                <button class="btn primary" onclick="CA.addExercise()">＋ Thêm bài tập</button>
                <span class="grow"></span><span class="hint">Mỗi câu một dòng: <code>câu hỏi | đáp án</code>. Chỗ trống <code>___</code>; nhiều chỗ trống: <code>đáp án 1 || đáp án 2</code>; nhiều cách viết: <code>a/b</code>; dạng chọn: <code>A ; *B</code>; máy đọc: <code>| 🔊 câu</code>.</span>
            </div>
            ${D.length ? D.map((e, i) => `<div class="panel" style="margin-bottom:12px">
                <div class="panel-h">
                    <h2>📝 ${i + 1}. ${esc(e.part || '')}${e.sub ? ' · ' + esc(e.sub) : ''} — ${esc(e.no || '')}</h2>
                    <span>
                        ${thumbs(e)}
                        <button class="btn ghost sm" ${i === 0 ? 'disabled' : ''} onclick="CA.moveExercise(${i},-1)">↑</button>
                        <button class="btn ghost sm" ${i === D.length - 1 ? 'disabled' : ''} onclick="CA.moveExercise(${i},1)">↓</button>
                        <button class="btn ghost sm danger" onclick="CA.removeExercise(${i})">✕</button>
                    </span>
                </div>
                <div class="panel-b" style="display:grid;gap:10px">
                    <div class="editor-head" style="padding:0;grid-template-columns:1.2fr 1.6fr .8fr 1fr;align-items:start">
                        <div class="field"><label>Phần</label><input data-e="${i}" data-f="part" class="kr" list="exParts" value="${esc(e.part || '')}"></div>
                        <div class="field"><label>Mục ngữ pháp (tùy chọn)</label><input data-e="${i}" data-f="sub" class="kr" value="${esc(e.sub || '')}"></div>
                        <div class="field"><label>Số</label><input data-e="${i}" data-f="no" class="kr" value="${esc(e.no || '')}"></div>
                        <div class="field"><label>Dạng</label><select data-e="${i}" data-f="kind">${Object.entries(EX_KINDS).map(([k, v]) => `<option value="${k}" ${e.kind === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
                    </div>
                    <div class="editor-head" style="padding:0;grid-template-columns:1fr 1fr;align-items:start">
                        <div class="field"><label>Đề (tiếng Hàn)</label><input data-e="${i}" data-f="kr" class="kr" value="${esc(e.kr || '')}"></div>
                        <div class="field"><label>Đề (tiếng Việt)</label><input data-e="${i}" data-f="vi" value="${esc(e.vi || '')}"></div>
                    </div>
                    <div class="editor-head" style="padding:0;grid-template-columns:${e.kind === 'match' ? '2fr 1fr' : '1fr'};align-items:start">
                        <div class="field"><label>Ví dụ [보기] (tùy chọn)</label><input data-e="${i}" data-f="ex" class="kr" value="${esc(e.ex || '')}"></div>
                        ${e.kind === 'match' ? `<div class="field"><label>Các lựa chọn để nối</label><input data-e="${i}" data-f="opts" class="kr" value="${esc((e.opts || []).join(' ; '))}" placeholder="① ; ② ; ③ ; ④"></div>` : ''}
                    </div>
                    <div class="field"><label>Câu hỏi (${(e.items || []).length})</label><textarea data-e="${i}" data-f="items" rows="${Math.min(14, Math.max(4, (e.items || []).length + 1))}" class="kr" placeholder="${esc(ph[e.kind] || ph.fill)}">${esc(serializeExItems(e))}</textarea></div>
                </div></div>`).join('')
                : `<div class="empty" style="padding:30px"><p>Chưa có bài tập. Bấm <b>＋ Thêm bài tập</b>, hoặc dùng nút <b>📖 Nhập Đọc · Văn hóa · Phát âm · Bài tập</b> ở trang giáo trình.</p></div>`}
            <datalist id="exParts">${EX_PARTS.map(x => `<option value="${x}">`).join('')}</datalist>`;
        $('tabBody').querySelectorAll('[data-e]').forEach(el => el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', () => {
            const e = D[+el.dataset.e], f = el.dataset.f;
            if (f === 'items') { const old = e.items || []; e.items = parseExItems(el.value, e.kind); e.items.forEach((it, k) => { if (old[k] && old[k].p) it.p = 1; }); }
            else if (f === 'opts') e.opts = el.value.split(';').map(x => x.trim()).filter(Boolean);
            else if (f === 'kind') { const txt = serializeExItems(e); e.kind = el.value; e.items = parseExItems(txt, e.kind); markDirty(); renderExercises(); return; }
            else e[f] = el.value;
            markDirty();
        }));
    }
    function addExercise() {
        const D = S.lesson.exercises || (S.lesson.exercises = []);
        const last = D[D.length - 1] || {};
        D.push({ id: newId('ex'), part: last.part || '어휘', sub: last.sub || '', no: '연습 ' + (D.length + 1), kr: '', vi: '', kind: 'fill', ex: '', items: [] });
        markDirty(); renderExercises();
    }
    function moveExercise(i, d) {
        const D = S.lesson.exercises, j = i + d;
        if (j < 0 || j >= D.length) return;
        [D[i], D[j]] = [D[j], D[i]]; markDirty(); renderExercises();
    }
    async function removeExercise(i) {
        const r = await Swal.fire({ icon: 'question', title: 'Xóa bài tập này?', showCancelButton: true, confirmButtonText: 'Xóa', cancelButtonText: 'Hủy', confirmButtonColor: '#dc2626' });
        if (!r.isConfirmed) return;
        S.lesson.exercises.splice(i, 1); markDirty(); renderExercises();
    }
    // văn bản đoạn văn: mỗi câu/đoạn một dòng, dòng "= …" ngay dưới là bản dịch
    function parsePassage(text) {
        const out = [];
        String(text || '').split(/\r?\n/).forEach(raw => {
            const s = raw.trim(); if (!s) return;
            if (/^[=＝]/.test(s)) {
                const vi = s.replace(/^[=＝]\s*/, '');
                if (out.length && !out[out.length - 1].vi) out[out.length - 1].vi = vi; else out.push({ kr: '', vi });
                return;
            }
            out.push({ kr: s, vi: '' });
        });
        return out;
    }
    const serializePassage = (lines) => (lines || []).map(l => (l.kr ? l.kr : '') + (l.vi ? (l.kr ? '\n' : '') + '= ' + l.vi : '')).join('\n');
    const EXTRA = {
        reading: { icon: '📖', name: 'bài đọc', count: 'rdCount', id: 'rd' },
        culture: { icon: '🏮', name: 'mục văn hóa', count: 'ctCount', id: 'ct' },
        pron: { icon: '🗣', name: 'mục phát âm', count: 'prCount', id: 'pr' }
    };
    function renderExtra(kind) {
        const D = S.lesson[kind] || (S.lesson[kind] = []), X = EXTRA[kind];
        $(X.count) && ($(X.count).textContent = D.length);
        const hint = kind === 'pron'
            ? 'Quy tắc viết tự do. Ví dụ: mỗi dòng <code>한국어 [한구거] = tiếng Hàn</code> (phần [ ] và = … tùy chọn).'
            : 'Mỗi câu / đoạn một dòng tiếng Hàn, dòng <code>= …</code> ngay dưới là bản dịch.' + (kind === 'reading' ? ' Câu hỏi soạn như bài nghe.' : '');
        const body = (d, i) => {
            if (kind === 'pron') return `
                <div class="field"><label>Công thức (sơ đồ lớn trên trang học)</label><input data-x="${i}" data-f="formula" class="kr" value="${esc(d.formula || '')}" placeholder="[ㄱ] [ㄷ] [ㅂ] + ㅎ → [ㅋ] [ㅌ] [ㅍ]">
                    <span class="hint">Cách nhau bằng dấu cách; <code>[ㅋ]</code> = âm đọc ra (tô màu), <code>+</code> <code>→</code>, <code>|</code> xuống dòng, <code>_</code> = dấu cách trong một ô, <code>↗ ↘</code> = ngữ điệu.</span></div>
                <div class="field"><label>Quy tắc (giải thích)</label><textarea data-x="${i}" data-f="rule" rows="4">${esc(d.rule || '')}</textarea></div>
                <div class="editor-head" style="padding:0;grid-template-columns:1fr 1fr;align-items:start">
                <div class="field"><label>Ví dụ</label><textarea data-x="${i}" data-f="examples" rows="12" class="kr" placeholder="# Từ mẫu&#10;축하해요 [추카해요] = chúc mừng&#10;# Luyện câu&#10;생일 축하해요. [추카해요] = Chúc mừng sinh nhật.&#10;# Hội thoại&#10;…">${esc(serializePron(d.examples))}</textarea>
                    <span class="hint">Nhóm bằng dòng <code># Từ mẫu</code>, <code># Luyện câu</code>, <code># Hội thoại</code>. Hội thoại một dòng hai lượt: <code>A … — B …</code></span></div>
                <div class="field"><label>Câu hỏi "Đọc thế nào?"</label><textarea data-x="${i}" data-f="quiz" rows="12" class="kr" placeholder="? 축하해요&#10;= Đọc thế nào?&#10;* [추카해요]&#10;- [축하해요]&#10;- [추까해요]">${esc(serializeQuestions(d.quiz))}</textarea>
                    <span class="hint">Soạn như câu hỏi bài nghe. "Nghe &amp; chọn" tự tạo từ ví dụ.</span></div></div>`;
            const passage = `<div class="field"><label>${kind === 'reading' ? 'Bài đọc' : 'Nội dung'}</label>
                <textarea data-x="${i}" data-f="lines" rows="10" class="kr" placeholder="저는 한국어를 공부합니다.&#10;= Tôi học tiếng Hàn.">${esc(serializePassage(d.lines))}</textarea></div>`;
            if (kind === 'culture') return passage;
            return `<div class="editor-head" style="padding:0;grid-template-columns:1fr 1fr;align-items:start">${passage}
                <div class="field"><label>Câu hỏi đọc hiểu</label><textarea data-x="${i}" data-f="questions" rows="10" class="kr" placeholder="? 이 사람은 무엇을 공부해요?&#10;= Người này học gì?&#10;- 영어&#10;* 한국어">${esc(serializeQuestions(d.questions))}</textarea></div></div>
                <div class="editor-head" style="padding:0;grid-template-columns:1fr 1fr;align-items:start">
                <div class="field"><label>Đề luyện viết (tùy chọn)</label><textarea data-x="${i}" data-f="task" rows="3" class="kr">${esc(d.task || '')}</textarea></div>
                <div class="field"><label>Dịch đề viết</label><textarea data-x="${i}" data-f="taskVi" rows="3">${esc(d.taskVi || '')}</textarea></div></div>`;
        };
        $('tabBody').innerHTML = `
            <div class="toolbar">
                <button class="btn primary" onclick="CA.addExtra('${kind}')">＋ Thêm ${X.name}</button>
                <span class="grow"></span><span class="hint">${hint}</span>
            </div>
            ${D.length ? D.map((d, i) => `<div class="panel" style="margin-bottom:12px">
                <div class="panel-h">
                    <h2>${X.icon} ${i + 1}. ${esc(d.title || '')}</h2>
                    <span>
                        ${kind !== 'pron' ? picButton(d.id, i, kind) : ''}
                        <button class="btn ghost sm" ${i === 0 ? 'disabled' : ''} onclick="CA.moveExtra('${kind}',${i},-1)">↑</button>
                        <button class="btn ghost sm" ${i === D.length - 1 ? 'disabled' : ''} onclick="CA.moveExtra('${kind}',${i},1)">↓</button>
                        <button class="btn ghost sm danger" onclick="CA.removeExtra('${kind}',${i})">✕</button>
                    </span>
                </div>
                <div class="panel-b" style="display:grid;gap:10px">
                    <div class="field"><label>Tiêu đề</label><input data-x="${i}" data-f="title" value="${esc(d.title || '')}"></div>
                    ${body(d, i)}
                </div></div>`).join('')
                : `<div class="empty" style="padding:30px"><p>Chưa có ${X.name}. Bấm <b>＋ Thêm ${X.name}</b>, hoặc dùng nút <b>📖 Nhập Đọc · Văn hóa · Phát âm</b> ở trang giáo trình.</p></div>`}`;
        $('tabBody').querySelectorAll('[data-x]').forEach(el => el.addEventListener('input', () => {
            const d = D[+el.dataset.x], f = el.dataset.f;
            if (f === 'lines') d.lines = parsePassage(el.value);
            else if (f === 'questions') d.questions = parseQuestions(el.value);
            else if (f === 'quiz') d.quiz = parseQuestions(el.value);
            else if (f === 'examples') d.examples = parsePronExamples(el.value);
            else d[f] = el.value;
            markDirty();
        }));
    }
    function addExtra(kind) {
        const blank = kind === 'pron' ? { title: '', rule: '', examples: [] } : kind === 'culture' ? { title: '', lines: [] } : { title: '', lines: [], questions: [], task: '', taskVi: '' };
        (S.lesson[kind] = S.lesson[kind] || []).push({ id: newId(EXTRA[kind].id), ...blank }); markDirty(); renderExtra(kind);
    }
    function moveExtra(kind, i, d) {
        const D = S.lesson[kind], j = i + d;
        if (j < 0 || j >= D.length) return;
        [D[i], D[j]] = [D[j], D[i]]; markDirty(); renderExtra(kind);
    }
    async function removeExtra(kind, i) {
        const r = await Swal.fire({ icon: 'question', title: 'Xóa ' + EXTRA[kind].name + ' này?', showCancelButton: true, confirmButtonText: 'Xóa', cancelButtonText: 'Hủy', confirmButtonColor: '#dc2626' });
        if (!r.isConfirmed) return;
        S.lesson[kind].splice(i, 1); markDirty(); renderExtra(kind);
    }

    // ---------- ảnh minh họa của bài (curricula/{id}/media) — lưu ngay, không cần bấm "Lưu bài"
    // Giá trị ảnh: link https://… hoặc data:image/… (ảnh chọn từ máy / dán từ clipboard, đã thu nhỏ)
    async function loadLessonMedia(lid) {
        try {
            const snap = await curCol().doc(S.cur.id).collection('media').where('lesson', '==', lid).get();
            const items = {}, credits = {};
            snap.docs.forEach(d => { Object.assign(items, d.data().items || {}); Object.assign(credits, d.data().credits || {}); });
            if (!S.lesson || S.lesson.id !== lid) return;
            S.media = items; S.credits = credits;
            renderTab();
        } catch (err) { console.warn('Không tải được ảnh của bài:', err); }
    }
    // credits: { id: { t: "tên ảnh — tác giả · giấy phép · nguồn", u: "link trang gốc" } } (ảnh giấy phép mở cần ghi nguồn)
    async function writeLessonMedia(lid, items, credits) {
        credits = credits || {};
        const media = curCol().doc(S.cur.id).collection('media');
        const old = await media.where('lesson', '==', lid).get();
        const wbIds = new Set();
        old.docs.forEach(d => { if (d.data().kind === 'wb') Object.keys(d.data().items || {}).forEach(id => wbIds.add(id)); });
        const docs = []; let cur = {}, size = 0;
        Object.entries(items).forEach(([id, url]) => {
            if (wbIds.has(id)) return;
            if (size + url.length > MEDIA_DOC_BYTES && Object.keys(cur).length) { docs.push(cur); cur = {}; size = 0; }
            cur[id] = url; size += url.length + id.length;
        });
        if (Object.keys(cur).length) docs.push(cur);
        const ops = old.docs.filter(d => d.data().kind !== 'wb').map(d => b => b.delete(d.ref));
        docs.forEach((it, part) => {
            const cr = {};
            Object.keys(it).forEach(id => { const c = credits[id]; if (c && typeof c.t === 'string') cr[id] = { t: c.t.slice(0, 300), u: /^https:\/\//.test(c.u || '') ? String(c.u).slice(0, 500) : '' }; });
            ops.push(b => b.set(media.doc(`${lid}_${part}`), { lesson: lid, part, items: it, credits: cr }));
        });
        await commitInChunks(ops);
    }
    // Ảnh bài tập của một bài: thay toàn bộ doc kind 'wb' của bài đó
    async function writeExerciseMedia(lid, items) {
        const media = curCol().doc(S.cur.id).collection('media');
        const old = await media.where('lesson', '==', lid).get();
        const docs = []; let cur = {}, size = 0;
        Object.entries(items).forEach(([id, url]) => {
            if (size + url.length > MEDIA_DOC_BYTES && Object.keys(cur).length) { docs.push(cur); cur = {}; size = 0; }
            cur[id] = url; size += url.length + id.length;
        });
        if (Object.keys(cur).length) docs.push(cur);
        const ops = old.docs.filter(d => d.data().kind === 'wb').map(d => b => b.delete(d.ref));
        docs.forEach((it, part) => ops.push(b => b.set(media.doc(lid + '_wb_' + part), { lesson: lid, part: 100 + part, kind: 'wb', items: it, credits: {} })));
        await commitInChunks(ops);
    }
    function picButton(id, i, kind) {
        const u = (S.media || {})[id];
        const title = kind === 'dialogue' ? 'Tranh minh họa đoạn hội thoại' : kind === 'word' ? 'Ảnh minh họa của từ' : 'Ảnh minh họa';
        return u
            ? `<button class="pic-btn has" title="${title} — bấm để đổi" onclick="CA.editImage('${kind}',${i})"><img src="${esc(u)}" alt=""></button>`
            : `<button class="pic-btn" title="${title} — bấm để thêm" onclick="CA.editImage('${kind}',${i})">🖼</button>`;
    }
    const isImageValue = (v) => /^https:\/\/\S+$/i.test(v) || /^data:image\/(png|jpe?g|gif|webp);base64,/i.test(v);
    function loadImage(src) {
        return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('load')); im.src = src; });
    }
    async function shrinkToDataUrl(src, maxSide) {
        const im = await loadImage(src);
        const k = Math.min(1, maxSide / Math.max(im.naturalWidth, im.naturalHeight));
        const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
        const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
        return c.toDataURL('image/jpeg', 0.8);
    }
    const readFileAsDataUrl = (f) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });

    async function editImage(kind, i) {
        const L = S.lesson; if (!L) return;
        const item = kind === 'dialogue' ? L.dialogues[i] : kind === 'word' ? L.words[i] : (L[kind] || [])[i];
        if (!item) return;
        if (!item.id) item.id = newId(kind === 'dialogue' ? 'd' : kind === 'word' ? 'w' : kind.slice(0, 2));
        const label = kind === 'word' ? (item.word || 'Từ ' + (i + 1)) : (item.title || 'Mục ' + (i + 1));
        const maxSide = kind === 'word' ? 300 : 720;
        const current = (S.media || {})[item.id] || '';
        let value = current;
        const res = await Swal.fire({
            title: '🖼 Ảnh: ' + esc(label), width: 'min(560px, 96vw)',
            html: `<div class="sw-form">
                <div class="img-prev" id="imgPrev">${current ? `<img src="${esc(current)}" alt="">` : '<span class="hint">Chưa có ảnh</span>'}</div>
                <div class="field"><label>Dán link ảnh (https://…)</label>
                    <input id="imgUrl" value="${current.startsWith('https://') ? esc(current) : ''}" placeholder="https://…/anh.jpg"></div>
                <div class="hint">Hoặc <label class="btn sm" style="display:inline-flex;cursor:pointer">📁 Chọn ảnh từ máy<input type="file" id="imgFile" accept="image/*" style="display:none"></label>
                    — hoặc bấm vào ô này rồi <b>Ctrl+V</b> để dán ảnh vừa copy. Ảnh từ máy được thu nhỏ còn ${maxSide}px.</div>
                <div class="hint">Mẹo: link phải là link trực tiếp tới file ảnh (chuột phải vào ảnh → "Sao chép địa chỉ hình ảnh").</div>
            </div>`,
            showCancelButton: true, showDenyButton: !!current,
            confirmButtonText: 'Lưu ảnh', denyButtonText: 'Xóa ảnh', cancelButtonText: 'Hủy', focusConfirm: false,
            didOpen: (popup) => {
                // tìm trong chính hộp thoại này (hộp thoại có thể đã bị thay nếu người dùng bấm quá nhanh)
                const q = (id) => popup.querySelector("#" + id);
                const prev = q("imgPrev"), url = q("imgUrl"), file = q("imgFile");
                if (!prev || !url || !file) return;
                const show = (src) => { value = src; prev.innerHTML = src ? `<img src="${esc(src)}" alt="">` : '<span class="hint">Chưa có ảnh</span>'; };
                const fromBlob = async (blob) => {
                    try { show(await shrinkToDataUrl(await readFileAsDataUrl(blob), maxSide)); url.value = ''; }
                    catch (e) { Swal.showValidationMessage('Không đọc được file ảnh này'); }
                };
                url.addEventListener('input', e => { const v = e.target.value.trim(); if (v) show(v); });
                file.addEventListener('change', e => { const f = e.target.files[0]; if (f) fromBlob(f); });
                popup.addEventListener('paste', e => {
                    const f = [...((e.clipboardData || {}).items || [])].find(x => x.kind === 'file' && x.type.startsWith('image/'));
                    if (f) { e.preventDefault(); fromBlob(f.getAsFile()); }
                });
            },
            preConfirm: async () => {
                // ô link có chữ thì ưu tiên link (đọc thẳng từ ô, không phụ thuộc sự kiện input)
                const v = String((($('imgUrl') || {}).value || '').trim() || value || '').trim();
                if (!v) { Swal.showValidationMessage('Chưa có ảnh: dán link, chọn file hoặc Ctrl+V'); return false; }
                if (!isImageValue(v)) { Swal.showValidationMessage('Link phải bắt đầu bằng https:// (hoặc dùng ảnh từ máy)'); return false; }
                try { await loadImage(v); } catch (e) { Swal.showValidationMessage('Không tải được ảnh từ link này — hãy dùng link trực tiếp tới file ảnh'); return false; }
                return v;
            }
        });
        if (!res.isConfirmed && !res.isDenied) return;
        const items = Object.assign({}, S.media || {});
        const credits = Object.assign({}, S.credits || {});
        delete credits[item.id]; // ảnh mới do giáo viên chọn → không còn nguồn cũ
        if (res.isDenied) delete items[item.id]; else items[item.id] = res.value;
        try {
            loading('Đang lưu ảnh…');
            await writeLessonMedia(L.id, items, credits);
            S.media = items; S.credits = credits;
            Swal.close();
            toast(res.isDenied ? 'Đã xóa ảnh' : 'Đã lưu ảnh');
            renderTab();
        } catch (err) { fail(err); }
    }

    // ---------- tab từ vựng
    function renderWords() {
        const W = S.lesson.words;
        const seen = {}, dup = new Set();
        W.forEach((w, i) => { const k = normWord(w.word); if (!k) return; if (k in seen) { dup.add(i); dup.add(seen[k]); } else seen[k] = i; });
        $('wCount') && ($('wCount').textContent = W.length);
        const rows = W.map((w, i) => `<tr class="${dup.has(i) ? 'dup' : ''}" title="${dup.has(i) ? 'Từ bị trùng trong bài' : ''}">
            <td class="idx"><span class="grip" data-drag="${i}" title="Kéo để đổi vị trí">${i + 1}</span></td>
            <td class="pic">${picButton(w.id, i, "word")}</td>
            <td><input class="kr" data-i="${i}" data-f="word" value="${esc(w.word)}" placeholder="단어"></td>
            <td><input data-i="${i}" data-f="meaning" value="${esc(w.meaning)}" placeholder="Nghĩa"></td>
            <td class="col-ex"><input class="kr" data-i="${i}" data-f="ex_kr" value="${esc(w.ex_kr)}" placeholder="예문"></td>
            <td class="col-ex"><input data-i="${i}" data-f="ex_vn" value="${esc(w.ex_vn)}" placeholder="Dịch ví dụ"></td>
            <td class="ops">
                <button class="btn ghost sm" ${i === 0 ? 'disabled' : ''} onclick="CA.moveWord(${i},-1)">↑</button>
                <button class="btn ghost sm" ${i === W.length - 1 ? 'disabled' : ''} onclick="CA.moveWord(${i},1)">↓</button>
                <button class="btn ghost sm danger" onclick="CA.removeWord(${i})">✕</button>
            </td></tr>`).join('');
        $('tabBody').innerHTML = `
            <div class="toolbar">
                <button class="btn primary" onclick="CA.addWordRow()">＋ Thêm dòng</button>
                <button class="btn" onclick="CA.bulkPaste()">📋 Dán danh sách</button>
                ${dup.size ? `<button class="btn" onclick="CA.removeDuplicates()">🧹 Xóa ${dup.size} dòng trùng</button>` : ''}
                <span class="grow"></span>
                <span class="hint">Ô vàng = từ bị trùng. Dòng để trống từ sẽ bị bỏ khi lưu. Bấm 🖼 để thêm / đổi ảnh (lưu ngay). Kéo ⋮⋮ ở cột số để đổi vị trí từ.</span>
            </div>
            ${W.length ? `<div style="overflow-x:auto"><table class="words">
                <thead><tr><th>#</th><th title="Ảnh minh họa">Ảnh</th><th>Từ (한국어)</th><th>Nghĩa</th><th class="col-ex">Ví dụ</th><th class="col-ex">Dịch ví dụ</th><th></th></tr></thead>
                <tbody id="wordsBody">${rows}</tbody></table></div>`
                : `<div class="empty" style="padding:30px"><p>Chưa có từ vựng. Bấm <b>📋 Dán danh sách</b> để thêm nhanh nhiều từ.</p></div>`}`;
        const body = $('wordsBody');
        if (body) {
            body.addEventListener('input', e => {
                const t = e.target; if (!t.dataset || t.dataset.i == null) return;
                W[+t.dataset.i][t.dataset.f] = t.value; markDirty();
            });
            body.addEventListener('keydown', e => {
                // Enter ở ô cuối cùng → thêm dòng mới
                if (e.key === 'Enter' && e.target.dataset && +e.target.dataset.i === W.length - 1) { e.preventDefault(); addWordRow(); }
            });
            body.addEventListener('pointerdown', e => {
                const g = e.target.closest('.grip'); if (!g || e.button > 0) return;
                e.preventDefault(); dragWord(body, +g.dataset.drag, e);
            });
        }
    }
    // Kéo dòng từ vựng bằng tay nắm ở cột số thứ tự (chuột lẫn cảm ứng)
    function dragWord(body, from, ev) {
        const rows = [...body.rows], table = body.closest('table');
        const src = rows[from]; let to = from;
        src.classList.add('drag-src'); table.classList.add('dragging');
        const clear = () => rows.forEach(r => r.classList.remove('drop-before', 'drop-after'));
        const scroller = document.scrollingElement;
        let lastY = ev.clientY, raf = 0;
        const target = (y) => {
            let k = rows.length;
            for (let i = 0; i < rows.length; i++) { const b = rows[i].getBoundingClientRect(); if (y < b.top + b.height / 2) { k = i; break; } }
            to = k > from ? k - 1 : k; // vị trí mới sau khi rút dòng ra
            return k;
        };
        const update = () => {
            const y = lastY; clear();
            const k = target(y);
            if (to !== from) { if (k < rows.length) rows[k].classList.add('drop-before'); else rows[rows.length - 1].classList.add('drop-after'); }
            // tự cuộn khi kéo sát mép màn hình
            const edge = 60, h = window.innerHeight;
            if (y < edge) scroller.scrollTop -= (edge - y) / 4; else if (y > h - edge) scroller.scrollTop += (y - h + edge) / 4;
            raf = (y < edge || y > h - edge) ? requestAnimationFrame(update) : 0;
        };
        const move = e => { lastY = e.clientY; if (!raf) raf = requestAnimationFrame(update); };
        const end = e => {
            window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end);
            if (raf) cancelAnimationFrame(raf);
            clear(); src.classList.remove('drag-src'); table.classList.remove('dragging');
            if (e.type === 'pointerup') target(e.clientY);
            if (e.type === 'pointerup' && to !== from) {
                const W = S.lesson.words; const [w] = W.splice(from, 1); W.splice(to, 0, w);
                markDirty(); renderWords();
            }
        };
        window.addEventListener('pointermove', move); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
    }

    function addWordRow() {
        S.lesson.words.push({ id: newId('w'), word: '', meaning: '', ex_kr: '', ex_vn: '' });
        markDirty(); renderWords();
        const inputs = document.querySelectorAll('#wordsBody input[data-f="word"]');
        if (inputs.length) inputs[inputs.length - 1].focus();
    }
    function moveWord(i, d) {
        const W = S.lesson.words, j = i + d;
        if (j < 0 || j >= W.length) return;
        [W[i], W[j]] = [W[j], W[i]]; markDirty(); renderWords();
    }
    function removeWord(i) { S.lesson.words.splice(i, 1); markDirty(); renderWords(); }
    function removeDuplicates() {
        const seen = new Set();
        S.lesson.words = S.lesson.words.filter(w => { const k = normWord(w.word); if (!k) return true; if (seen.has(k)) return false; seen.add(k); return true; });
        markDirty(); renderWords();
    }

    // Dán: mỗi dòng "từ<TAB>nghĩa[<TAB>ví dụ<TAB>dịch]" hoặc "từ : nghĩa" / "từ - nghĩa" / "từ = nghĩa"
    function parseLine(line) {
        let s = line.replace(/^\s*(\d+[.)]|[-•*])\s+/, '').trim();
        if (!s) return null;
        let parts;
        if (s.includes('\t')) parts = s.split('\t').map(x => x.trim());
        else {
            const m = s.match(/^(.+?)\s*(?:\s[-–—]\s|:|=)\s*(.+)$/);
            parts = m ? [m[1].trim(), m[2].trim()] : [s];
        }
        const [word, meaning, ex_kr, ex_vn] = parts;
        if (!word || !meaning) return { bad: true, raw: line };
        return { word: normWord(word), meaning, ex_kr: ex_kr || '', ex_vn: ex_vn || '' };
    }
    function parsePaste(text, skipExisting) {
        const existing = new Set(S.lesson.words.map(w => normWord(w.word)));
        const out = [], seen = new Set();
        text.split(/\r?\n/).forEach(line => {
            const p = parseLine(line);
            if (!p) return;
            if (p.bad) return out.push(p);
            if (seen.has(p.word) || (skipExisting && existing.has(p.word))) return out.push({ ...p, skip: true });
            seen.add(p.word); out.push(p);
        });
        return out;
    }

    async function bulkPaste() {
        const preview = () => {
            const items = parsePaste($('pasteArea').value, $('pasteSkip').checked);
            const ok = items.filter(x => !x.bad && !x.skip).length;
            $('pasteSummary').textContent = items.length ? `${ok} từ sẽ được thêm` +
                (items.some(x => x.skip) ? ` · ${items.filter(x => x.skip).length} trùng (bỏ qua)` : '') +
                (items.some(x => x.bad) ? ` · ${items.filter(x => x.bad).length} dòng lỗi` : '') : '';
            $('pastePreview').innerHTML = items.slice(0, 200).map(x => x.bad
                ? `<div class="bad">⚠ Không tách được nghĩa: ${esc(x.raw)}</div>`
                : `<div class="${x.skip ? 'skip' : ''}"><b class="kr">${esc(x.word)}</b><span>${esc(x.meaning)}</span>${x.skip ? '<span>(trùng)</span>' : ''}</div>`).join('');
        };
        const { value } = await Swal.fire({
            title: '📋 Dán danh sách từ vựng', width: 'min(720px, 96vw)',
            html: `<div class="sw-form">
                <div class="hint">Mỗi dòng một từ. Dán thẳng từ Excel/Google Sheets (cột: Từ | Nghĩa | Ví dụ | Dịch ví dụ),
                    hoặc gõ dạng <code>사과 : quả táo</code>, <code>사과 - quả táo</code>, <code>사과 = quả táo</code>.</div>
                <textarea id="pasteArea" rows="10" class="kr" placeholder="학교\ttrường học\n선생님 : giáo viên\n학생 - học sinh"></textarea>
                <label style="display:flex;gap:6px;align-items:center;font-size:.9em"><input type="checkbox" id="pasteSkip" checked style="width:auto"> Bỏ qua từ đã có trong bài</label>
                <div class="hint" id="pasteSummary"></div>
                <div class="paste-preview" id="pastePreview"></div>
            </div>`,
            showCancelButton: true, confirmButtonText: 'Thêm vào bài', cancelButtonText: 'Hủy', focusConfirm: false,
            didOpen: () => { $('pasteArea').addEventListener('input', preview); $('pasteSkip').addEventListener('change', preview); $('pasteArea').focus(); },
            preConfirm: () => {
                const items = parsePaste($('pasteArea').value, $('pasteSkip').checked).filter(x => !x.bad && !x.skip);
                if (!items.length) { Swal.showValidationMessage('Không có từ hợp lệ để thêm'); return false; }
                return items;
            }
        });
        if (!value) return;
        value.forEach(x => S.lesson.words.push({ id: newId('w'), word: x.word, meaning: x.meaning, ex_kr: x.ex_kr, ex_vn: x.ex_vn }));
        markDirty(); renderWords();
        toast(`Đã thêm ${value.length} từ — nhớ bấm Lưu bài`, 'info');
    }

    // ---------- tab ngữ pháp
    function renderGrammar() {
        const G = S.lesson.grammar;
        $('gCount') && ($('gCount').textContent = G.length);
        $('tabBody').innerHTML = `
            <div class="toolbar">
                <button class="btn primary" onclick="CA.pickFromLibrary()">📗 Chọn từ Thư viện ngữ pháp</button>
                <button class="btn" onclick="CA.editGrammar(-1)">✍️ Tự soạn</button>
            </div>
            ${G.length ? G.map((g, i) => `<div class="gram-item">
                <span class="badge">${i + 1}</span>
                <div style="flex:1;min-width:0"><div class="t kr">${esc(g.title)}</div>
                    <div class="src">${g.libId ? '📗 Từ thư viện: ' + esc(g.libId) : '✍️ Tự soạn'}</div></div>
                <button class="btn ghost sm" onclick="CA.previewGrammar(${i})">👁</button>
                <button class="btn ghost sm" onclick="CA.editGrammar(${i})">✎</button>
                <button class="btn ghost sm" ${i === 0 ? 'disabled' : ''} onclick="CA.moveGrammar(${i},-1)">↑</button>
                <button class="btn ghost sm" ${i === G.length - 1 ? 'disabled' : ''} onclick="CA.moveGrammar(${i},1)">↓</button>
                <button class="btn ghost sm danger" onclick="CA.removeGrammar(${i})">✕</button>
            </div>`).join('') : `<div class="empty" style="padding:30px"><p>Chưa có ngữ pháp. Chọn từ thư viện (${libLookup().length} điểm ngữ pháp có sẵn) hoặc tự soạn.</p></div>`}`;
    }

    function grammarFromLib(g) {
        return { id: newId('g'), libId: g.id, title: g.korean + (g.vietnamese ? ' - ' + g.vietnamese : ''), contentHtml: g.content || '' };
    }

    async function pickFromLibrary() {
        const lib = libLookup();
        if (!lib.length) return Swal.fire('Không có thư viện', 'Không tải được grammar-library.js', 'error');
        let added = 0;
        const draw = () => {
            const q = $('libSearch').value.trim().toLowerCase();
            const lv = $('libLevel').value;
            const have = new Set(S.lesson.grammar.map(g => g.libId).filter(Boolean));
            const rows = lib.filter(g => (!lv || String(g.level) === lv) &&
                (!q || (g.korean + ' ' + g.vietnamese + ' ' + g.id).toLowerCase().includes(q)));
            $('libList').innerHTML = rows.length ? rows.map(g => `<div class="lib-row ${have.has(g.id) ? 'added' : ''}">
                <span class="k kr">${esc(g.korean)}</span><span class="v">${esc(g.vietnamese)}</span>
                <span class="badge">${esc(GRAMMAR_LEVELS[g.level] || '')}</span>
                ${have.has(g.id) ? '<span class="badge public">Đã thêm</span>' : `<button class="btn sm" data-add="${esc(g.id)}">＋ Thêm</button>`}
            </div>`).join('') : '<div class="hint" style="padding:12px">Không tìm thấy.</div>';
        };
        await Swal.fire({
            title: '📗 Thư viện ngữ pháp', width: 'min(760px, 96vw)',
            html: `<div class="sw-form">
                <div class="row2"><input id="libSearch" placeholder="Tìm: 은/는, -고 싶다, muốn…">
                    <select id="libLevel"><option value="">Tất cả cấp độ</option>${Object.entries(GRAMMAR_LEVELS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div>
                <div class="lib-list" id="libList"></div>
            </div>`,
            confirmButtonText: 'Xong', focusConfirm: false,
            didOpen: () => {
                $('libSearch').addEventListener('input', draw);
                $('libLevel').addEventListener('change', draw);
                $('libList').addEventListener('click', e => {
                    const id = e.target.dataset && e.target.dataset.add; if (!id) return;
                    const g = lib.find(x => x.id === id); if (!g) return;
                    S.lesson.grammar.push(grammarFromLib(g)); added++; markDirty(); draw();
                });
                draw(); $('libSearch').focus();
            }
        });
        renderGrammar();
        if (added) toast(`Đã thêm ${added} ngữ pháp — nhớ bấm Lưu bài`, 'info');
    }

    function previewGrammar(i) {
        const g = S.lesson.grammar[i];
        Swal.fire({ title: esc(g.title), width: 'min(820px, 96vw)', html: `<div class="gram-preview kr">${g.contentHtml || '<i>(Chưa có nội dung)</i>'}</div>`, confirmButtonText: 'Đóng' });
    }

    async function editGrammar(i) {
        const isNew = i < 0;
        const g = isNew ? { id: newId('g'), libId: null, title: '', contentHtml: '' } : S.lesson.grammar[i];
        const { value } = await Swal.fire({
            title: isNew ? '✍️ Ngữ pháp tự soạn' : '✎ Sửa ngữ pháp', width: 'min(820px, 96vw)',
            html: `<div class="sw-form">
                <div class="field"><label>Tiêu đề</label><input id="gTitle" class="kr" value="${esc(g.title)}" placeholder="VD: -고 싶다 - Muốn làm gì"></div>
                <div class="field"><label>Nội dung (HTML)</label><textarea id="gHtml" rows="14" class="kr" style="font-family:ui-monospace,monospace;font-size:.85em">${esc(g.contentHtml)}</textarea></div>
                ${g.libId ? '<div class="hint">Nội dung lấy từ thư viện. Chỉnh ở đây chỉ áp dụng cho giáo trình này.</div>' : ''}
            </div>`,
            showCancelButton: true, confirmButtonText: 'Xong', cancelButtonText: 'Hủy', focusConfirm: false,
            preConfirm: () => {
                const title = $('gTitle').value.trim();
                if (!title) { Swal.showValidationMessage('Nhập tiêu đề'); return false; }
                return { title, contentHtml: $('gHtml').value };
            }
        });
        if (!value) return;
        Object.assign(g, value);
        if (isNew) S.lesson.grammar.push(g);
        markDirty(); renderGrammar();
    }
    function moveGrammar(i, d) {
        const G = S.lesson.grammar, j = i + d;
        if (j < 0 || j >= G.length) return;
        [G[i], G[j]] = [G[j], G[i]]; markDirty(); renderGrammar();
    }
    function removeGrammar(i) { S.lesson.grammar.splice(i, 1); markDirty(); renderGrammar(); }

    // ---------- lưu bài
    function cleanWord(w) {
        const o = { id: w.id || newId('w'), word: normWord(w.word), meaning: String(w.meaning || '').trim(), ex_kr: String(w.ex_kr || '').trim(), ex_vn: String(w.ex_vn || '').trim() };
        if (w.definition) o.definition = String(w.definition);
        return o;
    }
    function cleanGrammar(g) {
        return { id: g.id || newId('g'), title: String(g.title || '').trim(), contentHtml: String(g.contentHtml || ''), libId: g.libId || null };
    }

    async function saveLesson() {
        const L = S.lesson, c = S.cur;
        const title = L.title.trim();
        if (!title) return Swal.fire('Thiếu tên bài', 'Vui lòng nhập tên bài.', 'info');
        const words = L.words.map(cleanWord).filter(w => w.word);
        const grammar = L.grammar.map(cleanGrammar).filter(g => g.title);
        const dialogues = (L.dialogues || []).map(cleanDialogue).filter(d => d.lines.length);
        const listening = (L.listening || []).map(cleanListening).filter(keepListening);
        const extra = cleanExtra(L);
        const noMeaning = words.filter(w => !w.meaning).length;
        if (noMeaning) {
            const r = await Swal.fire({ icon: 'question', title: `${noMeaning} từ chưa có nghĩa`, text: 'Vẫn lưu?', showCancelButton: true, confirmButtonText: 'Vẫn lưu', cancelButtonText: 'Quay lại sửa' });
            if (!r.isConfirmed) return;
        }
        const payload = { title, stage: L.stage, words, grammar, dialogues, listening, ...extra, version: (L.version || 0) + 1 };
        if (bytesOf(payload) > MAX_LESSON_BYTES) {
            return Swal.fire('Bài quá lớn', 'Nội dung bài vượt giới hạn ~1MB của Firestore. Hãy tách bớt ngữ pháp sang bài khác.', 'error');
        }
        const btn = $('saveBtn'); btn.disabled = true; btn.textContent = 'Đang lưu…';
        try {
            const units = clone(c.units || []).map(u => u.id === L.id
                ? { ...u, title, stage: L.stage, wordCount: words.length, grammarCount: grammar.length, dialogueCount: dialogues.length, listeningCount: listening.length, readingCount: extra.reading.length } : u);
            const b = db.batch();
            b.set(curCol().doc(c.id).collection('lessons').doc(L.id), { ...payload, updatedAt: FV.serverTimestamp() }, { merge: true });
            b.update(curCol().doc(c.id), { units, version: FV.increment(1), updatedAt: FV.serverTimestamp() });
            await b.commit();
            c.units = units; c.version = (c.version || 0) + 1;
            Object.assign(L, { title, words, grammar, dialogues, listening, ...extra, version: payload.version });
            S.dirty = false;
            renderSidebar(); renderLesson();
            toast('Đã lưu bài');
        } catch (err) {
            btn.disabled = false; btn.textContent = '💾 Lưu bài';
            fail(err);
        }
    }

    // ------------------------------------------------------------------ tạo giáo trình từ dữ liệu (dùng chung cho Import + Chuyển lớp)
    async function createCurriculumFromData(meta, lessons, source) {
        const curId = newId('cur_');
        const ref = curCol().doc(curId);
        const stages = [];
        const units = [];
        const ops = [];
        lessons.forEach(l => {
            const stage = String(l.stage || '').trim();
            if (stage && !stages.includes(stage)) stages.push(stage);
            const id = newId('l_');
            const words = (l.words || []).map(cleanWord).filter(w => w.word);
            const grammar = (l.grammar || []).map(cleanGrammar).filter(g => g.title);
            const dialogues = (l.dialogues || []).map(cleanDialogue).filter(d => d.lines.length);
            const listening = (l.listening || []).map(cleanListening).filter(keepListening);
            const doc = { title: String(l.title || 'Bài').trim(), stage, words, grammar, dialogues, listening, ...cleanExtra(l), version: 1 };
            if (bytesOf(doc) > MAX_LESSON_BYTES) throw new Error(`Bài "${doc.title}" vượt giới hạn 1MB — hãy tách nhỏ.`);
            units.push({ id, title: doc.title, stage, wordCount: words.length, grammarCount: grammar.length, dialogueCount: dialogues.length, listeningCount: listening.length });
            ops.push(b => b.set(ref.collection('lessons').doc(id), { ...doc, updatedAt: FV.serverTimestamp() }));
        });
        await commitInChunks(ops);
        await ref.set({
            title: meta.title, level: meta.level || 'other', icon: meta.icon || '📘', description: meta.description || '',
            order: meta.order ?? 999,
            stages, units, version: 1, ...(source ? { source } : {}),
            ownerUid: auth.currentUser.uid, createdAt: FV.serverTimestamp(), updatedAt: FV.serverTimestamp()
        });
        return curId;
    }

    // ------------------------------------------------------------------ ⭐ Chuyển lớp 1:1 thành giáo trình
    async function convertFromClass() {
        if (!(await confirmDiscard())) return;
        let folders;
        try {
            loading('Đang tải danh sách lớp…');
            const snap = await db.collection('shared_folders').get();
            folders = snap.docs.map(d => ({ id: d.id, ...d.data() }))
                .filter(f => (f.lessons || []).length)
                .sort((a, b) => String(a.name).localeCompare(String(b.name), 'vi'));
            Swal.close();
        } catch (err) { return fail(err); }
        if (!folders.length) return Swal.fire('Chưa có lớp nào', 'Không có thư mục lớp 1:1 nào có bài học.', 'info');

        const { value: folderId } = await Swal.fire({
            title: '⭐ Chọn lớp 1:1 để chuyển', width: 'min(560px, 94vw)',
            html: `<div class="hint" style="text-align:left;margin-bottom:8px">Từ vựng và ngữ pháp của lớp sẽ được <b>sao chép</b> sang một giáo trình mới.
                   Lớp gốc và tiến độ của học viên không bị thay đổi.</div>`,
            input: 'select', inputOptions: Object.fromEntries(folders.map(f => [f.id, `${f.name} (${f.lessons.length} bài)`])),
            showCancelButton: true, confirmButtonText: 'Tiếp tục', cancelButtonText: 'Hủy'
        });
        if (!folderId) return;
        const folder = folders.find(f => f.id === folderId);

        let wordsBy = {}, gramBy = {};
        try {
            loading('Đang đọc nội dung lớp…');
            const fref = db.collection('shared_folders').doc(folderId);
            const [ws, gs] = await Promise.all([fref.collection('words').get(), fref.collection('grammar').get()]);
            ws.docs.forEach(d => {
                const w = d.data();
                if (!w.word || w.word === '__folder_marker__') return;
                (wordsBy[w.listName] = wordsBy[w.listName] || []).push({ ...w, id: d.id });
            });
            gs.docs.forEach(d => {
                if (d.id.startsWith('raw_')) return; // bản nháp dán thô của trình soạn ngữ pháp
                const g = d.data();
                if (!g.title && !g.contentHtml) return;
                (gramBy[g.listName] = gramBy[g.listName] || []).push({ ...g, id: d.id });
            });
            Swal.close();
        } catch (err) { return fail(err); }

        const subs = [...(folder.subFolders || [])].sort((a, b) => b.length - a.length); // ưu tiên tiền tố dài nhất
        const split = (name) => {
            const sf = subs.find(s => name.startsWith(s + '/'));
            return sf ? { stage: sf, title: name.slice(sf.length + 1) } : { stage: '', title: name };
        };
        const lessonNames = folder.lessons;
        const lessonRows = lessonNames.map((n, i) => {
            const p = split(n);
            return `<label><input type="checkbox" data-i="${i}" checked>
                <span>${p.stage ? `<span class="badge">${esc(p.stage)}</span> ` : ''}${esc(p.title)}</span>
                <span class="c">${(wordsBy[n] || []).length} từ · ${(gramBy[n] || []).length} NP</span></label>`;
        }).join('');

        const { value: form } = await Swal.fire({
            title: '⭐ ' + esc(folder.name), width: 'min(640px, 96vw)',
            html: `<div class="sw-form">
                <div class="row2">
                    <div class="field"><label>Tên giáo trình mới</label><input id="cvTitle" value="${esc(folder.name)}"></div>
                    <div class="field"><label>Cấp độ</label><select id="cvLevel">${levelOptions('socap1')}</select></div>
                </div>
                <div class="field"><label>Chọn bài cần chuyển</label>
                    <div style="display:flex;gap:6px;margin-bottom:6px">
                        <button type="button" class="btn sm" id="cvAll">Chọn tất cả</button>
                        <button type="button" class="btn sm" id="cvNone">Bỏ chọn</button></div>
                    <div class="check-list" id="cvList">${lessonRows}</div></div>
                <div class="hint">Giáo trình mới ở chế độ 🔒 Riêng tư. Kiểm tra lại rồi đổi sang 👥 Học viên khi sẵn sàng.</div>
            </div>`,
            showCancelButton: true, confirmButtonText: 'Tạo giáo trình', cancelButtonText: 'Hủy', focusConfirm: false,
            didOpen: () => {
                const set = (v) => document.querySelectorAll('#cvList input').forEach(x => { x.checked = v; });
                $('cvAll').onclick = () => set(true); $('cvNone').onclick = () => set(false);
            },
            preConfirm: () => {
                const title = $('cvTitle').value.trim();
                const picked = [...document.querySelectorAll('#cvList input:checked')].map(x => +x.dataset.i);
                if (!title) { Swal.showValidationMessage('Nhập tên giáo trình'); return false; }
                if (!picked.length) { Swal.showValidationMessage('Chọn ít nhất một bài'); return false; }
                return { title, level: $('cvLevel').value, picked };
            }
        });
        if (!form) return;

        const lib = libLookup();
        const findLib = (title) => {
            const t = String(title || '').trim();
            const g = lib.find(x => t === x.korean || t.startsWith(x.korean + ' - '));
            return g ? g.id : null;
        };
        const lessons = form.picked.map(i => {
            const name = lessonNames[i];
            const p = split(name);
            return {
                title: p.title, stage: p.stage,
                // Giữ nguyên ID từ của lớp gốc → Giai đoạn 2 có thể liên kết lại lớp này mà không mất tiến độ
                words: (wordsBy[name] || []).sort((a, b) => (a.order || 0) - (b.order || 0))
                    .map(w => ({ id: w.id, word: w.word, meaning: w.meaning || '', ex_kr: w.ex_kr || '', ex_vn: w.ex_vn || '', definition: w.definition || '' })),
                grammar: (gramBy[name] || []).sort((a, b) => (a.order || 0) - (b.order || 0))
                    .map(g => ({ id: g.id, title: g.title || '(Không tiêu đề)', contentHtml: g.contentHtml || '', libId: findLib(g.title) }))
            };
        });
        try {
            loading('Đang tạo giáo trình…');
            const id = await createCurriculumFromData(
                { title: form.title, level: form.level, icon: '📘', description: '' },
                lessons, { type: 'shared_folder', folderId, folderName: folder.name });
            const nw = lessons.reduce((n, l) => n + l.words.length, 0), ng = lessons.reduce((n, l) => n + l.grammar.length, 0);
            await loadCurricula(id);
            Swal.fire({ icon: 'success', title: 'Đã tạo giáo trình!', html: `<b>${lessons.length}</b> bài · <b>${nw}</b> từ vựng · <b>${ng}</b> ngữ pháp` });
        } catch (err) { fail(err); }
    }

    // ------------------------------------------------------------------ Ảnh minh họa
    // File: { format: 'vht-curriculum-media', items: { <wordId | dialogueId>: 'data:image/jpeg;base64,…' } }
    // Ảnh được ghép theo ID từ / đoạn hội thoại của giáo trình đang mở, gom theo bài,
    // lưu ở curricula/{id}/media/{lessonId}_{n} (mỗi doc < 900KB) — cùng quyền xem với bài học.
    const MEDIA_DOC_BYTES = 850 * 1024;
    async function importMedia() {
        const c = S.cur; if (!c) return;
        if (!(await confirmDiscard())) return;
        const input = $('jsonFileInput');
        input.value = '';
        input.onchange = async () => {
            const file = input.files[0]; if (!file) return;
            let data;
            try { data = JSON.parse(await file.text()); } catch (e) { return Swal.fire('File không hợp lệ', 'Không đọc được JSON.', 'error'); }
            if (!data || data.format !== 'vht-curriculum-media' || !data.items) return Swal.fire('Sai định dạng', 'Đây không phải file ảnh giáo trình.', 'error');
            try {
                loading('Đang ghép ảnh với bài học…');
                const snap = await curCol().doc(c.id).collection('lessons').get();
                const owner = {}; // id → lessonId
                snap.docs.forEach(d => {
                    const L = d.data();
                    (L.words || []).forEach(w => { owner[w.id] = d.id; });
                    [...(L.dialogues || []), ...(L.listening || [])].forEach(x => { if (x && x.id) owner[x.id] = d.id; });
                    [...(L.reading || []), ...(L.culture || [])].forEach(x => { if (x && x.id) owner[x.id] = d.id; });
                });
                const byLesson = {}; let unmatched = 0;
                Object.entries(data.items).forEach(([id, url]) => {
                    if (typeof url !== 'string' || !isImageValue(url)) return;
                    const lid = owner[id];
                    if (!lid) { unmatched++; return; }
                    (byLesson[lid] = byLesson[lid] || {})[id] = url;
                });
                const lids = Object.keys(byLesson);
                if (!lids.length) { Swal.close(); return Swal.fire('Không khớp ảnh nào', 'ID trong file ảnh không trùng với từ / hội thoại của giáo trình này.', 'warning'); }
                Swal.close();
                const total = lids.reduce((n, l) => n + Object.keys(byLesson[l]).length, 0);
                const r = await Swal.fire({
                    icon: 'question', title: 'Nhập ảnh minh họa?',
                    html: `<b>${total}</b> ảnh cho <b>${lids.length}</b> bài${unmatched ? `<br><span class="hint">${unmatched} ảnh không khớp sẽ bị bỏ qua</span>` : ''}<br><span class="hint">Ảnh cũ của các bài này sẽ được thay mới.</span>`,
                    showCancelButton: true, confirmButtonText: 'Nhập', cancelButtonText: 'Hủy'
                });
                if (!r.isConfirmed) return;
                loading('Đang lưu ảnh…');
                const credits = (data.credits && typeof data.credits === 'object') ? data.credits : {};
                for (const lid of lids) await writeLessonMedia(lid, byLesson[lid], credits);
                Swal.fire({ icon: 'success', title: `Đã nhập ${total} ảnh`, timer: 1800, showConfirmButton: false });
            } catch (err) { fail(err); }
        };
        input.click();
    }

    // ------------------------------------------------------------------ Nhập bài nghe vào giáo trình đang mở
    // File: { format: 'vht-curriculum-listening', lessons: [{ title, listening: [...] }] }
    // Ghép theo tên bài (bỏ qua hoa/thường, khoảng trắng), không khớp thì theo số "Bài N".
    // Bài nghe của các bài khớp được THAY MỚI; từ vựng / ngữ pháp / hội thoại giữ nguyên.
    function lessonKey(t) { return String(t || '').toLowerCase().replace(/\s+/g, ' ').trim(); }
    function lessonNo(t) { const m = String(t || '').match(/^\s*(?:bài|lesson|제)?\s*(\d+)/i); return m ? m[1] : null; }
    async function importListening() {
        const c = S.cur; if (!c) return;
        if (!(await confirmDiscard())) return;
        const input = $('jsonFileInput');
        input.value = '';
        input.onchange = async () => {
            const file = input.files[0]; if (!file) return;
            let data;
            try { data = JSON.parse(await file.text()); } catch (e) { return Swal.fire('File không hợp lệ', 'Không đọc được JSON.', 'error'); }
            if (!data || data.format !== 'vht-curriculum-listening' || !Array.isArray(data.lessons)) return Swal.fire('Sai định dạng', 'Đây không phải file bài nghe giáo trình.', 'error');
            const units = c.units || [];
            const byKey = {}, byNo = {};
            units.forEach(u => { byKey[lessonKey(u.title)] = u; const n = lessonNo(u.title); if (n && !byNo[n]) byNo[n] = u; });
            const plan = []; const miss = [];
            data.lessons.forEach(l => {
                const u = byKey[lessonKey(l.title)] || byNo[lessonNo(l.title)];
                const listening = (l.listening || []).map(cleanListening).filter(keepListening);
                if (!u) { miss.push(l.title); return; }
                if (listening.length) plan.push({ u, listening });
            });
            if (!plan.length) return Swal.fire('Không khớp bài nào', 'Tên bài trong file không trùng với bài của giáo trình này.', 'warning');
            const total = plan.reduce((n, x) => n + x.listening.length, 0);
            const r = await Swal.fire({
                icon: 'question', title: 'Nhập bài nghe?',
                html: `<b>${total}</b> bài nghe cho <b>${plan.length}</b> bài học` +
                    (miss.length ? `<br><span class="hint">Không khớp, bỏ qua: ${miss.map(esc).join(', ')}</span>` : '') +
                    '<br><span class="hint">Bài nghe cũ của các bài này sẽ được thay mới.</span>',
                showCancelButton: true, confirmButtonText: 'Nhập', cancelButtonText: 'Hủy'
            });
            if (!r.isConfirmed) return;
            try {
                loading('Đang lưu bài nghe…');
                const counts = Object.fromEntries(plan.map(x => [x.u.id, x.listening.length]));
                const newUnits = clone(units).map(u => counts[u.id] != null ? { ...u, listeningCount: counts[u.id] } : u);
                const ops = plan.map(x => b => b.set(curCol().doc(c.id).collection('lessons').doc(x.u.id),
                    { listening: x.listening, version: FV.increment(1), updatedAt: FV.serverTimestamp() }, { merge: true }));
                ops.push(b => b.update(curCol().doc(c.id), { units: newUnits, version: FV.increment(1), updatedAt: FV.serverTimestamp() }));
                await commitInChunks(ops);
                c.units = newUnits; c.version = (c.version || 0) + 1;
                if (S.lesson && counts[S.lesson.id] != null) await openLesson(S.lesson.id, true);
                else { renderSidebar(); if (!S.lesson) renderCurriculum(); }
                Swal.fire({ icon: 'success', title: `Đã nhập ${total} bài nghe`, timer: 1800, showConfirmButton: false });
            } catch (err) { fail(err); }
        };
        input.click();
    }

    // ------------------------------------------------------------------ Nhập Đọc · Văn hóa · Phát âm
    // File: { format: 'vht-curriculum-extra', lessons: [{ title, reading: [...], culture: [...], pron: [...], exercises: [...] }], media: { exerciseId: dataURL } }
    // Ghép theo tên bài (hoặc số bài); phần nào có trong file thì thay mới phần đó của bài.
    async function importExtra() {
        const c = S.cur; if (!c) return;
        if (!(await confirmDiscard())) return;
        const input = $('jsonFileInput');
        input.value = '';
        input.onchange = async () => {
            const file = input.files[0]; if (!file) return;
            let data;
            try { data = JSON.parse(await file.text()); } catch (e) { return Swal.fire('File không hợp lệ', 'Không đọc được JSON.', 'error'); }
            if (!data || data.format !== 'vht-curriculum-extra' || !Array.isArray(data.lessons)) return Swal.fire('Sai định dạng', 'Đây không phải file Đọc · Văn hóa · Phát âm · Bài tập.', 'error');
            const units = c.units || [];
            const byKey = {}, byNo = {};
            units.forEach(u => { byKey[lessonKey(u.title)] = u; const n = lessonNo(u.title); if (n && !byNo[n]) byNo[n] = u; });
            const plan = [], miss = [];
            data.lessons.forEach(l => {
                const u = byKey[lessonKey(l.title)] || byNo[lessonNo(l.title)];
                if (!u) { miss.push(l.title); return; }
                const x = cleanExtra(l), set = {};
                ['reading', 'culture', 'pron', 'exercises'].forEach(k => { if (Array.isArray(l[k])) set[k] = x[k]; });
                const pics = {};
                if (set.exercises && data.media) set.exercises.forEach(e => Object.keys(data.media).forEach(id => {
                    if ((id === e.id || id.startsWith(e.id + '_')) && typeof data.media[id] === 'string' && isImageValue(data.media[id])) pics[id] = data.media[id];
                }));
                if (Object.keys(set).length) plan.push({ u, set, pics });
            });
            if (!plan.length) return Swal.fire('Không khớp bài nào', 'Tên bài trong file không trùng với bài của giáo trình này.', 'warning');
            const n = (k) => plan.reduce((s, x) => s + ((x.set[k] || []).length), 0);
            const r = await Swal.fire({
                icon: 'question', title: 'Nhập Đọc · Văn hóa · Phát âm · Bài tập?',
                html: `<b>${plan.length}</b> bài: 📖 ${n('reading')} bài đọc · 🏮 ${n('culture')} mục văn hóa · 🗣 ${n('pron')} mục phát âm · 📝 ${n('exercises')} bài tập` +
                    (plan.some(x => Object.keys(x.pics).length) ? ` (${plan.reduce((s, x) => s + Object.keys(x.pics).length, 0)} ảnh)` : '') +
                    (miss.length ? `<br><span class="hint">Không khớp, bỏ qua: ${miss.map(esc).join(', ')}</span>` : '') +
                    '<br><span class="hint">Nội dung cũ của các phần này sẽ được thay mới.</span>',
                showCancelButton: true, confirmButtonText: 'Nhập', cancelButtonText: 'Hủy'
            });
            if (!r.isConfirmed) return;
            try {
                loading('Đang lưu…');
                const counts = Object.fromEntries(plan.filter(x => x.set.reading).map(x => [x.u.id, x.set.reading.length]));
                const newUnits = clone(units).map(u => counts[u.id] != null ? { ...u, readingCount: counts[u.id] } : u);
                const ops = plan.map(x => b => b.set(curCol().doc(c.id).collection('lessons').doc(x.u.id),
                    { ...x.set, version: FV.increment(1), updatedAt: FV.serverTimestamp() }, { merge: true }));
                ops.push(b => b.update(curCol().doc(c.id), { units: newUnits, version: FV.increment(1), updatedAt: FV.serverTimestamp() }));
                await commitInChunks(ops);
                for (const x of plan) if (x.set.exercises) { loading('Đang lưu ảnh bài tập…'); await writeExerciseMedia(x.u.id, x.pics); }
                c.units = newUnits; c.version = (c.version || 0) + 1;
                if (S.lesson && plan.some(x => x.u.id === S.lesson.id)) await openLesson(S.lesson.id, true);
                else { renderSidebar(); if (!S.lesson) renderCurriculum(); }
                Swal.fire({ icon: 'success', title: `Đã nhập cho ${plan.length} bài`, timer: 1800, showConfirmButton: false });
            } catch (err) { fail(err); }
        };
        input.click();
    }

    // ------------------------------------------------------------------ Xuất / Nhập JSON
    async function exportJson() {
        const c = S.cur; if (!c) return;
        if (!(await confirmDiscard())) return;
        try {
            loading('Đang xuất…');
            const snap = await curCol().doc(c.id).collection('lessons').get();
            const byId = Object.fromEntries(snap.docs.map(d => [d.id, d.data()]));
            const lessons = (c.units || []).map(u => byId[u.id]).filter(Boolean)
                .map(l => ({ title: l.title, stage: l.stage || '', words: l.words || [], grammar: l.grammar || [], dialogues: l.dialogues || [], listening: l.listening || [], reading: l.reading || [], culture: l.culture || [], pron: l.pron || [], exercises: l.exercises || [] }));
            const data = {
                format: 'vht-curriculum', formatVersion: 1, exportedAt: new Date().toISOString(),
                curriculum: { title: c.title, level: c.level, icon: c.icon, description: c.description || '', stages: c.stages || [] },
                lessons
            };
            const a = document.createElement('a');
            a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
            a.download = 'giao-trinh-' + c.title.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() + '.json';
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 2000);
            Swal.close();
        } catch (err) { fail(err); }
    }

    async function importJson() {
        if (!(await confirmDiscard())) return;
        const input = $('jsonFileInput');
        input.value = '';
        input.onchange = async () => {
            const file = input.files[0]; if (!file) return;
            let data;
            try { data = JSON.parse(await file.text()); } catch (e) { return Swal.fire('File không hợp lệ', 'Không đọc được JSON.', 'error'); }
            if (!data || data.format !== 'vht-curriculum' || !Array.isArray(data.lessons) || !data.curriculum) {
                return Swal.fire('Sai định dạng', 'File này không phải file giáo trình xuất từ trang này.', 'error');
            }
            const nw = data.lessons.reduce((n, l) => n + (l.words || []).length, 0);
            const r = await Swal.fire({
                icon: 'question', title: 'Nhập giáo trình?',
                html: `<b>${esc(data.curriculum.title)}</b><br>${data.lessons.length} bài · ${nw} từ vựng<br><span class="hint">Sẽ tạo thành một giáo trình mới (🔒 Riêng tư).</span>`,
                showCancelButton: true, confirmButtonText: 'Nhập', cancelButtonText: 'Hủy'
            });
            if (!r.isConfirmed) return;
            try {
                loading('Đang nhập…');
                const meta = { ...data.curriculum, title: data.curriculum.title || file.name };
                delete meta.visibility;
                const id = await createCurriculumFromData(meta, data.lessons, null);
                // giữ thứ tự giai đoạn của file gốc (kể cả giai đoạn trống)
                if (Array.isArray(data.curriculum.stages) && data.curriculum.stages.length) {
                    const doc = await curCol().doc(id).get();
                    const merged = [...data.curriculum.stages, ...(doc.data().stages || []).filter(s => !data.curriculum.stages.includes(s))];
                    await curCol().doc(id).update({ stages: merged });
                }
                await loadCurricula(id);
                Swal.fire({ icon: 'success', title: 'Đã nhập giáo trình', timer: 1600, showConfirmButton: false });
            } catch (err) { fail(err); }
        };
        input.click();
    }

    window.CA = {
        logout, createCurriculum, openCurriculum, editCurriculum, deleteCurriculum,
        createStage, renameStage, deleteStage, createLesson, deleteLesson, openLesson, moveLesson, backToCurriculum,
        switchTab, addWordRow, moveWord, removeWord, removeDuplicates, bulkPaste,
        pickFromLibrary, previewGrammar, editGrammar, moveGrammar, removeGrammar, saveLesson,
        addDialogue, moveDialogue, removeDialogue, editImage, _parseScript: parseScript,
        addListening, moveListening, removeListening, _parseQuestions: parseQuestions, _cleanListening: cleanListening,
        convertFromClass, exportJson, importJson, importMedia, importListening, importExtra, assignDialog,
        addExtra, moveExtra, removeExtra, _cleanExtra: cleanExtra, _parsePronExamples: parsePronExamples,
        addExercise, moveExercise, removeExercise, _parseExItems: parseExItems, _cleanExercises: cleanExercises,
        _parseLine: parseLine // để kiểm thử
    };
})();
