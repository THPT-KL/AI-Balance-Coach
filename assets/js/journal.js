window.AIB = window.AIB || {};
// Nhật ký riêng: chỉ ở trình duyệt, KHÔNG bao giờ đưa vào đồng bộ hay xuất CSV nghiên cứu.
// Tuỳ chọn khoá bằng cụm mật khẩu: PBKDF2-SHA256 (250.000 vòng) + AES-GCM 256. Quên cụm mật khẩu thì không lấy lại được nội dung.
AIB.journal = (function () {
  const KEY = 'aib.journal.v1', IMPORT = 'aib.journal.import', ITER = 250000, MAX_ENTRIES = 500, MAX_LEN = 2000;
  const te = new TextEncoder(), td = new TextDecoder();
  let blob = null, entries = [], key = null, loaded = false;
  const b64 = u8 => btoa(String.fromCharCode.apply(null, u8)), unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const uid = () => AIB.store ? AIB.store.uuid() : String(Date.now() + Math.random());
  function readBlob() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } }
  async function deriveKey(pass, salt) {
    const base = await crypto.subtle.importKey('raw', te.encode(pass), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt, iterations: ITER, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function persist() {
    let out;
    if (blob && blob.enc) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, te.encode(JSON.stringify(entries))));
      out = { v: 1, enc: true, iter: ITER, salt: blob.salt, iv: b64(iv), ct: b64(ct) };
    } else out = { v: 1, enc: false, entries: entries };
    try { localStorage.setItem(KEY, JSON.stringify(out)); blob = out; return true; } catch (e) { return false; }
  }
  function takeImports() {   // mục nhật ký từ bản cũ (chỉ khi nhật ký chưa khoá)
    if (blob && blob.enc) return false;
    let q; try { q = JSON.parse(localStorage.getItem(IMPORT) || '[]'); } catch (e) { q = []; }
    if (!q.length) return false;
    const have = new Set(entries.map(e => e.id));
    q.forEach(e => { if (e && e.text && !have.has(e.id)) entries.push({ id: e.id || uid(), at: e.at, text: String(e.text).slice(0, MAX_LEN), src: e.src }); });
    entries.sort((a, b) => new Date(b.at) - new Date(a.at)); entries.length = Math.min(entries.length, MAX_ENTRIES);
    try { localStorage.removeItem(IMPORT); } catch (e) { }
    return true;
  }
  async function init() {
    blob = readBlob(); loaded = true;
    if (blob && !blob.enc) entries = (blob.entries || []).slice();
    if (!blob || !blob.enc) { if (takeImports()) { blob = blob || { v: 1, enc: false }; await persist(); } }
  }
  const api = {
    init,
    isEncrypted: () => !!(blob && blob.enc),
    isLocked: () => !!(blob && blob.enc && !key),
    list: () => entries.slice().sort((a, b) => new Date(b.at) - new Date(a.at)),
    count: () => entries.length,
    countSince: iso => entries.filter(e => new Date(e.at) >= new Date(iso)).length,
    async add(text) {
      text = String(text || '').trim().slice(0, MAX_LEN); if (!text || api.isLocked() || entries.length >= MAX_ENTRIES) return null;
      const e = { id: uid(), at: new Date().toISOString(), text: text }; entries.unshift(e);
      if (!await persist()) { entries.shift(); return null; } return e;
    },
    async update(id, text) {
      text = String(text || '').trim().slice(0, MAX_LEN); const e = entries.find(x => x.id === id); if (!e || !text || api.isLocked()) return false;
      const old = e.text, oldEd = e.edited; e.text = text; e.edited = new Date().toISOString();
      if (!await persist()) { e.text = old; e.edited = oldEd; return false; } return true;
    },
    async remove(id) {
      if (api.isLocked()) return false; const i = entries.findIndex(x => x.id === id); if (i < 0) return false;
      const [e] = entries.splice(i, 1); if (!await persist()) { entries.splice(i, 0, e); return false; } return true;
    },
    async enableLock(pass) {
      if (!pass || pass.length < 6 || api.isLocked() || api.isEncrypted()) return false;
      const salt = crypto.getRandomValues(new Uint8Array(16)); key = await deriveKey(pass, salt);
      blob = { v: 1, enc: true, salt: b64(salt) }; return persist();
    },
    async unlock(pass) {
      const b = readBlob(); if (!b || !b.enc) return true;
      try {
        const k = await deriveKey(pass, unb64(b.salt));
        const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(b.iv) }, k, unb64(b.ct));
        entries = JSON.parse(td.decode(plain)); key = k; blob = b; return true;
      } catch (e) { return false; }   // sai cụm mật khẩu: AES-GCM báo lỗi xác thực
    },
    async disableLock() { if (!api.isEncrypted() || api.isLocked()) return false; blob = { v: 1, enc: false }; key = null; return persist(); },
    lockNow() { if (api.isEncrypted()) { entries = []; key = null; } },
    // Quên cụm mật khẩu: chỉ còn cách xoá toàn bộ nhật ký.
    reset() { entries = []; key = null; blob = null; try { localStorage.removeItem(KEY); } catch (e) { } },
    text() { return api.list().map(e => new Date(e.at).toLocaleString('vi-VN') + '\n' + e.text).join('\n\n----\n\n'); }
  };
  return api;
})();
