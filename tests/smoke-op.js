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
  await new Promise((r) => server.listen(8766, r));
  const browser = await chromium.launch();
  const ctx = await browser.newContext();
  const host = await ctx.newPage();
  await host.route(/jsdelivr|cdnjs|googleapis|gstatic/, (r) => r.abort());
  const errors = [];
  host.on('pageerror', (e) => errors.push('host: ' + e));
  await host.goto('http://localhost:8766/demo/');
  await host.click('#go-host');
  await host.fill('#marca', 'Stone');
  await host.selectOption('#nq', '3');
  await host.click('#go');
  await host.waitForFunction(() => document.querySelectorAll('.chip').length >= 6, null, { timeout: 5000 });
  const code = await host.evaluate(() => Array.from(document.querySelectorAll('.lobby .code span')).map((s) => s.textContent).join(''));
  ok('arena aberta, sala ' + code);

  const op = await ctx.newPage();
  op.on('pageerror', (e) => errors.push('op: ' + e));
  await op.route(/jsdelivr|cdnjs|googleapis|gstatic/, (r) => r.abort());
  await op.goto('http://localhost:8766/demo/?painel=1&sala=' + code);
  await op.waitForSelector('.oppanel', { timeout: 5000 });
  ok('painel conectou ao telão via BroadcastChannel');
  await op.waitForFunction(() => document.querySelectorAll('.oprow').length >= 6, null, { timeout: 4000 });
  ok('painel lista os 6 jogadores');

  // começa o show pelo painel
  await op.click('[data-cmd="start"]');
  await host.waitForSelector('.count, .qhost', { timeout: 5000 });
  ok('comando "começar" do painel iniciou o show no telão');

  // expulsa um jogador
  op.on('dialog', (d) => d.accept());
  await op.waitForSelector('[data-kick]', { timeout: 5000 });
  const before = await op.evaluate(() => document.querySelectorAll('.oprow').length);
  await op.click('[data-kick]');
  await op.waitForFunction((n) => document.querySelectorAll('.oprow').length < n, before, { timeout: 8000 });
  ok('expulsar jogador removeu do roster (' + before + ' -> ' + (before - 1) + ')');

  // encerrar etapa via painel
  await host.waitForSelector('.qhost, .reflex', { timeout: 10000 });
  await op.waitForSelector('[data-cmd="skip"]', { timeout: 10000 });
  await op.click('[data-cmd="skip"]');
  ok('comando "encerrar etapa" aceito');



  // repetir rodada: pausa pra congelar a fase, repete e ve os bots responderem de novo
  let pausedOk = false;
  for (let i = 0; i < 10 && !pausedOk; i++) {
    try {
      await host.waitForFunction(() => !!document.querySelector('.qhost #anscount'), null, { timeout: 15000 });
      await op.click('[data-cmd="pause"]', { timeout: 1200 });
      pausedOk = true;
    } catch (e) {}
  }
  if (!pausedOk) fail('nao conseguiu pausar numa rodada de pergunta');
  ok('pausa pelo painel congelou a rodada');
  await op.click('[data-cmd="repeat"]', { timeout: 4000 });
  await host.waitForSelector('.count', { timeout: 6000 });
  ok('repetir rodada voltou pra contagem');
  await host.waitForFunction(() => {
    const el = document.querySelector('.qhost #anscount');
    return el && +el.textContent > 0;
  }, null, { timeout: 20000 });
  ok('na repeticao os jogadores responderam de novo (epoca att liberou os celulares)');

  // emoji do painel cai no telão
  await op.click('[data-emoji="🎉"]');
  await host.waitForFunction(() => document.querySelectorAll('#fx-emoji span').length > 0, null, { timeout: 4000 });
  ok('emoji disparado pelo painel apareceu no telão');

  if (errors.length) fail(errors.join(' | '));
  ok('sem erros de JS');
  await browser.close();
  server.close();
  console.log('SMOKE OPERADOR OK');
})().catch((e) => { console.error(e); process.exit(1); });
