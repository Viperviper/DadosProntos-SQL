/* ================================================================
   T3i ARENA · config.js
   Preencha o Supabase para modo produção (multiplayer real).
   Sem preencher, o app roda em MODO DEMONSTRAÇÃO com jogadores bots,
   perfeito para apresentar em reunião sem configurar nada.
   ================================================================ */

window.ARENA_CONFIG = {
  /* ---- Supabase (produção) ----
     1. Crie um projeto em supabase.com
     2. Rode o arquivo supabase-setup.sql no SQL Editor
     3. Cole aqui a URL e a anon key (Settings > API)               */
  SUPABASE_URL: "",        // ex.: "https://xxxx.supabase.co"
  SUPABASE_ANON_KEY: "",   // ex.: "eyJhbGciOi..."

  /* ---- Identidade padrão da T3i (aparece antes de configurar a marca) ---- */
  BRAND_DEFAULT: {
    marca: "T3i Experience",
    cor1: "#E84F2C",
    cor2: "#7B2FF2",
    logoUrl: "",           // URL de logo (png/svg) para o telão, opcional
  },

  /* ---- Show ---- */
  T_COUNT: 3300,           // countdown 3-2-1 (ms)
  T_QUESTION: 20000,       // tempo de resposta (ms)
  T_REVEAL: 8000,          // tela de resultado (ms)
  T_RXWINDOW: 4000,        // janela de toque no reflexo (ms)
  T_RATE: 14000,           // rodada de avaliação (ms)
  T_HEARTBEAT: 5000,       // heartbeat de estado do host (ms), sincroniza retardatários
  MAX_PLAYERS: 300,

  /* ---- Geração de perguntas por IA (opcional) ----
     URL de um endpoint SEU (proxy) que fala com o provedor de IA.
     A API key fica no servidor, nunca aqui no client.
     Contrato: POST {marca, tema, n} -> {quiz:[{p, o:[4], c}]}
     Exemplo de Edge Function no README.                            */
  AI_PROXY_URL: "",

  /* ---- Pontuação autoritativa (opcional, recomendado com prêmio de valor) ----
     URL da Edge Function arena-score (pasta supabase-functions/).
     Com ela, as respostas são validadas e carimbadas pelo relógio do
     servidor: client forjado não compra pontos. Vazio = pontuação local. */
  SCORE_URL: "",

  /* ---- Locutor (síntese de voz pt-BR) ---- */
  VOICE_ENABLED: true,

  /* ---- Demo ---- */
  DEMO_BOTS: 6,            // quantidade de jogadores virtuais no modo demonstração
};
