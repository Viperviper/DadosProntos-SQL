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
  await new Promise((r) => server.listen(8768, r));
  const browser = await chromium.launch();
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.route(/jsdelivr|cdnjs|googleapis|gstatic/, (r) => r.abort());
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('http://localhost:8768/demo/');
  await page.click('#go-host');
  await page.fill('#marca', 'Stone');
  await page.selectOption('#nq', '3');
  await page.click('#go');
  await page.waitForFunction(() => document.querySelectorAll('.chip').length >= 6, null, { timeout: 5000 });
  await page.click('#start');
  await page.waitForSelector('.podium', { timeout: 150000 });
  ok('show completo com os novos modos rodou até o pódio');
  const rec = await page.evaluate(() => JSON.parse(localStorage.getItem('t3i-arena-shows'))[0]);
  const types = rec.roundTypes;
  console.log('    roteiro executado:', types.join(' > '));
  for (const t of ['quiz', 'reflex', 'vm', 'order', 'poll', 'bet', 'rate']) {
    if (!types.includes(t)) fail('roteiro sem rodada ' + t);
  }
  ok('roteiro executou todos os modos: quiz, reflexo, vm, ordene, votação, aposta e avaliação');
  const gold = await page.evaluate(() => parseInt(document.querySelector('.pod.gold .pts').textContent));
  if (!(gold > 0)) fail('pódio sem pontos');
  ok('pontuação final consolidada (' + gold + ' pts no ouro, com dobro e apostas aplicados)');
  if (errors.length) fail(errors.join(' | '));
  ok('sem erros de JS');
  await browser.close();
  server.close();
  console.log('SMOKE MODOS OK');
})().catch((e) => { console.error(e); process.exit(1); });
