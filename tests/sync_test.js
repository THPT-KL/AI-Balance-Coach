// Kiểm thử lớp store + sync với Supabase giả lập (mock). Không kết nối Supabase thật.
const vm = require('vm'), fs = require('fs'), path = require('path'), assert = require('assert');
const root = path.join(__dirname, '..');
let passed = 0; const ok = (c, m) => { assert(c, 'FAIL: ' + m); console.log('PASS: ' + m); passed++; };

function env(cfg, saved) {
  const et = new EventTarget(), mem = {}; if (saved) mem['aib.v3'] = JSON.stringify(saved);
  const net = { fail: false, uid: 'user-1', upserts: [], rows: new Map(), invalidIf: null, inflight: 0, maxInflight: 0, deleteFails: false };
  const sandbox = { navigator: { onLine: true }, Event, console, setTimeout: (f) => 0, clearTimeout() {}, crypto: require('crypto').webcrypto,
    localStorage: { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; }, removeItem: k => { delete mem[k]; } },
    addEventListener: (...a) => et.addEventListener(...a), dispatchEvent: e => et.dispatchEvent(e) };
  sandbox.window = sandbox;
  sandbox.window.supabase = { createClient: () => ({
    auth: { getSession: async () => ({ data: { session: net.sess || null } }),
            signInAnonymously: async () => { if (net.fail) throw new Error('net'); net.sess = { user: { id: net.uid } }; return { data: { session: net.sess }, error: null }; },
            signOut: async () => { net.sess = null; } },
    rpc: async (fn) => { if (net.fail) throw new Error('net'); if (fn === 'delete_my_data') return { error: net.deleteFails ? { message: 'x' } : null }; return { data: { public_code: 'ABC234', class_name: 'Lớp thử nghiệm A' }, error: null }; },
    from: () => ({ upsert: async (rows) => {
      net.inflight++; net.maxInflight = Math.max(net.maxInflight, net.inflight); await new Promise(r => setImmediate(r)); net.inflight--;
      if (net.fail) throw new Error('net');
      net.upserts.push(JSON.parse(JSON.stringify(rows)));
      if (net.invalidIf && rows.some(net.invalidIf)) return { error: { code: '23514', message: 'check' } };
      rows.forEach(r => { if (!net.rows.has(r.id)) net.rows.set(r.id, r); });   // ON CONFLICT DO NOTHING
      return { error: null }; } }) }) };
  vm.createContext(sandbox);
  sandbox.AIB_CONFIG = Object.assign({ SUPABASE_URL: 'https://x.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'pk', APPROVED_FOR_STUDENTS: true, CONSENT_VERSION: 'v2', RETENTION: '', CONTACT: '' }, cfg || {});
  for (const f of ['store', 'sync']) vm.runInContext(fs.readFileSync(path.join(root, 'assets/js', f + '.js'), 'utf8'), sandbox);
  return { A: sandbox.AIB, net, mem, sandbox };
}
const settle = async () => { for (let i = 0; i < 30; i++) await new Promise(r => setImmediate(r)); };
const go = async e => { await settle(); await e.A.sync.push(); await settle(); };
const cloudProfile = { profile: { mode: 'cloud', uid: 'user-1', pid: 'ABC234', cls: 'Lớp A', start: new Date().toISOString(), consent: { v: 'v2', at: '' } }, records: [] };

(async () => {
  // 1. Ghi chú cục bộ không được gửi
  let e = env({}, JSON.parse(JSON.stringify(cloudProfile)));
  e.A.store.add('checkin', { emotion: 'sad', intensity: 6, cause: 'study' }, 'ghi chú BÍ MẬT');
  e.A.store.add('connect', { who: 'friend' }, 'nói chuyện về chuyện riêng');
  e.A.store.add('prompt', { score: 3 }); e.A.store.add('pause', { kind: 'aid', aid: 'water' }); e.A.store.add('pause', { kind: 'breath90' });
  await go(e);
  const sent = JSON.stringify(e.net.upserts);
  ok(e.net.rows.size === 5 && e.A.store.pending().length === 0, 'T-sync-1 5 sự kiện gửi thành công và đánh dấu đã đồng bộ');
  ok(!sent.includes('BÍ MẬT') && !sent.includes('chuyện riêng') && !sent.includes('"local"'), 'T11 ghi chú cá nhân không có trong dữ liệu gửi đi (máy chủ giả lập)');
  const allowed = new Set(['id', 'event_type', 'week', 'occurred_at', 'emotion', 'intensity', 'cause', 'pause_kind', 'aid', 'prompt_score', 'connect_who']);
  ok(e.net.upserts.flat().every(r => Object.keys(r).every(k => allowed.has(k))), 'Chỉ gửi các cột trong danh sách trắng');
  ok(e.A.store.records().some(r => r.local === 'ghi chú BÍ MẬT'), 'Ghi chú vẫn còn trên thiết bị');

  // 2. Mất mạng rồi có mạng lại
  e = env({}, JSON.parse(JSON.stringify(cloudProfile))); e.net.fail = true; e.sandbox.navigator.onLine = false;
  e.A.store.add('prompt', { score: 2 }); await go(e);
  ok(e.A.store.pending().length === 1 && e.A.sync.state().status === 'offline', 'T4 mất mạng: bản ghi còn chờ gửi, trạng thái ngoại tuyến, không báo thành công');
  e.net.fail = false; e.sandbox.navigator.onLine = true; await go(e);
  ok(e.A.store.pending().length === 0 && e.net.rows.size === 1 && e.A.sync.state().status === 'ok', 'T4b có mạng lại: gửi lại thành công');

  // 3. Supabase lỗi (không phản hồi)
  e = env({}, JSON.parse(JSON.stringify(cloudProfile))); e.net.fail = true;
  e.A.store.add('checkin', { emotion: 'calm', intensity: 2, cause: 'other' }); await go(e);
  ok(e.A.sync.state().status === 'error' && e.A.store.records().length === 1, 'T5 Supabase lỗi: trạng thái lỗi, dữ liệu cục bộ nguyên vẹn');

  // 4. Gửi nhiều lần / bấm nhiều lần
  e = env({}, JSON.parse(JSON.stringify(cloudProfile)));
  e.A.store.add('prompt', { score: 5 });
  await Promise.all([e.A.sync.push(), e.A.sync.push(), e.A.sync.push()]); await settle();
  ok(e.net.maxInflight === 1 && e.net.rows.size === 1, 'T6 gọi push 3 lần cùng lúc chỉ gửi một yêu cầu');
  e.A.store.mark(e.A.store.records().map(r => r.id), 'pending'); await go(e);
  ok(e.net.rows.size === 1, 'T6b gửi lại cùng id: máy chủ không tạo bản ghi trùng');

  // 5. Một bản ghi bị máy chủ từ chối không chặn các bản ghi khác
  e = env({}, JSON.parse(JSON.stringify(cloudProfile))); e.net.invalidIf = r => r.intensity === 10;
  e.A.store.add('checkin', { emotion: 'sad', intensity: 10, cause: 'study' }); e.A.store.add('prompt', { score: 1 });
  await go(e);
  const st = e.A.store.records().map(r => r.sync).sort().join(',');
  ok(st === 'rejected,synced' && e.A.store.pending().length === 0, 'Bản ghi bị từ chối được cách ly, bản ghi khác vẫn đồng bộ');

  // 6. Mất phiên ẩn danh
  e = env({}, JSON.parse(JSON.stringify(cloudProfile))); e.net.uid = 'user-OTHER';
  e.A.store.add('prompt', { score: 1 }); await go(e);
  ok(e.A.sync.state().status === 'session_lost' && e.net.upserts.length === 0 && e.A.store.pending().length === 1, 'Mất phiên: không gửi dưới danh tính khác, giữ dữ liệu, báo cần tham gia lại');

  // 7. Xoá dữ liệu
  e = env({}, JSON.parse(JSON.stringify(cloudProfile))); e.net.deleteFails = true;
  ok(await e.A.sync.deleteRemote() === false, 'T9 máy chủ chưa xoá được: trả false (app giữ dữ liệu cục bộ)');
  e.net.deleteFails = false; ok(await e.A.sync.deleteRemote() === true, 'T9b máy chủ xác nhận xoá: trả true');

  // 8. Nâng cấp từ localStorage Giai đoạn 1
  const old = { profile: { pid: 'QWERTY', cls: '10A1', start: new Date().toISOString(), consent: { v: '2026-12-v1', at: '' } },
    records: [{ id: 'AB12CD34', type: 'checkin', at: new Date().toISOString(), week: 1, data: { emotion: 'tired', intensity: 4, cause: 'sleep' }, local: 'mệt quá' }] };
  e = env({}, old);
  const r0 = e.A.store.records()[0];
  ok(/^[0-9a-f-]{36}$/.test(r0.id) && r0.sync === 'local' && e.A.store.profile().mode === 'local' && r0.local === 'mệt quá' && r0.data.intensity === 4, 'T13 dữ liệu Giai đoạn 1 được nâng cấp, không mất nội dung');
  e.A.store.add('prompt', { score: 2 }); await go(e);
  ok(e.net.upserts.length === 0, 'Chế độ cục bộ: không gửi gì lên máy chủ');
  e.A.store.joinCloud({ uid: 'user-1', public_code: 'ABC234', class_name: 'Lớp A' });
  ok(e.A.store.pending().length === 2 && e.A.store.records().some(r => r.local === 'mệt quá'), 'Nâng cấp lên cloud: bản ghi cũ xếp hàng chờ gửi, ghi chú giữ trên máy');
  await go(e);
  ok(e.net.rows.size === 2 && !JSON.stringify(e.net.upserts).includes('mệt quá'), 'Dữ liệu cũ được gửi mà không kèm ghi chú');

  // 9. Cổng phê duyệt
  e = env({ APPROVED_FOR_STUDENTS: false });
  ok(e.A.sync.enabled() === false, 'Khi chưa bật APPROVED_FOR_STUDENTS: sync tắt hoàn toàn');
  e = env({ SUPABASE_URL: '' }); ok(e.A.sync.enabled() === false, 'Chưa cấu hình URL: chạy chế độ cục bộ');
  console.log(`\nTất cả ${passed} kiểm tra đạt.`); process.exit(0);
})().catch(err => { console.error(err.message); process.exit(1); });
