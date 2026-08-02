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
  await new Promise((r) => server.listen(8767, r));
  const browser = await chromium.launch();
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.route(/jsdelivr|cdnjs|googleapis|gstatic/, (r) => r.abort());
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('http://localhost:8767/demo/');
  await page.click('#go-host');
  await page.fill('#marca', 'Ambev');
  await page.selectOption('#nq', '3');
  await page.click('#go');
  await page.waitForFunction(() => document.querySelectorAll('.chip').length >= 6, null, { timeout: 5000 });
  await page.click('#start');
  await page.waitForSelector('.podium', { timeout: 90000 });
  ok('show rodou até o pódio');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('t3i-arena-shows')));
  if (!saved || !saved.length || saved[0].marca !== 'Ambev') fail('show não foi salvo no histórico');
  ok('show salvo automaticamente no histórico (marca ' + saved[0].marca + ', ' + saved[0].nPart + ' jogadores)');
  await page.waitForSelector('#btn-report', { state: 'visible', timeout: 15000 });
  await page.waitForFunction(() => document.querySelector('#btn-report').style.opacity === '1', null, { timeout: 15000 });
  await page.click('#btn-report');
  await page.waitForSelector('.report', { timeout: 5000 });
  ok('relatório ao vivo abriu, com botão de PDF: ' + !!(await page.$('#rp-pdf')));
  // histórico a partir da landing
  await page.goto('http://localhost:8767/demo/');
  await page.click('#go-history');
  await page.waitForSelector('.hrow', { timeout: 5000 });
  ok('histórico lista o show salvo');
  await page.click('.hrow');
  await page.waitForSelector('.report', { timeout: 5000 });
  const title = await page.textContent('.report h1');
  if (!title.includes('Ambev')) fail('relatório do histórico errado: ' + title);
  ok('relatório reaberto a partir do histórico: ' + title.trim());
  if (errors.length) fail(errors.join(' | '));
  ok('sem erros de JS');
  await browser.close();
  server.close();
  console.log('SMOKE HISTORICO OK');
})().catch((e) => { console.error(e); process.exit(1); });
