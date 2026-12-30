import { el } from './dom.js';
import {
  FORMATER,
  leggTilSpillere,
  fjernSpiller,
  settBaner,
  settPoeng,
  settFormat,
  maksBaner,
  sitterOverPerRunde,
  feilIOppsett,
  erFasteLag,
  MIN_POENG,
  MAKS_POENG,
} from '../logic/oppsett.js';
import { kanStarte, KLARE_FORMATER } from '../logic/turnering.js';

const HURTIGPOENG = [16, 21, 24, 32];

const KOMMER = { mexicano: 'steg 5', 'lag-americano': 'steg 6', 'lag-mexicano': 'steg 6' };

function startTekst(oppsett, feil) {
  if (feil.length) return 'Rett opp det over først.';
  if (!KLARE_FORMATER.includes(oppsett.format)) return `Dette formatet kommer i ${KOMMER[oppsett.format]}. Velg Americano for å teste nå.`;
  return 'Klart!';
}

// Tegner oppsettsiden. `endre(nyttOppsett, { fokus })` kalles ved hver endring, `start()` når kampene skal lages.
export function oppsettSide(oppsett, endre, start, melding = '') {
  const n = oppsett.spillere.length;
  const feil = feilIOppsett(oppsett);

  // --- Spillere ---
  const navnFelt = el('input', {
    id: 'navn',
    type: 'text',
    placeholder: 'Navn, eller flere med komma',
    autocomplete: 'off',
    autocapitalize: 'words',
    enterkeyhint: 'done',
  });
  const leggTil = () => {
    const { oppsett: ny, avvist } = leggTilSpillere(oppsett, navnFelt.value);
    const tekst = avvist.length ? `${avvist.join(', ')} er allerede med.` : '';
    endre(ny, { fokus: 'navn', melding: tekst });
  };
  navnFelt.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); leggTil(); }
  });

  const spillerListe = n
    ? el('ul', { class: 'spillere' },
        oppsett.spillere.map((navn, i) =>
          el('li', { class: navn.length > 14 ? 'lang' : null },
            el('span', { class: 'nr' }, i + 1),
            el('span', { class: 'navn' }, navn),
            el('button', {
              class: 'fjern',
              type: 'button',
              'aria-label': `Fjern ${navn}`,
              onclick: () => endre(fjernSpiller(oppsett, navn)),
            }, '×')
          )
        ))
    : el('p', { class: 'tom' }, 'Ingen spillere ennå.');

  // --- Baner ---
  const brukte = Math.min(oppsett.baner, maksBaner(n));
  const sitter = sitterOverPerRunde(n, oppsett.baner);
  const baneInfo = n >= 4
    ? `${brukte * 4} spiller, ${sitter} sitter over hver runde.`
    : 'Hver bane trenger 4 spillere.';

  // --- Poeng ---
  const poengFelt = el('input', {
    id: 'poeng',
    type: 'number',
    inputmode: 'numeric',
    min: MIN_POENG,
    max: MAKS_POENG,
    value: oppsett.poeng,
    onchange: (e) => endre(settPoeng(oppsett, e.target.value)),
  });
  const eksempel = Math.ceil(oppsett.poeng * 0.6);

  return el('main', { class: 'innhold' },
    el('section', { class: 'kort' },
      el('div', { class: 'kort-topp' },
        el('h2', {}, 'Spillere'),
        el('span', { class: 'teller' }, `${n} ${n === 1 ? 'spiller' : 'spillere'}`)
      ),
      el('div', { class: 'rad' },
        navnFelt,
        el('button', { class: 'knapp', type: 'button', onclick: leggTil }, 'Legg til')
      ),
      melding && el('p', { class: 'melding', role: 'status' }, melding),
      spillerListe
    ),

    el('section', { class: 'kort' },
      el('h2', {}, 'Baner'),
      el('div', { class: 'teller-rad' },
        el('button', {
          class: 'rund', type: 'button', 'aria-label': 'Færre baner',
          disabled: oppsett.baner <= 1,
          onclick: () => endre(settBaner(oppsett, oppsett.baner - 1)),
        }, '−'),
        el('output', { class: 'stort-tall', 'aria-live': 'polite' }, oppsett.baner),
        el('button', {
          class: 'rund', type: 'button', 'aria-label': 'Flere baner',
          onclick: () => endre(settBaner(oppsett, oppsett.baner + 1)),
        }, '+')
      ),
      el('p', { class: 'liten' }, baneInfo)
    ),

    el('section', { class: 'kort' },
      el('h2', {}, 'Poeng per kamp'),
      el('div', { class: 'valg' },
        HURTIGPOENG.map((p) =>
          el('button', {
            type: 'button',
            class: p === oppsett.poeng ? 'brikke valgt' : 'brikke',
            'aria-pressed': String(p === oppsett.poeng),
            onclick: () => endre(settPoeng(oppsett, p)),
          }, p)
        ),
        el('label', { class: 'eget' }, 'Eget:', poengFelt)
      ),
      el('p', { class: 'liten' },
        `Får det ene laget ${eksempel}, får det andre automatisk ${oppsett.poeng - eksempel}.`)
    ),

    el('section', { class: 'kort' },
      el('h2', {}, 'Format'),
      el('div', { class: 'formater', role: 'radiogroup' },
        FORMATER.map((f) =>
          el('label', { class: f.id === oppsett.format ? 'format valgt' : 'format' },
            el('input', {
              type: 'radio',
              name: 'format',
              value: f.id,
              checked: f.id === oppsett.format,
              onchange: () => endre(settFormat(oppsett, f.id)),
            }),
            el('span', { class: 'format-navn' }, f.navn),
            el('span', { class: 'format-info' }, f.info)
          )
        )
      ),
      erFasteLag(oppsett.format) &&
        el('p', { class: 'liten' }, 'Du setter sammen parene når vi lager kampene.')
    ),

    el('section', { class: 'start' },
      feil.length > 0 && el('ul', { class: 'feil' }, feil.map((f) => el('li', {}, f))),
      el('button', {
        class: 'knapp stor', type: 'button',
        disabled: !kanStarte(oppsett),
        onclick: start,
      }, 'Lag kamper'),
      el('p', { class: 'liten midt' }, startTekst(oppsett, feil))
    )
  );
}
