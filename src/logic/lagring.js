// Lagrer oppsettet i nettleseren (localStorage) så det overlever en oppdatering.
import { nyttOppsett, leggTilSpillere, settBaner, settPoeng, settFormat, settLag } from './oppsett.js';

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

export function hentTurnering(lager = standardLager()) {
  try {
    const t = JSON.parse(lager?.getItem(TURNERING) ?? 'null');
    const gyldig =
      t && typeof t === 'object' &&
      t.oppsett && Array.isArray(t.oppsett.spillere) &&
      Array.isArray(t.runder) &&
      t.runder.every((r) => Array.isArray(r.kamper) && Array.isArray(r.sitterOver));
    return gyldig ? t : null;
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
