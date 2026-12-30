// Historikk og samlet tabell over flere turneringer.
// Alle funksjonene tar turneringene i rekkefølge med den eldste først.
import { tabell } from './poeng.js';
import { lagTabell } from './fasteLag.js';
import { FORMATER, erFasteLag } from './oppsett.js';

const nøkkel = (navn) => navn.trim().toLowerCase();
const harResultat = (k) => k.poeng1 != null && k.poeng2 != null;

// De som vant turneringen (delt førsteplass gir flere). Tom hvis ingenting er spilt.
function vinnereAv(turnering) {
  const rader = erFasteLag(turnering.oppsett.format) ? lagTabell(turnering) : tabell(turnering);
  if (!rader.some((r) => r.spilt > 0)) return [];
  return rader.filter((r) => r.plass === 1);
}

export function samletTabell(turneringer) {
  const spillere = new Map();
  const rad = (navn) => {
    const k = nøkkel(navn);
    if (!spillere.has(k)) {
      spillere.set(k, { navn, turneringer: 0, seire: 0, kamper: 0, vunnet: 0, uavgjort: 0, tapt: 0, poeng: 0, mulige: 0 });
    }
    const r = spillere.get(k);
    r.navn = navn; // siste skrivemåte vinner
    return r;
  };

  for (const t of turneringer) {
    const total = t.oppsett.poeng;
    const spilteHer = new Set();
    for (const runde of t.runder) {
      for (const k of runde.kamper) {
        if (!harResultat(k)) continue;
        for (const [lag, egne, andre] of [[k.lag1, k.poeng1, k.poeng2], [k.lag2, k.poeng2, k.poeng1]]) {
          for (const navn of lag) {
            const r = rad(navn);
            r.kamper++;
            r.poeng += egne;
            r.mulige += total;
            if (egne > andre) r.vunnet++;
            else if (egne < andre) r.tapt++;
            else r.uavgjort++;
            spilteHer.add(nøkkel(navn));
          }
        }
      }
    }
    for (const k of spilteHer) spillere.get(k).turneringer++;
    for (const v of vinnereAv(t)) {
      for (const navn of v.spillere ?? [v.navn]) {
        if (spilteHer.has(nøkkel(navn))) spillere.get(nøkkel(navn)).seire++;
      }
    }
  }

  const rader = [...spillere.values()]
    .filter((r) => r.kamper > 0)
    .map((r) => ({ ...r, prosent: (100 * r.poeng) / r.mulige }));

  const sammenlign = (a, b) => b.prosent - a.prosent || b.seire - a.seire || b.kamper - a.kamper;
  rader.sort((a, b) => sammenlign(a, b) || a.navn.localeCompare(b.navn, 'nb'));
  rader.forEach((r, i) => {
    r.plass = i > 0 && sammenlign(rader[i - 1], r) === 0 ? rader[i - 1].plass : i + 1;
  });
  return rader;
}

export function oppsummer(turnering) {
  return {
    format: FORMATER.find((f) => f.id === turnering.oppsett.format)?.navn ?? turnering.oppsett.format,
    spillere: turnering.oppsett.spillere.length,
    runder: turnering.runder.length,
    vinnere: vinnereAv(turnering).map((r) => r.navn),
  };
}

// Navn fra historikken, de som har vært med på flest turneringer først.
export function kjenteSpillere(turneringer) {
  const antall = new Map();
  const navn = new Map();
  for (const t of turneringer) {
    for (const s of t.oppsett.spillere) {
      const k = nøkkel(s);
      antall.set(k, (antall.get(k) ?? 0) + 1);
      navn.set(k, s);
    }
  }
  return [...antall.keys()]
    .sort((a, b) => antall.get(b) - antall.get(a) || navn.get(a).localeCompare(navn.get(b), 'nb'))
    .map((k) => navn.get(k));
}
