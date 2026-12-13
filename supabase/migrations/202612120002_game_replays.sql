-- Torneos+ — almacenamiento independiente para reproducciones de partidos.
-- Aditivo: no modifica official_matches, calendario, equipos ni datos del Analizador.

create table if not exists public.game_replays (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete restrict,
  replay_id uuid not null unique,
  source_app text not null default 'tigres-analizador'
    check (source_app = 'tigres-analizador'),
  source_match_id text not null,
  schema_version integer not null default 1 check (schema_version = 1),
  match_date date not null,
  group_name text not null check (group_name in ('A','B')),
  home_team_id uuid not null references public.teams(id) on delete restrict,
  away_team_id uuid not null references public.teams(id) on delete restrict,
  home_team_name text not null,
  away_team_name text not null,
  status text not null default 'published'
    check (status in ('draft','published','archived')),
  source_updated_at timestamptz not null,
  published_at timestamptz not null default now(),
  payload jsonb not null default '{}'::jsonb,
  unique (tournament_id, source_match_id),
  check (home_team_id <> away_team_id),
  check (home_team_name <> away_team_name)
);

create index if not exists game_replays_tournament_date_idx
  on public.game_replays(tournament_id, match_date desc);

alter table public.game_replays enable row level security;

revoke all on table public.game_replays from anon, authenticated;
grant select on table public.game_replays to anon, authenticated;
grant all on table public.game_replays to service_role;

drop policy if exists "public read published game replays" on public.game_replays;
create policy "public read published game replays"
on public.game_replays for select to anon, authenticated
using (
  status = 'published'
  and exists (
    select 1 from public.tournaments t
    where t.id = tournament_id and t.status = 'published'
  )
);

drop policy if exists "admin read all game replays" on public.game_replays;
create policy "admin read all game replays"
on public.game_replays for select to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.user_id = (select auth.uid())
      and p.role = 'admin'
      and p.account_status = 'active'
  )
);
