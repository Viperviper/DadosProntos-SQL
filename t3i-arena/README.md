# T3i ARENA · Game show ao vivo no telão

O público inteiro joga junto usando o celular como controle. Quiz, Reflexo e Votação, com locutor por voz, chuva de emojis, streaks, pódio com fogos, avaliação por estrelas, captura de leads (LGPD) e relatório de métricas com exportação CSV.

Arquitetura padrão T3i: `index.html` + `style.css` + `config.js` + `script.js`.

---

## Modo demonstração (zero configuração)

Abra o `index.html` num navegador (ou suba a pasta em qualquer hospedagem). Sem Supabase configurado, o app roda em **modo demonstração**: ao criar a arena, 6 jogadores virtuais (bots) entram, respondem, erram, acertam, mandam emoji e disputam o pódio. O show inteiro roda sozinho na sua tela.

Use exatamente assim em reunião comercial: "deixa eu te mostrar como fica com a sua marca", configura cor e nome do cliente na frente dele, e o show roda.

## Modo produção (multiplayer real) em 10 minutos

1. **Supabase** (grátis): crie um projeto em supabase.com.
2. No **SQL Editor**, cole e rode o conteúdo de `supabase-setup.sql`.
3. Em **Settings → API**, copie a `URL` e a `anon public key`.
4. Cole as duas no `config.js` (`SUPABASE_URL` e `SUPABASE_ANON_KEY`).
5. Suba a pasta para o servidor (ex.: `t3i.site/app/arena/`). Precisa ser **https** (voz, vibração e clipboard exigem contexto seguro).
6. Pronto. Telão abre o link e cria a arena; público entra pelo mesmo link (ou QR do telão) e digita o código.

Dica: o link `https://seu-dominio/arena/?sala=ABCD` abre direto na tela de entrada com o código preenchido.

## Operação no evento

- **Telão**: notebook ligado no LED/projetor, som no ambiente. Botões no topo: locutor on/off, som on/off, pausar, encerrar rodada, sair.
- **Público**: escaneia o QR, faz o cadastro (nome, e-mail, WhatsApp, opt-in LGPD), escolhe avatar e entra.
- **Roteiro automático**: countdown → perguntas → rodada Reflexo no meio → votações → avaliação por estrelas → pódio com fogos.
- **Depois do pódio**: botão "Relatório da ativação" mostra as métricas; "Copiar pro cliente" gera o resumo em texto; "Leads CSV" baixa a base capturada da sala.

## Conteúdo

- Bancos prontos: Universo da marca, Futebol, Anos 2000, Tecnologia, Conhecimentos gerais.
- Todas as perguntas são editáveis na tela de montagem (texto, opções e resposta certa), e dá pra adicionar perguntas próprias da campanha.
- Cores da marca tematizam o app inteiro automaticamente; logo por URL aparece no telão.

## Limites e ajustes

- Tempos do show (pergunta, reveal, reflexo, avaliação) são configuráveis no `config.js`.
- Free tier do Supabase Realtime atende centenas de conexões simultâneas; para eventos grandes, monitore em Realtime → Inspector.
- A base de leads é protegida por padrão: o `select` exige usuário autenticado, então em produção o CSV oficial sai pelo painel do Supabase (Table Editor > Export). No modo demonstração o CSV local continua funcionando direto no telão. Quem aceitar o risco pode reabrir a policy de select no `supabase-setup.sql` (comentada no fim do arquivo).
- O host valida toda resposta que chega no canal: fase e rodada corretas, payload íntegro, horário carimbado pelo relógio do telão (adiantar o relógio do celular não compra pontos de velocidade) e emojis com limite de 1 por segundo por jogador. Para blindagem completa contra client forjado, o caminho é mover a pontuação para uma Edge Function, previsto no backlog do `CLAUDE.md`.

## Posicionamento comercial (resumo)

Não é "um quiz no telão": é uma ativação que transforma o estande em palco, com fila espontânea, dados qualificados com opt-in, pesquisa de mercado ao vivo (votações), nota da experiência medida na hora e relatório entregue ao cliente minutos após o evento. Precifique como show + dados, em três níveis (duração/rodadas/relatório), nunca como aluguel de equipamento.

---

© T3i Experience · uso interno
