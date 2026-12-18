window.AIB = window.AIB || {};
// Đồng bộ sự kiện có cấu trúc lên Supabase. Chỉ gửi các cột trong danh sách trắng; ghi chú cục bộ (record.local) không bao giờ được đọc ở đây.
AIB.sync = (function () {
  const C = window.AIB_CONFIG || {}, S = AIB.store;
  let client = null, status = 'off', timer = null, delay = 15000, busy = false;
  const subs = [];
  // supabase-js không tự đặt timeout: yêu cầu treo sẽ giữ cờ busy mãi nếu không giới hạn thời gian chờ.
  const T = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms || 20000))]);
  const enabled = () => !!(C.SUPABASE_URL && C.SUPABASE_PUBLISHABLE_KEY && C.APPROVED_FOR_STUDENTS === true && window.supabase);
  const sb = () => client || (client = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: true, autoRefreshToken: true } }));
  function setStatus(s) { status = s; subs.forEach(f => f(state())); }
  const state = () => ({ status: status, pending: S.profile() ? S.pending().length : 0 });
  async function session() {
    const g = await T(sb().auth.getSession()); if (g.data && g.data.session) return g.data.session;
    const r = await T(sb().auth.signInAnonymously()); if (r.error) throw r.error; return r.data.session;
  }
  function toRow(r) {
    const d = r.data || {}, row = { id: r.id, event_type: r.type, week: r.week, occurred_at: r.at };
    if (r.type === 'checkin') { row.emotion = d.emotion; row.intensity = d.intensity; row.cause = d.cause; }
    else if (r.type === 'pause') { row.pause_kind = d.kind; if (d.kind === 'aid') row.aid = d.aid; }
    else if (r.type === 'prompt') row.prompt_score = d.score;
    else if (r.type === 'connect') row.connect_who = d.who;
    return row;
  }
  const insert = rows => T(sb().from('activity_events').upsert(rows, { onConflict: 'id', ignoreDuplicates: true }));
  const invalid = e => e && (e.code === '23514' || e.code === '22P02' || e.message === 'invalid_time');
  function schedule() { clearTimeout(timer); timer = setTimeout(push, delay); delay = Math.min(delay * 2, 300000); }
  async function push() {
    const p = S.profile(); if (!enabled() || !p || p.mode !== 'cloud' || busy) return;
    busy = true;
    try {
      const s = await session();
      if (s.user.id !== p.uid) { setStatus('session_lost'); return; }
      for (let batch = S.pending().slice(0, 50); batch.length; batch = S.pending().slice(0, 50)) {
        let r = await insert(batch.map(toRow));
        if (!r.error) { S.mark(batch.map(x => x.id), 'synced'); continue; }
        if (!invalid(r.error)) throw r.error;
        for (const x of batch) {            // tách từng bản ghi để bản ghi lỗi không chặn các bản ghi khác
          r = await insert([toRow(x)]);
          if (!r.error) S.mark([x.id], 'synced'); else if (invalid(r.error)) S.mark([x.id], 'rejected'); else throw r.error;
        }
      }
      delay = 15000; setStatus('ok');
    } catch (e) { setStatus(navigator.onLine ? 'error' : 'offline'); schedule(); }
    finally { busy = false; }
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
  const LABEL = { pending: 'Chờ gửi', off: 'Chế độ cục bộ', ok: 'Đã đồng bộ', error: 'Chưa gửi được', offline: 'Đang ngoại tuyến', session_lost: 'Cần tham gia lại' };
  const label = () => { const x = state(); if (x.status === 'off') return LABEL.off; if (!x.pending && x.status === 'ok') return LABEL.ok; if (x.status === 'ok' || x.status === 'pending') return 'Chờ gửi (' + x.pending + ')'; return LABEL[x.status] + (x.pending ? ' (' + x.pending + ' chờ gửi)' : ''); };
  window.addEventListener('aib:changed', () => { const p = S.profile(); if (p && p.mode === 'cloud') { setStatus('pending'); push(); } });
  window.addEventListener('online', push);
  return { enabled, join, push, deleteRemote, state, label, message: e => MSG[e] || MSG.network, subscribe: f => subs.push(f),
    start() { const p = S.profile(); if (enabled() && p && p.mode === 'cloud') { setStatus(S.pending().length ? 'pending' : 'ok'); push(); } else setStatus('off'); } };
})();
