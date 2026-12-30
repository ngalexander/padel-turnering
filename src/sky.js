// All kontakt med Supabase. Id og styrekode sendes som headere som databasen sjekker (se supabase/migrations).
import { nyId, lagStyrekode, sha256Hex, utenDeling } from './logic/deling.js';

const TABELL = 'turneringer';

export function lagSky({ url, nøkkel, lagKlient }) {
  const påslått = Boolean(url && nøkkel && lagKlient);

  const klient = (headers) =>
    lagKlient(url, nøkkel, {
      global: { headers },
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });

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

    // Gir { turnering, oppdatert } eller null.
    async hent(id) {
      const { data, error } = await klient({ 'x-turnering': id })
        .from(TABELL)
        .select('data, oppdatert')
        .eq('id', id)
        .maybeSingle();
      if (error) throw new Error(`Kunne ikke hente turneringen: ${error.message}`);
      return data ? { turnering: data.data, oppdatert: data.oppdatert } : null;
    },
  };
}
