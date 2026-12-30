-- Padel med gjengen: gjenger med felles historikk.
-- En gjeng har en hemmelig kode (står i gjeng-lenken). Den sendes som headeren x-gjeng-kode.
-- Med koden kan man se gjengens ferdige turneringer og legge til nye. Ingen kan slette.
-- Krever at 001_turneringer.sql er kjørt først.

-- Eget skjema som IKKE er åpent i Data API, for hjelpefunksjonen som må lese styre_hash.
create schema if not exists privat;
revoke all on schema privat from public;
grant usage on schema privat to anon;

create table public.gjenger (
  id         uuid primary key,
  navn       text not null check (char_length(navn) between 1 and 60),
  styre_hash text not null check (styre_hash ~ '^[0-9a-f]{64}$'),
  opprettet  timestamptz not null default now()
);

comment on table public.gjenger is 'Kompisgjenger med felles historikk. Tilgang med x-gjeng-kode-header.';

-- Sjekker gjeng-koden i headeren mot gjengen. Kjører med eierens rettigheter for å kunne lese
-- styre_hash, men ligger i et skjema som ikke er åpent utad og gir bare tilbake ja/nei.
create function privat.gjeng_kode_ok(gjeng uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.gjenger g
    where g.id = gjeng
      and g.styre_hash = encode(
        extensions.digest(
          coalesce(current_setting('request.headers', true)::json ->> 'x-gjeng-kode', ''),
          'sha256'
        ),
        'hex'
      )
  )
$$;

revoke all on function privat.gjeng_kode_ok(uuid) from public;
grant execute on function privat.gjeng_kode_ok(uuid) to anon;

-- ---------- gjenger ----------
alter table public.gjenger enable row level security;

create policy "Les gjeng med kode"
  on public.gjenger for select
  to anon
  using (privat.gjeng_kode_ok(id));

create policy "Opprett gjeng"
  on public.gjenger for insert
  to anon
  with check (true);

create policy "Endre gjengnavn med kode"
  on public.gjenger for update
  to anon
  using (privat.gjeng_kode_ok(id))
  with check (privat.gjeng_kode_ok(id));

revoke all on table public.gjenger from anon, authenticated;
grant select (id, navn, opprettet) on table public.gjenger to anon;
grant insert (id, navn, styre_hash) on table public.gjenger to anon;
grant update (navn) on table public.gjenger to anon;

-- ---------- turneringer: knytt til gjeng og merk som ferdig ----------
alter table public.turneringer
  add column gjeng_id uuid references public.gjenger (id) on delete set null,
  add column ferdig   timestamptz;

create index turneringer_gjeng_id_idx on public.turneringer (gjeng_id);

drop policy "Les turnering med lenke" on public.turneringer;
drop policy "Opprett turnering" on public.turneringer;
drop policy "Endre turnering med styrekode" on public.turneringer;

create policy "Les turnering med lenke eller gjeng-kode"
  on public.turneringer for select
  to anon
  using (
    id::text = (select public.header_turnering())
    or (gjeng_id is not null and privat.gjeng_kode_ok(gjeng_id))
  );

-- Man kan bare legge en turnering i en gjeng hvis man har gjengens kode.
create policy "Opprett turnering"
  on public.turneringer for insert
  to anon
  with check (gjeng_id is null or privat.gjeng_kode_ok(gjeng_id));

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
    and (gjeng_id is null or privat.gjeng_kode_ok(gjeng_id))
  );

grant select (gjeng_id, ferdig) on table public.turneringer to anon;
grant insert (gjeng_id, ferdig) on table public.turneringer to anon;
grant update (gjeng_id, ferdig) on table public.turneringer to anon;
