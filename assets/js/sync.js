window.AIB = window.AIB || {};
// Đồng bộ sự kiện có cấu trúc lên Supabase. Chỉ gửi các cột trong danh sách trắng; ghi chú cục bộ (record.local) không bao giờ được đọc ở đây.
AIB.sync = (function () {
  const C = window.AIB_CONFIG || {}, S = AIB.store;
  const BATCH = 10;          // máy chủ giới hạn 20 sự kiện/phút/người; lô lớn hơn bị huỷ toàn bộ (đã kiểm trên PostgreSQL thật)
  const RATE_WAIT = 65000;   // chờ qua phút giới hạn rồi gửi tiếp
  let client = null, status = 'off', timer = null, delay = 15000, busy = false, again = false;
  const subs = [];
  // supabase-js không tự đặt timeout: yêu cầu treo sẽ giữ cờ busy mãi nếu không giới hạn thời gian chờ.
  const T = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms || 20000))]);
  const configured = () => !!(C.SUPABASE_URL && C.SUPABASE_PUBLISHABLE_KEY && C.APPROVED_FOR_STUDENTS === true);
  const enabled = () => configured() && !!window.supabase;
  const sb = () => client || (client = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: true, autoRefreshToken: true } }));
  function setStatus(s) { status = s; subs.forEach(f => f(state())); }
  const state = () => ({ status: status, pending: S.profile() ? S.pending().length : 0, rejected: S.profile() ? S.records().filter(r => r.sync === 'rejected').length : 0 });
  async function session() {
    const g = await T(sb().auth.getSession()); if (g.data && g.data.session) return g.data.session;
    const r = await T(sb().auth.signInAnonymously()); if (r.error) throw r.error; return r.data.session;
  }
  const COLS = 'id,event_type,week,occurred_at,emotion,intensity,cause,pause_kind,aid,prompt_score,connect_who';
  function toRow(r) {
    const d = r.data || {}, row = { id: r.id, event_type: r.type, week: r.week, occurred_at: r.at };
    if (r.type === 'checkin') { row.emotion = d.emotion; row.intensity = d.intensity; row.cause = d.cause; }
    else if (r.type === 'pause') { row.pause_kind = d.kind; if (d.kind === 'aid') row.aid = d.aid; }
    else if (r.type === 'prompt') row.prompt_score = d.score;
    else if (r.type === 'connect') row.connect_who = d.who;
    return row;
  }
  function fromRow(x) {   // ngược lại của toRow: dựng bản ghi cục bộ từ dòng máy chủ (không có ghi chú)
    const d = {};
    if (x.event_type === 'checkin') { d.emotion = x.emotion; d.intensity = x.intensity; d.cause = x.cause; }
    else if (x.event_type === 'pause') { d.kind = x.pause_kind; if (x.aid) d.aid = x.aid; }
    else if (x.event_type === 'prompt') d.score = x.prompt_score;
    else if (x.event_type === 'connect') d.who = x.connect_who;
    return { id: x.id, type: x.event_type, at: x.occurred_at, week: x.week, data: d, local: '', sync: 'synced' };
  }
  // INSERT thường, không dùng upsert/ignoreDuplicates: ON CONFLICT DO NOTHING cần quyền SELECT trên bảng và im lặng bỏ qua
  // khi id trùng với dòng của người khác (đã kiểm trên PostgreSQL thật) => sẽ báo "đã gửi" giả.
  const insert = rows => T(sb().from('activity_events').insert(rows));
  const invalid = e => e && (e.code === '23514' || e.code === '22P02' || e.message === 'invalid_time');
  const dup = e => e && e.code === '23505';
  const rate = e => e && /rate_limited/.test(e.message || '');
  function schedule(ms) { clearTimeout(timer); timer = setTimeout(push, ms || delay); if (!ms) delay = Math.min(delay * 2, 300000); }
  // Id trùng: chỉ coi là đã lưu nếu dòng đó thực sự thuộc về mình (RLS chỉ cho đọc dòng của mình).
  async function owns(id) {
    const r = await T(sb().from('activity_events').select('id').eq('id', id).maybeSingle());
    if (r.error) throw r.error; return !!r.data;
  }
  async function push() {
    const p = S.profile(); if (!enabled() || !p || p.mode !== 'cloud') return false;
    if (busy) { again = true; return false; }
    busy = true; let ok = false;
    try {
      setStatus('syncing');
      const s = await session();
      if (s.user.id !== p.uid) { setStatus('session_lost'); return false; }
      for (let batch = S.pending().slice(0, BATCH); batch.length; batch = S.pending().slice(0, BATCH)) {
        let r = await insert(batch.map(toRow));
        if (!r.error) { S.mark(batch.map(x => x.id), 'synced'); continue; }
        if (rate(r.error)) throw Object.assign(new Error('rate'), { rate: true });
        if (!invalid(r.error) && !dup(r.error)) throw r.error;
        for (const x of batch) {            // tách từng bản ghi để bản ghi lỗi/trùng không chặn các bản ghi khác
          r = await insert([toRow(x)]);
          if (!r.error) S.mark([x.id], 'synced');
          else if (dup(r.error)) S.mark([x.id], (await owns(x.id)) ? 'synced' : 'rejected');
          else if (rate(r.error)) throw Object.assign(new Error('rate'), { rate: true });
          else if (invalid(r.error)) S.mark([x.id], 'rejected');
          else throw r.error;
        }
      }
      delay = 15000; ok = true; setStatus('ok');
    } catch (e) {
      if (e && e.rate) { setStatus('rate'); schedule(RATE_WAIT); }
      else { setStatus(navigator.onLine ? 'error' : 'offline'); schedule(); }
    } finally {
      busy = false;
      if (again) { again = false; Promise.resolve().then(push); }   // có thao tác mới trong lúc đang gửi
    }
    return ok;
  }
  // Tải lại dữ liệu của chính mình (RLS chỉ trả dòng của mình) và gộp vào máy. Không bao giờ ghi đè ghi chú cục bộ.
  async function pull() {
    const p = S.profile(); if (!enabled() || !p || p.mode !== 'cloud') return false;
    try {
      const s = await session(); if (s.user.id !== p.uid) { setStatus('session_lost'); return false; }
      const me = await T(sb().from('participants').select('public_code').maybeSingle());
      if (me.error) throw me.error;
      if (!me.data) { setStatus('profile_missing'); return false; }
      const r = await T(sb().from('activity_events').select(COLS).order('occurred_at', { ascending: false }).limit(1000));
      if (r.error) throw r.error;
      S.mergeRemote((r.data || []).map(fromRow));
      return true;
    } catch (e) { setStatus(navigator.onLine ? 'error' : 'offline'); schedule(); return false; }
  }
  async function join(code) {
    if (!enabled()) return { error: 'disabled' };
    try {
      const s = await session(), r = await T(sb().rpc('join_class', { p_code: code, p_consent_version: C.CONSENT_VERSION }));
      if (r.error) return { error: 'network' };
      if (r.data && r.data.error) return { error: r.data.error };
      return { ok: true, uid: s.user.id, public_code: r.data.public_code, class_name: r.data.class_name };
    } catch (e) { return { error: 'network' }; }
  }
  // Chỉ trả true khi máy chủ xác nhận đã xoá; khi đó mới được xoá dữ liệu cục bộ.
  async function deleteRemote() {
    try { const r = await T(sb().rpc('delete_my_data')); if (r.error) return false; await sb().auth.signOut(); return true; } catch (e) { return false; }
  }
  const MSG = { invalid_code: 'Mã lớp không đúng hoặc lớp đã đóng. Hỏi lại thầy cô nhé.', too_many_attempts: 'Bạn đã nhập sai nhiều lần. Hãy đợi khoảng 1 giờ rồi thử lại.', network: 'Chưa kết nối được máy chủ. Kiểm tra mạng rồi thử lại.', invalid_consent: 'Không ghi nhận được đồng ý. Tải lại trang rồi thử lại.', disabled: 'Máy chủ chưa được bật cho chương trình này.' };
  const LABEL = { pending: 'Chờ gửi', off: 'Chế độ cục bộ', ok: 'Đã đồng bộ', syncing: 'Đang đồng bộ…', error: 'Chưa gửi được', offline: 'Đang ngoại tuyến', rate: 'Đang chờ gửi tiếp', session_lost: 'Cần tham gia lại', profile_missing: 'Hồ sơ trên máy chủ không còn, cần tham gia lại' };
  const label = () => {
    const x = state(); if (x.status === 'off') return LABEL.off;
    const rj = x.rejected ? ' · ' + x.rejected + ' bản ghi bị máy chủ từ chối' : '';
    if (x.status === 'syncing') return LABEL.syncing + (x.pending ? ' (' + x.pending + ')' : '');
    if (!x.pending && x.status === 'ok') return LABEL.ok + rj;
    if (x.status === 'ok' || x.status === 'pending') return 'Chờ gửi (' + x.pending + ')' + rj;
    return (LABEL[x.status] || LABEL.error) + (x.pending ? ' (' + x.pending + ' chờ gửi)' : '') + rj;
  };
  window.addEventListener('aib:changed', () => { const p = S.profile(); if (p && p.mode === 'cloud') { setStatus('pending'); push(); } });
  window.addEventListener('online', () => { push(); });
  return { enabled, configured, join, push, pull, deleteRemote, state, label, message: e => MSG[e] || MSG.network, subscribe: f => subs.push(f),
    start() {
      const p = S.profile();
      if (enabled() && p && p.mode === 'cloud') { setStatus(S.pending().length ? 'pending' : 'ok'); push().then(() => pull()); } else setStatus('off');
    } };
})();
