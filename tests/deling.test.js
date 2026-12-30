import { describe, it, expect } from 'vitest';
import { lagStyrekode, sha256Hex, lagLenker, lesLenke, utenDeling, nyId } from '../src/logic/deling.js';
import { lagSky } from '../src/sky.js';

const ID = '3f2b8c1e-9a4d-4e7b-b0c2-1d5e6f7a8b9c';

describe('lenker', () => {
  it('styrekoden er 32 heksadesimale tegn og forskjellig hver gang', () => {
    const a = lagStyrekode();
    expect(a).toMatch(/^[0-9a-f]{32}$/);
    expect(lagStyrekode()).not.toBe(a);
  });

  it('nyId lager en gyldig uuid', () => {
    expect(nyId()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it('sha256Hex gir kjent svar', async () => {
    expect(await sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  it('lager se- og styrelenke med koden etter #, så den aldri sendes til en server', () => {
    const l = lagLenker('https://padel.no/', ID, 'ab'.repeat(16));
    expect(l.se).toBe(`https://padel.no/#se=${ID}`);
    expect(l.styr).toBe(`https://padel.no/#styr=${ID}.${'ab'.repeat(16)}`);
  });

  it('fjerner gammel # og ? fra adressen', () => {
    expect(lagLenker('https://padel.no/?x=1#styr=gammel', ID, 'ab'.repeat(16)).se).toBe(`https://padel.no/#se=${ID}`);
  });

  it('leser lenkene tilbake', () => {
    expect(lesLenke(`#se=${ID}`)).toEqual({ modus: 'se', id: ID });
    expect(lesLenke(`#styr=${ID}.${'ab'.repeat(16)}`)).toEqual({ modus: 'styr', id: ID, kode: 'ab'.repeat(16) });
  });

  it('avviser ugyldige lenker', () => {
    expect(lesLenke('')).toBe(null);
    expect(lesLenke('#se=tull')).toBe(null);
    expect(lesLenke(`#styr=${ID}`)).toBe(null);
    expect(lesLenke(`#styr=${ID}.<script>`)).toBe(null);
  });

  it('utenDeling fjerner styrekoden før turneringen lastes opp', () => {
    const t = { oppsett: {}, runder: [], deling: { id: ID, kode: 'hemmelig' } };
    expect(utenDeling(t)).toEqual({ oppsett: {}, runder: [] });
    expect(t.deling).toBeDefined();
  });
});

// Falsk Supabase-klient som husker hva den ble bedt om.
function falskKlient(svar = {}) {
  const logg = [];
  const lagKlient = (url, nøkkel, valg) => {
    const k = { url, nøkkel, headers: valg.global.headers };
    return {
      from(tabell) {
        const spørring = { tabell, headers: k.headers };
        const kjede = {
          insert(rad) { spørring.insert = rad; logg.push(spørring); return Promise.resolve(svar.insert ?? { error: null }); },
          update(rad) { spørring.update = rad; return kjede; },
          select(kol) { spørring.select = kol; return kjede; },
          eq(kol, v) {
            spørring.eq = [kol, v];
            if (spørring.update) { logg.push(spørring); return { select: () => Promise.resolve(svar.update ?? { data: [{ id: v }], error: null }) }; }
            return kjede;
          },
          maybeSingle() { logg.push(spørring); return Promise.resolve(svar.select ?? { data: null, error: null }); },
        };
        return kjede;
      },
    };
  };
  return { lagKlient, logg };
}

describe('sky', () => {
  const t = { oppsett: { spillere: ['A'] }, runder: [] };

  it('opprett sender id, data og bare hash av koden', async () => {
    const { lagKlient, logg } = falskKlient();
    const sky = lagSky({ url: 'https://x.supabase.co', nøkkel: 'sb_publishable_x', lagKlient });
    const deling = await sky.opprett({ ...t, deling: { id: 'gammel', kode: 'gammel' } });
    expect(deling.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(deling.kode).toMatch(/^[0-9a-f]{32}$/);
    const rad = logg[0].insert;
    expect(rad).toEqual({ id: deling.id, data: t, styre_hash: await sha256Hex(deling.kode) });
    expect(JSON.stringify(rad)).not.toContain(deling.kode);
  });

  it('lastOpp sender id og styrekode som headere', async () => {
    const { lagKlient, logg } = falskKlient();
    const sky = lagSky({ url: 'u', nøkkel: 'n', lagKlient });
    await sky.lastOpp({ ...t, deling: { id: ID, kode: 'k'.repeat(32) } });
    expect(logg[0].headers).toEqual({ 'x-turnering': ID, 'x-styrekode': 'k'.repeat(32) });
    expect(logg[0].update).toEqual({ data: t });
    expect(logg[0].eq).toEqual(['id', ID]);
  });

  it('lastOpp feiler tydelig når koden er feil (ingen rader endret)', async () => {
    const { lagKlient } = falskKlient({ update: { data: [], error: null } });
    const sky = lagSky({ url: 'u', nøkkel: 'n', lagKlient });
    await expect(sky.lastOpp({ ...t, deling: { id: ID, kode: 'feil' } })).rejects.toThrow('styrekoden');
  });

  it('hent sender bare id-headeren og gir data og tidspunkt', async () => {
    const { lagKlient, logg } = falskKlient({ select: { data: { data: t, oppdatert: '2026-12-30T10:00:00Z' }, error: null } });
    const sky = lagSky({ url: 'u', nøkkel: 'n', lagKlient });
    expect(await sky.hent(ID)).toEqual({ turnering: t, oppdatert: '2026-12-30T10:00:00Z' });
    expect(logg[0].headers).toEqual({ 'x-turnering': ID });
  });

  it('hent gir null når turneringen ikke finnes', async () => {
    const { lagKlient } = falskKlient();
    const sky = lagSky({ url: 'u', nøkkel: 'n', lagKlient });
    expect(await sky.hent(ID)).toBe(null);
  });

  it('gjenbruker samme klient for samme turnering', async () => {
    const { lagKlient } = falskKlient({ select: { data: { data: t, oppdatert: 'x' }, error: null } });
    let antall = 0;
    const tellende = (...a) => { antall++; return lagKlient(...a); };
    const sky = lagSky({ url: 'u', nøkkel: 'n', lagKlient: tellende });
    await sky.hent(ID);
    await sky.hent(ID);
    await sky.hent(ID);
    expect(antall).toBe(1);
  });

  it('er av når url eller nøkkel mangler', () => {
    expect(lagSky({ url: '', nøkkel: '' }).påslått).toBe(false);
  });
});
