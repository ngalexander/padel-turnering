import { describe, it, expect } from 'vitest';
import { startTurnering, nesteRunde, turneringStatus, leggTilGolden, visTabell, plassendring } from '../src/logic/turnering.js';
import { nyttOppsett, aktive } from '../src/logic/oppsett.js';
import { settResultat, justerResultat, tabell } from '../src/logic/poeng.js';
import { utslagsStatus, erUtslagGyldig } from '../src/logic/cup.js';
import { erstattSpiller } from '../src/logic/erstatt.js';
import { flett } from '../src/logic/flett.js';
import { planTid, nyKlokke, klokkeStatus, pauseKlokke, fortsettKlokke, leggTilTid, runderPåTiden } from '../src/logic/tid.js';
import { synkLag, lagTabell, balanserteLag } from '../src/logic/fasteLag.js';
import { seedet, navn } from './hjelp.js';

const oppsett = (n, endre = {}) => { const o = { ...nyttOppsett(), spillere: navn(n), ...endre }; return { ...o, lag: synkLag(o.spillere, []) }; };
const spill = (t, p = 14) => t.runder.at(-1).kamper.reduce((x, _, k) => settResultat(x, t.runder.length - 1, k, 1, typeof p === 'function' ? p(k) : p), t);

describe('King of the Court', () => {
  it('vinnerne på bane 2 rykker opp, og taperne på bane 1 rykker ned', () => {
    let t = spill(startTurnering(oppsett(8, { baner: 2, format: 'king' }), seedet(1)), 15);
    const [b1, b2] = t.runder[0].kamper;
    t = nesteRunde(t, seedet(2));
    const [n1, n2] = t.runder[1].kamper;
    expect([...n1.lag1, ...n1.lag2].sort()).toEqual([...b1.lag1, ...b2.lag1].sort());
    expect([...n2.lag1, ...n2.lag2].sort()).toEqual([...b1.lag2, ...b2.lag2].sort());
    // Vinnerne på bane 1 var makkere nå, så de deles.
    expect([n1.lag1, n1.lag2].some((l) => b1.lag1.every((s) => l.includes(s)))).toBe(false);
  });
  it('vinnerne på bane 1 ligger øverst, uansett poeng', () => {
    const t = spill(startTurnering(oppsett(8, { baner: 2, format: 'king' }), seedet(1)), (k) => (k === 0 ? 13 : 24));
    expect(visTabell(t).slice(0, 2).map((r) => r.navn).sort()).toEqual([...t.runder[0].kamper[0].lag1].sort());
  });
});

describe('Beat the Box', () => {
  it('alle i boksen er makkere én gang, så bytter best og sist boks', () => {
    let t = startTurnering(oppsett(8, { baner: 2, format: 'box' }), seedet(3));
    for (let i = 0; i < 3; i++) { t = spill(t, 13 + i * 3); if (i < 2) t = nesteRunde(t, seedet(i)); }
    const boks1 = t.runder[0].kamper[0];
    const start = [...boks1.lag1, ...boks1.lag2].sort();
    const par = new Set(t.runder.flatMap((r) => [r.kamper[0].lag1, r.kamper[0].lag2].map((l) => [...l].sort().join())));
    expect(par.size).toBe(6);
    t = nesteRunde(t, seedet(9));
    const ny = [...t.runder[3].kamper[0].lag1, ...t.runder[3].kamper[0].lag2];
    expect(ny.filter((s) => start.includes(s))).toHaveLength(3);
  });
});

describe('Cup', () => {
  const cup = (n, endre) => startTurnering(oppsett(n, { format: 'cup', baner: 2, ...endre }), seedet(2));
  it('4 lag: semifinaler, så bronsefinale og finale', () => {
    let t = nesteRunde(spill(cup(8)));
    expect(t.runder[1].kamper.map((k) => k.fase.type)).toEqual(['bronse', 'cup']);
    t = spill(t);
    expect(turneringStatus(t).slutt).toBe(true);
    const plasser = lagTabell(t).map((r) => r.plass);
    expect(plasser).toEqual([1, 2, 3, 4]);
    const { brett } = utslagsStatus(t.oppsett, t.runder);
    expect(lagTabell(t)[0].spillere).toEqual(t.oppsett.lag[brett.vinner]);
  });
  it('uten bronsefinale', () => {
    const t = nesteRunde(spill(cup(8, { bronse: false })));
    expect(t.runder[1].kamper).toHaveLength(1);
  });
  it('5 lag: tre har friplass, og bare én kamp spilles i første omgang', () => {
    const t = cup(10);
    const { brett } = utslagsStatus(t.oppsett, t.runder);
    expect(brett.omganger[0].filter((m) => m.friplass)).toHaveLength(3);
    expect(t.runder[0].kamper.map((k) => k.fase.omg)).toEqual([0, 1]); // to friplasslag kan møtes med en gang
    expect(t.runder[0].sitterOver).toHaveLength(2);
  });
  it('uavgjort stopper cupen', () => {
    const t = spill(cup(8), 12);
    expect(turneringStatus(t)).toMatchObject({ uavgjort: true, slutt: false });
  });
  it('oppdager at et rettet resultat endrer hvem som gikk videre', () => {
    const t = nesteRunde(spill(cup(8)));
    expect(erUtslagGyldig(t.oppsett, settResultat(t, 0, 0, 1, 20).runder)).toBe(true);
    expect(erUtslagGyldig(t.oppsett, settResultat(t, 0, 0, 1, 3).runder)).toBe(false);
  });
});

describe('Golden Match', () => {
  const start = (golden) => { let t = startTurnering(oppsett(8, { baner: 2, golden }), seedet(5)); t = nesteRunde(spill(t, (k) => 13 + k * 4), seedet(1)); return spill(t, (k) => 20 - k); };
  it('1 og 4 mot 2 og 3, og avgjør plassene når det er valgt', () => {
    let t = start('avgjor');
    const før = tabell(t).map((r) => r.navn);
    t = leggTilGolden(t);
    expect(t.runder.at(-1).kamper[0]).toMatchObject({ lag1: [før[0], før[3]], lag2: [før[1], før[2]] });
    t = settResultat(t, 2, 0, 1, 5);
    expect(tabell(t).slice(0, 4).map((r) => r.navn)).toEqual([før[1], før[2], før[0], før[3]]);
    expect(turneringStatus(t).slutt).toBe(true);
  });
  it('som bonus endrer den ikke tabellen', () => {
    const t = start('bonus');
    expect(tabell(settResultat(leggTilGolden(t), 2, 0, 1, 5))).toEqual(tabell(t));
  });
});

describe('poeng', () => {
  it('pluss og minus holder summen', () => {
    const t = startTurnering(oppsett(4), seedet(1));
    const k = (x) => [x.runder[0].kamper[0].poeng1, x.runder[0].kamper[0].poeng2];
    expect(k(justerResultat(t, 0, 0, 1, 1))).toEqual([12, 12]);
    expect(k(justerResultat(justerResultat(t, 0, 0, 1, 1), 0, 0, 2, 1))).toEqual([11, 13]);
    expect(k(justerResultat(settResultat(t, 0, 0, 1, 24), 0, 0, 1, 1))).toEqual([24, 0]);
  });
  it('på tid føres lagene hver for seg', () => {
    let t = startTurnering(oppsett(4, { poengtype: 'tid' }), seedet(1));
    t = settResultat(t, 0, 0, 1, 31);
    expect(t.runder[0].kamper[0]).toMatchObject({ poeng1: 31, poeng2: null });
    t = settResultat(t, 0, 0, 2, 28);
    expect(tabell(t)[0]).toMatchObject({ poeng: 31, poengMot: 28, forskjell: 3 });
  });
  it('snitt straffer ikke dem som sitter over', () => {
    const o = oppsett(5, { rangering: 'snitt' });
    const k = (lag1, lag2, poeng1, poeng2) => ({ bane: 1, lag1, lag2, poeng1, poeng2 });
    const t = { oppsett: o, runder: [
      { nr: 1, kamper: [k(['S1', 'S2'], ['S3', 'S4'], 13, 11)], sitterOver: ['S5'] },
      { nr: 2, kamper: [k(['S5', 'S3'], ['S1', 'S4'], 20, 4)], sitterOver: ['S2'] }] };
    expect(tabell(t)[0].navn).toBe('S5');
    expect(tabell({ ...t, oppsett: { ...o, rangering: 'poeng' } })[0].navn).toBe('S3');
    expect(plassendring(t).get('S3')).toBeGreaterThan(0);
  });
});

describe('bytte spiller', () => {
  it('den nye overtar i kamper uten resultat, og historien beholdes', () => {
    let t = nesteRunde(spill(startTurnering(oppsett(5), seedet(1))), seedet(2));
    const ut = t.runder[1].kamper[0].lag1[0];
    const gammelt = structuredClone(t.runder[0]);
    t = erstattSpiller(t, ut, '  Nora ');
    expect(t.runder[1].kamper[0].lag1[0]).toBe('Nora');
    expect(t.runder[0]).toEqual(gammelt);
    expect(aktive(t.oppsett)).not.toContain(ut);
    for (let i = 0; i < 6; i++) t = nesteRunde(spill(t), seedet(i));
    expect(t.runder.slice(1).flatMap((r) => [...r.sitterOver, ...r.kamper.flatMap((k) => [...k.lag1, ...k.lag2])])).not.toContain(ut);
    expect(() => erstattSpiller(t, 'Nora', 'nora')).toThrow('allerede med');
  });
  it('faste lag beholder poengene', () => {
    let t = spill(startTurnering(oppsett(4, { format: 'lag-americano' }), seedet(1)), 17);
    const lag = t.runder[0].kamper[0].lag1;
    t = erstattSpiller(nesteRunde(t), lag[0], 'Nora');
    expect(lagTabell(t)[0]).toMatchObject({ poeng: 17, spilt: 1 });
    expect(lagTabell(t)[0].spillere).toContain('Nora');
  });
});

describe('fletting av samtidige endringer', () => {
  const base = startTurnering(oppsett(8, { baner: 2 }), seedet(1));
  it('to mobiler fører hver sin bane', () => {
    const f = flett(base, settResultat(base, 0, 0, 1, 15), settResultat(base, 0, 1, 1, 9));
    expect(f.runder[0].kamper.map((k) => k.poeng1)).toEqual([15, 9]);
  });
  it('to som trykker neste runde samtidig, får én ny runde', () => {
    const b = spill(base);
    const fjern = nesteRunde(b, seedet(7));
    expect(flett(b, nesteRunde(b, seedet(8)), fjern).runder).toEqual(fjern.runder);
  });
  it('resultat ført mens en annen lager neste runde, blir med', () => {
    const b = settResultat(base, 0, 0, 1, 15);
    const f = flett(b, settResultat(b, 0, 1, 1, 9), nesteRunde(b, seedet(7)));
    expect(f.runder).toHaveLength(2);
    expect(f.runder[0].kamper[1].poeng1).toBe(9);
  });
  it('slettet resultat overskrives ikke av det gamle', () => {
    const b = settResultat(base, 0, 0, 1, 15);
    expect(flett(b, settResultat(b, 0, 0, 1, ''), settResultat(b, 0, 1, 1, 9)).runder[0].kamper.map((k) => k.poeng1)).toEqual([null, 9]);
  });
});

describe('tid', () => {
  const kl = (m, s = 0) => new Date(Date.UTC(2026, 11, 30, 18, m, s));
  it('klokken stemmer etter pause og låst mobil', () => {
    let k = nyKlokke(10 * 60000, kl(0), 60000);
    expect(klokkeStatus(k, kl(0)).venter).toBe(60000);
    expect(klokkeStatus(k, kl(4)).igjen).toBe(7 * 60000);
    k = pauseKlokke(k, kl(4));
    expect(klokkeStatus(k, kl(30)).igjen).toBe(7 * 60000);
    k = fortsettKlokke(k, kl(30));
    expect(klokkeStatus(k, kl(37)).ferdig).toBe(true);
    expect(klokkeStatus(leggTilTid(k, 120000, kl(40)), kl(40)).igjen).toBe(120000);
  });
  it('anbefaler rundelengde fra bookingen', () => {
    const o = oppsett(8, { baner: 2, poengtype: 'tid', tid: { bane: 90, oppvarming: 10, pause: 2 } });
    expect(planTid(o, 7)).toMatchObject({ rundeMs: 9.5 * 60000, overMin: 0 });
    expect(runderPåTiden({ ...o, poengtype: 'sum', poeng: 24 })).toBe(6);
  });
});

it('balanserte lag setter best med svakest', () => {
  const styrke = new Map([['A', 0.7], ['B', 0.6], ['C', 0.45], ['D', 0.3]]);
  expect(balanserteLag(['A', 'B', 'C', 'D'], styrke)).toEqual([['A', 'D'], ['B', 'C']]);
});
