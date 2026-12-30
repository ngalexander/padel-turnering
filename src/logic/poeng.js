// Poengføring og tabell.
import { erFriPoeng, erUtslag } from './oppsett.js';
import { kingNivå, boxNivå } from './flytt.js';
import { utslagsNivå } from './cup.js';

// Setter poeng for ett lag (1 eller 2). Med fast sum får det andre laget resten opp til totalen.
// Tomt eller ugyldig felt fjerner resultatet.
export function settResultat(turnering, rundeIndeks, kampIndeks, lag, verdi) {
  const fri = erFriPoeng(turnering.oppsett);
  const total = fri ? 999 : turnering.oppsett.poeng;
  const tekst = String(verdi ?? '').trim();
  const tall = Math.floor(Number(tekst));
  const egne = tekst !== '' && Number.isFinite(tall) ? Math.min(total, Math.max(0, tall)) : null;

  const nyKamp = (k) => {
    if (fri) return lag === 1 ? { ...k, poeng1: egne } : { ...k, poeng2: egne };
    if (egne === null) return { ...k, poeng1: null, poeng2: null };
    return lag === 1 ? { ...k, poeng1: egne, poeng2: total - egne } : { ...k, poeng1: total - egne, poeng2: egne };
  };

  const runder = turnering.runder.map((r, ri) =>
    ri !== rundeIndeks ? r : { ...r, kamper: r.kamper.map((k, ki) => (ki !== kampIndeks ? k : nyKamp(k))) }
  );
  return { ...turnering, runder };
}

// Pluss/minus-knappene. Fra tomt felt starter man på uavgjort (fast sum) eller 0 (fri telling).
export function justerResultat(turnering, ri, ki, lag, steg) {
  const k = turnering.runder[ri].kamper[ki];
  const egne = lag === 1 ? k.poeng1 : k.poeng2;
  if (erFriPoeng(turnering.oppsett)) {
    const ny = settResultat(turnering, ri, ki, lag, Math.max(0, (egne ?? 0) + steg));
    const andre = lag === 1 ? k.poeng2 : k.poeng1;
    return andre == null ? settResultat(ny, ri, ki, lag === 1 ? 2 : 1, 0) : ny;
  }
  const halv = turnering.oppsett.poeng / 2;
  const start = egne ?? (steg > 0 ? Math.ceil(halv) - 1 : Math.floor(halv) + 1);
  return settResultat(turnering, ri, ki, lag, start + steg);
}

export const harResultat = (k) => k.poeng1 != null && k.poeng2 != null;

export function manglerResultat(runde) {
  return runde.kamper.filter((k) => !harResultat(k)).length;
}

const KRITERIER = {
  poeng: ['poeng', 'vunnet', 'forskjell'],
  snitt: ['snitt', 'prosent', 'forskjell'],
  seier: ['prosent', 'snitt', 'forskjell'],
  differanse: ['forskjell', 'vunnet', 'poeng'],
};

const sammenlignMed = (metode) => (a, b) => {
  const nivå = (a.nivå ?? 0) - (b.nivå ?? 0);
  if (nivå) return nivå;
  for (const k of KRITERIER[metode] ?? KRITERIER.poeng) {
    const d = (b[k] ?? 0) - (a[k] ?? 0);
    if (Math.abs(d) > 1e-9) return d;
  }
  return 0;
};

// Regner ut tabellen fra rundene. Golden Match holdes utenfor poengene.
function tell(turnering) {
  const rader = new Map(
    turnering.oppsett.spillere.map((navn) => [
      navn,
      { navn, poeng: 0, poengMot: 0, spilt: 0, vunnet: 0, uavgjort: 0, tapt: 0, forskjell: 0, sittetOver: 0, form: [] },
    ])
  );
  for (const runde of turnering.runder) {
    if (runde.golden) continue;
    for (const s of runde.sitterOver) if (rader.has(s)) rader.get(s).sittetOver++;
    for (const k of runde.kamper) {
      if (!harResultat(k)) continue;
      for (const [lag, egne, andre] of [[k.lag1, k.poeng1, k.poeng2], [k.lag2, k.poeng2, k.poeng1]]) {
        for (const s of lag) {
          const r = rader.get(s);
          if (!r) continue;
          r.poeng += egne;
          r.poengMot += andre;
          r.spilt++;
          r.forskjell += egne - andre;
          const utfall = egne > andre ? 'V' : egne < andre ? 'T' : 'U';
          r[{ V: 'vunnet', T: 'tapt', U: 'uavgjort' }[utfall]]++;
          r.form.push(utfall);
        }
      }
    }
  }
  return [...rader.values()].map((r) => ({
    ...r,
    snitt: r.spilt ? r.poeng / r.spilt : 0,
    prosent: r.spilt ? r.vunnet / r.spilt : 0,
  }));
}

function nivåer(turnering) {
  const { oppsett, runder } = turnering;
  if (oppsett.format === 'king') return kingNivå(runder);
  if (oppsett.format === 'box') return boxNivå(runder);
  if (erUtslag(oppsett.format)) {
    const perLag = utslagsNivå(oppsett, runder);
    return new Map(oppsett.lag.flatMap((par, i) => (perLag.has(i) ? par.map((s) => [s, perLag.get(i)]) : [])));
  }
  return null;
}

export function tabell(turnering) {
  const metode = turnering.oppsett.rangering ?? 'poeng';
  const nivå = nivåer(turnering);
  const rader = tell(turnering).map((r) => (nivå?.size ? { ...r, nivå: nivå.get(r.navn) ?? 1e6 } : r));
  const sortert = ranger(rader, metode);

  // En avgjørende Golden Match bestemmer de fire øverste plassene.
  const golden = turnering.oppsett.golden === 'avgjor' && turnering.runder.find((r) => r.golden)?.kamper[0];
  if (golden && harResultat(golden) && golden.poeng1 !== golden.poeng2) {
    const [vant, tapte] = golden.poeng1 > golden.poeng2 ? [golden.lag1, golden.lag2] : [golden.lag2, golden.lag1];
    const orden = sortert.map((r) => r.navn);
    const etterTabell = (lag) => [...lag].sort((a, b) => orden.indexOf(a) - orden.indexOf(b));
    const topp = [...etterTabell(vant), ...etterTabell(tapte)];
    return ranger(sortert.map((r) => ({ ...r, nivå: topp.includes(r.navn) ? topp.indexOf(r.navn) : 4 })), metode);
  }
  return sortert;
}

// Sorterer rader og gir plassnummer. Like rader deler plass.
export function ranger(rader, metode = 'poeng') {
  const sammenlign = sammenlignMed(metode);
  const sortert = [...rader].sort((a, b) => sammenlign(a, b) || a.navn.localeCompare(b.navn, 'nb'));
  sortert.forEach((r, i) => {
    r.plass = i > 0 && sammenlign(sortert[i - 1], r) === 0 ? sortert[i - 1].plass : i + 1;
  });
  return sortert;
}
