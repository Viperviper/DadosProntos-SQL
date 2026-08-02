/* ================================================================
   T3i ARENA · script.js
   Game show multiplayer ao vivo: telão (host) + celulares (players)
   Produção: Supabase Realtime · Demo: bus local com jogadores bots
   ================================================================ */
"use strict";

const CFG = window.ARENA_CONFIG || {};
const T = {
  COUNT: CFG.T_COUNT || 3300, QUESTION: CFG.T_QUESTION || 20000,
  REVEAL: CFG.T_REVEAL || 8000, RXWINDOW: CFG.T_RXWINDOW || 4000, RATE: CFG.T_RATE || 14000,
  HEARTBEAT: CFG.T_HEARTBEAT || 5000,
};
const app = document.getElementById("app");
const qs = (s, el) => (el || document).querySelector(s);
const qsa = (s, el) => Array.from((el || document).querySelectorAll(s));
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const rid = () => Math.random().toString(36).slice(2, 8);
const newCode = () => { const A = "ABCDEFGHJKLMNPQRSTUVWXYZ"; let s = ""; for (let i = 0; i < 4; i++) s += A[Math.floor(Math.random() * A.length)]; return s; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const vibrate = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };

/* sessão do jogador por sala: preserva pid (e portanto a pontuação no host)
   em recarga da página ou reentrada; sessionStorage morre com a aba, então
   não vaza entre eventos */
const Session = {
  key: (code) => "t3i-arena-sess-" + code,
  load(code) {
    try { return JSON.parse(sessionStorage.getItem(this.key(code))); } catch (e) { return null; }
  },
  save(code, data) {
    try { sessionStorage.setItem(this.key(code), JSON.stringify(data)); } catch (e) {}
  },
  clear(code) {
    try { sessionStorage.removeItem(this.key(code)); } catch (e) {}
  },
};

/* ---------------- i18n (pt padrão; es/en pra eventos internacionais) ----------------
   O idioma do SHOW é escolhido no setup do telão e viaja no brand pra todo
   mundo. Telas internas da equipe (setup, relatório, operador) ficam em
   pt-BR. Bancos de perguntas são conteúdo da campanha: editor ou IA. */
const LOCALES = {
  pt: {
    speech: "pt-BR",
    joinTitle: "Entre com o código do telão", phCode: "CÓDIGO", phName: "Seu nome",
    phEmail: "Seu e-mail", phPhone: "WhatsApp (opcional)",
    lgpd: "Aceito receber novidades da marca por e-mail/WhatsApp. Dados tratados conforme a LGPD.",
    joinBtn: "Entrar na arena 🎮", back: "← voltar",
    errJoin: "Preencha o código de 4 letras e seu nome.",
    errRoom: "Sala não encontrada. Confere o código no telão.",
    inTitle: "Você está dentro!", inSub: "Olha pro telão, o show vai começar...",
    reconnecting: "📶 Conexão instável, reconectando...", reconnected: "✅ Reconectado!",
    kickTitle: "Sua participação foi encerrada", kickSub: "A produção encerrou sua sessão nesta sala.", kickBack: "Voltar ao início",
    count: {
      reflex: ["⚡", "Modo Reflexo!", "Toque SÓ quando a tela ficar verde"],
      rate: ["⭐", "Avaliação!", "Dê sua nota pra experiência"],
      vm: ["🔎", "Verdade ou Mito!", "Só duas opções, escolha bem"],
      order: ["🔀", "Ordene!", "Toque nos itens na ordem certa"],
      bet: ["🎲", "Aposta!", "Quanto você confia na sua última resposta?"],
      dbl: ["✖2", "VALENDO DOBRO!", "A pergunta final vem aí..."],
      quiz: ["🧠", "Prepara!", "A pergunta vem aí..."],
    },
    answer: "Responda!", vote: "🗳 Vote!", dblPlay: "✖2 Valendo DOBRO!", lookUp: "Olha o telão!",
    sent: "Enviado!", sentSub: "Quanto mais rápido, mais pontos. Olha o telão.",
    rateQ: (m) => `O que você achou da experiência ${m}?`, rateHint: "toque na quantidade de estrelas · +50 pts",
    rateOk: "Valeu!", rateOkSub: "Sua nota entrou no telão.",
    betQ: "Quanto você aposta que acerta a pergunta final?", betAmts: ["Sem aposta", "100 pontos", "300 pontos", "500 pontos"],
    betRule: "Acertou: ganha a aposta. Errou: perde os pontos.",
    betOk: "Aposta registrada!", betOkSub: "Valendo na pergunta final. Confia!",
    betOnTable: (n) => `${n} pontos na mesa`, betResolve: "Tudo se resolve na pergunta final!",
    noBet: "Sem aposta", noBetSub: "Jogando de boa na pergunta final.",
    orderTap: "🔀 Toque nos itens na ordem certa", undo: "↩ desfazer",
    orderSent: "Sequência enviada!", orderSentSub: "Olha o telão pra conferir a ordem certa.",
    orderPerfect: "Sequência perfeita!", orderHits: (h) => `${h} de 4 na posição certa`,
    waitGreen: "espera o verde...", tapNow: "TOQUE AGORA! ⚡", tooEarly: "😬 cedo demais! -100",
    timeUp: "Tempo esgotado", nextUp: "Prepara pra próxima!",
    missed: "Não deu dessa vez", goNext: "Bora na próxima!", early: "Cedo demais!",
    youAre: (p) => `Você está em ${p}º`, place: (p) => `${p}º lugar`, pts: "pts", points: "pontos",
    canTurn: "dá pra virar!", ptsIn: "Pontos garantidos!", crowdDecided: "A plateia decidiu!",
    crowdRate: (v) => `Nota do público: ${v}`, podiumSoon: "Prepara pro pódio!",
    playedLive: "Joguei ao vivo!", shareHint: "📸 Printa e posta no story!",
    right: ["Mandou bem demais!", "É disso que a gente gosta!", "Craque!"],
    wrong: ["Essa passou perto!", "Respira e vem na próxima!", "Quase!"],
    rounds: { quiz: "🧠 Quiz", reflex: "⚡ Reflexo", poll: "🗳 Votação", rate: "⭐ Avaliação", vm: "🔎 Verdade ou Mito", order: "🔀 Ordene", bet: "🎲 Aposta" },
    hostCode: "Digite o código no celular", hostScan: "ou escaneie e entre direto 📱",
    hostWaiting: "Aguardando jogadores...", hostOpen: "Arena aberta",
    hostStart: (n) => `Começar o show · ${n} jogador${n === 1 ? "" : "es"} 🚀`,
    hostReady: "prepara!", hostDbl: "VALENDO DOBRO ✖2", hostAnswered: "responderam", hostSentN: "enviaram",
    hostWaitGreen: "ESPERA O VERDE...", hostTapNow: "AGORA! TOQUE! ⚡", hostEarlyWarn: "Quem tocar antes do verde perde pontos 👀",
    hostRateT: "De 1 a 5 estrelas, o que você achou?", hostRateSub: "Vote no celular", hostRated: "avaliaram",
    hostBetT: "Quanto você aposta que acerta a pergunta final?", hostBetSub: "Acertou: ganha a aposta. Errou: perde os pontos. Escolha no celular", hostBets: "apostas",
    hostOrderNote: "Monte a sequência certa no celular 📱",
    hostResult: "Resultado", hostResultDbl: "Resultado · valeu DOBRO ✖2", hostPoll: "🗳 A plateia decidiu",
    hostRank: "🏆 Ranking", hostFast: "⚡ Reflexo · os mais rápidos", hostNoTap: "Ninguém tocou a tempo 😅",
    hostRateBig: "⭐ Nota da experiência", hostRateN: (n) => `${n} avaliações do público, ao vivo`,
    hostBetsClosed: "🎲 Apostas fechadas", hostBetsInfo: (nB) => `pontos em jogo · ${nB} jogador${nB === 1 ? "" : "es"} apostaram · tudo se resolve na pergunta final!`,
    hostOrderWas: "🔀 A ordem certa era", hostOrderPerfect: (p, n) => `${p} de ${n} jogador${n === 1 ? "" : "es"} acertaram a sequência completa (+300 de bônus)`,
    hostPollFoot: "Pesquisa ao vivo com o público · 100 pts de participação 🙌",
    hostEnd: "Fim de jogo", hostChampions: "Campeões",
  },
  es: {
    speech: "es-ES",
    joinTitle: "Ingresa el código de la pantalla", phCode: "CÓDIGO", phName: "Tu nombre",
    phEmail: "Tu correo", phPhone: "WhatsApp (opcional)",
    lgpd: "Acepto recibir novedades de la marca por correo/WhatsApp. Datos tratados según la ley de protección de datos.",
    joinBtn: "Entrar a la arena 🎮", back: "← volver",
    errJoin: "Completa el código de 4 letras y tu nombre.",
    errRoom: "Sala no encontrada. Revisa el código en la pantalla.",
    inTitle: "¡Estás dentro!", inSub: "Mira la pantalla, el show ya empieza...",
    reconnecting: "📶 Conexión inestable, reconectando...", reconnected: "✅ ¡Reconectado!",
    kickTitle: "Tu participación terminó", kickSub: "La producción cerró tu sesión en esta sala.", kickBack: "Volver al inicio",
    count: {
      reflex: ["⚡", "¡Modo Reflejos!", "Toca SOLO cuando la pantalla esté verde"],
      rate: ["⭐", "¡Evaluación!", "Califica la experiencia"],
      vm: ["🔎", "¡Verdad o Mito!", "Solo dos opciones, elige bien"],
      order: ["🔀", "¡Ordena!", "Toca los ítems en el orden correcto"],
      bet: ["🎲", "¡Apuesta!", "¿Cuánto confías en tu última respuesta?"],
      dbl: ["✖2", "¡VALE DOBLE!", "Llega la pregunta final..."],
      quiz: ["🧠", "¡Prepárate!", "Ahí viene la pregunta..."],
    },
    answer: "¡Responde!", vote: "🗳 ¡Vota!", dblPlay: "✖2 ¡Vale DOBLE!", lookUp: "¡Mira la pantalla!",
    sent: "¡Enviado!", sentSub: "Cuanto más rápido, más puntos. Mira la pantalla.",
    rateQ: (m) => `¿Qué te pareció la experiencia ${m}?`, rateHint: "toca la cantidad de estrellas · +50 pts",
    rateOk: "¡Gracias!", rateOkSub: "Tu nota ya está en la pantalla.",
    betQ: "¿Cuánto apuestas a que aciertas la pregunta final?", betAmts: ["Sin apuesta", "100 puntos", "300 puntos", "500 puntos"],
    betRule: "Aciertas: ganas la apuesta. Fallas: la pierdes.",
    betOk: "¡Apuesta registrada!", betOkSub: "Vale en la pregunta final. ¡Confía!",
    betOnTable: (n) => `${n} puntos en la mesa`, betResolve: "¡Todo se define en la pregunta final!",
    noBet: "Sin apuesta", noBetSub: "Jugando tranquilo la pregunta final.",
    orderTap: "🔀 Toca los ítems en el orden correcto", undo: "↩ deshacer",
    orderSent: "¡Secuencia enviada!", orderSentSub: "Mira la pantalla para ver el orden correcto.",
    orderPerfect: "¡Secuencia perfecta!", orderHits: (h) => `${h} de 4 en la posición correcta`,
    waitGreen: "espera el verde...", tapNow: "¡TOCA AHORA! ⚡", tooEarly: "😬 ¡muy pronto! -100",
    timeUp: "Se acabó el tiempo", nextUp: "¡Prepárate para la próxima!",
    missed: "Esta vez no fue", goNext: "¡Vamos por la próxima!", early: "¡Muy pronto!",
    youAre: (p) => `Vas en el puesto ${p}`, place: (p) => `Puesto ${p}`, pts: "pts", points: "puntos",
    canTurn: "¡se puede remontar!", ptsIn: "¡Puntos asegurados!", crowdDecided: "¡El público decidió!",
    crowdRate: (v) => `Nota del público: ${v}`, podiumSoon: "¡Prepárate para el podio!",
    playedLive: "¡Jugué en vivo!", shareHint: "📸 ¡Captura y comparte en tu story!",
    right: ["¡Muy bien!", "¡Eso nos gusta!", "¡Crack!"],
    wrong: ["¡Estuvo cerca!", "¡Respira y vamos de nuevo!", "¡Casi!"],
    rounds: { quiz: "🧠 Quiz", reflex: "⚡ Reflejos", poll: "🗳 Votación", rate: "⭐ Evaluación", vm: "🔎 Verdad o Mito", order: "🔀 Ordena", bet: "🎲 Apuesta" },
    hostCode: "Ingresa el código en tu celular", hostScan: "o escanea y entra directo 📱",
    hostWaiting: "Esperando jugadores...", hostOpen: "Arena abierta",
    hostStart: (n) => `Empezar el show · ${n} jugador${n === 1 ? "" : "es"} 🚀`,
    hostReady: "¡prepárate!", hostDbl: "VALE DOBLE ✖2", hostAnswered: "respondieron", hostSentN: "enviaron",
    hostWaitGreen: "ESPERA EL VERDE...", hostTapNow: "¡AHORA! ¡TOCA! ⚡", hostEarlyWarn: "Quien toca antes del verde pierde puntos 👀",
    hostRateT: "De 1 a 5 estrellas, ¿qué te pareció?", hostRateSub: "Vota en tu celular", hostRated: "evaluaron",
    hostBetT: "¿Cuánto apuestas a que aciertas la pregunta final?", hostBetSub: "Aciertas: ganas la apuesta. Fallas: la pierdes. Elige en tu celular", hostBets: "apuestas",
    hostOrderNote: "Arma la secuencia correcta en tu celular 📱",
    hostResult: "Resultado", hostResultDbl: "Resultado · valió DOBLE ✖2", hostPoll: "🗳 El público decidió",
    hostRank: "🏆 Ranking", hostFast: "⚡ Reflejos · los más rápidos", hostNoTap: "Nadie tocó a tiempo 😅",
    hostRateBig: "⭐ Nota de la experiencia", hostRateN: (n) => `${n} evaluaciones del público, en vivo`,
    hostBetsClosed: "🎲 Apuestas cerradas", hostBetsInfo: (nB) => `puntos en juego · ${nB} jugador${nB === 1 ? "" : "es"} apostaron · ¡todo se define en la pregunta final!`,
    hostOrderWas: "🔀 El orden correcto era", hostOrderPerfect: (p, n) => `${p} de ${n} jugador${n === 1 ? "" : "es"} acertaron la secuencia completa (+300 de bono)`,
    hostPollFoot: "Encuesta en vivo con el público · 100 pts por participar 🙌",
    hostEnd: "Fin del juego", hostChampions: "Campeones",
  },
  en: {
    speech: "en-US",
    joinTitle: "Enter the code on the big screen", phCode: "CODE", phName: "Your name",
    phEmail: "Your email", phPhone: "WhatsApp (optional)",
    lgpd: "I agree to receive brand news by email/WhatsApp. Data handled under privacy law.",
    joinBtn: "Join the arena 🎮", back: "← back",
    errJoin: "Fill in the 4-letter code and your name.",
    errRoom: "Room not found. Check the code on the big screen.",
    inTitle: "You are in!", inSub: "Watch the big screen, the show is about to start...",
    reconnecting: "📶 Unstable connection, reconnecting...", reconnected: "✅ Reconnected!",
    kickTitle: "Your session has ended", kickSub: "The production team closed your session in this room.", kickBack: "Back to start",
    count: {
      reflex: ["⚡", "Reflex mode!", "Tap ONLY when the screen turns green"],
      rate: ["⭐", "Rate it!", "Give the experience your score"],
      vm: ["🔎", "True or Myth!", "Only two options, choose wisely"],
      order: ["🔀", "Sort it!", "Tap the items in the right order"],
      bet: ["🎲", "Place your bet!", "How much do you trust your final answer?"],
      dbl: ["✖2", "DOUBLE POINTS!", "The final question is coming..."],
      quiz: ["🧠", "Get ready!", "The question is coming..."],
    },
    answer: "Answer!", vote: "🗳 Vote!", dblPlay: "✖2 DOUBLE points!", lookUp: "Watch the big screen!",
    sent: "Sent!", sentSub: "The faster you are, the more points. Watch the big screen.",
    rateQ: (m) => `How was the ${m} experience?`, rateHint: "tap the number of stars · +50 pts",
    rateOk: "Thanks!", rateOkSub: "Your score is on the big screen.",
    betQ: "How much do you bet you will get the final question right?", betAmts: ["No bet", "100 points", "300 points", "500 points"],
    betRule: "Right answer: win the bet. Wrong: lose it.",
    betOk: "Bet placed!", betOkSub: "It counts on the final question. Trust yourself!",
    betOnTable: (n) => `${n} points on the table`, betResolve: "It all comes down to the final question!",
    noBet: "No bet", noBetSub: "Playing it safe on the final question.",
    orderTap: "🔀 Tap the items in the right order", undo: "↩ undo",
    orderSent: "Sequence sent!", orderSentSub: "Watch the big screen for the right order.",
    orderPerfect: "Perfect sequence!", orderHits: (h) => `${h} of 4 in the right spot`,
    waitGreen: "wait for green...", tapNow: "TAP NOW! ⚡", tooEarly: "😬 too early! -100",
    timeUp: "Time is up", nextUp: "Get ready for the next one!",
    missed: "Not this time", goNext: "Go get the next one!", early: "Too early!",
    youAre: (p) => `You are in ${p}${p === 1 ? "st" : p === 2 ? "nd" : p === 3 ? "rd" : "th"} place`, place: (p) => `${p}${p === 1 ? "st" : p === 2 ? "nd" : p === 3 ? "rd" : "th"} place`, pts: "pts", points: "points",
    canTurn: "you can still turn it around!", ptsIn: "Points secured!", crowdDecided: "The crowd has decided!",
    crowdRate: (v) => `Crowd score: ${v}`, podiumSoon: "Get ready for the podium!",
    playedLive: "I played live!", shareHint: "📸 Screenshot it and post to your story!",
    right: ["Nailed it!", "That is what we like!", "Champion!"],
    wrong: ["So close!", "Breathe and come back!", "Almost!"],
    rounds: { quiz: "🧠 Quiz", reflex: "⚡ Reflex", poll: "🗳 Crowd vote", rate: "⭐ Rating", vm: "🔎 True or Myth", order: "🔀 Sort it", bet: "🎲 Bet" },
    hostCode: "Type the code on your phone", hostScan: "or scan and join right away 📱",
    hostWaiting: "Waiting for players...", hostOpen: "Arena open",
    hostStart: (n) => `Start the show · ${n} player${n === 1 ? "" : "s"} 🚀`,
    hostReady: "get ready!", hostDbl: "DOUBLE POINTS ✖2", hostAnswered: "answered", hostSentN: "sent",
    hostWaitGreen: "WAIT FOR GREEN...", hostTapNow: "NOW! TAP! ⚡", hostEarlyWarn: "Tap before green and you lose points 👀",
    hostRateT: "From 1 to 5 stars, how was it?", hostRateSub: "Vote on your phone", hostRated: "rated",
    hostBetT: "How much do you bet you will get the final question right?", hostBetSub: "Right: win the bet. Wrong: lose it. Choose on your phone", hostBets: "bets",
    hostOrderNote: "Build the right sequence on your phone 📱",
    hostResult: "Results", hostResultDbl: "Results · DOUBLE points ✖2", hostPoll: "🗳 The crowd has decided",
    hostRank: "🏆 Leaderboard", hostFast: "⚡ Reflex · fastest fingers", hostNoTap: "Nobody tapped in time 😅",
    hostRateBig: "⭐ Experience score", hostRateN: (n) => `${n} live ratings from the crowd`,
    hostBetsClosed: "🎲 Bets are closed", hostBetsInfo: (nB) => `points at stake · ${nB} player${nB === 1 ? "" : "s"} placed bets · it all comes down to the final question!`,
    hostOrderWas: "🔀 The right order was", hostOrderPerfect: (p, n) => `${p} of ${n} player${n === 1 ? "" : "s"} got the full sequence (+300 bonus)`,
    hostPollFoot: "Live crowd poll · 100 pts for taking part 🙌",
    hostEnd: "Game over", hostChampions: "Champions",
  },
};
const pickLang = (x) => (LOCALES[x] ? x : null);
let LANG = pickLang((new URLSearchParams(location.search).get("lang") || "").toLowerCase())
  || pickLang((navigator.language || "").slice(0, 2).toLowerCase()) || "pt";
const L = () => LOCALES[LANG];
const setLang = (l) => { if (LOCALES[l]) LANG = l; };

/* ---------------- tema dinâmico (cores da marca em CSS vars) ---------------- */
function hexToRgb(hex) {
  const h = hex.replace("#", "");
  const f = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const n = parseInt(f, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}
function shade(hex, pct) {
  const { r, g, b } = hexToRgb(hex);
  const t = pct < 0 ? 0 : 255, p = Math.abs(pct);
  const c = (v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0");
  return "#" + c(r + (t - r) * p) + c(g + (t - g) * p) + c(b + (t - b) * p);
}
function lum(hex) {
  const { r, g, b } = hexToRgb(hex);
  const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
function applyTheme(c1, c2) {
  const root = document.documentElement.style;
  root.setProperty("--c1", c1);
  root.setProperty("--c2", c2);
  root.setProperty("--c1l", shade(c1, 0.28));
  root.setProperty("--on-c1", lum(c1) > 0.45 ? "#101114" : "#FFFFFF");
  const { r, g, b } = hexToRgb(c1);
  root.setProperty("--glow", `rgba(${r},${g},${b},.38)`);
  const base = lum(c1) < 0.5 ? shade(c1, -0.78) : "#0D0E12";
  root.setProperty("--bg", shade(base, -0.35));
}
const monogram = (m) => (m || "T3i").trim().split(/\s+/).map((w) => w[0]).join("").slice(0, 3).toUpperCase();

/* ---------------- áudio sintetizado ---------------- */
const AudioSt = { ctx: null, muted: false };
function ac() {
  if (!AudioSt.ctx) { try { AudioSt.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
  if (AudioSt.ctx && AudioSt.ctx.state === "suspended") AudioSt.ctx.resume();
  return AudioSt.ctx;
}
function tone(freq, dur, o) {
  o = o || {};
  if (AudioSt.muted) return;
  const ctx = ac(); if (!ctx) return;
  const t0 = ctx.currentTime + (o.when || 0);
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = o.type || "sine";
  osc.frequency.setValueAtTime(freq, t0);
  if (o.slideTo) osc.frequency.exponentialRampToValueAtTime(o.slideTo, t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(o.gain || 0.12, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(g); g.connect(ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}
function noiseBurst(dur, o) {
  o = o || {};
  if (AudioSt.muted) return;
  const ctx = ac(); if (!ctx) return;
  const t0 = ctx.currentTime + (o.when || 0);
  const buf = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const s = ctx.createBufferSource(); s.buffer = buf;
  const g = ctx.createGain(); g.gain.value = o.gain || 0.1;
  s.connect(g); g.connect(ctx.destination); s.start(t0);
}
const SFX = {
  tick: () => tone(880, 0.06, { type: "square", gain: 0.06 }),
  qStart: () => { tone(392, 0.12); tone(523, 0.12, { when: 0.1 }); tone(659, 0.2, { when: 0.2, gain: 0.14 }); },
  right: () => { tone(659, 0.1, { gain: 0.16 }); tone(880, 0.22, { when: 0.09, gain: 0.16 }); },
  wrong: () => tone(196, 0.35, { type: "sawtooth", gain: 0.1, slideTo: 110 }),
  reveal: () => { tone(523, 0.12, { gain: 0.13 }); tone(659, 0.12, { when: 0.1 }); tone(784, 0.3, { when: 0.2, gain: 0.15 }); },
  go: () => tone(1318, 0.25, { type: "square", gain: 0.2 }),
  drum: () => { for (let i = 0; i < 10; i++) noiseBurst(0.05, { gain: 0.08, when: i * 0.09 }); },
  fanfare: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.35, { when: i * 0.14, gain: 0.16, type: "triangle" })),
  pop: () => tone(700, 0.07, { type: "triangle", gain: 0.1, slideTo: 1000 }),
  stars: () => [784, 988, 1175, 1318, 1568].forEach((f, i) => tone(f, 0.14, { when: i * 0.08, gain: 0.12, type: "triangle" })),
  countdown: () => {
    tone(523, 0.15, { gain: 0.18, type: "triangle" });
    tone(523, 0.15, { when: 1.05, gain: 0.18, type: "triangle" });
    tone(523, 0.15, { when: 2.1, gain: 0.18, type: "triangle" });
    tone(1046, 0.45, { when: 3.1, gain: 0.2, type: "triangle" });
  },
};

/* ---------------- locutor (voz) ---------------- */
const VoiceSt = { enabled: CFG.VOICE_ENABLED !== false };
function speak(text, rate) {
  if (!VoiceSt.enabled || !text) return;
  try {
    const u = new SpeechSynthesisUtterance(text);
    const langTag = L().speech;
    u.lang = langTag; u.rate = rate || 1.05; u.pitch = 1.02;
    const vs = window.speechSynthesis.getVoices();
    const v = vs.find((x) => x.lang && x.lang.toLowerCase().startsWith(langTag.toLowerCase().slice(0, 4)))
      || vs.find((x) => x.lang && x.lang.toLowerCase().startsWith(langTag.slice(0, 2).toLowerCase()));
    if (v) u.voice = v;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  } catch (e) {}
}

/* ---------------- efeitos visuais ---------------- */
const FX = (() => {
  const pCanvas = document.getElementById("fx-particles");
  const bCanvas = document.getElementById("fx-burst");
  const eLayer = document.getElementById("fx-emoji");
  const pCtx = pCanvas.getContext("2d");
  const bCtx = bCanvas.getContext("2d");
  let W = 0, H = 0, parts = [], bursts = [], burstTimer = null, ambientOn = false;
  function resize() {
    W = pCanvas.width = bCanvas.width = window.innerWidth;
    H = pCanvas.height = bCanvas.height = window.innerHeight;
  }
  window.addEventListener("resize", resize); resize();
  function ambient(c1, c2) {
    parts = Array.from({ length: 26 }, () => ({
      x: Math.random() * W, y: Math.random() * H, r: 1 + Math.random() * 2.5,
      vx: (Math.random() - 0.5) * 0.25, vy: -0.1 - Math.random() * 0.25,
      col: Math.random() > 0.5 ? c1 : c2, a: 0.12 + Math.random() * 0.2,
    }));
    ambientOn = true;
  }
  function stopAmbient() { ambientOn = false; pCtx.clearRect(0, 0, W, H); }
  function fireworks(colors, ms) {
    const burst = () => {
      const cx = W * (0.15 + Math.random() * 0.7), cy = H * (0.12 + Math.random() * 0.4);
      const col = colors[Math.floor(Math.random() * colors.length)];
      for (let i = 0; i < 46; i++) {
        const a = (Math.PI * 2 * i) / 46 + Math.random() * 0.2, v = 2.5 + Math.random() * 3.5;
        bursts.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, col, r: 2 + Math.random() * 2 });
      }
      noiseBurst(0.25, { gain: 0.07 });
    };
    burst();
    clearInterval(burstTimer);
    burstTimer = setInterval(burst, 700);
    setTimeout(() => clearInterval(burstTimer), ms || 8000);
  }
  function emojiDrop(emoji, n) {
    for (let i = 0; i < (n || 1); i++) {
      const s = document.createElement("span");
      s.textContent = emoji;
      s.style.left = 4 + Math.random() * 92 + "%";
      s.style.fontSize = 26 + Math.random() * 26 + "px";
      s.style.animationDuration = 2.6 + Math.random() * 2 + "s";
      eLayer.appendChild(s);
      setTimeout(() => s.remove(), 5200);
    }
    SFX.pop();
  }
  (function loop() {
    if (ambientOn) {
      pCtx.clearRect(0, 0, W, H);
      for (const p of parts) {
        p.x += p.vx; p.y += p.vy;
        if (p.y < -10) { p.y = H + 10; p.x = Math.random() * W; }
        if (p.x < -10) p.x = W + 10; if (p.x > W + 10) p.x = -10;
        pCtx.globalAlpha = p.a; pCtx.fillStyle = p.col;
        pCtx.beginPath(); pCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2); pCtx.fill();
      }
      pCtx.globalAlpha = 1;
    }
    bCtx.clearRect(0, 0, W, H);
    bursts = bursts.filter((p) => p.life > 0);
    for (const p of bursts) {
      p.vy += 0.05; p.x += p.vx; p.y += p.vy; p.life -= 0.016;
      bCtx.globalAlpha = Math.max(0, p.life);
      bCtx.fillStyle = p.col;
      bCtx.beginPath(); bCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2); bCtx.fill();
    }
    bCtx.globalAlpha = 1;
    requestAnimationFrame(loop);
  })();
  return { ambient, stopAmbient, fireworks, emojiDrop };
})();

function showBanner(text, ms) {
  const b = document.getElementById("banner");
  b.textContent = text;
  b.classList.remove("hidden");
  clearTimeout(showBanner._t);
  showBanner._t = setTimeout(() => b.classList.add("hidden"), ms || 5000);
}

/* ---------------- constantes de jogo ---------------- */
const OPT = [
  { color: "#E0443A", shape: "▲" },
  { color: "#2D7FF9", shape: "◆" },
  { color: "#E8A312", shape: "●" },
  { color: "#27AE60", shape: "■" },
];
const AVATARS = ["😎", "🦁", "🚀", "🔥", "👑", "🐉", "⚡", "🍀", "🎯", "🤖", "🦄", "🏆"];
const RX_EMOJIS = ["🔥", "❤️", "😂", "👏", "🤯", "⚡"];

/* ---------------- bancos de perguntas ---------------- */
const BANKS = {
  marca: {
    label: "Universo da marca",
    quiz: (m) => [
      { p: `O que mais atrai o público em uma experiência da ${m}?`, o: ["Filas paradas", "Tecnologia interativa", "Panfletos", "Silêncio"], c: 1 },
      { p: "Quantos segundos dura a atenção média em um estande comum?", o: ["8 segundos", "2 minutos", "10 minutos", "1 hora"], c: 0 },
      { p: "O que transforma um brinde em lembrança?", o: ["Ser genérico", "Ser personalizado", "Ser escondido", "Ser caro"], c: 1 },
      { p: `Qual valor combina mais com a ${m}?`, o: ["Ficar parado", "Inovação", "Fazer igual", "Distância"], c: 1 },
      { p: `Quem joga na arena da ${m} sente:`, o: ["Tédio", "Adrenalina", "Sono", "Frio"], c: 1 },
      { p: "Depois de uma boa experiência, o público:", o: ["Esquece", "Posta e comenta", "Reclama", "Vai embora"], c: 1 },
    ],
    polls: (m) => [
      { p: `Qual experiência a ${m} deveria trazer no próximo evento?`, o: ["Robô no estande", "Foto com IA", "Game no telão", "Brinde na hora"] },
      { p: "O que faz um evento ser inesquecível?", o: ["As pessoas", "As experiências", "A comida", "Os brindes"] },
    ],
  },
  futebol: {
    label: "Futebol",
    quiz: () => [
      { p: "Quantos jogadores um time tem em campo?", o: ["9", "10", "11", "12"], c: 2 },
      { p: "Quantas Copas do Mundo o Brasil venceu?", o: ["3", "4", "5", "6"], c: 2 },
      { p: "Quanto tempo dura um tempo de jogo?", o: ["30 min", "40 min", "45 min", "60 min"], c: 2 },
      { p: "O que significa levar cartão vermelho?", o: ["Advertência", "Expulsão", "Falta", "Impedimento"], c: 1 },
      { p: "Qual país sediou a Copa de 2022?", o: ["Rússia", "Catar", "EUA", "Japão"], c: 1 },
      { p: "Pelé marcou mais de quantos gols na carreira?", o: ["500", "700", "1000", "1500"], c: 2 },
    ],
    polls: () => [
      { p: "Qual o melhor jeito de ver futebol?", o: ["No estádio", "Em casa com amigos", "No bar", "Pelo celular"] },
      { p: "O que não pode faltar no dia de jogo?", o: ["Camisa do time", "Churrasco", "Amigos", "Superstição"] },
    ],
  },
  anos2000: {
    label: "Anos 2000",
    quiz: () => [
      { p: "Qual aparelho tocava MP3 e virou febre?", o: ["Walkman", "iPod", "Discman", "Rádio"], c: 1 },
      { p: "Qual rede social pedia depoimento no perfil?", o: ["Facebook", "MySpace", "Orkut", "MSN"], c: 2 },
      { p: "O que era o 'toque polifônico'?", o: ["Dança", "Toque de celular", "Jogo", "Penteado"], c: 1 },
      { p: "Qual programa tinha o famoso 'chamar atenção'?", o: ["ICQ", "MSN Messenger", "Skype", "WhatsApp"], c: 1 },
      { p: "Celular icônico que 'não quebrava':", o: ["iPhone 3G", "Nokia 1100", "Motorola V3", "BlackBerry"], c: 1 },
      { p: "O que se alugava na locadora?", o: ["Livro", "Fita e DVD", "CD de música", "Videogame"], c: 1 },
    ],
    polls: () => [
      { p: "O que mais dá saudade dos anos 2000?", o: ["Orkut", "MSN", "Toque polifônico", "Lan house"] },
      { p: "Qual moda dos anos 2000 podia voltar?", o: ["Calça baixa", "Óculos colorido", "Gel no cabelo", "Nenhuma!"] },
    ],
  },
  tech: {
    label: "Tecnologia e inovação",
    quiz: () => [
      { p: "O que significa a sigla IA?", o: ["Internet Ativa", "Inteligência Artificial", "Interface Aberta", "Informação Automática"], c: 1 },
      { p: "Qual empresa criou o iPhone?", o: ["Samsung", "Google", "Apple", "Microsoft"], c: 2 },
      { p: "O que um QR Code faz?", o: ["Toca música", "Abre um link ao escanear", "Carrega bateria", "Tira foto"], c: 1 },
      { p: "O que é um robô humanoide?", o: ["Robô com forma humana", "Drone", "Carro autônomo", "Aspirador"], c: 0 },
      { p: "Qual destas é uma moeda digital?", o: ["Bitcoin", "Dólar", "Euro", "Real"], c: 0 },
      { p: "O que o 5G melhora no celular?", o: ["A câmera", "A velocidade da internet", "A bateria", "O tamanho"], c: 1 },
    ],
    polls: () => [
      { p: "Qual tecnologia mais impressiona você?", o: ["IA", "Robôs", "Realidade virtual", "Carros autônomos"] },
      { p: "O futuro vai ter mais:", o: ["Robôs", "Telas", "Voz", "Hologramas"] },
    ],
  },
  geral: {
    label: "Conhecimentos gerais",
    quiz: () => [
      { p: "Qual é o maior país do mundo?", o: ["China", "EUA", "Rússia", "Canadá"], c: 2 },
      { p: "Quantos estados tem o Brasil?", o: ["24", "25", "26", "27"], c: 2 },
      { p: "Qual planeta é conhecido como planeta vermelho?", o: ["Vênus", "Marte", "Júpiter", "Saturno"], c: 1 },
      { p: "Quem pintou a Mona Lisa?", o: ["Van Gogh", "Picasso", "Da Vinci", "Michelangelo"], c: 2 },
      { p: "Qual é o rio mais extenso do mundo?", o: ["Nilo", "Amazonas", "Yangtzé", "Mississippi"], c: 1 },
      { p: "Quantos minutos tem um dia?", o: ["1240", "1440", "1640", "2440"], c: 1 },
    ],
    polls: () => [
      { p: "Qual superpoder você escolheria?", o: ["Voar", "Ficar invisível", "Ler mentes", "Viajar no tempo"] },
      { p: "Melhor companhia pra um evento:", o: ["Amigos", "Família", "Colegas", "Vou sozinho mesmo"] },
    ],
  },
};

function locutorPack(marca, showName) {
  if (LANG === "es") {
    return {
      abertura: `¡Señoras y señores, bienvenidos a ${showName}! ¡Tomen el celular, ingresen el código de la pantalla y preparen el dedo!`,
      rodadas: [`¡Vale! ¡Demuestra que conoces el universo ${marca}!`, "¡Atención, llega la próxima ronda!", "¡El juego está que arde, vamos!"],
      reflexo: "¡Atención! ¡Toca solo cuando la pantalla esté verde!",
      vm: "¿Verdad o mito? ¡Piensa rápido y responde en tu celular!",
      ordene: "¡Ahora toca ordenar! ¡Arma la secuencia correcta en tu celular!",
      aposta: "¡Hora de apostar! ¿Cuánto confías en tu respuesta final?",
      dobro: "¡Ronda final con puntos dobles! ¡Todo puede cambiar!",
      rate: "¡Última ronda! ¡Califica la experiencia con estrellas en tu celular!",
      podio: `Llegó la hora de la verdad en ${showName}. ¡Redoble de tambores!`,
      campeao: (nome) => `¡Y el gran campeón es... ${nome}!`,
      nota: (avg) => `¡La experiencia recibió una nota de ${avg}!`,
    };
  }
  if (LANG === "en") {
    return {
      abertura: `Ladies and gentlemen, welcome to ${showName}! Grab your phone, enter the code on the big screen and get your finger ready!`,
      rodadas: [`Game on! Show us you know the ${marca} universe!`, "Heads up, next round coming!", "The game is on fire, let's go!"],
      reflexo: "Attention! Tap only when the screen turns green!",
      vm: "True or myth? Think fast and answer on your phone!",
      ordene: "Time to sort! Build the right sequence on your phone!",
      aposta: "Time to bet! How much do you trust your final answer?",
      dobro: "Final round with double points! Everything can change!",
      rate: "Last round! Rate the experience with stars on your phone!",
      podio: `The moment of truth at ${showName}. Drum roll!`,
      campeao: (nome) => `And the champion is... ${nome}!`,
      nota: (avg) => `The experience scored ${avg}!`,
    };
  }
  return {
    abertura: `Senhoras e senhores, sejam bem-vindos ao ${showName}! Peguem o celular, entrem com o código do telão e preparem o dedo!`,
    rodadas: [
      `Valendo! Mostra que você conhece o universo ${marca}!`,
      "Atenção, próxima rodada chegando!",
      "O jogo tá pegando fogo, bora!",
    ],
    reflexo: "Atenção! Toque só quando a tela ficar verde!",
    vm: "Verdade ou mito? Pensa rápido e responde no celular!",
    ordene: "Agora é o Ordene! Monte a sequência certa no seu celular!",
    aposta: "Hora de apostar! Quanto você confia no seu taco pra pergunta final?",
    dobro: "Rodada final valendo o dobro de pontos! Tudo pode mudar!",
    rate: "Última rodada! Avalie a experiência com estrelas no seu celular!",
    podio: `Chegou a hora da verdade no ${showName}. Rufem os tambores!`,
    campeao: (nome) => `E o grande campeão é... ${nome}!`,
    nota: (avg) => `A experiência ganhou nota ${String(avg).replace(".", " ponto ")}!`,
  };
}

/* rodadas extras: Verdade ou Mito e Ordene */
const VM_BANK = (m) => [
  { p: "A atenção média do público em um estande comum passa de 5 minutos.", o: ["Verdade", "Mito"], c: 1 },
  { p: `Experiência boa vira assunto: quem participa da ${m} comenta e posta depois.`, o: ["Verdade", "Mito"], c: 0 },
  { p: "O cérebro decide em poucos segundos se algo merece atenção.", o: ["Verdade", "Mito"], c: 0 },
];
const ORDER_BANK = () => [
  { p: "Monte a jornada perfeita do público no evento:", items: ["Ver de longe e se aproximar", "Entrar na experiência", "Participar e pontuar", "Postar e comentar depois"] },
];
const BET_AMOUNTS = [0, 100, 300, 500];

/* ---------------- pontuação (funções puras, cobertas por teste de unidade) ----------------
   Toda a matemática de pontos vive aqui, sem estado: o goReveal do Host e a
   Edge Function usam as mesmas regras. Mudou regra de pontos? Muda AQUI. */
const Scoring = {
  /* fração de velocidade: 1 respondeu na hora, 0 respondeu no fim do tempo */
  speed(remainingMs, totalMs) { return clamp(remainingMs / totalMs, 0, 1); },
  /* quiz e V ou Mito: base 500 + até 500 de velocidade + streak (n>=2 vale n*120),
     tudo multiplicado no valendo dobro; a aposta entra por fora do dobro */
  quizGain(speed, streak, mult, bet) {
    return (500 + Math.round(500 * speed) + (streak >= 2 ? streak * 120 : 0)) * (mult || 1) + (bet || 0);
  },
  betLoss(score, bet) { return Math.max(0, score - (bet || 0)); },
  reflexGain(ms) { return Math.max(100, 1100 - ms); },
  earlyPenalty(score) { return Math.max(0, score - 100); },
  orderHits(perm) { let h = 0; for (let i = 0; i < perm.length; i++) if (perm[i] === i) h++; return h; },
  orderGain(hits, total) { return hits * 250 + (hits === total ? 300 : 0); },
  pollGain() { return 100; },
  rateGain() { return 50; },
  betAmount(c) { return BET_AMOUNTS[c] || 0; },
};

/* ---------------- pontuação autoritativa (Edge Function opcional) ----------------
   Com SCORE_URL configurado, as respostas também vão pra Edge Function, que
   carimba o horário com o relógio DO SERVIDOR e valida a janela da rodada.
   No reveal o host usa essas respostas; o canal vira só transporte de estado.
   Sem SCORE_URL (ou com a função fora do ar) tudo cai no fluxo atual. */
const ScoreApi = {
  token: "",
  enabled() { return !!CFG.SCORE_URL; },
  async call(body, timeoutMs) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeoutMs || 4000);
    try {
      const res = await fetch(CFG.SCORE_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: ctrl.signal,
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) { return null; } finally { clearTimeout(t); }
  },
  async create(room) {
    const r = await this.call({ op: "create", room });
    this.token = (r && r.token) || "";
    if (!this.token) console.warn("ScoreApi: create falhou, seguindo com pontuação local");
    return !!this.token;
  },
  round(info) {
    if (!this.token) return;
    this.call({ op: "round", token: this.token, ...info });
  },
  answer(room, ri, att, pid, a) {
    this.call({ op: "answer", room, ri, att, pid, a }, 6000);
  },
  async results(room, ri, att) {
    if (!this.token) return null;
    const r = await this.call({ op: "results", token: this.token, room, ri, att }, 2500);
    return r && r.answers ? r.answers : null;
  },
};
/* ---------------- geração de perguntas por IA (via proxy, com fallback) ---------------- */
async function aiQuestions(marca, tema, n) {
  /* o endpoint é um proxy do cliente: a API key mora no servidor dele,
     nunca neste client. Qualquer falha derruba pro banco local */
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    const res = await fetch(CFG.AI_PROXY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ marca, tema, n, lang: LANG }),
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error("proxy " + res.status);
    const data = await res.json();
    const list = (data && Array.isArray(data.quiz) ? data.quiz : [])
      .filter((q) => q && typeof q.p === "string" && q.p.trim()
        && Array.isArray(q.o) && q.o.length === 4 && q.o.every((o) => typeof o === "string" && o.trim())
        && Number.isInteger(q.c) && q.c >= 0 && q.c < 4)
      .map((q) => ({ p: q.p.trim().slice(0, 160), o: q.o.map((o) => o.trim().slice(0, 60)), c: q.c }));
    if (list.length < 2) throw new Error("resposta inválida do proxy");
    return list;
  } finally { clearTimeout(timer); }
}
/* ================================================================ TRANSPORTE: Supabase Realtime (produção) ou bus local (demo) ================================================================ */

const HAS_SUPA = !!(CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY && window.supabase);
let supa = null;
if (HAS_SUPA) {
  try { supa = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY); } catch (e) { console.error(e); }
}

function SupabaseTransport(code, meta) {
  /* reconexão automática: backoff exponencial + retry imediato quando o
     navegador volta a ficar online; onReady dispara só na primeira conexão,
     onReconnect nas seguintes, onDown quando o canal cai */
  let ch = null, closed = false, everConnected = false, retry = 0, retryTimer = null;
  const api = {
    mode: "supabase",
    onMsg: null, onPresence: null, onReady: null, onReconnect: null, onDown: null,
    ready: false,
    send(msg) { try { ch && ch.send({ type: "broadcast", event: "game", payload: msg }); } catch (e) {} },
    presenceList() {
      try { return ch ? Object.values(ch.presenceState()).flat() : []; } catch (e) { return []; }
    },
    leave() {
      closed = true;
      clearTimeout(retryTimer);
      window.removeEventListener("online", onOnline);
      if (ch) { try { supa.removeChannel(ch); } catch (e) {} ch = null; }
    },
  };
  function scheduleReconnect() {
    if (closed) return;
    clearTimeout(retryTimer);
    const delay = Math.min(15000, 1000 * Math.pow(2, retry++)) + Math.random() * 400;
    retryTimer = setTimeout(connect, delay);
  }
  function onOnline() {
    if (!closed && !api.ready) { clearTimeout(retryTimer); connect(); }
  }
  function connect() {
    if (closed) return;
    if (ch) { try { supa.removeChannel(ch); } catch (e) {} ch = null; }
    const myCh = supa.channel("arena-" + code, { config: { presence: { key: meta.pid }, broadcast: { self: false } } });
    ch = myCh;
    myCh.on("broadcast", { event: "game" }, ({ payload }) => api.onMsg && api.onMsg(payload));
    myCh.on("presence", { event: "sync" }, () => api.onPresence && api.onPresence(api.presenceList()));
    myCh.subscribe(async (status) => {
      if (closed || myCh !== ch) return;
      if (status === "SUBSCRIBED") {
        try { await myCh.track(meta); } catch (e) {}
        api.ready = true; retry = 0;
        api.onPresence && api.onPresence(api.presenceList());
        if (!everConnected) { everConnected = true; if (api.onReady) api.onReady(); }
        else if (api.onReconnect) api.onReconnect();
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
        const wasReady = api.ready;
        api.ready = false;
        if (wasReady && api.onDown) api.onDown();
        scheduleReconnect();
      }
    });
  }
  window.addEventListener("online", onOnline);
  connect();
  return api;
}

/* bus local (mesma aba) para modo demonstração */
const LocalBus = { channels: {} };
function LocalTransport(code, meta) {
  const key = "arena-" + code;
  if (!LocalBus.channels[key]) LocalBus.channels[key] = { subs: [], presence: {} };
  const chan = LocalBus.channels[key];
  const api = {
    mode: "local",
    onMsg: null, onPresence: null, onReady: null, onReconnect: null, onDown: null,
    ready: true,
    send(msg) { setTimeout(() => chan.subs.forEach((s) => s !== api && s.onMsg && s.onMsg(msg)), 30); },
    presenceList() { return Object.values(chan.presence); },
    leave() {
      chan.subs = chan.subs.filter((s) => s !== api);
      delete chan.presence[meta.pid];
      chan.subs.forEach((s) => s.onPresence && s.onPresence(Object.values(chan.presence)));
    },
    _emitPresence() { chan.subs.forEach((s) => s.onPresence && s.onPresence(Object.values(chan.presence))); },
  };
  chan.subs.push(api);
  chan.presence[meta.pid] = meta;
  setTimeout(() => { api._emitPresence(); if (api.onReady) api.onReady(); }, 50);
  return api;
}

function makeTransport(code, meta) {
  return HAS_SUPA ? SupabaseTransport(code, meta) : LocalTransport(code, meta);
}

/* ---------------- bots (modo demonstração) ---------------- */
const BOT_NAMES = ["Marina", "Gabriel", "Julia", "Rafa", "Bia", "Xande", "Tony", "Duda"];
function spawnBots(code, n) {
  const bots = [];
  for (let i = 0; i < n; i++) {
    const pid = "bot-" + rid();
    const meta = { pid, role: "player", name: BOT_NAMES[i % BOT_NAMES.length], avatar: AVATARS[i % AVATARS.length], bot: true };
    const tr = LocalTransport(code, meta);
    const bot = { pid, meta, tr, skill: 0.35 + Math.random() * 0.5 };
    tr.onMsg = (msg) => {
      if (msg.type !== "state") return;
      const st = msg.st;
      /* reage uma vez por fase/rodada: o heartbeat reenvia o mesmo estado */
      const sig = st.phase + ":" + st.ri;
      if (sig === bot._sig) return;
      bot._sig = sig;
      if (st.phase === "play") {
        const delay = 900 + Math.random() * 6000;
        clearTimeout(bot._t);
        bot._t = setTimeout(() => {
          if (st.roundType === "quiz" || st.roundType === "vm") {
            const n = st.q && st.q.o ? st.q.o.length : 4;
            const right = Math.random() < bot.skill;
            const c = right ? st.q.c : Math.floor(Math.random() * n);
            tr.send({ type: "answer", pid, ri: st.ri, a: { c, at: Date.now() } });
          } else if (st.roundType === "poll" || st.roundType === "bet") {
            tr.send({ type: "answer", pid, ri: st.ri, a: { c: Math.floor(Math.random() * 4), at: Date.now() } });
          } else if (st.roundType === "order") {
            let perm;
            if (Math.random() < bot.skill * 0.7) perm = [0, 1, 2, 3];
            else perm = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
            tr.send({ type: "answer", pid, ri: st.ri, a: { perm, at: Date.now() } });
          } else if (st.roundType === "rate") {
            tr.send({ type: "answer", pid, ri: st.ri, a: { c: 4 + (Math.random() > 0.4 ? 1 : 0), at: Date.now() } });
          } else if (st.roundType === "reflex") {
            const wait = Math.max(0, st.goAt - Date.now()) + 180 + Math.random() * 700;
            clearTimeout(bot._t2);
            bot._t2 = setTimeout(() => {
              tr.send({ type: "answer", pid, ri: st.ri, a: { ms: Math.round(180 + Math.random() * 700), at: Date.now() } });
            }, wait);
          }
        }, st.roundType === "reflex" ? 10 : delay);
        if (Math.random() < 0.5) {
          setTimeout(() => tr.send({ type: "rx", pid, emoji: RX_EMOJIS[Math.floor(Math.random() * RX_EMOJIS.length)] }), 1500 + Math.random() * 8000);
        }
      }
      if (st.phase === "podium" && Math.random() < 0.8) {
        setTimeout(() => tr.send({ type: "rx", pid, emoji: "🎉" }), 500 + Math.random() * 3000);
      }
    };
    bots.push(bot);
  }
  return bots;
}

/* ---------------- leads (captura real + CSV) ---------------- */
const Leads = {
  local: [],
  async save(room, lead) {
    this.local.push({ room, ...lead, created_at: new Date().toISOString() });
    if (supa) {
      try { await supa.from("arena_leads").insert({ room, name: lead.name, email: lead.email || null, phone: lead.phone || null, optin: !!lead.optin }); }
      catch (e) { console.warn("lead insert falhou", e); }
    }
  },
  async fetch(room) {
    if (supa) {
      try {
        const { data } = await supa.from("arena_leads").select("*").eq("room", room).order("created_at");
        if (data && data.length) return data;
      } catch (e) {}
    }
    return this.local.filter((l) => l.room === room);
  },
  async exportCsv(room, marca) {
    const rows = await this.fetch(room);
    const head = "nome;email;telefone;optin;quando";
    const body = rows.map((r) => [r.name, r.email || "", r.phone || "", r.optin ? "sim" : "nao", r.created_at || ""].map((v) => String(v).replace(/;/g, ",")).join(";"));
    const csv = [head].concat(body).join("\n");
    const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `leads-arena-${(marca || "t3i").toLowerCase().replace(/\s+/g, "-")}-${room}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    return rows.length;
  },
};
/* ---------------- histórico de shows (métricas por ativação) ---------------- */
const ShowStore = {
  KEY: "t3i-arena-shows",
  localList() {
    try { return JSON.parse(localStorage.getItem(this.KEY)) || []; } catch (e) { return []; }
  },
  async save(rec) {
    try {
      const l = this.localList();
      l.unshift(rec);
      localStorage.setItem(this.KEY, JSON.stringify(l.slice(0, 30)));
    } catch (e) {}
    if (supa) {
      try { await supa.from("arena_shows").insert({ room: rec.code, marca: rec.marca, data: rec }); }
      catch (e) { console.warn("show save falhou", e); }
    }
  },
  async list() {
    if (supa) {
      try {
        const { data } = await supa.from("arena_shows").select("data").order("created_at", { ascending: false }).limit(30);
        if (data && data.length) return data.map((d) => d.data).filter(Boolean);
      } catch (e) {}
    }
    return this.localList();
  },
};

/* ================================================================ HOST (TELÃO) ================================================================ */

const Host = {
  code: "", tr: null, cfgBrand: null, roteiro: [], content: null,
  phase: "lobby", ri: 0, endsAt: 0, goAt: 0, reveal: null,
  scores: {}, streaks: {}, names: {}, answers: {}, rxCount: {},
  stats: { rounds: [], startedAt: 0 }, bots: [], timers: {}, loopId: null,
  paused: false,

  /* ---------- setup ---------- */
  renderSetup() {
    applyTheme(CFG.BRAND_DEFAULT.cor1, CFG.BRAND_DEFAULT.cor2);
    FX.stopAmbient();
    const bankOpts = Object.keys(BANKS).map((k) => `<option value="${k}">${BANKS[k].label}</option>`).join("");
    app.innerHTML = `
      <div class="topbar">
        <span class="brand sg">T<em>3</em>i <span style="font-weight:500;color:var(--muted)">ARENA</span></span>
        <button class="btn-mini btn" id="back">← início</button>
      </div>
      <div class="stage"><div class="stage-inner setup">
        <h2 class="sg">Montar o show</h2>
        <p class="desc">${HAS_SUPA ? "Modo produção: multiplayer real via Supabase." : "⚠ Modo demonstração: sem Supabase configurado, o show roda com jogadores virtuais (bots). Perfeito pra apresentar em reunião."}</p>
        <div class="col">
          <input class="inp" id="marca" placeholder="Marca do cliente" value="">
          <input class="inp" id="slogan" placeholder="Slogan da campanha (opcional)">
          <div class="row">
            <div class="colorbox"><input type="color" id="cor1" value="${CFG.BRAND_DEFAULT.cor1}"><span>Cor 1</span></div>
            <div class="colorbox"><input type="color" id="cor2" value="${CFG.BRAND_DEFAULT.cor2}"><span>Cor 2</span></div>
          </div>
          <div class="row">
            <input class="inp" id="logo" placeholder="URL do logo pro telão (opcional)" value="${esc(CFG.BRAND_DEFAULT.logoUrl || "")}">
            <label class="inp" style="flex:0 0 auto;display:flex;align-items:center;gap:8px;cursor:pointer">📁 arquivo
              <input type="file" id="logofile" accept="image/png,image/jpeg,image/svg+xml,image/webp" class="hidden">
            </label>
          </div>
          <div id="logoprev-row" class="hidden" style="display:flex;align-items:center;gap:10px">
            <img id="logoprev" style="height:40px;max-width:140px;object-fit:contain;background:rgba(255,255,255,.9);border-radius:8px;padding:4px 8px" alt="">
            <button class="link-btn" id="logoclear">remover arquivo</button>
          </div>
          <div class="row">
            <select class="inp" id="banco">${bankOpts}</select>
            <select class="inp" id="nq"><option value="3">3 perguntas</option><option value="5" selected>5 perguntas</option><option value="6">6 perguntas</option></select>
          </div>
          <select class="inp" id="lang">
            <option value="pt" ${LANG === "pt" ? "selected" : ""}>Show em português</option>
            <option value="es" ${LANG === "es" ? "selected" : ""}>Show en español</option>
            <option value="en" ${LANG === "en" ? "selected" : ""}>Show in English</option>
          </select>
          <p style="color:var(--muted);font-size:12.5px">O idioma vale pro telão, pros celulares e pro locutor. Os bancos de perguntas são em português: pra outros idiomas, edite as perguntas ou gere com IA.</p>
          <div class="row">
            <button class="toggle on" id="tg-reflex"><span class="em">⚡</span> Reflexo ✓</button>
            <button class="toggle on" id="tg-poll"><span class="em">🗳</span> Votação ✓</button>
          </div>
          <div class="row">
            <button class="toggle on" id="tg-vm"><span class="em">🔎</span> V ou Mito ✓</button>
            <button class="toggle on" id="tg-order"><span class="em">🔀</span> Ordene ✓</button>
            <button class="toggle on" id="tg-bet"><span class="em">🎲</span> Aposta ✓</button>
          </div>
          <p style="color:var(--muted);font-size:12.5px">A última pergunta do quiz sempre vale dobro. Com a Aposta ligada, o público aposta pontos nela.</p>
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
              <b class="sg" style="font-size:13px;color:var(--muted);letter-spacing:.1em;text-transform:uppercase">Perguntas do show</b>
              <span><button class="link-btn" id="ai-q">✨ gerar com IA</button> · <button class="link-btn" id="add-q">+ adicionar pergunta</button></span>
            </div>
            <div class="col" id="qlist"></div>
          </div>
          <button class="btn btn-primary" id="go" disabled>Abrir a arena →</button>
          <button class="btn btn-ghost" id="attract-btn" style="font-size:14px;padding:13px 24px">✨ Modo atração (tela de espera)</button>
        </div>
      </div></div>`;
    const st = { reflex: true, poll: true, vm: true, order: true, bet: true, quiz: [], logoData: "" };
    const marcaEl = qs("#marca");
    const loadBank = () => {
      const b = BANKS[qs("#banco").value];
      const m = marcaEl.value.trim() || "a marca";
      st.quiz = b.quiz(m).map((q) => ({ ...q, o: q.o.slice() }));
      renderQ();
    };
    const renderQ = () => {
      const n = +qs("#nq").value;
      qs("#qlist").innerHTML = st.quiz.slice(0, Math.max(n, st.quiz.length)).map((q, i) => `
        <div class="qedit" data-i="${i}">
          <div class="qhead"><b>Pergunta ${i + 1}${i >= n ? " (fora do show)" : ""}</b><button class="link-btn del" data-i="${i}">remover</button></div>
          <input class="qp" data-i="${i}" value="${esc(q.p)}">
          <div class="opts">
            ${q.o.map((o, j) => `<label><input type="radio" name="c${i}" ${q.c === j ? "checked" : ""} data-i="${i}" data-j="${j}" class="cr"><input class="qo" data-i="${i}" data-j="${j}" value="${esc(o)}"></label>`).join("")}
          </div>
        </div>`).join("");
      qsa(".qp").forEach((el) => el.oninput = () => st.quiz[+el.dataset.i].p = el.value);
      qsa(".qo").forEach((el) => el.oninput = () => st.quiz[+el.dataset.i].o[+el.dataset.j] = el.value);
      qsa(".cr").forEach((el) => el.onchange = () => st.quiz[+el.dataset.i].c = +el.dataset.j);
      qsa(".del").forEach((el) => el.onclick = () => { st.quiz.splice(+el.dataset.i, 1); renderQ(); });
      qs("#go").disabled = !marcaEl.value.trim() || st.quiz.length < 2;
    };
    qs("#back").onclick = () => Router.landing();
    qs("#banco").onchange = loadBank;
    qs("#nq").onchange = renderQ;
    marcaEl.oninput = () => { qs("#go").disabled = !marcaEl.value.trim() || st.quiz.length < 2; };
    qs("#add-q").onclick = () => { st.quiz.push({ p: "Nova pergunta", o: ["Opção A", "Opção B", "Opção C", "Opção D"], c: 0 }); renderQ(); };
    /* logo por arquivo: vira dataURL local, sem depender de URL externa */
    qs("#logofile").onchange = (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      if (f.size > 400 * 1024) { showBanner("Logo muito pesado: use um arquivo de até 400KB", 5000); e.target.value = ""; return; }
      const rd = new FileReader();
      rd.onload = () => {
        st.logoData = rd.result;
        qs("#logoprev").src = st.logoData;
        qs("#logoprev-row").classList.remove("hidden");
      };
      rd.readAsDataURL(f);
    };
    qs("#logoclear").onclick = () => {
      st.logoData = "";
      qs("#logofile").value = "";
      qs("#logoprev-row").classList.add("hidden");
    };
    qs("#attract-btn").onclick = () => {
      const marca = marcaEl.value.trim();
      this.renderAttract({
        marca: marca || CFG.BRAND_DEFAULT.marca,
        c1: qs("#cor1").value, c2: qs("#cor2").value,
        logoUrl: st.logoData || qs("#logo").value.trim(),
        showName: marca ? "Arena " + marca : "T3i ARENA",
        slogan: qs("#slogan").value.trim(),
      });
    };
    qs("#ai-q").onclick = async (e) => {
      const btn = e.currentTarget;
      if (!CFG.AI_PROXY_URL) {
        showBanner("Configure AI_PROXY_URL no config.js pra gerar perguntas com IA (guia no README)", 6000);
        return;
      }
      if (btn.dataset.busy) return;
      btn.dataset.busy = "1";
      btn.textContent = "✨ gerando...";
      try {
        const qz = await aiQuestions(marcaEl.value.trim() || "a marca", BANKS[qs("#banco").value].label, +qs("#nq").value);
        st.quiz = qz;
        renderQ();
        showBanner("✨ Perguntas geradas pela IA. Revise o conteúdo antes de abrir a arena!", 6000);
      } catch (err) {
        console.warn("IA indisponível", err);
        showBanner("IA indisponível agora. Seguindo com o banco local de perguntas.", 5000);
      }
      delete btn.dataset.busy;
      btn.textContent = "✨ gerar com IA";
    };
    const bindToggle = (id, key, em, lbl) => {
      qs(id).onclick = (e) => {
        st[key] = !st[key];
        e.currentTarget.classList.toggle("on", st[key]);
        e.currentTarget.innerHTML = `<span class="em">${em}</span> ${lbl} ${st[key] ? "✓" : ""}`;
      };
    };
    bindToggle("#tg-reflex", "reflex", "⚡", "Reflexo");
    bindToggle("#tg-poll", "poll", "🗳", "Votação");
    bindToggle("#tg-vm", "vm", "🔎", "V ou Mito");
    bindToggle("#tg-order", "order", "🔀", "Ordene");
    bindToggle("#tg-bet", "bet", "🎲", "Aposta");
    qs("#go").onclick = () => {
      ac();
      setLang(qs("#lang").value);
      const marca = marcaEl.value.trim();
      const nq = +qs("#nq").value;
      const bank = BANKS[qs("#banco").value];
      const showName = `Arena ${marca}`;
      this.cfgBrand = {
        marca, c1: qs("#cor1").value, c2: qs("#cor2").value,
        logoUrl: st.logoData || qs("#logo").value.trim(), showName, lang: LANG,
        slogan: qs("#slogan").value.trim() || `A experiência ${marca} que faz o público parar, participar e lembrar.`,
      };
      this.content = { locutor: locutorPack(marca, showName) };
      const quizzes = st.quiz.slice(0, nq).map((q) => ({ type: "quiz", q }));
      /* a última pergunta vira a rodada final valendo dobro (com aposta antes, se ligada) */
      const finalQ = quizzes.length >= 2 ? quizzes.pop() : null;
      this.roteiro = quizzes;
      if (st.reflex) this.roteiro.splice(Math.ceil(this.roteiro.length / 2), 0, { type: "reflex" });
      if (st.vm) VM_BANK(marca).forEach((q) => this.roteiro.push({ type: "vm", q }));
      if (st.order) ORDER_BANK().forEach((q) => {
        let disp;
        do { disp = [0, 1, 2, 3].sort(() => Math.random() - 0.5); } while (disp.every((v, i) => v === i));
        this.roteiro.push({ type: "order", q: { p: q.p, items: q.items.slice(), disp } });
      });
      if (st.poll) bank.polls(marca).forEach((q) => this.roteiro.push({ type: "poll", q }));
      if (finalQ) {
        finalQ.double = true;
        if (st.bet) this.roteiro.push({ type: "bet" });
        this.roteiro.push(finalQ);
      }
      this.roteiro.push({ type: "rate" });
      this.startRoom();
    };
    loadBank();
  },

  /* ---------- modo atração (tela de espera entre sessões) ---------- */
  renderAttract(b) {
    applyTheme(b.c1, b.c2);
    FX.ambient(b.c1, b.c2);
    const tags = ["🧠 Quiz valendo pontos", "⚡ Reflexo em milissegundos", "🗳 A plateia decide ao vivo", "🎲 Aposte na sua resposta", "🏆 Pódio com fogos", "📱 Seu celular é o controle"];
    const ov = document.createElement("div");
    ov.className = "attract";
    ov.innerHTML = `
      <div class="attract-inner">
        ${b.logoUrl ? `<img class="logo-img" src="${esc(b.logoUrl)}" alt="">` : `<span class="mono sg">${monogram(b.marca)}</span>`}
        <h1 class="grad-text sg">${esc(b.showName)}</h1>
        <p class="atag sg anim-pop" id="atag">${tags[0]}</p>
        <div class="ajoin">
          <div class="qr" id="attract-qr"></div>
          <p>Escaneie e aguarde · o show já vai começar</p>
        </div>
        <p class="ahint">toque na tela pra voltar à montagem</p>
      </div>`;
    document.body.appendChild(ov);
    let i = 0;
    clearInterval(this.timers.attract);
    this.timers.attract = setInterval(() => {
      const el = qs("#atag", ov);
      if (!el) return clearInterval(this.timers.attract);
      i = (i + 1) % tags.length;
      el.textContent = tags[i];
      el.classList.remove("anim-pop"); void el.offsetWidth; el.classList.add("anim-pop");
    }, 3500);
    try {
      if (window.QRCode) new window.QRCode(qs("#attract-qr", ov), { text: location.href, width: 148, height: 148, colorDark: "#0D0E12", colorLight: "#FFFFFF" });
      else qs(".ajoin", ov).style.display = "none";
    } catch (e) { qs(".ajoin", ov).style.display = "none"; }
    ov.onclick = () => {
      clearInterval(this.timers.attract);
      FX.stopAmbient();
      applyTheme(CFG.BRAND_DEFAULT.cor1, CFG.BRAND_DEFAULT.cor2);
      ov.remove();
    };
  },

  /* ---------- sala ---------- */
  startRoom() {
    this.code = newCode();
    this.scores = {}; this.streaks = {}; this.names = {}; this.answers = {}; this.rxCount = {}; this.banned = {};
    this.stats = { rounds: [], startedAt: 0 };
    this.phase = "lobby"; this.ri = 0; this.att = 0; this.reveal = null; this.paused = false; this._saved = false;
    applyTheme(this.cfgBrand.c1, this.cfgBrand.c2);
    FX.ambient(this.cfgBrand.c1, this.cfgBrand.c2);
    this.tr = makeTransport(this.code, { pid: "host", role: "host" });
    this.tr.onMsg = (m) => this.onMsg(m);
    this.tr.onPresence = () => { if (this.phase === "lobby") this.renderLobby(); };
    this.tr.onReady = () => this.pushState();
    this.tr.onDown = () => showBanner("📶 Telão reconectando, o show continua...", 4000);
    this.tr.onReconnect = () => { showBanner("✅ Telão reconectado", 2500); this.pushState(); };
    /* painel do operador: janela separada conversando por BroadcastChannel */
    this.opConnected = false;
    try {
      this.op = new BroadcastChannel("t3i-arena-op-" + this.code);
      this.op.onmessage = (ev) => this.onOpMsg(ev.data);
    } catch (e) { this.op = null; }
    if (!HAS_SUPA) this.bots = spawnBots(this.code, CFG.DEMO_BOTS || 6);
    if (ScoreApi.enabled()) ScoreApi.create(this.code);
    /* escala: emojis chegam agregados numa fila e caem no telão em lotes,
       senão 200 celulares reagindo ao mesmo tempo travam o render */
    this._rxQueue = {};
    clearInterval(this._rxFlushId);
    this._rxFlushId = setInterval(() => this.flushRx(), 300);
    this.loopId = setInterval(() => this.tickLoop(), 250);
    this.render();
  },
  flushRx() {
    const q = this._rxQueue || {};
    let shown = 0;
    for (const [emoji, n] of Object.entries(q)) {
      if (!n || shown >= 8) break;
      const drop = Math.min(n, 4, 8 - shown);
      FX.emojiDrop(emoji, drop);
      shown += drop;
    }
    /* o excedente visual é descartado; a contagem real segue em rxCount */
    for (const k of Object.keys(q)) q[k] = 0;
  },
  exitRoom() {
    clearInterval(this.loopId);
    clearInterval(this._rxFlushId);
    Object.values(this.timers).forEach(clearTimeout);
    if (this.op) { try { this.op.postMessage({ type: "op-close" }); this.op.close(); } catch (e) {} this.op = null; }
    if (this.tr) this.tr.leave();
    this.bots.forEach((b) => b.tr.leave());
    this.bots = [];
    try { window.speechSynthesis.cancel(); } catch (e) {}
    Router.landing();
  },

  roster() {
    const pres = this.tr ? this.tr.presenceList().filter((p) => p.role === "player" && !this.banned[p.pid]) : [];
    for (const p of pres) if (!this.names[p.pid]) this.names[p.pid] = { name: String(p.name || "Jogador").slice(0, 14), avatar: AVATARS.includes(p.avatar) ? p.avatar : "🎮" };
    return Object.keys(this.names).map((pid) => ({
      pid, ...this.names[pid],
      score: this.scores[pid] || 0,
      answered: !!(this.answers[this.ri] && this.answers[this.ri][pid]),
    })).sort((a, b) => b.score - a.score);
  },
  leaderboard() {
    return Object.keys(this.names)
      .map((pid) => ({ pid, ...this.names[pid], score: this.scores[pid] || 0 }))
      .sort((a, b) => b.score - a.score).slice(0, 10);
  },

  onMsg(m) {
    /* host autoritativo: tudo que chega do canal é validado aqui.
       Um client malicioso ainda fala no canal (a chave anon é pública),
       mas não consegue forjar pontuação, estourar limites nem spammar */
    if (!m || typeof m !== "object" || typeof m.pid !== "string" || !m.pid) {
      if (m && m.type === "hello") this.pushState();
      return;
    }
    if (m.type === "hello") { this.pushState(); return; }
    if (this.banned && this.banned[m.pid]) return;
    if (m.type === "join") {
      if (!this.names[m.pid] && Object.keys(this.names).length >= (CFG.MAX_PLAYERS || 300)) return;
      const name = String(m.name || "").trim().slice(0, 14) || "Jogador";
      const avatar = AVATARS.includes(m.avatar) ? m.avatar : "🎮";
      this.names[m.pid] = { name, avatar };
      if (this.phase === "lobby") this.renderLobby();
      return;
    }
    if (m.type === "rx") {
      if (!RX_EMOJIS.includes(m.emoji) && m.emoji !== "🎉") return;
      const now = Date.now();
      if (!this._rxLast) this._rxLast = {};
      if (now - (this._rxLast[m.pid] || 0) < 800) return;
      this._rxLast[m.pid] = now;
      this.rxCount[m.emoji] = (this.rxCount[m.emoji] || 0) + 1;
      if (this._rxQueue) this._rxQueue[m.emoji] = (this._rxQueue[m.emoji] || 0) + 1;
      else FX.emojiDrop(m.emoji, 1);
      return;
    }
    if (m.type === "answer") {
      if (this.phase !== "play" || m.ri !== this.ri) return;
      const a = this.validateAnswer(this.roteiro[this.ri], m.a);
      if (!a) return;
      if (!this.answers[m.ri]) this.answers[m.ri] = {};
      if (!this.answers[m.ri][m.pid]) {
        this.answers[m.ri][m.pid] = a;
        this.updateAnsweredCounter();
        /* todo mundo respondeu: encerra a rodada em 1,5s em vez de esperar
           o relógio, mantendo o ritmo do show (reflexo tem janela própria) */
        const r = this.roteiro[this.ri];
        if (r && r.type !== "reflex" && !this.paused) {
          const total = this.roster().length;
          if (total > 0 && Object.keys(this.answers[m.ri]).length >= total && this.endsAt - Date.now() > 1500) {
            this.endsAt = Date.now() + 1500;
          }
        }
      }
    }
  },

  /* valida payload e carimba o horário com o relógio do HOST: o `at` que o
     player manda não é usado pra nada, então adiantar o relógio do celular
     não compra bônus de velocidade */
  validateAnswer(r, a) {
    if (!r || !a || typeof a !== "object") return null;
    const at = Date.now();
    if (r.type === "reflex") {
      if (a.early) return { early: true, at };
      if (typeof a.ms !== "number" || !isFinite(a.ms)) return null;
      /* chegada antes do verde (com folga de latência) só acontece forjada */
      if (at < this.goAt - 300) return { early: true, at };
      return { ms: Math.round(clamp(a.ms, 80, T.RXWINDOW)), at };
    }
    if (r.type === "order") {
      const p = a.perm;
      if (!Array.isArray(p) || p.length !== 4) return null;
      const seen = new Set();
      for (const x of p) {
        if (!Number.isInteger(x) || x < 0 || x > 3 || seen.has(x)) return null;
        seen.add(x);
      }
      return { perm: p.slice(), at };
    }
    const c = a.c;
    if (!Number.isInteger(c)) return null;
    if (r.type === "rate") return c >= 1 && c <= 5 ? { c, at } : null;
    const nOpts = r.q && r.q.o ? r.q.o.length : 4;
    return c >= 0 && c < nOpts ? { c, at } : null;
  },

  pushState() {
    if (!this.tr) return;
    this._lastPush = Date.now();
    const r = this.roteiro[this.ri];
    this.tr.send({
      type: "state",
      st: {
        phase: this.phase, ri: this.ri, att: this.att || 0, total: this.roteiro.length,
        roundType: r ? r.type : "quiz", q: r && r.q ? r.q : null, double: !!(r && r.double),
        endsAt: this.endsAt, goAt: this.goAt, hostNow: Date.now(),
        brand: { marca: this.cfgBrand.marca, c1: this.cfgBrand.c1, c2: this.cfgBrand.c2, showName: this.cfgBrand.showName, lang: this.cfgBrand.lang },
        reveal: this.reveal,
      },
    });
    this.pushOpState();
  },

  /* ---------- painel do operador ---------- */
  pushOpState() {
    if (!this.op) return;
    try {
      this.op.postMessage({
        type: "op-state",
        code: this.code, marca: this.cfgBrand.marca,
        phase: this.phase, ri: this.ri, total: this.roteiro.length,
        roundType: this.roteiro[this.ri] ? this.roteiro[this.ri].type : "",
        paused: this.paused,
        roster: this.roster().map((p) => ({ pid: p.pid, name: p.name, avatar: p.avatar, score: p.score, answered: p.answered })),
        rx: Object.values(this.rxCount).reduce((a, b) => a + b, 0),
        leads: Leads.local.filter((l) => l.room === this.code).length,
      });
    } catch (e) {}
  },
  onOpMsg(m) {
    if (!m || typeof m !== "object") return;
    if (m.type === "op-hello") { this.opConnected = true; this.pushOpState(); this.renderTopbar(); return; }
    if (m.type === "op-bye") { this.opConnected = false; this.renderTopbar(); return; }
    if (m.type !== "op-cmd") return;
    if (m.cmd === "start" && this.phase === "lobby") { ac(); this.start(); }
    else if (m.cmd === "skip" && (this.phase === "count" || this.phase === "play" || this.phase === "reveal")) this.skip();
    else if (m.cmd === "pause" && (this.phase === "play" || this.phase === "reveal")) this.togglePause();
    else if (m.cmd === "repeat" && (this.phase === "play" || this.phase === "reveal") && this.roteiro[this.ri]) {
      delete this.answers[this.ri];
      this.paused = false;
      this.startCount(this.ri);
    }
    else if (m.cmd === "voice") { VoiceSt.enabled = !VoiceSt.enabled; if (!VoiceSt.enabled) try { window.speechSynthesis.cancel(); } catch (e) {} }
    else if (m.cmd === "mute") { AudioSt.muted = !AudioSt.muted; }
    else if (m.cmd === "exit") { this.exitRoom(); }
    else if (m.cmd === "emoji" && (RX_EMOJIS.includes(m.emoji) || m.emoji === "🎉")) {
      this.rxCount[m.emoji] = (this.rxCount[m.emoji] || 0) + 3;
      FX.emojiDrop(m.emoji, 3);
    }
    else if (m.cmd === "kick" && typeof m.pid === "string" && this.names[m.pid]) {
      this.banned[m.pid] = true;
      delete this.names[m.pid]; delete this.scores[m.pid]; delete this.streaks[m.pid];
      if (this.tr) this.tr.send({ type: "kick", pid: m.pid });
      if (this.phase === "lobby") this.renderLobby();
      this.pushOpState();
    }
  },

  /* ---------- máquina de estados ---------- */
  tickLoop() {
    const now = Date.now();
    /* heartbeat: reenvia o estado periodicamente pra sincronizar quem entrou
       atrasado ou reconectou; roda mesmo com o show pausado */
    if (now - (this._lastPush || 0) >= T.HEARTBEAT) this.pushState();
    if (this.paused || this._revealing) return;
    if (this.phase === "count" && now >= this.endsAt) this.startPlay();
    else if (this.phase === "play" && now >= this.endsAt) this.goReveal();
    else if (this.phase === "reveal" && now >= this.endsAt) {
      if (this.ri + 1 < this.roteiro.length) this.startCount(this.ri + 1);
      else this.goPodium();
    }
    if (this.phase === "play") this.updateTimerBar();
  },
  start() {
    this.stats.startedAt = Date.now();
    speak(this.content.locutor.abertura);
    this.startCount(0);
  },
  startCount(i) {
    /* att = época da tentativa: repetição da mesma rodada incrementa, e é
       isso que faz os celulares liberarem a resposta de novo */
    this.att = i === this.ri && this.phase !== "lobby" ? (this.att || 0) + 1 : 0;
    this.ri = i; this.phase = "count"; this.reveal = null;
    const r = this.roteiro[i];
    this.endsAt = Date.now() + T.COUNT;
    this.goAt = r.type === "reflex" ? this.endsAt + 2500 + Math.random() * 3500 : 0;
    SFX.countdown();
    const loc = this.content.locutor;
    if (r.type === "rate") speak(loc.rate);
    else if (r.type === "reflex") speak(loc.reflexo);
    else if (r.type === "bet") speak(loc.aposta);
    else if (r.type === "order") speak(loc.ordene);
    else if (r.type === "vm" && (!this.roteiro[i - 1] || this.roteiro[i - 1].type !== "vm")) speak(loc.vm);
    else if (r.double) speak(loc.dobro);
    else if (i > 0 && r.type !== "vm") speak(loc.rodadas[i % loc.rodadas.length]);
    this.pushState(); this.render();
  },
  playDur(r) {
    if (r.type === "rate") return T.RATE;
    if (r.type === "reflex") return T.RXWINDOW;
    if (r.type === "bet") return Math.min(10000, T.QUESTION);
    return T.QUESTION;
  },
  startPlay() {
    const r = this.roteiro[this.ri];
    this.phase = "play";
    if (r.type === "reflex") this.endsAt = this.goAt + T.RXWINDOW;
    else {
      this.endsAt = Date.now() + this.playDur(r);
      if (r.q && r.type !== "order") speak(r.q.p, 1.12);
    }
    if (ScoreApi.enabled()) {
      ScoreApi.round({
        room: this.code, ri: this.ri, att: this.att || 0, type: r.type,
        nOpts: r.q && r.q.o ? r.q.o.length : 4, endsAt: this.endsAt, goAt: this.goAt || 0,
      });
    }
    SFX.qStart();
    this.pushState(); this.render();
    if (r.type === "reflex") {
      this.timers.go = setTimeout(() => {
        const el = qs("#reflex-screen");
        if (el) { el.classList.remove("wait"); el.classList.add("go"); qs("#reflex-title").textContent = L().hostTapNow; SFX.go(); }
      }, Math.max(0, this.goAt - Date.now()));
    }
  },
  async goReveal() {
    const r = this.roteiro[this.ri];
    let ans = this.answers[this.ri] || {};
    /* pontuação autoritativa: usa as respostas validadas pelo servidor;
       se a função estiver fora do ar, cai nas respostas do canal */
    if (ScoreApi.enabled() && ScoreApi.token) {
      this._revealing = true;
      try {
        const remote = await ScoreApi.results(this.code, this.ri, this.att || 0);
        if (remote) {
          ans = {};
          for (const [pid, a] of Object.entries(remote)) {
            const va = this.validateAnswer(r, a);
            if (va) ans[pid] = { ...va, at: typeof a.at === "number" ? a.at : va.at };
          }
        }
      } finally { this._revealing = false; }
      /* operador repetiu/pulou/encerrou a sala durante o fetch: aborta */
      if (this.phase !== "play" || !this.tr) return;
    }
    const stat = { type: r.type, p: r.q ? r.q.p : null };
    let rv = { type: r.type };

    if (r.type === "quiz" || r.type === "vm") {
      const nOpts = r.q.o.length;
      const dist = new Array(nOpts).fill(0);
      const mult = r.double ? 2 : 1;
      const bets = this.bets || {};
      let hot = null, sumResp = 0, nResp = 0;
      for (const [pid, a] of Object.entries(ans)) {
        if (a.c >= 0 && a.c < nOpts) { dist[a.c]++; sumResp += clamp(T.QUESTION - (this.endsAt - a.at), 0, T.QUESTION); nResp++; }
        const bet = bets[pid] || 0;
        if (a.c === r.q.c) {
          this.streaks[pid] = (this.streaks[pid] || 0) + 1;
          const stk = this.streaks[pid];
          this.scores[pid] = (this.scores[pid] || 0) + Scoring.quizGain(Scoring.speed(this.endsAt - a.at, T.QUESTION), stk, mult, bet);
          if (stk >= 2 && (!hot || stk > hot.stk)) hot = { pid, stk };
        } else {
          this.streaks[pid] = 0;
          if (bet) this.scores[pid] = Scoring.betLoss(this.scores[pid] || 0, bet);
        }
        delete bets[pid];
      }
      /* apostou e não respondeu: a aposta cai do mesmo jeito */
      if (this.bets) {
        for (const [pid, bet] of Object.entries(bets)) if (bet) this.scores[pid] = Scoring.betLoss(this.scores[pid] || 0, bet);
        this.bets = null;
      }
      const tot = dist.reduce((a, b) => a + b, 0);
      rv = { ...rv, dist, correct: r.q.c, double: !!r.double };
      if (hot && this.names[hot.pid]) showBanner(`🔥 ${this.names[hot.pid].name} está em chamas! ${hot.stk} seguidas`);
      Object.assign(stat, { dist, respostas: tot, pctAcerto: tot ? Math.round((dist[r.q.c] / tot) * 100) : 0, tempoMedioMs: nResp ? Math.round(sumResp / nResp) : 0 });
    }
    if (r.type === "bet") {
      this.bets = {};
      for (const [pid, a] of Object.entries(ans)) this.bets[pid] = Scoring.betAmount(a.c);
      const nB = Object.values(this.bets).filter((v) => v > 0).length;
      const total = Object.values(this.bets).reduce((a, b) => a + b, 0);
      rv = { ...rv, nB, total };
      Object.assign(stat, { nB, total });
    }
    if (r.type === "order") {
      let perfect = 0, n = 0;
      for (const [pid, a] of Object.entries(ans)) {
        if (!a.perm) continue;
        n++;
        const hits = Scoring.orderHits(a.perm);
        if (hits === 4) perfect++;
        this.scores[pid] = (this.scores[pid] || 0) + Scoring.orderGain(hits, 4);
      }
      rv = { ...rv, items: r.q.items, perfect, n };
      Object.assign(stat, { perfect, n });
    }
    if (r.type === "reflex") {
      const times = [];
      for (const [pid, a] of Object.entries(ans)) {
        if (a.early) { this.scores[pid] = Scoring.earlyPenalty(this.scores[pid] || 0); continue; }
        if (typeof a.ms === "number") {
          times.push({ pid, ms: a.ms, ...this.names[pid] });
          this.scores[pid] = (this.scores[pid] || 0) + Scoring.reflexGain(a.ms);
        }
      }
      times.sort((a, b) => a.ms - b.ms);
      rv = { ...rv, times: times.slice(0, 5) };
      Object.assign(stat, { recordeMs: times[0] ? times[0].ms : null, recordista: times[0] ? times[0].name : null, participantes: times.length });
    }
    if (r.type === "poll") {
      const dist = [0, 0, 0, 0];
      for (const a of Object.values(ans)) if (a.c >= 0 && a.c < 4) dist[a.c]++;
      for (const pid of Object.keys(ans)) this.scores[pid] = (this.scores[pid] || 0) + Scoring.pollGain();
      const tot = Math.max(1, dist.reduce((a, b) => a + b, 0));
      rv = { ...rv, dist };
      Object.assign(stat, { dist, opcoes: r.q.o, pct: dist.map((n) => Math.round((n / tot) * 100)) });
    }
    if (r.type === "rate") {
      let sum = 0, n = 0;
      for (const [pid, a] of Object.entries(ans)) {
        if (a.c >= 1 && a.c <= 5) { sum += a.c; n++; }
        this.scores[pid] = (this.scores[pid] || 0) + Scoring.rateGain();
      }
      const avg = n ? Math.round((sum / n) * 10) / 10 : 0;
      rv = { ...rv, avg, n };
      Object.assign(stat, { avg, n });
      SFX.stars();
      speak(this.content.locutor.nota(avg));
    }
    this.stats.rounds.push(stat);
    rv.leaderboard = this.leaderboard();
    this.reveal = rv;
    this.phase = "reveal";
    this.endsAt = Date.now() + T.REVEAL;
    if (r.type !== "rate") SFX.reveal();
    this.pushState(); this.render();
  },
  goPodium() {
    this.phase = "podium"; this.endsAt = 0;
    this.reveal = { type: "final", leaderboard: this.leaderboard() };
    if (!this._saved) { this._saved = true; ShowStore.save(this.buildReport()); }
    speak(this.content.locutor.podio);
    const top = this.reveal.leaderboard;
    if (top[0]) this.timers.champ = setTimeout(() => speak(this.content.locutor.campeao(top[0].name)), 4400);
    this.pushState(); this.render();
  },
  skip() { this.paused = false; this.endsAt = Date.now() - 1; },
  togglePause() {
    this.paused = !this.paused;
    if (this.paused) this._pauseLeft = this.endsAt - Date.now();
    else this.endsAt = Date.now() + Math.max(0, this._pauseLeft || 0);
    this.renderTopbar();
  },

  /* ---------- renderização ---------- */
  topbarHtml() {
    const r = this.roteiro[this.ri];
    const lbl = !r ? "" : L().rounds[r.type] || r.type;
    return `
      <div class="topbar">
        <span class="brand sg">T<em>3</em>i <span style="font-weight:500;color:var(--muted)">ARENA</span>
          ${this.phase !== "lobby" ? `<span class="sub">${lbl} · sala ${this.code}${this.tr && this.tr.mode === "local" ? " · demo" : ""}</span>` : ""}
        </span>
        <div class="actions">
          ${this.opConnected ? `<span class="pill">🎛 operador conectado</span>` : `
          <button class="btn btn-mini" id="tb-op">🎛 operador</button>
          <button class="btn btn-mini" id="tb-voice">${VoiceSt.enabled ? "🎙 locutor" : "🎙 off"}</button>
          <button class="btn btn-mini" id="tb-mute">${AudioSt.muted ? "🔇" : "🔊"}</button>
          ${this.phase === "play" || this.phase === "reveal" ? `<button class="btn btn-mini" id="tb-pause">${this.paused ? "▶ retomar" : "⏸ pausar"}</button>` : ""}
          ${this.phase === "play" ? `<button class="btn btn-mini" id="tb-skip">⏭ encerrar</button>` : ""}
          <button class="btn btn-mini" id="tb-exit">Sair</button>`}
        </div>
      </div>`;
  },
  bindTopbar() {
    const b = (id, fn) => { const el = qs(id); if (el) el.onclick = fn; };
    b("#tb-op", () => window.open(location.pathname + "?painel=1&sala=" + this.code, "arena-op-" + this.code, "width=430,height=780"));
    b("#tb-voice", () => { VoiceSt.enabled = !VoiceSt.enabled; if (!VoiceSt.enabled) try { window.speechSynthesis.cancel(); } catch (e) {} this.renderTopbar(); });
    b("#tb-mute", () => { AudioSt.muted = !AudioSt.muted; ac(); this.renderTopbar(); });
    b("#tb-skip", () => this.skip());
    b("#tb-pause", () => this.togglePause());
    b("#tb-exit", () => this.exitRoom());
    /* escape hatch do telão limpo: se a janela do operador morrer sem avisar,
       dois cliques na marca trazem os controles de volta */
    const br = qs(".topbar .brand");
    if (br) br.ondblclick = () => { this.opConnected = false; this.renderTopbar(); };
  },
  renderTopbar() {
    const tb = qs(".topbar");
    if (tb) { tb.outerHTML = this.topbarHtml(); this.bindTopbar(); }
  },
  render() {
    if (this.phase === "lobby") return this.renderLobby();
    const r = this.roteiro[this.ri];
    let inner = "";
    if (this.phase === "count") {
      const lbl = (L().rounds[r.type] || r.type) + (r.double ? " · " + L().hostDbl : "");
      inner = `<div class="count"><span class="pill hot">${lbl} · ${L().hostReady}</span><div class="num grad-text sg anim-zoom" id="cnum">3</div></div>`;
    } else if (this.phase === "play") inner = this.playHtml(r);
    else if (this.phase === "reveal") inner = this.revealHtml(r);
    else if (this.phase === "podium") inner = this.podiumHtml();
    app.innerHTML = this.topbarHtml() + `<div class="stage"><div class="stage-inner">${inner}</div></div>`;
    this.bindTopbar();
    if (this.phase === "count") {
      clearInterval(this.timers.cn);
      this.timers.cn = setInterval(() => {
        const el = qs("#cnum");
        if (!el) return clearInterval(this.timers.cn);
        const n = Math.max(1, Math.ceil((this.endsAt - Date.now()) / 1100));
        if (el.textContent !== String(n)) { el.textContent = n; el.classList.remove("anim-zoom"); void el.offsetWidth; el.classList.add("anim-zoom"); }
      }, 80);
    }
    if (this.phase === "podium") this.runPodiumSeq();
  },

  renderLobby() {
    if (this.phase !== "lobby") return;
    /* throttle: com centenas de presenças chegando, re-renderiza no máximo
       a cada 400ms, com uma chamada final agendada pra não perder o último */
    const now = Date.now();
    if (now - (this._lobbyAt || 0) < 400) {
      clearTimeout(this.timers.lobby);
      this.timers.lobby = setTimeout(() => this.renderLobby(), 450 - (now - this._lobbyAt));
      return;
    }
    this._lobbyAt = now;
    const b = this.cfgBrand;
    const roster = this.roster();
    app.innerHTML = this.topbarHtml() + `
      <div class="stage"><div class="stage-inner lobby">
        <div class="logo-row">
          ${b.logoUrl ? `<img class="logo-img" src="${esc(b.logoUrl)}" alt="">` : `<span class="mono">${monogram(b.marca)}</span>`}
          <span class="pill">${L().hostOpen}</span>
        </div>
        <h1 class="grad-text">${esc(b.showName)}</h1>
        <p class="slogan">${esc(b.slogan)}</p>
        <div class="join-row">
          <div>
            <p class="hint">${L().hostCode}</p>
            <div class="code">${this.code.split("").map((c, i) => `<span class="anim-pop" style="animation-delay:${i * 0.08}s">${c}</span>`).join("")}</div>
          </div>
          <div style="display:flex;flex-direction:column;align-items:center">
            <div class="qr" id="qr"></div>
            <span class="qr-hint">${L().hostScan}</span>
          </div>
        </div>
        <div class="players" id="players"></div>
        <button class="btn btn-primary" id="start" ${roster.length ? "" : "disabled"}>${L().hostStart(roster.length)}</button>
      </div></div>`;
    this.bindTopbar();
    qs("#players").innerHTML = roster.length
      ? roster.map((p) => `<span class="chip">${p.avatar} ${esc(p.name)}</span>`).join("")
      : `<span style="color:var(--muted);font-size:15px">${L().hostWaiting}</span>`;
    qs("#start").onclick = () => { ac(); this.start(); };
    /* o QR já entra com a sala preenchida: escaneou, só cadastrar e jogar */
    const joinUrl = location.origin + location.pathname + "?sala=" + this.code + "&lang=" + (this.cfgBrand.lang || "pt");
    try {
      if (window.QRCode) new window.QRCode(qs("#qr"), { text: joinUrl, width: 132, height: 132, colorDark: "#0D0E12", colorLight: "#FFFFFF" });
      else qs("#qr").parentElement.style.display = "none";
    } catch (e) { qs("#qr").parentElement.style.display = "none"; }
  },

  playHtml(r) {
    if (r.type === "reflex") {
      const go = Date.now() >= this.goAt;
      return `<div class="reflex ${go ? "go" : "wait"}" id="reflex-screen">
        <h1 class="sg" id="reflex-title">${go ? L().hostTapNow : L().hostWaitGreen}</h1>
        <p id="reflex-sub">${L().hostEarlyWarn}</p></div>`;
    }
    if (r.type === "rate") {
      return `<div style="max-width:760px;margin:0 auto">
        <span class="pill hot">${L().rounds.rate}</span>
        <h1 class="sg" style="font-size:clamp(28px,4.5vw,54px);margin:22px 0 14px;line-height:1.15">${L().hostRateT}</h1>
        <div style="font-size:clamp(40px,7vw,70px);letter-spacing:8px;margin-bottom:20px">⭐⭐⭐⭐⭐</div>
        <p style="color:var(--muted);font-size:16px">${L().hostRateSub} · <span id="anscount">0</span> ${L().hostRated}</p>
        <div class="timer" style="max-width:460px;margin:22px auto 0"><i id="tbar" style="width:100%"></i></div></div>`;
    }
    if (r.type === "bet") {
      return `<div style="max-width:760px;margin:0 auto">
        <span class="pill hot">${L().rounds.bet}</span>
        <h1 class="sg" style="font-size:clamp(28px,4.5vw,54px);margin:22px 0 14px;line-height:1.15">${L().hostBetT}</h1>
        <p style="color:var(--muted);font-size:16px">${L().hostBetSub} · <span id="anscount">0</span> ${L().hostBets}</p>
        <div class="timer" style="max-width:460px;margin:22px auto 0"><i id="tbar" style="width:100%"></i></div></div>`;
    }
    if (r.type === "order") {
      const disp = r.q.disp || [0, 1, 2, 3];
      return `<div class="qhost">
        <div class="meta">
          <span class="pill">${L().rounds.order}</span>
          <span class="pill hot"><span id="anscount">0</span> / ${this.roster().length} ${L().hostSentN}</span>
        </div>
        <div class="timer" id="timerwrap"><i id="tbar" style="width:100%"></i></div>
        <h1>${esc(r.q.p)}</h1>
        <div class="optgrid">
          ${disp.map((di, i) => `<div class="opt opt-${i % 4}" style="animation-delay:${i * 0.07}s"><span class="shape">${OPT[i % 4].shape}</span><span class="txt">${esc(r.q.items[di])}</span></div>`).join("")}
        </div>
        <p style="text-align:center;color:var(--muted);margin-top:18px">${L().hostOrderNote}</p></div>`;
    }
    const total = this.roteiro.filter((x) => x.type === "quiz").length;
    const qn = this.roteiro.slice(0, this.ri + 1).filter((x) => x.type === "quiz").length;
    const pill = r.type === "poll" ? L().rounds.poll : r.type === "vm" ? L().rounds.vm : `${qn} / ${total}${r.double ? " · " + L().hostDbl : ""}`;
    return `<div class="qhost">
      <div class="meta">
        <span class="pill ${r.double ? "hot" : ""}">${pill}</span>
        <span class="pill hot"><span id="anscount">0</span> / ${this.roster().length} ${L().hostAnswered}</span>
      </div>
      <div class="timer" id="timerwrap"><i id="tbar" style="width:100%"></i></div>
      <h1>${esc(r.q.p)}</h1>
      <div class="optgrid" ${r.q.o.length === 2 ? 'style="grid-template-columns:1fr 1fr;max-width:760px;margin:0 auto"' : ""}>
        ${r.q.o.map((o, i) => `<div class="opt opt-${i}" style="animation-delay:${i * 0.07}s"><span class="shape">${OPT[i].shape}</span><span class="txt">${esc(o)}</span></div>`).join("")}
      </div></div>`;
  },
  updateAnsweredCounter() {
    const el = qs("#anscount");
    if (el) el.textContent = Object.keys(this.answers[this.ri] || {}).length;
  },
  updateTimerBar() {
    const bar = qs("#tbar");
    if (!bar) return;
    const r = this.roteiro[this.ri];
    const dur = this.playDur(r);
    const pct = clamp(((this.endsAt - Date.now()) / dur) * 100, 0, 100);
    bar.style.width = pct + "%";
    const w = qs("#timerwrap");
    if (w) w.classList.toggle("low", pct < 25);
    if (r.type !== "reflex" && pct < 25) {
      const sec = Math.ceil((this.endsAt - Date.now()) / 1000);
      if (sec !== this._lastTick && sec > 0) { this._lastTick = sec; SFX.tick(); }
    }
  },

  revealHtml(r) {
    const rv = this.reveal;
    if (rv.type === "rate") {
      return `<div><span class="pill hot">${L().hostRateBig}</span>
        <div class="rate-big grad-text sg anim-zoom">${rv.avg.toFixed(1)}</div>
        <div class="rate-stars">${"⭐".repeat(Math.round(rv.avg) || 1)}</div>
        <p style="color:var(--muted);font-size:16px">${L().hostRateN(rv.n)}</p></div>`;
    }
    if (rv.type === "reflex") {
      return `<div><span class="pill hot">${L().hostFast}</span>
        <div class="rxlist">
          ${rv.times.length ? rv.times.map((t, i) => `<div class="rxrow ${i === 0 ? "first" : ""}" style="animation-delay:${i * 0.12}s">
            <span class="nm">${i === 0 ? "⚡" : (i + 1) + "º"} ${t.avatar || ""} ${esc(t.name || "")}</span><span class="ms">${t.ms} ms</span></div>`).join("")
          : `<p style="color:var(--muted)">${L().hostNoTap}</p>`}
        </div></div>`;
    }
    if (rv.type === "bet") {
      return `<div><span class="pill hot">${L().hostBetsClosed}</span>
        <div class="rate-big grad-text sg anim-zoom">${rv.total}</div>
        <p style="color:var(--muted);font-size:16px">${L().hostBetsInfo(rv.nB)}</p></div>`;
    }
    if (rv.type === "order") {
      return `<div><span class="pill hot">${L().hostOrderWas}</span>
        <div class="rxlist">
          ${rv.items.map((it, i) => `<div class="rxrow ${i === 0 ? "first" : ""}" style="animation-delay:${i * 0.12}s">
            <span class="nm">${i + 1}º ${esc(it)}</span></div>`).join("")}
        </div>
        <p style="color:var(--muted);margin-top:16px">${L().hostOrderPerfect(rv.perfect, rv.n)}</p></div>`;
    }
    const isPoll = rv.type === "poll";
    const totV = Math.max(1, rv.dist.reduce((a, b) => a + b, 0));
    const maxD = Math.max(1, ...rv.dist);
    const lb = rv.leaderboard || [];
    return `<div class="reveal">
      <div style="text-align:center"><span class="pill ${rv.double ? "hot" : ""}">${isPoll ? L().hostPoll : rv.double ? L().hostResultDbl : L().hostResult}</span></div>
      <h2 class="sg">${esc(r.q.p)}</h2>
      <div class="grid2">
        <div class="bars">
          ${r.q.o.map((o, i) => {
            const isC = !isPoll && i === rv.correct;
            const n = rv.dist[i];
            return `<div class="bar-row ${isPoll || isC ? "" : "dim"}">
              <div class="bh"><span class="lbl"><span style="color:${OPT[i].color};margin-right:8px">${OPT[i].shape}</span>${esc(o)} ${isC ? "✓" : ""}</span>
              <b class="sg" style="color:${isC ? "var(--ok)" : "var(--muted)"}">${isPoll ? Math.round((n / totV) * 100) + "%" : n}</b></div>
              <div class="track"><i style="width:${(n / maxD) * 100}%;min-width:${n ? 12 : 0}px;background:${isC ? "var(--ok)" : OPT[i].color}"></i></div></div>`;
          }).join("")}
          ${isPoll ? `<p style="color:var(--muted);font-size:13.5px">${L().hostPollFoot}</p>` : ""}
        </div>
        <div class="card lb"><div class="lb-title sg">${L().hostRank}</div>
          ${lb.slice(0, 6).map((p, i) => `<div class="lb-row ${i === 0 ? "first" : ""}">
            <span style="font-weight:${i === 0 ? 700 : 500}">${i + 1}º ${p.avatar} ${esc(p.name)}</span><b style="color:${i === 0 ? "var(--c1l)" : "var(--muted)"}">${p.score}</b></div>`).join("")}
        </div>
      </div></div>`;
  },

  podiumHtml() {
    const top = this.reveal.leaderboard || [];
    const slot = (p, cls, medal, n, h) => `
      <div class="pod ${cls}" data-h="${h}" style="--h:${h}px;visibility:${p ? "visible" : "hidden"}">
        <div class="who"><span class="medal">${medal}</span><span class="nm">${p ? p.avatar + " " + esc(p.name) : ""}</span><span class="pts">${p ? p.score + " pts" : ""}</span></div>
        <div class="col sg">${n}</div>
      </div>`;
    return `<div class="podium">
      <span class="pill hot">${L().hostEnd}</span>
      <h1 class="sg">${L().hostChampions} <span class="grad-text">${esc(this.cfgBrand.marca)}</span></h1>
      <div class="pod-row">
        ${slot(top[1], "silver", "🥈", "2", 150)}
        ${slot(top[0], "gold", "🥇", "1", 205)}
        ${slot(top[2], "bronze", "🥉", "3", 115)}
      </div>
      <div class="runners">${top.slice(3, 8).map((p, i) => `<span>${i + 4}º ${p.avatar} ${esc(p.name)} · ${p.score}</span>`).join("")}</div>
      <div><button class="btn btn-ghost" id="btn-report" style="opacity:0;transition:opacity .4s">📊 Relatório da ativação</button></div>
    </div>`;
  },
  runPodiumSeq() {
    SFX.drum();
    const show = (cls, delay, snd) => setTimeout(() => {
      const el = qs(".pod." + cls);
      if (el) el.classList.add("show");
      if (snd) snd();
    }, delay);
    show("bronze", 1200, SFX.reveal);
    show("silver", 2800, () => { SFX.reveal(); SFX.drum(); });
    show("gold", 4600, () => {
      SFX.fanfare();
      FX.fireworks([this.cfgBrand.c1, this.cfgBrand.c2, "#FFD84D", "#FFFFFF"], 8000);
      const b = qs("#btn-report");
      if (b) { b.style.opacity = "1"; b.onclick = () => this.renderReport(); }
    });
  },

  /* ---------- relatório ---------- */
  buildReport() {
    const s = this.stats;
    const nPart = Object.keys(this.names).length;
    const quiz = s.rounds.filter((r) => r.type === "quiz" || r.type === "vm");
    const respostas = quiz.reduce((a, r) => a + (r.respostas || 0), 0);
    const acerto = quiz.length ? Math.round(quiz.reduce((a, r) => a + (r.pctAcerto || 0), 0) / quiz.length) : 0;
    const dificil = quiz.slice().sort((a, b) => (a.pctAcerto || 0) - (b.pctAcerto || 0))[0] || null;
    const tempo = quiz.length ? Math.round(quiz.reduce((a, r) => a + (r.tempoMedioMs || 0), 0) / quiz.length / 100) / 10 : 0;
    const reflex = s.rounds.find((r) => r.type === "reflex") || null;
    const polls = s.rounds.filter((r) => r.type === "poll");
    const rate = s.rounds.find((r) => r.type === "rate") || null;
    const rxTotal = Object.values(this.rxCount).reduce((a, b) => a + b, 0);
    const topEmoji = Object.entries(this.rxCount).sort((a, b) => b[1] - a[1])[0] || null;
    const durMin = s.startedAt ? Math.max(1, Math.round((Date.now() - s.startedAt) / 60000)) : 0;
    return {
      v: 1, code: this.code, marca: this.cfgBrand.marca, showName: this.cfgBrand.showName,
      savedAt: new Date().toISOString(),
      roundTypes: s.rounds.map((x) => x.type),
      nPart, respostas, acerto, dificil, tempo, reflex, polls, rate, rxTotal, topEmoji, durMin,
      top: this.leaderboard().slice(0, 3).map((t) => ({ name: t.name, avatar: t.avatar, score: t.score })),
    };
  },
  reportText(r) {
    const L = [
      `📊 Relatório · ${r.showName}`,
      `Duração: ${r.durMin} min ao vivo`, "",
      `• Participantes: ${r.nPart} (todos com cadastro = leads)`,
      `• Respostas coletadas: ${r.respostas}`,
      `• Taxa média de acerto: ${r.acerto}%`,
      `• Tempo médio de resposta: ${r.tempo}s`,
      r.dificil ? `• Pergunta mais difícil: "${r.dificil.p}" (${r.dificil.pctAcerto}% de acerto)` : null,
      r.reflex && r.reflex.recordeMs ? `• Recorde de reflexo: ${r.reflex.recordeMs} ms (${r.reflex.recordista})` : null,
      `• Reações do público no telão: ${r.rxTotal}`,
      r.rate ? `• Avaliação da experiência: ${r.rate.avg.toFixed(1)} de 5 (${r.rate.n} votos)` : null,
    ].filter(Boolean);
    r.polls.forEach((p) => L.push(`• Pesquisa "${p.p}": ` + p.opcoes.map((o, i) => `${o} ${p.pct[i]}%`).join(" · ")));
    L.push("", "🏆 Pódio: " + r.top.map((t, i) => `${i + 1}º ${t.name} (${t.score})`).join(" · "));
    return L.join("\n");
  },
  renderReport() { this.renderReportFrom(this.buildReport(), { live: true }); },
  renderReportFrom(r, opts) {
    opts = opts || {};
    const live = !!opts.live;
    const when = r.savedAt ? new Date(r.savedAt).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" }) : "";
    const kpi = (k, v, d, i) => `<div class="card kpi" style="animation-delay:${i * 0.06}s"><div class="k">${k}</div><div class="v sg">${v}</div><div class="d">${d}</div></div>`;
    app.innerHTML = (live ? this.topbarHtml() : `
      <div class="topbar">
        <span class="brand sg">T<em>3</em>i <span style="font-weight:500;color:var(--muted)">ARENA</span><span class="sub">histórico</span></span>
      </div>`) + `
      <div class="stage"><div class="stage-inner report">
        <div class="print-head">
          <b>T3i Experience</b> · Relatório da ativação · ${esc(r.showName)}${when ? " · " + when : ""}
        </div>
        <div class="rhead">
          <div><span class="pill hot">📊 Relatório da ativação</span>
            <h1 class="sg">${esc(r.showName)}</h1>
            <p class="rsub">${r.durMin} min de show ao vivo · sala ${esc(r.code)}${when ? " · " + when : ""}</p></div>
          <div class="actions">
            <button class="btn btn-primary" style="font-size:14px;padding:12px 22px" id="rp-copy">Copiar pro cliente</button>
            <button class="btn btn-ghost" style="font-size:14px;padding:12px 20px" id="rp-pdf">🖨 Baixar PDF</button>
            ${live ? `<button class="btn btn-ghost" style="font-size:14px;padding:12px 20px" id="rp-csv">⬇ Leads CSV</button>` : ""}
            <button class="btn btn-mini" id="rp-back">${live ? "← Pódio" : "← Histórico"}</button>
          </div>
        </div>
        <div class="kpis">
          ${kpi("Participantes", r.nPart, "leads qualificados no relatório", 0)}
          ${kpi("Respostas coletadas", r.respostas, "interações registradas no quiz", 1)}
          ${kpi("Taxa média de acerto", r.acerto + "%", "engajamento com o conteúdo", 2)}
          ${kpi("Tempo médio de resposta", r.tempo + "s", "velocidade de reação do público", 3)}
          ${kpi("Reações no telão", r.rxTotal + (r.topEmoji ? " " + r.topEmoji[0] : ""), "energia da plateia em tempo real", 4)}
          ${kpi("Avaliação da experiência", r.rate ? "⭐ " + r.rate.avg.toFixed(1) : "—", r.rate ? r.rate.n + " avaliações ao vivo" : "sem avaliações", 5)}
        </div>
        <div class="insights">
          <div class="card insight"><div class="t">Insights do conteúdo</div>
            <p>${r.dificil ? `Pergunta mais difícil: <b>"${esc(r.dificil.p)}"</b> (${r.dificil.pctAcerto}% de acerto). Ótimo gancho de conteúdo pra marca.` : "Sem dados de quiz."}</p>
            ${r.reflex && r.reflex.recordeMs ? `<p>⚡ Recorde de reflexo: <b>${r.reflex.recordeMs} ms</b> (${esc(r.reflex.recordista)}).</p>` : ""}
          </div>
          <div class="card insight"><div class="t">Pesquisa ao vivo</div>
            ${r.polls.length ? r.polls.map((p) => `<p style="font-weight:600;font-size:13.5px;margin-bottom:6px">${esc(p.p)}</p>` +
              p.opcoes.map((o, j) => `<div class="pollbar"><span class="o">${esc(o)}</span><div class="tr"><i style="width:${p.pct[j]}%"></i></div><b>${p.pct[j]}%</b></div>`).join("")
            ).join("") : `<p style="color:var(--muted)">Sem votações nesta sessão.</p>`}
          </div>
        </div>
        <div class="card insight" style="margin-top:12px"><div class="t">🏆 Pódio</div>
          <p>${(r.top || []).map((t, i) => `${i + 1}º ${t.avatar || ""} ${esc(t.name)} (${t.score} pts)`).join(" · ") || "Sem jogadores."}</p>
        </div>
        <p class="foot">Cada participante entrou com cadastro: esta base é o relatório de leads da marca. Dados e inteligência, pilar T3i.</p>
      </div></div>`;
    if (live) this.bindTopbar();
    qs("#rp-back").onclick = () => live ? this.render() : this.renderHistory();
    qs("#rp-pdf").onclick = () => window.print();
    qs("#rp-copy").onclick = (e) => {
      navigator.clipboard.writeText(this.reportText(r));
      e.currentTarget.textContent = "Copiado ✓";
      setTimeout(() => { const b = qs("#rp-copy"); if (b) b.textContent = "Copiar pro cliente"; }, 2000);
    };
    const csvBtn = qs("#rp-csv");
    if (csvBtn) csvBtn.onclick = async (e) => {
      const btn = e.currentTarget;
      const n = await Leads.exportCsv(this.code, this.cfgBrand.marca);
      if (n === 0 && HAS_SUPA) {
        btn.textContent = "Exportar pelo painel Supabase";
        showBanner("🔐 A base de leads é protegida: exporte pelo painel do Supabase (Table Editor)", 6000);
      } else {
        btn.textContent = `⬇ ${n} leads exportados`;
      }
    };
  },

  /* ---------- histórico de shows ---------- */
  async renderHistory() {
    applyTheme(CFG.BRAND_DEFAULT.cor1, CFG.BRAND_DEFAULT.cor2);
    app.innerHTML = `
      <div class="topbar">
        <span class="brand sg">T<em>3</em>i <span style="font-weight:500;color:var(--muted)">ARENA</span><span class="sub">histórico</span></span>
        <button class="btn-mini btn" id="back">← início</button>
      </div>
      <div class="stage"><div class="stage-inner report">
        <span class="pill hot">📚 Shows anteriores</span>
        <h1 class="sg" style="margin:12px 0 18px">Histórico de ativações</h1>
        <div class="col" id="hlist" style="display:flex;flex-direction:column;gap:10px">
          <p style="color:var(--muted)">Carregando...</p>
        </div>
      </div></div>`;
    qs("#back").onclick = () => Router.landing();
    const shows = await ShowStore.list();
    const el = qs("#hlist");
    if (!el) return;
    this._history = shows;
    el.innerHTML = shows.length ? shows.map((s, i) => `
      <button class="card hrow" data-i="${i}">
        <span><b class="sg">${esc(s.showName || s.marca || "Show")}</b>
          <span style="color:var(--muted);font-size:13px;margin-left:8px">sala ${esc(s.code || "?")} · ${s.savedAt ? new Date(s.savedAt).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : ""}</span></span>
        <span style="color:var(--muted);font-size:13.5px">${s.nPart || 0} jogadores${s.rate && s.rate.n ? " · ⭐ " + s.rate.avg.toFixed(1) : ""} →</span>
      </button>`).join("") : `<p style="color:var(--muted)">Nenhum show salvo ainda. Depois do primeiro pódio, o relatório aparece aqui automaticamente.</p>`;
    qsa(".hrow").forEach((b) => b.onclick = () => this.renderReportFrom(this._history[+b.dataset.i], { live: false }));
  },
};
/* ================================================================ JOGADOR (CELULAR) ================================================================ */

const Player = {
  code: "", tr: null, pid: "", name: "", avatar: "😎",
  st: null, clockOffset: 0, myAnswer: null, tooEarly: false, lastRi: -1,
  answers: {}, lastRxSend: 0, timers: {},

  renderJoin(prefCode) {
    applyTheme(CFG.BRAND_DEFAULT.cor1, CFG.BRAND_DEFAULT.cor2);
    FX.stopAmbient();
    app.innerHTML = `
      <div class="stage"><div class="stage-inner join">
        <div class="jhead">
          <div class="lg">T<span style="color:var(--c1)">3</span>i ARENA</div>
          <p>${L().joinTitle}</p>
        </div>
        <div class="col" style="display:flex;flex-direction:column;gap:12px">
          <input class="inp inp-code" id="code" maxlength="4" placeholder="${L().phCode}" value="${esc(prefCode || "")}" autocomplete="off">
          <input class="inp inp-name" id="name" maxlength="14" placeholder="${L().phName}">
          <input class="inp inp-name" id="email" type="email" placeholder="${L().phEmail}" style="font-size:15px">
          <input class="inp inp-name" id="phone" type="tel" placeholder="${L().phPhone}" style="font-size:15px">
          <label class="lgpd"><input type="checkbox" id="optin" checked>
            <span>${L().lgpd}</span></label>
          <div class="avgrid" id="avatars">${AVATARS.map((a) => `<button data-a="${a}" class="${a === "😎" ? "sel" : ""}">${a}</button>`).join("")}</div>
          <button class="btn btn-primary" id="join" style="width:100%">${L().joinBtn}</button>
          <p class="err-msg hidden" id="err"></p>
          <button class="btn btn-mini" id="back" style="align-self:center">${L().back}</button>
        </div>
      </div></div>`;
    qsa("#avatars button").forEach((b) => b.onclick = () => {
      qsa("#avatars button").forEach((x) => x.classList.remove("sel"));
      b.classList.add("sel"); this.avatar = b.dataset.a; vibrate(20);
    });
    /* reentrada: se já jogou nesta sala nesta aba, preenche nome e avatar */
    const saved = prefCode ? Session.load(prefCode) : null;
    if (saved) {
      qs("#name").value = saved.name || "";
      if (saved.avatar && AVATARS.includes(saved.avatar)) {
        this.avatar = saved.avatar;
        qsa("#avatars button").forEach((x) => x.classList.toggle("sel", x.dataset.a === saved.avatar));
      }
    }
    qs("#back").onclick = () => Router.landing();
    qs("#code").oninput = (e) => e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4);
    qs("#join").onclick = () => this.join();
  },

  async join() {
    const code = qs("#code").value.trim();
    const name = qs("#name").value.trim();
    const email = qs("#email").value.trim();
    const err = qs("#err");
    if (code.length !== 4 || !name) { err.textContent = L().errJoin; err.classList.remove("hidden"); return; }
    ac();
    this.code = code; this.name = name.slice(0, 14);
    /* pid persistido por sala: em reentrada o host reconhece o jogador
       e a pontuação continua de onde parou */
    const saved = Session.load(code);
    const rejoining = !!(saved && saved.pid);
    this.pid = rejoining ? saved.pid : rid();
    Session.save(code, { pid: this.pid, name: this.name, avatar: this.avatar });
    if (!rejoining) Leads.save(code, { name: this.name, email, phone: qs("#phone").value.trim(), optin: qs("#optin").checked });
    this.tr = makeTransport(code, { pid: this.pid, role: "player", name: this.name, avatar: this.avatar });
    this.tr.onMsg = (m) => this.onMsg(m);
    this.tr.onReady = () => {
      this.tr.send({ type: "join", pid: this.pid, name: this.name, avatar: this.avatar });
      this.tr.send({ type: "hello", pid: this.pid });
    };
    this.tr.onDown = () => showBanner(L().reconnecting, 4000);
    this.tr.onReconnect = () => {
      showBanner(L().reconnected, 2500);
      this.tr.send({ type: "join", pid: this.pid, name: this.name, avatar: this.avatar });
      this.tr.send({ type: "hello", pid: this.pid });
    };
    vibrate(60);
    this.st = null; this.answers = {}; this.lastRk = ""; this._sig = "";
    this.render();
    /* se não chegar estado nem no primeiro heartbeat, a sala não existe */
    clearTimeout(this.timers.nf);
    this.timers.nf = setTimeout(() => {
      if (!this.st) {
        this.tr.leave();
        this.renderJoin(code);
        const e2 = qs("#err");
        e2.textContent = L().errRoom;
        e2.classList.remove("hidden");
        qs("#name").value = name;
      }
    }, T.HEARTBEAT + 3000);
  },

  onMsg(m) {
    if (m.type === "kick" && m.pid === this.pid) {
      if (this.tr) this.tr.leave();
      Session.clear(this.code);
      clearTimeout(this.timers.nf);
      this.st = null;
      app.innerHTML = `<div class="stage"><div class="stage-inner">
        <div class="center"><div class="em">🚪</div>
        <div class="ti sg">${L().kickTitle}</div>
        <div class="su">${L().kickSub}</div>
        <button class="btn btn-ghost" id="bk" style="margin-top:22px">${L().kickBack}</button></div></div></div>`;
      qs("#bk").onclick = () => Router.landing();
      return;
    }
    if (m.type !== "state") return;
    const st = m.st;
    this.clockOffset = (st.hostNow || Date.now()) - Date.now();
    const first = !this.st;
    this.st = st;
    if (first) {
      applyTheme(st.brand.c1, st.brand.c2);
      if (st.brand.lang) setLang(st.brand.lang);
    }
    /* heartbeat com o mesmo estado não re-renderiza (evita piscar a tela
       e atrapalhar um toque em andamento); só atualiza o relógio acima */
    const sig = st.phase + "|" + st.ri + "|" + (st.att || 0) + "|" + (st.reveal ? st.reveal.type : "");
    if (!first && sig === this._sig) return;
    this._sig = sig;
    /* nova rodada OU repetição da mesma (att muda): libera a resposta */
    const rk = st.ri + ":" + (st.att || 0);
    if (rk !== this.lastRk) {
      this.lastRk = rk;
      this.myAnswer = null; this.tooEarly = false; this.orderSeq = [];
      if (st.att) delete this.answers[st.ri];
      clearTimeout(this.timers.go);
      if (st.roundType === "reflex" && st.goAt) {
        const wait = Math.max(0, st.goAt - (Date.now() + this.clockOffset));
        this.timers.go = setTimeout(() => {
          const el = qs("#p-reflex");
          if (el && this.myAnswer === null) {
            el.classList.remove("wait"); el.classList.add("go");
            el.textContent = L().tapNow; SFX.go(); vibrate(120);
          }
        }, wait);
      }
    }
    this.render();
    if (st.phase === "reveal" && st.reveal && (st.reveal.type === "quiz" || st.reveal.type === "vm") && typeof this.myAnswer === "number" && this.myAnswer >= 0 && !this._fb) {
      this._fb = true;
      if (this.myAnswer === st.reveal.correct) { SFX.right(); vibrate([50, 40, 90]); }
      else { SFX.wrong(); vibrate(150); }
    }
    if (st.phase !== "reveal") this._fb = false;
  },

  hostNow() { return Date.now() + this.clockOffset; },

  answer(payload) {
    this.tr.send({ type: "answer", pid: this.pid, ri: this.st.ri, a: payload });
    if (ScoreApi.enabled()) ScoreApi.answer(this.code, this.st.ri, this.st.att || 0, this.pid, payload);
    this.answers[this.st.ri] = payload;
  },
  sendRx(emoji) {
    const now = Date.now();
    if (now - this.lastRxSend < 1100) return;
    this.lastRxSend = now;
    this.tr.send({ type: "rx", pid: this.pid, emoji });
    vibrate(25); SFX.pop();
  },

  render() {
    const st = this.st;
    const marca = st ? st.brand.marca : "";
    /* ---- card final ---- */
    if (st && st.phase === "podium") {
      const lb = (st.reveal && st.reveal.leaderboard) || [];
      const idx = lb.findIndex((p) => p.pid === this.pid);
      const pos = idx >= 0 ? idx + 1 : null;
      const medal = pos === 1 ? "🥇" : pos === 2 ? "🥈" : pos === 3 ? "🥉" : "🏁";
      const tag = "#Arena" + marca.replace(/\s+/g, "");
      app.innerHTML = `
        <div class="sharewrap">
          <div class="sharecard">
            <div class="mono sg">${monogram(marca)}</div>
            <div class="show sg">${esc(st.brand.showName || "Arena " + marca)}</div>
            <div class="medal">${medal}</div>
            <div class="av">${this.avatar}</div>
            <div class="nm sg">${esc(this.name)}</div>
            ${pos ? `<div class="pos sg">${pos}º</div><div class="pts sg">${lb[idx].score} ${L().points}</div>` : `<div class="pos sg" style="font-size:22px">${L().playedLive}</div>`}
            <div class="tag sg">${tag}</div>
          </div>
          <p class="share-hint sg">${L().shareHint}</p>
        </div>`;
      return;
    }
    /* ---- reflexo fullscreen ---- */
    if (st && st.phase === "play" && st.roundType === "reflex") {
      const go = this.hostNow() >= st.goAt;
      let cls = "wait", txt = L().waitGreen;
      if (this.myAnswer !== null) { cls = this.tooEarly ? "early" : "hit"; txt = this.tooEarly ? L().tooEarly : "⚡ " + this.myAnswer + " ms"; }
      else if (go) { cls = "go"; txt = L().tapNow; }
      app.innerHTML = `<button class="reflex ${cls}" id="p-reflex" style="border:none;cursor:pointer"><h1 class="sg" style="pointer-events:none">${txt}</h1></button>`;
      qs("#p-reflex").onpointerdown = () => {
        if (this.myAnswer !== null) return;
        if (this.hostNow() < st.goAt) {
          this.tooEarly = true; this.myAnswer = -1;
          vibrate([60, 60, 60]); SFX.wrong();
          this.answer({ early: true, at: Date.now() });
        } else {
          const ms = Math.max(0, Math.round(this.hostNow() - st.goAt));
          this.myAnswer = ms;
          vibrate(80); SFX.right();
          this.answer({ ms, at: Date.now() });
        }
        this.render();
      };
      return;
    }
    /* ---- demais telas ---- */
    let body = "";
    const center = (em, ti, su, good) => `<div class="center"><div class="em">${em}</div><div class="ti sg ${good ? "good" : ""}">${ti}</div><div class="su">${su}</div></div>`;
    if (!st || st.phase === "lobby") {
      body = center(this.avatar, L().inTitle, L().inSub);
    } else if (st.phase === "count") {
      const C = L().count;
      const t = st.double ? C.dbl : (C[st.roundType] || C.quiz);
      body = center(t[0], t[1], t[2]);
    } else if (st.phase === "play" && st.roundType === "bet") {
      body = this.myAnswer === null
        ? `<div>
            <p class="qmeta">🎲</p>
            <p class="qphone">${L().betQ}</p>
            <div class="padgrid">${L().betAmts.map((l, i) => `<button class="pad pad-${i}" data-i="${i}"><span class="shape">${["🙅", "🎲", "💰", "🚀"][i]}</span><span class="txt">${l}</span></button>`).join("")}</div>
            <p style="color:var(--muted);font-size:13px;margin-top:12px;text-align:center">${L().betRule}</p>
          </div>`
        : center("🎲", L().betOk, L().betOkSub, true);
    } else if (st.phase === "play" && st.roundType === "order") {
      if (this.myAnswer !== null) {
        body = center("🔀", L().orderSent, L().orderSentSub);
      } else {
        const disp = (st.q && st.q.disp) || [0, 1, 2, 3];
        const items = (st.q && st.q.items) || [];
        const seq = this.orderSeq || [];
        body = `<div>
          <p class="qmeta">${L().orderTap}</p>
          <p class="qphone">${esc(st.q ? st.q.p : "")}</p>
          <div class="ordlist">
            ${disp.map((di) => {
              const pos = seq.indexOf(di);
              return `<button class="ordit ${pos >= 0 ? "sel" : ""}" data-di="${di}"><span class="ordn sg">${pos >= 0 ? (pos + 1) + "º" : "·"}</span><span>${esc(items[di] || "")}</span></button>`;
            }).join("")}
          </div>
          <button class="btn btn-mini" id="ord-undo" style="margin-top:12px" ${seq.length ? "" : "disabled"}>${L().undo}</button>
        </div>`;
      }
    } else if (st.phase === "play" && st.roundType === "rate") {
      body = this.myAnswer === null
        ? `<div class="center">
            <p class="qphone">${L().rateQ(esc(marca))}</p>
            <div class="stars">${[1, 2, 3, 4, 5].map((s) => `<button data-s="${s}">⭐</button>`).join("")}</div>
            <p style="color:var(--muted);font-size:13px;margin-top:14px">${L().rateHint}</p></div>`
        : center("⭐".repeat(clamp(this.myAnswer, 1, 5)), L().rateOk, L().rateOkSub, true);
    } else if (st.phase === "play") {
      const opts = st.q && st.q.o ? st.q.o : ["", "", "", ""];
      body = this.myAnswer === null
        ? `<div>
            <p class="qmeta">${st.roundType === "poll" ? L().vote : st.double ? L().dblPlay : L().answer}</p>
            <p class="qphone">${esc(st.q ? st.q.p : "") || L().lookUp}</p>
            <div class="padgrid">${opts.map((o, i) => `<button class="pad pad-${i}" data-i="${i}"><span class="shape">${OPT[i].shape}</span>${st.q ? `<span class="txt">${esc(o)}</span>` : ""}</button>`).join("")}</div>
          </div>`
        : center("⚡", L().sent, L().sentSub);
    } else if (st.phase === "reveal") {
      const rv = st.reveal;
      const lb = (rv && rv.leaderboard) || [];
      const idx = lb.findIndex((p) => p.pid === this.pid);
      const rank = idx >= 0 ? { pos: idx + 1, score: lb[idx].score } : null;
      if (!rv) body = center("👀", L().lookUp, "");
      else if (rv.type === "rate") body = center("⭐", L().crowdRate(rv.avg ? rv.avg.toFixed(1) : "..."), L().podiumSoon, true);
      else if (rv.type === "poll") body = center("🗳", "+100 " + L().pts, rank ? L().youAre(rank.pos) : L().crowdDecided, true);
      else if (rv.type === "bet") {
        const mine = this.answers[st.ri];
        const amt = mine && Number.isInteger(mine.c) ? BET_AMOUNTS[mine.c] || 0 : 0;
        body = amt
          ? center("🎲", L().betOnTable(amt), L().betResolve, true)
          : center("🙅", L().noBet, L().noBetSub);
      }
      else if (rv.type === "order") {
        const mine = this.answers[st.ri];
        if (!mine || !mine.perm) body = center("⏱", L().timeUp, L().nextUp);
        else {
          let hits = 0;
          for (let i = 0; i < 4; i++) if (mine.perm[i] === i) hits++;
          body = hits === 4
            ? center("🏆", L().orderPerfect, "+1300 " + L().pts + (rank ? ` · ${L().youAre(rank.pos)}` : ""), true)
            : center("🔀", L().orderHits(hits), "+" + (hits * 250) + " " + L().pts + (rank ? ` · ${L().place(rank.pos)}` : ""), hits > 0);
        }
      }
      else if (rv.type === "reflex") {
        const mine = this.answers[st.ri];
        body = mine && typeof mine.ms === "number"
          ? center("⚡", mine.ms + " ms", rank ? `${L().youAre(rank.pos)} · ${rank.score} ${L().pts}` : "", true)
          : center(mine && mine.early ? "😬" : "⏱", mine && mine.early ? L().early : L().missed, L().goNext);
      } else {
        const right = this.myAnswer !== null && this.myAnswer >= 0 && this.myAnswer === rv.correct;
        const fr = right ? L().right[st.ri % L().right.length] : L().wrong[st.ri % L().wrong.length];
        body = this.myAnswer === null
          ? center("⏱", L().timeUp, L().nextUp)
          : right
            ? center("✅", fr, rank ? `${L().place(rank.pos)} · ${rank.score} ${L().pts}` : L().ptsIn, true)
            : center("❌", fr, rank ? `${L().youAre(rank.pos)} · ${L().canTurn}` : L().goNext);
      }
    }
    const showRx = st && !(st.phase === "play" && (st.roundType === "reflex" || st.roundType === "rate"));
    app.innerHTML = `
      <div class="phone">
        <div class="phead"><span class="me">${this.avatar} ${esc(this.name)}</span><span class="room">Sala ${this.code}</span></div>
        <div class="pbody">${body}</div>
        ${showRx ? `<div class="rxbar">${RX_EMOJIS.map((e) => `<button data-e="${e}">${e}</button>`).join("")}</div>` : ""}
      </div>`;
    qsa(".pad").forEach((b) => b.onclick = () => {
      if (this.myAnswer !== null || !this.st || this.st.phase !== "play") return;
      this.myAnswer = +b.dataset.i;
      vibrate(40); SFX.pop();
      this.answer({ c: this.myAnswer, at: Date.now() });
      this.render();
    });
    qsa(".stars button").forEach((b) => b.onclick = () => {
      if (this.myAnswer !== null) return;
      this.myAnswer = +b.dataset.s;
      vibrate([30, 30, 30]); SFX.stars();
      this.answer({ c: this.myAnswer, at: Date.now() });
      this.render();
    });
    qsa(".rxbar button").forEach((b) => b.onclick = () => this.sendRx(b.dataset.e));
    qsa(".ordit").forEach((b) => b.onclick = () => {
      if (this.myAnswer !== null || !this.st || this.st.phase !== "play") return;
      const di = +b.dataset.di;
      if (!this.orderSeq) this.orderSeq = [];
      if (this.orderSeq.includes(di)) return;
      this.orderSeq.push(di);
      vibrate(20); SFX.pop();
      if (this.orderSeq.length === 4) {
        this.myAnswer = "ok";
        this.answer({ perm: this.orderSeq.slice(), at: Date.now() });
        vibrate(60);
      }
      this.render();
    });
    const ou = qs("#ord-undo");
    if (ou) ou.onclick = () => {
      if (this.orderSeq && this.orderSeq.length && this.myAnswer === null) { this.orderSeq.pop(); this.render(); }
    };
  },
};

/* ================================================================ PAINEL DO OPERADOR (janela separada) ================================================================ */

const Operator = {
  code: "", bc: null, st: null, pollId: null,

  boot(code) {
    this.code = code;
    applyTheme(CFG.BRAND_DEFAULT.cor1, CFG.BRAND_DEFAULT.cor2);
    document.title = "Operador · sala " + code + " · T3i ARENA";
    try {
      this.bc = new BroadcastChannel("t3i-arena-op-" + code);
    } catch (e) {
      app.innerHTML = `<div class="stage"><div class="stage-inner"><p style="color:var(--muted)">Este navegador não suporta o painel do operador (BroadcastChannel).</p></div></div>`;
      return;
    }
    this.bc.onmessage = (ev) => {
      const m = ev.data;
      if (!m || typeof m !== "object") return;
      if (m.type === "op-state") { this.st = m; this.render(); }
      if (m.type === "op-close") { this.st = null; this.renderSearching("O telão encerrou a sala " + code + "."); }
    };
    window.addEventListener("beforeunload", () => { try { this.bc.postMessage({ type: "op-bye" }); } catch (e) {} });
    this.bc.postMessage({ type: "op-hello" });
    this.renderSearching("Procurando o telão da sala " + code + "... Deixe a aba do telão aberta neste mesmo navegador.");
    this.pollId = setInterval(() => { if (!this.st) this.bc.postMessage({ type: "op-hello" }); }, 2000);
  },
  cmd(cmd, extra) {
    try { this.bc.postMessage({ type: "op-cmd", cmd, ...(extra || {}) }); } catch (e) {}
  },

  renderSearching(txt) {
    app.innerHTML = `<div class="stage"><div class="stage-inner">
      <div class="center"><div class="em">🎛</div>
      <div class="ti sg">Painel do operador</div>
      <div class="su">${esc(txt)}</div></div></div></div>`;
  },
  phaseLabel(s) {
    const t = { lobby: "Lobby aberto", count: "Contagem", play: "Rodada rolando", reveal: "Resultado", podium: "Pódio" }[s.phase] || s.phase;
    const rt = { quiz: "🧠 Quiz", reflex: "⚡ Reflexo", poll: "🗳 Votação", rate: "⭐ Avaliação", vm: "🔎 Verdade ou Mito", order: "🔀 Ordene", bet: "🎲 Aposta" }[s.roundType] || "";
    return s.phase === "lobby" ? t : `${t} · ${rt} · rodada ${s.ri + 1}/${s.total}${s.paused ? " · PAUSADO" : ""}`;
  },
  render() {
    const s = this.st;
    if (!s) return;
    const answered = s.roster.filter((p) => p.answered).length;
    app.innerHTML = `
      <div class="oppanel">
        <div class="ophead card">
          <div><span class="pill hot">🎛 Operador</span><b class="sg" style="margin-left:10px">Sala ${esc(s.code)} · ${esc(s.marca)}</b></div>
          <p style="color:var(--muted);font-size:13.5px;margin-top:8px">${esc(this.phaseLabel(s))}
          ${s.phase === "play" ? ` · ${answered}/${s.roster.length} responderam` : ""}</p>
        </div>
        <div class="opgrid">
          ${s.phase === "lobby" ? `<button class="btn btn-primary opbig" data-cmd="start" ${s.roster.length ? "" : "disabled"}>🚀 Começar o show</button>` : ""}
          ${s.phase === "play" || s.phase === "reveal" ? `
            <button class="btn btn-ghost opbtn" data-cmd="pause">${s.paused ? "▶ Retomar" : "⏸ Pausar"}</button>
            <button class="btn btn-ghost opbtn" data-cmd="skip">⏭ Encerrar etapa</button>
            <button class="btn btn-ghost opbtn" data-cmd="repeat">🔁 Repetir rodada</button>` : ""}
          ${s.phase === "count" ? `<button class="btn btn-ghost opbtn" data-cmd="skip">⏭ Pular contagem</button>` : ""}
        </div>
        <div class="card" style="padding:14px 16px">
          <div class="lb-title sg" style="margin-bottom:10px">Disparar emoji no telão</div>
          <div class="oprx">${RX_EMOJIS.concat("🎉").map((e) => `<button data-emoji="${e}">${e}</button>`).join("")}</div>
        </div>
        <div class="card" style="padding:14px 16px">
          <div class="lb-title sg" style="margin-bottom:10px">Jogadores (${s.roster.length}) · ${s.leads ? s.leads + " leads locais · " : ""}${s.rx} reações</div>
          <div class="oproster">
            ${s.roster.length ? s.roster.map((p) => `
              <div class="oprow">
                <span>${p.avatar} ${esc(p.name)} <b class="sg" style="color:var(--muted)">${p.score}</b>${p.answered ? " ✅" : ""}</span>
                <button class="btn btn-mini" data-kick="${esc(p.pid)}">expulsar</button>
              </div>`).join("") : `<p style="color:var(--muted);font-size:13.5px">Ninguém entrou ainda.</p>`}
          </div>
        </div>
        <div class="opgrid">
          <button class="btn btn-ghost opbtn" data-cmd="voice">🎙 Locutor on/off</button>
          <button class="btn btn-ghost opbtn" data-cmd="mute">🔊 Som on/off</button>
          <button class="btn btn-ghost opbtn" data-cmd-confirm="exit">🚪 Encerrar sala</button>
        </div>
        <p style="color:var(--muted);font-size:12px;text-align:center">Os comandos valem na hora. O telão segue limpo, sem botões expostos ao público. Se este painel fechar sem avisar, dois cliques na marca do telão trazem os controles de volta.</p>
      </div>`;
    qsa("[data-cmd]").forEach((b) => b.onclick = () => this.cmd(b.dataset.cmd));
    qsa("[data-cmd-confirm]").forEach((b) => b.onclick = () => {
      if (confirm("Encerrar a sala no telão? O show acaba pra todo mundo.")) this.cmd(b.dataset.cmdConfirm);
    });
    qsa("[data-emoji]").forEach((b) => b.onclick = () => this.cmd("emoji", { emoji: b.dataset.emoji }));
    qsa("[data-kick]").forEach((b) => b.onclick = () => {
      if (confirm("Expulsar este jogador da sala?")) this.cmd("kick", { pid: b.dataset.kick });
    });
  },
};

/* ================================================================ ROUTER / BOOT ================================================================ */

const Router = {
  landing() {
    applyTheme(CFG.BRAND_DEFAULT.cor1, CFG.BRAND_DEFAULT.cor2);
    FX.stopAmbient();
    app.innerHTML = `
      <div class="stage"><div class="stage-inner landing">
        <div class="eyebrow sg">T3i EXPERIENCE APRESENTA</div>
        <h1 class="grad-text sg">ARENA</h1>
        <p>Game show ao vivo com a identidade da marca: locutor com voz, quiz, reflexo, votação, chuva de emojis, avaliação por estrelas e relatório de métricas.</p>
        <div class="icons">🎙 🧠 ⚡ 🗳 ⭐ 📊</div>
        <div class="btns">
          <button class="btn btn-primary" id="go-host">🖥️ Sou o telão · montar o show</button>
          <button class="btn btn-ghost" id="go-player">📱 Entrar pelo celular</button>
          <button class="btn btn-mini" id="go-history" style="align-self:center">📚 Histórico de shows</button>
        </div>
        ${HAS_SUPA
          ? `<p class="note">Modo produção · Supabase Realtime conectado</p>`
          : `<p class="warn">Modo demonstração: sem Supabase no config.js, o show roda nesta tela com jogadores virtuais. Configure o Supabase pra jogar com celulares de verdade.</p>`}
      </div></div>`;
    qs("#go-host").onclick = () => { ac(); Host.renderSetup(); };
    qs("#go-player").onclick = () => { ac(); Player.renderJoin(""); };
    qs("#go-history").onclick = () => Host.renderHistory();
  },
};

(function boot() {
  /* superfície de teste: as funções puras de pontuação ficam inspecionáveis */
  window.__arena = { Scoring };
  try { window.speechSynthesis.getVoices(); } catch (e) {}
  /* PWA: o público adiciona na tela inicial; shell abre mesmo com rede ruim */
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    try { navigator.serviceWorker.register("sw.js"); } catch (e) {}
  }
  const params = new URLSearchParams(location.search);
  const joinCode = (params.get("sala") || "").toUpperCase();
  if (params.get("painel") && joinCode.length === 4) Operator.boot(joinCode);
  else if (joinCode && joinCode.length === 4) Player.renderJoin(joinCode);
  else Router.landing();
})();
