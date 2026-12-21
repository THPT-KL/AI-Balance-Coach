window.AIB = window.AIB || {};
// Kho dữ liệu trên thiết bị (localStorage). Hồ sơ + bản ghi hoạt động + tiến độ nhiệm vụ.
// Nhật ký KHÔNG nằm ở đây (xem journal.js) để không bao giờ lẫn vào dữ liệu có thể đồng bộ.
AIB.store = (function () {
  const KEY = 'aib.v4', OLD_CLOUD = 'aib.v3', OLD_STATIC = 'aibalance.static.v1', JOURNAL_KEY = 'aib.journal.v1';
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, L = () => AIB.logic;
  let st = null, ok = true;
  const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  function uuid() {
    if (crypto.randomUUID) return crypto.randomUUID();
    const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    const x = [...b].map(v => v.toString(16).padStart(2, '0')).join('');
    return x.slice(0, 8) + '-' + x.slice(8, 12) + '-' + x.slice(12, 16) + '-' + x.slice(16, 20) + '-' + x.slice(20);
  }
  function rnd(n) { const a = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', b = new Uint8Array(n); crypto.getRandomValues(b); return [...b].map(x => a[x % a.length]).join(''); }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); ok = true; } catch (e) { ok = false; } return ok; }
  const fresh = profile => ({ profile: profile, records: [], ticks: {}, imported: {}, notes: [] });

  // ----- Nâng cấp dữ liệu từ các bản trước. Không xoá khoá cũ (chỉ xoá khi người dùng bấm xoá dữ liệu). -----
  const LEGACY_EMO = { 'vui': 'happy', 'binhyen': 'calm', 'biet-on': 'grateful', 'lo-lang': 'anxious', 'cang-thang': 'stressed', 'buon': 'sad', 'gian': 'angry', 'met': 'tired' };
  function addNotes(list) {   // nhật ký thuộc journal.js: chỉ xếp hàng, journal.js nhận khi khởi động
    try {
      const q = JSON.parse(localStorage.getItem('aib.journal.import') || '[]'); localStorage.setItem('aib.journal.import', JSON.stringify(q.concat(list)));
    } catch (e) { }
  }
  function upgrade() {
    st = read(KEY);
    if (st && st.profile) { st.ticks = st.ticks || {}; st.imported = st.imported || {}; return; }
    st = null;
    const v3 = read(OLD_CLOUD);   // app cloud giai đoạn 2 (student.html)
    if (v3 && v3.profile) {
      st = fresh(v3.profile); st.imported.v3 = true; const notes = [];
      (v3.records || []).forEach(r => {
        const rec = { id: UUID.test(r.id) ? r.id : uuid(), type: r.type, at: r.at, week: r.week, data: r.data || {}, sync: r.sync || 'local' };
        if (r.data && r.data.kind === 'breath90') rec.data = Object.assign({}, r.data);
        st.records.push(rec);
        if (r.local) notes.push({ id: uuid(), at: r.at, text: r.local, src: 'v3' });
      });
      if (notes.length) addNotes(notes);
      save(); return;
    }
    const old = read(OLD_STATIC);   // bản chạy trên GitHub Pages trước 3.0 (chỉ lưu trong máy)
    if (old && (Object.keys(old.checkins || {}).length || (old.journal || []).length)) {
      st = fresh({ mode: 'local', pid: rnd(6), cls: '', start: new Date().toISOString(), consent: null }); st.imported.legacy = true;
      const days = Object.keys(old.checkins || {}).sort();
      if (days.length) st.profile.start = new Date(old.checkins[days[0]].at || days[0]).toISOString();
      days.forEach(k => {
        const c = old.checkins[k], emo = LEGACY_EMO[c.emotion]; if (!emo) return;
        st.records.push({ id: uuid(), type: 'checkin', at: new Date(c.at || k).toISOString(), week: 1, data: { emotion: emo, intensity: Math.min(10, Math.max(1, (c.level || 3) * 2)), cause: 'other' }, sync: 'local', imported: true });
        if (c.note) addNotes([{ id: uuid(), at: new Date(c.at || k).toISOString(), text: c.note, src: 'legacy' }]);
      });
      addNotes((old.journal || []).map(e => ({ id: uuid(), at: new Date(e.at || Date.now()).toISOString(), text: String(e.text || ''), src: 'legacy' })));
      save();
    }
  }
  upgrade();

  const api = {
    takeImportNotice() { if (st && (st.imported.legacy || st.imported.v3) && !st.imported.shown) { st.imported.shown = true; save(); return true; } return false; },
    ready: () => !!st, saveOk: () => ok,
    profile: () => st && st.profile,
    records: () => (st && st.records) || [],
    startLocal() { st = fresh({ mode: 'local', pid: rnd(6), cls: '', start: new Date().toISOString(), consent: null }); return save(); },
    // Tham gia qua máy chủ: giữ bản ghi cũ (không gồm bản ghi nhập từ bản trước) và xếp hàng chờ gửi.
    joinCloud(info) {
      if (!st) st = fresh(null);
      const start = st.profile ? st.profile.start : new Date().toISOString();
      st.profile = { mode: 'cloud', uid: info.uid, pid: info.public_code, cls: info.class_name, start: info.recovered && info.start ? info.start : start, consent: { v: AIB_CONFIG.CONSENT_VERSION, at: new Date().toISOString() }, recovered: !!info.recovered };
      st.records.forEach(r => { if (r.sync === 'local' && !r.imported) r.sync = 'pending'; });
      return save();
    },
    add(type, data) {
      if (!st) return false;
      const rec = { id: uuid(), type: type, at: new Date().toISOString(), week: this.week(), data: data || {}, sync: st.profile.mode === 'cloud' ? 'pending' : 'local' };
      if (type === 'mission') rec.week = (data.code ? +data.code[1] : rec.week);
      if (type === 'survey') rec.id = 'svy-' + data.wave;
      st.records.unshift(rec);
      const s = save(); if (s) window.dispatchEvent(new Event('aib:changed')); else st.records.shift(); return s;
    },
    // Gộp bản ghi tải về: chỉ thêm id chưa có, không sửa bản ghi cục bộ. Trả về số bản ghi mới.
    mergeRemote(rows) {
      if (!st || !st.profile || st.profile.mode !== 'cloud') return 0;
      const have = new Set(st.records.map(r => r.id)), add = rows.filter(r => (UUID.test(r.id) || /^svy-/.test(r.id)) && !have.has(r.id));
      if (!add.length) return 0;
      st.records = st.records.concat(add).sort((a, b) => new Date(b.at) - new Date(a.at));
      const first = st.records.reduce((m, r) => Math.min(m, +new Date(r.at)), Infinity);
      if (first < +new Date(st.profile.start)) st.profile.start = new Date(first).toISOString();   // thiết bị mới: tuần chương trình theo hoạt động đầu tiên
      if (save()) window.dispatchEvent(new Event('aib:restored'));
      return add.length;
    },
    pending: () => ((st && st.records) || []).filter(r => r.sync === 'pending'),
    mark(ids, state) { const s = new Set(ids); st.records.forEach(r => { if (s.has(r.id)) r.sync = state; }); return save(); },
    week() { return st && st.profile ? L().weekOf(st.profile.start) : 1; },
    ticks: code => (st && st.ticks[code]) || [],
    setTick(code, i, v) { const a = (st.ticks[code] = st.ticks[code] || []); a[i] = !!v; return save(); },
    toLocal() { if (!st || !st.profile) return false; st.profile.mode = 'local'; st.records.forEach(r => { if (r.sync !== 'synced') r.sync = 'local'; }); return save(); },
    surveyRec: wave => api.records().find(r => r.type === 'survey' && r.data.wave === wave),
    csv() { return L().ownCsv(st.profile, api.records()); },
    // Xoá sạch mọi dữ liệu của ứng dụng trên thiết bị này (kể cả nhật ký và dữ liệu bản cũ).
    clear() { st = null; [KEY, OLD_CLOUD, OLD_STATIC, JOURNAL_KEY, 'aib.journal.import', 'aib.prefs'].forEach(k => { try { localStorage.removeItem(k); } catch (e) { } }); },
    uuid: uuid
  };
  return api;
})();
