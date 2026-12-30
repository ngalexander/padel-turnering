// Americano: ny makker hver runde, og de som sitter over går på rundgang.
// En runde = { kamper: [{ bane, lag1: [a, b], lag2: [c, d] }], sitterOver: [navn] }

// Hvor mye det "koster" å gjenta noe. Samme makker igjen er mye verre enn samme motstander.
const STRAFF_MAKKER = 100;
const STRAFF_MOTSTANDER = 10;
const FORSØK = 40;

function stokk(liste, tilfeldig) {
  const a = [...liste];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(tilfeldig() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const parNøkkel = (a, b) => (a < b ? `${a}\u0000${b}` : `${b}\u0000${a}`);

function tellHistorikk(runder) {
  const makkere = new Map();
  const motstandere = new Map();
  const øk = (kart, a, b) => {
    const k = parNøkkel(a, b);
    kart.set(k, (kart.get(k) ?? 0) + 1);
  };
  for (const r of runder) {
    for (const { lag1, lag2 } of r.kamper) {
      øk(makkere, lag1[0], lag1[1]);
      øk(makkere, lag2[0], lag2[1]);
      for (const x of lag1) for (const y of lag2) øk(motstandere, x, y);
    }
  }
  return { makkere, motstandere };
}

// Velger hvem som sitter over: først de som har sittet færrest ganger,
// deretter de som satt over for lengst siden. Likt resten avgjøres tilfeldig.
export function velgSitterOver(spillere, antall, tidligereRunder, tilfeldig = Math.random) {
  if (antall <= 0) return [];
  const ganger = new Map(spillere.map((s) => [s, 0]));
  const sist = new Map(spillere.map((s) => [s, -1]));
  tidligereRunder.forEach((r, i) => {
    for (const s of r.sitterOver) {
      if (!ganger.has(s)) continue;
      ganger.set(s, ganger.get(s) + 1);
      sist.set(s, i);
    }
  });
  const loddtrekning = new Map(spillere.map((s) => [s, tilfeldig()]));
  const sortert = [...spillere].sort(
    (a, b) =>
      ganger.get(a) - ganger.get(b) ||
      sist.get(a) - sist.get(b) ||
      loddtrekning.get(a) - loddtrekning.get(b)
  );
  const valgt = new Set(sortert.slice(0, antall));
  return spillere.filter((s) => valgt.has(s)); // samme rekkefølge som spillerlisten
}

// Plassering: liste med spillere der hver firer [a, b, c, d] er a+b mot c+d.
// Gjentakelser koster kvadratisk, så de spres på flere spillere i stedet for å samle seg.
function kostnad(plassering, { makkere, motstandere, vekt }) {
  const m = (a, b) => (makkere.get(parNøkkel(a, b)) ?? 0) ** 2;
  let sum = 0;
  for (let i = 0; i < plassering.length; i += 4) {
    const [a, b, c, d] = plassering.slice(i, i + 4);
    sum += STRAFF_MAKKER * (m(a, b) + m(c, d));
    if (vekt) for (const x of [a, b]) for (const y of [c, d]) sum += vekt * (motstandere.get(parNøkkel(x, y)) ?? 0) ** 2;
  }
  return sum;
}

// Starter fra en tilfeldig plassering og bytter to og to spillere så lenge det blir bedre.
function forbedre(plassering, historikk) {
  let best = kostnad(plassering, historikk);
  let bedre = true;
  while (bedre && best > 0) {
    bedre = false;
    for (let i = 0; i < plassering.length; i++) {
      for (let j = i + 1; j < plassering.length; j++) {
        if (Math.floor(i / 2) === Math.floor(j / 2)) continue; // samme lag: bytte endrer ingenting
        [plassering[i], plassering[j]] = [plassering[j], plassering[i]];
        const ny = kostnad(plassering, historikk);
        if (ny < best) { best = ny; bedre = true; }
        else [plassering[i], plassering[j]] = [plassering[j], plassering[i]];
      }
    }
  }
  return best;
}

// `valg.motstander: false` gir helt tilfeldige motstandere (formatet Tilfeldig makker).
export function lagAmericanoRunde(spillere, baner, tidligereRunder = [], tilfeldig = Math.random, valg = {}) {
  const brukteBaner = Math.min(baner, Math.floor(spillere.length / 4));
  const sitterOver = velgSitterOver(spillere, spillere.length - brukteBaner * 4, tidligereRunder, tilfeldig);
  const sitter = new Set(sitterOver);
  const spiller = spillere.filter((s) => !sitter.has(s));
  const historikk = { ...tellHistorikk(tidligereRunder), vekt: valg.motstander === false ? 0 : STRAFF_MOTSTANDER };

  let beste = null;
  let besteKostnad = Infinity;
  for (let forsøk = 0; forsøk < (valg.forsøk ?? FORSØK) && besteKostnad > 0; forsøk++) {
    const plassering = stokk(spiller, tilfeldig);
    const k = forbedre(plassering, historikk);
    if (k < besteKostnad) { besteKostnad = k; beste = plassering; }
  }

  const kamper = [];
  for (let i = 0; i < brukteBaner; i++) {
    const [a, b, c, d] = beste.slice(i * 4, i * 4 + 4);
    kamper.push({ bane: i + 1, lag1: [a, b], lag2: [c, d] });
  }
  return { kamper, sitterOver };
}
