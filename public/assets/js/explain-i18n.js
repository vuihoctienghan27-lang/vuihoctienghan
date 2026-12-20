/*
 * Giải thích đề bằng ngôn ngữ khác (hiện có: tiếng Indonesia) — CHỈ cho tài khoản được admin chỉ định.
 *
 * - Ngôn ngữ đọc từ user_private/{uid}.lang (chỉ chủ tài khoản + admin đọc được; người dùng không tự ghi được trường này).
 *   Bật cho một người: Firebase Console → Firestore → user_private → tìm doc có email của họ → thêm lang = "id".
 * - Không có lang (mọi người dùng khác) → không làm gì, không tải thêm file nào.
 * - Bản dịch: /i18n/<reading|listening>/<topik_i|topik_ii>/<topikNN>.<lang>.json = { "q1": "<innerHTML>", ... }
 *   (tạo bằng tools/i18n/i18n.py, chép từ tools/i18n/work/.../id.json).
 * - exam.js đọc document.documentElement.dataset.explainLang để đổi các nhãn trong popup giải thích.
 */
(function () {
    'use strict';
    var SUPPORTED = { id: true };
    var BTN_TEXT = { id: '📖 Lihat pembahasan lengkap' };

    var m = location.pathname.match(/\/(reading|listening)\/(topik_i|topik_ii)\/(topik\d+)(?:\.html)?$/);
    if (!m) return;
    var pageKey = m[1] + '/' + m[2] + '/' + m[3];

    function whenReady(fn) {
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
        else fn();
    }

    function apply(lang, data) {
        var n = 0;
        document.querySelectorAll('.question-block[id]').forEach(function (block) {
            var html = data[block.id];
            var box = block.querySelector('.explanation-content');
            if (!html || !box) return;
            box.innerHTML = html;
            var btn = block.querySelector('.btn-explain');
            if (btn && BTN_TEXT[lang]) btn.textContent = BTN_TEXT[lang];
            n++;
        });
        if (n) {
            document.documentElement.dataset.explainLang = lang;
            window.explainLang = lang;
        }
    }

    function load(lang) {
        return fetch('/i18n/' + pageKey + '.' + lang + '.json', { cache: 'no-cache' })
            .then(function (r) { return r.ok ? r.json() : null; })
            .then(function (data) { if (data) whenReady(function () { apply(lang, data); }); });
    }

    var done = false;
    function start() {
        if (!window.auth || !window.db) return;
        window.auth.onAuthStateChanged(function (user) {
            if (!user || done) return;
            window.db.collection('user_private').doc(user.uid).get()
                .then(function (snap) {
                    var lang = snap.exists ? snap.data().lang : null;
                    if (!lang || !SUPPORTED[lang] || done) return;
                    done = true;
                    return load(lang);
                })
                .catch(function (e) { console.warn('[explain-i18n]', e && e.message); });
        });
    }
    start();
})();
