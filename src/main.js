import { el } from './ui/dom.js';
import { oppsettSide } from './ui/oppsettSide.js';
import { turneringSide, tabellSeksjon } from './ui/turneringSide.js';
import { hentOppsett, lagreOppsett, hentTurnering, lagreTurnering, slettTurnering } from './logic/lagring.js';
import { startTurnering, nesteRunde, kanStarte } from './logic/turnering.js';
import { settResultat, manglerResultat } from './logic/poeng.js';

const app = document.querySelector('#app');
let oppsett = hentOppsett();
let turnering = hentTurnering();
let visIndeks = turnering ? turnering.runder.length - 1 : 0;

function tegn({ fokus, melding } = {}) {
  const innhold = turnering
    ? turneringSide(turnering, visIndeks, { velgRunde, nesteRunde: lagNesteRunde, avslutt, settPoeng, hentKamp })
    : oppsettSide(oppsett, endre, start, melding);

  app.replaceChildren(
    el('header', { class: 'topp' },
      el('span', { class: 'ball', 'aria-hidden': 'true' }),
      el('h1', {}, 'Padel med gjengen')
    ),
    innhold
  );
  if (fokus) document.getElementById(fokus)?.focus();
}

function endre(nytt, valg = {}) {
  oppsett = nytt;
  lagreOppsett(oppsett);
  tegn(valg);
}

function settTurnering(ny, indeks) {
  turnering = ny;
  visIndeks = indeks;
  if (turnering) lagreTurnering(turnering);
  else slettTurnering();
  tegn();
  window.scrollTo({ top: 0 });
}

function start() {
  if (!kanStarte(oppsett)) return;
  settTurnering(startTurnering(oppsett), 0);
}

function lagNesteRunde() {
  const mangler = manglerResultat(turnering.runder.at(-1));
  if (mangler > 0) {
    const tekst = mangler === 1 ? '1 kamp mangler resultat.' : `${mangler} kamper mangler resultat.`;
    const mex = turnering.oppsett.format === 'mexicano' ? ' Neste runde settes opp etter tabellen, så det bør føres først.' : '';
    if (!confirm(`${tekst}${mex} Lage neste runde likevel?`)) return;
  }
  const ny = nesteRunde(turnering);
  settTurnering(ny, ny.runder.length - 1);
}

const hentKamp = (ri, ki) => turnering.runder[ri].kamper[ki];

// Kalles mens man skriver. Tegner bare tabellen på nytt, så feltet beholder fokus.
function settPoeng(ri, ki, lag, verdi) {
  turnering = settResultat(turnering, ri, ki, lag, verdi);
  lagreTurnering(turnering);
  document.getElementById('tabell')?.replaceWith(tabellSeksjon(turnering));
  return hentKamp(ri, ki);
}

function velgRunde(i) {
  visIndeks = i;
  tegn();
}

function avslutt() {
  if (!confirm('Avslutte turneringen? Rundene slettes, men spillerne og oppsettet beholdes.')) return;
  settTurnering(null, 0);
}

tegn();
