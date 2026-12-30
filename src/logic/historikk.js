// Historikk og samlet tabell over flere turneringer.
// Alle funksjonene tar turneringene i rekkefølge med den eldste først.
import { visTabell } from './turnering.js';
import { harResultat } from './poeng.js';
import { formatInfo } from './oppsett.js';
import { navnNøkkel as nøkkel } from './navn.js';

// Sluttabellen uten dem som aldri fikk spilt. Tom hvis ingenting er spilt.
const plasserte = (turnering) => visTabell(turnering).filter((r) => r.spilt > 0);
const vinnereAv = (turnering) => plasserte(turnering).filter((r) => r.plass === 1);

const SORTERING = {
  andel: ['prosent', 'seire', 'kamper'],
  liga: ['liga', 'seire', 'prosent', 'kamper'],
};

// `ligapoeng`: poeng for 1., 2., 3. plass …, eller null når gjengen ikke bruker det.
export function samletTabell(turneringer, { ligapoeng = null } = {}) {
  const spillere = new Map();
  const rad = (navn) => {
    const k = nøkkel(navn);
    if (!spillere.has(k)) {
      spillere.set(k, {
        navn, turneringer: 0, seire: 0, kamper: 0, vunnet: 0, uavgjort: 0, tapt: 0, poeng: 0, mulige: 0,
        liga: 0, plassSum: 0, plassert: 0, pall: 0, andreplasser: 0, sisteplasser: 0,
      });
    }
    const r = spillere.get(k);
    r.navn = navn; // siste skrivemåte vinner
    return r;
  };

  for (const t of turneringer) {
    const spilteHer = new Set();
    for (const runde of t.runder) {
      for (const k of runde.kamper) {
        if (!harResultat(k)) continue;
        for (const [lag, egne, andre] of [[k.lag1, k.poeng1, k.poeng2], [k.lag2, k.poeng2, k.poeng1]]) {
          for (const navn of lag) {
            const r = rad(navn);
            r.kamper++;
            r.poeng += egne;
            r.mulige += egne + andre;
            if (egne > andre) r.vunnet++;
            else if (egne < andre) r.tapt++;
            else r.uavgjort++;
            spilteHer.add(nøkkel(navn));
          }
        }
      }
    }
    for (const k of spilteHer) spillere.get(k).turneringer++;

    const tabell = plasserte(t);
    const sistePlass = tabell.at(-1)?.plass;
    for (const v of tabell) {
      for (const navn of v.spillere ?? [v.navn]) {
        if (!spilteHer.has(nøkkel(navn))) continue;
        const r = spillere.get(nøkkel(navn));
        r.plassSum += v.plass;
        r.plassert++;
        if (v.plass === 1) r.seire++;
        if (v.plass === 2) r.andreplasser++;
        if (v.plass <= 3) r.pall++;
        if (v.plass === sistePlass && v.plass > 1) r.sisteplasser++;
        r.liga += ligapoeng?.[v.plass - 1] ?? 0;
      }
    }
  }

  const rader = [...spillere.values()]
    .filter((r) => r.kamper > 0)
    .map((r) => ({
      ...r,
      prosent: r.mulige ? (100 * r.poeng) / r.mulige : 0,
      seiersprosent: (100 * r.vunnet) / r.kamper,
      snittplass: r.plassert ? r.plassSum / r.plassert : null,
    }));

  const felt = SORTERING[ligapoeng ? 'liga' : 'andel'];
  const sammenlign = (a, b) => felt.reduce((d, f) => d || b[f] - a[f], 0);
  rader.sort((a, b) => sammenlign(a, b) || a.navn.localeCompare(b.navn, 'nb'));
  rader.forEach((r, i) => {
    r.plass = i > 0 && sammenlign(rader[i - 1], r) === 0 ? rader[i - 1].plass : i + 1;
  });
  return rader;
}

export function oppsummer(turnering) {
  return {
    format: formatInfo(turnering.oppsett.format)?.navn ?? turnering.oppsett.format,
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
