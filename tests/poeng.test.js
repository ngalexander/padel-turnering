import { describe, it, expect } from 'vitest';
import { settResultat, tabell, manglerResultat } from '../src/logic/poeng.js';

const kamp = (bane, lag1, lag2, poeng1 = null, poeng2 = null) => ({ bane, lag1, lag2, poeng1, poeng2 });

function turnering(runder, poeng = 24) {
  return {
    oppsett: { spillere: ['A', 'B', 'C', 'D', 'E'], baner: 1, poeng, format: 'americano' },
    runder,
  };
}

const enRunde = () =>
  turnering([{ nr: 1, kamper: [kamp(1, ['A', 'B'], ['C', 'D'])], sitterOver: ['E'] }]);

describe('settResultat', () => {
  it('15 for lag 1 gir 9 til lag 2 når det spilles til 24', () => {
    const k = settResultat(enRunde(), 0, 0, 1, '15').runder[0].kamper[0];
    expect([k.poeng1, k.poeng2]).toEqual([15, 9]);
  });

  it('virker også når poeng føres for lag 2', () => {
    const k = settResultat(enRunde(), 0, 0, 2, 10).runder[0].kamper[0];
    expect([k.poeng1, k.poeng2]).toEqual([14, 10]);
  });

  it('bruker poengene fra oppsettet', () => {
    const t = turnering([{ nr: 1, kamper: [kamp(1, ['A', 'B'], ['C', 'D'])], sitterOver: [] }], 32);
    const k = settResultat(t, 0, 0, 1, 20).runder[0].kamper[0];
    expect([k.poeng1, k.poeng2]).toEqual([20, 12]);
  });

  it('holder seg mellom 0 og totalen', () => {
    const over = settResultat(enRunde(), 0, 0, 1, 30).runder[0].kamper[0];
    expect([over.poeng1, over.poeng2]).toEqual([24, 0]);
    const under = settResultat(enRunde(), 0, 0, 1, -3).runder[0].kamper[0];
    expect([under.poeng1, under.poeng2]).toEqual([0, 24]);
  });

  it('runder ned desimaltall', () => {
    const k = settResultat(enRunde(), 0, 0, 1, '7.8').runder[0].kamper[0];
    expect([k.poeng1, k.poeng2]).toEqual([7, 17]);
  });

  it('tomt felt fjerner resultatet', () => {
    const med = settResultat(enRunde(), 0, 0, 1, 15);
    const k = settResultat(med, 0, 0, 1, '').runder[0].kamper[0];
    expect([k.poeng1, k.poeng2]).toEqual([null, null]);
  });

  it('endrer ikke den gamle turneringen', () => {
    const t = enRunde();
    settResultat(t, 0, 0, 1, 15);
    expect(t.runder[0].kamper[0].poeng1).toBe(null);
  });
});

describe('manglerResultat', () => {
  it('teller kamper uten poeng i en runde', () => {
    const t = turnering([{
      nr: 1,
      kamper: [kamp(1, ['A', 'B'], ['C', 'D'], 12, 12), kamp(2, ['E', 'F'], ['G', 'H'])],
      sitterOver: [],
    }]);
    expect(manglerResultat(t.runder[0])).toBe(1);
  });
});

describe('tabell', () => {
  it('summerer poeng, seire, uavgjort, tap og forskjell', () => {
    const t = turnering([
      { nr: 1, kamper: [kamp(1, ['A', 'B'], ['C', 'D'], 15, 9)], sitterOver: ['E'] },
      { nr: 2, kamper: [kamp(1, ['A', 'C'], ['E', 'B'], 12, 12)], sitterOver: ['D'] },
    ]);
    const a = tabell(t).find((r) => r.navn === 'A');
    expect(a).toMatchObject({ poeng: 27, spilt: 2, vunnet: 1, uavgjort: 1, tapt: 0, forskjell: 6, sittetOver: 0 });
    const d = tabell(t).find((r) => r.navn === 'D');
    expect(d).toMatchObject({ poeng: 9, spilt: 1, vunnet: 0, tapt: 1, forskjell: -6, sittetOver: 1 });
  });

  it('de som sitter over får ikke poeng', () => {
    const t = turnering([{ nr: 1, kamper: [kamp(1, ['A', 'B'], ['C', 'D'], 15, 9)], sitterOver: ['E'] }]);
    expect(tabell(t).find((r) => r.navn === 'E')).toMatchObject({ poeng: 0, spilt: 0, sittetOver: 1 });
  });

  it('kamper uten resultat telles ikke', () => {
    const t = enRunde();
    expect(tabell(t).every((r) => r.poeng === 0 && r.spilt === 0)).toBe(true);
  });

  it('sorterer på poeng, så seire, så forskjell, så navn', () => {
    const t = turnering([
      // A og B: 15 poeng og seier. C og D: 9 poeng.
      { nr: 1, kamper: [kamp(1, ['A', 'B'], ['C', 'D'], 15, 9)], sitterOver: ['E'] },
    ]);
    expect(tabell(t).map((r) => r.navn)).toEqual(['A', 'B', 'C', 'D', 'E']);

    const lik = {
      oppsett: { spillere: ['A', 'B', 'C', 'D', 'E', 'F'], baner: 1, poeng: 24, format: 'americano' },
      runder: [
        { nr: 1, kamper: [kamp(1, ['A', 'B'], ['C', 'D'], 12, 12)], sitterOver: ['E', 'F'] },
        { nr: 2, kamper: [kamp(1, ['E', 'F'], ['A', 'C'], 13, 11)], sitterOver: ['B', 'D'] },
      ],
    };
    // A: 12+11=23, C: 23, E: 13, F: 13, B: 12, D: 12. A og C er like på alt → navn.
    // E og F har 13 og én seier hver; B og D har 12.
    expect(tabell(lik).map((r) => r.navn)).toEqual(['A', 'C', 'E', 'F', 'B', 'D']);
  });

  it('gir plassnummer, og like spillere deler plass', () => {
    const t = turnering([{ nr: 1, kamper: [kamp(1, ['A', 'B'], ['C', 'D'], 15, 9)], sitterOver: ['E'] }]);
    expect(tabell(t).map((r) => r.plass)).toEqual([1, 1, 3, 3, 5]);
  });
});
