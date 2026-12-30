// Faste lag: parene er de samme hele turneringen.
// Et lag er [spillerA, spillerB]. Kampene har samme form som ellers, så poeng og lagring virker likt.
import { velgSitterOver } from './americano.js';
import { tabell, ranger } from './poeng.js';
import { oppløsteRunder } from './erstatt.js';

const STRAFF_MØTE = 10;
const FORSØK = 30;

export const lagNavn = (lag) => `${lag[0]} & ${lag[1]}`;

function stokk(liste, tilfeldig) {
  const a = [...liste];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(tilfeldig() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function trekkLag(spillere, tilfeldig = Math.random) {
  const s = stokk(spillere, tilfeldig);
  const lag = [];
  for (let i = 0; i + 1 < s.length; i += 2) lag.push([s[i], s[i + 1]]);
  return lag;
}

// Holder lagene i takt med spillerlisten: gyldige lag beholdes, resten pares i rekkefølge.
export function synkLag(spillere, lag = []) {
  const finnes = new Set(spillere);
  const brukt = new Set();
  const beholdt = [];
  for (const par of Array.isArray(lag) ? lag : []) {
    if (!Array.isArray(par) || par.length !== 2) continue;
    const [a, b] = par;
    if (a === b || !finnes.has(a) || !finnes.has(b) || brukt.has(a) || brukt.has(b)) continue;
    beholdt.push([a, b]);
    brukt.add(a);
    brukt.add(b);
  }
  const igjen = spillere.filter((s) => !brukt.has(s));
  for (let i = 0; i + 1 < igjen.length; i += 2) beholdt.push([igjen[i], igjen[i + 1]]);
  return beholdt;
}

export function byttSpillere(lag, a, b) {
  const hvor = (navn) => {
    for (let i = 0; i < lag.length; i++) {
      const j = lag[i].indexOf(navn);
      if (j !== -1) return [i, j];
    }
    return null;
  };
  const pa = hvor(a);
  const pb = hvor(b);
  if (!pa || !pb || pa[0] === pb[0]) return lag;
  const ny = lag.map((par) => [...par]);
  ny[pa[0]][pa[1]] = b;
  ny[pb[0]][pb[1]] = a;
  return ny;
}

// --- Felles for rundene ---

// Gjør om til lag-nøkler (indeks som tekst), så rundgangen kan gjenbrukes.
function lagRundgang(lag, antallSomSitter, tidligereRunder, tilfeldig) {
  const nøkler = lag.map((_, i) => String(i));
  const somLag = tidligereRunder.map((r) => {
    const satt = new Set(r.sitterOver);
    return { kamper: [], sitterOver: nøkler.filter((k) => satt.has(lag[k][0])) };
  });
  return new Set(velgSitterOver(nøkler, antallSomSitter, somLag, tilfeldig).map(Number));
}

function brukteBaner(lag, baner) {
  return Math.min(baner, Math.floor(lag.length / 2));
}

function tilRunde(lag, rekkefølge, baner, sitter) {
  const kamper = [];
  for (let i = 0; i < baner; i++) {
    kamper.push({ bane: i + 1, lag1: [...lag[rekkefølge[2 * i]]], lag2: [...lag[rekkefølge[2 * i + 1]]] });
  }
  const sitterOver = [...sitter].sort((a, b) => a - b).flatMap((i) => lag[i]);
  return { kamper, sitterOver };
}

// --- Lag-Americano: nye motstandere hver runde ---

function tellMøter(lag, tidligereRunder) {
  const indeks = new Map(lag.map((par, i) => [par[0], i]));
  const møter = new Map();
  for (const r of tidligereRunder)
    for (const k of r.kamper) {
      const a = indeks.get(k.lag1[0]);
      const b = indeks.get(k.lag2[0]);
      if (a == null || b == null) continue;
      const nøkkel = a < b ? `${a}-${b}` : `${b}-${a}`;
      møter.set(nøkkel, (møter.get(nøkkel) ?? 0) + 1);
    }
  return møter;
}

function kostnad(rekkefølge, møter) {
  let sum = 0;
  for (let i = 0; i < rekkefølge.length; i += 2) {
    const [a, b] = [rekkefølge[i], rekkefølge[i + 1]];
    sum += STRAFF_MØTE * (møter.get(a < b ? `${a}-${b}` : `${b}-${a}`) ?? 0);
  }
  return sum;
}

// Når alle lag får plass samtidig: "sirkelmetoden" (vanlig seriekampoppsett).
// Lag 0 står fast, de andre roterer én plass per runde. Med oddetall lag sitter ett lag over hver runde.
// Etter en full runde har alle møtt alle nøyaktig én gang.
function sirkelRunde(lag, rundeIndeks, tilfeldig) {
  const ider = lag.map((_, i) => i);
  if (ider.length % 2) ider.push(-1); // -1 = sitter over
  const n = ider.length;
  const r = rundeIndeks % (n - 1);
  const roterte = ider.slice(1);
  const rekke = [ider[0], ...roterte.slice(roterte.length - r), ...roterte.slice(0, roterte.length - r)];

  const par = [];
  const sitter = new Set();
  for (let i = 0; i < n / 2; i++) {
    const [a, b] = [rekke[i], rekke[n - 1 - i]];
    if (a === -1) sitter.add(b);
    else if (b === -1) sitter.add(a);
    else par.push([a, b]);
  }
  const rekkefølge = stokk(par, tilfeldig).flat(); // tilfeldig hvilken bane hver kamp får
  return tilRunde(lag, rekkefølge, par.length, sitter);
}

export function lagLagAmericanoRunde(lag, baner, tidligereRunder = [], tilfeldig = Math.random) {
  const b = brukteBaner(lag, baner);
  if (b === Math.floor(lag.length / 2)) return sirkelRunde(lag, tidligereRunder.length, tilfeldig);

  const sitter = lagRundgang(lag, lag.length - 2 * b, tidligereRunder, tilfeldig);
  const spiller = lag.map((_, i) => i).filter((i) => !sitter.has(i));
  const møter = tellMøter(lag, tidligereRunder);

  let beste = spiller;
  let besteKostnad = Infinity;
  for (let forsøk = 0; forsøk < FORSØK && besteKostnad > 0; forsøk++) {
    const r = stokk(spiller, tilfeldig);
    let k = kostnad(r, møter);
    let bedre = true;
    while (bedre && k > 0) {
      bedre = false;
      for (let i = 0; i < r.length; i++)
        for (let j = i + 1; j < r.length; j++) {
          if (Math.floor(i / 2) === Math.floor(j / 2)) continue;
          [r[i], r[j]] = [r[j], r[i]];
          const ny = kostnad(r, møter);
          if (ny < k) { k = ny; bedre = true; }
          else [r[i], r[j]] = [r[j], r[i]];
        }
    }
    if (k < besteKostnad) { besteKostnad = k; beste = r; }
  }
  return tilRunde(lag, beste, b, sitter);
}

// --- Lag-Mexicano: lag 1 mot lag 2, lag 3 mot lag 4 ... etter tabellen ---

// `rangering`: spillernavn i tabellrekkefølge. Et lag rangeres etter sin beste spiller.
export function lagLagMexicanoRunde(lag, baner, tidligereRunder, rangering, tilfeldig = Math.random) {
  if (tidligereRunder.length === 0) return lagLagAmericanoRunde(lag, baner, [], tilfeldig);
  const b = brukteBaner(lag, baner);
  const sitter = lagRundgang(lag, lag.length - 2 * b, tidligereRunder, tilfeldig);
  const plass = new Map(rangering.map((navn, i) => [navn, i]));
  const plassTil = (i) => Math.min(plass.get(lag[i][0]) ?? Infinity, plass.get(lag[i][1]) ?? Infinity);
  const rekkefølge = lag
    .map((_, i) => i)
    .filter((i) => !sitter.has(i))
    .sort((x, y) => plassTil(x) - plassTil(y) || x - y);
  return tilRunde(lag, rekkefølge, b, sitter);
}

// Tabell med én rad per lag. Byttes en spiller ut, beholder laget poengene sine.
export function lagTabell(turnering) {
  const perSpiller = new Map(tabell({ ...turnering, runder: oppløsteRunder(turnering) }).map((r) => [r.navn, r]));
  const rader = (turnering.oppsett.lag ?? [])
    .filter((par) => perSpiller.has(par[0]))
    .map((par) => {
      const { plass, ...r } = perSpiller.get(par[0]);
      return { ...r, navn: lagNavn(par), spillere: [...par] };
    });
  return ranger(rader, turnering.oppsett.rangering ?? 'poeng');
}

// Balanserte lag: den sterkeste med den svakeste, nest sterkest med nest svakest, og så videre.
// `styrke`: Map fra navn til poengandel. Nye spillere regnes som middels.
export function balanserteLag(spillere, styrke, tilfeldig = Math.random) {
  const s = stokk(spillere, tilfeldig).sort((a, b) => (styrke.get(b) ?? 0.5) - (styrke.get(a) ?? 0.5));
  const lag = [];
  while (s.length > 1) lag.push([s.shift(), s.pop()]);
  return lag;
}
