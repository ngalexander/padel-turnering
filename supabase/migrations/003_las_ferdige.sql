-- Padel med gjengen: ferdige turneringer kan ikke endres.
-- Krever at 002_gjenger.sql er kjørt først.
-- Uten dette kunne noen med styrelenken til en turnering flytte den ut av gjengens historikk
-- eller endre resultatene etterpå.

create function public.las_ferdig_turnering()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if old.ferdig is not null then
    raise exception 'Turneringen er avsluttet og kan ikke endres.'
      using errcode = 'check_violation';
  end if;
  if old.gjeng_id is not null and new.gjeng_id is distinct from old.gjeng_id then
    raise exception 'En turnering kan ikke flyttes til en annen gjeng.'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger turneringer_las_ferdig
  before update on public.turneringer
  for each row execute function public.las_ferdig_turnering();
