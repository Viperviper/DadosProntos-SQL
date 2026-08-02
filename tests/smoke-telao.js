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
  await new Promise((r) => server.listen(8770, r));
  const browser = await chromium.launch();
  const ctx = await browser.newContext();
  const host = await ctx.newPage();
  await host.route(/jsdelivr|cdnjs|googleapis|gstatic/, (r) => r.abort());
  const errors = [];
  host.on('pageerror', (e) => errors.push('host: ' + e));
  await host.goto('http://localhost:8770/demo/');
  await host.click('#go-host');
  await host.fill('#marca', 'Coca Cola');

  // modo atração como overlay que preserva o setup
  await host.click('#attract-btn');
  await host.waitForSelector('.attract', { timeout: 4000 });
  ok('modo atração abriu como overlay');
  await host.click('.attract');
  await host.waitForSelector('.attract', { state: 'detached', timeout: 4000 });
  const marca = await host.inputValue('#marca');
  if (marca !== 'Coca Cola') fail('setup perdeu os campos ao voltar da atração');
  ok('voltar da atração preserva o setup preenchido');

  // upload de logo por arquivo
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="40"><rect width="80" height="40" fill="#E84F2C"/></svg>');
  await host.setInputFiles('#logofile', { name: 'logo.svg', mimeType: 'image/svg+xml', buffer: svg });
  await host.waitForFunction(() => {
    const p = document.querySelector('#logoprev');
    return p && p.src.startsWith('data:image/svg');
  }, null, { timeout: 4000 });
  ok('upload de logo por arquivo virou dataURL com preview');

  // abre a arena: logo do arquivo aparece no lobby
  await host.selectOption('#nq', '3');
  await host.click('#go');
  await host.waitForFunction(() => {
    const img = document.querySelector('.lobby .logo-img');
    return img && img.src.startsWith('data:image/svg');
  }, null, { timeout: 6000 });
  ok('logo do arquivo aparece no lobby do telão');

  // telão limpo quando operador conecta
  const code = await host.evaluate(() => Array.from(document.querySelectorAll('.lobby .code span')).map((s) => s.textContent).join(''));
  const op = await ctx.newPage();
  op.on('pageerror', (e) => errors.push('op: ' + e));
  await op.route(/jsdelivr|cdnjs|googleapis|gstatic/, (r) => r.abort());
  await op.goto('http://localhost:8770/demo/?painel=1&sala=' + code);
  await op.waitForSelector('.oppanel', { timeout: 5000 });
  await host.waitForFunction(() => document.querySelector('.topbar .actions').textContent.includes('operador conectado'), null, { timeout: 5000 });
  const btns = await host.evaluate(() => document.querySelectorAll('.topbar .actions button').length);
  if (btns !== 0) fail('telão ainda expõe ' + btns + ' botões com operador conectado');
  ok('telão limpo: zero botões expostos com o operador conectado');

  // escape hatch: dois cliques na marca devolvem os controles
  await host.dblclick('.topbar .brand');
  await host.waitForFunction(() => document.querySelectorAll('.topbar .actions button').length > 0, null, { timeout: 4000 });
  ok('dois cliques na marca restauram os controles do telão');

  // encerrar sala pelo painel
  op.on('dialog', (d) => d.accept());
  await op.click('[data-cmd-confirm="exit"]');
  await host.waitForSelector('.landing', { timeout: 6000 });
  ok('comando encerrar sala do painel levou o telão de volta ao início');

  if (errors.length) fail(errors.join(' | '));
  ok('sem erros de JS');
  await browser.close();
  server.close();
  console.log('SMOKE TELAO OK');
})().catch((e) => { console.error(e); process.exit(1); });
