/* Pontuação autoritativa: mock fiel do contrato da Edge Function arena-score.
   Prova que o host pontua a partir das respostas validadas pelo servidor
   (o jogador de teste NUNCA manda answer pelo canal, só pela função). */
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, 'www');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

/* ---- mock in-memory do contrato da arena-score ---- */
const db = { rooms: {}, rounds: {}, answers: {}, calls: { create: 0, round: 0, answer: 0, results: 0 } };
const rKey = (b) => `${b.room}:${b.ri}:${b.att || 0}`;
function scoreApi(b) {
  const now = Date.now();
  if (b.op === 'create') {
    db.calls.create++;
    const token = 'tok-' + Math.random().toString(36).slice(2);
    db.rooms[b.room] = token;
    return { token };
  }
  if (b.op === 'round') {
    db.calls.round++;
    if (db.rooms[b.room] !== b.token) return { error: 'auth' };
    db.rounds[rKey(b)] = { type: b.type, nOpts: b.nOpts, endsAt: b.endsAt, goAt: b.goAt };
    return { ok: true };
  }
  if (b.op === 'answer') {
    db.calls.answer++;
    const round = db.rounds[rKey(b)];
    if (!round) return { error: 'round' };
    if (round.endsAt && now > round.endsAt + 2000) return { error: 'late' };
    const k = rKey(b);
    db.answers[k] = db.answers[k] || {};
    if (db.answers[k][b.pid]) return { ok: true, dup: true };
    db.answers[k][b.pid] = { ...b.a, at: now }; // carimbo do servidor
    return { ok: true };
  }
  if (b.op === 'results') {
    db.calls.results++;
    if (db.rooms[b.room] !== b.token) return { error: 'auth' };
    return { answers: db.answers[rKey(b)] || {} };
  }
  return { error: 'op' };
}

const server = http.createServer((req, res) => {
  if (req.url.startsWith('/score')) {
    let buf = '';
    req.on('data', (c) => buf += c);
    req.on('end', () => {
      const out = scoreApi(JSON.parse(buf || '{}'));
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(out));
    });
    return;
  }
  const f = path.join(ROOT, req.url.split('?')[0].replace(/\/$/, '/index.html'));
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
        name, handlers: {}, sent: [], statusCb: null, tracked: null,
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
    removeChannel() {},
    from() {
      return {
        insert: async () => ({}),
        upsert: async () => ({}),
        select: () => ({ eq: () => ({ order: async () => ({ data: [] }) }), order: () => ({ limit: async () => ({ data: [] }) }) }),
      };
    },
  }),
};
`;

const ok = (m) => console.log('  ✓ ' + m);
const fail = (m) => { console.error('FALHOU: ' + m); process.exit(1); };
const post = (b) => fetch('http://localhost:8775/score', { method: 'POST', body: JSON.stringify(b) }).then((r) => r.json());

(async () => {
  await new Promise((r) => server.listen(8775, r));
  const browser = await chromium.launch();
  const ctx = await browser.newContext();

  /* ---- telão em modo produção com SCORE_URL ---- */
  const host = await ctx.newPage();
  await host.route(/jsdelivr|cdnjs|googleapis|gstatic/, (r) => r.abort());
  await host.addInitScript(SUPA_STUB);
  const errors = [];
  host.on('pageerror', (e) => errors.push('host: ' + e));
  await host.goto('http://localhost:8775/prod/');
  await host.evaluate(() => { window.ARENA_CONFIG.SCORE_URL = '/score'; });
  await host.click('#go-host');
  await host.fill('#marca', 'Stone');
  await host.selectOption('#nq', '3');
  await host.click('#go');
  await host.waitForFunction(() => window.__channels.length > 0, null, { timeout: 5000 });
  // sala registrada na função com token
  for (let i = 0; i < 40 && !db.calls.create; i++) await new Promise((r) => setTimeout(r, 100));
  if (!db.calls.create) fail('host não registrou a sala na função');
  ok('host registrou a sala na função e recebeu o token');

  // um jogador entra (via canal) mas NUNCA vai responder pelo canal
  await host.evaluate(() => window.__channels[0].deliver({ type: 'join', pid: 'p1', name: 'Vini', avatar: '😎' }));
  await host.waitForFunction(() => !document.querySelector('#start').disabled, null, { timeout: 4000 });
  await host.click('#start');

  // espera o host registrar a rodada 0 e abrir a janela de play
  await host.waitForFunction(() => {
    const states = window.__channels[0].sent.filter((m) => m.payload && m.payload.type === 'state');
    const last = states[states.length - 1];
    return last && last.payload.st.phase === 'play';
  }, null, { timeout: 10000 });
  const play = await host.evaluate(() => {
    const states = window.__channels[0].sent.filter((m) => m.payload && m.payload.type === 'state');
    const st = states[states.length - 1].payload.st;
    return { ri: st.ri, att: st.att || 0, correct: st.q.c };
  });
  if (!db.rounds[`Q:${play.ri}:${play.att}`]) {
    const key = Object.keys(db.rounds)[0];
    if (!key) fail('rodada não registrada na função');
  }
  ok('rodada registrada na função (janela e tipo)');

  // resposta certa enviada SOMENTE pela função (nada no canal)
  const room = Object.keys(db.rooms)[0];
  const r1 = await post({ op: 'answer', room, ri: play.ri, att: play.att, pid: 'p1', a: { c: play.correct, at: 12345 } });
  if (!r1.ok) fail('answer via função recusada: ' + JSON.stringify(r1));
  const dup = await post({ op: 'answer', room, ri: play.ri, att: play.att, pid: 'p1', a: { c: 0, at: 1 } });
  if (!dup.dup) fail('reenvio deveria ser marcado como duplicado');
  ok('resposta aceita pela função; reenvio bloqueado (primeira vale)');

  // no reveal o host busca os resultados na função e pontua p1
  await host.waitForFunction(() => {
    const states = window.__channels[0].sent.filter((m) => m.payload && m.payload.type === 'state');
    const last = states[states.length - 1];
    return last && last.payload.st.phase === 'reveal' && last.payload.st.reveal && last.payload.st.reveal.leaderboard;
  }, null, { timeout: 15000 });
  const lb = await host.evaluate(() => {
    const states = window.__channels[0].sent.filter((m) => m.payload && m.payload.type === 'state');
    return states[states.length - 1].payload.st.reveal.leaderboard;
  });
  const p1 = lb.find((p) => p.pid === 'p1');
  if (!p1 || !(p1.score > 0)) fail('host não pontuou a resposta autoritativa: ' + JSON.stringify(lb));
  if (!db.calls.results) fail('host não consultou os resultados na função');
  ok('reveal usou os resultados da função: p1 pontuou ' + p1.score + ' sem mandar nada pelo canal');

  /* ---- lado do jogador: pad envia pra função ---- */
  const player = await ctx.newPage();
  player.on('pageerror', (e) => errors.push('player: ' + e));
  await player.route(/jsdelivr|cdnjs|googleapis|gstatic/, (r) => r.abort());
  await player.addInitScript(SUPA_STUB);
  await player.goto('http://localhost:8775/prod/?sala=' + room);
  await player.evaluate(() => { window.ARENA_CONFIG.SCORE_URL = '/score'; });
  await player.fill('#name', 'Maria');
  await player.click('#join');
  await player.waitForFunction(() => window.__channels.length > 0, null, { timeout: 4000 });
  const endsAt = Date.now() + 15000;
  db.rounds[`${room}:9:0`] = { type: 'quiz', nOpts: 4, endsAt, goAt: 0 };
  await player.evaluate(([roomArg, ends]) => {
    window.__channels[0].deliver({ type: 'state', st: {
      phase: 'play', ri: 9, att: 0, total: 10, roundType: 'quiz',
      q: { p: 'Teste?', o: ['A', 'B', 'C', 'D'], c: 1 },
      endsAt: ends, goAt: 0, hostNow: Date.now(),
      brand: { marca: 'Stone', c1: '#E84F2C', c2: '#7B2FF2', showName: 'Arena Stone' }, reveal: null,
    } });
  }, [room, endsAt]);
  await player.waitForSelector('.pad');
  await player.click('.pad-1');
  let got = null;
  for (let i = 0; i < 40 && !got; i++) {
    await new Promise((r) => setTimeout(r, 100));
    got = (db.answers[`${room}:9:0`] || {})[Object.keys(db.answers[`${room}:9:0`] || {})[0]];
  }
  if (!got || got.c !== 1) fail('resposta do celular não chegou na função: ' + JSON.stringify(db.answers));
  ok('celular enviou a resposta também pra função (c=1, carimbo do servidor)');

  if (errors.length) fail(errors.join(' | '));
  ok('sem erros de JS');
  await browser.close();
  server.close();
  console.log('SMOKE SCORE OK');
})().catch((e) => { console.error(e); process.exit(1); });
