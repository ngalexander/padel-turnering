// Planlegger en hel Americano-rotasjon på forhånd, så alle spiller med alle så effektivt som mulig.
//
// Når alle får plass samtidig (4, 8, 12 …) eller bare én sitter over (5, 9, 13 …), finnes det perfekte
// oppsett («whist-turneringer»): alle er makkere nøyaktig én gang og motstandere nøyaktig to ganger.
// De bygges fra én startrunde der alle rykker én plass for hver runde. ∞ er spilleren som står fast.
// Ellers lages flere forslag runde for runde, og det beste velges.
import { lagAmericanoRunde } from './americano.js';

const INF = -1;
const START = {
  4: [[INF, 0, 1, 2]],
  5: [[1, 4, 2, 3]],
  8: [[INF, 0, 1, 3], [2, 6, 4, 5]],
  12: [[INF, 0, 1, 3], [2, 9, 6, 7], [4, 10, 5, 8]],
  13: [[1, 4, 2, 7], [3, 12, 6, 8], [5, 11, 9, 10]],
  16: [[INF, 0, 1, 2], [3, 6, 9, 11], [4, 13, 8, 12], [5, 10, 7, 14]],
  17: [[1, 2, 3, 8], [4, 15, 10, 12], [5, 9, 6, 13], [7, 16, 11, 14]],
  20: [[INF, 0, 1, 2], [3, 5, 9, 15], [4, 14, 12, 17], [6, 18, 10, 13], [7, 11, 8, 16]],
  21: [[1, 2, 3, 6], [4, 13, 12, 19], [5, 9, 14, 16], [7, 20, 11, 17], [8, 18, 10, 15]],
  24: [[INF, 0, 1, 2], [3, 5, 7, 17], [4, 12, 18, 22], [6, 20, 10, 13], [8, 19, 11, 16], [9, 15, 14, 21]],
};
// 9 spillere går ikke opp på den vanlige måten, men på et 3×3-rutenett (tallet er 3 · rad + kolonne).
const START_9 = [[3, 6, 1, 2], [4, 8, 5, 7]];

export function stokk(liste, tilfeldig = Math.random) {
  const a = [...liste];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(tilfeldig() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function perfektPlan(spillere, tilfeldig) {
  const n = spillere.length;
  const start = n === 9 ? START_9 : START[n];
  const s = stokk(spillere, tilfeldig);
  const ledd = n % 4 === 0 ? n - 1 : n; // så mange roterer
  const flytt = n === 9
    ? (x, r) => 3 * ((Math.floor(x / 3) + Math.floor(r / 3)) % 3) + (((x % 3) + (r % 3)) % 3)
    : (x, r) => (x === INF ? n - 1 : (x + r) % ledd);
  return Array.from({ length: ledd }, (_, r) => {
    const bord = stokk(start, tilfeldig).map((b) => b.map((x) => s[flytt(x, r)]));
    const med = new Set(bord.flat());
    return {
      kamper: bord.map(([a, b, c, d], i) => ({ bane: i + 1, lag1: [a, b], lag2: [c, d] })),
      sitterOver: spillere.filter((x) => !med.has(x)),
    };
  });
}

const parNøkkel = (a, b) => (a < b ? `${a}\u0000${b}` : `${b}\u0000${a}`);

function makkerpar(runder) {
  const t = new Map();
  for (const r of runder)
    for (const k of r.kamper)
      for (const [a, b] of [k.lag1, k.lag2]) t.set(parNøkkel(a, b), (t.get(parNøkkel(a, b)) ?? 0) + 1);
  return t;
}

// Har alle spilt med alle?
export function erFullRotasjon(spillere, runder) {
  const par = makkerpar(runder);
  for (let i = 0; i < spillere.length; i++)
    for (let j = i + 1; j < spillere.length; j++) if (!par.has(parNøkkel(spillere[i], spillere[j]))) return false;
  return spillere.length > 1;
}

export function lagRotasjon(spillere, baner, tidligere = [], tilfeldig = Math.random) {
  const n = spillere.length;
  const b = Math.min(baner, Math.floor(n / 4));
  const satt = new Set(tidligere.at(-1)?.sitterOver ?? []);

  if ((START[n] || n === 9) && b === Math.floor(n / 4)) {
    // Ikke la den som satt over sist, sitte over med en gang igjen.
    let plan;
    for (let i = 0; i < 20; i++) {
      plan = perfektPlan(spillere, tilfeldig);
      if (!plan[0].sitterOver.some((s) => satt.has(s))) break;
    }
    return plan;
  }

  const minst = Math.ceil((n * (n - 1)) / 2 / (2 * b));
  const maks = Math.min(40, minst + Math.ceil(minst / 3) + 2);
  let beste = null;
  let besteSum = Infinity;
  for (let forsøk = 0; forsøk < 10; forsøk++) {
    const plan = [];
    while (plan.length < maks && !(plan.length >= minst && erFullRotasjon(spillere, plan))) {
      plan.push(lagAmericanoRunde(spillere, b, [...tidligere, ...plan], tilfeldig, { forsøk: 6 }));
    }
    const gjentatt = [...makkerpar(plan).values()].reduce((s, x) => s + (x - 1) ** 2, 0);
    const sum = plan.length * 10 + gjentatt;
    if (sum < besteSum) { besteSum = sum; beste = plan; }
    if (beste.length === minst) break;
  }
  return beste;
}
