window.AIB = window.AIB || {};
AIB.store = (function () {
  const KEY = 'aib.v3', DAY = 864e5, UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  let st = null;
  try { st = JSON.parse(localStorage.getItem(KEY)); } catch (e) { st = null; }
  function uuid() {
    if (crypto.randomUUID) return crypto.randomUUID();
    const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    const x = [...b].map(v => v.toString(16).padStart(2, '0')).join('');
    return x.slice(0, 8) + '-' + x.slice(8, 12) + '-' + x.slice(12, 16) + '-' + x.slice(16, 20) + '-' + x.slice(20);
  }
  function rnd(n) { const a = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', b = new Uint8Array(n); crypto.getRandomValues(b); return [...b].map(x => a[x % a.length]).join(''); }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); return true; } catch (e) { return false; } }
  // Nâng cấp dữ liệu Giai đoạn 1: id ngắn -> UUID, thêm trạng thái đồng bộ. Không xoá hay đổi nội dung bản ghi.
  (function migrate() {
    if (!st || !st.profile) return; let ch = false;
    if (!st.profile.mode) { st.profile.mode = 'local'; ch = true; }
    (st.records || []).forEach(r => { if (!UUID.test(r.id)) { r.id = uuid(); ch = true; } if (!r.sync) { r.sync = 'local'; ch = true; } });
    if (ch) save();
  })();
  return {
    profile: () => st && st.profile,
    records: () => (st && st.records) || [],
    join(cls) { st = { profile: { mode: 'local', pid: rnd(6), cls: cls, start: new Date().toISOString(), consent: { v: AIB_CONFIG.CONSENT_VERSION, at: new Date().toISOString() } }, records: [] }; return save(); },
    // Tham gia qua máy chủ: giữ bản ghi cũ nếu có (nâng cấp từ chế độ cục bộ) và xếp hàng chờ gửi.
    joinCloud(info) {
      const old = st && st.records ? st.records : [], start = st && st.profile ? st.profile.start : new Date().toISOString();
      st = { profile: { mode: 'cloud', uid: info.uid, pid: info.public_code, cls: info.class_name, start: start, consent: { v: AIB_CONFIG.CONSENT_VERSION, at: new Date().toISOString() } },
        records: old.map(r => Object.assign({}, r, { sync: 'pending' })) };
      return save();
    },
    add(type, data, local) {
      if (!st) return false;
      st.records.unshift({ id: uuid(), type: type, at: new Date().toISOString(), week: this.week(), data: data || {}, local: local || '', sync: st.profile.mode === 'cloud' ? 'pending' : 'local' });
      const ok = save(); if (ok) window.dispatchEvent(new Event('aib:changed')); return ok;
    },
    // Gộp bản ghi tải về từ máy chủ: chỉ thêm id chưa có, không sửa bản ghi cục bộ (giữ nguyên ghi chú). Trả về số bản ghi mới.
    mergeRemote(rows) {
      if (!st || !st.profile || st.profile.mode !== 'cloud') return 0;
      const have = new Set(st.records.map(r => r.id)), add = rows.filter(r => UUID.test(r.id) && !have.has(r.id));
      if (!add.length) return 0;
      st.records = st.records.concat(add).sort((a, b) => new Date(b.at) - new Date(a.at));
      if (save()) window.dispatchEvent(new Event('aib:restored'));
      return add.length;
    },
    pending: () => ((st && st.records) || []).filter(r => r.sync === 'pending'),
    mark(ids, state) { const s = new Set(ids); st.records.forEach(r => { if (s.has(r.id)) r.sync = state; }); return save(); },
    week() { if (!st) return 1; return Math.min(4, Math.max(1, Math.floor((Date.now() - new Date(st.profile.start)) / (7 * DAY)) + 1)); },
    count(type, week) { return this.records().filter(r => r.type === type && (!week || r.week === week)).length; },
    exportCsv() {
      const q = v => '"' + String(v).replace(/"/g, '""') + '"', p = st.profile;
      const rows = ['pid,class,time,week,type,detail'];
      this.records().forEach(r => rows.push([p.pid, p.cls, r.at, r.week, r.type, JSON.stringify(r.data)].map(q).join(',')));
      return '\uFEFF' + rows.join('\n'); // không xuất ghi chú cục bộ
    },
    clear() { st = null; try { localStorage.removeItem(KEY); } catch (e) { } }
  };
})();
