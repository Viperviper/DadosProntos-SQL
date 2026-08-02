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
  await new Promise((r) => server.listen(8772, r));
  const browser = await chromium.launch();
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.route(/jsdelivr|cdnjs|googleapis|gstatic/, (r) => r.abort());
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));

  // join do player em espanhol via ?lang
  await page.goto('http://localhost:8772/demo/?lang=es&sala=ZZZZ');
  const title = await page.textContent('.jhead p');
  if (!title.includes('Ingresa')) fail('join não veio em espanhol: ' + title);
  ok('join do player em espanhol via ?lang=es');

  // show em inglês: telão troca os textos e o brand carrega o idioma
  await page.goto('http://localhost:8772/demo/');
  await page.click('#go-host');
  await page.fill('#marca', 'Nike');
  await page.selectOption('#lang', 'en');
  await page.selectOption('#nq', '3');
  await page.click('#go');
  await page.waitForFunction(() => document.querySelectorAll('.chip').length >= 6, null, { timeout: 5000 });
  const startBtn = await page.textContent('#start');
  if (!startBtn.includes('Start the show')) fail('lobby não veio em inglês: ' + startBtn);
  ok('lobby do telão em inglês: "' + startBtn.trim() + '"');
  const hint = await page.textContent('.lobby .hint');
  if (!hint.includes('Type the code')) fail('hint não traduzido: ' + hint);
  ok('instruções do lobby traduzidas');
  await page.click('#start');
  await page.waitForSelector('.qhost, .count', { timeout: 6000 });
  await page.waitForFunction(() => {
    const p = document.querySelector('.qhost .meta .pill.hot');
    return p && p.textContent.includes('answered');
  }, null, { timeout: 10000 });
  ok('contador de respostas do telão em inglês ("answered")');
  if (errors.length) fail(errors.join(' | '));
  ok('sem erros de JS');
  await browser.close();
  server.close();
  console.log('SMOKE I18N OK');
})().catch((e) => { console.error(e); process.exit(1); });
