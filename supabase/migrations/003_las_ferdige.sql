-- Padel med gjengen: ferdige turneringer kan ikke endres.
-- Krever at 002_gjenger.sql er kjørt først. Kan trygt kjøres flere ganger.
--
-- Regler:
--   * Gjeng og "ferdig" settes alltid sammen, i samme lagring: en turnering legges i en gjeng
--     idet den avsluttes, og aldri ellers. Det krever både styrekoden til turneringen og koden
--     til gjengen (se policyene i 002).
--   * Tidspunktet for "ferdig" settes av databasen, ikke av telefonen.
--   * Når en turnering er ferdig, kan ingenting i den endres, og den kan ikke flyttes.
--
-- Tillitsmodell: styrelenken gir full kontroll over turneringen, også til å avslutte den
-- (i hvilken som helst gjeng man har koden til). Del styrelenken bare med dem som skal føre poeng.
--
-- NB: Sletter du en gjeng i Supabase-dashbordet, stopper denne regelen slettingen
-- (fremmednøkkelen prøver å endre ferdige turneringer). Det er med vilje.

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

drop trigger if exists turneringer_las_ferdig on public.turneringer;
create trigger turneringer_las_ferdig
  before insert or update on public.turneringer
  for each row execute function public.las_ferdig_turnering();
