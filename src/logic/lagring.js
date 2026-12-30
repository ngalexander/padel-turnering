// Lagrer oppsettet i nettleseren (localStorage) så det overlever en oppdatering.
import {
  nyttOppsett, leggTilSpillere, settBaner, settPoeng, settFormat, settLag, settPoengtype, settTid, settRunder,
  FORMATER, RANGERINGER, POENGTYPER, erFasteLag, erUtslag,
} from './oppsett.js';
import { ryddNavn } from './navn.js';

const NOKKEL = 'padel.oppsett';

function standardLager() {
  return typeof localStorage !== 'undefined' ? localStorage : null;
}

export function lagreOppsett(oppsett, lager = standardLager()) {
  if (!lager) return;
  try {
    lager.setItem(NOKKEL, JSON.stringify(oppsett));
  } catch {
    // Fullt lager eller privat modus: siden virker fortsatt, bare uten lagring.
  }
}

export function hentOppsett(lager = standardLager()) {
  let data;
  try {
    data = JSON.parse(lager?.getItem(NOKKEL) ?? 'null');
  } catch {
    return nyttOppsett();
  }
  return rensOppsett(data);
}

// Bygger et trygt oppsett fra lagrede data eller fra en gammel turnering som skal kopieres.
export function rensOppsett(data) {
  if (!data || typeof data !== 'object') return nyttOppsett();

  // Bygg opp igjen gjennom de vanlige funksjonene, så ugyldige verdier rettes.
  let o = nyttOppsett();
  const navn = Array.isArray(data.spillere) ? data.spillere.filter((s) => typeof s === 'string') : [];
  for (const s of navn) o = leggTilSpillere(o, s).oppsett;
  o = settBaner(o, data.baner);
  o = settPoeng(o, data.poeng);
  o = settFormat(o, data.format);
  o = settLag(o, data.lag);
  o = settPoengtype(o, data.poengtype);
  if (data.tid && typeof data.tid === 'object') for (const f of ['bane', 'oppvarming', 'pause']) if (f in data.tid) o = settTid(o, f, data.tid[f]);
  o = settRunder(o, data.runder);
  if (RANGERINGER.some((r) => r.id === data.rangering)) o.rangering = data.rangering;
  if (['avgjor', 'bonus'].includes(data.golden)) o.golden = data.golden;
  o.bronse = data.bronse !== false;
  o.navn = typeof data.navn === 'string' ? ryddNavn(data.navn).slice(0, 60) : '';
  return o;
}

// ---------- Pågående turnering ----------
const TURNERING = 'padel.turnering';

export function lagreTurnering(turnering, lager = standardLager()) {
  if (!lager) return;
  try {
    lager.setItem(TURNERING, JSON.stringify(turnering));
  } catch {
    // Se lagreOppsett.
  }
}

const erTekst = (x) => typeof x === 'string';
const erPoeng = (x) => x === null || (Number.isInteger(x) && x >= 0);
const erTall = (x) => typeof x === 'number' && Number.isFinite(x);
const erDato = (x) => erTekst(x) && !Number.isNaN(Date.parse(x));
const valgfri = (x, sjekk) => x == null || sjekk(x);
const erKamp = (k) => k && erLag(k.lag1) && erLag(k.lag2);
const erRunde = (r) => r && Array.isArray(r.sitterOver) && r.sitterOver.every(erTekst) && Array.isArray(r.kamper) && r.kamper.every(erKamp);
const erLag = (l) => Array.isArray(l) && l.length === 2 && l.every(erTekst);

// Sjekker at data (fra lageret eller fra andre i gjengen) har formen siden forventer.
export function erGyldigTurnering(t) {
  if (!t || typeof t !== 'object' || !t.oppsett || typeof t.oppsett !== 'object') return false;
  const o = t.oppsett;
  if (!Array.isArray(o.spillere) || !o.spillere.every(erTekst)) return false;
  if (!Number.isInteger(o.poeng) || o.poeng < 1 || !Number.isInteger(o.baner) || o.baner < 1) return false;
  if (!FORMATER.some((f) => f.id === o.format)) return false;
  if (o.lag != null && !(Array.isArray(o.lag) && o.lag.every(erLag))) return false;
  if (erFasteLag(o.format) && !Array.isArray(o.lag)) return false;
  const finnes = new Set(o.spillere);
  if ((o.lag ?? []).some((par) => !par.every((s) => finnes.has(s)))) return false;
  if (!Array.isArray(t.runder) || t.runder.length === 0) return false;

  // Felt som kom i versjon 2. Eldre turneringer mangler dem.
  if (!valgfri(o.ute, (u) => Array.isArray(u) && u.every(erTekst))) return false;
  if (!valgfri(o.rangering, (x) => RANGERINGER.some((r) => r.id === x))) return false;
  if (!valgfri(o.poengtype, (x) => POENGTYPER.some((p) => p.id === x))) return false;
  if (!valgfri(o.runder, (x) => Number.isInteger(x) && x > 0)) return false;
  if (!valgfri(o.tid, (x) => typeof x === 'object' && ['bane', 'oppvarming', 'pause'].every((f) => erTall(x[f])))) return false;
  if (!valgfri(t.navn, erTekst) || !valgfri(t.avsluttet, erDato)) return false;
  if (!valgfri(t.plan, (p) => Array.isArray(p) && p.every(erRunde))) return false;
  if (!valgfri(t.klokke, (k) => ['brukt', 'varighet'].every((f) => erTall(k[f])) && valgfri(k.start, erDato) && valgfri(k.ekstra, erTall))) return false;
  if (!valgfri(t.erstattet, (e) => Array.isArray(e) && e.every((x) => x && erTekst(x.ut) && erTekst(x.inn) && Number.isInteger(x.runde)))) return false;
  if (erUtslag(o.format)) {
    const gyldigLag = (l) => Number.isInteger(l) && l >= 0 && l < o.lag.length;
    const ok = t.runder.every((r) => (r?.kamper ?? []).every((k) => k?.fase && Array.isArray(k.li) && k.li.length === 2 && k.li.every(gyldigLag)));
    if (!ok || o.lag.length < 2) return false;
  }
  return t.runder.every((r) =>
    r && Array.isArray(r.sitterOver) && r.sitterOver.every(erTekst) &&
    Array.isArray(r.kamper) &&
    r.kamper.every((k) => k && erLag(k.lag1) && erLag(k.lag2) && erPoeng(k.poeng1) && erPoeng(k.poeng2)));
}

export function hentTurnering(lager = standardLager()) {
  try {
    const t = JSON.parse(lager?.getItem(TURNERING) ?? 'null');
    return erGyldigTurnering(t) ? t : null;
  } catch {
    return null;
  }
}

export function slettTurnering(lager = standardLager()) {
  lager?.removeItem(TURNERING);
}

// ---------- Tilkoblet gjeng ----------
const GJENG = 'padel.gjeng';

export function lagreGjeng(gjeng, lager = standardLager()) {
  try {
    lager?.setItem(GJENG, JSON.stringify(gjeng));
  } catch {
    // Se lagreOppsett.
  }
}

export function hentLagretGjeng(lager = standardLager()) {
  try {
    const g = JSON.parse(lager?.getItem(GJENG) ?? 'null');
    const ok = g && typeof g.id === 'string' && typeof g.kode === 'string' && typeof g.navn === 'string';
    return ok ? { id: g.id, kode: g.kode, navn: g.navn } : null;
  } catch {
    return null;
  }
}

export function glemGjeng(lager = standardLager()) {
  lager?.removeItem(GJENG);
}

// ---------- Ferdige turneringer på denne enheten ----------
// [{ id, kode, turnering, ferdig, gjengId, venter }]. `venter` = skal til gjengen når det er nett.
// `skjult: true` betyr slettet. Mellomlageret holder gjengens historikk, så den kan leses uten nett.
const HISTORIKK = 'padel.historikk';
const MELLOMLAGER = 'padel.gjenghistorikk';
const INNSTILLINGER = 'padel.innstillinger';
const VALG = 'padel.valg';

function hentJson(nøkkel, lager) {
  try {
    return JSON.parse(lager?.getItem(nøkkel) ?? 'null');
  } catch {
    return null;
  }
}
// Gir false hvis det ikke var plass, så siden kan si fra.
function lagreJson(nøkkel, verdi, lager) {
  try {
    lager?.setItem(nøkkel, JSON.stringify(verdi));
    return Boolean(lager);
  } catch {
    return false;
  }
}
const gyldigeRader = (liste) =>
  (Array.isArray(liste) ? liste : []).filter((h) => h && erTekst(h.id) && erDato(h.ferdig) && erGyldigTurnering(h.turnering));

export const hentLokalHistorikk = (lager = standardLager()) => gyldigeRader(hentJson(HISTORIKK, lager));
export const lagreLokalHistorikk = (liste, lager = standardLager()) => lagreJson(HISTORIKK, liste, lager);

export function hentMellomlager(gjengId, lager = standardLager()) {
  const m = hentJson(MELLOMLAGER, lager);
  return m?.gjengId === gjengId ? gyldigeRader(m.rader) : null;
}
export const lagreMellomlager = (gjengId, rader, lager = standardLager()) => lagreJson(MELLOMLAGER, { gjengId, rader }, lager);

export const F1_POENG = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
// Ligapoeng og sesonger, felles for gjengen.
export function rensInnstillinger(d) {
  const poeng = Array.isArray(d?.liga?.poeng) ? d.liga.poeng.filter((x) => Number.isInteger(x) && x >= 0 && x <= 1000).slice(0, 30) : [];
  return {
    liga: { på: d?.liga?.på === true, poeng: poeng.length ? poeng : [...F1_POENG] },
    sesonger: (Array.isArray(d?.sesonger) ? d.sesonger : [])
      .filter((s) => s && erTekst(s.navn) && erDato(s.fra))
      .map((s) => ({ navn: s.navn.slice(0, 40), fra: s.fra }))
      .sort((a, b) => Date.parse(a.fra) - Date.parse(b.fra)),
    shame: d?.shame !== false,
  };
}
export const hentInnstillinger = (lager = standardLager()) => rensInnstillinger(hentJson(INNSTILLINGER, lager));
export const lagreInnstillinger = (i, lager = standardLager()) => lagreJson(INNSTILLINGER, i, lager);

// Valg som bare gjelder denne enheten.
export function hentValg(lager = standardLager()) {
  const v = hentJson(VALG, lager) ?? {};
  return { tema: ['lys', 'mørk'].includes(v.tema) ? v.tema : 'auto', lyd: v.lyd !== false, vibrasjon: v.vibrasjon !== false };
}
export const lagreValg = (v, lager = standardLager()) => lagreJson(VALG, v, lager);
