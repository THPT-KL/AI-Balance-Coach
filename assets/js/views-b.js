// Màn hình: Chào mừng, Chương trình 4 tuần, Nhật ký, Tiến độ, Khảo sát, Cài đặt.
(function () {
  const { h, toast, ask, input, supportCard, line } = AIB.ui, S = AIB.store, J = AIB.journal, L = () => AIB.logic, A = () => AIB.app;
  const lab = (list, id) => (list.find(x => x.id === id) || {}).label || id;
  const when = iso => new Date(iso).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const V = AIB.views, C = () => window.AIB_CONFIG || {};

  // ===== Bảng tham gia nghiên cứu (dùng ở màn chào và ở Cài đặt) =====
  function joinPanel(upgrade) {
    const code = h('input', { id: 'jc', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', placeholder: 'Mã lớp 8 ký tự', maxlength: 12 });
    const agree = h('input', { type: 'checkbox', id: 'ag' }), msg = h('p', { class: 'notice', role: 'status', hidden: true });
    const btn = h('button', { class: 'btn', onclick: async () => {
      msg.hidden = true; if (!agree.checked) { say('Hãy đánh dấu ô đồng ý trước khi tham gia.'); return; }
      btn.disabled = true; btn.textContent = 'Đang kết nối…';
      const r = await AIB.sync.join(code.value);
      btn.disabled = false; btn.textContent = 'Tham gia';
      if (!r.ok) { say(AIB.sync.message(r.error)); return; }
      S.joinCloud(r); AIB.sync.start(); A().go('home'); toast('Đã tham gia lớp ' + r.class_name + '.');
      if (AIB.sync.enabled()) setTimeout(() => toast('Bước tiếp theo: vào Cài đặt để tạo mã khôi phục.'), 4000);
    } }, 'Tham gia');
    const say = t => { msg.textContent = t; msg.hidden = false; };
    return h('div', { class: 'card' }, [h('h3', {}, 'Tham gia nghiên cứu cùng lớp (tuỳ chọn)'),
      h('p', {}, 'Nếu bạn tham gia, các hoạt động có cấu trúc sẽ được gửi lên máy chủ nghiên cứu của chương trình.'),
      h('p', { class: 'lbl' }, 'Sẽ được gửi:'), h('ul', { class: 'plain' }, ['loại cảm xúc, mức độ, nhóm nguyên nhân, và lựa chọn "có muốn hỏi AI không"', 'đã dừng 90 giây hay chưa, mức cảm xúc sau khi dừng', 'lựa chọn ở các tình huống đèn giao thông, nhiệm vụ đã hoàn thành', 'câu trả lời khảo sát (nếu bạn làm), thời điểm và mã tham gia ngẫu nhiên']),
      h('p', { class: 'lbl' }, 'KHÔNG bao giờ được gửi:'), h('ul', { class: 'plain' }, ['nhật ký, ghi chú, nội dung bạn gõ vào Luyện câu hỏi', 'tên, lớp học cụ thể ngoài tên lớp nghiên cứu, số điện thoại, địa chỉ']),
      h('ul', { class: 'plain' }, ['Tham gia hoàn toàn tự nguyện. Không tham gia vẫn dùng được toàn bộ ứng dụng.', 'Bạn có thể xoá dữ liệu của mình trên máy chủ bất cứ lúc nào trong Cài đặt.', 'Thời gian lưu dữ liệu: ' + (C().RETENTION || '(nhà trường sẽ thông báo)') + '. Người liên hệ khi muốn hỏi hoặc xoá dữ liệu: ' + (C().CONTACT || '(nhà trường sẽ thông báo)') + '.', 'Chương trình chỉ dành cho học sinh khi nhà trường và phụ huynh/người giám hộ đã cho phép.']),
      upgrade ? h('p', { class: 'sub' }, 'Các hoạt động bạn đã làm trên máy này (không gồm nhật ký và dữ liệu nhập từ bản cũ) sẽ được gửi sau khi bạn tham gia.') : '',
      h('label', { class: 'check', for: 'ag' }, [agree, ' Mình đã đọc và đồng ý tham gia (đã được người giám hộ cho phép).']),
      h('label', { for: 'jc' }, 'Mã lớp (do thầy cô cung cấp)'), code, msg, h('div', { class: 'row' }, btn)]);
  }
  function recoverPanel() {
    const code = h('input', { id: 'rc', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', placeholder: 'XXXX-XXXX-XXXX', maxlength: 20 }), msg = h('p', { class: 'notice', role: 'status', hidden: true });
    const btn = h('button', { class: 'btn alt', onclick: async () => {
      msg.hidden = true; btn.disabled = true; btn.textContent = 'Đang kiểm tra…';
      const r = await AIB.sync.recover(code.value); btn.disabled = false; btn.textContent = 'Khôi phục';
      if (!r.ok) { msg.textContent = AIB.sync.message(r.error); msg.hidden = false; return; }
      S.joinCloud(r); AIB.sync.start(); A().go('home'); toast('Đã khôi phục hồ sơ ' + r.public_code + '. Nhật ký trên máy cũ không có ở đây (nhật ký không được gửi lên máy chủ).');
    } }, 'Khôi phục');
    return h('div', { class: 'card' }, [h('h3', {}, 'Đã có mã khôi phục?'), h('p', { class: 'sub' }, 'Dùng khi bạn đổi điện thoại, xoá dữ liệu trình duyệt hoặc mất phiên. Các hoạt động đã gửi lên máy chủ sẽ được tải về. Nhật ký thì không, vì chưa bao giờ rời khỏi máy cũ.'),
      h('label', { for: 'rc' }, 'Mã khôi phục'), code, msg, h('div', { class: 'row' }, btn)]);
  }

  V.welcome = function () {
    const kids = [h('div', { class: 'card hl' }, [h('h2', {}, 'Chào mừng đến với AI Balance'), h('p', {}, 'Thực hành 4 tuần: nhận biết cảm xúc, làm chủ việc dùng AI, có trách nhiệm với thông tin, và giữ cân bằng với người thật.'),
      h('p', { class: 'sub' }, AIB.TEXT.disclaimer), h('button', { class: 'btn', onclick: () => { if (S.startLocal()) A().boot(); else toast('Không lưu được trên thiết bị. Hãy tắt chế độ ẩn danh hoặc kiểm tra bộ nhớ trình duyệt.'); } }, 'Bắt đầu, chỉ lưu trên máy này'),
      h('p', { class: 'sub' }, 'Dữ liệu ở lại trong trình duyệt của bạn, không gửi đi đâu.' )])];
    if (AIB.sync.enabled()) kids.push(joinPanel(false), recoverPanel());
    else kids.push(h('div', { class: 'card soft' }, [h('h3', {}, 'Tham gia nghiên cứu cùng lớp'), h('p', { class: 'sub' }, 'Tính năng này chưa mở. Nó chỉ mở khi nhà trường và phụ huynh/người giám hộ đã phê duyệt.')]));
    return kids;
  };

  // ===== Chương trình 4 tuần =====
  V.program = function () {
    const recs = S.records(), cur = S.week();
    return [h('div', { class: 'card' }, [h('h2', {}, 'Chương trình 4 tuần'), h('p', { class: 'sub' }, 'Nhận biết, Làm chủ, Trách nhiệm, Cân bằng. Bạn đang ở tuần ' + cur + '. Không có nhiệm vụ nào bị khoá, hãy làm theo nhịp của mình.')]),
      ...AIB.WEEKS.map(w => {
        const wp = L().weekProgress(w, recs);
        const box = h('details', { class: 'card week' + (w.n === cur ? ' hl' : ''), open: w.n === cur }, [h('summary', {}, [h('strong', {}, 'Tuần ' + w.n + ': ' + w.title), h('span', { class: 'sub' }, ' · ' + wp.done + '/' + wp.total)]), h('p', { class: 'sub' }, w.sub),
          h('div', { class: 'bar', role: 'progressbar', 'aria-valuenow': wp.pct, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': 'Tuần ' + w.n }, h('i', { style: 'width:' + wp.pct + '%' }))]);
        w.missions.forEach(m => box.append(missionCard(m, recs)));
        return box;
      })];
  };
  function missionCard(m, recs) {
    const st = L().missionStatus(m, recs, S.ticks(m.code)), box = h('div', { class: 'mission' + (st.done ? ' done' : '') });
    box.append(h('h4', {}, (st.done ? '✓ ' : '') + m.title), h('p', { class: 'sub' }, 'Mục tiêu: ' + m.goal + ' · Khoảng ' + m.min + ' phút'),
      h('ol', {}, m.steps.map(s => h('li', {}, s))));
    const crit = h('div', { class: 'crit' }, h('div', { class: 'lbl' }, 'Điều kiện hoàn thành'));
    if (m.auto) crit.append(h('p', { class: st.autoOk ? 'ok' : '' }, (st.autoOk ? '✓ ' : '○ ') + m.auto.label + ': ' + st.autoCount + '/' + st.autoNeed + ' (tự đếm)'));
    (m.manual || []).forEach((t, i) => { const id = m.code + '-' + i; crit.append(h('label', { class: 'check', for: id }, [h('input', { type: 'checkbox', id: id, checked: st.manual[i], disabled: st.done, onchange: ev => { S.setTick(m.code, i, ev.target.checked); A().render(); } }), ' ' + t])); });
    box.append(crit);
    if (st.done) box.append(h('div', { class: 'notice' }, m.feedback));
    else box.append(h('div', { class: 'row' }, [h('button', { class: 'btn alt', onclick: () => A().go(m.go) }, 'Mở công cụ'),
      h('button', { class: 'btn', disabled: !st.canComplete, onclick: () => { if (A().rec('mission', { code: m.code }, 'Đã hoàn thành nhiệm vụ.')) { A().render(); toast(m.feedback); } } }, 'Hoàn thành nhiệm vụ')]));
    return box;
  }

  // ===== Nhật ký riêng =====
  V.journal = function () {
    const root = h('div'); let editing = null;
    async function draw() {
      const kids = [h('div', { class: 'card' }, [h('h2', {}, 'Nhật ký riêng'), h('p', { class: 'sub' }, AIB.TEXT.journalLocal)])];
      if (J.isLocked()) {
        const msg = h('p', { class: 'notice', hidden: true });
        kids.push(h('div', { class: 'card' }, [h('h3', {}, 'Nhật ký đang khoá'), h('button', { class: 'btn', onclick: async () => {
          const p = await input('Mở khoá nhật ký', 'Nhập cụm mật khẩu của bạn.', { type: 'password', ok: 'Mở khoá' }); if (p == null) return;
          if (await J.unlock(p)) draw(); else { msg.textContent = 'Cụm mật khẩu không đúng.'; msg.hidden = false; }
        } }, 'Nhập cụm mật khẩu'), msg,
          h('p', { class: 'sub' }, 'Quên cụm mật khẩu thì không thể lấy lại nội dung. Cách duy nhất là xoá toàn bộ nhật ký và bắt đầu lại.'),
          h('button', { class: 'btn danger', onclick: async () => { if (await ask('Xoá toàn bộ nhật ký?', 'Nhật ký đã khoá sẽ bị xoá vĩnh viễn và không khôi phục được.', 'Xoá nhật ký')) { J.reset(); draw(); } } }, 'Quên cụm mật khẩu, xoá nhật ký')]));
        root.replaceChildren(...kids); return;
      }
      const ta = h('textarea', { id: 'jt', maxlength: 2000, placeholder: 'Hôm nay mình nhận ra…' });
      const sug = h('div', { class: 'opts' }, AIB.JOURNAL_PROMPTS.map(p => h('button', { class: 'opt', type: 'button', onclick: () => { ta.value = p + '\n'; ta.focus(); } }, p)));
      kids.push(h('div', { class: 'card' }, [h('label', { for: 'jt' }, 'Viết cho riêng mình'), ta, h('details', {}, [h('summary', {}, 'Gợi ý để bắt đầu'), sug]),
        h('div', { class: 'row' }, h('button', { class: 'btn', onclick: async ev => { const b = ev.currentTarget; b.disabled = true; const e = await J.add(ta.value); b.disabled = false; if (e) { toast('Đã lưu vào nhật ký (chỉ trên máy này).'); draw(); } else toast('Chưa lưu được. Hãy viết nội dung, hoặc kiểm tra bộ nhớ trình duyệt.'); } }, 'Lưu'))]));
      const list = J.list(), box = h('div', { class: 'card' }, h('h3', {}, 'Lịch sử (' + list.length + ')'));
      if (!list.length) box.append(h('p', { class: 'sub' }, 'Chưa có mục nào.'));
      list.forEach(e => {
        if (editing === e.id) {
          const t = h('textarea', { maxlength: 2000, 'aria-label': 'Sửa mục nhật ký' }); t.value = e.text;
          box.append(h('div', { class: 'entry' }, [t, h('div', { class: 'row' }, [h('button', { class: 'btn', onclick: async () => { if (await J.update(e.id, t.value)) { editing = null; draw(); } else toast('Chưa lưu được.'); } }, 'Lưu sửa'), h('button', { class: 'btn alt', onclick: () => { editing = null; draw(); } }, 'Huỷ')])]));
        } else box.append(h('div', { class: 'entry' }, [h('div', { class: 'meta' }, when(e.at) + (e.edited ? ' · đã sửa' : '')), h('p', { class: 'pre' }, e.text),
          h('div', { class: 'row' }, [h('button', { class: 'link', onclick: () => { editing = e.id; draw(); } }, 'Sửa'), h('button', { class: 'link', onclick: async () => { if (await ask('Xoá mục này?', 'Mục nhật ký sẽ bị xoá khỏi máy này và không khôi phục được.', 'Xoá')) { await J.remove(e.id); draw(); } } }, 'Xoá')])]));
      });
      kids.push(box);
      const tools = [];
      if (list.length) tools.push(h('button', { class: 'btn alt', onclick: () => A().download('ai-balance-nhat-ky.txt', J.text(), 'text/plain;charset=utf-8') }, 'Tải nhật ký (.txt)'));
      if (!J.isEncrypted()) tools.push(h('button', { class: 'btn alt', onclick: async () => {
        const p = await input('Khoá nhật ký bằng cụm mật khẩu', 'Từ 6 ký tự. Nếu quên, không ai lấy lại được nhật ký, kể cả chúng tôi.', { type: 'password', ok: 'Tiếp tục' }); if (p == null) return;
        if (p.length < 6) { toast('Cụm mật khẩu cần ít nhất 6 ký tự.'); return; }
        const p2 = await input('Nhập lại cụm mật khẩu', 'Nhập lại để chắc chắn bạn gõ đúng.', { type: 'password', ok: 'Khoá nhật ký' }); if (p2 == null) return;
        if (p !== p2) { toast('Hai lần nhập không giống nhau.'); return; }
        if (await J.enableLock(p)) { toast('Đã khoá nhật ký.'); draw(); } else toast('Chưa khoá được.');
      } }, 'Khoá bằng cụm mật khẩu'));
      else tools.push(h('button', { class: 'btn alt', onclick: () => { J.lockNow(); draw(); } }, 'Khoá ngay'), h('button', { class: 'btn alt', onclick: async () => { if (await ask('Bỏ khoá nhật ký?', 'Nhật ký sẽ được lưu không mã hoá trên máy này.', 'Bỏ khoá', false)) { await J.disableLock(); draw(); } } }, 'Bỏ khoá'));
      kids.push(h('div', { class: 'card' }, [h('h3', {}, 'Công cụ'), h('div', { class: 'row' }, tools), h('p', { class: 'sub' }, 'Khoá nhật ký là tuỳ chọn, bảo vệ nhật ký nếu người khác mượn máy của bạn. Nó không thay cho việc đặt mật khẩu cho điện thoại.')]));
      root.replaceChildren(...kids);
    }
    draw(); return root;
  };

  // ===== Tiến độ (cá nhân; không bảng xếp hạng) =====
  V.progress = function () {
    const recs = S.records(), out = [];
    out.push(h('div', { class: 'card' }, [h('h2', {}, 'Tiến độ của bạn'), h('p', { class: 'sub' }, 'Trang này chỉ dành cho bạn. Không có bảng xếp hạng và không so sánh với bạn khác. Số liệu ở đây là mức tham gia và cảm nhận do chính bạn ghi lại, không phải điểm đánh giá việc dùng AI giỏi hay kém.')]));
    // 1. Mức tham gia
    const types = ['checkin', 'pause', 'scenario', 'mission', 'connect', 'prompt'];
    const rows = AIB.WEEKS.map(w => [h('span', {}, 'Tuần ' + w.n + ' ' + w.title)].concat(types.map(t => h('span', { class: 'num' }, recs.filter(r => r.type === t && r.week === w.n).length))));
    out.push(h('div', { class: 'card' }, [h('h3', {}, 'Hoạt động đã làm'), h('p', { class: 'sub' }, 'Loại: ' + types.map(t => AIB.TYPE_LABEL[t]).join(' · ') + '. Nhật ký (' + J.count() + ' mục) không nằm trong thống kê này.'),
      h('div', { class: 'grid6', role: 'table', 'aria-label': 'Hoạt động theo tuần' }, [h('span', {}, '')].concat(types.map(t => h('span', { class: 'num hd' }, AIB.TYPE_LABEL[t].slice(0, 8)))).concat([].concat(...rows)))]));
    // 2. Nhiệm vụ
    const mdone = AIB.WEEKS.map(w => L().weekProgress(w, recs));
    out.push(h('div', { class: 'card' }, [h('h3', {}, 'Chương trình 4 tuần'), ...AIB.WEEKS.map((w, i) => h('div', { class: 'rec' }, [h('span', {}, 'Tuần ' + w.n + ' ' + w.title), h('span', {}, mdone[i].done + '/' + mdone[i].total + ' nhiệm vụ')]))]));
    // 3. Cảm xúc
    const chk = recs.filter(r => r.type === 'checkin'), tr = L().checkinTrend(recs, 5), ec = {};
    chk.forEach(r => { ec[r.data.emotion] = (ec[r.data.emotion] || 0) + 1; });
    const emoKids = [h('h3', {}, 'Cảm xúc qua thời gian')];
    if (chk.length < 2) emoKids.push(h('p', { class: 'sub' }, 'Cần ít nhất 2 check-in để vẽ xu hướng. Hiện có ' + chk.length + '.'));
    else {
      emoKids.push(line(chk.slice(0, 20).reverse().map(r => r.data.intensity), 'Mức độ cảm xúc theo các check-in'), h('p', { class: 'sub' }, 'Mỗi chấm là một check-in (mức mạnh nhẹ 1–10). Mức cao không có nghĩa là "xấu", chỉ là cảm xúc đang mạnh.'),
        h('ul', { class: 'plain' }, Object.keys(ec).sort((a, b) => ec[b] - ec[a]).map(k => h('li', {}, lab(AIB.EMOTIONS, k) + ': ' + ec[k] + ' lần'))));
      if (tr.direction) emoKids.push(h('p', {}, tr.nRecent + ' check-in gần nhất có mức trung bình ' + tr.recent + '/10, trước đó ' + tr.previous + '/10.'));
    }
    out.push(h('div', { class: 'card' }, emoKids));
    // 4. Dừng 90 giây
    const pe = L().pauseEffect(recs), np = recs.filter(r => r.type === 'pause' && r.data.kind === 'breath90').length;
    out.push(h('div', { class: 'card' }, [h('h3', {}, 'Dừng 90 giây'), h('p', {}, 'Bạn đã hoàn thành ' + np + ' lần.'),
      pe.n >= 3 ? h('p', {}, 'Trong ' + pe.n + ' lần có check-in ngay trước đó, mức cảm xúc sau khi dừng: thấp hơn ' + pe.lower + ' lần, bằng ' + pe.same + ' lần, cao hơn ' + pe.higher + ' lần. Đây chỉ là mô tả những lần bạn ghi lại, chưa chứng minh bài dừng là nguyên nhân.') : h('p', { class: 'sub' }, 'Chưa đủ dữ liệu để so sánh (cần ít nhất 3 lần có check-in ngay trước và mức sau khi dừng).')]));
    // 5. Tình huống
    const ss = L().scenarioStats(recs);
    out.push(h('div', { class: 'card' }, [h('h3', {}, 'Đèn giao thông AI'), h('p', {}, 'Đã làm ' + ss.n + '/' + AIB.SCENARIOS.length + ' tình huống. Bạn chọn Xanh ' + ss.green + ', Vàng ' + ss.yellow + ', Đỏ ' + ss.red + ' lần.'),
      h('p', { class: 'sub' }, 'Đây là bài luyện suy nghĩ, không phải điểm. Một lựa chọn "Đỏ" là cơ hội để đọc giải thích, không phải thất bại.')]));
    // 6. Khảo sát
    const waves = ['pre', 'mid', 'post'], sv = {}; waves.forEach(w => { const r = S.surveyRec(w); if (r) sv[w] = r.data.answers; });
    const svKids = [h('h3', {}, 'Khảo sát tự đánh giá (bản nháp)')];
    if (!Object.keys(sv).length) svKids.push(h('p', { class: 'sub' }, 'Bạn chưa làm khảo sát nào. Khảo sát không bắt buộc.'), h('button', { class: 'btn alt', onclick: () => A().go('survey') }, 'Đến khảo sát'));
    else {
      svKids.push(h('div', { class: 'grid4', role: 'table', 'aria-label': 'Điểm trung bình từng nhóm theo đợt' }, [h('span', {}, '')].concat(waves.map(w => h('span', { class: 'num hd' }, AIB.SURVEY_WAVES[w].split(' ')[0]))).concat([].concat(...Object.keys(AIB.SURVEY_GROUPS).map(g => [h('span', {}, AIB.SURVEY_GROUPS[g])].concat(waves.map(w => h('span', { class: 'num' }, sv[w] ? L().surveyGroupMeans(sv[w])[g] : '–'))))))),
        h('p', { class: 'sub' }, 'Thang 1–5 (5 là đồng ý nhất). Điểm cao hơn ở một nhóm chỉ cho biết bạn đồng ý với các câu nhiều hơn.'));
      if (sv.pre && (sv.post || sv.mid)) {
        const to = sv.post || sv.mid, ch = L().surveyChange(sv.pre, to), sign = v => (v > 0 ? '+' : '') + v;
        svKids.push(h('h4', {}, 'Thay đổi so với lần đầu'), h('ul', { class: 'plain' }, Object.keys(ch).map(g => h('li', {}, AIB.SURVEY_GROUPS[g] + ': ' + (ch[g]['nhận thức'] != null ? 'nhận thức ' + sign(ch[g]['nhận thức']) : '') + (ch[g]['nhận thức'] != null && ch[g]['hành vi'] != null ? ', ' : '') + (ch[g]['hành vi'] != null ? 'hành vi tự báo cáo ' + sign(ch[g]['hành vi']) : '')))));
      }
    }
    out.push(h('div', { class: 'card' }, svKids));
    out.push(h('div', { class: 'card soft' }, [h('h3', {}, 'Cách đọc các số này'), h('ul', { class: 'plain' }, [
      'Hoạt động đã làm: bạn đã tham gia bao nhiêu. Không cho biết bạn dùng AI tốt đến đâu.', 'Khảo sát: là điều bạn tự cảm nhận vào thời điểm đó và có thể khác với việc bạn làm thật.',
      'Thay đổi nhận thức: bạn hiểu biết và tự tin hơn hay không. Thay đổi hành vi tự báo cáo: bạn nói mình đã làm khác đi. Cả hai đều chưa phải hành vi được quan sát.', 'Điểm cao không có nghĩa bạn dùng AI tốt hơn người điểm thấp, và ngược lại.']), h('div', { class: 'row' }, h('button', { class: 'btn alt', onclick: () => A().download('ai-balance-cua-toi.csv', S.csv(), 'text/csv;charset=utf-8') }, 'Tải dữ liệu của tôi (CSV)'))]));
    return out;
  };

  // ===== Khảo sát =====
  V.survey = function () {
    const root = h('div'), wk = S.week(), open = { pre: true, mid: wk >= 2, post: wk >= 4 };
    function list() {
      root.replaceChildren(h('div', { class: 'card' }, [h('h2', {}, 'Khảo sát tự đánh giá'), h('p', { class: 'sub' }, 'Không bắt buộc, mất khoảng 3 phút, không có đáp án đúng sai. ' + AIB.TEXT.surveyDraft),
        h('p', { class: 'sub' }, S.profile().mode === 'cloud' ? 'Câu trả lời được gửi lên máy chủ nghiên cứu với mã tham gia ngẫu nhiên của bạn (xem mục "Sẽ được gửi" khi tham gia).' : 'Bạn đang ở chế độ chỉ lưu trên máy: câu trả lời chỉ để bạn tự so sánh, không gửi đi đâu.')]),
      ...['pre', 'mid', 'post'].map(w => { const r = S.surveyRec(w);
        return h('div', { class: 'card' }, [h('h3', {}, AIB.SURVEY_WAVES[w]), r ? h('p', { class: 'sub' }, 'Đã làm ngày ' + when(r.at) + '. Không sửa được sau khi gửi.') : open[w] ? h('button', { class: 'btn', onclick: () => form(w) }, 'Làm khảo sát') : h('p', { class: 'sub' }, 'Mở từ tuần ' + (w === 'mid' ? 2 : 4) + '.')]); }));
    }
    function form(wave) {
      const ans = {}, errs = h('p', { class: 'notice', role: 'alert', hidden: true }); let cur = null;
      const groups = Object.keys(AIB.SURVEY_GROUPS), blocks = groups.map(g => h('fieldset', { class: 'card' }, [h('legend', {}, AIB.SURVEY_GROUPS[g]), ...AIB.SURVEY_ITEMS.filter(i => i.c.startsWith(g)).map(it => {
        const row = h('div', { class: 'likert', role: 'radiogroup', 'aria-labelledby': 'q-' + it.c }, [1, 2, 3, 4, 5].map(v => h('label', { class: 'lk' }, [h('input', { type: 'radio', name: it.c, value: v, onchange: () => { ans[it.c] = v; } }), h('span', {}, v)])));
        return h('div', { class: 'q' }, [h('p', { id: 'q-' + it.c }, it.t), row, h('div', { class: 'ends sub' }, [h('span', {}, '1 = hoàn toàn không đúng'), h('span', {}, '5 = hoàn toàn đúng')])]); })]));
      const send = h('button', { class: 'btn', onclick: () => {
        if (!L().surveyComplete(ans)) { errs.textContent = 'Còn câu chưa trả lời. Bạn cần trả lời đủ 15 câu, hoặc quay lại và làm vào lúc khác.'; errs.hidden = false; return; }
        if (A().rec('survey', { wave: wave, answers: Object.assign({}, ans), version: AIB.SURVEY_VERSION }, 'Đã lưu khảo sát.')) { toast('Cảm ơn bạn đã trả lời.'); list(); }
      } }, 'Gửi khảo sát');
      root.replaceChildren(h('div', { class: 'card' }, [h('button', { class: 'link', onclick: list }, '← Quay lại'), h('h2', {}, AIB.SURVEY_WAVES[wave]), h('p', { class: 'sub' }, AIB.TEXT.surveyDraft + ' Chọn mức từ 1 đến 5 cho từng câu.')]), ...blocks, errs, h('div', { class: 'row' }, send));
    }
    list(); return root;
  };

  // ===== Cài đặt & dữ liệu =====
  V.settings = function () {
    const p = S.profile(), cloud = p.mode === 'cloud', root = h('div'), can = AIB.sync.enabled();
    const kids = [h('div', { class: 'card' }, [h('h2', {}, 'Cài đặt và dữ liệu'), h('p', {}, 'Mã tham gia: ' + p.pid + (p.cls ? ' · Lớp: ' + p.cls : '')),
      h('p', { class: 'sub' }, cloud ? 'Các hoạt động có cấu trúc được gửi lên máy chủ nghiên cứu. Nhật ký, ghi chú và nội dung bạn gõ không bao giờ được gửi.' : 'Dữ liệu chỉ nằm trên thiết bị này, chưa gửi đi đâu.'),
      cloud ? h('p', { class: 'sub', id: 'syncLine', role: 'status' }, 'Trạng thái: ' + AIB.sync.label()) : '']),
      h('div', { class: 'card' }, [h('h3', {}, 'Dữ liệu của bạn'), h('div', { class: 'row' }, [
        h('button', { class: 'btn alt', onclick: () => A().download('ai-balance-cua-toi.csv', S.csv(), 'text/csv;charset=utf-8') }, 'Tải CSV hoạt động của tôi'),
        cloud ? h('button', { class: 'btn alt', onclick: () => { toast('Đang thử gửi lại…'); AIB.sync.push().then(() => AIB.sync.pull()); } }, 'Gửi lại ngay') : '',
        h('button', { class: 'btn danger', onclick: wipe }, 'Xoá dữ liệu và thoát')]), h('p', { class: 'sub' }, 'File CSV không có nhật ký.')])];
    if (cloud) {
      const st = h('p', { class: 'sub' }, 'Đang kiểm tra…'), s = AIB.sync.state().status;
      kids.push(h('div', { class: 'card' }, [h('h3', {}, 'Mã khôi phục và thiết bị'),
        h('p', { class: 'sub' }, 'Danh tính của bạn gắn với trình duyệt này. Nếu đổi máy hoặc xoá dữ liệu trình duyệt, bạn cần mã khôi phục để nối lại hồ sơ cũ (nếu không, hoạt động cũ sẽ không còn thuộc về bạn). Máy chủ chỉ lưu bản mã hoá một chiều của mã, không đọc lại được.'), st,
        h('button', { class: 'btn alt', onclick: async () => {
          const r = await AIB.sync.createRecovery(); if (!r.ok) { toast(AIB.sync.message(r.error)); return; }
          await ask('Mã khôi phục của bạn', r.code + '\n\nHãy chép ra giấy hoặc nơi an toàn NGAY BÂY GIỜ. Mã chỉ hiện một lần. Tạo mã mới sẽ làm mã cũ mất tác dụng. Ai có mã này đều có thể nối vào hồ sơ của bạn.', 'Mình đã lưu mã', false);
          draw();
        } }, 'Tạo mã khôi phục mới')]));
      AIB.sync.myStatus().then(m => { st.textContent = m ? (m.has_recovery ? 'Bạn đã tạo mã khôi phục. Số thiết bị đã liên kết: ' + m.devices + '.' : 'Bạn CHƯA tạo mã khôi phục. Nên tạo ngay.') : 'Chưa kiểm tra được (cần kết nối mạng).'; });
      if (['session_lost', 'profile_missing'].includes(s)) kids.unshift(s === 'session_lost' ? h('div', { class: 'card alert', role: 'alert' }, [h('h3', {}, 'Phiên đã mất'), h('p', {}, 'Trình duyệt không còn đăng nhập ẩn danh cũ. Hãy nhập mã khôi phục để nối lại hồ sơ của bạn.')]) : h('div', { class: 'card alert', role: 'alert' }, [h('h3', {}, 'Hồ sơ trên máy chủ không còn'), h('p', {}, 'Có thể dữ liệu đã được xoá từ một thiết bị khác. Bạn có thể tiếp tục dùng ứng dụng, chỉ lưu trên máy này.'), h('button', { class: 'btn', onclick: () => { S.toLocal(); A().boot(); A().go('home'); } }, 'Chuyển sang chỉ lưu trên máy')]));
      if (s === 'session_lost') kids.push(recoverPanel());
    } else if (can) kids.push(joinPanel(true), recoverPanel());
    const imp = (S.profile() && S.records().some(r => r.imported));
    if (imp) kids.push(h('div', { class: 'card soft' }, h('p', { class: 'sub' }, 'Một số check-in được nhập từ phiên bản cũ của ứng dụng. Chúng chỉ nằm trên máy này và không bao giờ được gửi lên máy chủ.')));
    kids.push(h('div', { class: 'card soft' }, [h('h3', {}, 'Về ứng dụng'), h('p', { class: 'sub' }, AIB.TEXT.disclaimer), h('p', { class: 'sub' }, AIB.TEXT.help)]));
    root.replaceChildren(...kids);
    function draw() { A().render(); }
    async function wipe() {
      if (!await ask('Xoá dữ liệu?', cloud ? 'Dữ liệu của bạn trên máy chủ (mọi thiết bị đã liên kết) và trên thiết bị này, kể cả nhật ký, sẽ bị xoá và không khôi phục được.' : 'Toàn bộ dữ liệu trên thiết bị này, kể cả nhật ký, sẽ bị xoá và không khôi phục được.', 'Xoá')) return;
      if (cloud && !await AIB.sync.deleteRemote()) { toast('Chưa xoá được trên máy chủ. Dữ liệu trên máy vẫn còn, hãy kiểm tra mạng rồi thử lại.'); return; }
      S.clear(); J.reset(); location.replace(location.pathname);
    }
    return root;
  };
})();
