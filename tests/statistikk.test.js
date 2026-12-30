import { describe, it, expect } from 'vitest';
import { filtrer, kjemi, motHverandre, rekorder, sesongliste, spillerstatistikk, utvikling } from '../src/logic/statistikk.js';
import { samletTabell } from '../src/logic/historikk.js';
import { utmerkelser } from '../src/logic/utmerkelser.js';
import { tilCsv } from '../src/logic/csv.js';
import { leggTilSpillere, nyttOppsett, endreNavn } from '../src/logic/oppsett.js';
import { rensInnstillinger, hentLokalHistorikk, lagreLokalHistorikk, F1_POENG } from '../src/logic/lagring.js';
import { startTurnering, nesteRunde } from '../src/logic/turnering.js';
import { settResultat } from '../src/logic/poeng.js';
import { lagSky } from '../src/sky.js';
import { seedet, navn } from './hjelp.js';

const k = (lag1, lag2, poeng1, poeng2) => ({ bane: 1, lag1, lag2, poeng1, poeng2 });
const kveld = (id, ferdig, kamper, endre = {}) => ({
  id, ferdig, turnering: {
    startet: ferdig, oppsett: { spillere: ['A', 'B', 'C', 'D'], baner: 1, poeng: 24, format: 'americano', lag: [], ...endre },
    runder: kamper.map((x, i) => ({ nr: i + 1, kamper: [x], sitterOver: [] })),
  },
});
// A vinner kveld 1 og 2 (72 % og så 60 %), D vinner kveld 3.
const hist = [
  kveld('1', '2026-10-05T19:00:00Z', [k(['A', 'B'], ['C', 'D'], 20, 4), k(['A', 'C'], ['B', 'D'], 15, 9), k(['A', 'D'], ['B', 'C'], 13, 11)]),
  kveld('2', '2026-12-05T19:00:00Z', [k(['a', 'B'], ['C', 'D'], 14, 10), k(['a', 'C'], ['B', 'D'], 16, 8)], { spillere: ['a', 'B', 'C', 'D'], format: 'mexicano' }),
  kveld('3', '2026-12-28T19:00:00Z', [k(['A', 'B'], ['C', 'D'], 2, 22), k(['B', 'D'], ['A', 'C'], 16, 8)]),
];

describe('statistikk', () => {
  const s = spillerstatistikk(hist);
  const r = (n) => s.find((x) => x.navn.toUpperCase() === n);
  it('teller seire, plasser og rekker på tvers av skrivemåter', () => {
    expect(s).toHaveLength(4);
    expect(r('A')).toMatchObject({ seire: 2, turneringer: 3, kamper: 7, vunnet: 5, tapt: 2 });
    expect(r('A').seiersrekke.antall).toBe(5);
    expect(r('A').tapsrekke).toMatchObject({ antall: 2, h: hist[2] });
    expect(r('D').seire).toBe(1);
    expect(r('A').form).toEqual(['V', 'V', 'V', 'V', 'V', 'T', 'T']);
    expect(r('A').forbedring).toBeLessThan(0);
    expect(r('D').forbedring).toBeGreaterThan(0);
  });
  it('ligapoeng gis etter plass og styrer rekkefølgen', () => {
    const t = samletTabell(hist.map((h) => h.turnering), { ligapoeng: F1_POENG });
    const a = t.find((x) => x.navn === 'A');
    expect(t[0].navn).toBe('A');
    expect(a.liga).toBeGreaterThanOrEqual(50);
    expect(t.map((x) => x.liga)).toEqual([...t.map((x) => x.liga)].sort((x, y) => y - x));
  });
  it('utvikling har én plass per turnering', () => {
    const u = utvikling(hist, {});
    expect(u).toHaveLength(4);
    expect(u.find((x) => x.navn === 'A').plasser[0]).toBe(1);
  });
  it('filtrerer på periode, format og sesong', () => {
    const nå = new Date('2026-12-30T12:00:00Z');
    expect(filtrer(hist, { periode: 'maned' }, [], nå).map((h) => h.id)).toEqual(['2', '3']);
    expect(filtrer(hist, { periode: '30' }, [], nå).map((h) => h.id)).toEqual(['2', '3']);
    expect(filtrer(hist, { format: 'mexicano' }, [], nå).map((h) => h.id)).toEqual(['2']);
    const sesonger = [{ navn: 'Vinter', fra: '2026-12-01T00:00:00Z' }, { navn: 'Jul', fra: '2026-12-20T00:00:00Z' }];
    expect(sesongliste(sesonger).map((_, i) => filtrer(hist, { periode: `sesong:${i}` }, sesonger).map((h) => h.id))).toEqual([['1'], ['2'], ['3']]);
  });
  it('head-to-head teller bare kamper mot hverandre', () => {
    const { mot, sammen } = motHverandre(hist, 'A', 'B');
    expect(mot).toMatchObject({ kamper: 4, seireA: 3, seireB: 1, uavgjort: 0, poengA: 15 + 13 + 16 + 8, poengB: 9 + 11 + 8 + 16 });
    expect(mot.siste[0]).toMatchObject({ a: 8, b: 16 });
    expect(sammen).toMatchObject({ kamper: 3, vunnet: 2, tapt: 1 });
  });
  it('makkerkjemi krever minst tre kamper for beste par', () => {
    const { beste, dårligste, par } = kjemi(hist);
    expect(par.reduce((x, p) => x + p.kamper, 0)).toBe(14);
    for (const p of [beste, dårligste]) expect(p.kamper).toBeGreaterThanOrEqual(3);
    expect(kjemi(hist.slice(0, 1)).beste).toBe(null);
  });
  it('rekorder viser til turneringen de ble satt i', () => {
    const { fame, shame } = rekorder(hist);
    expect(fame.find((x) => x.tittel === 'Største seier')).toMatchObject({ hvem: 'C & D', verdi: '22–2', h: hist[2] });
    expect(shame.find((x) => x.tittel === 'Største tap')).toMatchObject({ hvem: 'A & B', verdi: '2–22' });
    expect(shame.find((x) => x.tittel.startsWith('Lengst siden'))).toMatchObject({ hvem: 'A', h: hist[1] });
    expect(rekorder([])).toEqual({ fame: [], shame: [] });
  });
  it('en rettelse endrer statistikken', () => {
    const rettet = [{ ...hist[0], turnering: settResultat(hist[0].turnering, 0, 0, 1, 4) }];
    expect(spillerstatistikk(rettet).find((x) => x.navn === 'A').vunnet).toBe(2);
  });
});

describe('utmerkelser', () => {
  it('bygger på resultatene', () => {
    const p = Object.fromEntries(utmerkelser(hist[0].turnering).map((x) => [x.id, x]));
    expect(p.mvp.hvem).toBe('A');
    expect(p.seire).toMatchObject({ hvem: 'A', verdi: '3 av 3' });
    expect(p.storst).toMatchObject({ hvem: 'A & B', verdi: '20–4' });
    expect(p.jevn.verdi).toBe('13–11');
    expect(p.taper.hvem).toBe('D');
  });
  it('tåler tomme og store turneringer', () => {
    let t = startTurnering({ ...nyttOppsett(), spillere: navn(16), baner: 4 }, seedet(1));
    expect(utmerkelser(t)).toEqual([]);
    for (let i = 0; i < 6; i++) { for (let j = 0; j < 4; j++) t = settResultat(t, i, j, 1, (i * 7 + j * 5) % 25); if (i < 5) t = nesteRunde(t, seedet(i)); }
    expect(utmerkelser(t).length).toBeGreaterThan(6);
  });
});

it('CSV: semikolon, desimalkomma, BOM, og navn blir aldri formler', () => {
  const t = kveld('x', '2026-12-28T19:00:00Z', [k(['=1+1', 'B;b'], ['C', 'D'], 15, 9), k(['=1+1', 'C'], ['B;b', 'D'], 12, 12)], { spillere: ['=1+1', 'B;b', 'C', 'D'] });
  const csv = tilCsv(t.turnering, t.ferdig);
  expect(csv.startsWith('\uFEFF')).toBe(true);
  expect(csv).toContain("1;'=1+1;2;1;1;0;27;21;6;13,5");
  expect(csv).toContain('"B;b"');
});

describe('navn og lagring', () => {
  it('samme spiller legges ikke til to ganger', () => {
    const { oppsett, avvist } = leggTilSpillere(nyttOppsett(), 'Per  Hansen, per hansen , KARI', ['Kari']);
    expect(oppsett.spillere).toEqual(['Per Hansen', 'Kari']);
    expect(avvist).toEqual(['per hansen']);
    expect(endreNavn(oppsett, 'Kari', 'PER hansen')).toBe(oppsett);
  });
  it('innstillinger fra andre i gjengen renses', () => {
    expect(rensInnstillinger({ liga: { på: true, poeng: ['x', 3] }, sesonger: [{ navn: 1 }, { navn: 'V', fra: '2026-01-01' }] }))
      .toEqual({ liga: { på: true, poeng: [3] }, sesonger: [{ navn: 'V', fra: '2026-01-01' }], shame: true });
  });
  it('ødelagte rader i lokal historikk hoppes over', () => {
    const d = {};
    const lager = { getItem: (n) => d[n] ?? null, setItem: (n, v) => { d[n] = v; } };
    expect(lagreLokalHistorikk([hist[0], { id: 'x', ferdig: 'tull', turnering: {} }], lager)).toBe(true);
    expect(hentLokalHistorikk(lager).map((h) => h.id)).toEqual(['1']);
  });
});

describe('sky uten migrering 004', () => {
  const lag = (svar) => lagSky({ url: 'u', nøkkel: 'n', lagKlient: () => ({ from: () => {
    const kø = [];
    const kjede = new Proxy({}, { get: (_, m) => (m === 'then' ? (ok) => ok(svar(kø)) : (...a) => { kø.push([m, ...a]); return kjede; }) });
    return kjede;
  } }) });
  const g = { id: 'g', kode: 'k' };
  it('historikken hentes selv om kolonnen «slettet» mangler', async () => {
    const sky = lag((kø) => (kø.some((x) => String(x[1]).includes('slettet')) ? { error: { code: '42703' } } : { data: [{ id: '1', data: hist[0].turnering, ferdig: hist[0].ferdig }] }));
    expect(await sky.hentHistorikk(g)).toHaveLength(1);
  });
  it('retting gir en forklaring', async () => {
    await expect(lag(() => ({ data: [] })).endreFerdig('1', g, { data: hist[0].turnering })).rejects.toThrow('migrering 004');
  });
  it('lagring på nytt etter et brudd teller som lagret', async () => {
    expect(await lag(() => ({ error: { code: '23505', message: 'duplicate' } })).lagreIHistorikk(hist[0].turnering, g, new Date(), { id: 'x', kode: 'y' })).toEqual({ id: 'x', kode: 'y' });
  });
  it('lastOpp gir null når noen andre har lagret i mellomtiden', async () => {
    expect(await lag(() => ({ data: [] })).lastOpp({ ...hist[0].turnering, deling: g }, 'gammel')).toBe(null);
  });
});
