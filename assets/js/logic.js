// Logic thuần (không đụng DOM, không đụng mạng) để kiểm thử được bằng Node. Dùng cả trong trình duyệt (AIB.logic) và trong test (require).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(function () { return root.AIB; });
  else { root.AIB = root.AIB || {}; root.AIB.logic = factory(function () { return root.AIB; }); }
})(typeof window !== 'undefined' ? window : globalThis, function (C) {
  const DAY = 864e5, TOTAL_PAUSE = 90;

  // Tuần chương trình (1–4) tính từ ngày bắt đầu; ngoài 4 tuần vẫn giữ ở tuần 4.
  function weekOf(startIso, now) {
    const t0 = new Date(startIso).getTime(), t = (now == null ? Date.now() : now);
    if (isNaN(t0)) return 1;
    return Math.min(4, Math.max(1, Math.floor((t - t0) / (7 * DAY)) + 1));
  }

  // ===== Trạm 90 giây: tính theo đồng hồ hệ thống nên đúng cả khi tab bị ngủ hoặc trình duyệt làm chậm timer =====
  function pauseState(t0, now) {
    const elapsed = Math.max(0, Math.floor((now - t0) / 1000)), left = Math.max(0, TOTAL_PAUSE - elapsed);
    const phases = [['in', 'Hít vào'], ['hold', 'Giữ nhẹ'], ['out', 'Thở ra'], ['rest', 'Nghỉ']];
    const p = phases[Math.floor((elapsed % 16) / 4)], inPhase = 4 - (elapsed % 4);
    return { elapsed: Math.min(elapsed, TOTAL_PAUSE), left, done: left === 0, phase: p[0], label: p[1], phaseLeft: inPhase };
  }

  // ===== Check-in: phản hồi theo luật =====
  const isNeg = id => { const e = C().EMOTIONS.find(x => x.id === id); return !!e && e.tone === 'neg'; };
  function checkinFeedback(d) {
    const A = C(), tips = [A.CHECKIN_TIPS[d.emotion]];
    if (d.urge && A.AI_URGE_TIPS[d.urge]) tips.push(A.AI_URGE_TIPS[d.urge]);
    const strong = isNeg(d.emotion) && d.intensity >= 8;
    return { tips: tips.filter(Boolean), strong: strong, suggestPause: isNeg(d.emotion) && d.intensity >= 6 };
  }
  // Xu hướng: so trung bình n check-in gần nhất với n check-in trước đó. Chỉ mô tả, không đánh giá tốt/xấu.
  function checkinTrend(records, n) {
    n = n || 5;
    const list = records.filter(r => r.type === 'checkin').sort((a, b) => new Date(b.at) - new Date(a.at));
    const avg = a => a.length ? Math.round(a.reduce((s, r) => s + r.data.intensity, 0) / a.length * 10) / 10 : null;
    const cur = list.slice(0, n), prev = list.slice(n, 2 * n);
    const out = { total: list.length, recent: avg(cur), previous: avg(prev), nRecent: cur.length, nPrevious: prev.length, direction: null };
    if (out.recent != null && out.previous != null) out.direction = Math.abs(out.recent - out.previous) < 0.5 ? 'steady' : (out.recent > out.previous ? 'up' : 'down');
    const neg = cur.filter(r => isNeg(r.data.emotion)).length;
    out.negShare = cur.length ? neg / cur.length : null;
    return out;
  }
  // Hiệu quả cá nhân của Trạm 90 giây: chỉ lấy các lần có cả mức trước (check-in gần nhất trong 30 phút trước) và mức sau.
  function pauseEffect(records) {
    const chk = records.filter(r => r.type === 'checkin').map(r => ({ t: +new Date(r.at), v: r.data.intensity }));
    const rows = [];
    records.filter(r => r.type === 'pause' && r.data.kind === 'breath90' && r.data.after != null).forEach(r => {
      const t = +new Date(r.at), prior = chk.filter(c => c.t <= t && t - c.t <= 30 * 60000).sort((a, b) => b.t - a.t)[0];
      if (prior) rows.push({ before: prior.v, after: r.data.after });
    });
    return { n: rows.length, lower: rows.filter(x => x.after < x.before).length, same: rows.filter(x => x.after === x.before).length, higher: rows.filter(x => x.after > x.before).length };
  }

  // ===== Nhiệm vụ =====
  function mission(code) { for (const w of C().WEEKS) for (const m of w.missions) if (m.code === code) return m; return null; }
  function autoCount(a, records) {
    if (!a) return 0;
    const scn = C().SCENARIOS;
    if (a.t === 'survey') return records.filter(r => r.type === 'survey' && r.data.wave === a.wave).length;
    return records.filter(r => {
      if (r.type !== a.t) return false;
      if (a.withUrge && !r.data.urge) return false;
      if (a.kind && r.data.kind !== a.kind) return false;
      if (a.theme) { const s = scn.find(x => x.id === r.data.id); if (!s || s.theme !== a.theme) return false; }
      return true;
    }).length;
  }
  // ticks: mảng boolean đã tự xác nhận cho tiêu chí thủ công.
  function missionStatus(m, records, ticks) {
    const done = records.some(r => r.type === 'mission' && r.data.code === m.code);
    const n = autoCount(m.auto, records), need = m.auto ? m.auto.n : 0;
    const manual = (m.manual || []).map((_, i) => !!(ticks && ticks[i]));
    const autoOk = !m.auto || n >= need, manualOk = manual.every(Boolean);
    return { done, autoCount: Math.min(n, need), autoNeed: need, autoOk, manual, manualOk, canComplete: !done && autoOk && manualOk };
  }
  function weekProgress(w, records) {
    const total = w.missions.length, done = w.missions.filter(m => records.some(r => r.type === 'mission' && r.data.code === m.code)).length;
    return { done, total, pct: total ? Math.round(done / total * 100) : 0 };
  }
  // Gợi ý việc hôm nay: không ép, chỉ chọn việc dễ làm tiếp theo.
  function todaySuggestion(records, week, now) {
    const t = now == null ? new Date() : new Date(now), key = d => new Date(d).toDateString();
    const todays = records.filter(r => key(r.at) === t.toDateString());
    const hasCheckin = todays.some(r => r.type === 'checkin');
    const W = C().WEEKS[week - 1];
    const next = W.missions.find(m => !records.some(r => r.type === 'mission' && r.data.code === m.code));
    return { hasCheckin, nextMission: next || null, todayCount: todays.length };
  }

  // ===== Kịch bản =====
  function scenarioStats(records) {
    const mine = records.filter(r => r.type === 'scenario'), out = { n: mine.length, green: 0, yellow: 0, red: 0, byTheme: {} };
    const scn = C().SCENARIOS;
    mine.forEach(r => {
      out[r.data.rating] = (out[r.data.rating] || 0) + 1;
      const s = scn.find(x => x.id === r.data.id); if (s) out.byTheme[s.theme] = (out.byTheme[s.theme] || 0) + 1;
    });
    return out;
  }

  // ===== Khảo sát =====
  function surveyGroupMeans(answers) {
    const g = {}, k = {};
    C().SURVEY_ITEMS.forEach(it => {
      const v = answers[it.c]; if (v == null) return;
      const grp = it.c.slice(0, 2); (g[grp] = g[grp] || []).push(v);
    });
    const out = {}; Object.keys(g).forEach(x => out[x] = Math.round(g[x].reduce((a, b) => a + b, 0) / g[x].length * 10) / 10);
    return out;
  }
  function surveyComplete(answers) { return C().SURVEY_ITEMS.every(it => Number.isInteger(answers[it.c]) && answers[it.c] >= 1 && answers[it.c] <= 5); }
  // Mô tả thay đổi giữa hai đợt, theo từng nhóm; tách riêng câu nhận thức và câu hành vi tự báo cáo.
  function surveyChange(a, b) {
    const out = {}; ['nhận thức', 'hành vi'].forEach(kind => {
      C().SURVEY_ITEMS.filter(i => i.k === kind).forEach(it => {
        if (a[it.c] == null || b[it.c] == null) return;
        const g = it.c.slice(0, 2); out[g] = out[g] || {}; (out[g][kind] = out[g][kind] || []).push(b[it.c] - a[it.c]);
      });
    });
    Object.keys(out).forEach(g => Object.keys(out[g]).forEach(k => { const arr = out[g][k]; out[g][k] = Math.round(arr.reduce((s, x) => s + x, 0) / arr.length * 10) / 10; }));
    return out;
  }

  // ===== CSV của chính học sinh (không có nhật ký) =====
  const csvCell = v => { let s = v == null ? '' : String(v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  function ownCsv(profile, records) {
    const cols = ['time', 'week', 'type', 'emotion', 'intensity', 'cause', 'ai_urge', 'pause_kind', 'aid', 'pause_secs', 'intensity_after', 'pause_next', 'prompt_score', 'connect_who', 'scenario_id', 'choice_idx', 'choice_rating', 'mission_code', 'survey_wave', 'survey_answers'];
    const rows = [['participant', 'class'].concat(cols).map(csvCell).join(',')];
    records.slice().sort((a, b) => new Date(a.at) - new Date(b.at)).forEach(r => {
      const d = r.data, m = {
        time: r.at, week: r.week, type: r.type, emotion: d.emotion, intensity: d.intensity, cause: d.cause, ai_urge: d.urge, pause_kind: d.kind, aid: d.aid, pause_secs: d.secs, intensity_after: d.after, pause_next: d.next,
        prompt_score: d.score, connect_who: d.who, scenario_id: r.type === 'scenario' ? d.id : '', choice_idx: d.idx, choice_rating: d.rating, mission_code: r.type === 'mission' ? d.code : '',
        survey_wave: d.wave, survey_answers: d.answers ? JSON.stringify(d.answers) : ''
      };
      rows.push([profile.pid, profile.cls].concat(cols.map(c => m[c])).map(csvCell).join(','));
    });
    return '\uFEFF' + rows.join('\n');
  }

  // ===== Chuyển đổi bản ghi cục bộ <-> hàng của máy chủ =====
  function toRow(r) {
    const d = r.data || {}, row = { id: r.id, event_type: r.type, week: r.week, occurred_at: r.at };
    if (r.type === 'checkin') { row.emotion = d.emotion; row.intensity = d.intensity; row.cause = d.cause; if (d.urge) row.ai_urge = d.urge; }
    else if (r.type === 'pause') { row.pause_kind = d.kind; if (d.kind === 'aid') row.aid = d.aid; else { if (d.secs != null) row.pause_secs = d.secs; if (d.after != null) row.intensity_after = d.after; if (d.next) row.pause_next = d.next; } }
    else if (r.type === 'prompt') row.prompt_score = d.score;
    else if (r.type === 'connect') row.connect_who = d.who;
    else if (r.type === 'scenario') { row.scenario_id = d.id; row.choice_idx = d.idx; row.choice_rating = d.rating; }
    else if (r.type === 'mission') row.mission_code = d.code;
    return row;
  }
  function fromRow(x) {
    const d = {};
    if (x.event_type === 'checkin') { d.emotion = x.emotion; d.intensity = x.intensity; d.cause = x.cause; if (x.ai_urge) d.urge = x.ai_urge; }
    else if (x.event_type === 'pause') { d.kind = x.pause_kind; if (x.aid) d.aid = x.aid; if (x.pause_secs != null) d.secs = x.pause_secs; if (x.intensity_after != null) d.after = x.intensity_after; if (x.pause_next) d.next = x.pause_next; }
    else if (x.event_type === 'prompt') d.score = x.prompt_score;
    else if (x.event_type === 'connect') d.who = x.connect_who;
    else if (x.event_type === 'scenario') { d.id = x.scenario_id; d.idx = x.choice_idx; d.rating = x.choice_rating; }
    else if (x.event_type === 'mission') d.code = x.mission_code;
    return { id: x.id, type: x.event_type, at: x.occurred_at, week: x.week, data: d, sync: 'synced' };
  }
  function surveyRows(rec) {
    return Object.keys(rec.data.answers).map(c => ({ wave: rec.data.wave, item_code: c, value: rec.data.answers[c], instrument_version: rec.data.version || C().SURVEY_VERSION }));
  }
  function surveyFromRows(rows) {   // gom các hàng của máy chủ thành bản ghi theo đợt
    const by = {};
    rows.forEach(x => { const w = by[x.wave] = by[x.wave] || { id: 'svy-' + x.wave, type: 'survey', at: x.answered_at, week: 1, data: { wave: x.wave, answers: {}, version: x.instrument_version }, sync: 'synced' }; w.data.answers[x.item_code] = x.value; });
    return Object.keys(by).map(k => by[k]);
  }

  return { DAY, weekOf, pauseState, checkinFeedback, checkinTrend, pauseEffect, mission, autoCount, missionStatus, weekProgress, todaySuggestion, scenarioStats, surveyGroupMeans, surveyComplete, surveyChange, ownCsv, csvCell, toRow, fromRow, surveyRows, surveyFromRows, isNeg };
});
