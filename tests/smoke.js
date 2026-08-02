const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, 'www');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  const f = path.join(ROOT, url.endsWith('/') ? url + 'index.html' : url);
  fs.readFile(f, (err, data) => {
    if (err) { res.writeHead(404); return res.end('nf'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'text/plain' });
    res.end(data);
  });
});

const SUPA_STUB = `
window.__channels = [];
window.supabase = {
  createClient: () => ({
    channel(name, opts) {
      const ch = {
        name, handlers: {}, sent: [], statusCb: null, tracked: null, removed: false,
        on(type, filt, cb) {
          const k = type + ':' + ((filt && filt.event) || '');
          (ch.handlers[k] = ch.handlers[k] || []).push(cb);
          return ch;
        },
        subscribe(cb) { ch.statusCb = cb; setTimeout(() => cb('SUBSCRIBED'), 40); return ch; },
        track(meta) { ch.tracked = meta; return Promise.resolve(); },
        send(msg) { ch.sent.push(msg); return Promise.resolve(); },
        presenceState() { return {}; },
        deliver(payload) { (ch.handlers['broadcast:game'] || []).forEach((cb) => cb({ payload })); },
      };
      window.__channels.push(ch);
      return ch;
    },
    removeChannel(ch) { ch.removed = true; },
    from() {
      return {
        insert: async () => ({}),
        select: () => ({ eq: () => ({ order: async () => ({ data: [] }) }) }),
      };
    },
  }),
};
`;

const fail = (msg) => { console.error('FALHOU: ' + msg); process.exit(1); };
const ok = (msg) => console.log('  ✓ ' + msg);

(async () => {
  await new Promise((r) => server.listen(8765, r));
  const browser = await chromium.launch();

  /* ============ MODO DEMONSTRAÇÃO ============ */
  console.log('[demo] show completo com bots');
  {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.route(/jsdelivr|cdnjs|googleapis|gstatic/, (r) => r.abort());
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto('http://localhost:8765/demo/');
    await page.waitForSelector('.landing .warn');
    ok('landing avisa modo demonstração');
    await page.click('#go-host');
    await page.fill('#marca', 'Coca Cola');
    await page.selectOption('#nq', '3');
    await page.click('#go');
    await page.waitForFunction(() => document.querySelectorAll('.chip').length >= 6, null, { timeout: 5000 });
    ok('6 bots entraram no lobby');
    await page.click('#start');
    await page.waitForSelector('.qhost', { timeout: 8000 });
    ok('fase play chegou');
    await page.waitForFunction(() => {
      const el = document.querySelector('#anscount');
      if (el && +el.textContent > 0) return true;
      return !!document.querySelector('.reveal, .rxlist, .rate-big');
    }, null, { timeout: 8000 });
    ok('bots respondendo (contador subiu)');
    await page.waitForSelector('.podium', { timeout: 90000 });
    const pts = await page.evaluate(() => {
      const el = document.querySelector('.pod.gold .pts');
      return el ? parseInt(el.textContent) : 0;
    });
    if (!(pts > 0)) fail('pódio sem pontuação');
    ok('show inteiro rodou até o pódio com pontuação (' + pts + ' pts no ouro)');
    if (errors.length) fail('erros de página no demo: ' + errors.join(' | '));
    ok('sem erros de JS');
    await ctx.close();
  }

  /* ============ MODO PRODUÇÃO (stub Supabase): reconexão + pid ============ */
  console.log('[prod] reconexão automática e pid persistido');
  {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.route(/jsdelivr|cdnjs|googleapis|gstatic/, (r) => r.abort());
    await page.addInitScript(SUPA_STUB);
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto('http://localhost:8765/prod/');
    await page.waitForSelector('.landing .note');
    ok('landing em modo produção');
    await page.click('#go-player');
    await page.fill('#code', 'ABCD');
    await page.fill('#name', 'Vini');
    await page.click('#join');
    await page.waitForFunction(() => {
      const ch = window.__channels[0];
      return ch && ch.sent.some((m) => m.payload && m.payload.type === 'hello');
    }, null, { timeout: 4000 });
    ok('conectou e mandou join + hello');
    const pid1 = await page.evaluate(() => JSON.parse(sessionStorage.getItem('t3i-arena-sess-ABCD')).pid);
    if (!pid1) fail('pid não persistido em sessionStorage');
    ok('pid persistido em sessionStorage: ' + pid1);

    // host responde com estado (lobby) pra sala ser considerada existente
    const stateMsg = {
      type: 'state',
      st: { phase: 'lobby', ri: 0, total: 5, roundType: 'quiz', q: null, endsAt: 0, goAt: 0,
            hostNow: Date.now(), brand: { marca: 'Coca Cola', c1: '#E84F2C', c2: '#7B2FF2', showName: 'Arena Coca Cola' }, reveal: null },
    };
    await page.evaluate((m) => window.__channels[0].deliver(m), stateMsg);
    await page.waitForSelector('.phone');
    ok('estado do host recebido, jogador dentro da sala');

    // derruba o canal: transporte deve reconectar sozinho num canal novo
    await page.evaluate(() => window.__channels[0].statusCb('CHANNEL_ERROR'));
    await page.waitForFunction(() => window.__channels.length >= 2 && window.__channels[1].tracked, null, { timeout: 6000 });
    ok('canal caiu e um canal novo foi assinado (backoff)');
    await page.waitForFunction(() => {
      const ch = window.__channels[1];
      return ch.sent.some((m) => m.payload && m.payload.type === 'hello');
    }, null, { timeout: 4000 });
    const rejoinPid = await page.evaluate(() => {
      const ch = window.__channels[1];
      const j = ch.sent.find((m) => m.payload && m.payload.type === 'join');
      return j ? j.payload.pid : null;
    });
    if (rejoinPid !== pid1) fail('pid mudou na reconexão: ' + rejoinPid + ' vs ' + pid1);
    ok('reconexão reenviou join + hello com o MESMO pid');

    // recarga da página: formulário prefill e pid reutilizado
    await page.goto('http://localhost:8765/prod/?sala=ABCD');
    const prefName = await page.inputValue('#name');
    if (prefName !== 'Vini') fail('nome não prefillado na reentrada: "' + prefName + '"');
    ok('reentrada prefillou o nome salvo');
    await page.click('#join');
    await page.waitForFunction(() => {
      const chs = window.__channels;
      const ch = chs[chs.length - 1];
      return ch && ch.sent.some((m) => m.payload && m.payload.type === 'join');
    }, null, { timeout: 4000 });
    const reloadPid = await page.evaluate(() => {
      const chs = window.__channels;
      const ch = chs[chs.length - 1];
      const j = ch.sent.find((m) => m.payload && m.payload.type === 'join');
      return j.payload.pid;
    });
    if (reloadPid !== pid1) fail('pid mudou após recarga: ' + reloadPid + ' vs ' + pid1);
    ok('após recarga da página o pid foi reutilizado (pontuação preservada no host)');

    // sala inexistente: sem estado, deve avisar depois do timeout baseado no heartbeat
    await page.goto('http://localhost:8765/prod/?sala=ZZZZ');
    await page.fill('#name', 'Vini');
    await page.click('#join');
    await page.waitForFunction(() => {
      const el = document.querySelector('#err');
      return el && !el.classList.contains('hidden');
    }, null, { timeout: 9000 });
    ok('sala inexistente ainda mostra "Sala não encontrada"');

    if (errors.length) fail('erros de página no prod: ' + errors.join(' | '));
    ok('sem erros de JS');
    await ctx.close();
  }

  await browser.close();
  server.close();
  console.log('SMOKE OK: demo e produção passaram');
})().catch((e) => { console.error(e); process.exit(1); });
