-- Padel med gjengen: slettede turneringer kan ikke lenger åpnes med den gamle delingslenken.
-- Krever at 004_rette_slette_sesonger.sql er kjørt først. Kan trygt kjøres flere ganger. Endrer ingen data.
-- Den som har gjeng-koden, ser fortsatt raden, så slettingen kan angres.

alter policy "Les turnering med lenke eller gjeng-kode"
  on public.turneringer
  using (
    (id::text = (select public.header_turnering()) and slettet is null)
    or (gjeng_id is not null and privat.gjeng_kode_ok(gjeng_id))
  );
