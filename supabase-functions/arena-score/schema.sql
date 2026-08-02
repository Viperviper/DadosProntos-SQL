-- ================================================================
-- T3i ARENA · schema da pontuação autoritativa (arena-score)
-- Rode no SQL Editor antes do deploy da Edge Function.
-- As três tabelas são acessadas SÓ pela função (service role):
-- RLS ligado sem nenhuma policy = anon e authenticated não tocam.
-- ================================================================

create table if not exists public.arena_score_rooms (
  room text primary key,
  token uuid not null,
  created_at timestamptz default now()
);

create table if not exists public.arena_score_rounds (
  room text not null,
  ri int not null,
  att int not null default 0,
  type text not null,
  n_opts int not null default 4,
  ends_at bigint not null default 0,
  go_at bigint not null default 0,
  primary key (room, ri, att)
);

create table if not exists public.arena_score_answers (
  id bigint generated always as identity primary key,
  room text not null,
  ri int not null,
  att int not null default 0,
  pid text not null,
  a jsonb not null,
  created_at timestamptz default now()
);

-- primeira resposta vale: unicidade por jogador e rodada/tentativa
create unique index if not exists arena_score_answers_uniq
  on public.arena_score_answers (room, ri, att, pid);

alter table public.arena_score_rooms enable row level security;
alter table public.arena_score_rounds enable row level security;
alter table public.arena_score_answers enable row level security;

-- limpeza recomendada (agendável no pg_cron): salas com mais de 2 dias
-- delete from arena_score_answers where created_at < now() - interval '2 days';
-- delete from arena_score_rounds using arena_score_rooms
--   where arena_score_rounds.room = arena_score_rooms.room
--   and arena_score_rooms.created_at < now() - interval '2 days';
-- delete from arena_score_rooms where created_at < now() - interval '2 days';
