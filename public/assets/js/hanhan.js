// Trang Hán Hàn: lưới gốc từ + cửa sổ sơ đồ. Dữ liệu: hanDict, rootDetails (hanhan.html), hanhanHanja (hanhan-hanja.js)
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var win = $('hhWin'), panel = $('hhPanel'), map = $('hhMap'), input = $('hhInput');
  var SPEAKER = '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>';
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var plain = function (s) { return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').normalize('NFC'); };
  var uniq = function (a) { return a.filter(function (x, i) { return a.indexOf(x) === i; }); };

  // "trường học (học hiệu 學校)" → nghĩa; chữ Hán và âm Hán Việt lấy từ bảng riêng
  hanDict.forEach(function (r) {
    var info = hanhanHanja[r.root];
    r.hanja = info.r.map(function (x) { return { c: x[0], hv: x[1], g: x[2] }; });
    r.hv = uniq(r.hanja.map(function (h) { return h.hv; })).join(', ');
    r.words.forEach(function (w, i) {
      var m = /^(.*?)\s*\(([^()]*)\)$/.exec(w.m);
      w.vi = m ? m[1] : w.m;
      var p = info.w[i].split(':');
      w.h = p[0]; w.at = +p[1]; w.hv = p[2];
      w.key = plain([w.vi, w.hv].join(' ')); w.raw = [w.vi, w.hv].join(' ').toLowerCase();
    });
    r.raw = r.hanja.map(function (h) { return h.hv + ' ' + h.g; }).join(' ').toLowerCase() + ' ' + r.meaning.toLowerCase();
    r.key = plain(r.raw);
  });

  var seen = {};
  try { JSON.parse(localStorage.getItem('hanhanSeen') || '[]').forEach(function (r) { seen[r] = 1; }); } catch (e) { /* chế độ riêng tư */ }
  var onlyNew = false, cur = null, word = null;

  // ===== Lưới + tìm kiếm =====
  function find(q) {
    q = q.trim().toLowerCase().normalize('NFC');
    if (!q) return null;
    var accent = plain(q) !== q;
    var hit = function (o) { return (' ' + (accent ? o.raw : o.key).replace(/[(),/]/g, ' ')).indexOf(' ' + q) >= 0; };
    var roots = hanDict.filter(function (r) { return r.root === q || r.hanja.some(function (h) { return h.c === q; }) || hit(r); });
    var words = [];
    hanDict.forEach(function (r) { r.words.forEach(function (w, i) { if (w.w.indexOf(q) >= 0 || w.h.indexOf(q) >= 0 || hit(w)) words.push({ r: r, w: w, i: i }); }); });
    // cùng một từ có thể nằm ở nhiều gốc: chỉ hiện một lần, từ khớp trọn lên đầu
    var had = {};
    words = words.filter(function (x) { return !had[x.w.w] && (had[x.w.w] = 1); });
    var rank = function (x) { return x.w.w === q || x.w.h === q || (accent ? x.w.raw : x.w.key).indexOf(q) === 0 ? 0 : 1; };
    words.sort(function (a, b) { return rank(a) - rank(b); });
    return { roots: roots, words: words };
  }
  function card(r) {
    return '<button class="hh-root" data-root="' + r.root + '"' + (seen[r.root] ? ' data-seen' : '') + '><b lang="ko">' + r.root + '</b><span><strong>' + r.hv + '</strong><span lang="ko">' +
      r.hanja.slice(0, 5).map(function (h) { return h.c; }).join(' ') + '</span></span></button>';
  }
  function draw() {
    var res = find(input.value), out = '';
    $('hhClear').hidden = !input.value;
    $('hhFilter').hidden = !!res;
    var done = Object.keys(seen).length;
    $('hhAll').textContent = 'Tất cả ' + hanDict.length + ' gốc';
    $('hhNew').textContent = 'Chưa xem ' + (hanDict.length - done);
    $('hhAll').setAttribute('aria-pressed', !onlyNew); $('hhNew').setAttribute('aria-pressed', onlyNew);
    if (!res) {
      var list = hanDict.filter(function (r) { return !onlyNew || !seen[r.root]; });
      out = list.length ? '<div class="hh-grid">' + list.map(card).join('') + '</div>' : '<p class="hh-empty">Bạn đã xem hết ' + hanDict.length + ' gốc.</p>';
    } else if (!res.roots.length && !res.words.length) {
      out = '<p class="hh-empty">Không tìm thấy “' + esc(input.value.trim()) + '”. Thử gõ một chữ Hàn như 학, một âm Hán Việt như quốc, hoặc nghĩa tiếng Việt.</p>';
    } else {
      if (res.roots.length) out += '<h2>Gốc từ</h2><div class="hh-grid">' + res.roots.map(card).join('') + '</div>';
      if (res.words.length) out += '<h2>Từ vựng</h2><div class="hh-hits">' + res.words.slice(0, 40).map(function (x) {
        return '<button data-root="' + x.r.root + '" data-word="' + x.i + '"><b lang="ko">' + x.w.w + '</b><small lang="ko">' + x.w.h + '</small><span>' + x.w.vi + '</span></button>';
      }).join('') + '</div>';
    }
    $('hhList').innerHTML = out;
  }

  // ===== Sơ đồ =====
  // Luật đầu âm (두음법칙): 女 viết 녀 giữa từ nhưng 여 ở đầu từ → tô màu theo vị trí, không theo chữ
  function mark(w) { return w.w.slice(0, w.at) + '<i>' + w.w.charAt(w.at) + '</i>' + w.w.slice(w.at + 1); }
  function sides(r) {
    var groups = r.hanja.map(function (h, g) {
      return { h: h, g: g, words: r.words.map(function (w, i) { return { w: w, i: i }; }).filter(function (x) { return x.w.h.charAt(x.w.at) === h.c; }) };
    }).filter(function (g) { return g.words.length; });
    if (groups.length === 1) {
      var ws = groups[0].words, half = Math.ceil(ws.length / 2);
      return { single: groups[0].h, l: [{ g: groups[0].g, words: ws.slice(0, half) }], r: [{ g: groups[0].g, words: ws.slice(half) }] };
    }
    // chia sao cho hai bên cao gần bằng nhau
    var best = 1, gap = Infinity, total = r.words.length, n = 0;
    groups.forEach(function (g, k) { n += g.words.length; if (k < groups.length - 1 && Math.abs(total - 2 * n) < gap) { gap = Math.abs(total - 2 * n); best = k + 1; } });
    return { l: groups.slice(0, best), r: groups.slice(best) };
  }
  function drawMap() {
    var s = sides(cur), n = 0;
    var side = function (list, name) {
      return '<div class="hh-side ' + name + '">' + list.map(function (g) {
        return '<div class="hh-group" style="--c:var(--g' + g.g % 8 + ')">' + (g.h ? '<button class="hh-hub" style="--i:' + n++ + '" data-hub="' + g.g + '" title="' + esc(g.h.g) + '"><b lang="ko">' + g.h.c + '</b><span>' + g.h.hv + '</span></button>' : '') +
          '<div class="hh-words">' + g.words.map(function (x) {
            return '<button class="hh-word" style="--i:' + n++ + '" data-word="' + x.i + '"><b lang="ko">' + mark(x.w) + '<small>' + x.w.h + '</small></b><span>' + x.w.vi + '</span></button>';
          }).join('') + '</div></div>';
      }).join('') + '</div>';
    };
    map.innerHTML = '<div class="hh-canvas" data-new><svg aria-hidden="true"></svg>' + side(s.l, 'l') +
      '<button class="hh-center" lang="ko" aria-label="Giải thích gốc ' + cur.root + '">' + cur.root + (s.single ? '<small>' + s.single.c + '</small>' : '') + '</button>' + side(s.r, 'r') + '</div>';
    map.scrollTop = 0;
    lines();
  }
  function lines() {
    var canvas = map.firstElementChild, svg = canvas && canvas.querySelector('svg');
    if (!svg || getComputedStyle(svg).display === 'none') return;
    // offset*: không bị ảnh hưởng bởi hiệu ứng phóng to lúc mở cửa sổ
    var box = function (el) { var x = 0, y = 0, e = el; while (e && e !== canvas) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; } return { l: x, r: x + el.offsetWidth, y: y + el.offsetHeight / 2 }; };
    var link = function (a, b, left, hub) {
      var x1 = left ? a.l : a.r, x2 = left ? b.r : b.l, m = (x1 + x2) / 2;
      return '<path' + (hub ? ' class="hub"' : '') + ' d="M' + x1 + ' ' + a.y + 'C' + m + ' ' + a.y + ' ' + m + ' ' + b.y + ' ' + x2 + ' ' + b.y + '"/>';
    };
    var root = box(canvas.querySelector('.hh-center')), out = '';
    canvas.querySelectorAll('.hh-group').forEach(function (g) {
      var left = g.parentNode.classList.contains('l'), hub = g.querySelector('.hh-hub'), from = hub ? box(hub) : root;
      out += '<g style="' + g.getAttribute('style') + '">' + (hub ? link(root, from, left, true) : '') +
        [].map.call(g.querySelectorAll('.hh-word'), function (w) { return link(from, box(w), left); }).join('') + '</g>';
    });
    svg.setAttribute('width', canvas.offsetWidth); svg.setAttribute('height', canvas.offsetHeight);
    svg.innerHTML = out;
  }

  // ===== Khung chi tiết =====
  var say = function (text, label) { return '<button class="hh-say" data-say="' + esc(text) + '" aria-label="' + esc(label) + '">' + SPEAKER + '</button>'; };
  function drawPanel(open) {
    var close = '<button class="hh-btn x" data-close>Đóng</button>', out;
    if (word === null) {
      out = '<h3 lang="ko">' + cur.root + '</h3><dl>' + cur.hanja.map(function (h) { return '<dt lang="ko">' + h.c + '</dt><dd><b>' + h.hv + '</b>: ' + h.g + '</dd>'; }).join('') + '</dl><p>' + (rootDetails[cur.root] || '') + '</p>';
    } else {
      var w = cur.words[word], hv = w.hv.split(/\s+/), ko = w.w.split(''), fit = hv.length === ko.length && w.h.length === ko.length;
      var g = cur.hanja.findIndex(function (h) { return h.c === w.h.charAt(w.at); });
      out = '<div class="hh-row"><h3 lang="ko">' + w.w + '</h3>' + say(w.w, 'Nghe ' + w.w) + '</div><p class="mean">' + w.vi + '</p>' +
        (fit ? '<div class="hh-parts" style="--c:var(--g' + Math.max(0, g) % 8 + ')">' + ko.map(function (k, i) { return '<div' + (i === w.at ? ' data-on' : '') + '><b lang="ko">' + w.h.charAt(i) + '</b>' + hv[i] + '</div>'; }).join('') + '</div>'
          : '<p class="vi"><span lang="ko">' + w.h + '</span> ' + w.hv + '</p>') +
        (w.ex ? '<h4>Ví dụ</h4><div class="hh-row"><p class="hh-ex" lang="ko">' + esc(w.ex) + '</p>' + say(w.ex, 'Nghe câu ví dụ') + '</div><p class="vi">' + esc(w.ex_vi || (cur.failed ? 'Chưa tải được bản dịch.' : 'Đang dịch…')) + '</p>' : '') +
        '<button class="hh-btn" data-back>Giải thích gốc <span lang="ko">' + cur.root + '</span></button>';
    }
    panel.innerHTML = close + out;
    panel.scrollTop = 0;
    if (open !== undefined) panel.classList.toggle('open', open);
    var sheet = panel.classList.contains('open') && getComputedStyle(panel).position === 'absolute';
    map.style.paddingBottom = sheet ? panel.offsetHeight + 'px' : '';
    map.querySelectorAll('.hh-word').forEach(function (el) { if (word !== null && +el.dataset.word === word) el.setAttribute('aria-current', 'true'); else el.removeAttribute('aria-current'); });
    // màn hình hẹp: cuộn để từ đang chọn không bị khung chi tiết che
    var on = map.querySelector('[aria-current]');
    if (on && sheet) map.scrollTop += Math.max(0, on.getBoundingClientRect().bottom + 12 - (win.getBoundingClientRect().bottom - panel.offsetHeight));
  }
  function translate(r) {
    if (r.translated || r.loading) return;
    r.loading = true;
    fetch('https://translate.googleapis.com/translate_a/single?client=gtx&sl=ko&tl=vi&dt=t&q=' + encodeURIComponent(r.words.map(function (w) { return w.ex; }).join('\n~\n')))
      .then(function (res) { return res.json(); }).then(function (d) {
        var parts = d[0].map(function (x) { return x[0]; }).join('').split('~');
        r.words.forEach(function (w, i) { w.ex_vi = (parts[i] || '').trim(); });
        r.translated = true;
      }).catch(function () { r.failed = true; }).then(function () { r.loading = false; if (cur === r && word !== null) drawPanel(); });
  }

  // ===== Mở, chuyển, đóng (nút Back của điện thoại cũng đóng cửa sổ) =====
  var url = function (root) { return location.pathname + (root ? '?goc=' + encodeURIComponent(root) : ''); };
  function show(root, wi, history_) {
    var r = hanDict.find(function (d) { return d.root === root; });
    if (!r) return;
    cur = r; word = wi === undefined ? null : wi; r.failed = false;
    if (history_ !== false) { if (win.open) history.replaceState(history.state, '', url(root)); else history.pushState({ hh: 1 }, '', url(root)); }
    if (!win.open) win.showModal();
    window.learningActive = true; // activity-tracker: tính giờ học khi đang xem sơ đồ
    seen[root] = 1;
    try { localStorage.setItem('hanhanSeen', JSON.stringify(Object.keys(seen))); } catch (e) { /* bỏ qua */ }
    $('hhTitle').innerHTML = '<b lang="ko">' + r.root + '</b> ' + r.hv + ' <small>' + r.words.length + ' từ</small>';
    $('hhCount').textContent = (hanDict.indexOf(r) + 1) + '/' + hanDict.length;
    drawMap(); drawPanel(word !== null); translate(r);
  }
  var step = function (d) { show(hanDict[(hanDict.indexOf(cur) + d + hanDict.length) % hanDict.length].root); };
  var random = function () {
    var pool = hanDict.filter(function (r) { return r !== cur && !seen[r.root]; });
    if (!pool.length) pool = hanDict.filter(function (r) { return r !== cur; });
    show(pool[Math.floor(Math.random() * pool.length)].root);
  };
  function closed() {
    window.learningActive = false; window.stopKorean && window.stopKorean();
    var root = cur && cur.root; cur = null; word = null;
    draw();
    var el = root && document.querySelector('.hh-root[data-root="' + root + '"]');
    if (el) el.focus({ preventScroll: true });
    if (history.state && history.state.hh) history.back(); else if (location.search) history.replaceState(null, '', url());
  }
  win.addEventListener('close', closed);
  window.addEventListener('popstate', function () {
    var root = new URLSearchParams(location.search).get('goc');
    if (!root && win.open) win.close(); else if (root && !win.open) show(root, undefined, false);
  });

  win.addEventListener('click', function (e) {
    if (e.target === win) { win.close(); return; }
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.say) window.readKorean(b.dataset.say);
    else if (b.dataset.word) { word = +b.dataset.word; drawPanel(true); window.readKorean(cur.words[word].w); }
    else if (b.classList.contains('hh-center') || b.hasAttribute('data-hub') || b.hasAttribute('data-back')) { word = null; drawPanel(true); }
    else if (b.hasAttribute('data-close')) { word = null; drawPanel(false); }
  });
  $('hhPrev').onclick = function () { step(-1); };
  $('hhNext').onclick = function () { step(1); };
  $('hhClose').onclick = function () { win.close(); };
  $('hhHide').onclick = function () { var on = win.toggleAttribute('data-hide'); this.setAttribute('aria-pressed', on); };
  win.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') step(-1); else if (e.key === 'ArrowRight') step(1);
  });
  new ResizeObserver(function () { if (win.open) { map.firstElementChild.removeAttribute('data-new'); lines(); } }).observe(map);
  if (document.fonts) document.fonts.ready.then(function () { if (win.open) lines(); });

  $('hhList').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) show(b.dataset.root, b.dataset.word ? +b.dataset.word : undefined); });
  $('hhRandom').onclick = random;
  $('hhAll').onclick = function () { onlyNew = false; draw(); };
  $('hhNew').onclick = function () { onlyNew = true; draw(); };
  $('hhClear').onclick = function () { input.value = ''; draw(); input.focus(); };
  input.addEventListener('input', draw);
  input.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) { var b = $('hhList').querySelector('button'); if (b && input.value.trim()) b.click(); } });

  draw();
  var first = new URLSearchParams(location.search).get('goc');
  if (first) show(first, undefined, false);
})();
