import { describe, it, expect } from 'vitest';
import {
  nyttOppsett,
  leggTilSpillere,
  fjernSpiller,
  settBaner,
  settPoeng,
  settFormat,
  maksBaner,
  sitterOverPerRunde,
  feilIOppsett,
  FORMATER,
} from '../src/logic/oppsett.js';

describe('nyttOppsett', () => {
  it('har fornuftige standardverdier', () => {
    expect(nyttOppsett()).toMatchObject({ spillere: [], baner: 1, poeng: 24, format: 'americano', lag: [], poengtype: 'sum', runder: null });
  });
});

describe('leggTilSpillere', () => {
  it('legger til ett navn og fjerner mellomrom rundt', () => {
    const { oppsett, avvist } = leggTilSpillere(nyttOppsett(), '  Ola  ');
    expect(oppsett.spillere).toEqual(['Ola']);
    expect(avvist).toEqual([]);
  });

  it('godtar flere navn adskilt med komma eller linjeskift', () => {
    const { oppsett } = leggTilSpillere(nyttOppsett(), 'Ola, Kari\nPer,,  \nLise');
    expect(oppsett.spillere).toEqual(['Ola', 'Kari', 'Per', 'Lise']);
  });

  it('avviser duplikater uansett store/små bokstaver', () => {
    const start = leggTilSpillere(nyttOppsett(), 'Ola').oppsett;
    const { oppsett, avvist } = leggTilSpillere(start, 'ola, Kari, KARI');
    expect(oppsett.spillere).toEqual(['Ola', 'Kari']);
    expect(avvist).toEqual(['ola', 'KARI']);
  });

  it('endrer ikke det gamle oppsettet', () => {
    const start = nyttOppsett();
    leggTilSpillere(start, 'Ola');
    expect(start.spillere).toEqual([]);
  });

  it('beholder lange navn i sin helhet', () => {
    const { oppsett } = leggTilSpillere(nyttOppsett(), 'x'.repeat(50));
    expect(oppsett.spillere[0]).toHaveLength(50);
  });
});

describe('fjernSpiller', () => {
  it('fjerner riktig navn', () => {
    const start = leggTilSpillere(nyttOppsett(), 'Ola, Kari, Per').oppsett;
    expect(fjernSpiller(start, 'Kari').spillere).toEqual(['Ola', 'Per']);
  });
});

describe('baner', () => {
  it('maksBaner: 4 spillere per bane, minst 1', () => {
    expect(maksBaner(0)).toBe(1);
    expect(maksBaner(7)).toBe(1);
    expect(maksBaner(8)).toBe(2);
    expect(maksBaner(10)).toBe(2);
    expect(maksBaner(16)).toBe(4);
  });

  it('settBaner godtar bare hele tall fra 1 og opp', () => {
    expect(settBaner(nyttOppsett(), 3).baner).toBe(3);
    expect(settBaner(nyttOppsett(), 0).baner).toBe(1);
    expect(settBaner(nyttOppsett(), 2.7).baner).toBe(2);
  });

  it('sitterOverPerRunde: 10 spillere på 2 baner gir 2', () => {
    expect(sitterOverPerRunde(10, 2)).toBe(2);
    expect(sitterOverPerRunde(8, 2)).toBe(0);
    // flere baner enn spillerne fyller: de ekstra banene står tomme
    expect(sitterOverPerRunde(9, 3)).toBe(1);
  });
});

describe('poeng og format', () => {
  it('settPoeng holder seg mellom 1 og 99', () => {
    expect(settPoeng(nyttOppsett(), 32).poeng).toBe(32);
    expect(settPoeng(nyttOppsett(), 0).poeng).toBe(1);
    expect(settPoeng(nyttOppsett(), 500).poeng).toBe(99);
    expect(settPoeng(nyttOppsett(), 'tull').poeng).toBe(24);
  });

  it('har de fire opprinnelige formatene først', () => {
    expect(FORMATER.map((f) => f.id).slice(0, 4)).toEqual([
      'americano',
      'mexicano',
      'lag-americano',
      'lag-mexicano',
    ]);
  });

  it('settFormat ignorerer ukjente formater', () => {
    expect(settFormat(nyttOppsett(), 'mexicano').format).toBe('mexicano');
    expect(settFormat(nyttOppsett(), 'tull').format).toBe('americano');
  });
});

describe('feilIOppsett', () => {
  const med = (navn, endre = {}) => ({
    ...leggTilSpillere(nyttOppsett(), navn).oppsett,
    ...endre,
  });

  it('krever minst 4 spillere', () => {
    expect(feilIOppsett(med('A, B, C'))).toContain('Legg inn minst 4 spillere.');
  });

  it('sier fra når det er for mange baner', () => {
    expect(feilIOppsett(med('A,B,C,D,E', { baner: 2 }))).toContain(
      '5 spillere holder bare til 1 bane.'
    );
  });

  it('faste lag krever partall spillere', () => {
    expect(feilIOppsett(med('A,B,C,D,E', { format: 'lag-americano' }))).toContain(
      'Med faste lag må antall spillere gå opp i to.'
    );
  });

  it('godkjent oppsett gir ingen feil', () => {
    expect(feilIOppsett(med('A,B,C,D,E,F,G,H,I,J', { baner: 2 }))).toEqual([]);
  });
});
