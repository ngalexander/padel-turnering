import { el } from './ui/dom.js';
import { oppsettSide } from './ui/oppsettSide.js';
import { hentOppsett, lagreOppsett } from './logic/lagring.js';

const app = document.querySelector('#app');
let oppsett = hentOppsett();

function tegn({ fokus, melding } = {}) {
  app.replaceChildren(
    el('header', { class: 'topp' },
      el('span', { class: 'ball', 'aria-hidden': 'true' }),
      el('h1', {}, 'Padel med gjengen')
    ),
    oppsettSide(oppsett, endre, melding)
  );
  if (fokus) document.getElementById(fokus)?.focus();
}

function endre(nytt, valg = {}) {
  oppsett = nytt;
  lagreOppsett(oppsett);
  tegn(valg);
}

tegn();
