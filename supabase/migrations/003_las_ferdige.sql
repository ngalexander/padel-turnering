-- Padel med gjengen: ferdige turneringer kan ikke endres.
-- Krever at 002_gjenger.sql er kjørt først. Kan trygt kjøres flere ganger.
--
-- Regler:
--   * En turnering kan bare merkes som ferdig når den samtidig legges i en gjeng
--     (og det krever gjengens kode, se policyene i 002). Ellers kunne noen med bare
--     styrelenken låse en pågående turnering for godt.
--   * Tidspunktet for "ferdig" settes av databasen, ikke av telefonen.
--   * Når en turnering er ferdig, kan ingenting i den endres, og den kan ikke flyttes til en annen gjeng.

create or replace function public.las_ferdig_turnering()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if old.ferdig is not null then
      raise exception 'Turneringen er avsluttet og kan ikke endres.'
        using errcode = 'check_violation';
    end if;
    if old.gjeng_id is not null and new.gjeng_id is distinct from old.gjeng_id then
      raise exception 'En turnering kan ikke flyttes til en annen gjeng.'
        using errcode = 'check_violation';
    end if;
  end if;

  if new.ferdig is not null then
    if new.gjeng_id is null then
      raise exception 'En turnering kan bare avsluttes i en gjeng.'
        using errcode = 'check_violation';
    end if;
    new.ferdig := now();
  end if;

  return new;
end;
$$;

drop trigger if exists turneringer_las_ferdig on public.turneringer;
create trigger turneringer_las_ferdig
  before insert or update on public.turneringer
  for each row execute function public.las_ferdig_turnering();
