#!/usr/bin/env node
// Kiểm thử TRỰC TIẾP trên dự án Supabase thật (dự án DEV, đã chạy schema.sql + policies.sql + seed.sql + seed_dev.sql).
// Chạy trên máy của người quản lý (sandbox của Claude bị chặn supabase.com nên chưa từng chạy được file này):
//   npm i @supabase/supabase-js   (trong thư mục repo)
//   SUPABASE_URL=https://<ref>.supabase.co SUPABASE_KEY=sb_publishable_... node tests/live_test.js
// Tuỳ chọn: TEST_CLASS_CODE (mặc định TEST2345), RUN_RATE=1 (thử giới hạn 20 sự kiện/phút, tốn thêm một tài khoản ẩn danh).
// Chỉ dùng khoá publishable. KHÔNG đưa service_role vào đây. Mọi dữ liệu là giả; tạo vài tài khoản ẩn danh thử nghiệm.
const crypto = require('crypto');
const URL = process.env.SUPABASE_URL, KEY = process.env.SUPABASE_KEY, CODE = process.env.TEST_CLASS_CODE || 'TEST2345';
if (!URL || !KEY) { console.error('Thiếu SUPABASE_URL hoặc SUPABASE_KEY. Dừng: không có thông tin dự án thì không thể kiểm thử thật.'); process.exit(2); }
if (/service_role/i.test(KEY) || /"role"\s*:\s*"service_role"/.test(Buffer.from(KEY.split('.')[1] || '', 'base64').toString())) { console.error('Khoá có vẻ là service_role. Không được dùng ở đây.'); process.exit(2); }
const { createClient } = require('@supabase/supabase-js');
let pass = 0, fail = 0; const out = [];
const ok = (c, m, info) => { (c ? pass++ : fail++); const l = (c ? 'PASS: ' : 'FAIL: ') + m + (info ? '  [' + info + ']' : ''); out.push(l); console.log(l); };
const info = m => console.log('INFO: ' + m);
const mk = () => createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const uuid = () => crypto.randomUUID();
const ev = (over) => Object.assign({ id: uuid(), event_type: 'prompt', week: 1, occurred_at: new Date().toISOString(), prompt_score: 3 }, over);
const code = e => e ? (e.code || e.message) : null;

(async () => {
  // 1. Đăng nhập ẩn danh thật (hai tài khoản)
  const A = mk(), B = mk();
  const ra = await A.auth.signInAnonymously(), rb = await B.auth.signInAnonymously();
  ok(!ra.error && ra.data.session && ra.data.user.is_anonymous, 'L1 đăng nhập ẩn danh A', ra.error && ra.error.message);
  ok(!rb.error && rb.data.session && rb.data.user.id !== ra.data.user.id, 'L1b đăng nhập ẩn danh B (tài khoản khác)', rb.error && rb.error.message);
  if (ra.error || rb.error) { console.log('\nDừng: chưa bật Anonymous sign-ins hoặc URL/khoá sai.'); process.exit(1); }
  const aid = ra.data.user.id, bid = rb.data.user.id;

  // 2. Tham gia lớp: mã sai, mã đúng
  let r = await B.rpc('join_class', { p_code: 'ZZZZZZZZ', p_consent_version: 'live-test' });
  ok(!r.error && r.data && r.data.error === 'invalid_code', 'L2 mã lớp không hợp lệ bị từ chối', JSON.stringify(r.data || r.error));
  r = await A.rpc('join_class', { p_code: CODE, p_consent_version: 'live-test' });
  ok(!r.error && r.data && /^[A-HJKMNP-Z2-9]{6}$/.test(r.data.public_code || ''), 'L3 A tham gia bằng mã hợp lệ', JSON.stringify(r.data || r.error));
  const pa = r.data && r.data.public_code;
  r = await B.rpc('join_class', { p_code: CODE, p_consent_version: 'live-test' });
  ok(!r.error && r.data && r.data.public_code && r.data.public_code !== pa, 'L3b B tham gia, mã công khai khác A');
  r = await A.rpc('join_class', { p_code: CODE, p_consent_version: 'live-test' });
  ok(!r.error && r.data && r.data.public_code === pa, 'L3c A tham gia lại: idempotent');

  // 3. Ghi 4 loại hoạt động bằng INSERT thường
  const evs = [ev({ event_type: 'checkin', emotion: 'anxious', intensity: 6, cause: 'study', prompt_score: null }),
    ev({ event_type: 'pause', pause_kind: 'breath90', prompt_score: null }),
    ev({ event_type: 'pause', pause_kind: 'aid', aid: 'water', prompt_score: null }),
    ev({ event_type: 'prompt', prompt_score: 4 }), ev({ event_type: 'connect', connect_who: 'friend', prompt_score: null, week: 4 })];
  for (const e of evs) { const x = await A.from('activity_events').insert(e); ok(!x.error, 'L4 ghi ' + e.event_type + (e.pause_kind ? '/' + e.pause_kind : ''), code(x.error)); }

  // 4. Tải lại: phiên mới (mô phỏng tải lại trang) dùng lại token của A
  const A2 = mk(); await A2.auth.setSession({ access_token: ra.data.session.access_token, refresh_token: ra.data.session.refresh_token });
  r = await A2.from('activity_events').select('id,event_type').order('occurred_at', { ascending: false });
  ok(!r.error && r.data.length === 5 && evs.every(e => r.data.some(d => d.id === e.id)), 'L5 phiên khôi phục đọc lại đủ 5 sự kiện của mình', code(r.error));

  // 5. Gửi trùng
  let x = await A.from('activity_events').insert(evs[3]);
  ok(x.error && x.error.code === '23505', 'L6 INSERT trùng id: báo 23505', code(x.error));
  x = await A.from('activity_events').upsert(evs[3], { onConflict: 'id', ignoreDuplicates: true });
  info('upsert+ignoreDuplicates trên PostgREST thật -> ' + (x.error ? 'LỖI ' + code(x.error) + ' ' + x.error.message : 'không lỗi') + ' (ứng dụng không còn dùng đường này)');
  r = await A.from('activity_events').select('id'); ok(r.data.length === 5, 'L6b không có bản ghi trùng sau khi gửi lại');

  // 6. Hai tài khoản / RLS
  r = await B.from('activity_events').select('id'); ok(!r.error && r.data.length === 0, 'L7 B không thấy sự kiện nào của A', code(r.error));
  x = await B.from('activity_events').insert(ev({ participant_id: aid }));
  ok(x.error, 'L7b B không ghi được sự kiện mạo danh A', code(x.error));
  x = await B.from('activity_events').insert(Object.assign({}, evs[3]));
  ok(x.error && x.error.code === '23505', 'L7c B dùng id của A: báo trùng, không ghi đè', code(x.error));
  r = await B.from('activity_events').select('id').eq('id', evs[3].id); ok(r.data && r.data.length === 0, 'L7d B vẫn không đọc được dòng đó');
  x = await A.from('activity_events').update({ intensity: 1 }).eq('id', evs[0].id); r = await A.from('activity_events').select('intensity').eq('id', evs[0].id);
  ok((x.error || (r.data[0] && r.data[0].intensity === 6)), 'L7e A không sửa được sự kiện đã gửi', code(x.error));
  x = await A.from('activity_events').delete().eq('id', evs[0].id); r = await A.from('activity_events').select('id').eq('id', evs[0].id);
  ok(x.error || r.data.length === 1, 'L7f A không xoá trực tiếp được sự kiện', code(x.error));
  r = await B.from('participants').select('id'); ok(!r.error && r.data.length === 1 && r.data[0].id === bid, 'L7g B chỉ thấy hồ sơ của chính mình');

  // 7. Mã lớp không đọc được; anon (chưa đăng nhập); quyền RPC
  r = await A.from('classes').select('code'); ok(r.error || (r.data || []).length === 0, 'L8 đăng nhập ẩn danh cũng không đọc được bảng classes (mã lớp)', code(r.error));
  r = await A.from('join_attempts').select('*'); ok(r.error || (r.data || []).length === 0, 'L8b không đọc được join_attempts');
  const N = mk();
  r = await N.from('activity_events').select('id'); ok(r.error || (r.data || []).length === 0, 'L9 khoá publishable KHÔNG đăng nhập không đọc được sự kiện', code(r.error));
  r = await N.from('participants').select('id'); ok(r.error || (r.data || []).length === 0, 'L9b không đọc được participants');
  r = await N.rpc('join_class', { p_code: CODE, p_consent_version: 'x' }); ok(r.error, 'L9c chưa đăng nhập không gọi được join_class', code(r.error));
  r = await N.rpc('delete_my_data'); ok(r.error, 'L9d chưa đăng nhập không gọi được delete_my_data', code(r.error));
  r = await A.rpc('check_event_limits'); ok(r.error, 'L9e hàm trigger không gọi trực tiếp được', code(r.error));

  // 8. Giới hạn tốc độ (tuỳ chọn)
  if (process.env.RUN_RATE === '1') {
    const C = mk(); await C.auth.signInAnonymously(); await C.rpc('join_class', { p_code: CODE, p_consent_version: 'live-test' });
    const batch = n => Array.from({ length: n }, () => ev());
    let y = await C.from('activity_events').insert(batch(50)); ok(y.error && /rate_limited/.test(y.error.message), 'L10 lô 50 bị huỷ toàn bộ bằng rate_limited', code(y.error));
    y = await C.from('activity_events').insert(batch(10)); ok(!y.error, 'L10b lô 10 được nhận');
    y = await C.from('activity_events').insert(batch(10)); ok(!y.error, 'L10c lô 10 thứ hai được nhận');
    y = await C.from('activity_events').insert(batch(1)); ok(y.error && /rate_limited/.test(y.error.message), 'L10d sự kiện thứ 21 trong phút bị chặn');
    await C.rpc('delete_my_data');
  }

  // 9. Xoá dữ liệu
  r = await B.rpc('delete_my_data'); ok(!r.error, 'L11 B gọi delete_my_data thành công', code(r.error));
  info('XÁC MINH XOÁ (chạy trong SQL Editor, cần quyền chủ dự án): select (select count(*) from public.participants where id=\'' + bid + '\') as participants, (select count(*) from public.activity_events where participant_id=\'' + bid + '\') as events, (select count(*) from auth.users where id=\'' + bid + '\') as users; -- cả ba phải bằng 0');
  r = await A.from('activity_events').select('id'); ok(!r.error && r.data.length === 5, 'L11b dữ liệu của A không bị ảnh hưởng bởi việc B xoá');
  // 10. AI Balance 3.0: sự kiện mới, khảo sát, mã khôi phục, xoá từ thiết bị đã liên kết (cần đã chạy migrations/002_v3.sql)
  const e3 = [ev({ event_type: 'scenario', scenario_id: 'S03', choice_idx: 1, choice_rating: 'yellow', prompt_score: null, week: 1 }),
    ev({ event_type: 'mission', mission_code: 'W1M1', prompt_score: null, week: 1 }),
    ev({ event_type: 'checkin', emotion: 'stressed', intensity: 6, cause: 'study', ai_urge: 'unsure', prompt_score: null }),
    ev({ event_type: 'pause', pause_kind: 'breath90', pause_secs: 90, intensity_after: 3, pause_next: 'talk_person', prompt_score: null, week: 2 })];
  for (const e of e3) { const y = await A.from('activity_events').insert(e); ok(!y.error, 'L12 ghi sự kiện mới ' + e.event_type, code(y.error)); }
  let y = await A.from('activity_events').insert(ev({ event_type: 'scenario', scenario_id: 'S3', choice_idx: 1, choice_rating: 'red', prompt_score: null })); ok(y.error, 'L12b scenario_id sai định dạng bị chặn', code(y.error));
  const sv = ['EA', 'SC', 'VF', 'PV', 'TL'].flatMap(g => [1, 2, 3].map(n => ({ wave: 'pre', item_code: g + n, value: 3, instrument_version: 'draft-1' })));
  y = await A.from('survey_responses').insert(sv); ok(!y.error, 'L13 A gửi 15 câu khảo sát', code(y.error));
  y = await A.from('survey_responses').insert(sv[0]); ok(y.error && y.error.code === '23505', 'L13b gửi lại cùng đợt bị chặn (23505)', code(y.error));
  y = await A.from('survey_responses').update({ value: 5 }).eq('wave', 'pre'); r = await A.from('survey_responses').select('value').eq('item_code', 'EA1'); ok(y.error || r.data[0].value === 3, 'L13c không sửa được khảo sát đã gửi');
  r = await B.from('survey_responses').select('wave'); ok(!r.error && r.data.length === 0, 'L13d B (đã xoá) không thấy khảo sát của A');
  const rc = await A.rpc('create_recovery_code'); const rcode = rc.data && rc.data.code; ok(!rc.error && /^[A-HJKMNP-Z2-9]{4}(-[A-HJKMNP-Z2-9]{4}){2}$/.test(rcode || ''), 'L14 A tạo mã khôi phục', JSON.stringify(rc.error || {}));
  r = await A.from('participant_recovery').select('*'); ok(r.error || (r.data || []).length === 0, 'L14b không đọc được bảng mã khôi phục', code(r.error));
  const D = mk(); await D.auth.signInAnonymously();
  r = await D.rpc('recover_with_code', { p_code: 'AAAA-AAAA-AAAA' }); ok(!r.error && r.data.error === 'invalid_code', 'L15 mã khôi phục sai bị từ chối', JSON.stringify(r.data || r.error));
  r = await D.rpc('recover_with_code', { p_code: (rcode || '').toLowerCase() }); ok(!r.error && r.data.public_code === pa && r.data.recovered, 'L15b thiết bị D khôi phục đúng hồ sơ của A', JSON.stringify(r.data || r.error));
  r = await D.from('activity_events').select('id'); ok(!r.error && r.data.length === 9, 'L15c D đọc lại đủ 9 sự kiện của A (' + (r.data || []).length + ')', code(r.error));
  r = await D.from('survey_responses').select('item_code'); ok(!r.error && r.data.length === 15, 'L15d D đọc lại 15 câu khảo sát');
  y = await D.from('activity_events').insert(ev({ event_type: 'connect', connect_who: 'family', prompt_score: null, week: 4 })); ok(!y.error, 'L15e D ghi sự kiện mới', code(y.error));
  r = await A.from('activity_events').select('id'); ok(!r.error && r.data.length === 10, 'L15f A thấy sự kiện do D ghi (cùng một hồ sơ)');
  r = await D.rpc('my_status'); ok(!r.error && r.data.has_recovery && r.data.devices === 2, 'L15g my_status: có mã, 2 thiết bị', JSON.stringify(r.data || r.error));
  r = await D.rpc('delete_my_data'); ok(!r.error, 'L16 D xoá dữ liệu', code(r.error));
  r = await A.from('activity_events').select('id'); ok(r.error || r.data.length === 0, 'L16b sau khi D xoá, A không còn dữ liệu nào');
  info('XÁC MINH XOÁ 2 (SQL Editor): select (select count(*) from public.participants where id=\'' + aid + '\') as participants, (select count(*) from public.participant_devices) as devices, (select count(*) from public.survey_responses) as surveys, (select count(*) from auth.users where id=\'' + aid + '\') as users; -- tất cả phải bằng 0');

  await A.rpc('delete_my_data');
  info('Dọn dẹp: tài khoản thử nghiệm A đã xoá. Id A=' + aid + ' B=' + bid);

  console.log('\n' + pass + ' đạt, ' + fail + ' không đạt.'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error('Lỗi khi chạy:', e.message); process.exit(1); });
