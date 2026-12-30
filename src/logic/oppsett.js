// Turneringsoppsett: spillere, baner, poeng per kamp og format.
// Alle funksjoner returnerer et nytt oppsett og endrer aldri det gamle.
import { synkLag } from './fasteLag.js';

export const FORMATER = [
  { id: 'americano', navn: 'Americano', faste: false, info: 'Ny makker hver runde.' },
  { id: 'mexicano', navn: 'Mexicano', faste: false, info: 'Kampene settes opp etter tabellen.' },
  { id: 'lag-americano', navn: 'Lag-Americano', faste: true, info: 'Faste par, nye motstandere hver runde.' },
  { id: 'lag-mexicano', navn: 'Lag-Mexicano', faste: true, info: 'Faste par, kampene settes opp etter tabellen.' },
];

export const MIN_POENG = 1;
export const MAKS_POENG = 99;

export function nyttOppsett() {
  return { spillere: [], baner: 1, poeng: 24, format: 'americano', lag: [] };
}

export function erFasteLag(format) {
  return FORMATER.some((f) => f.id === format && f.faste);
}

export function leggTilSpillere(oppsett, tekst) {
  const spillere = [...oppsett.spillere];
  const avvist = [];
  const navnListe = String(tekst)
    .split(/[,\n]/)
    .map((n) => n.trim())
    .filter(Boolean);

  for (const navn of navnListe) {
    const finnes = spillere.some((s) => s.toLowerCase() === navn.toLowerCase());
    if (finnes) avvist.push(navn);
    else spillere.push(navn);
  }
  return { oppsett: { ...oppsett, spillere, lag: synkLag(spillere, oppsett.lag) }, avvist };
}

export function fjernSpiller(oppsett, navn) {
  const spillere = oppsett.spillere.filter((s) => s !== navn);
  return { ...oppsett, spillere, lag: synkLag(spillere, oppsett.lag) };
}

// Faste lag. Ugyldige par rettes opp, og spillere uten lag pares i rekkefølge.
export function settLag(oppsett, lag) {
  return { ...oppsett, lag: synkLag(oppsett.spillere, lag) };
}

export function maksBaner(antallSpillere) {
  return Math.max(1, Math.floor(antallSpillere / 4));
}

export function settBaner(oppsett, baner) {
  const tall = Math.floor(Number(baner));
  if (!Number.isFinite(tall)) return oppsett;
  return { ...oppsett, baner: Math.max(1, tall) };
}

export function settPoeng(oppsett, poeng) {
  const tall = Math.floor(Number(poeng));
  if (!Number.isFinite(tall)) return oppsett;
  return { ...oppsett, poeng: Math.min(MAKS_POENG, Math.max(MIN_POENG, tall)) };
}

export function settFormat(oppsett, format) {
  if (!FORMATER.some((f) => f.id === format)) return oppsett;
  return { ...oppsett, format };
}

export function sitterOverPerRunde(antallSpillere, baner) {
  const brukteBaner = Math.min(baner, Math.floor(antallSpillere / 4));
  return antallSpillere - brukteBaner * 4;
}

export function feilIOppsett(oppsett) {
  const feil = [];
  const n = oppsett.spillere.length;

  if (n < 4) feil.push('Legg inn minst 4 spillere.');
  if (n >= 4 && oppsett.baner > maksBaner(n)) {
    const m = maksBaner(n);
    feil.push(`${n} spillere holder bare til ${m} ${m === 1 ? 'bane' : 'baner'}.`);
  }
  if (erFasteLag(oppsett.format) && n % 2 !== 0) {
    feil.push('Med faste lag må antall spillere gå opp i to.');
  }
  return feil;
}
