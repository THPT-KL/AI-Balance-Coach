// Khung ứng dụng: khởi động, điều hướng (hash), ghi nhận hoạt động, thanh trạng thái.
(function () {
  const { h, toast } = AIB.ui, S = AIB.store, view = document.getElementById('view');
  // Điều hướng: thanh dưới (điện thoại), thanh bên thu gọn (tablet) và thanh bên đầy đủ (máy tính) dùng chung các tuyến cũ.
  const IC = {
    home: '<path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10"/>', checkin: '<circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/>',
    pause: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/>', lights: '<rect x="7" y="2" width="10" height="20" rx="3"/><circle cx="12" cy="7" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="17" r="1.5"/>',
    prompt: '<path d="M4 20l4-1 10-10-3-3L5 16l-1 4zM14 6l3 3"/>', connect: '<path d="M16 20v-1a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v1M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M20 20v-1a3 3 0 0 0-2-2.8M16 4.2a3.5 3.5 0 0 1 0 6.6"/>',
    survey: '<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4V3h6v1M9 13l2 2 4-4"/>', program: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    journal: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4zM5 17a3 3 0 0 1 3-3h11"/>', progress: '<path d="M4 20h16M7 20v-7M12 20V6M17 20v-10"/>',
    settings: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10M14 5v4M6 15v4"/>', acts: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>' };
  const icon = k => { const s = h('span', { class: 'ic', 'aria-hidden': 'true' }); s.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + IC[k] + '</svg>'; return s; };   // chuỗi SVG tĩnh trong mã, không chứa dữ liệu người dùng
  AIB.icon = icon;
  const LABEL = { home: 'Hôm nay', checkin: 'Check-in', pause: 'Dừng 90 giây', lights: 'Đèn giao thông AI', prompt: 'Luyện câu hỏi', connect: 'Kết nối thật', survey: 'Khảo sát', program: 'Nhiệm vụ 4 tuần', journal: 'Nhật ký', progress: 'Tiến độ', settings: 'Cài đặt' };
  const ACTS = ['checkin', 'pause', 'lights', 'prompt', 'connect', 'survey'];
  const SIDE = [['home'], ['Hoạt động', 'checkin', 'pause', 'lights', 'prompt', 'connect'], ['Chương trình', 'program', 'survey'], ['Của tôi', 'journal', 'progress', 'settings']];
  const BAR = [['home', 'Hôm nay'], ['acts', 'Hoạt động'], ['program', 'Nhiệm vụ'], ['journal', 'Nhật ký'], ['progress', 'Tiến độ']];
  let leave = [], waiting = false;
  const app = AIB.app = {
    onLeave(f) { leave.push(f); },
    // Mọi thao tác ghi nhận đi qua rec(): kiểm tra lưu thật và nói đúng nơi dữ liệu đang nằm.
    rec(type, data, msg) {
      if (!S.add(type, data)) { toast('Không lưu được trên thiết bị. Hãy kiểm tra bộ nhớ trình duyệt hoặc tắt chế độ ẩn danh.'); return false; }
      if (S.profile().mode === 'cloud') { waiting = true; toast(msg + ' Đang gửi lên máy chủ…'); } else toast(msg);
      return true;
    },
    go(name) { if (location.hash === '#' + name) app.render(); else location.hash = name; },
    render() {
      leave.splice(0).forEach(f => { try { f(); } catch (e) { } });
      if (!S.profile()) { view.replaceChildren(...[].concat(AIB.views.welcome())); nav(null); return; }
      let name = (location.hash || '#home').slice(1);
      if (!AIB.views[name] || name === 'welcome') name = 'home';
      const y = window.scrollY;
      view.replaceChildren(...[].concat(AIB.views[name]()));
      nav(name); document.title = 'AI Balance';
      window.scrollTo(0, name === curName ? y : 0); curName = name;
      view.focus({ preventScroll: true });
    },
    boot() { start(); },
    download(name, text, type) {
      const a = h('a', { href: URL.createObjectURL(new Blob([text], { type: type })), download: name });
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
  };
  let curName = null;
  function nav(name) {
    const n = document.getElementById('nav'), g = document.getElementById('gear'); n.hidden = !name; g.hidden = !name; n.classList.remove('open'); document.body.classList.toggle('has-nav', !!name);
    const inActs = ACTS.includes(name);
    n.querySelectorAll('button[data-t]').forEach(b => b.setAttribute('aria-current', (b.dataset.t === name || (b.dataset.t === 'acts' && inActs)) ? 'page' : 'false'));
    g.setAttribute('aria-current', name === 'settings' ? 'page' : 'false'); document.body.dataset.page = name || 'welcome'; view.dataset.page = name || 'welcome';
    n.querySelectorAll('[data-more]').forEach(b => b.setAttribute('aria-expanded', 'false'));
  }
  function banner() {
    const b = document.getElementById('banner'); if (!b) return;
    const s = AIB.sync.state().status, p = S.profile();
    const bad = p && p.mode === 'cloud' && ['session_lost', 'profile_missing'].includes(s);
    b.hidden = !bad; if (bad) b.replaceChildren(h('span', {}, s === 'session_lost' ? 'Phiên đã mất: dữ liệu mới chưa gửi được. ' : 'Hồ sơ trên máy chủ không còn. '), h('button', { class: 'link', onclick: () => app.go('settings') }, 'Xem cách xử lý'));
  }
  function paint() {
    const m = document.getElementById('mode'), p = S.profile(); m.textContent = p ? AIB.sync.label() : '';
    const l = document.getElementById('syncLine'); if (l) l.textContent = 'Trạng thái: ' + AIB.sync.label(); banner();
  }
  const FAIL = ['error', 'offline', 'rate', 'session_lost', 'profile_missing'];
  AIB.sync.subscribe(st => {
    paint(); if (!waiting) return;
    if (st.status === 'ok' && !st.pending) { waiting = false; toast('Đã gửi lên máy chủ.'); }
    else if (FAIL.includes(st.status)) { waiting = false; toast('Chưa gửi được lên máy chủ. Dữ liệu vẫn còn trên máy bạn và sẽ được gửi lại.'); }
  });
  window.addEventListener('aib:restored', () => { paint(); if (!['journal', 'pause', 'lights'].includes((location.hash || '#home').slice(1))) app.render(); });
  window.addEventListener('hashchange', () => app.render());
  async function start() {
    await AIB.journal.init();
    const n = document.getElementById('nav');
    if (!n.children.length) {
      const side = h('div', { class: 'side' }), bar = h('div', { class: 'bar' }), sheet = h('div', { class: 'sheet', role: 'menu', 'aria-label': 'Hoạt động' });
      const btn = (k, label, cls) => h('button', { type: 'button', 'data-t': k, class: cls || '', onclick: () => app.go(k) }, [icon(k), h('span', { class: 'tx' }, label)]);
      SIDE.forEach(g => { if (g.length === 1) side.append(btn(g[0], LABEL[g[0]])); else { side.append(h('p', { class: 'grp' }, g[0])); g.slice(1).forEach(k => side.append(btn(k, LABEL[k]))); } });
      BAR.forEach(b => {
        if (b[0] === 'acts') { const m = h('button', { type: 'button', 'data-t': 'acts', 'data-more': '', 'aria-haspopup': 'true', 'aria-expanded': 'false', onclick: () => { const o = n.classList.toggle('open'); m.setAttribute('aria-expanded', o); } }, [icon('acts'), h('span', { class: 'tx' }, b[1])]); bar.append(m); }
        else bar.append(h('button', { type: 'button', 'data-t': b[0], onclick: () => app.go(b[0]) }, [icon(b[0]), h('span', { class: 'tx' }, b[1])]));
      });
      ACTS.forEach(k => sheet.append(btn(k, LABEL[k], 'sh')));
      n.append(side, sheet, bar);
      document.getElementById('gear').append(icon('settings')); document.getElementById('gear').addEventListener('click', () => app.go('settings'));
      document.addEventListener('keydown', e => { if (e.key === 'Escape') n.classList.remove('open'); });
      document.addEventListener('click', e => { if (n.classList.contains('open') && !e.target.closest('.sheet') && !e.target.closest('[data-more]')) n.classList.remove('open'); });
    }
    AIB.sync.start(); paint(); app.render();
    if (S.takeImportNotice()) toast('Đã giữ lại dữ liệu từ phiên bản cũ. Nhật ký và ghi chú cũ nằm trong mục Nhật ký.');
  }
  start();
})();
