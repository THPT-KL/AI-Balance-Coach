(function () {
  'use strict';

  /* ================= Dữ liệu nội dung ================= */

  var EMOTIONS = [
    { id: 'vui', face: '😊', name: 'Vui', tip: 'Hãy ghi lại điều khiến bạn vui để nhớ lại những lúc khó khăn.' },
    { id: 'binhyen', face: '😌', name: 'Bình yên', tip: 'Tận hưởng cảm giác này và nhớ xem điều gì đã giúp bạn thấy bình yên.' },
    { id: 'biet-on', face: '🙏', name: 'Biết ơn', tip: 'Thử nhắn một lời cảm ơn tới người đã giúp bạn hôm nay.' },
    { id: 'lo-lang', face: '😟', name: 'Lo lắng', tip: 'Viết ra điều bạn lo, rồi tách thành phần mình kiểm soát được và phần không kiểm soát được.' },
    { id: 'cang-thang', face: '😣', name: 'Căng thẳng', tip: 'Thử bài Dừng 90 giây: hít vào 4 nhịp, thở ra 6 nhịp.' },
    { id: 'buon', face: '😢', name: 'Buồn', tip: 'Buồn là cảm xúc bình thường. Bạn có thể kể với một người bạn tin tưởng.' },
    { id: 'gian', face: '😠', name: 'Giận', tip: 'Chưa nhắn hay nói gì vội. Hãy dừng 90 giây trước khi phản ứng.' },
    { id: 'met', face: '🥱', name: 'Mệt mỏi', tip: 'Cơ thể cần nghỉ. Uống nước, đứng dậy vươn vai, và ngủ đủ giấc tối nay.' }
  ];

  var HEAVY = ['lo-lang', 'cang-thang', 'buon', 'gian', 'met'];

  var LIGHTS = [
    { id: 1, text: 'Nhờ AI giải thích lại một khái niệm bạn chưa hiểu trên lớp.', color: 'g',
      why: 'Dùng AI để hiểu bài giúp bạn học tốt hơn, miễn là sau đó bạn tự giải thích lại bằng lời của mình.' },
    { id: 2, text: 'Nhờ AI viết bài văn rồi nộp cho thầy cô như bài của mình.', color: 'r',
      why: 'Nộp sản phẩm của AI như của mình là gian lận và bạn không học được gì từ bài đó.' },
    { id: 3, text: 'Tự làm bài toán trước, rồi nhờ AI kiểm tra và chỉ ra chỗ sai.', color: 'g',
      why: 'Bạn đã tự suy nghĩ trước, AI chỉ là người soát lỗi nên đây là cách dùng có chủ đích.' },
    { id: 4, text: 'Nhờ AI gợi ý dàn ý cho bài thuyết trình, rồi bạn tự viết nội dung.', color: 'y',
      why: 'Khá ổn, nhưng cần cẩn thận: hãy đổi dàn ý theo ý của bạn và kiểm tra lại thông tin AI đưa ra.' },
    { id: 5, text: 'Hỏi AI về một vấn đề sức khỏe tinh thần nghiêm trọng và chỉ làm theo AI.', color: 'r',
      why: 'AI không thay được người thật. Hãy nói với thầy cô, gia đình hoặc chuyên gia có trình độ.' },
    { id: 6, text: 'Copy câu trả lời của AI về số liệu lịch sử mà không kiểm tra nguồn.', color: 'y',
      why: 'AI có thể nhầm hoặc bịa thông tin. Hãy đối chiếu với sách giáo khoa hoặc nguồn đáng tin.' },
    { id: 7, text: 'Dùng AI để luyện nói tiếng Anh và nhờ nó sửa lỗi phát âm, ngữ pháp.', color: 'g',
      why: 'Đây là luyện tập, bạn vẫn là người nói và học từ lỗi của mình.' },
    { id: 8, text: 'Mở chat với AI hàng giờ khi buồn thay vì nói chuyện với bạn bè, người thân.', color: 'y',
      why: 'AI có thể là chỗ nói ra cho nhẹ lòng, nhưng đừng để nó thay thế kết nối với người thật.' }
  ];

  var WEEKS = [
    { title: 'Tuần 1 – Nhận biết cảm xúc', tasks: [
      'Check-in cảm xúc ít nhất 3 ngày',
      'Gọi tên 1 cảm xúc khó chịu và viết điều gây ra nó',
      'Thử bài Dừng 90 giây một lần'
    ] },
    { title: 'Tuần 2 – Dừng lại trước khi phản ứng', tasks: [
      'Dùng Dừng 90 giây khi bạn thấy giận hoặc căng thẳng',
      'Viết 1 mục nhật ký về một tình huống bạn đã bình tĩnh hơn',
      'Ngủ đủ giấc ít nhất 3 đêm'
    ] },
    { title: 'Tuần 3 – Dùng AI có chủ đích', tasks: [
      'Làm hết các tình huống ở Đèn giao thông AI',
      'Tự làm một bài tập trước rồi mới nhờ AI kiểm tra',
      'Kiểm tra lại một thông tin AI đưa bằng sách hoặc nguồn khác'
    ] },
    { title: 'Tuần 4 – Giữ thói quen', tasks: [
      'Nhắn hoặc gặp một người bạn để trò chuyện (không qua AI)',
      'Viết 3 điều bạn biết ơn trong tuần',
      'Tự đặt một quy tắc dùng AI cho riêng mình và ghi vào nhật ký'
    ] }
  ];

  var PTS = { checkin: 10, pause: 5, light: 2, mission: 10, journal: 3 };

  /* ================= Trạng thái ================= */

  var KEY = 'aibalance.static.v1';

  function fresh() {
    return { points: 0, checkins: {}, pauses: 0, lights: {}, missions: {}, journal: [] };
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return fresh();
      var s = JSON.parse(raw);
      var f = fresh();
      for (var k in f) { if (s && s[k] !== undefined) f[k] = s[k]; }
      return f;
    } catch (e) { return fresh(); }
  }

  var state = load();

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* bỏ qua */ }
    document.getElementById('points').textContent = state.points;
  }

  function addPoints(n) { state.points += n; save(); }

  /* ================= Tiện ích ================= */

  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  function dateKey(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function fmtTime(ts) {
    var d = new Date(ts);
    return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear() +
      ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  function streak() {
    var n = 0;
    var d = new Date();
    if (!state.checkins[dateKey(d)]) d.setDate(d.getDate() - 1);
    while (state.checkins[dateKey(d)]) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }

  /* Tạo phần tử an toàn: nội dung luôn là văn bản, không bao giờ là HTML */
  function h(tag, props) {
    var node = document.createElement(tag);
    props = props || {};
    for (var k in props) {
      if (k === 'class') node.className = props[k];
      else if (k === 'text') node.textContent = props[k];
      else if (k.indexOf('on') === 0) node.addEventListener(k.slice(2), props[k]);
      else if (props[k] === true) node.setAttribute(k, '');
      else if (props[k] !== false && props[k] != null) node.setAttribute(k, props[k]);
    }
    for (var i = 2; i < arguments.length; i++) {
      var c = arguments[i];
      if (c == null || c === false) continue;
      node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    }
    return node;
  }

  /* ================= Điều hướng ================= */

  var app = document.getElementById('app');
  var tabs = document.getElementById('tabs');
  var cleanup = null; /* dọn dẹp khi rời trang (ví dụ dừng đồng hồ) */

  var VIEWS = {
    home: renderHome,
    checkin: renderCheckin,
    pause: renderPause,
    lights: renderLights,
    missions: renderMissions,
    journal: renderJournal
  };

  function go(view) {
    if (!VIEWS[view]) view = 'home';
    if (cleanup) { cleanup(); cleanup = null; }
    var btns = tabs.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) {
      btns[i].classList.toggle('active', btns[i].getAttribute('data-view') === view);
    }
    app.textContent = '';
    VIEWS[view]();
    if (location.hash !== '#' + view) {
      try { history.replaceState(null, '', '#' + view); } catch (e) { /* bỏ qua */ }
    }
    window.scrollTo(0, 0);
  }

  tabs.addEventListener('click', function (e) {
    var v = e.target && e.target.getAttribute && e.target.getAttribute('data-view');
    if (v) go(v);
  });

  window.addEventListener('hashchange', function () { go(location.hash.slice(1)); });

  document.getElementById('resetBtn').addEventListener('click', function () {
    if (confirm('Xóa toàn bộ điểm, check-in, nhiệm vụ và nhật ký trên máy này? Không thể khôi phục.')) {
      state = fresh();
      save();
      go('home');
    }
  });

  /* ================= Trang chủ ================= */

  function renderHome() {
    var today = state.checkins[dateKey()];
    var totalTasks = WEEKS.length * 3;
    var doneTasks = 0;
    for (var k in state.missions) { if (state.missions[k]) doneTasks++; }

    app.appendChild(h('h2', { text: 'Chào bạn 👋' }));
    app.appendChild(h('p', { class: 'lead',
      text: 'Gọi tên cảm xúc, dừng lại 90 giây và dùng AI có chủ đích. Mỗi ngày một chút.' }));

    app.appendChild(h('div', { class: 'grid' },
      h('div', { class: 'card stat' }, h('div', { class: 'num', text: String(state.points) }), h('div', { class: 'lbl', text: 'Tổng điểm' })),
      h('div', { class: 'card stat' }, h('div', { class: 'num', text: String(streak()) }), h('div', { class: 'lbl', text: 'Ngày check-in liên tiếp' })),
      h('div', { class: 'card stat' }, h('div', { class: 'num', text: doneTasks + '/' + totalTasks }), h('div', { class: 'lbl', text: 'Nhiệm vụ hoàn thành' })),
      h('div', { class: 'card stat' }, h('div', { class: 'num', text: String(state.pauses) }), h('div', { class: 'lbl', text: 'Lần dừng 90 giây' }))
    ));

    var todayCard = h('div', { class: 'card' });
    if (today) {
      var emo = findEmotion(today.emotion);
      todayCard.appendChild(h('h3', { text: 'Hôm nay bạn cảm thấy ' + emo.face + ' ' + emo.name.toLowerCase() }));
      todayCard.appendChild(h('p', { text: emo.tip }));
      todayCard.appendChild(h('button', { class: 'btn secondary', type: 'button', onclick: function () { go('checkin'); } }, 'Sửa check-in'));
    } else {
      todayCard.appendChild(h('h3', { text: 'Bạn chưa check-in hôm nay' }));
      todayCard.appendChild(h('p', { text: 'Mất chưa đến 1 phút và được +' + PTS.checkin + ' điểm.' }));
      todayCard.appendChild(h('button', { class: 'btn', type: 'button', onclick: function () { go('checkin'); } }, 'Check-in ngay'));
    }
    app.appendChild(todayCard);

    app.appendChild(h('div', { class: 'card' },
      h('h3', { text: 'Gợi ý nhanh' }),
      h('div', { class: 'row' },
        h('button', { class: 'btn secondary', type: 'button', onclick: function () { go('pause'); } }, 'Dừng 90 giây'),
        h('button', { class: 'btn secondary', type: 'button', onclick: function () { go('lights'); } }, 'Luyện đèn giao thông AI'),
        h('button', { class: 'btn secondary', type: 'button', onclick: function () { go('missions'); } }, 'Xem nhiệm vụ')
      )
    ));
  }

  function findEmotion(id) {
    for (var i = 0; i < EMOTIONS.length; i++) { if (EMOTIONS[i].id === id) return EMOTIONS[i]; }
    return EMOTIONS[0];
  }

  /* ================= Check-in ================= */

  function renderCheckin() {
    var key = dateKey();
    var existing = state.checkins[key];
    var selected = existing ? existing.emotion : null;
    var level = existing ? existing.level : 3;

    app.appendChild(h('h2', { text: 'Check-in cảm xúc' }));
    app.appendChild(h('p', { class: 'lead', text: 'Gọi tên cảm xúc hiện tại của bạn. Không có cảm xúc đúng hay sai.' }));

    var card = h('div', { class: 'card' });
    var grid = h('div', { class: 'emotions' });
    var btns = {};
    EMOTIONS.forEach(function (e) {
      var b = h('button', { class: 'emo' + (e.id === selected ? ' sel' : ''), type: 'button',
        onclick: function () {
          selected = e.id;
          for (var id in btns) btns[id].classList.toggle('sel', id === selected);
          update();
        } },
        h('span', { class: 'face', text: e.face }), e.name);
      btns[e.id] = b;
      grid.appendChild(b);
    });
    card.appendChild(grid);

    var lvlOut = h('strong', { text: String(level) });
    var range = h('input', { type: 'range', min: '1', max: '5', value: String(level), id: 'lvl',
      oninput: function () { level = Number(range.value); lvlOut.textContent = String(level); update(); } });
    card.appendChild(h('label', { for: 'lvl' }, 'Mức độ mạnh (1 nhẹ – 5 rất mạnh): ', lvlOut));
    card.appendChild(range);

    var note = h('textarea', { id: 'note', maxlength: '500', placeholder: 'Điều gì khiến bạn cảm thấy vậy? (không bắt buộc)' });
    note.value = existing && existing.note ? existing.note : '';
    card.appendChild(h('label', { for: 'note', text: 'Ghi chú' }));
    card.appendChild(note);

    var feedback = h('div');
    card.appendChild(feedback);

    var saveBtn = h('button', { class: 'btn', type: 'button', disabled: !selected,
      onclick: function () {
        if (!selected) return;
        var first = !state.checkins[key];
        state.checkins[key] = { emotion: selected, level: level, note: note.value.slice(0, 500), at: Date.now() };
        if (first) addPoints(PTS.checkin); else save();
        feedback.textContent = '';
        feedback.appendChild(h('div', { class: 'notice' }, first ? 'Đã lưu check-in. +' + PTS.checkin + ' điểm. ' : 'Đã cập nhật check-in. ', findEmotion(selected).tip));
        saveBtn.textContent = 'Cập nhật';
      } }, existing ? 'Cập nhật' : 'Lưu check-in');
    card.appendChild(h('div', { class: 'row', style: 'margin-top:14px' }, saveBtn));
    app.appendChild(card);

    function update() {
      saveBtn.disabled = !selected;
      feedback.textContent = '';
      if (selected && HEAVY.indexOf(selected) !== -1 && level >= 4) {
        feedback.appendChild(h('div', { class: 'notice warn' },
          'Cảm xúc này đang khá mạnh. Bạn có thể thử bài Dừng 90 giây, và nên nói chuyện với thầy cô, gia đình hoặc người lớn mà bạn tin tưởng. Nếu bạn thấy không an toàn, hãy tìm người giúp ngay.',
          h('div', { style: 'margin-top:8px' }, h('button', { class: 'btn secondary', type: 'button', onclick: function () { go('pause'); } }, 'Dừng 90 giây'))));
      }
    }
    update();
  }

  /* ================= Dừng 90 giây ================= */

  function renderPause() {
    var TOTAL = 90;
    var timer = null;

    app.appendChild(h('h2', { text: 'Dừng 90 giây' }));
    app.appendChild(h('p', { class: 'lead', text: 'Hít vào 4 nhịp, thở ra 6 nhịp. Cảm xúc mạnh thường dịu đi sau khoảng 90 giây.' }));

    var circle = h('div', { class: 'breath', text: 'Sẵn sàng' });
    var clock = h('div', { class: 'timer', text: '1:30' });
    var msg = h('p', { class: 'lead', style: 'text-align:center', text: 'Ngồi thoải mái, thả lỏng vai.' });
    var startBtn = h('button', { class: 'btn', type: 'button', onclick: start }, 'Bắt đầu');
    var stopBtn = h('button', { class: 'btn secondary', type: 'button', onclick: stop }, 'Dừng');
    stopBtn.hidden = true;

    app.appendChild(h('div', { class: 'card' },
      h('div', { class: 'breath-wrap' }, circle),
      clock, msg,
      h('div', { class: 'row', style: 'justify-content:center' }, startBtn, stopBtn)
    ));

    function show(sec) {
      var m = Math.floor(sec / 60);
      var s = sec % 60;
      clock.textContent = m + ':' + pad(s);
    }

    function start() {
      var t0 = Date.now();
      startBtn.hidden = true;
      stopBtn.hidden = false;
      circle.classList.remove('in', 'out');
      timer = setInterval(function () {
        var elapsed = (Date.now() - t0) / 1000;
        var left = Math.max(0, Math.ceil(TOTAL - elapsed));
        show(left);
        var phase = elapsed % 10;
        if (phase < 4) {
          circle.textContent = 'Hít vào';
          circle.classList.add('in'); circle.classList.remove('out');
        } else {
          circle.textContent = 'Thở ra';
          circle.classList.add('out'); circle.classList.remove('in');
        }
        if (elapsed >= TOTAL) finish();
      }, 200);
    }

    function halt() {
      if (timer) { clearInterval(timer); timer = null; }
      circle.classList.remove('in', 'out');
      stopBtn.hidden = true;
    }

    function stop() {
      halt();
      circle.textContent = 'Sẵn sàng';
      show(TOTAL);
      startBtn.hidden = false;
      msg.textContent = 'Bạn đã dừng. Thử lại khi sẵn sàng.';
    }

    function finish() {
      halt();
      state.pauses += 1;
      addPoints(PTS.pause);
      circle.textContent = 'Xong!';
      show(0);
      startBtn.hidden = false;
      startBtn.textContent = 'Làm lại';
      msg.textContent = 'Bạn vừa dừng lại trọn 90 giây. +' + PTS.pause + ' điểm. Bây giờ hãy gọi tên cảm xúc của bạn.';
    }

    cleanup = halt;
  }

  /* ================= Đèn giao thông AI ================= */

  function renderLights() {
    app.appendChild(h('h2', { text: 'Đèn giao thông AI' }));
    app.appendChild(h('p', { class: 'lead',
      text: 'Xanh: nên dùng. Vàng: dùng thận trọng. Đỏ: không nên. Chọn màu mà bạn nghĩ đúng, mỗi tình huống đúng lần đầu được +' + PTS.light + ' điểm.' }));

    var names = { g: 'Xanh', y: 'Vàng', r: 'Đỏ' };

    LIGHTS.forEach(function (item) {
      var card = h('div', { class: 'card' });
      card.appendChild(h('p', { text: item.text }));
      var result = h('div');
      var row = h('div', { class: 'lights' });
      var answered = state.lights[item.id] !== undefined;

      ['g', 'y', 'r'].forEach(function (c) {
        row.appendChild(h('button', { class: 'light-btn ' + c, type: 'button', disabled: answered,
          onclick: function () { answer(c); } }, names[c]));
      });

      function reveal(choice) {
        result.textContent = '';
        var ok = choice === item.color;
        result.appendChild(h('div', { class: 'notice' + (ok ? '' : ' warn') },
          h('span', { class: 'badge ' + item.color, text: names[item.color] }),
          ' ' + (ok ? 'Chính xác! ' : 'Chưa đúng. ') + item.why));
      }

      function answer(c) {
        if (state.lights[item.id] !== undefined) return;
        state.lights[item.id] = c;
        if (c === item.color) addPoints(PTS.light); else save();
        var bs = row.querySelectorAll('button');
        for (var i = 0; i < bs.length; i++) bs[i].disabled = true;
        reveal(c);
      }

      if (answered) reveal(state.lights[item.id]);
      card.appendChild(row);
      card.appendChild(result);
      app.appendChild(card);
    });

    app.appendChild(h('div', { class: 'row' },
      h('button', { class: 'btn secondary', type: 'button', onclick: function () {
        state.lights = {}; save(); go('lights');
      } }, 'Làm lại các tình huống')));
  }

  /* ================= Nhiệm vụ 4 tuần ================= */

  function renderMissions() {
    app.appendChild(h('h2', { text: 'Nhiệm vụ 4 tuần' }));
    app.appendChild(h('p', { class: 'lead', text: 'Mỗi nhiệm vụ hoàn thành được +' + PTS.mission + ' điểm. Làm theo nhịp của bạn.' }));

    WEEKS.forEach(function (week, wi) {
      var card = h('div', { class: 'card' });
      var fill = h('span');
      var bar = h('div', { class: 'bar' }, fill);
      var count = h('small', { class: 'sub' });
      card.appendChild(h('h3', { text: week.title }));
      card.appendChild(bar);
      card.appendChild(count);

      function refresh() {
        var n = 0;
        week.tasks.forEach(function (_, ti) { if (state.missions[wi + '-' + ti]) n++; });
        fill.style.width = Math.round(n / week.tasks.length * 100) + '%';
        count.textContent = n + '/' + week.tasks.length + ' nhiệm vụ';
      }

      week.tasks.forEach(function (t, ti) {
        var id = wi + '-' + ti;
        var done = !!state.missions[id];
        var label = h('span', { text: t });
        var row = h('label', { class: 'task' + (done ? ' done' : ''), style: 'font-weight:400;margin:0' });
        var box = h('input', { type: 'checkbox', checked: done, onchange: function () {
          var was = !!state.missions[id];
          state.missions[id] = box.checked;
          row.classList.toggle('done', box.checked);
          if (box.checked && !was) addPoints(PTS.mission);
          else if (!box.checked && was) addPoints(-PTS.mission);
          else save();
          refresh();
        } });
        row.appendChild(box);
        row.appendChild(label);
        card.appendChild(row);
      });

      refresh();
      app.appendChild(card);
    });
  }

  /* ================= Nhật ký ================= */

  function renderJournal() {
    app.appendChild(h('h2', { text: 'Nhật ký' }));
    app.appendChild(h('p', { class: 'lead', text: 'Viết vài dòng cho riêng bạn. Chỉ lưu trên máy này.' }));

    var text = h('textarea', { maxlength: '1000', placeholder: 'Hôm nay mình nhận ra…' });
    var list = h('div', { class: 'card' });

    var addBtn = h('button', { class: 'btn', type: 'button', onclick: function () {
      var v = text.value.trim();
      if (!v) return;
      state.journal.unshift({ id: Date.now(), at: Date.now(), text: v.slice(0, 1000) });
      if (state.journal.length > 200) state.journal.length = 200;
      addPoints(PTS.journal);
      text.value = '';
      draw();
    } }, 'Lưu (+' + PTS.journal + ' điểm)');

    app.appendChild(h('div', { class: 'card' }, text, h('div', { class: 'row', style: 'margin-top:10px' }, addBtn)));
    app.appendChild(list);

    function draw() {
      list.textContent = '';
      list.appendChild(h('h3', { text: 'Các mục đã viết' }));
      if (!state.journal.length) {
        list.appendChild(h('p', { class: 'lead', text: 'Chưa có mục nào.' }));
        return;
      }
      state.journal.forEach(function (e) {
        list.appendChild(h('div', { class: 'entry' },
          h('div', { class: 'meta', text: fmtTime(e.at) }),
          h('p', { text: e.text }),
          h('button', { class: 'link', type: 'button', onclick: function () {
            if (!confirm('Xóa mục này?')) return;
            state.journal = state.journal.filter(function (x) { return x.id !== e.id; });
            save(); draw();
          } }, 'Xóa')
        ));
      });
    }
    draw();
  }

  /* ================= Khởi động ================= */

  save();
  go(location.hash.slice(1) || 'home');
})();
