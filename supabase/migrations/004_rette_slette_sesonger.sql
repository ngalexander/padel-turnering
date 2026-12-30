-- Padel med gjengen: rette og slette ferdige turneringer, og felles innstillinger for gjengen.
-- Krever at 003_las_ferdige.sql er kjørt først. Kan trygt kjøres flere ganger. Endrer ingen lagrede resultater.
--
-- Nytt:
--   * Den som har gjeng-koden, kan rette resultatene i gjengens ferdige turneringer.
--     Styrelenken alene er fortsatt ikke nok når turneringen er avsluttet.
--   * Sletting er myk: raden får et tidspunkt i «slettet» og skjules, så det kan angres.
--     Ingen kan slette rader for godt via nettsiden.
--   * gjenger.innstillinger holder ligapoeng og sesonger.
--   * Gjeng og ferdig-tidspunkt kan fortsatt aldri endres.

alter table public.turneringer add column if not exists slettet timestamptz;
grant select (slettet) on table public.turneringer to anon;
grant update (slettet) on table public.turneringer to anon;

alter table public.gjenger add column if not exists innstillinger jsonb not null default '{}'::jsonb;
alter table public.gjenger drop constraint if exists innstillinger_ikke_for_store;
alter table public.gjenger add constraint innstillinger_ikke_for_store
  check (jsonb_typeof(innstillinger) = 'object' and octet_length(innstillinger::text) < 20000);
grant select (innstillinger) on table public.gjenger to anon;
grant update (innstillinger) on table public.gjenger to anon;

drop policy if exists "Endre ferdig turnering med gjeng-kode" on public.turneringer;
create policy "Endre ferdig turnering med gjeng-kode"
  on public.turneringer for update
  to anon
  using (ferdig is not null and gjeng_id is not null and privat.gjeng_kode_ok(gjeng_id))
  with check (ferdig is not null and gjeng_id is not null and privat.gjeng_kode_ok(gjeng_id));

create or replace function public.las_ferdig_turnering()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if old.ferdig is not null then
      if not privat.gjeng_kode_ok(old.gjeng_id) then
        raise exception 'Turneringen er avsluttet og kan ikke endres.'
          using errcode = 'check_violation';
      end if;
      if new.gjeng_id is distinct from old.gjeng_id then
        raise exception 'En turnering kan ikke flyttes til en annen gjeng.'
          using errcode = 'check_violation';
      end if;
      new.ferdig := old.ferdig;
      return new;
    end if;
    if old.gjeng_id is not null and new.gjeng_id is distinct from old.gjeng_id then
      raise exception 'En turnering kan ikke flyttes til en annen gjeng.'
        using errcode = 'check_violation';
    end if;
  end if;

  if new.slettet is not null then
    raise exception 'Bare ferdige turneringer kan slettes.'
      using errcode = 'check_violation';
  end if;
  if new.ferdig is not null and new.gjeng_id is null then
    raise exception 'En turnering kan bare avsluttes i en gjeng.'
      using errcode = 'check_violation';
  end if;
  if new.gjeng_id is not null and new.ferdig is null then
    raise exception 'En turnering legges i en gjeng bare idet den avsluttes.'
      using errcode = 'check_violation';
  end if;
  if new.ferdig is not null then
    new.ferdig := now();
  end if;

  return new;
end;
$$;

-- Gir Data API beskjed om de nye kolonnene med en gang.
notify pgrst, 'reload schema';
