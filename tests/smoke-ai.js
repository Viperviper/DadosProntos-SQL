const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, 'www');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  if (req.url.startsWith('/ai-stub')) {
    if (req.url.includes('fail')) { res.writeHead(500); return res.end('boom'); }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ quiz: [
      { p: 'Pergunta gerada pela IA numero um?', o: ['A1', 'B1', 'C1', 'D1'], c: 2 },
      { p: 'Pergunta gerada pela IA numero dois?', o: ['A2', 'B2', 'C2', 'D2'], c: 0 },
      { p: 'Pergunta gerada pela IA numero tres?', o: ['A3', 'B3', 'C3', 'D3'], c: 1 },
    ] }));
  }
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
  await new Promise((r) => server.listen(8769, r));
  const browser = await chromium.launch();
  const page = await (await browser.newContext()).newPage();
  await page.route(/jsdelivr|cdnjs|googleapis|gstatic/, (r) => r.abort());
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('http://localhost:8769/demo/');
  await page.click('#go-host');
  await page.fill('#marca', 'Coca Cola');
  const before = await page.inputValue('.qedit .qp');
  await page.click('#ai-q');
  await page.waitForFunction((b) => {
    const el = document.querySelector('.qedit .qp');
    return el && el.value !== b && el.value.includes('IA');
  }, before, { timeout: 8000 });
  ok('perguntas substituidas pelas geradas via proxy de IA');
  const n = await page.evaluate(() => document.querySelectorAll('.qedit').length);
  if (n !== 3) fail('esperava 3 perguntas da IA, veio ' + n);
  ok('editor mostra as 3 perguntas da IA, editaveis');
  // falha do proxy cai no fallback sem quebrar
  await page.evaluate(() => { window.ARENA_CONFIG.AI_PROXY_URL = '/ai-stub?fail=1'; });
  await page.click('#ai-q');
  await page.waitForFunction(() => {
    const b = document.getElementById('banner');
    return b && !b.classList.contains('hidden') && b.textContent.includes('banco local');
  }, null, { timeout: 8000 });
  const still = await page.evaluate(() => document.querySelectorAll('.qedit').length);
  if (still !== 3) fail('fallback alterou as perguntas');
  ok('proxy fora do ar: banner avisa e mantem o banco atual (fallback ok)');
  if (errors.length) fail(errors.join(' | '));
  ok('sem erros de JS');
  await browser.close();
  server.close();
  console.log('SMOKE IA OK');
})().catch((e) => { console.error(e); process.exit(1); });
