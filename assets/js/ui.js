window.AIB = window.AIB || {};
AIB.ui = (function () {
  // h(): tạo phần tử bằng textContent, không dùng innerHTML nên nội dung người dùng không thể chèn mã.
  function h(tag, attrs, kids) {
    const e = document.createElement(tag);
    for (const k in (attrs || {})) {
      const v = attrs[k];
      if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (v === true) e.setAttribute(k, '');
      else if (v !== false && v != null) e.setAttribute(k, v);
    }
    [].concat(kids == null ? [] : kids).forEach(c => { if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c))); });
    return e;
  }
  let tt;
  function toast(msg) {
    let t = document.getElementById('toast');
    if (!t) { t = h('div', { id: 'toast', class: 'toast', role: 'status', 'aria-live': 'polite' }); document.body.append(t); }
    t.textContent = msg; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => { t.hidden = true; }, 3500);
  }
  function ask(title, text, okLabel, danger) {
    return new Promise(res => {
      let result = false;
      const d = h('dialog', {}, [h('h3', {}, title), h('p', {}, text),
        h('div', { class: 'row' }, [h('button', { class: 'btn alt', onclick: () => d.close() }, 'Huỷ'),
          h('button', { class: 'btn' + (danger === false ? '' : ' danger'), onclick: () => { result = true; d.close(); } }, okLabel || 'Đồng ý')])]);
      d.addEventListener('close', () => { d.remove(); res(result); }); document.body.append(d); d.showModal();
    });
  }
  // Hộp nhập cụm mật khẩu/mã (không dùng prompt() của trình duyệt vì không che được ký tự).
  function input(title, text, opts) {
    opts = opts || {};
    return new Promise(res => {
      let result = null;
      const f = h('input', { type: opts.type || 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': title, placeholder: opts.placeholder || '' });
      const go = () => { result = f.value; d.close(); };
      const d = h('dialog', {}, [h('h3', {}, title), h('p', {}, text), f,
        h('div', { class: 'row' }, [h('button', { class: 'btn alt', onclick: () => d.close() }, 'Huỷ'), h('button', { class: 'btn', onclick: go }, opts.ok || 'Đồng ý')])]);
      f.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
      d.addEventListener('close', () => { d.remove(); res(result); }); document.body.append(d); d.showModal(); f.focus();
    });
  }
  // Nhóm nút chọn một, có hỗ trợ bàn phím (nút thật) và trạng thái aria-pressed.
  function choice(list, onPick) {
    let val = null; const box = h('div', { class: 'opts', role: 'group' });
    list.forEach(o => { const b = h('button', { type: 'button', class: 'opt', 'aria-pressed': 'false', onclick: () => { val = o.id; [...box.children].forEach(c => c.setAttribute('aria-pressed', c === b)); onPick && onPick(o.id); } }, o.label); box.append(b); });
    return { el: box, get: () => val };
  }
  function supportCard(strong) {
    return h('div', { class: 'card ' + (strong ? 'alert' : 'soft'), role: 'note' }, [h('h3', {}, 'Nói chuyện với một người thật'),
      h('p', {}, 'AI không thay được một người đang ở bên bạn. Hãy nói với thầy cô, tư vấn viên của trường hoặc người lớn bạn tin tưởng.'),
      h('p', { class: 'sub' }, AIB.TEXT.help)]);
  }
  const NS = 'http://www.w3.org/2000/svg';
  function svg(tag, attrs, kids) { const e = document.createElementNS(NS, tag); for (const k in attrs || {}) e.setAttribute(k, attrs[k]); [].concat(kids || []).forEach(c => e.append(c.nodeType ? c : document.createTextNode(c))); return e; }
  // Biểu đồ đường đơn giản (giá trị 1–10) kèm mô tả chữ cho trình đọc màn hình.
  function line(values, label) {
    const W = 300, H = 90, P = 8, n = values.length;
    const x = i => n === 1 ? W / 2 : P + i * (W - 2 * P) / (n - 1), y = v => H - P - (v - 1) / 9 * (H - 2 * P);
    const s = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'chart', role: 'img', 'aria-label': label });
    s.append(svg('line', { x1: P, x2: W - P, y1: y(5.5), y2: y(5.5), class: 'grid' }));
    if (n > 1) s.append(svg('polyline', { points: values.map((v, i) => x(i) + ',' + y(v)).join(' '), class: 'ln' }));
    values.forEach((v, i) => s.append(svg('circle', { cx: x(i), cy: y(v), r: 3.5, class: 'pt' })));
    return s;
  }
  // Tiêu đề trang: biểu tượng + tiêu đề ngắn (AIB.icon do app.js cung cấp lúc chạy).
  function head(k, title) {
    const ic = h('span', { class: 'pico', 'aria-hidden': 'true' });
    if (AIB.icon) ic.append(AIB.icon(k));
    return h('div', { class: 'phead' }, [ic, h('h2', {}, title)]);
  }
  // Phần chi tiết gập lại: không xoá nội dung, chỉ thu gọn để đọc nhanh hơn.
  function more(text, label) { return h('details', { class: 'more' }, [h('summary', {}, label || 'Tìm hiểu thêm'), h('p', { class: 'sub' }, text)]); }
  return { h, toast, ask, input, choice, supportCard, line, head, more };
})();
