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

Dica: o link `https://seu-dominio/arena/?sala=ABCD` abre direto na tela de entrada com o código preenchido. Pra shows em espanhol ou inglês, escolha o idioma na tela de montagem: telão, celulares e locutor acompanham.

O app é um PWA: no celular o público pode adicionar à tela inicial, e o shell abre mesmo com a rede do evento oscilando (o jogo em si precisa de rede).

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

## Pontuação autoritativa (recomendado quando o prêmio tem valor)

Por padrão a pontuação roda no telão, e o canal Realtime é aberto a quem tem a anon key (que é pública por design). Para ativações com prêmio de valor, ative a Edge Function `arena-score`:

1. Rode `supabase-functions/arena-score/schema.sql` no SQL Editor.
2. `supabase functions deploy arena-score --no-verify-jwt` (o código está em `supabase-functions/arena-score/`).
3. Aponte `SCORE_URL` no `config.js` para `https://SEU-PROJETO.supabase.co/functions/v1/arena-score`.

Com ela ligada: cada resposta é carimbada pelo relógio do servidor (adiantar o relógio do celular ou forjar mensagens no canal não compra pontos), a janela da rodada é validada no servidor, só a primeira resposta de cada jogador vale, e o ms do reflexo é conferido contra o horário real de chegada. No reveal, o telão pontua a partir dessas respostas validadas. Se a função ficar fora do ar no meio do show, o app cai sozinho no fluxo local e o show não para.

## Perguntas geradas por IA (opcional)

O botão "gerar com IA" da tela de montagem chama um endpoint SEU (proxy), configurado em `AI_PROXY_URL` no `config.js`. A API key do provedor de IA fica no servidor do proxy, nunca no client. Se o endpoint falhar ou demorar mais de 15 segundos, o app segue com o banco local sem quebrar o fluxo.

Contrato do endpoint: `POST {marca, tema, n}` responde `{"quiz":[{"p":"pergunta","o":["A","B","C","D"],"c":0}]}` com `c` sendo o índice da opção correta.

Exemplo de Supabase Edge Function (a chave vem de `ANTHROPIC_API_KEY` nos secrets do projeto, `supabase secrets set`):

```ts
// supabase/functions/arena-ai/index.ts
Deno.serve(async (req) => {
  const cors = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "content-type",
  };
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const { marca, tema, n } = await req.json();
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": Deno.env.get("ANTHROPIC_API_KEY")!,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-sonnet-5",
      max_tokens: 2000,
      messages: [{
        role: "user",
        content: `Crie ${n} perguntas de quiz em pt-BR sobre "${tema}" para um game show ao vivo da marca ${marca}. Tom leve, respostas curtas, dificuldade média. Responda SOMENTE com JSON no formato {"quiz":[{"p":"pergunta","o":["A","B","C","D"],"c":indiceDaCorreta}]}`,
      }],
    }),
  });
  const data = await r.json();
  const text = data.content?.[0]?.text ?? "{}";
  const json = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
  return new Response(json, { headers: { ...cors, "content-type": "application/json" } });
});
```

Publique com `supabase functions deploy arena-ai` e aponte `AI_PROXY_URL` para `https://SEU-PROJETO.supabase.co/functions/v1/arena-ai`.

## Posicionamento comercial (resumo)

Não é "um quiz no telão": é uma ativação que transforma o estande em palco, com fila espontânea, dados qualificados com opt-in, pesquisa de mercado ao vivo (votações), nota da experiência medida na hora e relatório entregue ao cliente minutos após o evento. Precifique como show + dados, em três níveis (duração/rodadas/relatório), nunca como aluguel de equipamento.

---

© T3i Experience · uso interno
