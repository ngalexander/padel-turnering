import { describe, it, expect } from 'vitest';
import { lagMexicanoRunde } from '../src/logic/mexicano.js';
import { startTurnering, nesteRunde } from '../src/logic/turnering.js';
import { settResultat } from '../src/logic/poeng.js';
import { seedet, navn } from './hjelp.js';

const tidligere = [{ kamper: [], sitterOver: [] }]; // late som én runde er spilt

describe('lagMexicanoRunde', () => {
  it('første runde blir satt opp tilfeldig, men riktig', () => {
    const r = lagMexicanoRunde(navn(10), 2, [], navn(10), seedet(1));
    expect(r.kamper).toHaveLength(2);
    expect(r.sitterOver).toHaveLength(2);
    expect(new Set([...r.kamper.flatMap((k) => [...k.lag1, ...k.lag2]), ...r.sitterOver]).size).toBe(10);
  });

  it('1 og 4 mot 2 og 3 på bane 1, 5 og 8 mot 6 og 7 på bane 2', () => {
    const rangering = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
    const r = lagMexicanoRunde(rangering, 2, tidligere, rangering, seedet(1));
    expect(r.kamper).toEqual([
      { bane: 1, lag1: ['A', 'D'], lag2: ['B', 'C'] },
      { bane: 2, lag1: ['E', 'H'], lag2: ['F', 'G'] },
    ]);
  });

  it('bruker tabellen, ikke rekkefølgen spillerne ble lagt inn i', () => {
    const spillere = ['A', 'B', 'C', 'D'];
    const r = lagMexicanoRunde(spillere, 1, tidligere, ['D', 'C', 'B', 'A'], seedet(1));
    expect(r.kamper[0]).toMatchObject({ lag1: ['D', 'A'], lag2: ['C', 'B'] });
  });

  it('de som sitter over tas ut, resten fordeles etter tabellen', () => {
    const spillere = navn(5); // S1..S5, 1 bane: én sitter over
    const runder = [{ kamper: [], sitterOver: ['S1'] }];
    const r = lagMexicanoRunde(spillere, 1, runder, ['S1', 'S2', 'S3', 'S4', 'S5'], seedet(1));
    expect(r.sitterOver).toHaveLength(1);
    expect(r.sitterOver).not.toContain('S1'); // S1 satt over sist
    const spiller = ['S1', 'S2', 'S3', 'S4', 'S5'].filter((s) => !r.sitterOver.includes(s));
    expect(r.kamper[0]).toEqual({ bane: 1, lag1: [spiller[0], spiller[3]], lag2: [spiller[1], spiller[2]] });
  });
});

describe('Mexicano i en turnering', () => {
  it('runde 2 settes opp etter resultatene i runde 1', () => {
    const oppsett = { spillere: navn(8), baner: 2, poeng: 24, format: 'mexicano' };
    let t = startTurnering(oppsett, seedet(4));
    const [k1, k2] = t.runder[0].kamper;
    t = settResultat(t, 0, 0, 1, 20); // k1.lag1: 20, k1.lag2: 4
    t = settResultat(t, 0, 1, 1, 14); // k2.lag1: 14, k2.lag2: 10
    t = nesteRunde(t, seedet(5));

    // Rangering: k1.lag1 (20), k2.lag1 (14), k2.lag2 (10), k1.lag2 (4). Like poeng sorteres på navn.
    const sorter = (lag) => [...lag].sort((a, b) => a.localeCompare(b, 'nb'));
    const rangering = [...sorter(k1.lag1), ...sorter(k2.lag1), ...sorter(k2.lag2), ...sorter(k1.lag2)];
    const [bane1, bane2] = t.runder[1].kamper;
    expect(bane1).toMatchObject({ lag1: [rangering[0], rangering[3]], lag2: [rangering[1], rangering[2]] });
    expect(bane2).toMatchObject({ lag1: [rangering[4], rangering[7]], lag2: [rangering[5], rangering[6]] });
  });

  it('rundgangen er rettferdig også i Mexicano', () => {
    const oppsett = { spillere: navn(10), baner: 2, poeng: 24, format: 'mexicano' };
    let t = startTurnering(oppsett, seedet(1));
    for (let i = 0; i < 4; i++) t = nesteRunde(t, seedet(i + 2));
    const satt = t.runder.flatMap((r) => r.sitterOver).sort();
    expect(satt).toEqual(navn(10).sort());
  });
});
