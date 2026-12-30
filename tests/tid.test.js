import { describe, it, expect } from 'vitest';
import { formaterKlokke, formaterVarighet, tidSiden } from '../src/logic/tid.js';
import { startTurnering, nesteRunde } from '../src/logic/turnering.js';
import { seedet, navn } from './hjelp.js';

describe('formaterKlokke', () => {
  it('minutter og sekunder under en time', () => {
    expect(formaterKlokke(0)).toBe('0:00');
    expect(formaterKlokke(9_000)).toBe('0:09');
    expect(formaterKlokke(754_000)).toBe('12:34');
  });

  it('timer, minutter og sekunder fra en time', () => {
    expect(formaterKlokke(3_600_000)).toBe('1:00:00');
    expect(formaterKlokke(5_025_000)).toBe('1:23:45');
  });

  it('negativ tid (klokka på telefonen går litt feil) vises som 0:00', () => {
    expect(formaterKlokke(-5_000)).toBe('0:00');
  });
});

describe('formaterVarighet', () => {
  it('skriver varighet med ord', () => {
    expect(formaterVarighet(30_000)).toBe('under 1 min');
    expect(formaterVarighet(45 * 60_000)).toBe('45 min');
    expect(formaterVarighet(85 * 60_000)).toBe('1 t 25 min');
    expect(formaterVarighet(120 * 60_000)).toBe('2 t');
  });
});

describe('tidSiden', () => {
  it('regner millisekunder siden et tidspunkt', () => {
    expect(tidSiden('2026-12-30T20:00:00.000Z', new Date('2026-12-30T20:12:34.000Z'))).toBe(754_000);
  });

  it('gir null for manglende eller ugyldig tidspunkt', () => {
    expect(tidSiden(undefined)).toBe(null);
    expect(tidSiden('tull')).toBe(null);
  });
});

describe('tidspunkt i turneringen', () => {
  const oppsett = { spillere: navn(8), baner: 2, poeng: 24, format: 'americano' };

  it('turneringen og første runde får starttid', () => {
    const nå = new Date('2026-12-30T19:00:00.000Z');
    const t = startTurnering(oppsett, seedet(1), nå);
    expect(t.startet).toBe('2026-12-30T19:00:00.000Z');
    expect(t.runder[0].startet).toBe('2026-12-30T19:00:00.000Z');
  });

  it('nye runder får sin egen starttid, turneringens står fast', () => {
    let t = startTurnering(oppsett, seedet(1), new Date('2026-12-30T19:00:00.000Z'));
    t = nesteRunde(t, seedet(2), new Date('2026-12-30T19:14:00.000Z'));
    expect(t.startet).toBe('2026-12-30T19:00:00.000Z');
    expect(t.runder[1].startet).toBe('2026-12-30T19:14:00.000Z');
  });
});
