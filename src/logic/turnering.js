// En turnering = { oppsett, startet, runder: [{ nr, kamper: [{ bane, lag1, lag2, poeng1, poeng2 }], sitterOver, startet }] }
// Valgfritt: navn, plan (kommende runder), klokke, erstattet, avsluttet, deling.
import { lagAmericanoRunde } from './americano.js';
import { lagMexicanoRunde } from './mexicano.js';
import { FORMATER, aktive, anbefaltRangering, erUtslag, feilIOppsett, formatInfo, erFasteLag } from './oppsett.js';
import { manglerResultat, settResultat, tabell } from './poeng.js';
import { lagLagAmericanoRunde, lagLagMexicanoRunde, lagTabell, synkLag } from './fasteLag.js';
import { erFullRotasjon, lagRotasjon, stokk } from './rotasjon.js';
import { BOX_RUNDER, lagBoxRunde, lagKingRunde } from './flytt.js';
import { harUavgjortUtslag, lagUtslagsRunde } from './cup.js';
import { oppløsteRunder } from './erstatt.js';
import { MIN, nyKlokke, planTid, runderPåTiden } from './tid.js';

export const KLARE_FORMATER = FORMATER.map((f) => f.id);

export function kanStarte(oppsett) {
  return feilIOppsett(oppsett).length === 0 && KLARE_FORMATER.includes(oppsett.format);
}

// Tabellen slik den skal vises: per lag for faste lag, ellers per spiller. Byttede spillere uten kamper skjules.
export function visTabell(turnering) {
  if (erFasteLag(turnering.oppsett.format)) return lagTabell(turnering);
  const ute = new Set(turnering.oppsett.ute ?? []);
  return tabell(turnering).filter((r) => !ute.has(r.navn) || r.spilt > 0);
}

const planFormat = (f) => f === 'americano' || f === 'lag-americano' || f === 'tilfeldig';

function lagPlan(oppsett, tidligere, tilfeldig) {
  const spillere = aktive(oppsett);
  if (oppsett.format === 'americano') return lagRotasjon(spillere, oppsett.baner, tidligere, tilfeldig);
  const plan = [];
  const lengde = oppsett.format === 'tilfeldig' ? Math.max(3, spillere.length - 1) : Math.max(3, oppsett.lag.length - (oppsett.lag.length % 2 ? 0 : 1));
  for (let i = 0; i < lengde; i++) {
    const før = [...tidligere, ...plan];
    plan.push(oppsett.format === 'tilfeldig'
      ? lagAmericanoRunde(spillere, oppsett.baner, før, tilfeldig, { motstander: false, forsøk: 10 })
      : lagLagAmericanoRunde(oppsett.lag, oppsett.baner, før, tilfeldig));
  }
  return plan;
}

function lagKamper(turnering, tilfeldig) {
  const { oppsett } = turnering;
  const { baner, lag, format } = oppsett;
  const spillere = aktive(oppsett);
  const tidligere = oppløsteRunder(turnering).filter((r) => !r.golden);
  const rangering = () => tabell(turnering).map((r) => r.navn);
  if (planFormat(format)) return turnering.plan[0];
  return {
    mexicano: () => lagMexicanoRunde(spillere, baner, tidligere, rangering(), tilfeldig),
    'lag-mexicano': () => lagLagMexicanoRunde(lag, baner, tidligere, lagTabell(turnering).flatMap((r) => r.spillere), tilfeldig),
    king: () => lagKingRunde(spillere, baner, tidligere, tilfeldig),
    box: () => lagBoxRunde(spillere, tidligere, tilfeldig),
    cup: () => lagUtslagsRunde(oppsett, tidligere),
    gruppespill: () => lagUtslagsRunde(oppsett, tidligere),
  }[format]();
}

const tomKamp = (k, i) => ({ ...k, bane: k.bane ?? i + 1, poeng1: null, poeng2: null });

// `egne`: kampene i formatet Egendefinert, [{ lag1, lag2 }]
function leggTilRunde(turnering, tilfeldig, nå, egne) {
  let t = turnering;
  let runde;
  if (t.oppsett.format === 'egendefinert') {
    const med = new Set(egne.flatMap((k) => [...k.lag1, ...k.lag2]));
    runde = { kamper: egne, sitterOver: aktive(t.oppsett).filter((s) => !med.has(s)) };
  } else {
    if (planFormat(t.oppsett.format) && !t.plan?.length) t = { ...t, plan: lagPlan(t.oppsett, oppløsteRunder(t), tilfeldig) };
    runde = lagKamper(t, tilfeldig);
    if (!runde) return turnering;
    if (t.plan) t = { ...t, plan: t.plan.slice(1) };
  }
  const ny = {
    nr: t.runder.length + 1,
    kamper: runde.kamper.map(tomKamp),
    sitterOver: runde.sitterOver,
    startet: nå.toISOString(),
  };
  return medKlokke({ ...t, runder: [...t.runder, ny] }, nå);
}

function medKlokke(t, nå) {
  if (!t.oppsett.tid) return t;
  const { oppvarming, pause } = t.oppsett.tid;
  const vent = t.runder.length === 1 ? oppvarming : pause;
  const { rundeMs } = planTid(t.oppsett, antallRunder(t.oppsett));
  return { ...t, klokke: nyKlokke(rundeMs, nå, vent * MIN) };
}

export function startTurnering(oppsett, tilfeldig = Math.random, nå = new Date(), egne = null) {
  const kopi = structuredClone({ ...oppsett, lag: synkLag(oppsett.spillere, oppsett.lag) });
  delete kopi.navn;
  if (!formatInfo(kopi.format)?.golden) kopi.golden = null;
  if (kopi.format !== 'egendefinert' && kopi.poengtype === 'fri') kopi.poengtype = 'sum';
  if (oppsett.tid) kopi.rangering = kopi.rangering ?? anbefaltRangering(kopi);
  if (erUtslag(kopi.format)) kopi.lag = stokk(kopi.lag, tilfeldig); // trekningen
  const t = { oppsett: kopi, startet: nå.toISOString(), runder: [] };
  if (oppsett.navn) t.navn = oppsett.navn;
  return leggTilRunde(t, tilfeldig, nå, egne);
}

export function nesteRunde(turnering, tilfeldig = Math.random, nå = new Date(), egne = null) {
  return leggTilRunde(turnering, tilfeldig, nå, egne);
}

export function leggTilGolden(turnering, nå = new Date()) {
  const [a, b, c, d] = tabell(turnering).filter((r) => !(turnering.oppsett.ute ?? []).includes(r.navn)).map((r) => r.navn);
  const med = new Set([a, b, c, d]);
  const runde = {
    nr: turnering.runder.length + 1, golden: true, startet: nå.toISOString(),
    kamper: [{ bane: 1, lag1: [a, d], lag2: [b, c], poeng1: null, poeng2: null }],
    sitterOver: aktive(turnering.oppsett).filter((s) => !med.has(s)),
  };
  return medKlokke({ ...turnering, runder: [...turnering.runder, runde] }, nå);
}

// ---------- Hvor langt er vi? ----------

const huskCup = new Map();
// Antall runder i cup og gruppespill avhenger bare av antall lag og baner. Regnes ut ved å spille den på liksom.
function utslagsOmfang(oppsett) {
  const antall = Math.floor(aktive(oppsett).length / 2);
  const nøkkel = [oppsett.format, antall, oppsett.baner, oppsett.bronse !== false].join();
  if (!huskCup.has(nøkkel)) {
    const lag = Array.from({ length: antall }, (_, i) => [`a${i}`, `b${i}`]);
    const o = { spillere: lag.flat(), lag, baner: oppsett.baner, poeng: 24, format: oppsett.format, bronse: oppsett.bronse, rangering: 'poeng' };
    let t = { oppsett: o, runder: [] };
    for (let i = 0; i < 300; i++) {
      const r = lagUtslagsRunde(o, t.runder);
      if (!r) break;
      t.runder.push({ ...r, kamper: r.kamper.map(tomKamp) });
      r.kamper.forEach((k, ki) => { t = settResultat(t, i, ki, 1, 23 - (k.li[0] % 11)); });
    }
    huskCup.set(nøkkel, { runder: t.runder.length, kamper: t.runder.reduce((s, r) => s + r.kamper.length, 0) });
  }
  return huskCup.get(nøkkel);
}

export function antallRunder(oppsett) {
  if (erUtslag(oppsett.format)) return Math.max(1, utslagsOmfang(oppsett).runder);
  const r = oppsett.runder ?? runderPåTiden(oppsett);
  // Hele bokser: tre kamper om gangen.
  return oppsett.format === 'box' ? Math.max(BOX_RUNDER, Math.round(r / BOX_RUNDER) * BOX_RUNDER) : r;
}

// Oppsummeringen som vises før start.
export function oppsummerOppsett(oppsett) {
  const n = aktive(oppsett).length;
  const runder = antallRunder(oppsett);
  const baner = Math.min(oppsett.baner, Math.floor(n / 4));
  const tid = planTid(oppsett, runder);
  if (erUtslag(oppsett.format)) return { spillere: n, baner, runder, kamper: utslagsOmfang(oppsett).kamper, pauser: null, ...tid };
  const snitt = n ? (runder * (n - baner * 4)) / n : 0;
  return { spillere: n, baner, runder, kamper: runder * baner, pauser: [Math.floor(snitt), Math.ceil(snitt)], ...tid };
}

export function turneringStatus(turnering) {
  const { oppsett, runder } = turnering;
  const siste = runder.at(-1);
  const mangler = manglerResultat(siste);
  const planlagt = oppsett.tid ? antallRunder(oppsett) : null;
  const ordinære = runder.filter((r) => !r.golden).length;
  const utslag = erUtslag(oppsett.format);
  const uavgjort = harUavgjortUtslag(siste);
  const golden = runder.some((r) => r.golden);
  const tomt = golden || (utslag && mangler === 0 && !uavgjort && lagUtslagsRunde(oppsett, oppløsteRunder(turnering)) === null);
  const rotasjon = () => {
    if (oppsett.format !== 'americano' || golden || mangler > 0) return false;
    const spillere = aktive(oppsett);
    const oppløst = oppløsteRunder(turnering);
    return erFullRotasjon(spillere, oppløst) && !erFullRotasjon(spillere, oppløst.slice(0, -1));
  };
  return {
    mangler, planlagt, ordinære, uavgjort, golden,
    slutt: mangler === 0 && !uavgjort && tomt,          // ingen flere kamper finnes
    planFerdig: mangler === 0 && planlagt != null && !golden && ordinære >= planlagt,
    fullRotasjon: rotasjon(),
    kanGolden: Boolean(oppsett.golden) && !golden && runder.length > 0 && aktive(oppsett).length >= 4,
  };
}

// Neste kamper, når de allerede er bestemt.
export const forhåndsvisNeste = (turnering) => turnering.plan?.[0] ?? null;

// Hvor mange plasser hver har klatret (+) eller falt (−) siden forrige runde med resultater.
export function plassendring(turnering) {
  const ferdige = turnering.runder.map((r, i) => (r.kamper.some((k) => k.poeng1 != null && k.poeng2 != null) ? i : -1)).filter((i) => i >= 0);
  if (ferdige.length < 2) return new Map();
  const før = new Map(visTabell({ ...turnering, runder: turnering.runder.slice(0, ferdige.at(-1)) }).map((r) => [r.navn, r.plass]));
  return new Map(visTabell(turnering).map((r) => [r.navn, (før.get(r.navn) ?? r.plass) - r.plass]));
}
