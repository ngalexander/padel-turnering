// All kontakt med Supabase. Id og styrekode sendes som headere som databasen sjekker (se supabase/migrations).
import { nyId, lagStyrekode, sha256Hex, utenDeling } from './logic/deling.js';

const TABELL = 'turneringer';

export function lagSky({ url, nøkkel, lagKlient }) {
  const påslått = Boolean(url && nøkkel && lagKlient);

  // Én klient per sett med headere, gjenbrukt mellom hver henting.
  const klienter = new Map();
  const klient = (headers) => {
    const nøkkelTekst = JSON.stringify(headers);
    if (!klienter.has(nøkkelTekst)) {
      klienter.set(nøkkelTekst, lagKlient(url, nøkkel, {
        global: { headers },
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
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

    // Gir { turnering, oppdatert } eller null. Med kode brukes samme klient som ved lagring.
    async hent(id, kode) {
      const headers = kode ? { 'x-turnering': id, 'x-styrekode': kode } : { 'x-turnering': id };
      const { data, error } = await klient(headers)
        .from(TABELL)
        .select('data, oppdatert')
        .eq('id', id)
        .maybeSingle();
      if (error) throw new Error(`Kunne ikke hente turneringen: ${error.message}`);
      return data ? { turnering: data.data, oppdatert: data.oppdatert } : null;
    },
  };
}
