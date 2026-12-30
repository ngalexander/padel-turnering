import { describe, it, expect } from 'vitest';
import { samletTabell, oppsummer, kjenteSpillere } from '../src/logic/historikk.js';

const kamp = (lag1, lag2, poeng1, poeng2) => ({ bane: 1, lag1, lag2, poeng1, poeng2 });

// To kvelder, eldste først: én til 24 poeng, én til 32.
const kveld1 = {
  oppsett: { spillere: ['Ola', 'Kari', 'Per', 'Lise', 'Mats'], baner: 1, poeng: 24, format: 'americano', lag: [] },
  runder: [
    { nr: 1, kamper: [kamp(['Ola', 'Kari'], ['Per', 'Lise'], 18, 6)], sitterOver: ['Mats'] },
    { nr: 2, kamper: [kamp(['Ola', 'Mats'], ['Kari', 'Per'], 13, 11)], sitterOver: ['Lise'] },
  ],
};
const kveld2 = {
  oppsett: { spillere: ['ola', 'Kari', 'Per', 'Nora'], baner: 1, poeng: 32, format: 'americano', lag: [] },
  runder: [{ nr: 1, kamper: [kamp(['Nora', 'Per'], ['ola', 'Kari'], 20, 12)], sitterOver: [] }],
};
const tom = {
  oppsett: { spillere: ['A', 'B', 'C', 'D'], baner: 1, poeng: 24, format: 'americano', lag: [] },
  runder: [{ nr: 1, kamper: [kamp(['A', 'B'], ['C', 'D'], null, null)], sitterOver: [] }],
};

describe('samletTabell', () => {
  const rader = samletTabell([kveld1, kveld2]);
  const rad = (navn) => rader.find((r) => r.navn.toLowerCase() === navn.toLowerCase());

  it('slår sammen samme navn uansett store og små bokstaver', () => {
    expect(rader.filter((r) => r.navn.toLowerCase() === 'ola')).toHaveLength(1);
  });

  it('teller turneringer, kamper og resultater over flere kvelder', () => {
    expect(rad('Ola')).toMatchObject({ turneringer: 2, kamper: 3, vunnet: 2, uavgjort: 0, tapt: 1, poeng: 43, mulige: 80 });
  });

  it('poengprosent tar hensyn til ulike poeng per kamp', () => {
    // Ola: 18 + 13 + 12 = 43 av 24 + 24 + 32 = 80 mulige
    expect(rad('Ola').prosent).toBeCloseTo(53.75, 1);
    // Nora: 20 av 32
    expect(rad('Nora').prosent).toBeCloseTo(62.5, 1);
  });

  it('teller turneringsseire (plass 1 på kvelden)', () => {
    // Kveld 1: Ola 31 poeng (18+13) er alene øverst. Kveld 2: Nora og Per (20) deler førsteplass.
    expect(rad('Ola').seire).toBe(1);
    expect(rad('Nora').seire).toBe(1);
    expect(rad('Per').seire).toBe(1);
    expect(rad('Kari').seire).toBe(0);
  });

  it('sorterer på poengprosent, så turneringsseire, så kamper', () => {
    const rekkefølge = rader.map((r) => r.navn);
    expect(rekkefølge[0]).toBe('Nora');
    expect(rader.map((r) => r.prosent)).toEqual([...rader.map((r) => r.prosent)].sort((a, b) => b - a));
  });

  it('gir plassnummer', () => {
    expect(rader[0].plass).toBe(1);
  });

  it('spillere uten spilte kamper er ikke med', () => {
    expect(samletTabell([tom])).toEqual([]);
  });

  it('turnering uten resultater gir ingen turneringsseier', () => {
    expect(samletTabell([kveld1, tom]).every((r) => r.turneringer <= 2)).toBe(true);
  });

  it('bruker siste skrivemåte av navnet', () => {
    expect(rad('ola').navn).toBe('ola');
  });
});

describe('oppsummer', () => {
  it('gir format, antall spillere, runder og vinnere', () => {
    expect(oppsummer(kveld1)).toEqual({ format: 'Americano', spillere: 5, runder: 2, vinnere: ['Ola'] });
  });

  it('ingen vinnere når ingenting er spilt', () => {
    expect(oppsummer(tom).vinnere).toEqual([]);
  });

  it('faste lag: vinnerlaget vises som par', () => {
    const lag = {
      oppsett: { spillere: ['A', 'B', 'C', 'D'], baner: 1, poeng: 24, format: 'lag-americano', lag: [['A', 'B'], ['C', 'D']] },
      runder: [{ nr: 1, kamper: [kamp(['A', 'B'], ['C', 'D'], 15, 9)], sitterOver: [] }],
    };
    expect(oppsummer(lag).vinnere).toEqual(['A & B']);
  });
});

describe('kjenteSpillere', () => {
  it('gir alle navn fra historikken, de som har spilt mest først, uten dobbelt', () => {
    expect(kjenteSpillere([kveld1, kveld2])).toEqual(['Kari', 'ola', 'Per', 'Lise', 'Mats', 'Nora']);
  });
});
