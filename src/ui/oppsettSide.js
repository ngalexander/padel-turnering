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
  settLag,
  MIN_POENG,
  MAKS_POENG,
} from '../logic/oppsett.js';
import { kanStarte, KLARE_FORMATER } from '../logic/turnering.js';
import { trekkLag, byttSpillere, synkLag } from '../logic/fasteLag.js';

const HURTIGPOENG = [16, 21, 24, 32];

function startTekst(oppsett, feil) {
  if (feil.length) return 'Rett opp det over først.';
  if (!KLARE_FORMATER.includes(oppsett.format)) return 'Dette formatet er ikke klart ennå.';
  return 'Klart!';
}

// Spilleren som er trykket på for å bytte lag (huskes mellom hver tegning).
let valgtForBytte = null;

function lagSeksjon(oppsett, endre) {
  const lag = synkLag(oppsett.spillere, oppsett.lag);
  const iLag = new Set(lag.flat());
  const utenLag = oppsett.spillere.filter((s) => !iLag.has(s));
  if (valgtForBytte && !iLag.has(valgtForBytte)) valgtForBytte = null;

  const trykk = (navn) => {
    if (valgtForBytte === null) valgtForBytte = navn;
    else if (valgtForBytte === navn) valgtForBytte = null;
    else {
      const ny = byttSpillere(lag, valgtForBytte, navn);
      valgtForBytte = ny === lag ? navn : null; // samme lag: velg den nye i stedet
      return endre(settLag(oppsett, ny));
    }
    endre(oppsett);
  };

  return el('section', { class: 'kort' },
    el('div', { class: 'kort-topp' },
      el('h2', {}, 'Lag'),
      el('span', { class: 'teller' }, `${lag.length} lag`)
    ),
    el('button', {
      class: 'knapp', type: 'button',
      disabled: oppsett.spillere.length < 2,
      onclick: () => { valgtForBytte = null; endre(settLag(oppsett, trekkLag(oppsett.spillere))); },
    }, 'Trekk tilfeldige lag'),
    lag.length > 0 && el('p', { class: 'liten' },
      valgtForBytte
        ? `Trykk på spilleren som skal bytte plass med ${valgtForBytte}.`
        : 'Trykk på to spillere på ulike lag for å bytte dem.'),
    lag.length > 0 && el('ol', { class: 'lagliste' },
      lag.map((par) =>
        el('li', {},
          par.map((navn) =>
            el('button', {
              type: 'button',
              class: navn === valgtForBytte ? 'lagspiller valgt' : 'lagspiller',
              'aria-pressed': String(navn === valgtForBytte),
              onclick: () => trykk(navn),
            }, navn)
          )
        )
      )
    ),
    utenLag.length > 0 && el('p', { class: 'melding' }, `Uten lag: ${utenLag.join(', ')}`)
  );
}

// Tegner oppsettsiden. `endre(nyttOppsett, { fokus })` kalles ved hver endring, `start()` når kampene skal lages.
// `ekstra`: { gjengKort: element eller null, kjente: navn fra gjengens historikk }
export function oppsettSide(oppsett, endre, start, melding = '', ekstra = {}) {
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

  const med = new Set(oppsett.spillere.map((s) => s.toLowerCase()));
  const forslag = (ekstra.kjente ?? []).filter((s) => !med.has(s.toLowerCase()));

  return el('main', { class: 'innhold' },
    ekstra.gjengKort,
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
      forslag.length > 0 && el('div', { class: 'forslag' },
        el('span', { class: 'liten' }, 'Fra gjengen:'),
        forslag.map((navn) =>
          el('button', {
            type: 'button', class: 'brikke liten-brikke',
            'aria-label': `Legg til ${navn}`,
            onclick: () => endre(leggTilSpillere(oppsett, navn).oppsett),
          }, `+ ${navn}`))),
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
    ),

    erFasteLag(oppsett.format) && lagSeksjon(oppsett, endre),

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
