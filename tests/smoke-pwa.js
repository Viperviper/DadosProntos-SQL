const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, 'www');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml' };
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
  await new Promise((r) => server.listen(8773, r));
  const browser = await chromium.launch();
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.route(/jsdelivr|cdnjs|googleapis|gstatic/, (r) => r.abort());
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('http://localhost:8773/demo/');
  await page.waitForSelector('.landing');
  const reg = await page.evaluate(async () => {
    const r = await navigator.serviceWorker.ready;
    return !!(r && r.active);
  });
  if (!reg) fail('service worker não ativou');
  ok('service worker registrado e ativo');
  const mf = await page.evaluate(async () => (await fetch('manifest.webmanifest')).json());
  if (mf.name !== 'T3i ARENA' || !mf.icons.length) fail('manifest inválido');
  ok('manifest válido (' + mf.name + ', display ' + mf.display + ')');
  // offline: shell abre do cache
  await page.waitForTimeout(600);
  await ctx.setOffline(true);
  await page.reload();
  await page.waitForSelector('.landing', { timeout: 8000 });
  ok('offline: app shell abriu do cache do service worker');
  await ctx.setOffline(false);
  if (errors.length) fail(errors.join(' | '));
  ok('sem erros de JS');
  await browser.close();
  server.close();
  console.log('SMOKE PWA OK');
})().catch((e) => { console.error(e); process.exit(1); });
