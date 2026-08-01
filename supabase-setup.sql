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

-- RLS: qualquer participante pode INSERIR o próprio cadastro;
-- a leitura fica liberada para a anon key (o operador exporta o CSV pelo telão).
-- Para endurecer depois: troque a policy de select por uma role autenticada.
alter table public.arena_leads enable row level security;

drop policy if exists "arena_leads_insert_anon" on public.arena_leads;
create policy "arena_leads_insert_anon"
  on public.arena_leads for insert
  to anon
  with check (true);

drop policy if exists "arena_leads_select_anon" on public.arena_leads;
create policy "arena_leads_select_anon"
  on public.arena_leads for select
  to anon
  using (true);

-- O jogo em si usa apenas Supabase Realtime (canais de broadcast + presence),
-- que já vem habilitado por padrão: nenhuma tabela extra é necessária.
