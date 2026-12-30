-- Padel med gjengen: delte turneringer.
-- Ingen innlogging. Tilgang styres av to hemmeligheter som sendes som HTTP-headere:
--   x-turnering  = turneringens id (står i se-lenken)    → kan lese
--   x-styrekode  = hemmelig kode   (står i styrelenken)  → kan endre
-- Databasen lagrer bare SHA-256 av styrekoden, og den kolonnen kan ikke leses utenfra.
-- Uten riktig id i headeren ser man ingen rader, så man kan ikke bla gjennom andres turneringer.

create extension if not exists pgcrypto with schema extensions;

create table public.turneringer (
  id         uuid primary key,
  data       jsonb not null,
  styre_hash text not null check (styre_hash ~ '^[0-9a-f]{64}$'),
  opprettet  timestamptz not null default now(),
  oppdatert  timestamptz not null default now(),
  constraint turnering_ikke_for_stor check (octet_length(data::text) < 500000)
);

comment on table public.turneringer is 'Delte padelturneringer. Les med x-turnering-header, endre med x-styrekode.';

-- Oppdater tidspunktet automatisk ved hver endring, så se-lenken vet når noe er nytt.
create function public.sett_oppdatert()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.oppdatert := now();
  return new;
end;
$$;

create trigger turneringer_sett_oppdatert
  before update on public.turneringer
  for each row execute function public.sett_oppdatert();

-- Hjelpere som leser headerne fra forespørselen.
create function public.header_turnering()
returns text
language sql
stable
security invoker
set search_path = ''
as $$
  select nullif(current_setting('request.headers', true)::json ->> 'x-turnering', '')
$$;

create function public.header_styrekode_hash()
returns text
language sql
stable
security invoker
set search_path = ''
as $$
  select encode(
    extensions.digest(
      coalesce(current_setting('request.headers', true)::json ->> 'x-styrekode', ''),
      'sha256'
    ),
    'hex'
  )
$$;

-- Radnivå-sikkerhet.
alter table public.turneringer enable row level security;

create policy "Les turnering med lenke"
  on public.turneringer for select
  to anon
  using (id::text = (select public.header_turnering()));

create policy "Opprett turnering"
  on public.turneringer for insert
  to anon
  with check (true);

create policy "Endre turnering med styrekode"
  on public.turneringer for update
  to anon
  using (
    id::text = (select public.header_turnering())
    and styre_hash = (select public.header_styrekode_hash())
  )
  with check (
    id::text = (select public.header_turnering())
    and styre_hash = (select public.header_styrekode_hash())
  );

-- Ingen policy for sletting: ingen kan slette via nettsiden.

-- Eksplisitt tilgang til Data API (nye tabeller er ikke åpne automatisk).
-- Bare de kolonnene som trengs: styre_hash kan settes ved opprettelse, men aldri leses eller endres.
revoke all on table public.turneringer from anon, authenticated;
grant select (id, data, opprettet, oppdatert) on table public.turneringer to anon;
grant insert (id, data, styre_hash) on table public.turneringer to anon;
grant update (data) on table public.turneringer to anon;

grant execute on function public.header_turnering() to anon;
grant execute on function public.header_styrekode_hash() to anon;
