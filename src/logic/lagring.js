// Lagrer oppsettet i nettleseren (localStorage) så det overlever en oppdatering.
import { nyttOppsett, leggTilSpillere, settBaner, settPoeng, settFormat } from './oppsett.js';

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
  return o;
}
