# Testes do T3i ARENA

Suite de smoke em Playwright (Chromium headless) cobrindo os dois modos:

- `smoke.js`: demo (show completo com bots) e produção (stub do Supabase: reconexão com backoff, pid persistido, sala inexistente)
- `smoke-unit.js`: 34 asserções de unidade das regras de pontuação (`window.__arena.Scoring`)
- `smoke-score.js`: pontuação autoritativa de ponta a ponta contra mock fiel do contrato da Edge Function (token da sala, registro de rodada, primeira resposta vale, reveal pontuando só pelo servidor, celular postando na função)
- `smoke-op.js`: painel do operador (start, pausar, repetir rodada com época att, expulsar, encerrar etapa, emoji)
- `smoke-hist.js`: histórico de shows e relatório (ao vivo e reaberto)
- `smoke-modos.js`: roteiro completo com quiz, reflexo, V ou Mito, Ordene, votação, aposta, dobro e avaliação
- `smoke-ai.js`: geração de perguntas por IA via proxy, com fallback
- `smoke-telao.js`: modo atração, upload de logo, telão limpo com operador
- `smoke-load.js`: carga sintética com 200 bots locais
- `smoke-i18n.js`: show em inglês e player em espanhol
- `smoke-pwa.js`: service worker, manifest e abertura offline

Como rodar: `npm i -g playwright` (com Chromium) e `./run.sh`. Cada suíte sobe um servidor estático próprio em porta distinta e monta cópias do app em `www/` com configs de teste (tempos acelerados). Nada disso afeta os arquivos do app.

Importante: o modo produção é validado contra um stub fiel do cliente Supabase. Antes do primeiro evento, faça também o teste de campo com projeto Supabase real e 2 ou mais celulares.
