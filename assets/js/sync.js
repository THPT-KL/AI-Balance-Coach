window.AIB = window.AIB || {};
// Đồng bộ sự kiện có cấu trúc và khảo sát lên Supabase. Chỉ gửi các cột trong danh sách trắng (xem logic.toRow / surveyRows).
// Nhật ký (journal.js) không được đọc ở đây. Mọi lời gọi có giới hạn thời gian chờ và chịu được mất mạng.
AIB.sync = (function () {
  const C = window.AIB_CONFIG || {}, S = AIB.store, L = () => AIB.logic;
  const BATCH = 10;          // máy chủ giới hạn 20 sự kiện/phút/người; lô lớn hơn bị huỷ toàn bộ (đã kiểm trên PostgreSQL thật)
  const RATE_WAIT = 65000;
  let client = null, status = 'off', timer = null, delay = 15000, busy = false, again = false;
  const subs = [];
  const T = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms || 20000))]);
  const configured = () => !!(C.SUPABASE_URL && C.SUPABASE_PUBLISHABLE_KEY && C.APPROVED_FOR_STUDENTS === true);
  const enabled = () => configured() && !!window.supabase;
  const sb = () => client || (client = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: true, autoRefreshToken: true } }));
  function setStatus(s) { status = s; subs.forEach(f => f(state())); }
  const isCloud = () => { const p = S.profile(); return !!p && p.mode === 'cloud'; };
  const state = () => ({ status: status, pending: S.profile() ? S.pending().length : 0, rejected: S.profile() ? S.records().filter(r => r.sync === 'rejected').length : 0 });
  async function session() {
    const g = await T(sb().auth.getSession()); if (g.data && g.data.session) return g.data.session;
    const r = await T(sb().auth.signInAnonymously()); if (r.error) throw r.error; return r.data.session;
  }
  const COLS = 'id,event_type,week,occurred_at,emotion,intensity,cause,ai_urge,pause_kind,aid,pause_secs,intensity_after,pause_next,prompt_score,connect_who,scenario_id,choice_idx,choice_rating,mission_code';
  // INSERT thường, không upsert/ignoreDuplicates: ON CONFLICT DO NOTHING im lặng bỏ qua khi id trùng với dòng của người khác (đã kiểm trên PostgreSQL thật).
  const insert = (table, rows) => T(sb().from(table).insert(rows));
  const invalid = e => e && (e.code === '23514' || e.code === '22P02' || e.message === 'invalid_time');
  const dup = e => e && e.code === '23505';
  const rate = e => e && /rate_limited/.test(e.message || '');
  const noProfile = e => e && e.code === '23503';   // hồ sơ không còn trên máy chủ (đã xoá từ thiết bị khác)
  const stop = k => Object.assign(new Error(k), { stopKind: k });
  function schedule(ms) { clearTimeout(timer); timer = setTimeout(push, ms || delay); if (!ms) delay = Math.min(delay * 2, 300000); }
  async function owns(id) { const r = await T(sb().from('activity_events').select('id').eq('id', id).maybeSingle()); if (r.error) throw r.error; return !!r.data; }
  async function pushEvents() {
    for (let batch = S.pending().filter(r => r.type !== 'survey').slice(0, BATCH); batch.length; batch = S.pending().filter(r => r.type !== 'survey').slice(0, BATCH)) {
      let r = await insert('activity_events', batch.map(L().toRow));
      if (!r.error) { S.mark(batch.map(x => x.id), 'synced'); continue; }
      if (rate(r.error)) throw stop('rate');
      if (noProfile(r.error)) throw stop('profile_missing');
      if (!invalid(r.error) && !dup(r.error)) throw r.error;
      for (const x of batch) {   // tách từng bản ghi để bản ghi lỗi/trùng không chặn các bản ghi khác
        r = await insert('activity_events', [L().toRow(x)]);
        if (!r.error) S.mark([x.id], 'synced');
        else if (dup(r.error)) S.mark([x.id], (await owns(x.id)) ? 'synced' : 'rejected');
        else if (rate(r.error)) throw stop('rate');
        else if (noProfile(r.error)) throw stop('profile_missing');
        else if (invalid(r.error)) S.mark([x.id], 'rejected');
        else throw r.error;
      }
    }
  }
  async function pushSurveys() {
    for (const rec of S.pending().filter(r => r.type === 'survey')) {
      const r = await insert('survey_responses', L().surveyRows(rec));
      if (!r.error) S.mark([rec.id], 'synced');
      else if (noProfile(r.error)) throw stop('profile_missing');
      else if (dup(r.error)) {   // đã có đợt này trên máy chủ: coi là đã gửi nếu đủ số câu của mình
        const q = await T(sb().from('survey_responses').select('item_code').eq('wave', rec.data.wave));
        if (q.error) throw q.error; S.mark([rec.id], (q.data || []).length >= Object.keys(rec.data.answers).length ? 'synced' : 'rejected');
      } else if (invalid(r.error)) S.mark([rec.id], 'rejected');
      else throw r.error;
    }
  }
  async function push() {
    const p = S.profile(); if (!enabled() || !p || p.mode !== 'cloud') return false;
    if (busy) { again = true; return false; }
    busy = true; let ok = false;
    try {
      setStatus('syncing');
      const s = await session();
      if (s.user.id !== p.uid) { setStatus('session_lost'); return false; }
      await pushEvents(); await pushSurveys();
      delay = 15000; ok = true; setStatus('ok');
    } catch (e) {
      if (e && e.stopKind === 'rate') { setStatus('rate'); schedule(RATE_WAIT); }
      else if (e && e.stopKind === 'profile_missing') setStatus('profile_missing');
      else { setStatus(navigator.onLine ? 'error' : 'offline'); schedule(); }
    } finally {
      busy = false;
      if (again) { again = false; Promise.resolve().then(push); }
    }
    return ok;
  }
  // Tải lại dữ liệu của chính mình (RLS chỉ trả dòng của mình) và gộp vào máy. Không bao giờ chạm tới nhật ký.
  async function pull() {
    const p = S.profile(); if (!enabled() || !p || p.mode !== 'cloud') return false;
    try {
      const s = await session(); if (s.user.id !== p.uid) { setStatus('session_lost'); return false; }
      const me = await T(sb().from('participants').select('public_code').maybeSingle());
      if (me.error) throw me.error;
      if (!me.data) { setStatus('profile_missing'); return false; }
      const r = await T(sb().from('activity_events').select(COLS).order('occurred_at', { ascending: false }).limit(1000));
      if (r.error) throw r.error;
      const sv = await T(sb().from('survey_responses').select('wave,item_code,value,instrument_version,answered_at'));
      if (sv.error) throw sv.error;
      S.mergeRemote((r.data || []).map(L().fromRow).concat(L().surveyFromRows(sv.data || [])));
      return true;
    } catch (e) { setStatus(navigator.onLine ? 'error' : 'offline'); schedule(); return false; }
  }
  const fail = () => ({ error: "network" });
  async function rpc(name, args) {
    const r = await T(sb().rpc(name, args));
    if (r.error) throw r.error; return r.data;
  }
  async function join(code) {
    if (!enabled()) return { error: 'disabled' };
    try {
      const s = await session(), d = await rpc('join_class', { p_code: code, p_consent_version: C.CONSENT_VERSION });
      if (d && d.error) return { error: d.error };
      return { ok: true, uid: s.user.id, public_code: d.public_code, class_name: d.class_name };
    } catch (e) { return fail(e); }
  }
  async function recover(code) {
    if (!enabled()) return { error: 'disabled' };
    try {
      const s = await session(), d = await rpc('recover_with_code', { p_code: code });
      if (d && d.error) return { error: d.error };
      return { ok: true, uid: s.user.id, public_code: d.public_code, class_name: d.class_name, recovered: true };
    } catch (e) { return fail(e); }
  }
  async function createRecovery() {
    if (!enabled()) return { error: 'disabled' };
    try { const d = await rpc('create_recovery_code'); return d && d.error ? { error: d.error } : { ok: true, code: d.code }; } catch (e) { return fail(e); }
  }
  async function myStatus() { try { const d = await rpc('my_status'); return d || null; } catch (e) { return null; } }
  // Chỉ trả true khi máy chủ xác nhận đã xoá; khi đó mới được xoá dữ liệu cục bộ.
  async function deleteRemote() {
    try { await rpc('delete_my_data'); try { await sb().auth.signOut(); } catch (e) { } return true; } catch (e) { return false; }
  }
  const MSG = { invalid_code: 'Mã không đúng. Kiểm tra lại từng ký tự (không có chữ I, O và số 0, 1).', too_many_attempts: 'Bạn đã nhập sai nhiều lần. Hãy đợi khoảng 1 giờ rồi thử lại.', network: 'Chưa kết nối được máy chủ. Kiểm tra mạng rồi thử lại.', invalid_consent: 'Không ghi nhận được đồng ý. Tải lại trang rồi thử lại.', disabled: 'Máy chủ chưa được bật cho chương trình này.', already_joined: 'Phiên này đã có hồ sơ riêng nên không gộp tự động được. Hãy dùng một trình duyệt hoặc cửa sổ ẩn danh mới để khôi phục.', no_profile: 'Chưa có hồ sơ trên máy chủ.', not_authenticated: 'Chưa đăng nhập ẩn danh được. Tải lại trang rồi thử lại.' };
  const LABEL = { off: 'Chỉ lưu trên máy', ok: 'Đã đồng bộ', syncing: 'Đang đồng bộ…', error: 'Chưa gửi được', offline: 'Đang ngoại tuyến', rate: 'Đang chờ gửi tiếp', session_lost: 'Phiên đã mất, cần khôi phục', profile_missing: 'Hồ sơ trên máy chủ không còn' };
  const label = () => {
    const x = state(); if (!isCloud() || x.status === 'off') return LABEL.off;
    const rj = x.rejected ? ' · ' + x.rejected + ' bản ghi bị máy chủ từ chối' : '';
    if (x.status === 'syncing') return LABEL.syncing + (x.pending ? ' (' + x.pending + ')' : '');
    if (!x.pending && x.status === 'ok') return LABEL.ok + rj;
    if (x.status === 'ok' || x.status === 'pending') return 'Chờ gửi (' + x.pending + ')' + rj;
    return (LABEL[x.status] || LABEL.error) + (x.pending ? ' (' + x.pending + ' chờ gửi)' : '') + rj;
  };
  window.addEventListener('aib:changed', () => { if (isCloud()) { setStatus('pending'); push(); } });
  window.addEventListener('online', () => { push(); });
  return { enabled, configured, join, recover, createRecovery, myStatus, push, pull, deleteRemote, state, label, message: e => MSG[e] || MSG.network, subscribe: f => subs.push(f),
    start() { if (enabled() && isCloud()) { setStatus(S.pending().length ? 'pending' : 'ok'); push().then(() => pull()); } else setStatus('off'); } };
})();
