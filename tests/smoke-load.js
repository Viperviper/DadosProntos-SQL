const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, 'www');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  const f = path.join(ROOT, req.url.split('?')[0].replace(/\/$/, '/index.html'));
  fs.readFile(f, (err, data) => {
    if (err) { res.writeHead(404); return res.end('nf'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'text/plain' });
    res.end(data);
  });
});
const ok = (m) => console.log('  ✓ ' + m);
const fail = (m) => { console.error('FALHOU: ' + m); process.exit(1); };
(async () => {
  await new Promise((r) => server.listen(8771, r));
  const browser = await chromium.launch();
  const page = await (await browser.newContext()).newPage();
  await page.route(/jsdelivr|cdnjs|googleapis|gstatic/, (r) => r.abort());
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('http://localhost:8771/load/');
  await page.click('#go-host');
  await page.fill('#marca', 'Stone');
  await page.selectOption('#nq', '3');
  const t0 = Date.now();
  await page.click('#go');
  await page.waitForFunction(() => document.querySelectorAll('.chip').length >= 200, null, { timeout: 30000 });
  ok('200 bots entraram no lobby em ' + ((Date.now() - t0) / 1000).toFixed(1) + 's (render com throttle)');
  await page.click('#start');
  await page.waitForSelector('.qhost', { timeout: 15000 });
  const t1 = Date.now();
  await page.waitForFunction(() => +((document.querySelector('#anscount') || {}).textContent || 0) >= 190, null, { timeout: 20000 });
  const n = await page.evaluate(() => +document.querySelector('#anscount').textContent);
  ok(n + '/200 respostas contabilizadas em ' + ((Date.now() - t1) / 1000).toFixed(1) + 's');
  // emojis agregados: nunca mais que ~80 spans simultaneos na camada
  const maxSpans = await page.evaluate(() => new Promise((res) => {
    let mx = 0; const t = setInterval(() => { mx = Math.max(mx, document.querySelectorAll('#fx-emoji span').length); }, 100);
    setTimeout(() => { clearInterval(t); res(mx); }, 4000);
  }));
  if (maxSpans > 120) fail('camada de emoji estourou: ' + maxSpans + ' simultaneos');
  ok('chuva de emojis agregada e limitada (pico de ' + maxSpans + ' na tela com 200 jogadores)');
  // responsividade do host: um rAF nao pode demorar mais que 250ms
  const lag = await page.evaluate(() => new Promise((res) => {
    const t0 = performance.now();
    requestAnimationFrame(() => res(performance.now() - t0));
  }));
  if (lag > 250) fail('main thread do telão travada: rAF em ' + lag + 'ms');
  ok('telão responsivo sob carga (rAF em ' + lag.toFixed(0) + 'ms)');
  if (errors.length) fail(errors.join(' | '));
  ok('sem erros de JS');
  await browser.close();
  server.close();
  console.log('SMOKE CARGA OK');
})().catch((e) => { console.error(e); process.exit(1); });
