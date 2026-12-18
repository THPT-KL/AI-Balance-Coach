// Kiểm thử giao diện bằng jsdom (DOM mô phỏng, KHÔNG phải trình duyệt hay điện thoại thật) + Supabase giả lập.
// Chạy: npm i jsdom@24 && node tests/ui_smoke_test.js
const { JSDOM, ResourceLoader } = require('jsdom'), fs = require('fs'), path = require('path'), assert = require('assert');
const root = path.join(__dirname, '..'); let passed = 0;
const ok = (c, m) => { assert(c, 'FAIL: ' + m); console.log('PASS: ' + m); passed++; };
// jsdom cần origin http để có localStorage: map http://localhost/... về thư mục repo, chặn mọi truy cập mạng thật (phông chữ...).
class Local extends ResourceLoader { fetch(url) { const m = /^http:\/\/localhost\/(.+?)(\?.*)?$/.exec(url); if (m && fs.existsSync(path.join(root, m[1]))) return Promise.resolve(fs.readFileSync(path.join(root, m[1]))); return Promise.resolve(Buffer.from('')); } }
const wait = ms => new Promise(r => setTimeout(r, ms));
const UUID = () => require('crypto').randomUUID();

async function page(file, { cfg, saved, net, noLib, breakStorage }) {
  let html = fs.readFileSync(path.join(root, file), 'utf8');
  html = html.replace(/<script src="assets\/js\/vendor[^>]*><\/script>/, '');
  html = html.replace('<script src="assets/js/config.js"></script>', '<script>window.AIB_CONFIG=' + JSON.stringify(Object.assign({ SUPABASE_URL: '', SUPABASE_PUBLISHABLE_KEY: '', APPROVED_FOR_STUDENTS: false, CONSENT_VERSION: 'v2', RETENTION: '', CONTACT: '' }, cfg || {})) + '</script>');
  const dom = new JSDOM(html, { url: 'http://localhost/' + file, runScripts: 'dangerously', resources: new Local(), pretendToBeVisual: true,
    beforeParse(w) {
      if (saved) w.localStorage.setItem('aib.v3', JSON.stringify(saved));
      w.scrollTo = () => {}; w.HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
      if (!noLib) w.supabase = { createClient: () => ({
        auth: { getSession: async () => ({ data: { session: net.sess || null } }), signInAnonymously: async () => { net.sess = { user: { id: 'u-1' } }; return { data: { session: net.sess }, error: null }; }, signOut: async () => {} },
        rpc: async () => ({ data: { public_code: 'ABC234', class_name: 'Lớp thử' }, error: null }),
        from: t => t === 'participants' ? { select: () => ({ maybeSingle: async () => ({ data: { public_code: 'ABC234' }, error: null }) }) } : {
          insert: async rows => { if (net.fail) throw new Error('net'); rows.forEach(r => net.rows.set(r.id, r)); return { error: null }; },
          select: () => { const b = { order: () => b, limit: async () => ({ data: [], error: null }), eq: () => b, maybeSingle: async () => ({ data: null, error: null }) }; return b; } } }) };
      if (breakStorage) { const set = w.Storage.prototype.setItem; w.Storage.prototype.setItem = function (k, v) { if (breakStorage.on) throw new Error('quota'); return set.call(this, k, v); }; }
    } });
  await new Promise(r => dom.window.addEventListener('load', r)); await wait(60);
  const w = dom.window, log = [];
  new w.MutationObserver(() => { const t = w.document.getElementById('toast'); if (t && t.textContent && log[log.length - 1] !== t.textContent) log.push(t.textContent); }).observe(w.document.body, { subtree: true, childList: true, characterData: true });
  return { w, d: w.document, log };
}
const prof = (mode) => ({ profile: Object.assign({ mode, pid: 'ABC234', cls: 'Lớp thử', start: new Date().toISOString(), consent: { v: 'v2', at: '' } }, mode === 'cloud' ? { uid: 'u-1' } : {}), records: [] });
const tab = (p, name) => p.d.querySelector('nav.tabs button[data-t="' + name + '"]').click();
const doCheckin = async p => { tab(p, 'checkin'); await wait(20); p.d.querySelector('.opt').click(); [...p.d.querySelectorAll('button.btn')].find(b => /Lưu check-in/.test(b.textContent)).click(); await wait(30); };
const records = p => JSON.parse(p.w.localStorage.getItem('aib.v3')).records;

(async () => {
  // U1: chế độ cục bộ
  let p = await page('student.html', { saved: prof('local'), net: {} });
  ok(/Chế độ cục bộ/.test(p.d.getElementById('mode').textContent), 'U1 chế độ cục bộ: huy hiệu hiển thị "Chế độ cục bộ"');
  await doCheckin(p);
  ok(p.log.includes('Đã lưu check-in.') && !p.log.some(t => /máy chủ/.test(t)) && records(p).length === 1 && records(p)[0].sync === 'local', 'U2 cục bộ: lưu check-in, thông báo không nhắc máy chủ, không gửi đi');

  // U3: lưu thất bại KHÔNG được báo thành công
  const bs = { on: false }; p = await page('student.html', { saved: prof('local'), net: {}, breakStorage: bs });
  bs.on = true; await doCheckin(p);
  ok(p.log.some(t => /Không lưu được trên thiết bị/.test(t)) && !p.log.includes('Đã lưu check-in.') && !/Đã lưu: /.test(p.d.getElementById('view').textContent) && records(p).length === 0, 'U3 bộ nhớ đầy: báo lỗi, không báo "đã lưu", không có bản ghi');
  tab(p, 'balance'); await wait(20); [...p.d.querySelectorAll('.opt')][0].click(); await wait(20);
  ok(p.log.some(t => /Không lưu được/.test(t)) && ![...p.d.querySelectorAll('.opt')][0].getAttribute('aria-pressed').includes('true'), 'U3b hoạt động không màn hình: lưu thất bại thì không đánh dấu đã chọn');

  // U4: chế độ máy chủ, thành công
  const cfg = { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'pk', APPROVED_FOR_STUDENTS: true };
  let net = { rows: new Map(), sess: { user: { id: 'u-1' } } };
  p = await page('student.html', { cfg, saved: prof('cloud'), net }); await doCheckin(p); await wait(60);
  ok(p.log.some(t => /Đang gửi lên máy chủ/.test(t)) && p.log[p.log.length - 1] === 'Đã gửi lên máy chủ.' && net.rows.size === 1, 'U4 máy chủ: "Đang gửi" rồi "Đã gửi lên máy chủ." sau khi máy chủ nhận thật');
  ok(/Đã đồng bộ/.test(p.d.getElementById('mode').textContent), 'U4b huy hiệu chuyển sang "Đã đồng bộ"');
  tab(p, 'home'); await wait(20);
  ok(/gửi lên máy chủ nghiên cứu/.test(p.d.body.textContent) && /Ghi chú tự viết và nội dung câu hỏi AI không bao giờ được gửi/.test(p.d.body.textContent), 'U4c thẻ dữ liệu nêu rõ dữ liệu nào được gửi và dữ liệu nào không');

  // U5: chế độ máy chủ, mất mạng
  net = { rows: new Map(), sess: { user: { id: 'u-1' } }, fail: true };
  p = await page('student.html', { cfg, saved: prof('cloud'), net }); await doCheckin(p); await wait(60);
  ok(p.log.some(t => /Chưa gửi được lên máy chủ/.test(t)) && !p.log.includes('Đã gửi lên máy chủ.') && records(p)[0].sync === 'pending', 'U5 mất mạng: báo chưa gửi được, không báo thành công, bản ghi còn "chờ gửi"');
  ok(/Chưa gửi được|ngoại tuyến/.test(p.d.getElementById('mode').textContent), 'U5b huy hiệu phản ánh trạng thái thất bại');

  // U6: thư viện máy chủ không tải được trong khi đã cấu hình
  p = await page('index.html', { cfg, net: {}, noLib: true });
  ok(p.d.getElementById('go').disabled && /Không tải được thành phần kết nối máy chủ/.test(p.d.getElementById('err').textContent), 'U6 đã cấu hình nhưng thiếu thư viện: nút Bắt đầu bị khoá, có thông báo (không lặng lẽ chuyển sang cục bộ)');
  p = await page('index.html', { net: {}, noLib: true });
  ok(!p.d.getElementById('go').disabled, 'U6b chưa cấu hình: chế độ cục bộ vẫn dùng được bình thường');

  console.log('\nTất cả ' + passed + ' kiểm tra đạt (jsdom + mock, không phải trình duyệt thật).'); process.exit(0);
})().catch(e => { console.error(e.message); process.exit(1); });
