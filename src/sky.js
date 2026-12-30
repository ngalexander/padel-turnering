// All kontakt med Supabase. Id og styrekode sendes som headere som databasen sjekker (se supabase/migrations).
import { nyId, lagStyrekode, sha256Hex, utenDeling } from './logic/deling.js';
import { erGyldigTurnering } from './logic/lagring.js';

const TABELL = 'turneringer';
const GJENGER = 'gjenger';

export function lagSky({ url, nøkkel, lagKlient }) {
  const påslått = Boolean(url && nøkkel && lagKlient);

  // Én klient per sett med headere, gjenbrukt mellom hver henting.
  const klienter = new Map();
  const klient = (headers) => {
    const nøkkelTekst = JSON.stringify(headers);
    if (!klienter.has(nøkkelTekst)) {
      klienter.set(nøkkelTekst, lagKlient(url, nøkkel, {
        global: { headers },
        // Egen lagringsnøkkel per klient, ellers advarer Supabase om flere klienter.
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: `padel-${klienter.size}` },
      }));
    }
    return klienter.get(nøkkelTekst);
  };

  return {
    påslått,

    // Lagrer turneringen første gang. Gir tilbake { id, kode }.
    async opprett(turnering) {
      const id = nyId();
      const kode = lagStyrekode();
      const { error } = await klient({ 'x-turnering': id })
        .from(TABELL)
        .insert({ id, data: utenDeling(turnering), styre_hash: await sha256Hex(kode) });
      if (error) throw new Error(`Kunne ikke dele turneringen: ${error.message}`);
      return { id, kode };
    },

    async lastOpp(turnering) {
      const { id, kode } = turnering.deling;
      const { data, error } = await klient({ 'x-turnering': id, 'x-styrekode': kode })
        .from(TABELL)
        .update({ data: utenDeling(turnering) })
        .eq('id', id)
        .select('id');
      if (error) throw new Error(`Kunne ikke lagre: ${error.message}`);
      if (!data || data.length === 0) throw new Error('Ble ikke lagret: styrekoden er feil, eller turneringen finnes ikke.');
    },

    // ---------- Gjeng ----------

    async opprettGjeng(navn) {
      const id = nyId();
      const kode = lagStyrekode();
      const { error } = await klient({ 'x-gjeng-kode': kode })
        .from(GJENGER)
        .insert({ id, navn, styre_hash: await sha256Hex(kode) });
      if (error) throw new Error(`Kunne ikke lage gjengen: ${error.message}`);
      return { id, kode, navn };
    },

    // Gir gjengens navn, eller null hvis lenken er feil.
    async hentGjeng({ id, kode }) {
      const { data, error } = await klient({ 'x-gjeng-kode': kode })
        .from(GJENGER)
        .select('id, navn')
        .eq('id', id)
        .maybeSingle();
      if (error) throw new Error(`Kunne ikke hente gjengen: ${error.message}`);
      return data ? data.navn : null;
    },

    // Ferdige turneringer i gjengen, eldste først: [{ id, turnering, ferdig }]
    async hentHistorikk({ id, kode }) {
      const { data, error } = await klient({ 'x-gjeng-kode': kode })
        .from(TABELL)
        .select('id, data, ferdig')
        .eq('gjeng_id', id)
        .order('ferdig', { ascending: true });
      if (error) throw new Error(`Kunne ikke hente historikken: ${error.message}`);
      // Hopp over rader med ødelagte data, så én feil ikke stopper hele historikken.
      return (data ?? [])
        .filter((r) => r.ferdig && !Number.isNaN(Date.parse(r.ferdig)) && erGyldigTurnering(r.data))
        .map((r) => ({ id: r.id, turnering: r.data, ferdig: r.ferdig }));
    },

    // Lagrer en ferdig turnering i gjengens historikk. Gir tilbake delingsinfoen.
    async lagreIHistorikk(turnering, gjeng, nå = new Date()) {
      const ferdig = nå.toISOString();
      const data = utenDeling(turnering);
      if (turnering.deling) {
        const { id, kode } = turnering.deling;
        const { data: rader, error } = await klient({ 'x-turnering': id, 'x-styrekode': kode, 'x-gjeng-kode': gjeng.kode })
          .from(TABELL)
          .update({ data, gjeng_id: gjeng.id, ferdig })
          .eq('id', id)
          .select('id');
        if (error) throw new Error(`Kunne ikke lagre i historikken: ${error.message}`);
        if (!rader || rader.length === 0) throw new Error('Kunne ikke lagre i historikken: koden er feil.');
        return turnering.deling;
      }
      const id = nyId();
      const kode = lagStyrekode();
      const { error } = await klient({ 'x-gjeng-kode': gjeng.kode })
        .from(TABELL)
        .insert({ id, data, styre_hash: await sha256Hex(kode), gjeng_id: gjeng.id, ferdig });
      if (error) throw new Error(`Kunne ikke lagre i historikken: ${error.message}`);
      return { id, kode };
    },

    // Gir { turnering, oppdatert } eller null. Med kode brukes samme klient som ved lagring.
    async hent(id, kode) {
      const headers = kode ? { 'x-turnering': id, 'x-styrekode': kode } : { 'x-turnering': id };
      const { data, error } = await klient(headers)
        .from(TABELL)
        .select('data, oppdatert')
        .eq('id', id)
        .maybeSingle();
      if (error) throw new Error(`Kunne ikke hente turneringen: ${error.message}`);
      if (!data) return null;
      if (!erGyldigTurnering(data.data)) throw new Error('turneringen har ugyldige data');
      return { turnering: data.data, oppdatert: data.oppdatert };
    },
  };
}
