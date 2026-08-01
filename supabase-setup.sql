-- ================================================================
-- T3i ARENA · supabase-setup.sql
-- Rode este arquivo inteiro no SQL Editor do seu projeto Supabase.
-- ================================================================

-- Tabela de leads capturados na entrada da arena
create table if not exists public.arena_leads (
  id uuid primary key default gen_random_uuid(),
  room text not null,
  name text not null,
  email text,
  phone text,
  optin boolean default false,
  created_at timestamptz default now()
);

create index if not exists arena_leads_room_idx on public.arena_leads (room);

-- Limites de tamanho: a anon key é pública, então a tabela precisa se
-- defender sozinha contra abuso de insert
alter table public.arena_leads drop constraint if exists arena_leads_room_len;
alter table public.arena_leads add constraint arena_leads_room_len check (char_length(room) <= 8);
alter table public.arena_leads drop constraint if exists arena_leads_name_len;
alter table public.arena_leads add constraint arena_leads_name_len check (char_length(name) between 1 and 40);
alter table public.arena_leads drop constraint if exists arena_leads_email_len;
alter table public.arena_leads add constraint arena_leads_email_len check (email is null or char_length(email) <= 120);
alter table public.arena_leads drop constraint if exists arena_leads_phone_len;
alter table public.arena_leads add constraint arena_leads_phone_len check (phone is null or char_length(phone) <= 30);

-- RLS: qualquer participante pode INSERIR o próprio cadastro.
-- A LEITURA fica restrita a usuários autenticados (LGPD: a anon key é
-- pública e não pode dar acesso à base de leads). O operador exporta a
-- base pelo painel do Supabase (Table Editor > Export) ou autenticado.
alter table public.arena_leads enable row level security;

drop policy if exists "arena_leads_insert_anon" on public.arena_leads;
create policy "arena_leads_insert_anon"
  on public.arena_leads for insert
  to anon
  with check (true);

drop policy if exists "arena_leads_select_anon" on public.arena_leads;
drop policy if exists "arena_leads_select_auth" on public.arena_leads;
create policy "arena_leads_select_auth"
  on public.arena_leads for select
  to authenticated
  using (true);

-- Se você aceita o risco e quer o CSV direto no telão sem login,
-- troque a policy acima por esta (NÃO recomendado em produção):
-- create policy "arena_leads_select_anon"
--   on public.arena_leads for select to anon using (true);

-- ================================================================
-- Histórico de shows: cada ativação salva suas métricas (sem PII;
-- os leads ficam só em arena_leads, ligados pelo campo room)
-- ================================================================
create table if not exists public.arena_shows (
  id uuid primary key default gen_random_uuid(),
  room text not null,
  marca text,
  data jsonb not null,
  created_at timestamptz default now()
);

create index if not exists arena_shows_created_idx on public.arena_shows (created_at desc);

alter table public.arena_shows drop constraint if exists arena_shows_room_len;
alter table public.arena_shows add constraint arena_shows_room_len check (char_length(room) <= 8);
alter table public.arena_shows drop constraint if exists arena_shows_data_size;
alter table public.arena_shows add constraint arena_shows_data_size check (pg_column_size(data) < 60000);

alter table public.arena_shows enable row level security;

drop policy if exists "arena_shows_insert_anon" on public.arena_shows;
create policy "arena_shows_insert_anon"
  on public.arena_shows for insert
  to anon
  with check (true);

-- Métricas agregadas não têm dado pessoal, então o telão pode listar
drop policy if exists "arena_shows_select_anon" on public.arena_shows;
create policy "arena_shows_select_anon"
  on public.arena_shows for select
  to anon
  using (true);

-- O jogo em si usa apenas Supabase Realtime (canais de broadcast + presence),
-- que já vem habilitado por padrão: nenhuma tabela extra é necessária.
