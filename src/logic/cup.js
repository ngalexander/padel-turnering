// Cup og gruppespill. Lagene er tall (plassen i oppsett.lag), så en byttet spiller ikke ødelegger oppsettet.
// Hver kamp har `fase`: { type: 'cup' | 'bronse' | 'gruppe', omg, nr, gruppe } og `li`: [lag, lag].
import { ranger } from './poeng.js';

const harResultat = (k) => k.poeng1 != null && k.poeng2 != null;
const lik = (k) => harResultat(k) && k.poeng1 === k.poeng2;

// 1–8, 4–5, 2–7, 3–6: de best plasserte møtes sist, og får eventuell friplass.
function seedRekke(p) {
  let r = [1];
  while (r.length < p) r = r.flatMap((s) => [s, r.length * 2 + 1 - s]);
  return r;
}

export function omgangNavn(antallKamper) {
  return { 1: 'Finale', 2: 'Semifinale', 4: 'Kvartfinale', 8: 'Åttedelsfinale' }[antallKamper] ?? `${antallKamper * 2}-delsfinale`;
}

function vinnerAv(kamp) {
  if (!kamp || !harResultat(kamp) || lik(kamp)) return null;
  const v = kamp.poeng1 > kamp.poeng2 ? 0 : 1;
  return { vinner: kamp.li[v], taper: kamp.li[1 - v] };
}

// Bygger hele cupen fra lagene (beste seed først) og kampene som er satt opp så langt.
export function cupBrett(seedet, runder, medBronse = true) {
  const kamper = new Map();
  for (const r of runder)
    for (const k of r.kamper) {
      if (k.fase?.type === 'cup') kamper.set(`${k.fase.omg}-${k.fase.nr}`, k);
      if (k.fase?.type === 'bronse') kamper.set('bronse', k);
    }
  let p = 2;
  while (p < seedet.length) p *= 2;
  let plasser = seedRekke(p).map((s) => ({ lag: seedet[s - 1] ?? null, tom: s > seedet.length }));
  const omganger = [];
  for (let omg = 0; plasser.length > 1; omg++) {
    const rad = [];
    for (let i = 0; i < plasser.length; i += 2) {
      const [a, b] = [plasser[i], plasser[i + 1]];
      const kamp = kamper.get(`${omg}-${i / 2}`) ?? null;
      const utfall = vinnerAv(kamp);
      const fri = b.tom ? a.lag : a.tom ? b.lag : null;
      rad.push({ omg, nr: i / 2, a: a.lag, b: b.lag, kamp, friplass: fri != null, vinner: fri ?? utfall?.vinner ?? null, taper: utfall?.taper ?? null });
    }
    omganger.push(rad);
    plasser = rad.map((m) => ({ lag: m.vinner, tom: false }));
  }
  let bronse = null;
  if (medBronse && omganger.length > 1) {
    const semi = omganger.at(-2);
    if (!semi.some((m) => m.friplass)) {
      const kamp = kamper.get('bronse') ?? null;
      const utfall = vinnerAv(kamp);
      bronse = { bronse: true, a: semi[0].taper, b: semi[1].taper, kamp, vinner: utfall?.vinner ?? null, taper: utfall?.taper ?? null };
    }
  }
  return { omganger, bronse, vinner: omganger.at(-1)[0].vinner };
}

function klareCupkamper(brett) {
  const klare = [];
  for (const rad of brett.omganger)
    for (const m of rad)
      if (!m.friplass && !m.kamp && m.a != null && m.b != null)
        klare.push({ li: [m.a, m.b], fase: { type: 'cup', omg: m.omg, nr: m.nr }, navn: omgangNavn(rad.length) });
  const { bronse } = brett;
  if (bronse && !bronse.kamp && bronse.a != null && bronse.b != null) {
    // Bronsefinalen spilles før (eller samtidig med) finalen.
    const i = klare.findIndex((k) => k.navn === 'Finale');
    klare.splice(i === -1 ? klare.length : i, 0, { li: [bronse.a, bronse.b], fase: { type: 'bronse' }, navn: 'Bronsefinale' });
  }
  return klare;
}

// ---------- Gruppespill ----------

export const antallGrupper = (antallLag) => (antallLag >= 12 ? 4 : antallLag >= 6 ? 2 : 1);

export function lagGrupper(antallLag) {
  const g = antallGrupper(antallLag);
  return Array.from({ length: g }, (_, i) => Array.from({ length: antallLag }, (_, l) => l).filter((l) => l % g === i));
}

function serie(gruppe) {
  const ider = [...gruppe];
  if (ider.length % 2) ider.push(null);
  const n = ider.length;
  const runder = [];
  for (let r = 0; r < n - 1; r++) {
    const rest = ider.slice(1);
    const rekke = [ider[0], ...rest.slice(rest.length - r), ...rest.slice(0, rest.length - r)];
    const par = [];
    for (let i = 0; i < n / 2; i++) if (rekke[i] != null && rekke[n - 1 - i] != null) par.push([rekke[i], rekke[n - 1 - i]]);
    runder.push(par);
  }
  return runder;
}

function gruppekamper(antallLag) {
  const serier = lagGrupper(antallLag).map(serie);
  const ut = [];
  for (let r = 0; r < Math.max(...serier.map((s) => s.length)); r++)
    serier.forEach((s, g) => (s[r] ?? []).forEach((li) => ut.push({ li, fase: { type: 'gruppe', gruppe: g } })));
  return ut;
}

export function gruppeTabeller(lag, runder, metode) {
  return lagGrupper(lag.length).map((gruppe) => {
    const rader = new Map(gruppe.map((l) => [l, { li: l, navn: lag[l].join(' & '), poeng: 0, poengMot: 0, spilt: 0, vunnet: 0, uavgjort: 0, tapt: 0, forskjell: 0 }]));
    for (const r of runder)
      for (const k of r.kamper) {
        if (k.fase?.type !== 'gruppe' || !harResultat(k)) continue;
        for (const [l, e, m] of [[k.li[0], k.poeng1, k.poeng2], [k.li[1], k.poeng2, k.poeng1]]) {
          const x = rader.get(l);
          if (!x) continue;
          x.poeng += e; x.poengMot += m; x.spilt++; x.forskjell += e - m;
          x[e > m ? 'vunnet' : e < m ? 'tapt' : 'uavgjort']++;
        }
      }
    return ranger([...rader.values()].map((x) => ({ ...x, snitt: x.spilt ? x.poeng / x.spilt : 0, prosent: x.spilt ? x.vunnet / x.spilt : 0 })), metode);
  });
}

function gruppespillFerdig(antallLag, runder) {
  const spilt = runder.flatMap((r) => r.kamper).filter((k) => k.fase?.type === 'gruppe' && harResultat(k)).length;
  return spilt === gruppekamper(antallLag).length;
}

// Lagene som er klare for cup, i seedet rekkefølge. null hvis gruppene ikke er ferdige.
function seedingFor(oppsett, runder) {
  const n = oppsett.lag.length;
  if (oppsett.format === 'cup') return oppsett.lag.map((_, i) => i);
  if (!gruppespillFerdig(n, runder)) return null;
  const t = gruppeTabeller(oppsett.lag, runder, oppsett.rangering).map((g) => g.map((r) => r.li));
  if (t.length === 1) return t[0].slice(0, n >= 5 ? 4 : 2);
  if (t.length === 2) return [t[0][0], t[1][0], t[0][1], t[1][1]];
  return [t[0][0], t[1][0], t[2][0], t[3][0], t[2][1], t[3][1], t[0][1], t[1][1]];
}

// Alt siden trenger for å vise formatet: { brett, grupper }
export function utslagsStatus(oppsett, runder) {
  const seedet = seedingFor(oppsett, runder);
  return {
    brett: seedet ? cupBrett(seedet, runder, oppsett.bronse !== false) : null,
    grupper: oppsett.format === 'gruppespill' ? gruppeTabeller(oppsett.lag, runder, oppsett.rangering) : null,
  };
}

export const harUavgjortUtslag = (runde) => runde.kamper.some((k) => ['cup', 'bronse'].includes(k.fase?.type) && lik(k));

// Neste runde, eller null når det ikke er flere kamper å spille.
export function lagUtslagsRunde(oppsett, runder) {
  const { lag, baner } = oppsett;
  const { brett } = utslagsStatus(oppsett, runder);
  let kandidater;
  if (brett) kandidater = klareCupkamper(brett);
  else {
    const satt = new Set(runder.flatMap((r) => r.kamper).filter((k) => k.fase?.type === 'gruppe').map((k) => [...k.li].sort().join('-')));
    const nylig = new Set((runder.at(-1)?.kamper ?? []).flatMap((k) => k.li ?? []));
    const hvilt = (k) => k.li.filter((l) => nylig.has(l)).length;
    kandidater = gruppekamper(lag.length).filter((k) => !satt.has([...k.li].sort().join('-')))
      .map((k, i) => ({ ...k, i })).sort((a, b) => hvilt(a) - hvilt(b) || a.i - b.i);
  }
  const opptatt = new Set();
  const kamper = [];
  for (const k of kandidater) {
    if (kamper.length === baner) break;
    if (k.li.some((l) => opptatt.has(l))) continue;
    k.li.forEach((l) => opptatt.add(l));
    kamper.push({ bane: kamper.length + 1, lag1: [...lag[k.li[0]]], lag2: [...lag[k.li[1]]], li: k.li, fase: k.fase });
  }
  if (kamper.length === 0) return null;

  // De som fortsatt er med, men ikke spiller nå.
  const ute = new Set();
  if (brett) {
    const inne = new Set(brett.omganger[0].flatMap((m) => [m.a, m.b]));
    lag.forEach((_, i) => { if (!inne.has(i)) ute.add(i); });
    for (const rad of brett.omganger) for (const m of rad) if (m.taper != null) ute.add(m.taper);
    if (brett.bronse && !brett.bronse.kamp) { ute.delete(brett.bronse.a); ute.delete(brett.bronse.b); }
  }
  return { kamper, sitterOver: lag.flatMap((par, i) => (opptatt.has(i) || ute.has(i) ? [] : par)) };
}

// Plassering etter hvor langt laget kom. Lavest er best.
export function utslagsNivå(oppsett, runder) {
  const nivå = new Map();
  const { brett } = utslagsStatus(oppsett, runder);
  if (!brett) return nivå;
  oppsett.lag.forEach((_, i) => nivå.set(i, 1000));
  for (const m of brett.omganger[0]) for (const l of [m.a, m.b]) if (l != null) nivå.set(l, 0);
  const siste = brett.omganger.length - 1;
  brett.omganger.forEach((rad, omg) => rad.forEach((m) => { if (m.taper != null) nivå.set(m.taper, 10 * (siste - omg) + 1); }));
  if (brett.bronse?.vinner != null) {
    nivå.set(brett.bronse.vinner, 9);
    nivå.set(brett.bronse.taper, 10);
  }
  return nivå;
}

// Stemmer kampene som er satt opp, fortsatt med hvem som gikk videre? Nei hvis et gammelt resultat ble snudd.
export function erUtslagGyldig(oppsett, runder) {
  const cupkamper = runder.flatMap((r) => r.kamper).filter((k) => ['cup', 'bronse'].includes(k.fase?.type));
  if (cupkamper.length === 0) return true;
  const { brett } = utslagsStatus(oppsett, runder);
  if (!brett) return false;
  const rett = (m) => !m?.kamp || (m.kamp.li.includes(m.a) && m.kamp.li.includes(m.b));
  return brett.omganger.flat().every(rett) && rett(brett.bronse);
}
