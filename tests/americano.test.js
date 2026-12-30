import { describe, it, expect } from 'vitest';
import { lagAmericanoRunde, velgSitterOver } from '../src/logic/americano.js';
import { seedet, navn } from './hjelp.js';

// Spiller n runder etter hverandre og gir alle rundene tilbake.
function spill(spillere, baner, antall, frø = 1) {
  const tilfeldig = seedet(frø);
  const runder = [];
  for (let i = 0; i < antall; i++) runder.push(lagAmericanoRunde(spillere, baner, runder, tilfeldig));
  return runder;
}

const iKamp = (kamp) => [...kamp.lag1, ...kamp.lag2];

function partnerTelling(runder) {
  const t = new Map();
  for (const r of runder)
    for (const k of r.kamper)
      for (const lag of [k.lag1, k.lag2]) {
        const nøkkel = [...lag].sort().join('+');
        t.set(nøkkel, (t.get(nøkkel) ?? 0) + 1);
      }
  return t;
}

describe('én runde', () => {
  it('10 spillere på 2 baner: 8 spiller, 2 sitter over', () => {
    const [r] = spill(navn(10), 2, 1);
    expect(r.kamper).toHaveLength(2);
    expect(r.sitterOver).toHaveLength(2);
    const alle = [...r.kamper.flatMap(iKamp), ...r.sitterOver];
    expect(new Set(alle).size).toBe(10);
  });

  it('hver kamp er to mot to, på hver sin bane', () => {
    const [r] = spill(navn(8), 2, 1);
    expect(r.kamper.map((k) => k.bane)).toEqual([1, 2]);
    for (const k of r.kamper) {
      expect(k.lag1).toHaveLength(2);
      expect(k.lag2).toHaveLength(2);
    }
  });

  it('bruker ikke flere baner enn spillerne fyller', () => {
    const [r] = spill(navn(9), 3, 1);
    expect(r.kamper).toHaveLength(2);
    expect(r.sitterOver).toHaveLength(1);
  });

  it('12 spillere på 2 baner: 4 sitter over', () => {
    const [r] = spill(navn(12), 2, 1);
    expect(r.sitterOver).toHaveLength(4);
  });
});

describe('rundgang for de som sitter over', () => {
  it('ingen sitter over to ganger før alle har sittet over én gang', () => {
    for (const [n, baner] of [[10, 2], [9, 2], [6, 1], [13, 3], [11, 2]]) {
      const spillere = navn(n);
      const runder = spill(spillere, baner, 12);
      const ganger = Object.fromEntries(spillere.map((s) => [s, 0]));
      for (const r of runder) {
        for (const s of r.sitterOver) ganger[s]++;
        const tall = Object.values(ganger);
        expect(Math.max(...tall) - Math.min(...tall)).toBeLessThanOrEqual(1);
      }
    }
  });

  it('10 spillere på 2 baner: alle har sittet over nøyaktig én gang etter 5 runder', () => {
    const runder = spill(navn(10), 2, 5);
    const satt = runder.flatMap((r) => r.sitterOver).sort();
    expect(satt).toEqual(navn(10).sort());
  });

  it('samme spiller sitter ikke over to runder på rad når det kan unngås', () => {
    const runder = spill(navn(10), 2, 10);
    for (let i = 1; i < runder.length; i++) {
      const forrige = new Set(runder[i - 1].sitterOver);
      expect(runder[i].sitterOver.some((s) => forrige.has(s))).toBe(false);
    }
  });

  it('ingen sitter over når antallet går opp', () => {
    const runder = spill(navn(8), 2, 4);
    expect(runder.every((r) => r.sitterOver.length === 0)).toBe(true);
  });

  it('velgSitterOver velger de som har sittet minst', () => {
    const tidligere = [{ kamper: [], sitterOver: ['S1', 'S2'] }];
    const valgt = velgSitterOver(navn(6), 2, tidligere, seedet(3));
    expect(valgt).not.toContain('S1');
    expect(valgt).not.toContain('S2');
  });
});

describe('nye makkere', () => {
  it('8 spillere: ingen får samme makker to ganger i de første 4 rundene', () => {
    for (const frø of [1, 2, 3, 4, 5]) {
      const t = partnerTelling(spill(navn(8), 2, 4, frø));
      expect(Math.max(...t.values())).toBe(1);
    }
  });

  it('8 spillere: ingen har samme makker mer enn to ganger på 7 runder', () => {
    for (const frø of [1, 2, 3]) {
      const t = partnerTelling(spill(navn(8), 2, 7, frø));
      expect(Math.max(...t.values())).toBeLessThanOrEqual(2);
    }
  });

  it('10 spillere: ingen får samme makker to ganger i de første 5 rundene', () => {
    const t = partnerTelling(spill(navn(10), 2, 5));
    expect(Math.max(...t.values())).toBe(1);
  });
});
