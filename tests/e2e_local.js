// Kiểm thử trình duyệt thật (Chrome headless) ở chế độ chỉ lưu trên máy. Chạy: node tests/e2e_local.js
// Cần: puppeteer-core (npm i puppeteer-core) và Chrome (CHROME=/đường/dẫn nếu khác mặc định).
const puppeteer = require('puppeteer-core'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), CHROME = process.env.CHROME || '/usr/bin/google-chrome';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.txt': 'text/plain' };
let pass = 0, fail = 0; const failures = [];
const ok = (c, m) => { if (c) { pass++; console.log('PASS: ' + m); } else { fail++; failures.push(m); console.log('FAIL: ' + m); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const srv = http.createServer((q, s) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); s.end(); } else { s.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); s.end(d); } }); }).listen(0);
  const base = 'http://127.0.0.1:' + srv.address().port + '/index.html';
  const br = await puppeteer.launch({ executablePath: CHROME, args: ['--no-sandbox'], headless: 'new' });
  async function newPage(vp) {
    const ctx = await br.createBrowserContext(), page = await ctx.newPage(); await page.setViewport(vp || { width: 420, height: 900 });
    page.errs = []; page.reqs = [];
    page.on('pageerror', e => page.errs.push(String(e))); page.on('console', m => { if (m.type() === 'error') page.errs.push(m.text()); });
    page.on('request', r => page.reqs.push(r.url()));
    await page.evaluateOnNewDocument(() => { window.__off = 0; const n = Date.now; Date.now = () => n.call(Date) + window.__off; });
    return page;
  }
  const clickText = (page, text, sel) => page.evaluate((t, s) => { const b = [...document.querySelectorAll(s || 'button')].find(x => x.textContent.trim().startsWith(t) && !x.disabled); if (!b) return false; b.click(); return true; }, text, sel);
  const text = page => page.evaluate(() => document.getElementById('view').innerText);
  const recs = page => page.evaluate(() => JSON.parse(localStorage.getItem('aib.v4') || '{}').records || []);
  const go = async (page, name) => { await page.evaluate(n => { AIB.app.go(n); }, name); await sleep(150); };

  let page = await newPage();
  await page.goto(base); await sleep(300);
  ok((await text(page)).includes('Chào mừng'), 'W1 màn chào hiện khi chưa có hồ sơ');
  ok(!(await text(page)).includes('Mã lớp'), 'W2 chưa duyệt nghiên cứu: không hiện ô nhập mã lớp (APPROVED_FOR_STUDENTS=false)');
  await clickText(page, 'Bắt đầu'); await sleep(300);
  ok((await text(page)).includes('Việc hôm nay'), 'H1 vào trang Hôm nay sau khi bắt đầu');
  ok((await page.evaluate(() => JSON.parse(localStorage.getItem('aib.v4')).profile.mode)) === 'local', 'H2 chế độ local');

  // Check-in
  await go(page, 'checkin');
  await clickText(page, 'Lo lắng');
  await page.evaluate(() => { const r = document.getElementById('lv'); r.value = 9; r.dispatchEvent(new Event('input')); });
  await clickText(page, 'Có, đang muốn hỏi ngay'); await clickText(page, 'Lưu check-in'); await sleep(200);
  let t = await text(page); let R = await recs(page);
  ok(R.length === 1 && R[0].type === 'checkin' && R[0].data.emotion === 'anxious' && R[0].data.intensity === 9 && R[0].data.urge === 'yes', 'C1 check-in lưu đúng emotion/intensity/urge');
  ok(t.includes('Bạn vừa gọi tên') && t.includes('Nói chuyện với một người thật'), 'C2 phản hồi giáo dục + thẻ hỗ trợ khi cảm xúc mạnh');
  ok(R[0].sync === 'local', 'C3 trạng thái đồng bộ = local');
  await clickText(page, 'Lưu check-in'); await sleep(100); R = await recs(page);
  ok(R.length === 1, 'C4 bấm lưu lần hai không tạo bản ghi trùng');

  // Dừng 90 giây
  await go(page, 'pause'); await clickText(page, 'Bắt đầu 90 giây'); await sleep(500);
  await page.evaluate(() => { window.__off = 45000; }); await sleep(600);
  const d45 = +(await page.$eval('.dig', e => e.textContent)); ok(d45 >= 44 && d45 <= 46, 'P1 đồng hồ tính theo thời gian thực (45 giây -> còn ' + d45 + ')');
  await clickText(page, 'Dừng lại'); await sleep(150);
  ok((await recs(page)).filter(r => r.type === 'pause').length === 0, 'P2 dừng giữa chừng: không ghi nhận hoàn thành');
  await page.evaluate(() => { window.__off = 0; }); await clickText(page, 'Bắt đầu 90 giây'); await sleep(300);
  await page.evaluate(() => { window.__off = 91000; }); await sleep(600);
  ok((await text(page)).includes('Bạn đã hoàn thành 90 giây'), 'P3 hết 90 giây: hiện phần suy ngẫm');
  await page.evaluate(() => { const r = document.getElementById('after'); r.value = 4; r.dispatchEvent(new Event('input')); });
  await clickText(page, 'Mình muốn nói chuyện với một người thật'); await clickText(page, 'Lưu'); await sleep(200);
  const pz = (await recs(page)).find(r => r.type === 'pause');
  ok(pz && pz.data.kind === 'breath90' && pz.data.secs === 90 && pz.data.after === 4 && pz.data.next === 'talk_person', 'P4 lưu pause: secs=90, after=4, next=talk_person');
  await clickText(page, 'Lưu'); ok((await recs(page)).filter(r => r.type === 'pause').length === 1, 'P5 không lưu trùng');
  // hoạt động không màn hình
  await go(page, 'pause'); await clickText(page, 'Uống chậm một cốc nước'); await sleep(100);
  ok((await recs(page)).some(r => r.type === 'pause' && r.data.kind === 'aid' && r.data.aid === 'water'), 'P6 hoạt động không màn hình được ghi');

  // Đèn giao thông
  await go(page, 'lights'); await clickText(page, 'Số liệu cho bài thuyết trình', '.item'); await sleep(100);
  await clickText(page, 'Dùng làm gợi ý'); await sleep(200);
  t = await text(page); R = await recs(page);
  const sc = R.find(r => r.type === 'scenario');
  ok(sc && sc.data.id === 'S01' && sc.data.idx === 1 && sc.data.rating === 'green', 'L1 ghi tình huống S01 phương án 1 (xanh)');
  ok(t.includes('Vì sao?') && t.includes('Điều cần nhớ') && t.includes('Tất cả các cách xử lý'), 'L2 hiện giải thích, bài học và mọi phương án');
  await clickText(page, 'Đưa thẳng vào bài'); await sleep(100);
  ok((await recs(page)).filter(r => r.type === 'scenario').length === 1, 'L3 không trả lời lại tình huống đã làm');
  const nScen = await page.evaluate(() => AIB.SCENARIOS.length);
  ok(nScen === 12, 'L4 có 12 tình huống; mỗi chủ đề 2 tình huống: ' + JSON.stringify(await page.evaluate(() => { const c = {}; AIB.SCENARIOS.forEach(s => c[s.theme] = (c[s.theme] || 0) + 1); return c; })));
  ok(await page.evaluate(() => AIB.SCENARIOS.every(s => s.o.length === 3 && s.o.some(o => o.r === 'green') && s.explain && s.lesson && s.q && s.text)), 'L5 mỗi tình huống đủ mô tả, câu hỏi, 3 phương án, giải thích, bài học');

  // Chương trình 4 tuần
  await go(page, 'program'); t = await text(page);
  ok(['Nhận biết', 'Làm chủ', 'Trách nhiệm', 'Cân bằng'].every(x => t.includes(x)), 'M1 đủ 4 tuần Nhận biết/Làm chủ/Trách nhiệm/Cân bằng');
  ok(t.includes('Check-in: 1/3') || t.includes('Số lần check-in: 1/3'), 'M2 nhiệm vụ W1M1 tự đếm 1/3');
  ok(await page.evaluate(() => [...document.querySelectorAll('button')].find(b => b.textContent === 'Hoàn thành nhiệm vụ').disabled), 'M3 chưa đủ điều kiện: nút hoàn thành bị khoá');
  for (let i = 0; i < 2; i++) { await go(page, 'checkin'); await clickText(page, 'Bình tĩnh'); await clickText(page, 'Lưu check-in'); await sleep(100); }
  await go(page, 'program');
  const enabled = await page.evaluate(() => { const b = document.querySelector('.mission .row .btn:not(.alt)'); return b && !b.disabled; });
  ok(enabled, 'M4 đủ 3 check-in: nút hoàn thành mở');
  await page.evaluate(() => { document.querySelector('.mission .row .btn:not(.alt)').click(); }); await sleep(200);
  ok((await recs(page)).some(r => r.type === 'mission' && r.data.code === 'W1M1'), 'M5 ghi nhiệm vụ W1M1 hoàn thành');
  ok((await text(page)).includes('Gọi tên cảm xúc là bước đầu'), 'M6 hiện phản hồi giáo dục sau khi hoàn thành');
  // tiêu chí thủ công
  await page.evaluate(() => { const c = document.querySelector('#W1M2-0'); c.click(); }); await sleep(100);
  ok(await page.evaluate(() => JSON.parse(localStorage.getItem('aib.v4')).ticks.W1M2[0] === true), 'M7 tick tiêu chí thủ công được lưu');

  // Nhật ký
  await go(page, 'journal'); await page.type('#jt', 'Hôm nay mình thấy khá lo, BÍ_MẬT_123'); await clickText(page, 'Lưu'); await sleep(250);
  ok((await text(page)).includes('BÍ_MẬT_123'), 'J1 mục nhật ký hiện trong lịch sử');
  await clickText(page, 'Sửa'); await page.evaluate(() => { const t = document.querySelector('.entry textarea'); t.value = 'Đã sửa BÍ_MẬT_123'; }); await clickText(page, 'Lưu sửa'); await sleep(250);
  ok((await text(page)).includes('Đã sửa') && (await text(page)).includes('đã sửa'), 'J2 sửa được mục nhật ký');
  ok(!(await recs(page)).some(r => JSON.stringify(r).includes('BÍ_MẬT')) && !(await page.evaluate(() => AIB.store.csv())).includes('BÍ_MẬT'), 'J3 nhật ký không nằm trong bản ghi hoạt động và không có trong CSV');
  // khoá
  await page.evaluate(async () => { window.__p = await AIB.journal.enableLock('mat-khau-1'); }); await sleep(150);
  ok(await page.evaluate(() => window.__p === true), 'J4 bật khoá nhật ký');
  const raw = await page.evaluate(() => localStorage.getItem('aib.journal.v1'));
  ok(!raw.includes('BÍ_MẬT') && JSON.parse(raw).enc === true, 'J5 nhật ký đã mã hoá trong localStorage (không có bản rõ)');
  await page.reload(); await sleep(400); await go(page, 'journal'); await sleep(150);
  ok((await text(page)).includes('Nhật ký đang khoá') && !(await text(page)).includes('BÍ_MẬT'), 'J6 sau khi tải lại, nhật ký bị khoá, không lộ nội dung');
  const bad = await page.evaluate(() => AIB.journal.unlock('sai-mat-khau')); ok(bad === false, 'J7 sai cụm mật khẩu bị từ chối');
  const good = await page.evaluate(() => AIB.journal.unlock('mat-khau-1')); ok(good === true && await page.evaluate(() => AIB.journal.list()[0].text.includes('BÍ_MẬT')), 'J8 đúng cụm mật khẩu: mở được và nội dung nguyên vẹn');
  await page.evaluate(async () => { await AIB.journal.disableLock(); }); ok(!JSON.parse(await page.evaluate(() => localStorage.getItem('aib.journal.v1'))).enc, 'J9 bỏ khoá hoạt động');
  await page.evaluate(async () => { const id = AIB.journal.list()[0].id; await AIB.journal.remove(id); }); ok(await page.evaluate(() => AIB.journal.count()) === 0, 'J10 xoá được mục nhật ký');

  // Khảo sát
  await go(page, 'survey'); await clickText(page, 'Làm khảo sát'); await sleep(100);
  await clickText(page, 'Gửi khảo sát'); ok((await text(page)).includes('Còn câu chưa trả lời'), 'Q1 chưa trả lời đủ: báo lỗi, không lưu');
  await page.evaluate(() => { AIB.SURVEY_ITEMS.forEach((it, i) => { document.querySelector('input[name=' + it.c + '][value="' + (1 + i % 5) + '"]').click(); }); });
  await clickText(page, 'Gửi khảo sát'); await sleep(200);
  const sv = (await recs(page)).find(r => r.type === 'survey');
  ok(sv && sv.data.wave === 'pre' && Object.keys(sv.data.answers).length === 15 && sv.sync === 'local', 'Q2 lưu khảo sát pre đủ 15 câu, chế độ local');
  t = await text(page); ok(t.includes('Không sửa được'), 'Q3 sau khi gửi không sửa được');
  ok(t.includes('Mở từ tuần 2'), 'Q4 đợt giữa chưa mở ở tuần 1');

  // Tiến độ
  await go(page, 'progress'); t = await text(page);
  ok(t.includes('Không có bảng xếp hạng') && t.includes('Cách đọc các số này') && t.includes('Điểm cao không có nghĩa'), 'G1 trang tiến độ có cảnh báo cách đọc, không xếp hạng');
  ok(!/điểm\s*\d+|bảng xếp hạng:|top \d/i.test(t.replace('Không có bảng xếp hạng', '')), 'G2 không có điểm số kiểu trò chơi');

  // CSV
  const csv = await page.evaluate(() => AIB.store.csv());
  ok(csv.charCodeAt(0) === 0xFEFF && csv.split('\n').length === 1 + (await recs(page)).length, 'V1 CSV có BOM và một dòng cho mỗi bản ghi');
  ok(!csv.includes('"=') , 'V2 CSV không có ô bắt đầu bằng công thức');

  // Điều hướng + tràn ngang trên điện thoại
  for (const n of ['home', 'checkin', 'pause', 'lights', 'program', 'journal', 'progress', 'settings', 'survey', 'prompt', 'connect']) {
    await go(page, n); const o = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); if (o > 1) ok(false, 'R-' + n + ' tràn ngang ' + o + 'px');
  } ok(true, 'R1 11 màn hình không tràn ngang ở 420px');
  await page.setViewport({ width: 360, height: 780 }); for (const n of ['progress', 'program', 'survey']) { await go(page, n); const o = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); ok(o <= 1, 'R2 ' + n + ' không tràn ngang ở 360px'); }
  ok(page.reqs.every(u => u.startsWith('http://127.0.0.1') || u.startsWith('data:')), 'N1 không có yêu cầu mạng ra ngoài (không còn Google Fonts): ' + [...new Set(page.reqs.filter(u => !u.startsWith('http://127.0.0.1') && !u.startsWith('data:')))].join(','));
  ok(page.errs.length === 0, 'E0 không có lỗi JS/console: ' + page.errs.join(' | '));
  await page.screenshot({ path: process.env.SHOT_DIR ? process.env.SHOT_DIR + '/progress.png' : '/tmp/progress.png', fullPage: true });

  // Xoá dữ liệu
  await go(page, 'settings'); await page.evaluate(() => { [...document.querySelectorAll('button')].find(b => b.textContent.startsWith('Xoá dữ liệu và thoát')).click(); }); await sleep(150);
  await page.evaluate(() => { [...document.querySelectorAll('dialog button')].find(b => b.textContent === 'Xoá').click(); }); await sleep(500);
  ok(await page.evaluate(() => ['aib.v4', 'aib.journal.v1', 'aib.v3', 'aibalance.static.v1'].every(k => localStorage.getItem(k) == null)), 'X1 xoá dữ liệu: sạch mọi khoá localStorage');
  ok((await text(page)).includes('Chào mừng'), 'X2 sau khi xoá quay về màn chào');

  // Nâng cấp từ bản cũ: dữ liệu GitHub Pages cũ (aibalance.static.v1)
  const p2 = await newPage(); await p2.goto(base); await p2.evaluate(() => { localStorage.setItem('aibalance.static.v1', JSON.stringify({ points: 20, checkins: { '2026-12-10': { emotion: 'lo-lang', level: 4, note: 'ghi chú cũ', at: Date.parse('2026-12-10T08:00:00Z') } }, pauses: 0, lights: {}, missions: {}, journal: [{ id: 1, at: Date.parse('2026-12-11T09:00:00Z'), text: 'nhật ký cũ của tôi' }] })); });
  await p2.reload(); await sleep(500); ok((await text(p2)).includes('Việc hôm nay'), 'U1 có dữ liệu bản cũ: vào thẳng trang Hôm nay, không mất dữ liệu');
  const ur = await recs(p2); ok(ur.length === 1 && ur[0].data.emotion === 'anxious' && ur[0].data.intensity === 8 && ur[0].imported === true, 'U2 check-in cũ được nhập (lo-lang -> anxious, mức 4 -> 8)');
  await go(p2, 'journal'); await sleep(200);
  ok(await p2.evaluate(() => AIB.journal.list().some(e => e.text === 'nhật ký cũ của tôi') && AIB.journal.list().some(e => e.text === 'ghi chú cũ')), 'U3 nhật ký và ghi chú cũ được nhập vào nhật ký riêng');
  ok(p2.errs.length === 0, 'U4 không lỗi JS khi nhập: ' + p2.errs.join('|'));
  // Nâng cấp từ app cloud giai đoạn 2 (aib.v3)
  const p3 = await newPage(); await p3.goto(base); await p3.evaluate(() => { localStorage.setItem('aib.v3', JSON.stringify({ profile: { mode: 'cloud', uid: 'u', pid: 'ABC234', cls: 'Lớp X', start: '2026-12-01T00:00:00Z', consent: { v: 'x', at: 'y' } }, records: [{ id: '11111111-1111-4111-8111-111111111111', type: 'checkin', at: '2026-12-02T00:00:00Z', week: 1, data: { emotion: 'sad', intensity: 3, cause: 'study' }, local: 'ghi chú riêng v3', sync: 'synced' }] })); });
  await p3.reload(); await sleep(500); const r3 = await p3.evaluate(() => JSON.parse(localStorage.getItem('aib.v4')));
  ok(r3 && r3.profile.mode === 'cloud' && r3.profile.pid === 'ABC234' && r3.records.length === 1 && r3.records[0].sync === 'synced' && !('local' in r3.records[0]), 'U5 hồ sơ cloud v2 được nâng cấp, giữ trạng thái đồng bộ, ghi chú tách khỏi bản ghi');
  ok(await p3.evaluate(() => AIB.journal.list().some(e => e.text === 'ghi chú riêng v3')), 'U6 ghi chú v2 chuyển vào nhật ký riêng');

  console.log('\nTỔNG: PASS ' + pass + ' / FAIL ' + fail); if (fail) console.log('Thất bại: ' + failures.join('; '));
  await br.close(); srv.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
