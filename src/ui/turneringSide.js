import { el } from './dom.js';
import { FORMATER } from '../logic/oppsett.js';

const lagNavn = (lag) => el('div', { class: 'lag' }, el('span', {}, lag[0]), el('span', {}, lag[1]));

function kampKort(kamp) {
  return el('article', { class: 'kamp' },
    el('div', { class: 'bane-merke' }, `Bane ${kamp.bane}`),
    el('div', { class: 'motstandere' },
      lagNavn(kamp.lag1),
      el('span', { class: 'mot' }, 'mot'),
      lagNavn(kamp.lag2)
    )
  );
}

// `handlinger`: { velgRunde(indeks), nesteRunde(), avslutt() }
export function turneringSide(turnering, visIndeks, handlinger) {
  const { oppsett, runder } = turnering;
  const runde = runder[visIndeks];
  const erSiste = visIndeks === runder.length - 1;
  const format = FORMATER.find((f) => f.id === oppsett.format)?.navn ?? oppsett.format;

  return el('main', { class: 'innhold' },
    el('p', { class: 'info-linje' },
      `${format} · ${oppsett.spillere.length} spillere · ${oppsett.baner} ${oppsett.baner === 1 ? 'bane' : 'baner'} · ${oppsett.poeng} poeng`),

    runder.length > 1 && el('nav', { class: 'runde-velger', 'aria-label': 'Velg runde' },
      runder.map((r, i) =>
        el('button', {
          type: 'button',
          class: i === visIndeks ? 'brikke valgt' : 'brikke',
          'aria-current': i === visIndeks ? 'true' : null,
          onclick: () => handlinger.velgRunde(i),
        }, r.nr)
      )
    ),

    el('section', { class: 'kort' },
      el('div', { class: 'kort-topp' },
        el('h2', {}, `Runde ${runde.nr}`),
        !erSiste && el('span', { class: 'teller' }, 'Tidligere runde')
      ),
      el('div', { class: 'kamper' }, runde.kamper.map(kampKort)),
      runde.sitterOver.length > 0 &&
        el('p', { class: 'sitter' },
          el('strong', {}, 'Sitter over: '),
          runde.sitterOver.join(', '))
    ),

    el('section', { class: 'start' },
      erSiste
        ? el('button', { class: 'knapp stor', type: 'button', onclick: handlinger.nesteRunde }, 'Neste runde')
        : el('button', {
            class: 'knapp stor', type: 'button',
            onclick: () => handlinger.velgRunde(runder.length - 1),
          }, `Gå til runde ${runder.length}`),
      el('button', { class: 'knapp-lenke', type: 'button', onclick: handlinger.avslutt }, 'Avslutt turnering')
    )
  );
}
