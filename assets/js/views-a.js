// Các màn hình dùng hằng ngày: Hôm nay, Check-in, Dừng 90 giây, Đèn giao thông AI, Luyện câu hỏi, Kết nối thật.
(function () {
  const { h, toast, choice, supportCard, line, head, more } = AIB.ui, S = AIB.store, L = () => AIB.logic, A = () => AIB.app;
  const lab = (list, id) => (list.find(x => x.id === id) || {}).label || id;
  const when = iso => new Date(iso).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  AIB.views = AIB.views || {};
  const V = AIB.views;

  // ===== Hôm nay (Dashboard cá nhân) =====
  V.home = function () {
    const recs = S.records(), wk = S.week(), W = AIB.WEEKS[wk - 1], sug = L().todaySuggestion(recs, wk), wp = L().weekProgress(W, recs);
    const out = [];
    const day = new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long' });
    // Vòng tiến độ tuần (SVG, giữ nguyên aria progressbar)
    const R = 26, C = 2 * Math.PI * R, ns = 'http://www.w3.org/2000/svg';
    const ring = document.createElementNS(ns, 'svg'); ring.setAttribute('viewBox', '0 0 64 64'); ring.setAttribute('class', 'pring'); ring.setAttribute('aria-hidden', 'true');
    [['t', C, 0], ['v', C, C * (1 - wp.pct / 100)]].forEach(([c, d, o]) => { const e = document.createElementNS(ns, 'circle'); e.setAttribute('cx', 32); e.setAttribute('cy', 32); e.setAttribute('r', R); e.setAttribute('class', c); e.setAttribute('stroke-dasharray', d); e.setAttribute('stroke-dashoffset', o); ring.append(e); });
    out.push(h('div', { class: 'card hero' }, [
      h('div', { class: 'hero-top' }, [
        h('div', {}, [h('p', { class: 'eyebrow' }, day), h('h2', {}, 'Việc hôm nay')]),
        h('div', { class: 'pwrap', role: 'progressbar', 'aria-valuenow': wp.pct, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': 'Nhiệm vụ tuần này' }, [ring, h('span', { class: 'pnum' }, wp.done + '/' + wp.total)])]),
      h('p', { class: 'sub' }, 'Tuần ' + wk + ': ' + W.title + ' · ' + wp.done + '/' + wp.total + ' nhiệm vụ'),
      sug.hasCheckin ? h('p', { class: 'done-line' }, [AIB.icon('checkin'), 'Đã check-in hôm nay']) : h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => A().go('checkin') }, 'Check-in ngay')),
      sug.nextMission ? (() => { const m = sug.nextMission, st = L().missionStatus(m, recs, S.ticks(m.code));
        return h('div', { class: 'mini' }, [h('strong', {}, 'Nhiệm vụ gợi ý: ' + m.title), h('p', { class: 'sub' }, m.goal + ' (khoảng ' + m.min + ' phút)' + (m.auto ? ' · ' + st.autoCount + '/' + st.autoNeed : '')),
          h('div', { class: 'row' }, [h('button', { class: 'btn alt', onclick: () => A().go(m.go) }, 'Làm ngay'), h('button', { class: 'btn ghost', onclick: () => A().go('program') }, 'Xem chương trình')])]); })() : null]));
    out.push(h('div', { class: 'tiles', role: 'group', 'aria-label': 'Hoạt động' }, [['checkin', 'Check-in'], ['pause', 'Dừng 90 giây'], ['lights', 'Đèn giao thông AI'], ['prompt', 'Luyện câu hỏi'], ['connect', 'Kết nối thật'], ['survey', 'Khảo sát']]
      .map(([k, t]) => h('button', { class: 'tile', type: 'button', onclick: () => A().go(k) }, [h('span', { class: 'pico' }, AIB.icon(k)), h('span', { class: 'tt' }, t)]))));

    const chk = recs.filter(r => r.type === 'checkin'), tr = L().checkinTrend(recs, 5);
    const rc = [h('h3', {}, 'Cảm xúc gần đây')];
    if (chk.length) {
      const last = chk[0].data;
      rc.push(h('p', {}, 'Lần gần nhất: ' + lab(AIB.EMOTIONS, last.emotion) + ' (' + last.intensity + '/10), ' + when(chk[0].at) + '.'));
      if (chk.length >= 2) rc.push(line(chk.slice(0, 14).reverse().map(r => r.data.intensity), 'Mức độ cảm xúc ở các check-in gần đây'),
        h('p', { class: 'sub' }, 'Mỗi chấm là một check-in (mức độ 1–10). Biểu đồ chỉ cho thấy mức độ mạnh nhẹ, không cho biết tốt hay xấu.'));
      if (tr.direction) rc.push(h('p', { class: 'sub' }, tr.direction === 'steady' ? 'Mức độ trung bình các lần gần đây gần như giữ nguyên so với trước đó.' : 'Mức độ trung bình các lần gần đây ' + (tr.direction === 'up' ? 'cao hơn' : 'thấp hơn') + ' so với trước đó. Đây chỉ là mô tả, không phải đánh giá.'));
    } else rc.push(h('p', { class: 'sub' }, 'Chưa có check-in nào. Sau vài lần, bạn sẽ thấy xu hướng cảm xúc của mình.'));
    out.push(h('div', { class: 'card' }, rc));
    out.push(h('p', { class: 'sub note' }, AIB.TEXT.disclaimer));
    return out;
  };

  // ===== Check-in =====
  V.checkin = function () {
    const emo = choice(AIB.EMOTIONS), urge = choice(AIB.AI_URGE), out = h('div'), lv = h('output', {}, '5');
    const range = h('input', { type: 'range', id: 'lv', min: 1, max: 10, value: 5, oninput: () => { lv.textContent = range.value; } });
    const cause = h('select', { id: 'cause' }, AIB.CAUSES.map(c => h('option', { value: c.id }, c.label)));
    let busy = false;
    const save = () => {
      const e = emo.get(); if (!e) { toast('Hãy chọn một cảm xúc trước.'); return; }
      if (busy) return;
      const data = { emotion: e, intensity: +range.value, cause: cause.value }; if (urge.get()) data.urge = urge.get();
      if (!A().rec('checkin', data, 'Đã lưu check-in.')) return;
      busy = true;
      const fb = L().checkinFeedback(data), tr = L().checkinTrend(S.records(), 5), kids = [h('h3', {}, 'Bạn vừa gọi tên: ' + lab(AIB.EMOTIONS, e) + ' (' + data.intensity + '/10)')];
      fb.tips.forEach(t => kids.push(h('p', {}, t)));
      if (tr.total >= 2 && tr.recent != null) kids.push(h('p', { class: 'sub' }, 'Bạn đã check-in ' + tr.total + ' lần. Mức độ trung bình ' + tr.nRecent + ' lần gần nhất: ' + tr.recent + '/10.'));
      kids.push(h('div', { class: 'row' }, [fb.suggestPause || data.urge === 'yes' ? h('button', { class: 'btn', onclick: () => A().go('pause') }, 'Dừng 90 giây') : null, h('button', { class: 'btn alt', onclick: () => A().go('home') }, 'Về trang Hôm nay')]));
      out.replaceChildren(h('div', { class: 'card hl', role: 'status' }, kids), fb.strong ? supportCard(true) : '');
      out.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    const hist = S.records().filter(r => r.type === 'checkin').slice(0, 7);
    return [h('div', { class: 'card' }, [head('checkin', 'Check-in cảm xúc'), h('p', { class: 'sub' }, 'Khoảng 1 phút. Không có cảm xúc đúng hay sai, và đây không phải chẩn đoán.'),
      h('div', { class: 'lbl' }, '1. Lúc này bạn đang cảm thấy thế nào?'), emo.el,
      h('label', { for: 'lv' }, ['2. Mạnh đến mức nào? ', lv, '/10 ', h('span', { class: 'sub' }, '(1 là rất nhẹ, 10 là rất mạnh)')]), range,
      h('label', { for: 'cause' }, '3. Điều gì liên quan nhất?'), cause,
      h('div', { class: 'lbl' }, '4. Lúc này bạn có đang muốn hỏi AI về chuyện này không?'), urge.el,
      h('p', { class: 'sub' }, 'Câu 4 giúp bạn nhận ra lúc mình hay tìm đến AI. Không có câu trả lời sai.'),
      h('div', { class: 'row' }, h('button', { class: 'btn', onclick: save }, 'Lưu check-in'))]), out,
      hist.length ? h('div', { class: 'card' }, [h('h3', {}, 'Các lần gần đây'), ...hist.map(r => h('div', { class: 'rec' }, [h('span', {}, lab(AIB.EMOTIONS, r.data.emotion) + ' · ' + r.data.intensity + '/10'), h('span', { class: 'sub' }, when(r.at))]))]) : ''];
  };

  // ===== Dừng 90 giây =====
  let tmr = null;
  V.pause = function () {
    const root = h('div'); let t0 = 0, saved = false;
    const stopT = () => { clearInterval(tmr); tmr = null; };
    AIB.app.onLeave(stopT);
    function idle(msg) {
      stopT();
      const ev = h('div', { class: 'row' }, h('button', { class: 'btn', onclick: start }, 'Bắt đầu 90 giây'));
      root.replaceChildren(h('div', { class: 'card' }, [head('pause', 'Dừng 90 giây'), h('p', { class: 'sub' }, 'Dừng lại, hít thở theo nhịp 4-4-4-4 trong 90 giây.'), more('Trước khi hỏi AI hoặc phản ứng, hãy dừng lại một chút. Đây là bài thư giãn ngắn, không thay cho hỗ trợ chuyên môn.'),
        msg ? h('p', { class: 'notice', role: 'status' }, msg) : '', ev]), aids());
    }
    function start() {
      t0 = Date.now(); saved = false;
      const dig = h('div', { class: 'dig', 'aria-hidden': 'true' }, '90'), ring = h('div', { class: 'ring' }, 'Sẵn sàng'), cue = h('p', { class: 'sub', 'aria-hidden': 'true' }), live = h('span', { class: 'sr', 'aria-live': 'polite' });
      root.replaceChildren(h('div', { class: 'card' }, [head('pause', 'Dừng 90 giây'), h('div', { class: 'timer' }, [ring, dig, cue, live]),
        h('p', { class: 'sub' }, 'Hãy để mắt rời khỏi điện thoại nếu bạn muốn. Thời gian tính theo đồng hồ của máy nên vẫn đúng nếu bạn chuyển tab.'),
        h('div', { class: 'row' }, h('button', { class: 'btn alt', onclick: () => idle('Bài bị dừng giữa chừng nên chưa được ghi nhận. Bạn có thể bắt đầu lại bất cứ lúc nào.') }, 'Dừng lại'))]));
      let lastPhase = '';
      const tick = () => {
        const s = L().pauseState(t0, Date.now()); dig.textContent = s.left; ring.textContent = s.label; ring.className = 'ring ' + s.phase; cue.textContent = s.label + ' · còn ' + s.phaseLeft + ' giây';
        if (s.phase !== lastPhase) { live.textContent = s.label; lastPhase = s.phase; }
        if (s.done) { stopT(); finish(); }
      };
      tick(); stopT(); tmr = setInterval(tick, 250);
    }
    function finish() {
      let after = null, next = null; const lv = h('output', {}, '5');
      const range = h('input', { type: 'range', id: 'after', min: 1, max: 10, value: 5, oninput: () => { after = +range.value; lv.textContent = range.value; } });
      const nx = choice(AIB.PAUSE_NEXT, id => { next = id; follow(); }), fol = h('div');
      const follow = () => fol.replaceChildren(next === 'talk_person' ? supportCard(false) : next === 'ask_ai' ? h('div', { class: 'card soft' }, [h('p', {}, 'Nếu bạn hỏi AI, hãy viết rõ bạn cần gì và nhớ kiểm tra lại thông tin quan trọng.'), h('button', { class: 'btn alt', onclick: () => A().go('prompt') }, 'Luyện viết câu hỏi')]) : next === 'no_ai' ? h('p', { class: 'notice' }, 'Biết mình không cần hỏi cũng là một cách làm chủ.') : '');
      const save = h('button', { class: 'btn', onclick: ev => {
        if (saved) return; const d = { kind: 'breath90', secs: 90 }; if (after != null) d.after = after; if (next) d.next = next;
        if (A().rec('pause', d, 'Đã ghi nhận bài dừng 90 giây.')) { saved = true; ev.currentTarget.disabled = true; ev.currentTarget.textContent = 'Đã lưu'; }
      } }, 'Lưu');
      root.replaceChildren(h('div', { class: 'card hl', role: 'status' }, [h('h2', {}, 'Bạn đã hoàn thành 90 giây'),
        h('div', { class: 'lbl' }, 'Suy ngẫm 1: Mức cảm xúc của bạn bây giờ?'), h('label', { for: 'after' }, ['Mức ', lv, '/10 (1 nhẹ, 10 rất mạnh). Không chọn cũng được.']), range,
        h('div', { class: 'lbl' }, 'Suy ngẫm 2: Bạn có thật sự cần hỏi AI lúc này không?'), nx.el, fol,
        h('div', { class: 'row' }, [save, h('button', { class: 'btn alt', onclick: () => idle() }, 'Làm lại')])]));
    }
    function aids() {
      return h('div', { class: 'card' }, [h('h3', {}, 'Hoạt động không màn hình'), h('p', { class: 'sub' }, 'Làm một việc thật, rồi chạm để ghi nhận.'),
        h('div', { class: 'opts' }, AIB.AID.map(a => { const b = h('button', { type: 'button', class: 'opt', 'aria-pressed': 'false', onclick: () => { if (b.getAttribute('aria-pressed') === 'true') return; if (A().rec('pause', { kind: 'aid', aid: a.id }, 'Đã ghi nhận hoạt động.')) b.setAttribute('aria-pressed', 'true'); } }, a.label); return b; }))]);
    }
    idle(); return root;
  };

  // ===== Đèn giao thông AI =====
  V.lights = function () {
    const root = h('div'), done = () => S.records().filter(r => r.type === 'scenario');
    const byId = id => done().find(r => r.data.id === id);
    function list() {
      const n = done().length;
      root.replaceChildren(h('div', { class: 'card' }, [head('lights', 'Đèn giao thông AI'), h('p', { class: 'sub' }, 'Chọn cách bạn sẽ làm, rồi đọc giải thích.'), more('Mỗi tình huống có nhiều cách xử lý. Đây là bài luyện suy nghĩ, không phải bài kiểm tra có điểm.'),
        h('div', { class: 'legend' }, [h('span', { class: 'chip green' }, '● Xanh: nên làm'), h('span', { class: 'chip yellow' }, '▲ Vàng: cần thận trọng'), h('span', { class: 'chip red' }, '■ Đỏ: nên tránh')]),
        h('p', { class: 'sub' }, 'Đã làm ' + n + '/' + AIB.SCENARIOS.length + ' tình huống.')]),
      ...Object.keys(AIB.THEMES).map(th => h('div', { class: 'card' }, [h('h3', {}, AIB.THEMES[th]), ...AIB.SCENARIOS.filter(s => s.theme === th).map(s => {
        const r = byId(s.id); return h('button', { class: 'item', onclick: () => open(s) }, [h('span', {}, s.title), h('span', { class: 'sub' }, r ? 'Đã làm ✓' : 'Chưa làm')]); })])));
    }
    function open(s) {
      const prev = byId(s.id); let locked = !!prev;
      const reveal = (idx) => {
        const o = s.o[idx], R = AIB.RATING, shape = { green: '●', yellow: '▲', red: '■' };
        fb.replaceChildren(h('div', { class: 'card hl', role: 'status' }, [
          h('p', {}, [h('span', { class: 'chip ' + o.r }, shape[o.r] + ' ' + R[o.r]), ' Cách bạn chọn: ', o.t]), h('p', {}, o.f),
          h('h4', {}, 'Tất cả các cách xử lý'), h('ul', { class: 'plain' }, s.o.map(x => h('li', {}, [h('span', { class: 'chip ' + x.r }, shape[x.r] + ' ' + R[x.r]), ' ' + x.t, h('div', { class: 'sub' }, x.f)]))),
          h('h4', {}, 'Vì sao?'), h('p', {}, s.explain), h('p', {}, [h('strong', {}, 'Điều cần nhớ: '), s.lesson]),
          s.theme === 'advice' && s.id === 'S07' ? supportCard(false) : '']));
      };
      const fb = h('div');
      const opts = h('div', { class: 'stack' }, s.o.map((o, i) => h('button', { type: 'button', class: 'opt wide', 'aria-pressed': prev && prev.data.idx === i ? 'true' : 'false', onclick: ev => {
        if (locked) { toast('Bạn đã trả lời tình huống này. Hãy đọc phần giải thích bên dưới.'); return; }
        if (!A().rec('scenario', { id: s.id, idx: i, rating: o.r }, 'Đã ghi nhận lựa chọn.')) return;
        locked = true; [...opts.children].forEach((c, j) => c.setAttribute('aria-pressed', j === i)); reveal(i);
      } }, o.t)));
      root.replaceChildren(h('div', { class: 'card' }, [h('button', { class: 'link', onclick: list }, '← Danh sách tình huống'), h('p', { class: 'sub' }, AIB.THEMES[s.theme]), h('h3', {}, s.title), h('p', {}, s.text), h('p', {}, h('strong', {}, s.q)), opts]), fb);
      if (prev) reveal(prev.data.idx);
    }
    list(); return root;
  };

  // ===== Luyện câu hỏi (Prompt Coach) =====
  V.prompt = function () {
    const ta = h('textarea', { id: 'pt', maxlength: 800, placeholder: 'Gõ câu bạn định hỏi AI. Nội dung này không được lưu lại ở đâu cả.' }), out = h('div');
    const rules = [['Vai trò (nhờ AI đóng vai gì)', /đóng vai|vai trò|với tư cách/i], ['Bối cảnh (tình huống của bạn)', t => t.split(/\s+/).length >= 15],
      ['Mục tiêu rõ (muốn kết quả gì)', /giúp|hãy|liệt kê|so sánh|lập|gợi ý|giải thích/i], ['Định dạng đầu ra', /bảng|gạch đầu dòng|\d+ (cách|ý|bước|gợi ý)|ngắn gọn|ví dụ/i], ['Yêu cầu kiểm chứng', /nguồn|kiểm chứng|lý do|giả định|mức độ chắc chắn/i]];
    const vent = /an ủi|tâm sự|buồn quá|chán quá|cô đơn|không ai|chỉ có cậu|chỉ có bạn/i;
    const run = () => {
      const t = ta.value.trim(); if (t.length < 5) { toast('Hãy nhập câu bạn định hỏi.'); return; }
      const res = rules.map(r => [r[0], typeof r[1] === 'function' ? r[1](t) : r[1].test(t)]), sc = res.filter(r => r[1]).length, hr = new Date().getHours();
      out.replaceChildren(h('div', { class: 'card hl', role: 'status' }, [h('h3', {}, 'Cấu trúc: ' + sc + '/5 phần'), h('p', { class: 'sub' }, 'Chấm theo từ khoá, chưa dùng mô hình AI. Chỉ là gợi ý để câu hỏi rõ hơn, không đánh giá đúng sai.'),
        h('ul', { class: 'chk' }, res.map(r => h('li', { class: r[1] ? 'ok' : 'no' }, (r[1] ? 'Có: ' : 'Thiếu: ') + r[0]))),
        h('p', {}, 'Mẫu: "Hãy đóng vai [vai trò]. Tình huống của tôi: [mô tả]. Giúp tôi [mục tiêu], trả lời dạng [định dạng], và nói rõ chỗ nào tôi cần kiểm chứng lại."'),
        h('button', { class: 'btn alt', onclick: ev => { if (A().rec('prompt', { score: sc }, 'Đã lưu lần luyện.')) ev.currentTarget.disabled = true; } }, 'Lưu lần luyện này (chỉ lưu điểm cấu trúc)')]),
        vent.test(t) ? supportCard(false) : '', (hr >= 22 || hr < 5) ? h('div', { class: 'card soft' }, 'Đã khuya. Nếu chuyện này không gấp, nghỉ ngơi trước rồi quay lại sau cũng được.') : '');
    };
    return [h('div', { class: 'card' }, [head('prompt', 'Luyện viết câu hỏi cho AI'), h('p', { class: 'sub' }, 'Kiểm tra câu hỏi có đủ 5 phần chưa.'), more('Câu hỏi đủ ý giúp AI trả lời hữu ích hơn. Luôn đối chiếu câu trả lời với nguồn đáng tin cậy.'), h('label', { for: 'pt' }, 'Câu bạn định hỏi AI'), ta, h('div', { class: 'row' }, h('button', { class: 'btn', onclick: run }, 'Phân tích'))]), out];
  };

  // ===== Kết nối thật =====
  V.connect = function () {
    const who = choice(AIB.PEOPLE);
    return [supportCard(false), h('div', { class: 'card' }, [head('connect', 'Ghi lại một kết nối thật'), h('p', { class: 'sub' }, 'Bạn vừa trò chuyện trực tiếp với ai? Chỉ ghi nhóm người, không ghi tên.'), who.el,
      h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => { if (!who.get()) { toast('Hãy chọn một lựa chọn.'); return; } if (A().rec('connect', { who: who.get() }, 'Đã ghi nhận kết nối.')) A().go('connect'); } }, 'Lưu'))])];
  };
})();
