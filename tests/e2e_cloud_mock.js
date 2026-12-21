// Kiểm thử chế độ ĐÁM MÂY bằng Chrome thật + Supabase GIẢ LẬP (mock). KHÔNG kết nối Supabase thật và mock KHÔNG chạy RLS thật.
// Mục đích: kiểm tra mã phía trình duyệt (sync.js, store.js, giao diện) hành xử đúng với các phản hồi máy chủ đã kiểm trên PostgreSQL thật
// (id trùng -> 23505, lô vượt giới hạn tốc độ bị huỷ cả lô, hồ sơ bị xoá -> 23503...). Nhiều "thiết bị" dùng chung một máy chủ giả.
// Chạy: NODE_PATH=<nơi có puppeteer-core> node tests/e2e_cloud_mock.js
const puppeteer = require('puppeteer-core'), http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..'), CHROME = process.env.CHROME || '/usr/bin/google-chrome';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
let pass = 0, fail = 0; const failures = [];
const ok = (c, m) => { if (c) { pass++; console.log('PASS: ' + m); } else { fail++; failures.push(m); console.log('FAIL: ' + m); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ===== Máy chủ giả (dùng chung cho mọi thiết bị) =====
const WL = new Set('id,event_type,week,occurred_at,emotion,intensity,cause,ai_urge,pause_kind,aid,pause_secs,intensity_after,pause_next,prompt_score,connect_who,scenario_id,choice_idx,choice_rating,mission_code'.split(','));
const SWL = new Set(['wave', 'item_code', 'value', 'instrument_version']);
const srv = { participants: {}, devices: {}, recovery: {}, events: [], surveys: [], attempts: {}, received: [], offline: false, log: [] };
const cur = uid => srv.devices[uid] || uid;
const H = s => crypto.createHash('sha256').update(s).digest('hex');
const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
function handle(op, a, uid) {
  if (srv.offline) return { thrown: 'net' };
  srv.log.push(op + ':' + (a.name || a.table || ''));
  if (op === 'rpc') {
    if (a.name === 'join_class') {
      const c = cur(uid); if (srv.participants[c]) return { data: { public_code: srv.participants[c].pub, class_name: 'Lớp thử nghiệm A' } };
      if (String(a.args.p_code).toUpperCase().replace(/[\s-]/g, '') !== 'TEST2345') return { data: { error: 'invalid_code' } };
      const pub = Array.from({ length: 6 }, () => A[Math.floor(Math.random() * 31)]).join('');
      srv.participants[uid] = { pub }; return { data: { public_code: pub, class_name: 'Lớp thử nghiệm A' } };
    }
    if (a.name === 'create_recovery_code') {
      const c = cur(uid); if (!srv.participants[c]) return { data: { error: 'no_profile' } };
      const code = Array.from({ length: 12 }, () => A[Math.floor(Math.random() * 31)]).join('');
      Object.keys(srv.recovery).forEach(k => { if (srv.recovery[k] === c) delete srv.recovery[k]; }); srv.recovery[H(code)] = c;
      return { data: { code: code.slice(0, 4) + '-' + code.slice(4, 8) + '-' + code.slice(8) } };
    }
    if (a.name === 'recover_with_code') {
      if (srv.participants[uid]) return { data: { error: 'already_joined' } };
      const k = String(a.args.p_code).toUpperCase().replace(/[^A-Z0-9]/g, ''); srv.attempts[uid] = srv.attempts[uid] || 0;
      if (srv.attempts[uid] >= 5) return { data: { error: 'too_many_attempts' } };
      const pid = srv.recovery[H(k)]; if (!pid) { srv.attempts[uid]++; return { data: { error: 'invalid_code' } }; }
      srv.devices[uid] = pid; return { data: { public_code: srv.participants[pid].pub, class_name: 'Lớp thử nghiệm A', recovered: true } };
    }
    if (a.name === 'my_status') { const c = cur(uid); return { data: srv.participants[c] ? { has_recovery: Object.values(srv.recovery).includes(c), devices: 1 + Object.values(srv.devices).filter(p => p === c).length } : null }; }
    if (a.name === 'delete_my_data') {
      const c = cur(uid); delete srv.participants[c]; srv.events = srv.events.filter(e => e.pid !== c); srv.surveys = srv.surveys.filter(e => e.pid !== c);
      Object.keys(srv.devices).forEach(k => { if (srv.devices[k] === c) delete srv.devices[k]; }); Object.keys(srv.recovery).forEach(k => { if (srv.recovery[k] === c) delete srv.recovery[k]; }); return { data: null };
    }
  }
  const c = cur(uid);
  if (op === 'insert') {
    const rows = a.rows; srv.received.push({ table: a.table, rows: JSON.parse(JSON.stringify(rows)) });
    if (!srv.participants[c]) return { error: { code: '23503', message: 'fk' } };
    if (a.table === 'activity_events') {
      if (rows.some(r => Object.keys(r).some(k => !WL.has(k)))) return { error: { code: '42703', message: 'column does not exist' } };
      if (rows.some(r => r.emotion && r.emotion === 'BAD')) return { error: { code: '23514', message: 'check' } };
      const now = Date.now(), recent = srv.events.filter(e => e.pid === c && now - e.rx < 600).length;
      if (recent + rows.length > 20) return { error: { code: 'P0001', message: 'rate_limited' } };
      if (rows.some(r => srv.events.some(e => e.id === r.id))) return { error: { code: '23505', message: 'dup' } };
      rows.forEach(r => srv.events.push(Object.assign({}, r, { pid: c, rx: now }))); return { error: null };
    }
    if (a.table === 'survey_responses') {
      if (rows.some(r => Object.keys(r).some(k => !SWL.has(k)))) return { error: { code: '42703', message: 'column' } };
      if (rows.some(r => srv.surveys.some(s => s.pid === c && s.wave === r.wave && s.item_code === r.item_code))) return { error: { code: '23505', message: 'dup' } };
      rows.forEach(r => srv.surveys.push(Object.assign({}, r, { pid: c, answered_at: new Date().toISOString() }))); return { error: null };
    }
  }
  if (op === 'select') {
    if (a.table === 'participants') return { data: srv.participants[c] ? { public_code: srv.participants[c].pub } : null };
    if (a.table === 'activity_events') { let r = srv.events.filter(e => e.pid === c); (a.eq || []).forEach(([k, v]) => { r = r.filter(e => e[k] === v); }); return { data: a.single ? (r[0] ? { id: r[0].id } : null) : r.map(e => { const o = {}; Object.keys(e).forEach(k => { if (WL.has(k)) o[k] = e[k]; }); return o; }) }; }
    if (a.table === 'survey_responses') { let r = srv.surveys.filter(e => e.pid === c); (a.eq || []).forEach(([k, v]) => { r = r.filter(e => e[k] === v); }); return { data: r }; }
  }
  return { error: { code: 'X', message: 'unsupported ' + op } };
}

const MOCK_LIB = `window.supabase={createClient:function(){
  const call=(op,a)=>window.__srv(op,a,(JSON.parse(localStorage.getItem('mock.sess')||'null')||{}).uid||null).then(r=>{if(r&&r.thrown)throw new Error(r.thrown);return r;});
  const q=(table)=>{const st={table:table,eq:[],single:false};const b={select:()=>b,order:()=>b,limit:()=>b,eq:(k,v)=>{st.eq.push([k,v]);return b},maybeSingle:()=>{st.single=true;return b},
    then:(res,rej)=>call('select',st).then(res,rej),insert:(rows)=>call('insert',{table:table,rows:rows})};return b;};
  return{auth:{getSession:async()=>{const s=JSON.parse(localStorage.getItem('mock.sess')||'null');return{data:{session:s?{user:{id:s.uid}}:null}}},
    signInAnonymously:async()=>{const r=await window.__srv('auth',{},null);if(r.thrown)throw new Error('net');const uid=crypto.randomUUID();localStorage.setItem('mock.sess',JSON.stringify({uid:uid}));return{data:{session:{user:{id:uid}}},error:null}},
    signOut:async()=>{localStorage.removeItem('mock.sess')}},
    rpc:async(name,args)=>{const r=await call('rpc',{name:name,args:args});return{data:r.data===undefined?null:r.data,error:r.error||null}},
    from:q};}};`;

(async () => {
  const web = http.createServer((q, s) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); s.end(); } else { if (f.endsWith('index.html')) d = Buffer.from(d.toString().replace(/ integrity="[^"]+"/, '').replace(' crossorigin="anonymous"', ''));   // bỏ SRI vì thư viện bị thay bằng mock
       s.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); s.end(d); } }); }).listen(0);
  const base = 'http://127.0.0.1:' + web.address().port + '/index.html';
  const br = await puppeteer.launch({ executablePath: CHROME, args: ['--no-sandbox'], headless: 'new' });
  const CFG = fs.readFileSync(path.join(ROOT, 'assets/js/config.js'), 'utf8').replace('APPROVED_FOR_STUDENTS: false', 'APPROVED_FOR_STUDENTS: true').replace('RETENTION: ""', 'RETENTION: "(thử nghiệm)"');
  async function device() {
    const ctx = await br.createBrowserContext(), p = await ctx.newPage(); await p.setViewport({ width: 420, height: 900 }); p.errs = [];
    p.on('pageerror', e => p.errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') p.errs.push(m.text()); });
    await p.exposeFunction('__srv', (op, a, uid) => op === 'auth' ? (srv.offline ? { thrown: 'net' } : {}) : handle(op, a, uid));
    await p.evaluateOnNewDocument(() => { const st = window.setTimeout; window.setTimeout = (f, ms, ...r) => st(f, ms >= 10000 ? Math.max(50, ms / 100) : ms, ...r); });   // rút gọn thời gian chờ 15s/65s
    await p.setRequestInterception(true);
    p.on('request', r => { const u = r.url(); if (u.includes('vendor/supabase')) r.respond({ status: 200, contentType: 'text/javascript', body: MOCK_LIB }); else if (u.endsWith('assets/js/config.js')) r.respond({ status: 200, contentType: 'text/javascript', body: CFG }); else r.continue(); });
    return p;
  }
  const clickText = (page, t, sel) => page.evaluate((t, s) => { const b = [...document.querySelectorAll(s || 'button')].find(x => x.textContent.trim().startsWith(t) && !x.disabled); if (!b) return false; b.click(); return true; }, t, sel);
  const text = page => page.evaluate(() => document.getElementById('view').innerText);
  const go = async (p, n) => { await p.evaluate(x => AIB.app.go(x), n); await sleep(150); };
  const local = (p, k) => p.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), k);
  const status = p => p.evaluate(() => AIB.sync.state().status);
  async function waitSynced(p, ms) { for (let i = 0; i < (ms || 40); i++) { const s = await p.evaluate(() => AIB.sync.state()); if (s.status === 'ok' && !s.pending) return true; await sleep(100); } return false; }
  async function join(p) { await p.goto(base); await sleep(400); }

  // ===== Thiết bị A: tham gia lớp =====
  const A1 = await device(); await join(A1);
  let t = await text(A1);
  ok(t.includes('Tham gia nghiên cứu cùng lớp') && t.includes('Đã có mã khôi phục?') && t.includes('KHÔNG bao giờ được gửi'), 'A1 khi đã duyệt: màn chào có phần tham gia, khôi phục, và nêu rõ cái gì gửi/không gửi');
  ok(t.includes('(thử nghiệm)') && t.includes('(nhà trường sẽ thông báo)'), 'A2 thời hạn lưu và người liên hệ lấy từ cấu hình; thiếu thì ghi rõ chưa có, không bịa');
  await A1.type('#jc', 'TEST2345'); await clickText(A1, 'Tham gia'); await sleep(200);
  ok((await text(A1)).includes('đánh dấu ô đồng ý') && !srv.log.some(x => x.startsWith('rpc:join')), 'A3 chưa đồng ý: không gọi máy chủ');
  await A1.click('#ag'); await A1.$eval('#jc', e => { e.value = 'SAI12345'; }); await clickText(A1, 'Tham gia'); await sleep(300);
  ok((await text(A1)).includes('Mã không đúng') || (await text(A1)).includes('Mã lớp không đúng') || (await text(A1)).includes('Kiểm tra lại từng ký tự'), 'A4 mã lớp sai: báo lỗi');
  await A1.$eval('#jc', e => { e.value = 'test-2345'; }); await clickText(A1, 'Tham gia'); await sleep(600);
  let prof = (await local(A1, 'aib.v4')).profile;
  ok(prof.mode === 'cloud' && /^[A-HJKMNP-Z2-9]{6}$/.test(prof.pid) && Object.keys(srv.participants).length === 1, 'A5 tham gia thành công: hồ sơ cloud, máy chủ có 1 hồ sơ');
  const pid = prof.pid;

  // Hoạt động đủ loại + nhật ký chứa bí mật
  await go(A1, 'journal'); await A1.type('#jt', 'BÍ_MẬT_NHẬT_KÝ_999'); await clickText(A1, 'Lưu'); await sleep(250);
  await go(A1, 'checkin'); await clickText(A1, 'Căng thẳng'); await clickText(A1, 'Chưa chắc'); await clickText(A1, 'Lưu check-in'); await sleep(200);
  await A1.evaluate(() => { AIB.store.add('pause', { kind: 'breath90', secs: 90, after: 3, next: 'no_ai' }); AIB.store.add('scenario', { id: 'S05', idx: 1, rating: 'green' }); AIB.store.add('mission', { code: 'W1M3' }); AIB.store.add('connect', { who: 'friend' }); AIB.store.add('prompt', { score: 3 }); });
  await go(A1, 'survey'); await clickText(A1, 'Làm khảo sát'); await sleep(100);
  await A1.evaluate(() => { AIB.SURVEY_ITEMS.forEach((it, i) => document.querySelector('input[name=' + it.c + '][value="' + (1 + i % 5) + '"]').click()); }); await clickText(A1, 'Gửi khảo sát'); await sleep(200);
  ok(await waitSynced(A1, 60), 'S1 mọi bản ghi được đồng bộ (trạng thái ok, không còn chờ gửi)');
  ok(srv.events.length === 6 && srv.surveys.length === 15, 'S2 máy chủ nhận 6 sự kiện + 15 câu khảo sát (' + srv.events.length + '/' + srv.surveys.length + ')');
  const all = JSON.stringify(srv.received) + JSON.stringify(srv.events) + JSON.stringify(srv.surveys);
  ok(!all.includes('BÍ_MẬT'), 'S3 nội dung nhật ký không bao giờ xuất hiện trong dữ liệu gửi đi');
  ok(srv.received.every(r => r.rows.length <= 10 || r.table === 'survey_responses'), 'S4 lô sự kiện ≤ 10 dòng');
  const ev = srv.events.find(e => e.event_type === 'pause'); ok(ev && ev.pause_secs === 90 && ev.intensity_after === 3 && ev.pause_next === 'no_ai', 'S5 pause gửi đủ pause_secs/intensity_after/pause_next');
  ok(!srv.events.some(e => 'participant_id' in e || 'local' in e || 'note' in e), 'S6 client không tự gửi participant_id hay ghi chú');
  ok(srv.received.every(r => r.rows.every(x => r.table !== 'survey_responses' || x.instrument_version === 'draft-1')), 'S7 khảo sát gửi kèm instrument_version = draft-1');

  // Tải lại trang không tạo hồ sơ mới
  const nParts = Object.keys(srv.participants).length; await A1.reload(); await sleep(800); await A1.reload(); await sleep(800);
  ok(Object.keys(srv.participants).length === nParts && (await local(A1, 'aib.v4')).profile.pid === pid, 'S8 tải lại trang nhiều lần: không tạo hồ sơ mới, giữ nguyên mã tham gia');

  // Hàng đợi, giới hạn tốc độ, ngoại tuyến
  const before = srv.events.length; srv.offline = true;
  await A1.evaluate(() => { for (let i = 0; i < 3; i++) AIB.store.add('connect', { who: 'family' }); }); await sleep(600);
  ok((await A1.evaluate(() => AIB.store.pending().length)) === 3 && srv.events.length === before, 'O1 ngoại tuyến: bản ghi chờ gửi, không mất, máy chủ không nhận');
  if (process.env.DBG) console.log('DBG', await status(A1), await A1.evaluate(() => JSON.stringify(AIB.sync.state())), A1.errs, srv.log.slice(-6));
  ok(['error', 'offline'].includes(await status(A1)), 'O2 trạng thái báo chưa gửi được');
  srv.offline = false; await A1.evaluate(() => AIB.sync.push()); await sleep(600);
  ok(await waitSynced(A1, 60) && srv.events.length === before + 3, 'O3 có mạng lại: tự gửi bù đủ, không trùng');
  await sleep(700);
  await A1.evaluate(() => { for (let i = 0; i < 25; i++) AIB.store.add('connect', { who: 'teacher' }); }); await sleep(1500);
  const rl = await waitSynced(A1, 120);
  ok(rl && srv.events.length === before + 3 + 25, 'R1 25 sự kiện vượt giới hạn 20/phút: client gửi lô nhỏ, chờ rồi gửi nốt, không mất và không trùng (' + (srv.events.length - before - 3) + '/25)');

  // Bản ghi bị từ chối không chặn bản ghi khác
  await A1.evaluate(() => { AIB.store.add('checkin', { emotion: 'BAD', intensity: 5, cause: 'study' }); AIB.store.add('connect', { who: 'counselor' }); }); await sleep(800); await waitSynced(A1, 40);
  ok((await local(A1, 'aib.v4')).records.filter(r => r.sync === 'rejected').length === 1 && srv.events.some(e => e.connect_who === 'counselor'), 'J1 bản ghi bị máy chủ từ chối được đánh dấu, bản ghi hợp lệ khác vẫn gửi');

  // ===== Mã khôi phục + thiết bị B =====
  await go(A1, 'settings'); await sleep(300);
  ok((await text(A1)).includes('CHƯA tạo mã khôi phục'), 'K1 chưa có mã: Cài đặt nhắc tạo mã');
  await clickText(A1, 'Tạo mã khôi phục mới'); await sleep(500);
  const dlg = await A1.evaluate(() => document.querySelector('dialog') && document.querySelector('dialog').innerText);
  const code = dlg && (/[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}/.exec(dlg) || [])[0];
  ok(!!code && dlg.includes('chỉ hiện một lần'), 'K2 hiện mã khôi phục một lần kèm cảnh báo: ' + code);
  await A1.evaluate(() => { [...document.querySelectorAll('dialog button')].find(b => b.textContent.startsWith('Mình đã lưu mã')).click(); }); await sleep(400);
  ok(!(await A1.evaluate(() => JSON.stringify(localStorage))).includes(code), 'K3 mã khôi phục không được lưu lại trong trình duyệt');
  ok(!JSON.stringify(Object.keys(srv.recovery)).includes(code.replace(/-/g, '')), 'K4 máy chủ chỉ giữ bản băm');

  const B = await device(); await join(B);
  await B.type('#rc', 'AAAA-BBBB-CCCC'); await clickText(B, 'Khôi phục'); await sleep(500);
  ok((await text(B)).includes('Mã không đúng') && (await local(B, 'aib.v4')) == null, 'K5 mã sai: báo lỗi, không tạo hồ sơ');
  await B.$eval('#rc', e => { e.value = ''; }); await B.type('#rc', code.toLowerCase().replace(/-/g, ' ')); await clickText(B, 'Khôi phục'); await sleep(1500); await waitSynced(B, 60);
  const bp = (await local(B, 'aib.v4'));
  ok(bp && bp.profile.mode === 'cloud' && bp.profile.pid === pid && bp.profile.recovered, 'K6 thiết bị B khôi phục đúng hồ sơ ' + pid);
  ok(bp.records.length === srv.events.length + 1 && bp.records.some(r => r.type === 'survey' && r.data.wave === 'pre'), 'K7 B tải về toàn bộ hoạt động và khảo sát (' + bp.records.length + ' bản ghi)');
  ok(Object.keys(srv.participants).length === 1, 'K8 khôi phục không tạo hồ sơ mới');
  await B.evaluate(() => AIB.journal.init()); ok((await B.evaluate(() => AIB.journal.count())) === 0, 'K9 nhật ký KHÔNG theo sang thiết bị mới (đúng thiết kế: chỉ ở máy cũ)');
  await B.evaluate(() => AIB.store.add('checkin', { emotion: 'calm', intensity: 2, cause: 'sleep' })); await waitSynced(B, 60);
  ok(srv.events.some(e => e.emotion === 'calm' && e.pid === Object.keys(srv.participants)[0]), 'K10 B ghi mới thì gắn vào hồ sơ cũ');
  const { weekB, startB } = await B.evaluate(() => ({ weekB: AIB.store.week(), startB: AIB.store.profile().start })); ok(weekB >= 1 && weekB <= 4, 'K11 tuần chương trình hợp lệ trên máy mới (' + weekB + ')');

  // ===== Mất phiên trên A =====
  await A1.evaluate(() => localStorage.removeItem('mock.sess'));
  await A1.evaluate(() => { AIB.store.add('connect', { who: 'friend' }); }); await sleep(800);
  ok(await status(A1) === 'session_lost', 'L1 mất phiên ẩn danh: trạng thái session_lost (không âm thầm tạo hồ sơ mới)');
  ok(Object.keys(srv.participants).length === 1, 'L2 không tạo hồ sơ mồ côi');
  await go(A1, 'settings'); await sleep(200); t = await text(A1);
  ok(t.includes('Phiên đã mất') && t.includes('Mã khôi phục'), 'L3 Cài đặt hướng dẫn khôi phục');
  const evBefore = srv.events.length;
  await A1.$eval('#rc', e => { e.value = ''; }); await A1.type('#rc', code); await clickText(A1, 'Khôi phục'); await sleep(1500); await waitSynced(A1, 60);
  ok(await status(A1) === 'ok' && srv.events.length === evBefore + 1, 'L4 khôi phục xong: bản ghi chờ được gửi, không trùng');

  // ===== Xoá từ thiết bị B, A phát hiện =====
  await go(B, 'settings'); await B.evaluate(() => { [...document.querySelectorAll('button')].find(b => b.textContent.startsWith('Xoá dữ liệu và thoát')).click(); }); await sleep(150);
  await B.evaluate(() => { [...document.querySelectorAll('dialog button')].find(b => b.textContent === 'Xoá').click(); }); await sleep(700);
  ok(Object.keys(srv.participants).length === 0 && srv.events.length === 0 && srv.surveys.length === 0, 'D1 xoá từ B: máy chủ xoá hết hồ sơ, sự kiện, khảo sát');
  ok((await B.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('aib')).length)) === 0, 'D2 B xoá sạch dữ liệu cục bộ');
  await A1.evaluate(() => { AIB.store.add('connect', { who: 'family' }); }); await sleep(800);
  ok(await status(A1) === 'profile_missing', 'D3 A gửi tiếp: phát hiện hồ sơ đã bị xoá (profile_missing)');
  ok(await A1.evaluate(() => !document.getElementById('banner').hidden), 'D4 hiện thanh cảnh báo');
  await go(A1, 'settings'); await clickText(A1, 'Chuyển sang chỉ lưu trên máy'); await sleep(500);
  ok((await local(A1, 'aib.v4')).profile.mode === 'local' && (await text(A1)).includes('Việc hôm nay') && await A1.evaluate(() => AIB.journal.count()) === 1, 'D5 chuyển về chỉ lưu trên máy: giữ dữ liệu và nhật ký');
  ok(A1.errs.length === 0 && B.errs.length === 0, 'E0 không có lỗi JS/console: ' + A1.errs.concat(B.errs).join(' | '));

  // ===== Nâng cấp local -> cloud =====
  srv.received.length = 0;
  const C = await device(); await C.goto(base); await sleep(400); await clickText(C, 'Bắt đầu'); await sleep(300);
  await C.evaluate(() => { AIB.store.add('checkin', { emotion: 'sad', intensity: 4, cause: 'friends' }); const s = JSON.parse(localStorage.getItem('aib.v4')); s.records.push({ id: crypto.randomUUID(), type: 'checkin', at: new Date().toISOString(), week: 1, data: { emotion: 'calm', intensity: 2, cause: 'other' }, sync: 'local', imported: true }); localStorage.setItem('aib.v4', JSON.stringify(s)); });
  await C.evaluate(() => { location.reload(); }); await sleep(600); await go(C, 'settings'); await sleep(200);
  await C.click('#ag'); await C.type('#jc', 'TEST2345'); await clickText(C, 'Tham gia'); await sleep(800); await waitSynced(C, 60);
  ok(srv.events.length === 1 && srv.events[0].emotion === 'sad', 'M1 nâng cấp lên cloud: chỉ check-in tự làm được gửi, bản ghi nhập từ bản cũ không bị gửi');
  ok(C.errs.length === 0, 'M2 không lỗi JS khi nâng cấp: ' + C.errs.join('|'));

  console.log('\nTỔNG: PASS ' + pass + ' / FAIL ' + fail); if (fail) console.log('Thất bại: ' + failures.join('; '));
  await br.close(); web.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
