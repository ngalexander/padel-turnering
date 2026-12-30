// Turneringsoppsett: spillere, baner, poeng, format, tid og rangering.
// Alle funksjoner returnerer et nytt oppsett og endrer aldri det gamle.
import { synkLag } from './fasteLag.js';
import { kjentSkrivemåte, navnNøkkel, ryddNavn } from './navn.js';

// faste: faste makkerpar. golden: kan ha Golden Match til slutt. utslag: antall runder følger av formatet.
export const FORMATER = [
  { id: 'americano', navn: 'Americano', faste: false, golden: true, info: 'Ny makker hver runde.',
    regler: ['Dere får ny makker hver runde, og målet er at alle spiller med alle.', 'Poengene laget tar, går til begge spillerne.', 'De som sitter over, går på rundgang.', 'Flest poeng (eller best snitt) vinner.'] },
  { id: 'mexicano', navn: 'Mexicano', faste: false, golden: true, info: 'Kampene settes opp etter tabellen.',
    regler: ['Første runde er tilfeldig.', 'Deretter spiller nummer 1 og 4 mot nummer 2 og 3 på bane 1, nummer 5 og 8 mot 6 og 7 på bane 2, og så videre.', 'Kampene blir jevnere utover kvelden, fordi like gode spillere møtes.'] },
  { id: 'lag-americano', navn: 'Lag-Americano', faste: true, info: 'Faste par, nye motstandere hver runde.',
    regler: ['Dere har samme makker hele turneringen.', 'Alle lag møter hverandre før noen møtes på nytt.'] },
  { id: 'lag-mexicano', navn: 'Lag-Mexicano', faste: true, info: 'Faste par, kampene settes opp etter tabellen.',
    regler: ['Dere har samme makker hele turneringen.', 'Etter første runde møter lag 1 lag 2, lag 3 møter lag 4, og så videre etter tabellen.'] },
  { id: 'king', navn: 'King of the Court', faste: false, info: 'Vinn og rykk opp en bane, tap og rykk ned.',
    regler: ['Vinnerne rykker opp én bane, og taperne rykker ned én bane etter hver runde.', 'Bane 1 er toppen. Vinner du der, blir du stående.', 'Makkerne byttes hver gang fire nye møtes på en bane.', 'Den som vinner på bane 1 i siste runde, ligger øverst. Poengene skiller spillere på samme nivå.', 'Ved uavgjort blir spillerne på banen de står på.'] },
  { id: 'box', navn: 'Beat the Box', faste: false, info: 'Fire på hver bane spiller tre kamper med ulike makkere.',
    regler: ['Fire spillere utgjør en boks på én bane.', 'Dere spiller tre kamper, slik at alle får være makker med alle i boksen.', 'Så rangeres boksen: Den beste rykker opp en bane, og den siste rykker ned.', 'Rangeringen følger banen du står på, og deretter poengene i boksen.', 'Antall spillere må gå opp i fire.'] },
  { id: 'cup', navn: 'Cup', faste: true, utslag: true, info: 'Faste lag. Taper du, er du ute.',
    regler: ['Faste lag trekkes inn i et cupoppsett.', 'Vinneren går videre, og taperen er ute.', 'Går ikke antall lag opp, står noen lag over første omgang.', 'Bronsefinale er valgfritt.', 'En cupkamp må ha en vinner. Står det likt, spiller dere ett avgjørende poeng.'] },
  { id: 'gruppespill', navn: 'Gruppespill og sluttspill', faste: true, utslag: true, info: 'Grupper først, så går de beste til sluttspill.',
    regler: ['Alle lag i en gruppe møter hverandre.', 'Med 4 lag spilles én gruppe, og de to beste møtes i finalen. Med 5 lag går fire til semifinale.', 'Med 6–11 lag blir det to grupper, og med 12 eller flere blir det fire. De to beste i hver gruppe går videre.', 'Sluttspillet er cup, med valgfri bronsefinale.'] },
  { id: 'tilfeldig', navn: 'Tilfeldig makker', faste: false, golden: true, info: 'Nye lag trekkes hver runde.',
    regler: ['Lagene trekkes tilfeldig hver runde.', 'Trekningen unngår makkere du allerede har hatt, så langt det går.', 'Motstanderne er helt tilfeldige.'] },
  { id: 'egendefinert', navn: 'Egendefinert kamp', faste: false, info: 'Velg selv hvem som spiller, og hvordan dere teller.',
    regler: ['Dere setter sammen lagene selv før hver runde.', 'Poengsystemet er fast sum, tid eller fri telling, for eksempel gem eller sett.', 'Resultatene teller i tabellen og statistikken på samme måte som ellers.'] },
];

export const RANGERINGER = [
  { id: 'poeng', navn: 'Totale poeng', info: 'Flest poeng til sammen. Likt antall poeng avgjøres på seire, så poengdifferanse.' },
  { id: 'snitt', navn: 'Snittpoeng per kamp', info: 'Rettferdig når noen har spilt flere kamper enn andre. Likt snitt avgjøres på seiersprosent, så poengdifferanse.' },
  { id: 'seier', navn: 'Seiersprosent', info: 'Hvor stor del av kampene du har vunnet. Likt avgjøres på snittpoeng, så poengdifferanse.' },
  { id: 'differanse', navn: 'Poengdifferanse', info: 'Poeng for minus poeng mot. Likt avgjøres på seire, så poeng.' },
];

export const POENGTYPER = [
  { id: 'sum', navn: 'Poeng', info: 'Kampen er ferdig når summen er nådd.' },
  { id: 'tid', navn: 'Tid', info: 'Spill til klokken ringer, og før begge lagenes poeng.' },
  { id: 'fri', navn: 'Fri telling', info: 'Før begge lagenes tall selv, for eksempel gem.' },
];

export const MIN_POENG = 1;
export const MAKS_POENG = 99;
export const STANDARD_TID = { bane: 90, oppvarming: 5, pause: 1 };

export function nyttOppsett() {
  return {
    spillere: [], baner: 1, poeng: 24, format: 'americano', lag: [],
    poengtype: 'sum', tid: { ...STANDARD_TID }, runder: null, rangering: null, golden: null, bronse: true, navn: '',
  };
}

export const formatInfo = (id) => FORMATER.find((f) => f.id === id);
export const erFasteLag = (format) => Boolean(formatInfo(format)?.faste);
export const erUtslag = (format) => Boolean(formatInfo(format)?.utslag);
export const erFriPoeng = (oppsett) => oppsett.poengtype === 'tid' || oppsett.poengtype === 'fri';

// Spillerne som er med akkurat nå (noen kan ha blitt byttet ut underveis).
export function aktive(oppsett) {
  const ute = new Set(oppsett.ute ?? []);
  return ute.size ? oppsett.spillere.filter((s) => !ute.has(s)) : oppsett.spillere;
}

export function leggTilSpillere(oppsett, tekst, kjente = []) {
  const spillere = [...oppsett.spillere];
  const avvist = [];
  for (const rått of String(tekst).split(/[,;\n]/)) {
    const navn = kjentSkrivemåte(rått, kjente);
    if (!navn) continue;
    if (spillere.some((s) => navnNøkkel(s) === navnNøkkel(navn))) avvist.push(navn);
    else spillere.push(navn);
  }
  return { oppsett: { ...oppsett, spillere, lag: synkLag(spillere, oppsett.lag) }, avvist };
}

export function fjernSpiller(oppsett, navn) {
  const spillere = oppsett.spillere.filter((s) => s !== navn);
  return { ...oppsett, spillere, lag: synkLag(spillere, oppsett.lag) };
}

// Gir samme oppsett tilbake hvis det nye navnet er tomt eller opptatt.
export function endreNavn(oppsett, gammelt, nytt) {
  const navn = ryddNavn(nytt);
  if (!navn || oppsett.spillere.some((s) => s !== gammelt && navnNøkkel(s) === navnNøkkel(navn))) return oppsett;
  const bytt = (s) => (s === gammelt ? navn : s);
  return { ...oppsett, spillere: oppsett.spillere.map(bytt), lag: (oppsett.lag ?? []).map((p) => p.map(bytt)) };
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

export function settPoengtype(oppsett, type) {
  return POENGTYPER.some((p) => p.id === type) ? { ...oppsett, poengtype: type } : oppsett;
}

const GRENSER = { bane: [10, 600], oppvarming: [0, 60], pause: [0, 30] };
export function settTid(oppsett, felt, verdi) {
  const tall = Math.round(Number(verdi));
  if (!GRENSER[felt] || !Number.isFinite(tall)) return oppsett;
  const [min, maks] = GRENSER[felt];
  return { ...oppsett, tid: { ...STANDARD_TID, ...oppsett.tid, [felt]: Math.min(maks, Math.max(min, tall)) } };
}

// null = la appen regne ut antallet fra tiden.
export function settRunder(oppsett, runder) {
  if (runder == null) return { ...oppsett, runder: null };
  const tall = Math.floor(Number(runder));
  return Number.isFinite(tall) ? { ...oppsett, runder: Math.min(60, Math.max(1, tall)) } : oppsett;
}

export function sitterOverPerRunde(antallSpillere, baner) {
  const brukteBaner = Math.min(baner, Math.floor(antallSpillere / 4));
  return antallSpillere - brukteBaner * 4;
}

// Snitt når spillerne kan ende med ulikt antall kamper, ellers totale poeng.
export function anbefaltRangering(oppsett) {
  if (oppsett.format === 'egendefinert') return 'snitt';
  return sitterOverPerRunde(aktive(oppsett).length, oppsett.baner) > 0 ? 'snitt' : 'poeng';
}

export function feilIOppsett(oppsett) {
  const feil = [];
  const n = aktive(oppsett).length;
  const { format } = oppsett;

  if (n < 4) feil.push('Legg inn minst 4 spillere.');
  if (n >= 4 && oppsett.baner > maksBaner(n)) {
    const m = maksBaner(n);
    feil.push(`${n} spillere holder bare til ${m} ${m === 1 ? 'bane' : 'baner'}.`);
  }
  if (erFasteLag(format) && n % 2 !== 0) feil.push('Med faste lag må antall spillere gå opp i to.');
  if (format === 'box' && n >= 4) {
    if (n % 4 !== 0) feil.push('I Beat the Box må antall spillere gå opp i fire.');
    else if (oppsett.baner < n / 4) feil.push(`${n} spillere trenger ${n / 4} baner i Beat the Box.`);
  }
  if (format === 'gruppespill' && n >= 4 && n < 8) feil.push('Gruppespill trenger minst 4 lag, altså 8 spillere.');
  return feil;
}
