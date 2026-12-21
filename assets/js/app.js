// Khung ứng dụng: khởi động, điều hướng (hash), ghi nhận hoạt động, thanh trạng thái.
(function () {
  const { h, toast } = AIB.ui, S = AIB.store, view = document.getElementById('view');
  const TABS = [['home', 'Hôm nay'], ['checkin', 'Check-in'], ['pause', 'Dừng 90 giây'], ['lights', 'Đèn AI'], ['program', '4 tuần'], ['journal', 'Nhật ký'], ['progress', 'Tiến độ'], ['settings', 'Cài đặt']];
  const EXTRA = ['prompt', 'connect', 'survey'];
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
    const n = document.querySelector('nav.tabs>div'); n.hidden = !name;
    n.querySelectorAll('button').forEach(b => b.setAttribute('aria-current', b.dataset.t === name ? 'page' : 'false'));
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
    const n = document.querySelector('nav.tabs>div'); if (!n.children.length) TABS.forEach(t => n.append(h('button', { 'data-t': t[0], onclick: () => app.go(t[0]) }, t[1])));
    AIB.sync.start(); paint(); app.render();
    if (S.takeImportNotice()) toast('Đã giữ lại dữ liệu từ phiên bản cũ. Nhật ký và ghi chú cũ nằm trong mục Nhật ký.');
  }
  start();
})();
