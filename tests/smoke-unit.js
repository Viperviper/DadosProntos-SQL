/* Testes de unidade das funções puras de pontuação (window.__arena.Scoring) */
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
  await new Promise((r) => server.listen(8774, r));
  const browser = await chromium.launch();
  const page = await (await browser.newContext()).newPage();
  await page.route(/jsdelivr|cdnjs|googleapis|gstatic/, (r) => r.abort());
  await page.goto('http://localhost:8774/demo/');
  await page.waitForSelector('.landing');
  const failures = await page.evaluate(() => {
    const S = window.__arena && window.__arena.Scoring;
    const errs = [];
    const eq = (label, got, want) => { if (got !== want) errs.push(`${label}: esperava ${want}, veio ${got}`); };
    if (!S) return ['window.__arena.Scoring nao exposto'];

    eq('speed cheia', S.speed(20000, 20000), 1);
    eq('speed zerada', S.speed(0, 20000), 0);
    eq('speed clampa negativo', S.speed(-500, 20000), 0);
    eq('speed clampa acima', S.speed(30000, 20000), 1);

    eq('quiz base', S.quizGain(0, 1, 1, 0), 500);
    eq('quiz velocidade cheia', S.quizGain(1, 1, 1, 0), 1000);
    eq('quiz meia velocidade', S.quizGain(0.5, 1, 1, 0), 750);
    eq('streak 1 sem bonus', S.quizGain(0, 1, 1, 0), 500);
    eq('streak 2', S.quizGain(0, 2, 1, 0), 740);
    eq('streak 3', S.quizGain(0, 3, 1, 0), 860);
    eq('dobro', S.quizGain(1, 1, 2, 0), 2000);
    eq('aposta ganha fora do dobro', S.quizGain(0, 1, 2, 300), 1300);
    eq('aposta somada no simples', S.quizGain(1, 1, 1, 500), 1500);

    eq('aposta perdida', S.betLoss(800, 300), 500);
    eq('aposta perdida nao negativa', S.betLoss(200, 500), 0);
    eq('aposta 0', S.betLoss(800, 0), 800);

    eq('reflexo 200ms', S.reflexGain(200), 900);
    eq('reflexo piso', S.reflexGain(1050), 100);
    eq('reflexo lento piso', S.reflexGain(9999), 100);
    eq('reflexo instantaneo', S.reflexGain(0), 1100);
    eq('toque antecipado', S.earlyPenalty(150), 50);
    eq('toque antecipado nao negativa', S.earlyPenalty(40), 0);

    eq('ordene perfeito', S.orderHits([0, 1, 2, 3]), 4);
    eq('ordene 2 certos', S.orderHits([1, 0, 2, 3]), 2);
    eq('ordene invertido', S.orderHits([3, 2, 1, 0]), 0);
    eq('ordene pontos perfeito', S.orderGain(4, 4), 1300);
    eq('ordene pontos parciais', S.orderGain(2, 4), 500);
    eq('ordene zero', S.orderGain(0, 4), 0);

    eq('aposta indice 0', S.betAmount(0), 0);
    eq('aposta indice 1', S.betAmount(1), 100);
    eq('aposta indice 3', S.betAmount(3), 500);
    eq('aposta indice invalido', S.betAmount(9), 0);
    eq('poll', S.pollGain(), 100);
    eq('rate', S.rateGain(), 50);
    return errs;
  });
  if (failures.length) fail('\n  ' + failures.join('\n  '));
  ok('34 asserções das regras de pontuação passaram (quiz, streak, dobro, aposta, reflexo, ordene, poll, rate)');
  await browser.close();
  server.close();
  console.log('SMOKE UNIT OK');
})().catch((e) => { console.error(e); process.exit(1); });
