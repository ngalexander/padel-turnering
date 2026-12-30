import { describe, it, expect } from 'vitest';
import { lagRotasjon, erFullRotasjon } from '../src/logic/rotasjon.js';
import { startTurnering, nesteRunde, turneringStatus, oppsummerOppsett, visTabell, antallRunder } from '../src/logic/turnering.js';
import { nyttOppsett, FORMATER, feilIOppsett } from '../src/logic/oppsett.js';
import { settResultat } from '../src/logic/poeng.js';
import { erGyldigTurnering } from '../src/logic/lagring.js';
import { synkLag } from '../src/logic/fasteLag.js';
import { seedet, navn } from './hjelp.js';

const KOMBINASJONER = [[4, 1], [5, 1], [6, 1], [7, 1], [8, 2], [9, 2], [10, 2], [12, 3], [16, 4]];
const iKamp = (k) => [...k.lag1, ...k.lag2];
const tell = (liste) => liste.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map());
const spredning = (spillere, m) => { const v = spillere.map((s) => m.get(s) ?? 0); return Math.max(...v) - Math.min(...v); };
const makkere = (runder) => tell(runder.flatMap((r) => r.kamper.flatMap((k) => [k.lag1, k.lag2].map((l) => [...l].sort().join('+')))));

function sjekkRunde(r, spillere, baner) {
  const alle = [...r.kamper.flatMap(iKamp), ...r.sitterOver];
  expect(new Set(alle).size).toBe(alle.length);          // ingen på to steder samtidig
  expect([...alle].sort()).toEqual([...spillere].sort()); // og alle er gjort rede for
  expect(new Set(r.kamper.map((k) => k.bane)).size).toBe(r.kamper.length);
  expect(r.kamper.length).toBeLessThanOrEqual(baner);
}

describe.each(KOMBINASJONER)('Americano-rotasjon: %i spillere, %i baner', (n, baner) => {
  it.each([1, 2, 3])('er rettferdig (frø %i)', (frø) => {
    const spillere = navn(n);
    const plan = lagRotasjon(spillere, baner, [], seedet(frø));
    plan.forEach((r) => sjekkRunde(r, spillere, baner));
    expect(erFullRotasjon(spillere, plan)).toBe(true);

    const minst = Math.ceil((n * (n - 1)) / 2 / (2 * baner));
    expect(plan.length).toBeLessThanOrEqual(minst + (n === 10 ? 3 : 2));
    if ([4, 5, 8, 9, 12, 16].includes(n)) {
      expect(plan.length).toBe(minst);
      expect(Math.max(...makkere(plan).values())).toBe(1);
      const mot = tell(plan.flatMap((r) => r.kamper.flatMap((k) => k.lag1.flatMap((a) => k.lag2.map((b) => [a, b].sort().join('v'))))));
      expect([...mot.values()].every((x) => x === 2)).toBe(true);
    }
    // Rettferdig også om dere stopper underveis.
    for (let i = 1; i <= plan.length; i++) {
      const del = plan.slice(0, i);
      expect(spredning(spillere, tell(del.flatMap((r) => r.kamper.flatMap(iKamp))))).toBeLessThanOrEqual(1);
      expect(spredning(spillere, tell(del.flatMap((r) => r.sitterOver)))).toBeLessThanOrEqual(1);
    }
    // Ingen sitter over to ganger på rad når minst halvparten spiller.
    if (n <= baner * 8)
      for (let i = 1; i < plan.length; i++) expect(plan[i].sitterOver.filter((s) => plan[i - 1].sitterOver.includes(s))).toEqual([]);
  });
});

describe.each(KOMBINASJONER)('alle formater: %i spillere, %i baner', (n, baner) => {
  for (const f of FORMATER.filter((x) => x.id !== 'egendefinert')) {
    it(f.navn, () => {
      const o = { ...nyttOppsett(), spillere: navn(n), baner, format: f.id };
      o.lag = synkLag(o.spillere, []);
      if (feilIOppsett(o).length) return; // f.eks. faste lag med oddetall
      const slump = seedet(n * 7 + baner);
      let t = startTurnering(o, slump, new Date('2026-12-30T18:00:00Z'));
      const sum = oppsummerOppsett(o);
      expect(sum.runder).toBe(antallRunder(o));
      for (let i = 0; i < sum.runder; i++) {
        const r = t.runder[i];
        if (!f.utslag) sjekkRunde(r, o.spillere, baner);
        else {
          expect(new Set(r.kamper.flatMap(iKamp)).size).toBe(r.kamper.length * 4);
          expect(r.kamper.length).toBeLessThanOrEqual(baner);
        }
        r.kamper.forEach((_, k) => { t = settResultat(t, i, k, 1, 13 + Math.floor(slump() * 10)); });
        expect(erGyldigTurnering(JSON.parse(JSON.stringify(t)))).toBe(true);
        if (i < sum.runder - 1) {
          const neste = nesteRunde(t, slump);
          expect(neste.runder.length).toBe(i + 2);
          t = neste;
        }
      }
      expect(t.runder.reduce((s, r) => s + r.kamper.length, 0)).toBe(sum.kamper);
      const tab = visTabell(t);
      expect(tab.filter((r) => r.plass === 1).length).toBeGreaterThanOrEqual(1);
      expect(tab.reduce((s, r) => s + r.forskjell, 0)).toBe(0);
      if (f.utslag) {
        expect(turneringStatus(t).slutt).toBe(true);
        expect(nesteRunde(t).runder.length).toBe(t.runder.length);
        expect(tab.filter((r) => r.plass === 1)).toHaveLength(1);
      }
    });
  }
});

describe('full rotasjon', () => {
  it('sier fra når alle har spilt med alle, og fortsetter med en ny rotasjon', () => {
    const slump = seedet(4);
    let t = startTurnering({ ...nyttOppsett(), spillere: navn(5) }, slump);
    const meldt = [];
    for (let i = 0; i < 10; i++) {
      t = settResultat(t, i, 0, 1, 14);
      if (turneringStatus(t).fullRotasjon) meldt.push(i + 1);
      t = nesteRunde(t, slump);
    }
    expect(meldt).toEqual([5]);
    for (let i = 1; i < t.runder.length; i++) expect(t.runder[i].sitterOver[0]).not.toBe(t.runder[i - 1].sitterOver[0]);
  });
});
