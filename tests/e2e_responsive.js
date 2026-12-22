// Chụp ảnh và kiểm tra bố cục mọi màn hình ở nhiều cỡ viewport (Chrome headless, trình giả lập; KHÔNG phải thiết bị thật).
// Chạy: OUT=/đường/dẫn/ảnh [VP=375x667,1366x768] [CHECK=1] node tests/e2e_responsive.js
const puppeteer = require('puppeteer-core'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), CHROME = process.env.CHROME || '/usr/bin/google-chrome', OUT = process.env.OUT || '/tmp/shots';
const VPS = (process.env.VP || '320x568,375x667,390x844,430x932,768x1024,1024x768,1366x768,1920x1080').split(',').map(s => s.split('x').map(Number));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0; const bad = [];
const ok = (c, m) => { if (c) pass++; else { fail++; bad.push(m); console.log('FAIL: ' + m); } };
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = http.createServer((q, s) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); s.end(); } else { s.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); s.end(d); } }); }).listen(0);
  const base = 'http://127.0.0.1:' + srv.address().port + '/index.html';
  const br = await puppeteer.launch({ executablePath: CHROME, args: ['--no-sandbox'], headless: 'new' });
  const click = (p, t, sel) => p.evaluate((t, s) => { const b = [...document.querySelectorAll(s || '#view button')].find(x => x.textContent.trim().startsWith(t) && !x.disabled); if (b) b.click(); return !!b; }, t, sel);
  async function seed(p) {
    await p.evaluate(() => { [...document.querySelectorAll('button')].find(b => b.textContent.startsWith('Bắt đầu')).click(); }); await sleep(300);
    await p.evaluate(async () => {
      const S = AIB.store, E = ['anxious', 'calm', 'stressed', 'happy', 'sad', 'tired'];
      E.forEach((e, i) => S.add('checkin', { emotion: e, intensity: 3 + i, cause: 'study', urge: i % 2 ? 'yes' : 'no' }));
      S.add('pause', { kind: 'breath90', secs: 90, after: 3, next: 'talk_person' }); S.add('pause', { kind: 'aid', aid: 'water' });
      S.add('scenario', { id: 'S01', idx: 1, rating: 'green' }); S.add('scenario', { id: 'S07', idx: 0, rating: 'red' }); S.add('scenario', { id: 'S11', idx: 2, rating: 'yellow' });
      S.add('mission', { code: 'W1M1' }); S.add('connect', { who: 'friend' }); S.add('prompt', { score: 3 });
      const a = {}; AIB.SURVEY_ITEMS.forEach((it, i) => { a[it.c] = 1 + i % 5; }); S.add('survey', { wave: 'pre', answers: a, version: 'draft-1' });
      await AIB.journal.add('Hôm nay mình thấy khá căng thẳng vì bài kiểm tra, nhưng sau khi dừng 90 giây thì dễ chịu hơn.'); await AIB.journal.add('Mình tự đặt quy tắc: tự làm 10 phút rồi mới hỏi AI.');
    });
  }
  // Các trạng thái cần chụp: [tên, hàm chuẩn bị]
  const STATES = [
    ['home', p => p.evaluate(() => AIB.app.go('home'))],
    ['checkin', p => p.evaluate(() => AIB.app.go('checkin'))],
    ['checkin-done', async p => { await p.evaluate(() => AIB.app.go('checkin')); await click(p, 'Lo lắng'); await click(p, 'Có, đang'); await click(p, 'Lưu check-in'); }],
    ['pause', p => p.evaluate(() => AIB.app.go('pause'))],
    ['pause-running', async p => { await p.evaluate(() => AIB.app.go('pause')); await click(p, 'Bắt đầu 90'); }],
    ['pause-done', async p => { await p.evaluate(() => { window.__off = 0; AIB.app.go('pause'); }); await click(p, 'Bắt đầu 90'); await sleep(300); await p.evaluate(() => { window.__off = 91000; }); await sleep(600); }],
    ['lights', p => p.evaluate(() => AIB.app.go('lights'))],
    ['lights-open', async p => { await p.evaluate(() => AIB.app.go('lights')); await click(p, 'Nội dung', '#view .item'); await p.evaluate(() => { [...document.querySelectorAll('#view .item')].find(b => b.textContent.includes('Lời khuyên') || true).click(); }); }],
    ['lights-done', async p => { await p.evaluate(() => AIB.app.go('lights')); await p.evaluate(() => { [...document.querySelectorAll('#view .item')].find(b => b.textContent.includes('Số liệu cho bài thuyết trình')).click(); }); }],
    ['prompt', async p => { await p.evaluate(() => AIB.app.go('prompt')); await p.type('#pt', 'Hãy đóng vai gia sư toán, giải thích bất đẳng thức Cauchy cho học sinh lớp 10 bằng 3 ý ngắn gọn kèm ví dụ và nêu nguồn để tôi kiểm chứng lại.'); await click(p, 'Phân tích'); }],
    ['connect', p => p.evaluate(() => AIB.app.go('connect'))],
    ['program', p => p.evaluate(() => AIB.app.go('program'))],
    ['journal', p => p.evaluate(() => AIB.app.go('journal'))],
    ['progress', p => p.evaluate(() => AIB.app.go('progress'))],
    ['survey', p => p.evaluate(() => AIB.app.go('survey'))],
    ['survey-form', async p => { await p.evaluate(() => AIB.app.go('survey')); await p.evaluate(() => { AIB.store.add; }); await click(p, 'Làm khảo sát'); }],
    ['settings', p => p.evaluate(() => AIB.app.go('settings'))],
    ['dialog', async p => { await p.evaluate(() => AIB.app.go('settings')); await click(p, 'Xoá dữ liệu và thoát'); }]
  ];
  const consoleErrs = [];
  for (const [w, h] of VPS) {
    const ctx = await br.createBrowserContext(), p = await ctx.newPage(); await p.setViewport({ width: w, height: h, deviceScaleFactor: 1, isMobile: w < 768, hasTouch: w < 768 });
    p.on('pageerror', e => consoleErrs.push(w + ': ' + e)); p.on('console', m => { if (m.type() === 'error') consoleErrs.push(w + ': ' + m.text()); });
    await p.evaluateOnNewDocument(() => { window.__off = 0; const n = Date.now; Date.now = () => n.call(Date) + window.__off; });
    await p.goto(base); await sleep(400);
    await p.screenshot({ path: `${OUT}/${w}x${h}-welcome.png`, fullPage: true });
    if (process.env.CHECK) { const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(o <= 1, `${w}x${h} welcome không tràn ngang (${o}px)`); }
    await seed(p); await sleep(200);
    for (const [name, prep] of STATES) {
      await p.evaluate(() => { document.querySelectorAll('dialog').forEach(d => d.close()); }); await prep(p); await sleep(350);
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.screenshot({ path: `${OUT}/${w}x${h}-${name}.png`, fullPage: false });
      await p.screenshot({ path: `${OUT}/${w}x${h}-${name}-full.png`, fullPage: true });
      if (!process.env.CHECK) continue;
      const m = await p.evaluate(() => {
        const vw = innerWidth, res = { overflow: document.documentElement.scrollWidth - vw, wide: [], small: [], cutoff: null, coverByNav: null };
        const vis = e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
        document.querySelectorAll('body *').forEach(e => { if (!vis(e) || e.closest('svg') || e.closest('dialog')) return; const r = e.getBoundingClientRect(); if (r.right > vw + 1 && !e.closest('.tabs') && getComputedStyle(e).position !== 'fixed' && res.wide.length < 3) res.wide.push(e.tagName + '.' + e.className + ' ' + Math.round(r.right)); });
        document.querySelectorAll('button,input,select,textarea,summary,a[href]').forEach(e => { if (!vis(e) || e.type === 'hidden') return; if (e.type === 'radio' || e.type === 'checkbox') e = e.closest('label') || e; const r = e.getBoundingClientRect(); if (r.height < 40 && !e.classList.contains('link') && !e.classList.contains('skip') && res.small.length < 4) res.small.push((e.textContent || e.type || e.tagName).trim().slice(0, 20) + ' h=' + Math.round(r.height)); });
        // Nội dung cuối trang có bị thanh điều hướng dưới che không (cuộn hết cỡ rồi so vị trí)
        window.scrollTo(0, document.documentElement.scrollHeight); const nav = document.querySelector('.tabs .bar'), last = [...document.querySelectorAll('#view > *, .foot > *')].filter(vis).pop();
        if (nav && vis(nav) && last) { const nr = nav.getBoundingClientRect(), lr = last.getBoundingClientRect(); res.coverByNav = lr.bottom > nr.top + 1 ? Math.round(lr.bottom - nr.top) : 0; }
        window.scrollTo(0, 0); return res;
      });
      ok(m.overflow <= 1, `${w}x${h} ${name}: không tràn ngang (${m.overflow}px) ${m.wide.join(' | ')}`);
      ok(m.small.length === 0 || w >= 1024, `${w}x${h} ${name}: vùng chạm >= 40px (${m.small.join('; ')})`);
      ok(m.coverByNav === null || m.coverByNav === 0, `${w}x${h} ${name}: nội dung cuối không bị thanh điều hướng che (${m.coverByNav}px)`);
    }
    await ctx.close();
  }
  if (process.env.CHECK) { ok(consoleErrs.length === 0, 'không lỗi console/JS: ' + consoleErrs.slice(0, 3).join(' | ')); console.log(`\nTỔNG: PASS ${pass} / FAIL ${fail}`); }
  await br.close(); srv.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
