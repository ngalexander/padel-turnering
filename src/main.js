import { el } from './ui/dom.js';
import { oppsettSide } from './ui/oppsettSide.js';
import { turneringSide } from './ui/turneringSide.js';
import { hentOppsett, lagreOppsett, hentTurnering, lagreTurnering, slettTurnering } from './logic/lagring.js';
import { startTurnering, nesteRunde, kanStarte } from './logic/turnering.js';

const app = document.querySelector('#app');
let oppsett = hentOppsett();
let turnering = hentTurnering();
let visIndeks = turnering ? turnering.runder.length - 1 : 0;

function tegn({ fokus, melding } = {}) {
  const innhold = turnering
    ? turneringSide(turnering, visIndeks, { velgRunde, nesteRunde: lagNesteRunde, avslutt })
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
  const ny = nesteRunde(turnering);
  settTurnering(ny, ny.runder.length - 1);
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
