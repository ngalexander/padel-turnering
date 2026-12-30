import { describe, it, expect } from 'vitest';
import {
  trekkLag,
  synkLag,
  byttSpillere,
  lagLagAmericanoRunde,
  lagLagMexicanoRunde,
  lagTabell,
  lagNavn,
} from '../src/logic/fasteLag.js';
import { startTurnering, nesteRunde, kanStarte } from '../src/logic/turnering.js';
import { settResultat } from '../src/logic/poeng.js';
import { seedet, navn } from './hjelp.js';

const nøkkel = (lag) => [...lag].sort().join('+');
const lagFra = (n) => Array.from({ length: n / 2 }, (_, i) => [`S${2 * i + 1}`, `S${2 * i + 2}`]);

function spill(lag, baner, antall, frø = 1) {
  const tilfeldig = seedet(frø);
  const runder = [];
  for (let i = 0; i < antall; i++) runder.push(lagLagAmericanoRunde(lag, baner, runder, tilfeldig));
  return runder;
}

describe('trekkLag', () => {
  it('lager par der alle er med nøyaktig én gang', () => {
    const lag = trekkLag(navn(10), seedet(1));
    expect(lag).toHaveLength(5);
    expect(lag.flat().sort()).toEqual(navn(10).sort());
  });

  it('gir ulike lag med ulik tilfeldighet', () => {
    expect(trekkLag(navn(10), seedet(1))).not.toEqual(trekkLag(navn(10), seedet(2)));
  });
});

describe('synkLag', () => {
  it('parer i rekkefølge når det ikke finnes lag', () => {
    expect(synkLag(['A', 'B', 'C', 'D'], [])).toEqual([['A', 'B'], ['C', 'D']]);
  });

  it('beholder lag som fortsatt er gyldige', () => {
    expect(synkLag(['A', 'B', 'C', 'D'], [['A', 'D'], ['B', 'C']])).toEqual([['A', 'D'], ['B', 'C']]);
  });

  it('når en spiller fjernes, blir makkeren paret med nye spillere', () => {
    const lag = synkLag(['A', 'B', 'C', 'E', 'F', 'G'], [['A', 'D'], ['B', 'C']]);
    expect(lag).toEqual([['B', 'C'], ['A', 'E'], ['F', 'G']]);
  });

  it('en spiller til overs står uten lag', () => {
    expect(synkLag(['A', 'B', 'C'], [])).toEqual([['A', 'B']]);
  });
});

describe('byttSpillere', () => {
  it('bytter to spillere mellom lag', () => {
    expect(byttSpillere([['A', 'B'], ['C', 'D']], 'B', 'C')).toEqual([['A', 'C'], ['B', 'D']]);
  });

  it('gjør ingenting med spillere på samme lag', () => {
    expect(byttSpillere([['A', 'B'], ['C', 'D']], 'A', 'B')).toEqual([['A', 'B'], ['C', 'D']]);
  });
});

describe('Lag-Americano', () => {
  it('makkerne er alltid de samme', () => {
    const lag = lagFra(10);
    const gyldige = new Set(lag.map(nøkkel));
    for (const r of spill(lag, 2, 10))
      for (const k of r.kamper) {
        expect(gyldige.has(nøkkel(k.lag1))).toBe(true);
        expect(gyldige.has(nøkkel(k.lag2))).toBe(true);
      }
  });

  it('5 lag på 2 baner: ett lag sitter over, og alle lag sitter over én gang i løpet av 5 runder', () => {
    const runder = spill(lagFra(10), 2, 5);
    for (const r of runder) {
      expect(r.kamper).toHaveLength(2);
      expect(r.sitterOver).toHaveLength(2);
    }
    expect(runder.flatMap((r) => r.sitterOver).sort()).toEqual(navn(10).sort());
  });

  it('bruker ikke flere baner enn lagene fyller', () => {
    const [r] = spill(lagFra(6), 3, 1);
    expect(r.kamper).toHaveLength(1);
    expect(r.sitterOver).toHaveLength(2);
  });

  it('når alle lag får plass: alle møter alle nøyaktig én gang i løpet av en full runde', () => {
    for (const [antallLag, baner] of [[4, 2], [5, 2], [6, 3], [7, 3], [8, 4], [10, 5]]) {
      for (const frø of [1, 2, 3]) {
        const runder = spill(lagFra(antallLag * 2), baner, antallLag % 2 ? antallLag : antallLag - 1, frø);
        const møter = new Map();
        for (const r of runder)
          for (const k of r.kamper) {
            const m = [nøkkel(k.lag1), nøkkel(k.lag2)].sort().join(' v ');
            møter.set(m, (møter.get(m) ?? 0) + 1);
          }
        expect(møter.size).toBe((antallLag * (antallLag - 1)) / 2);
        expect(Math.max(...møter.values())).toBe(1);
      }
    }
  });

  it('6 lag: ingen lag møter hverandre to ganger de første 3 rundene', () => {
    for (const frø of [1, 2, 3]) {
      const møter = new Map();
      for (const r of spill(lagFra(12), 3, 3, frø))
        for (const k of r.kamper) {
          const m = [nøkkel(k.lag1), nøkkel(k.lag2)].sort().join(' v ');
          møter.set(m, (møter.get(m) ?? 0) + 1);
        }
      expect(Math.max(...møter.values())).toBe(1);
    }
  });
});

describe('Lag-Mexicano', () => {
  it('lag 1 mot lag 2 på bane 1, lag 3 mot lag 4 på bane 2', () => {
    const lag = [['A', 'B'], ['C', 'D'], ['E', 'F'], ['G', 'H']];
    const rangering = ['G', 'H', 'A', 'B', 'E', 'F', 'C', 'D'];
    const r = lagLagMexicanoRunde(lag, 2, [{ kamper: [], sitterOver: [] }], rangering, seedet(1));
    expect(r.kamper).toEqual([
      { bane: 1, lag1: ['G', 'H'], lag2: ['A', 'B'] },
      { bane: 2, lag1: ['E', 'F'], lag2: ['C', 'D'] },
    ]);
  });

  it('første runde er tilfeldig, men med faste par', () => {
    const lag = lagFra(8);
    const r = lagLagMexicanoRunde(lag, 2, [], navn(8), seedet(1));
    const gyldige = new Set(lag.map(nøkkel));
    expect(r.kamper.every((k) => gyldige.has(nøkkel(k.lag1)) && gyldige.has(nøkkel(k.lag2)))).toBe(true);
  });
});

describe('faste lag i en turnering', () => {
  const oppsett = (format) => ({
    spillere: navn(8), baner: 2, poeng: 24, format,
    lag: [['S1', 'S8'], ['S2', 'S7'], ['S3', 'S6'], ['S4', 'S5']],
  });

  it('kanStarte er sann for begge lagformatene', () => {
    expect(kanStarte(oppsett('lag-americano'))).toBe(true);
    expect(kanStarte(oppsett('lag-mexicano'))).toBe(true);
  });

  it('Lag-Americano bruker parene fra oppsettet', () => {
    const t = startTurnering(oppsett('lag-americano'), seedet(1));
    const gyldige = new Set(oppsett().lag.map(nøkkel));
    expect(t.runder[0].kamper.every((k) => gyldige.has(nøkkel(k.lag1)) && gyldige.has(nøkkel(k.lag2)))).toBe(true);
  });

  it('Lag-Mexicano: vinnerne møtes på bane 1 i runde 2', () => {
    let t = startTurnering(oppsett('lag-mexicano'), seedet(1));
    t = settResultat(t, 0, 0, 1, 20);
    t = settResultat(t, 0, 1, 1, 14);
    const vinnere = [nøkkel(t.runder[0].kamper[0].lag1), nøkkel(t.runder[0].kamper[1].lag1)].sort();
    t = nesteRunde(t, seedet(2));
    const bane1 = t.runder[1].kamper[0];
    expect([nøkkel(bane1.lag1), nøkkel(bane1.lag2)].sort()).toEqual(vinnere);
  });

  it('lagTabell hopper over lag med spillere som ikke finnes', () => {
    const t = { oppsett: { spillere: ['A', 'B'], baner: 1, poeng: 24, format: 'lag-americano', lag: [['A', 'B'], ['X', 'Y']] }, runder: [] };
    expect(lagTabell(t).map((r) => r.navn)).toEqual(['A & B']);
  });

  it('lagTabell viser ett rad per lag med lagets poeng', () => {
    let t = startTurnering(oppsett('lag-americano'), seedet(1));
    t = settResultat(t, 0, 0, 1, 15);
    const rader = lagTabell(t);
    expect(rader).toHaveLength(4);
    expect(rader[0]).toMatchObject({ navn: lagNavn(t.runder[0].kamper[0].lag1), poeng: 15, plass: 1 });
  });
});
