# CLAUDE.md · T3i ARENA

## O que é este projeto

Game show multiplayer ao vivo para eventos de marca, produto do catálogo da **T3i Experience** (event tech / ativações de marca, clientes como Coca-Cola, Ambev, Stone). Um telão (LED/projetor) roda o show; o público entra pelo celular via QR/código de 4 letras e joga junto: Quiz, Reflexo (velocidade de toque em ms) e Votação da plateia. Tem locutor por síntese de voz, chuva de emojis em tempo real, streaks, pódio cinematográfico com fogos, avaliação da experiência por estrelas, captura de leads com opt-in LGPD e relatório de métricas com exportação CSV.

O produto vende **atenção, participação, conteúdo e dados** para marcas — nunca descrever como "aluguel de equipamento". Todo texto voltado a cliente segue o padrão da casa T3i: português claro, tom premium, **nunca usar travessão**.

## Arquitetura (não mudar sem motivo forte)

Padrão T3i de 4 arquivos de app, vanilla JS, zero build step (arquivos de plataforma ao lado: `supabase-setup.sql`, `manifest.webmanifest`, `sw.js`, `icon.svg`):

- `index.html` — casca + camadas de efeito (canvas partículas, canvas fogos, layer emoji) + CDNs (supabase-js v2, qrcodejs)
- `style.css` — design system completo; tema dinâmico via CSS custom properties (`--c1`, `--c2` = cores da marca aplicadas em runtime por `applyTheme()`)
- `config.js` — `window.ARENA_CONFIG`: credenciais Supabase, tempos do show, marca padrão, bots
- `script.js` — todo o app, organizado em módulos por comentário:
  1. utils / tema / áudio sintetizado (WebAudio, sem assets) / voz (speechSynthesis pt-BR) / FX / bancos de perguntas
  2. transporte: `SupabaseTransport` (produção) e `LocalTransport` + `spawnBots` (modo demonstração) com a MESMA interface (`send`, `onMsg`, `onPresence`, `presenceList`, `leave`, e os hooks `onReady`, `onReconnect`, `onDown`) — qualquer transporte novo deve manter essa interface. O `SupabaseTransport` reconecta sozinho: backoff exponencial (1s dobrando até 15s, com jitter) mais retry imediato no evento `online` do navegador; `onReady` dispara só na primeira conexão, `onReconnect` nas seguintes, `onDown` quando o canal cai depois de já ter conectado
  3. `Host` — telão: setup com editor de perguntas, máquina de estados do show, telas, relatório
  4. `Player` — celular: join + lead, telas por fase, card final de story; `Router` + boot

## Protocolo de sincronização

- Canal: `arena-{CODE}` (Supabase Realtime broadcast + presence). Host é **autoritativo**: só ele calcula pontuação e transições.
- Host → todos: `{type:'state', st:{phase, ri, att, total, roundType, q, double, endsAt, goAt, hostNow, brand, reveal}}` a cada transição, ao receber `hello` e num heartbeat a cada ~5s (`T_HEARTBEAT` no config; roda no `tickLoop`, inclusive pausado). O player ignora re-render de heartbeat repetido (assinatura `phase|ri|att|reveal.type`) e os bots reagem uma vez por `phase:ri`. `att` é a época da tentativa: "repetir rodada" incrementa e faz os celulares liberarem a resposta de novo na mesma `ri`.
- Ritmo: quando todos os jogadores conhecidos respondem, o host encurta a rodada pra acabar em 1,5s (exceto reflexo, que tem janela própria). O QR do lobby aponta pra `?sala=CODE&lang=XX`, entrando direto na tela de cadastro.
- Reentrada: o player persiste `{pid, name, avatar}` em `sessionStorage` por sala (`Session`, chave `t3i-arena-sess-{CODE}`). Rejoin ou recarga reutiliza o pid, então a pontuação continua no host (scores são por pid) e o lead não é duplicado. Na reconexão o player reenvia `join` + `hello`.
- Player → host: `{type:'join'|'hello'|'answer'|'rx', ...}`. Resposta: `answer.a = {c, at}` (quiz/poll/rate) ou `{ms|early, at}` (reflexo).
- Fases: `lobby → count → play → reveal → (próxima rodada | podium)`. Roteiro: perguntas quiz, reflexo no meio, votações, avaliação (`rate`) por último.
- Relógio: player calcula `clockOffset = hostNow - Date.now()` para o Reflexo ser justo entre aparelhos.
- Pontuação: quiz 500 + até 500 por velocidade + streak (n≥2 → n*120); reflexo max(100, 1100-ms), toque antecipado -100; poll +100; rate +50.

## Supabase

- Realtime: só canais (broadcast/presence), sem tabela.
- Leads: tabela `public.arena_leads` (ver `supabase-setup.sql`), insert e select liberados pra anon (select aberto é atalho pro CSV no telão — endurecer é item do backlog).
- Sem credenciais no config → modo demonstração com bots locais (usado em reunião comercial; preservar sempre esse modo).

## Convenções

- Vanilla JS, sem framework e sem bundler; `node --check script.js` precisa passar.
- Textos de interface em pt-BR; nunca travessão em texto de cliente.
- Sons apenas sintetizados (WebAudio); efeitos em canvas; nada de assets binários.
- Mobile-first no fluxo do player; telão pensado pra 1080p+.
- Testar sempre nos dois modos: demo (bots) e produção (2+ dispositivos reais). Suíte automatizada em `tests/` (`./tests/run.sh`, Playwright + Chromium headless): rodar completa antes de dar qualquer item por pronto.

## Backlog priorizado (continuar daqui)

1. ~~**Robustez de rede**~~ ✅ concluído: reconexão automática do canal com backoff (player e host, com banner de status), reentrada preservando pid/pontuação via sessionStorage, heartbeat de estado a cada ~5s para retardatários. Testado com smoke test Playwright nos dois modos (demo com show completo de bots; produção com stub do Supabase validando queda de canal, resubscribe, pid reutilizado em rejoin e recarga).
2. ~~**Segurança**~~ ✅ concluído (endurecimento client-side): host valida todo `answer` (fase e `ri` corretos, tipos e faixas do payload) e carimba `at` com o relógio do próprio host, então o `at` do player é ignorado; reflexo rejeita chegada antes do verde (folga de 300ms de latência) e clampa `ms` em [80, T_RXWINDOW]; `rx` com rate-limit de 1/800ms por pid e emoji validado contra a lista; `join` sanitiza nome/avatar e respeita MAX_PLAYERS. SQL: select de leads restrito a `authenticated` (CSV oficial sai pelo painel Supabase; policy anon opcional comentada), CHECKs de tamanho contra abuso de insert. Pendente da versão completa: mover pontuação pra Edge Function (o canal continua aberto pra quem tem a anon key, que é pública por design).
3. ~~**Painel do operador**~~ ✅ concluído: janela separada (`?painel=1&sala=CODE`, botão 🎛 no topo do telão) conversando com a aba do telão por `BroadcastChannel` (`t3i-arena-op-{CODE}`). Comandos: começar o show, pausar/retomar, encerrar etapa, pular contagem, repetir rodada (zera respostas da rodada), expulsar jogador (lista de banidos no host bloqueia rejoin, presence e mensagens; o player expulso recebe `{type:'kick'}` e sai), disparar emoji. Mostra fase, contagem de respostas, roster com pontuação ao vivo e total de reações. Host manda `op-state` a cada `pushState` (heartbeat incluso); painel manda `op-hello`/`op-cmd`/`op-bye`.
4. ~~**Multi-sessão e histórico**~~ ✅ concluído: ao chegar no pódio o show salva sozinho um registro serializável de métricas (`Host.buildReport()`, sem PII; leads seguem só em `arena_leads` ligados pelo `room`) via `ShowStore`: localStorage (últimos 30) sempre, mais tabela `arena_shows` (jsonb) quando há Supabase. Listagem em "Histórico de shows" na landing; cada item reabre o relatório completo (`renderReportFrom(rec, {live:false})`). PDF via `window.print()` com folha de impressão dedicada no style.css: fundo branco, cabeçalho T3i com filete #E84F2C, Space Grotesk, efeitos e botões ocultos.
5. ~~**Novos modos de rodada**~~ ✅ concluído: "Verdade ou Mito" (`vm`, quiz de 2 opções, conta streak e acerto no relatório), "Ordene" (`order`, o público toca nos itens na ordem certa no celular; itens embaralhados uma vez na montagem do roteiro via `disp`; 250 pts por posição certa +300 de bônus na sequência perfeita; toque em vez de arrastar por robustez em celular), "Aposta" (`bet`, valores 0/100/300/500 em `BET_AMOUNTS`, resolvida no reveal da pergunta seguinte: acertou ganha, errou ou não respondeu perde) e rodada final valendo dobro (a última pergunta do quiz vira `double:true` e fecha o show antes da avaliação, com a aposta logo antes quando ligada). Toggles no setup (todos ligados por padrão), locutor com falas próprias, bots jogam todos os modos, `validateAnswer` cobre permutações do Ordene, `pctAcerto` do relatório inclui vm.
6. ~~**Geração de perguntas por IA**~~ ✅ concluído: botão "✨ gerar com IA" no editor de perguntas chama `AI_PROXY_URL` (config.js) com `POST {marca, tema, n}` esperando `{quiz:[{p,o[4],c}]}`; a API key mora só no proxy do cliente (exemplo de Edge Function pronto no README). Timeout de 15s, validação rígida do payload (tipos, 4 opções, índice da correta) e qualquer falha cai no banco local com banner, sem quebrar o fluxo. Sem URL configurada o botão orienta a configuração.
7. ~~**Telão**~~ ✅ concluído: modo atração acessível do setup como overlay (preserva os campos preenchidos ao voltar), com marca/cores/logo, QR pro link e highlights rotativos a cada 3,5s; telão limpo quando o painel do operador conecta (zero botões expostos, só o selo "operador conectado"; escape hatch: dois cliques na marca restauram os controles se a janela do operador morrer sem avisar) com locutor/som/encerrar sala controláveis pelo painel; upload de logo por arquivo (dataURL local, limite 400KB, preview e remoção) além da URL, sem trafegar o logo no canal.
8. ~~**Escala**~~ ✅ concluído (validação sintética): `rx` agregado no host numa fila com flush a cada 300ms (máx. 8 emojis por lote na tela; excedente visual descartado, contagem real segue em `rxCount`); re-render do lobby com throttle de 400ms e chamada final agendada; teste de carga sintético com 200 bots locais no smoke (200 no lobby em <1s, 190+ respostas contabilizadas numa rodada, pico de ~30 emojis simultâneos, main thread do telão responsiva). Pendente que só evento real dá: carga de 200+ conexões reais no Supabase Realtime (monitorar em Realtime > Inspector no primeiro evento grande).
9. ~~**i18n**~~ ✅ concluído: dicionário `LOCALES` (pt/es/en) com `LANG`/`L()`/`setLang()`. O idioma do show é escolhido no setup do telão, viaja em `brand.lang` e os celulares trocam sozinhos ao receber o primeiro estado; antes do estado o player usa `?lang=` ou `navigator.language`. Locutor com pack traduzido e voz `speechSynthesis` no idioma (`pt-BR`/`es-ES`/`en-US`). Traduzido: fluxo completo do player, telas públicas do telão (lobby, contagem, play, reveal, pódio) e falas do locutor. Em pt-BR de propósito: setup, relatório e painel do operador (equipe T3i). Bancos de perguntas são conteúdo da campanha: pra es/en usar o editor ou a IA (o proxy já recebe `lang`).
10. ~~**PWA**~~ ✅ concluído: `manifest.webmanifest` (standalone, portrait) + `icon.svg` (marca T3i em SVG, sem asset binário) + `sw.js` com estratégia rede primeiro e cache como fallback (o shell abre offline ou com a rede do evento oscilando; CDNs e Supabase nunca são cacheados). Registro no boot só em https/localhost. Ícone dinâmico da marca do cliente fica pra depois (exigiria manifest dinâmico).

## Estado: backlog original 100% entregue

Os 10 itens acima estão concluídos (itens 2 e 8 com as ressalvas anotadas: Edge Function de pontuação e carga real de 200+ conexões dependem de infraestrutura/evento). Testes: suíte de smoke versionada em `tests/` (Playwright + Chromium headless) cobrindo demo (show completo com bots, incluindo todos os modos de rodada), produção (stub do Supabase: reconexão, pid persistido), operador (incluindo pausa e repetição com época `att`), histórico, IA, telão, carga com 200 bots, i18n e PWA.

Passe de polimento pós-backlog: época de tentativa `att` no protocolo (repetir rodada libera os celulares de novo), tela de contagem do celular prioriza o aviso de dobro, QR do lobby entra direto com `?sala=CODE&lang=XX`, rodada encerra 1,5s depois de todo mundo responder (exceto reflexo) e "encerrar etapa" também destrava o show pausado.

Rumo ao 10 (implementado):
- **Pontuação em funções puras** (`Scoring`): toda a matemática de pontos num único lugar, exposta em `window.__arena` pra teste; 34 asserções de unidade em `tests/smoke-unit.js`. Mudou regra de pontos? Muda no `Scoring` e atualiza o teste.
- **Pontuação autoritativa opcional** (`SCORE_URL` no config + `supabase-functions/arena-score/`): Edge Function completa (index.ts + schema.sql) que registra sala (token só do telão), registra rodadas, valida e carimba respostas com o relógio do servidor (janela da rodada, primeira resposta vale, piso físico do ms no reflexo) e devolve os resultados pro host no reveal. Cliente: `ScoreApi` com fallback total pro fluxo local se a função cair; o reveal vira assíncrono com guarda `_revealing`. Fluxo coberto por `tests/smoke-score.js` contra um mock fiel do contrato. **Falta só o deploy** (`supabase functions deploy arena-score --no-verify-jwt`) e o teste com a função real.

Próximas frentes: teste de mesa com Supabase real e 2+ celulares (roteiro no README), evento piloto, manifest dinâmico por marca, PDF sem diálogo de impressão.

## Como rodar

Demo: abrir `index.html` (ou servir a pasta). Produção: preencher Supabase no `config.js`, rodar `supabase-setup.sql`, servir via https. Guia completo no `README.md`.
