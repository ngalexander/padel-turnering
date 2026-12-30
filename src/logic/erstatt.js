// Bytter ut en spiller midt i turneringen.
// Kamper som er ferdigspilt, beholder den som faktisk spilte. Den nye overtar plassen i resten.
import { aktive } from './oppsett.js';
import { navnNøkkel, ryddNavn } from './navn.js';

const harResultat = (k) => k.poeng1 != null && k.poeng2 != null;
const bytter = (ut, inn) => (s) => (s === ut ? inn : s);

export function erstattSpiller(turnering, ut, nyttNavn) {
  const o = turnering.oppsett;
  const innTekst = ryddNavn(nyttNavn);
  if (!innTekst) throw new Error('Skriv inn navnet på den som skal spille.');
  // Har spilleren vært med tidligere i kveld, brukes samme skrivemåte.
  const inn = o.spillere.find((s) => navnNøkkel(s) === navnNøkkel(innTekst)) ?? innTekst;
  if (aktive(o).includes(inn)) throw new Error(`${inn} er allerede med.`);
  if (!aktive(o).includes(ut)) throw new Error(`${ut} er ikke med.`);

  const b = bytter(ut, inn);
  const siste = turnering.runder.length - 1;
  let gjelderSiste = turnering.runder[siste].sitterOver.includes(ut);
  const runder = turnering.runder.map((r, i) => {
    if (i !== siste) return r;
    const kamper = r.kamper.map((k) => {
      if (harResultat(k) || ![...k.lag1, ...k.lag2].includes(ut)) return k;
      gjelderSiste = true;
      return { ...k, lag1: k.lag1.map(b), lag2: k.lag2.map(b) };
    });
    return { ...r, kamper, sitterOver: r.sitterOver.map(b) };
  });

  return {
    ...turnering,
    runder,
    plan: turnering.plan?.map((r) => ({
      kamper: r.kamper.map((k) => ({ ...k, lag1: k.lag1.map(b), lag2: k.lag2.map(b) })),
      sitterOver: r.sitterOver.map(b),
    })),
    oppsett: {
      ...o,
      spillere: o.spillere.includes(inn) ? o.spillere : [...o.spillere, inn],
      ute: [...(o.ute ?? []).filter((s) => s !== inn), ut],
      lag: (o.lag ?? []).map((par) => par.map(b)),
    },
    erstattet: [...(turnering.erstattet ?? []), { ut, inn, runde: gjelderSiste ? siste : siste + 1 }],
  };
}

// Rundene slik de ville sett ut med dagens spillere: den nye arver plassen til den gamle.
// Brukes til å fordele pauser og makkere, og til tabellen for faste lag.
export function oppløsteRunder(turnering) {
  const bytteliste = turnering.erstattet ?? [];
  if (bytteliste.length === 0) return turnering.runder;
  return turnering.runder.map((r, i) => {
    const nå = (navn) => bytteliste.reduce((s, e) => (i < e.runde && s === e.ut ? e.inn : s), navn);
    return {
      ...r,
      kamper: r.kamper.map((k) => ({ ...k, lag1: k.lag1.map(nå), lag2: k.lag2.map(nå) })),
      sitterOver: r.sitterOver.map(nå),
    };
  });
}
