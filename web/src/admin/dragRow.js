// Kéo một dòng của bảng bằng tay nắm (chuột lẫn cảm ứng); thả ở chỗ khác thì gọi onDrop(vị trí mới).
// Chỉ gắn class tạm lên dòng trong lúc kéo, không đổi thứ tự DOM.
export function dragRow(body, from, start, onDrop) {
  const rows = [...body.rows], table = body.closest('table'), scroller = document.scrollingElement, EDGE = 60;
  let y = start.clientY, frame = 0;
  const slot = () => { // vạch thả nằm trước dòng thứ mấy
    const k = rows.findIndex((r) => { const box = r.getBoundingClientRect(); return y < box.top + box.height / 2; });
    return k < 0 ? rows.length : k;
  };
  const target = () => { const k = slot(); return k > from ? k - 1 : k; }; // vị trí sau khi rút dòng ra
  const clear = () => rows.forEach((r) => r.classList.remove('drop-before', 'drop-after'));
  const update = () => {
    clear();
    if (target() !== from) { const k = slot(); if (rows[k]) rows[k].classList.add('drop-before'); else rows.at(-1).classList.add('drop-after'); }
    // tự cuộn khi kéo sát mép màn hình
    const over = y < EDGE ? y - EDGE : Math.max(0, y - window.innerHeight + EDGE);
    scroller.scrollTop += over / 4;
    frame = over ? requestAnimationFrame(update) : 0;
  };
  const move = (e) => { y = e.clientY; frame ||= requestAnimationFrame(update); };
  const events = { pointermove: move, pointerup: end, pointercancel: end };
  function end(e) {
    Object.entries(events).forEach(([type, fn]) => window.removeEventListener(type, fn));
    cancelAnimationFrame(frame);
    clear();
    rows[from].classList.remove('drag-src');
    table.classList.remove('dragging');
    if (e.type !== 'pointerup') return;
    y = e.clientY;
    const to = target();
    if (to !== from) onDrop(to);
  }
  rows[from].classList.add('drag-src');
  table.classList.add('dragging');
  Object.entries(events).forEach(([type, fn]) => window.addEventListener(type, fn));
}
