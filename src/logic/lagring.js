// Lagrer oppsettet i nettleseren (localStorage) så det overlever en oppdatering.
import { nyttOppsett, leggTilSpillere, settBaner, settPoeng, settFormat, settLag, FORMATER, erFasteLag } from './oppsett.js';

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
  if (!data || typeof data !== 'object') return nyttOppsett();

  // Bygg opp igjen gjennom de vanlige funksjonene, så ugyldige verdier rettes.
  let o = nyttOppsett();
  const navn = Array.isArray(data.spillere) ? data.spillere.filter((s) => typeof s === 'string') : [];
  for (const s of navn) o = leggTilSpillere(o, s).oppsett;
  o = settBaner(o, data.baner);
  o = settPoeng(o, data.poeng);
  o = settFormat(o, data.format);
  o = settLag(o, data.lag);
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
