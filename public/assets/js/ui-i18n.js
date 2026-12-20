/*
 * Giao diện (menu, nút, tiêu đề, hộp thoại…) bằng ngôn ngữ khác — CHỈ cho tài khoản admin gán user_private/{uid}.lang
 * (hiện có "id" = tiếng Indonesia). Người dùng khác: không tải từ điển, không đổi gì.
 *
 * - navbar.js nạp file này trên mọi trang. Ngôn ngữ được nhớ trong localStorage ('uiLang') để trang sau đổi ngay,
 *   rồi kiểm tra lại với user_private khi đăng nhập xong (bị gỡ lang / đăng xuất → về tiếng Việt).
 * - Từ điển: /i18n/ui.<lang>.json = { "chữ tiếng Việt": "bản dịch" } (gom bằng tools/i18n/ui-extract.py).
 * - Một đoạn chữ chỉ được thay khi dịch HẾT được (không còn chữ tiếng Việt) → nội dung chưa dịch (bài học, giải thích đề nghe…)
 *   giữ nguyên tiếng Việt chứ không thành nửa Việt nửa Indonesia.
 * - Bỏ qua: .explanation-content (đã có bản dịch riêng — explain-i18n.js), ô nhập liệu, phần tử có data-no-i18n.
 */
(function () {
    'use strict';
    if (window.__uiI18nLoaded) return;
    window.__uiI18nLoaded = true;

    var SUPPORTED = { id: true };
    var LS_KEY = 'uiLang';
    var SELF = (document.currentScript && document.currentScript.src) || location.href;
    // Tên riêng / thương hiệu giữ nguyên tiếng Việt (không tính là "còn sót")
    var KEEP = /Vui Học Tiếng Hàn|Vui Học|Tiếng Hàn|Minh Hiếu/g;
    var VI = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
    var SKIP_TAGS = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, INPUT: 1, NOSCRIPT: 1, CODE: 1, PRE: 1 };
    var ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];

    var dict = null, re = null, active = null, observer = null;

    function cached() { try { return localStorage.getItem(LS_KEY); } catch (e) { return null; } }
    function remember(lang) { try { lang ? localStorage.setItem(LS_KEY, lang) : localStorage.removeItem(LS_KEY); } catch (e) {} }

    function escapeRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

    function translate(text) {
        var t = text.trim();
        if (!t) return null;
        var out = dict[t]; // khớp nguyên văn: dịch luôn (kể cả chữ không dấu như "Nghe")
        if (out == null) {
            if (!VI.test(t)) return null;
            out = t.replace(re, function (m) { return dict[m] != null ? dict[m] : m; });
            if (out === t || VI.test(out.replace(KEEP, ''))) return null; // còn sót tiếng Việt → giữ nguyên
        }
        return text.replace(t, out);
    }

    function skipped(el) {
        for (var e = el; e && e !== document.body; e = e.parentElement) {
            if (SKIP_TAGS[e.tagName] || e.isContentEditable) return true;
            if (e.hasAttribute && e.hasAttribute('data-no-i18n')) return true;
            if (e.classList && e.classList.contains('explanation-content')) return true;
        }
        return false;
    }

    function doText(node) {
        if (!node.parentElement || skipped(node.parentElement)) return;
        var r = translate(node.nodeValue);
        if (r != null && r !== node.nodeValue) node.nodeValue = r;
    }

    function doAttrs(el) {
        if (skipped(el)) return;
        for (var i = 0; i < ATTRS.length; i++) {
            var v = el.getAttribute(ATTRS[i]);
            if (!v) continue;
            var r = translate(v);
            if (r != null && r !== v) el.setAttribute(ATTRS[i], r);
        }
        if (el.tagName === 'INPUT' && /^(button|submit)$/i.test(el.type) && el.value) {
            var rv = translate(el.value);
            if (rv != null) el.value = rv;
        }
    }

    function walk(root) {
        if (!root) return;
        if (root.nodeType === 3) { doText(root); return; }
        if (root.nodeType !== 1) return;
        doAttrs(root);
        var tw = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
        var n;
        while ((n = tw.nextNode())) {
            if (n.nodeType === 3) doText(n); else doAttrs(n);
        }
    }

    function run() {
        walk(document.body);
        var tt = translate(document.title);
        if (tt) document.title = tt;
        if (observer) return;
        observer = new MutationObserver(function (muts) {
            for (var i = 0; i < muts.length; i++) {
                var m = muts[i];
                if (m.type === 'characterData') doText(m.target);
                else if (m.type === 'attributes') doAttrs(m.target);
                else for (var j = 0; j < m.addedNodes.length; j++) walk(m.addedNodes[j]);
            }
        });
        observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    }

    function activate(lang) {
        if (active === lang) return;
        active = lang;
        document.documentElement.lang = lang;
        document.documentElement.dataset.uiLang = lang;
        fetch(new URL('../../i18n/ui.' + lang + '.json', SELF).href, { cache: 'no-cache' })
            .then(function (r) { return r.ok ? r.json() : null; })
            .then(function (d) {
                if (!d || active !== lang) return;
                dict = d;
                var keys = Object.keys(d).filter(function (k) { return d[k]; })
                    .sort(function (a, b) { return b.length - a.length; });
                // chỉ khớp trọn từ (không cắt giữa chữ)
                re = new RegExp('(?<![\\p{L}\\p{N}])(?:' + keys.map(escapeRe).join('|') + ')(?![\\p{L}\\p{N}])', 'gu');
                if (document.body) run(); else document.addEventListener('DOMContentLoaded', run);
            })
            .catch(function (e) { console.warn('[ui-i18n]', e && e.message); });
    }

    function deactivate() {
        remember(null);
        if (active) location.reload(); // đang hiện bản dịch mà tài khoản không còn quyền → tải lại bằng tiếng Việt
    }

    var c = cached();
    if (c && SUPPORTED[c]) activate(c);

    function watchAuth() {
        if (!window.auth || !window.db) return false;
        window.auth.onAuthStateChanged(function (user) {
            if (!user) { if (cached()) deactivate(); return; }
            window.db.collection('user_private').doc(user.uid).get().then(function (snap) {
                var lang = snap.exists ? snap.data().lang : null;
                if (lang && SUPPORTED[lang]) { remember(lang); activate(lang); }
                else if (cached() || active) deactivate();
            }).catch(function () {});
        });
        return true;
    }
    if (!watchAuth()) {
        var tries = 0, t = setInterval(function () { if (watchAuth() || ++tries > 20) clearInterval(t); }, 250);
    }
})();
