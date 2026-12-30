// King of the Court og Beat the Box: spillerne flytter mellom banene etter resultatene.
import { velgSitterOver } from './americano.js';
import { stokk } from './rotasjon.js';

const harResultat = (k) => k.poeng1 != null && k.poeng2 != null;
const OPPDELINGER = [[0, 1, 2, 3], [0, 2, 1, 3], [0, 3, 1, 2]];

function gangerMakkere(runder, a, b) {
  let n = 0;
  for (const r of runder)
    for (const k of r.kamper) for (const l of [k.lag1, k.lag2]) if (l.includes(a) && l.includes(b)) n++;
  return n;
}

// Deler fire spillere i to lag, med de makkerne som har spilt minst sammen.
function delFire(fire, bane, runder, tilfeldig) {
  const [i, j, k, l] = stokk(OPPDELINGER, tilfeldig)
    .map((o) => ({ o, n: gangerMakkere(runder, fire[o[0]], fire[o[1]]) + gangerMakkere(runder, fire[o[2]], fire[o[3]]) }))
    .sort((x, y) => x.n - y.n)[0].o;
  return { bane, lag1: [fire[i], fire[j]], lag2: [fire[k], fire[l]] };
}

const grupper = (liste) => Array.from({ length: Math.floor(liste.length / 4) }, (_, i) => liste.slice(i * 4, i * 4 + 4));

// ---------- King of the Court ----------

export function lagKingRunde(spillere, baner, runder, tilfeldig = Math.random) {
  const b = Math.min(baner, Math.floor(spillere.length / 4));
  const sitterOver = velgSitterOver(spillere, spillere.length - b * 4, runder, tilfeldig);
  const ute = new Set(sitterOver);
  let rekke = stokk(spillere.filter((s) => !ute.has(s)), tilfeldig);

  if (runder.length) {
    const mål = new Map(); // banen spilleren skal til, 0 = øverst
    for (const k of runder.at(-1).kamper) {
      const diff = harResultat(k) ? Math.sign(k.poeng1 - k.poeng2) : 0;
      for (const s of k.lag1) mål.set(s, k.bane - 1 - diff);
      for (const s of k.lag2) mål.set(s, k.bane - 1 + diff);
    }
    // De som satt over, kommer inn nederst.
    rekke = rekke.sort((x, y) => (mål.get(x) ?? b) - (mål.get(y) ?? b));
  }
  return { kamper: grupper(rekke).map((fire, i) => delFire(fire, i + 1, runder, tilfeldig)), sitterOver };
}

// Lavest er best: vinnere på bane 1, tapere på bane 1, vinnere på bane 2 …
export function kingNivå(runder) {
  const nivå = new Map();
  for (const r of runder)
    for (const k of r.kamper) {
      if (!harResultat(k)) continue;
      const diff = Math.sign(k.poeng1 - k.poeng2);
      for (const s of k.lag1) nivå.set(s, k.bane * 3 - diff);
      for (const s of k.lag2) nivå.set(s, k.bane * 3 + diff);
    }
  return nivå;
}

// ---------- Beat the Box ----------

export const BOX_RUNDER = 3;

function boksRekkefølge(runder, bane) {
  const p = new Map();
  for (const r of runder)
    for (const k of r.kamper.filter((x) => x.bane === bane))
      for (const [lag, egne, andre] of [[k.lag1, k.poeng1, k.poeng2], [k.lag2, k.poeng2, k.poeng1]])
        for (const s of lag) {
          const f = p.get(s) ?? { s, poeng: 0, diff: 0 };
          if (harResultat(k)) { f.poeng += egne; f.diff += egne - andre; }
          p.set(s, f);
        }
  return [...p.values()].sort((a, b) => b.poeng - a.poeng || b.diff - a.diff || a.s.localeCompare(b.s, 'nb'));
}

export function lagBoxRunde(spillere, runder, tilfeldig = Math.random) {
  const antall = Math.floor(spillere.length / 4);
  const iSyklus = runder.length % BOX_RUNDER;
  if (iSyklus > 0) {
    const syklus = runder.slice(runder.length - iSyklus);
    const kamper = runder.at(-1).kamper.map((k) => delFire([...k.lag1, ...k.lag2], k.bane, syklus, tilfeldig));
    return { kamper, sitterOver: [] };
  }
  let bokser = grupper(stokk(spillere, tilfeldig));
  if (runder.length) {
    const forrige = runder.slice(-BOX_RUNDER);
    bokser = Array.from({ length: antall }, (_, i) => boksRekkefølge(forrige, i + 1).map((x) => x.s));
    for (let i = 0; i + 1 < antall; i++) {
      // Den siste i boks i bytter plass med den beste i boks i+1.
      const ned = bokser[i].pop();
      const opp = bokser[i + 1].shift();
      bokser[i].push(opp);
      bokser[i + 1].unshift(ned);
      // Den som nettopp rykket ned, skal ikke rykke videre ned i samme bytte: den står først.
    }
  }
  return { kamper: bokser.map((fire, i) => delFire(fire, i + 1, [], tilfeldig)), sitterOver: [] };
}

export function boxNivå(runder) {
  const nivå = new Map();
  // Bruk siste syklus der noe er spilt.
  for (let start = 0; start < runder.length; start += BOX_RUNDER) {
    const syklus = runder.slice(start, start + BOX_RUNDER);
    if (!syklus.some((r) => r.kamper.some(harResultat))) break;
    for (const { bane } of syklus[0].kamper)
      for (const { s, poeng } of boksRekkefølge(syklus, bane)) nivå.set(s, bane * 10000 - poeng);
  }
  return nivå;
}
