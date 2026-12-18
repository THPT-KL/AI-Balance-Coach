(function () {
  const { h, toast, ask } = AIB.ui, S = AIB.store, view = document.getElementById('view');
  const TABS = [['home', 'Hôm nay'], ['checkin', 'Check-in'], ['balance', 'Cân bằng'], ['prompt', 'Prompt'], ['connect', 'Kết nối']];
  const lab = (list, id) => (list.find(x => x.id === id) || {}).label || id;
  let timer = null;
  function stopTimer() { clearInterval(timer); timer = null; }
  // Mọi thao tác ghi nhận đi qua rec(): kiểm tra kết quả lưu thật và nói đúng nơi dữ liệu đang nằm.
  let waiting = false;
  function rec(type, data, local, msg) {
    if (!S.add(type, data, local)) { toast('Không lưu được trên thiết bị. Hãy kiểm tra bộ nhớ trình duyệt hoặc tắt chế độ ẩn danh.'); return false; }
    if (S.profile().mode === 'cloud') { waiting = true; toast(msg + ' Đang gửi lên máy chủ…'); } else toast(msg);
    return true;
  }

  function choice(list, onPick) { // nhóm nút chọn, hỗ trợ bàn phím
    let val = null; const box = h('div', { class: 'opts', role: 'group' });
    list.forEach(o => { const b = h('button', { type: 'button', class: 'opt', 'aria-pressed': 'false', onclick: () => { val = o.id;[...box.children].forEach(c => c.setAttribute('aria-pressed', c === b)); onPick && onPick(o.id); } }, o.label); box.append(b); });
    return { el: box, get: () => val };
  }
  function supportCard(strong) {
    return h('div', { class: 'card ' + (strong ? 'alert' : 'warn'), role: 'note' }, [h('h3', {}, 'Nói chuyện với một người thật'),
    h('p', {}, 'AI không thay được một người đang ở bên bạn. Hãy nói với thầy cô, tư vấn viên của trường hoặc người lớn bạn tin tưởng.'),
    h('p', { class: 'sub' }, 'Nếu bạn nghĩ đến việc làm hại bản thân hoặc đang gặp nguy hiểm: báo ngay cho người lớn gần nhất, gọi 111 (Tổng đài quốc gia bảo vệ trẻ em) hoặc 115 (cấp cứu).')]);
  }

  const V = {
    home() {
      const p = S.profile(), wk = S.week(), W = AIB.WEEKS[wk - 1], done = S.count(W.type, wk), pct = Math.min(100, Math.round(done / W.target * 100));
      const recs = S.records().slice(0, 6);
      return [h('div', { class: 'card hl' }, [h('h2', {}, 'Tuần ' + wk + ': ' + W.title), h('p', {}, W.task),
      h('div', { class: 'bar', role: 'progressbar', 'aria-valuenow': pct, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': 'Tiến độ tuần' }, h('i', { style: 'width:' + pct + '%' })),
      h('p', { class: 'sub' }, done + '/' + W.target + ' lần (' + W.codes + ')')]),
      h('div', { class: 'card' }, [h('h3', {}, 'Tổng quan 4 tuần'), ...AIB.WEEKS.map(w => h('div', { class: 'rec' }, [h('span', {}, 'Tuần ' + w.n + ' · ' + w.title), h('span', {}, S.count(w.type, w.n) + '/' + w.target)]))]),
      h('div', { class: 'card' }, [h('h3', {}, 'Gần đây'), recs.length ? recs.map(r => h('div', { class: 'rec' }, [h('span', {}, AIB.TYPE_LABEL[r.type]), h('span', { class: 'sub' }, new Date(r.at).toLocaleString('vi-VN'))])) : h('p', { class: 'sub' }, 'Chưa có hoạt động nào. Bắt đầu với một lần check-in nhé.')]),
      dataCard(p)];
    },
    checkin() {
      const emo = choice(AIB.EMOTIONS), out = h('div'), lv = h('output', {}, '5');
      const range = h('input', { type: 'range', id: 'lv', min: 1, max: 10, value: 5, oninput: () => lv.textContent = range.value });
      const cause = h('select', { id: 'cause' }, AIB.CAUSES.map(c => h('option', { value: c.id }, c.label)));
      const note = h('textarea', { id: 'note', maxlength: 300, placeholder: 'Không bắt buộc. Chỉ lưu trên máy bạn.' });
      const save = () => {
        const e = emo.get(); if (!e) { toast('Hãy chọn một cảm xúc trước.'); return; }
        if (!rec('checkin', { emotion: e, intensity: +range.value, cause: cause.value }, note.value.trim(), 'Đã lưu check-in.')) return;
        const hi = +range.value >= 8 && e !== 'calm';
        out.replaceChildren(h('div', { class: 'card hl', role: 'status' }, [h('h3', {}, 'Đã lưu: ' + lab(AIB.EMOTIONS, e) + ' (' + range.value + '/10)'),
        h('p', {}, hi ? 'Cảm xúc đang khá mạnh. Hãy thử Trạm cân bằng trước, và cân nhắc nói với người bạn tin tưởng.' : 'Cảm ơn bạn đã dừng lại để gọi tên cảm xúc. Muốn thử Trạm cân bằng không?'),
        h('button', { class: 'btn alt', onclick: () => go('balance') }, 'Sang Trạm cân bằng')]), hi ? supportCard(true) : '');
        note.value = '';
      };
      return [h('div', { class: 'card' }, [h('h2', {}, 'Check-in cảm xúc'), h('p', { class: 'sub' }, 'Mất khoảng 1 phút.'),
      h('div', { class: 'lbl' }, '1. Bạn đang cảm thấy thế nào?'), emo.el,
      h('label', { for: 'lv' }, ['2. Mức độ: ', lv, '/10']), range,
      h('label', { for: 'cause' }, '3. Điều gì liên quan nhất?'), cause,
      h('label', { for: 'note' }, '4. Ghi chú riêng'), note,
      h('div', { class: 'row' }, h('button', { class: 'btn', onclick: save }, 'Lưu check-in'))]), out];
    },
    balance() {
      const dig = h('div', { class: 'dig', 'aria-hidden': 'true' }, '90'), ring = h('div', { class: 'ring' }, 'Sẵn sàng'),
        live = h('span', { class: 'sr', 'aria-live': 'polite' }), btn = h('button', { class: 'btn' }, 'Bắt đầu 90 giây');
      let left = 90, run = false, t0 = 0;
      const phases = ['Hít vào (4 giây)', 'Giữ nhẹ (4 giây)', 'Thở ra (4 giây)', 'Nghỉ (4 giây)'];
      function tick() {
        left = Math.max(0, 90 - Math.floor((Date.now() - t0) / 1000)); dig.textContent = left;
        const s = (90 - left) % 16, i = Math.floor(s / 4); ring.textContent = phases[i]; live.textContent = i === 0 && s % 16 === 0 ? phases[0] : '';
        ring.className = 'ring ' + (i === 0 ? 'in' : i === 2 ? 'out' : '');
        if (left <= 0) { stopTimer(); run = false; btn.textContent = 'Làm lại'; ring.className = 'ring'; ring.textContent = 'Xong'; rec('pause', { kind: 'breath90' }, '', 'Bạn đã hoàn thành 90 giây.'); left = 90; }
      }
      btn.onclick = () => {
        if (run) { stopTimer(); run = false; left = 90; dig.textContent = 90; ring.className = 'ring'; ring.textContent = 'Đã dừng'; btn.textContent = 'Bắt đầu 90 giây'; return; }
        run = true; t0 = Date.now(); btn.textContent = 'Dừng'; tick(); timer = setInterval(tick, 250);
      };
      const aids = h('div', { class: 'opts' }, AIB.AID.map(a => { const b = h('button', { type: 'button', class: 'opt', 'aria-pressed': 'false', onclick: () => { if (b.getAttribute('aria-pressed') === 'true') return; if (rec('pause', { kind: 'aid', aid: a.id }, '', 'Đã lưu hoạt động.')) b.setAttribute('aria-pressed', 'true'); } }, a.label); return b; }));
      return [h('div', { class: 'card' }, [h('h2', {}, 'Trạm cân bằng'), h('p', { class: 'sub' }, 'Hít thở theo nhịp 4-4-4-4 trong 90 giây. Đây là bài tập thư giãn ngắn, không thay cho hỗ trợ chuyên môn.'),
      h('div', { class: 'timer' }, [ring, dig, live]), h('div', { class: 'row' }, btn)]),
      h('div', { class: 'card' }, [h('h3', {}, 'Hoạt động không màn hình'), h('p', { class: 'sub' }, 'Làm một việc, rồi chạm để ghi nhận.'), aids])];
    },
    prompt() {
      const ta = h('textarea', { id: 'pt', maxlength: 800, placeholder: 'Dán hoặc gõ câu bạn định hỏi AI. Nội dung này không được lưu.' }), out = h('div');
      const rules = [['Vai trò (nhờ AI đóng vai gì)', /đóng vai|vai trò|với tư cách/i], ['Bối cảnh (tình huống của bạn)', t => t.split(/\s+/).length >= 15],
      ['Mục tiêu rõ (muốn kết quả gì)', /giúp|hãy|liệt kê|so sánh|lập|gợi ý|giải thích/i], ['Định dạng đầu ra', /bảng|gạch đầu dòng|\d+ (cách|ý|bước|gợi ý)|ngắn gọn|ví dụ/i], ['Yêu cầu kiểm chứng', /nguồn|kiểm chứng|lý do|giả định|mức độ chắc chắn/i]];
      const vent = /an ủi|tâm sự|buồn quá|chán quá|cô đơn|không ai|chỉ có cậu|chỉ có bạn/i;
      const run = () => {
        const t = ta.value.trim(); if (t.length < 5) { toast('Hãy nhập câu bạn định hỏi.'); return; }
        const res = rules.map(r => [r[0], typeof r[1] === 'function' ? r[1](t) : r[1].test(t)]), sc = res.filter(r => r[1]).length, items = [];
        const hr = new Date().getHours();
        out.replaceChildren(h('div', { class: 'card hl', role: 'status' }, [h('h3', {}, 'Điểm cấu trúc: ' + sc + '/5'), h('p', { class: 'sub' }, 'Chấm theo quy tắc từ khoá, chưa dùng mô hình AI. Chỉ là gợi ý, không phải đánh giá đúng sai.'),
        h('ul', { class: 'chk' }, res.map(r => h('li', { class: r[1] ? 'ok' : 'no' }, (r[1] ? 'Có: ' : 'Thiếu: ') + r[0]))),
        h('p', {}, 'Mẫu cải thiện: "Hãy đóng vai [vai trò]. Tình huống của tôi: [mô tả]. Giúp tôi [mục tiêu], trả lời dạng [định dạng], và nói rõ chỗ nào cần tôi kiểm chứng lại."'),
        h('p', { class: 'sub' }, 'Luôn đối chiếu thông tin AI đưa ra với nguồn đáng tin cậy.'),
        h('button', { class: 'btn alt', onclick: ev => { if (rec('prompt', { score: sc }, '', 'Đã lưu lần luyện.')) ev.currentTarget.disabled = true; } }, 'Lưu lần luyện này')]),
          vent.test(t) ? supportCard(false) : '', (hr >= 22 || hr < 5) ? h('div', { class: 'card warn' }, 'Đã khuya. Nếu chuyện này không gấp, nghỉ ngơi trước rồi quay lại sau cũng được.') : '');
      };
      return [h('div', { class: 'card' }, [h('h2', {}, 'Prompt Coach'), h('p', { class: 'sub' }, 'Kiểm tra câu hỏi của bạn có đủ 5 phần giúp AI trả lời hữu ích hơn.'), h('label', { for: 'pt' }, 'Câu bạn định hỏi AI'), ta, h('div', { class: 'row' }, h('button', { class: 'btn', onclick: run }, 'Phân tích'))]), out];
    },
    connect() {
      const who = choice(AIB.PEOPLE), note = h('textarea', { id: 'cn', maxlength: 300, placeholder: 'Không bắt buộc. Chỉ lưu trên máy bạn.' });
      return [supportCard(false), h('div', { class: 'card' }, [h('h2', {}, 'Ghi lại một kết nối thật'), h('p', { class: 'sub' }, 'Bạn vừa trò chuyện trực tiếp với ai?'), who.el, h('label', { for: 'cn' }, 'Ghi chú riêng'), note,
      h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => { if (!who.get()) { toast('Hãy chọn một lựa chọn.'); return; } if (!rec('connect', { who: who.get() }, note.value.trim(), 'Đã lưu kết nối.')) return; go('connect'); } }, 'Lưu'))])];
    }
  };

  function exportCsv() {
    if (!S.records().length) { toast('Chưa có dữ liệu để tải.'); return; }
    const a = h('a', { href: URL.createObjectURL(new Blob([S.exportCsv()], { type: 'text/csv;charset=utf-8' })), download: 'ai-balance-' + S.profile().pid + '.csv' });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  async function wipe() {
    const cloud = S.profile().mode === 'cloud';
    if (!await ask('Xoá dữ liệu?', cloud ? 'Dữ liệu của bạn trên máy chủ và trên thiết bị này sẽ bị xoá và không khôi phục được.' : 'Toàn bộ dữ liệu trên thiết bị này sẽ bị xoá và không khôi phục được.', 'Xoá')) return;
    if (cloud) {   // chỉ xoá cục bộ sau khi máy chủ xác nhận đã xoá
      if (!await AIB.sync.deleteRemote()) { toast('Chưa xoá được trên máy chủ. Dữ liệu trên máy vẫn còn, hãy kiểm tra mạng rồi thử lại.'); return; }
    }
    S.clear(); location.replace('index.html');
  }
  function dataCard(p) {
    const cloud = p.mode === 'cloud', can = AIB.sync.enabled();
    const kids = [h('h3', {}, 'Dữ liệu của bạn'),
      h('p', { class: 'sub' }, 'Mã: ' + p.pid + ' · Lớp: ' + p.cls + '. ' + (cloud
        ? 'Các hoạt động (loại cảm xúc, mức độ, nhóm nguyên nhân, hoạt động, điểm prompt, nhóm người kết nối, thời điểm) được gửi lên máy chủ nghiên cứu. Ghi chú tự viết và nội dung câu hỏi AI không bao giờ được gửi, chỉ nằm trên thiết bị này.'
        : 'Hiện dữ liệu chỉ nằm trên thiết bị này, chưa gửi đi đâu. Ghi chú tự viết không nằm trong file xuất.'))];
    if (cloud) kids.push(h('p', { class: 'sub', id: 'syncLine', role: 'status' }, 'Trạng thái: ' + AIB.sync.label()));
    const row = [h('button', { class: 'btn alt', onclick: exportCsv }, 'Tải CSV')];
    if (cloud) row.push(h('button', { class: 'btn alt', onclick: () => { toast('Đang thử gửi lại…'); AIB.sync.push().then(() => AIB.sync.pull()); } }, 'Gửi lại ngay'));
    if (cloud && ['session_lost', 'profile_missing'].includes(AIB.sync.state().status)) row.push(h('button', { class: 'btn', onclick: () => location.assign('index.html?rejoin=1') }, 'Tham gia lại bằng mã lớp'));
    if (!cloud && can) row.push(h('button', { class: 'btn alt', onclick: () => location.assign('index.html?upgrade=1') }, 'Tham gia nghiên cứu (gửi dữ liệu)'));
    row.push(h('button', { class: 'btn danger', onclick: wipe }, 'Xoá dữ liệu & thoát'));
    kids.push(h('div', { class: 'row' }, row));
    return h('div', { class: 'card' }, kids);
  }
  function go(name) {
    stopTimer(); if (!V[name]) name = 'home'; location.hash = name;
    view.replaceChildren(...[].concat(V[name]()));
    document.querySelectorAll('nav.tabs button').forEach(b => b.setAttribute('aria-current', b.dataset.t === name ? 'page' : 'false'));
    window.scrollTo(0, 0);
  }
  if (!S.profile()) { location.replace('index.html'); return; }
  const nav = document.querySelector('nav.tabs>div');
  TABS.forEach(t => nav.append(h('button', { 'data-t': t[0], onclick: () => go(t[0]) }, t[1])));
  const badge = document.getElementById('mode');
  const paint = () => { badge.textContent = AIB.sync.label(); const l = document.getElementById('syncLine'); if (l) l.textContent = 'Trạng thái: ' + AIB.sync.label(); };
  const FAIL = ['error', 'offline', 'rate', 'session_lost', 'profile_missing'];
  AIB.sync.subscribe(st => {
    paint();
    if (!waiting) return;
    if (st.status === 'ok' && !st.pending) { waiting = false; toast('Đã gửi lên máy chủ.'); }
    else if (FAIL.includes(st.status)) { waiting = false; toast('Chưa gửi được lên máy chủ. Dữ liệu vẫn còn trên máy bạn và sẽ được gửi lại.'); }
  });
  window.addEventListener('aib:restored', () => { if ((location.hash || '#home') === '#home') go('home'); paint(); });
  AIB.sync.start(); paint();
  go((location.hash || '#home').slice(1));
})();
