-- Torneos+ By TIGRES — esquema inicial para Supabase
-- Ejecutar en Supabase SQL Editor después de crear el proyecto.
-- Esta migración NO conecta ni modifica el Analizador.

create extension if not exists pgcrypto;

-- Roles y perfiles independientes de Tigres Beisbol Manager.
create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  role text not null default 'member'
    check (role in ('member','moderator','admin')),
  account_status text not null default 'pending'
    check (account_status in ('pending','active','suspended','blocked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles(user_id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'name', new.email));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.user_id = (select auth.uid())
      and p.role = 'admin'
      and p.account_status = 'active'
  );
$$;

create or replace function public.is_moderator_or_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.user_id = (select auth.uid())
      and p.role in ('moderator','admin')
      and p.account_status = 'active'
  );
$$;

-- Contenido editorial y estructura de torneos.
create table if not exists public.tournaments (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text,
  season text,
  status text not null default 'draft'
    check (status in ('draft','published','archived')),
  starts_on date,
  ends_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete restrict,
  external_team_id text,
  name text not null,
  group_name text,
  logo_path text,
  status text not null default 'published'
    check (status in ('draft','published','archived')),
  created_at timestamptz not null default now(),
  unique (tournament_id, external_team_id),
  unique (tournament_id, name)
);

-- Copia de resultados publicados explícitamente por el Analizador.
-- El cliente público nunca recibe permisos de escritura en esta tabla.
create table if not exists public.official_matches (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete restrict,
  publication_id uuid not null unique,
  source_app text not null default 'tigres-analizador'
    check (source_app = 'tigres-analizador'),
  source_match_id text not null,
  schema_version integer not null default 1,
  home_team_id uuid references public.teams(id) on delete restrict,
  away_team_id uuid references public.teams(id) on delete restrict,
  home_team_name text not null,
  away_team_name text not null,
  match_date date,
  group_name text,
  home_score integer check (home_score is null or home_score >= 0),
  away_score integer check (away_score is null or away_score >= 0),
  match_status text not null default 'final'
    check (match_status in ('final','suspended','cancelled')),
  validated_at timestamptz not null,
  published_at timestamptz not null default now(),
  source_updated_at timestamptz,
  payload jsonb not null default '{}'::jsonb,
  unique (tournament_id, source_match_id)
);

create index if not exists official_matches_tournament_date_idx
  on public.official_matches(tournament_id, match_date);

create table if not exists public.standings_snapshots (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete restrict,
  group_name text,
  team_name text not null,
  games_played integer not null default 0 check (games_played >= 0),
  wins integer not null default 0 check (wins >= 0),
  losses integer not null default 0 check (losses >= 0),
  runs_for integer not null default 0 check (runs_for >= 0),
  runs_against integer not null default 0 check (runs_against >= 0),
  differential integer generated always as (runs_for - runs_against) stored,
  calculated_at timestamptz not null default now(),
  unique (tournament_id, group_name, team_name)
);

-- Galería, redes, enlaces, reglamentos e historia.
create table if not exists public.media_items (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid references public.tournaments(id) on delete set null,
  title text not null,
  description text,
  media_type text not null
    check (media_type in ('video','social','page','photo')),
  url text not null check (url ~* '^https://'),
  thumbnail_path text,
  sort_order integer not null default 0,
  status text not null default 'draft'
    check (status in ('draft','published','archived')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.regulations (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid references public.tournaments(id) on delete set null,
  title text not null,
  body text,
  document_path text,
  version_label text,
  status text not null default 'draft'
    check (status in ('draft','published','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.history_records (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid references public.tournaments(id) on delete set null,
  category text not null
    check (category in ('history','record','champion','other')),
  title text not null,
  body text,
  record_year integer,
  media_path text,
  status text not null default 'draft'
    check (status in ('draft','published','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Auditoría de publicaciones. Solo backend privilegiado podrá escribir/leer.
create table if not exists public.publication_audit (
  id bigint generated always as identity primary key,
  publication_id uuid,
  source_app text not null,
  source_match_id text,
  outcome text not null
    check (outcome in ('accepted','duplicate','rejected','error')),
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Activar RLS en todas las tablas expuestas.
alter table public.profiles enable row level security;
alter table public.tournaments enable row level security;
alter table public.teams enable row level security;
alter table public.official_matches enable row level security;
alter table public.standings_snapshots enable row level security;
alter table public.media_items enable row level security;
alter table public.regulations enable row level security;
alter table public.history_records enable row level security;
alter table public.publication_audit enable row level security;

-- Perfiles: cada persona ve su perfil; solo administradores administran roles/estados.
drop policy if exists "profile read own or admin" on public.profiles;
create policy "profile read own or admin" on public.profiles
for select to authenticated
using (user_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists "profile update own display" on public.profiles;
create policy "profile update own display" on public.profiles
for update to authenticated
using (user_id = (select auth.uid()) and account_status <> 'blocked')
with check (user_id = (select auth.uid()) and role = 'member');

drop policy if exists "admin manage profiles" on public.profiles;
create policy "admin manage profiles" on public.profiles
for all to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

-- Lectura pública únicamente de contenido publicado.
drop policy if exists "public read published tournaments" on public.tournaments;
create policy "public read published tournaments" on public.tournaments
for select to anon, authenticated
using (status = 'published' or (select public.is_admin()));

drop policy if exists "admin manage tournaments" on public.tournaments;
create policy "admin manage tournaments" on public.tournaments
for all to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

drop policy if exists "public read published teams" on public.teams;
create policy "public read published teams" on public.teams
for select to anon, authenticated
using (
  status = 'published'
  and exists (select 1 from public.tournaments t
              where t.id = tournament_id and t.status = 'published')
  or (select public.is_admin())
);

drop policy if exists "admin manage teams" on public.teams;
create policy "admin manage teams" on public.teams
for all to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

drop policy if exists "public read official matches" on public.official_matches;
create policy "public read official matches" on public.official_matches
for select to anon, authenticated
using (
  exists (select 1 from public.tournaments t
          where t.id = tournament_id and t.status = 'published')
);

drop policy if exists "public read standings" on public.standings_snapshots;
create policy "public read standings" on public.standings_snapshots
for select to anon, authenticated
using (
  exists (select 1 from public.tournaments t
          where t.id = tournament_id and t.status = 'published')
);

drop policy if exists "public read published media" on public.media_items;
create policy "public read published media" on public.media_items
for select to anon, authenticated
using (status = 'published' or (select public.is_admin()));

drop policy if exists "admin manage media" on public.media_items;
create policy "admin manage media" on public.media_items
for all to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

drop policy if exists "public read published regulations" on public.regulations;
create policy "public read published regulations" on public.regulations
for select to anon, authenticated
using (status = 'published' or (select public.is_admin()));

drop policy if exists "admin manage regulations" on public.regulations;
create policy "admin manage regulations" on public.regulations
for all to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

drop policy if exists "public read published history" on public.history_records;
create policy "public read published history" on public.history_records
for select to anon, authenticated
using (status = 'published' or (select public.is_admin()));

drop policy if exists "admin manage history" on public.history_records;
create policy "admin manage history" on public.history_records
for all to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

-- Sin políticas de cliente para auditoría: solo funciones backend con credencial privada.
-- Sin políticas de INSERT/UPDATE/DELETE para resultados: publicación exclusivamente server-side.

-- Permisos explícitos mínimos para perfiles.
grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;
grant select on public.tournaments, public.teams, public.official_matches,
  public.standings_snapshots, public.media_items, public.regulations,
  public.history_records to anon, authenticated;
grant insert, update, delete on public.tournaments, public.teams,
  public.media_items, public.regulations, public.history_records to authenticated;

-- Los privilegios de tabla no sustituyen RLS; las políticas anteriores limitan las filas.
-- official_matches, standings_snapshots y publication_audit no reciben permisos de escritura a clientes.


-- Bucket público para imágenes, portadas y documentos publicados.
-- No almacenar videos grandes aquí; usar proveedores de video externos.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'torneos-public',
  'torneos-public',
  true,
  10485760,
  array['image/jpeg','image/png','image/webp','image/gif','application/pdf']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "public read torneos assets" on storage.objects;
create policy "public read torneos assets" on storage.objects
for select to anon, authenticated
using (bucket_id = 'torneos-public');

drop policy if exists "admins upload torneos assets" on storage.objects;
create policy "admins upload torneos assets" on storage.objects
for insert to authenticated
with check (bucket_id = 'torneos-public' and (select public.is_admin()));

drop policy if exists "admins update torneos assets" on storage.objects;
create policy "admins update torneos assets" on storage.objects
for update to authenticated
using (bucket_id = 'torneos-public' and (select public.is_admin()))
with check (bucket_id = 'torneos-public' and (select public.is_admin()));

drop policy if exists "admins delete torneos assets" on storage.objects;
create policy "admins delete torneos assets" on storage.objects
for delete to authenticated
using (bucket_id = 'torneos-public' and (select public.is_admin()));
