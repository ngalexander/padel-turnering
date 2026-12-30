import { describe, it, expect } from 'vitest';
import { startTurnering, nesteRunde, kanStarte } from '../src/logic/turnering.js';
import { hentTurnering, lagreTurnering, slettTurnering } from '../src/logic/lagring.js';
import { seedet, navn } from './hjelp.js';

const oppsett = (endre = {}) => ({ spillere: navn(10), baner: 2, poeng: 24, format: 'americano', ...endre });

describe('turnering', () => {
  it('starter med første runde og tar kopi av oppsettet', () => {
    const o = oppsett();
    const t = startTurnering(o, seedet(1));
    expect(t.oppsett).toEqual(o);
    expect(t.oppsett).not.toBe(o);
    expect(t.runder).toHaveLength(1);
    expect(t.runder[0].nr).toBe(1);
  });

  it('kamper har plass til poeng, tomt fra start', () => {
    const t = startTurnering(oppsett(), seedet(1));
    expect(t.runder[0].kamper[0]).toMatchObject({ poeng1: null, poeng2: null });
  });

  it('nesteRunde legger til en runde med riktig nummer', () => {
    let t = startTurnering(oppsett(), seedet(1));
    t = nesteRunde(t, seedet(2));
    t = nesteRunde(t, seedet(3));
    expect(t.runder.map((r) => r.nr)).toEqual([1, 2, 3]);
  });

  it('kanStarte: Americano og Mexicano er klare, faste lag kommer i steg 6', () => {
    expect(kanStarte(oppsett())).toBe(true);
    expect(kanStarte(oppsett({ format: 'mexicano' }))).toBe(true);
    expect(kanStarte(oppsett({ format: 'lag-americano' }))).toBe(false);
    expect(kanStarte(oppsett({ spillere: navn(3) }))).toBe(false);
  });
});

describe('lagring av turnering', () => {
  function falskLager() {
    const data = {};
    return {
      getItem: (k) => (k in data ? data[k] : null),
      setItem: (k, v) => { data[k] = String(v); },
      removeItem: (k) => { delete data[k]; },
    };
  }

  it('lagrer, henter og sletter', () => {
    const lager = falskLager();
    expect(hentTurnering(lager)).toBe(null);
    const t = startTurnering(oppsett(), seedet(1));
    lagreTurnering(t, lager);
    expect(hentTurnering(lager)).toEqual(t);
    slettTurnering(lager);
    expect(hentTurnering(lager)).toBe(null);
  });

  it('tåler ødelagte data', () => {
    const lager = falskLager();
    lager.setItem('padel.turnering', '{tull');
    expect(hentTurnering(lager)).toBe(null);
    lager.setItem('padel.turnering', JSON.stringify({ runder: 'nei' }));
    expect(hentTurnering(lager)).toBe(null);
  });
});
