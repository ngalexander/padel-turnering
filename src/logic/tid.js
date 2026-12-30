// Spilletid, rundeklokke og tidsplan.
// Klokken lagrer bare tidspunkter, aldri nedtelling. Derfor stemmer den selv om mobilen har vært låst.
import { STANDARD_TID } from './oppsett.js';

export const MIN = 60_000;

export function tidSiden(iso, nå = new Date()) {
  const start = Date.parse(iso ?? '');
  return Number.isNaN(start) ? null : nå.getTime() - start;
}

const tosifret = (n) => String(n).padStart(2, '0');

// 12:34 eller 1:23:45
export function formaterKlokke(ms) {
  const sek = Math.max(0, Math.floor(ms / 1000));
  const t = Math.floor(sek / 3600);
  const m = Math.floor((sek % 3600) / 60);
  const s = sek % 60;
  return t > 0 ? `${t}:${tosifret(m)}:${tosifret(s)}` : `${m}:${tosifret(s)}`;
}

// 45 min, 1 t 25 min, 2 t
export function formaterVarighet(ms) {
  const min = Math.floor(Math.max(0, ms) / 60_000);
  if (min < 1) return 'under 1 min';
  const t = Math.floor(min / 60);
  const m = min % 60;
  if (t === 0) return `${m} min`;
  return m === 0 ? `${t} t` : `${t} t ${m} min`;
}

export const klokkeslett = (d) => new Date(d).toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit', hour12: false });

// ---------- Tidsplan ----------

// Omtrent hvor lenge en kamp varer: rundt 28 sekunder per ball, med servebytter.
export function minutterPerKamp(oppsett) {
  return oppsett.poengtype === 'tid' || oppsett.poengtype === 'fri' ? 12 : Math.max(3, Math.round(oppsett.poeng * 0.47));
}

const tilgjengelig = (tid) => Math.max(5, tid.bane - tid.oppvarming);

export function runderPåTiden(oppsett) {
  const tid = { ...STANDARD_TID, ...oppsett.tid };
  return Math.max(1, Math.min(30, Math.floor((tilgjengelig(tid) + tid.pause) / (minutterPerKamp(oppsett) + tid.pause))));
}

// { rundeMs: anbefalt lengde per runde, estimertMin: hele økten, overMin: minutter for mye }
export function planTid(oppsett, runder) {
  const tid = { ...STANDARD_TID, ...oppsett.tid };
  const perRunde = (tilgjengelig(tid) - tid.pause * (runder - 1)) / runder;
  const kamp = minutterPerKamp(oppsett);
  const spill = oppsett.poengtype === 'tid' ? Math.max(1, perRunde) : kamp;
  const estimertMin = Math.round(tid.oppvarming + runder * spill + (runder - 1) * tid.pause);
  return {
    rundeMs: Math.max(1, Math.floor(perRunde * 2) / 2) * MIN,
    kampMin: kamp,
    estimertMin,
    overMin: Math.max(0, estimertMin - tid.bane),
  };
}

// ---------- Rundeklokke ----------
// { start: ISO | null (null = pause), brukt: ms, varighet: ms, ekstra: ms }. Start kan ligge i fremtiden.

export function nyKlokke(varighet, nå = new Date(), ventMs = 0) {
  return { start: new Date(nå.getTime() + ventMs).toISOString(), brukt: 0, varighet, ekstra: 0 };
}

export function klokkeStatus(k, nå = new Date()) {
  const brukt = k.brukt + (k.start ? nå.getTime() - Date.parse(k.start) : 0);
  const total = k.varighet + (k.ekstra ?? 0);
  return {
    går: Boolean(k.start),
    venter: Math.max(0, -brukt),
    brukt: Math.max(0, brukt),
    igjen: Math.max(0, Math.min(total, total - brukt)),
    andel: Math.min(1, Math.max(0, brukt / total)),
    ferdig: brukt >= total,
    total,
  };
}

export function pauseKlokke(k, nå = new Date()) {
  return k.start ? { ...k, start: null, brukt: k.brukt + nå.getTime() - Date.parse(k.start) } : k;
}
export function fortsettKlokke(k, nå = new Date()) {
  return k.start ? k : { ...k, start: nå.toISOString() };
}
// Hopper over oppvarming eller pause.
export const startNå = (k, nå = new Date()) => ({ ...k, start: nå.toISOString(), brukt: 0 });
export function leggTilTid(k, ms, nå = new Date()) {
  // Er tiden ute, gjelder tillegget fra nå.
  const s = klokkeStatus(k, nå);
  const forbi = s.ferdig ? s.brukt - s.total : 0;
  return { ...k, ekstra: (k.ekstra ?? 0) + forbi + ms };
}
