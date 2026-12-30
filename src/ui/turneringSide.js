// Spillsiden mens en turnering pågår, for den som styrer og for dem som følger med.
import { el } from './dom.js';
import { ikon } from './ikoner.js';
import { knapp } from './skall.js';
import { kampkort, kamprad } from './kampkort.js';
import { tabellKort, sirkel } from './tabeller.js';
import { klokke } from './klokke.js';
import { aktive, erFasteLag, erFriPoeng, erUtslag, formatInfo } from '../logic/oppsett.js';
import { forhåndsvisNeste, turneringStatus } from '../logic/turnering.js';
import { oppløsteRunder } from '../logic/erstatt.js';
import { omgangNavn, utslagsStatus } from '../logic/cup.js';

export function infolinje(turnering) {
  const o = turnering.oppsett;
  const deler = [
    formatInfo(o.format)?.navn,
    erFasteLag(o.format) ? `${o.lag.length} lag` : `${aktive(o).length} spillere`,
    `${o.baner} ${o.baner === 1 ? 'bane' : 'baner'}`,
    erFriPoeng(o) ? (o.poengtype === 'tid' ? 'på tid' : 'fri telling') : `${o.poeng} poeng`,
  ];
  return el('ul', { class: 'info-linje' }, deler.map((d) => el('li', {}, d)));
}

export function utslagKort(turnering) {
  if (!erUtslag(turnering.oppsett.format)) return null;
  const { lag } = turnering.oppsett;
  const { brett, grupper } = utslagsStatus(turnering.oppsett, oppløsteRunder(turnering));
  const lagNavn = (i) => (i == null ? 'Ikke klart' : lag[i].join(' & '));
  const boks = (m, tittel) => {
    const p = (l) => { if (!m.kamp || m.kamp.poeng1 == null) return ''; return m.kamp.li[0] === l ? m.kamp.poeng1 : m.kamp.poeng2 ?? ''; };
    return el('div', { class: 'brett-kamp' }, tittel && el('span', { class: 'liten' }, tittel),
      m.friplass
        ? el('div', { class: 'vant' }, el('span', {}, lagNavn(m.vinner)), el('small', {}, 'friplass'))
        : [m.a, m.b].map((l) => el('div', { class: l != null && l === m.vinner ? 'vant' : l == null ? 'uklar' : '' }, el('span', {}, lagNavn(l)), el('b', {}, l == null ? '' : p(l)))));
  };
  return [
    grupper && el('section', { class: 'kort' }, el('h2', {}, grupper.length > 1 ? 'Grupper' : 'Gruppespill'),
      el('div', { class: 'grupper' }, grupper.map((g, i) => el('table', { class: 'tabell' },
        el('thead', {}, el('tr', {}, el('th', {}, '#'), el('th', { class: 'navn' }, `Gruppe ${'ABCD'[i]}`), el('th', {}, 'K'), el('th', {}, '+/−'), el('th', {}, 'Poeng'))),
        el('tbody', {}, g.map((r) => el('tr', {}, el('td', {}, r.plass), el('td', { class: 'navn' }, r.navn), el('td', {}, r.spilt), el('td', {}, r.forskjell), el('td', { class: 'sterk' }, r.poeng)))))))),
    brett && el('section', { class: 'kort' }, el('h2', {}, 'Sluttspill'),
      el('div', { class: 'brett' }, brett.omganger.map((rad) => el('div', { class: 'brett-omgang' }, el('h3', {}, omgangNavn(rad.length)), rad.map((m) => boks(m)),
        rad.length === 1 && brett.bronse && boks(brett.bronse, 'Bronsefinale'))))),
  ];
}

function sitterOver(runde) {
  return runde.sitterOver.length > 0 && el('div', { class: 'sitter' }, el('span', {}, 'Sitter over'),
    runde.sitterOver.map((s) => el('span', { class: 'sitter-navn' }, sirkel(s, 'liten-sirkel'), s)));
}

export function rundevelger(runder, vis, velg) {
  return runder.length > 1 && el('nav', { class: 'runde-velger', 'aria-label': 'Velg runde' },
    runder.map((r, i) => el('button', { type: 'button', class: 'brikke', 'aria-pressed': String(i === vis), 'aria-label': r.golden ? 'Golden Match' : `Runde ${r.nr}`, onclick: () => velg(i) }, r.golden ? 'Golden' : r.nr)));
}

// Knappene under kampene. Tegnes på nytt ved hvert resultat.
export function rundeHandling(turnering, h) {
  const s = turneringStatus(turnering);
  const utslag = erUtslag(turnering.oppsett.format);
  const kort = (tittel, tekst, ...knapper) => el('section', { class: `rundeslutt ${tittel ? 'viktig' : ''}`, id: 'runde-handling' },
    tittel && el('h2', {}, tittel), tekst && el('p', {}, tekst), el('div', { class: 'knapperad' }, knapper));
  const avslutt = knapp('Avslutt og se resultatet', h.avslutt, { ikon: 'pokal', type: 'aksent stor' });
  const golden = (type) => s.kanGolden && knapp('Spill Golden Match', h.golden, { ikon: 'pokal', type: `${type} stor` });
  const neste = (tekst, type) => knapp(tekst, h.nesteRunde, { type: `${type} stor` });

  if (s.slutt) return kort(s.golden ? 'Golden Match er avgjort' : 'Alle kampene er spilt', 'Klar for seierspallen?', avslutt);
  if (s.uavgjort) return kort('Kampen må ha en vinner', 'Spill ett avgjørende poeng, og gi det til laget som vant.');
  if (s.golden) return kort('', 'Før resultatet i Golden Match for å avslutte.', knapp('Avslutt uten resultat', h.avslutt, { type: 'dempet stor' }));
  if (s.fullRotasjon) {
    return kort('Alle har nå spilt med alle!', 'Ønsker dere å avslutte turneringen eller starte en ny rotasjon?',
      golden('aksent') || avslutt, neste('Start ny rotasjon', 'dempet'), golden('aksent') && knapp('Avslutt', h.avslutt, { type: 'dempet stor' }));
  }
  if (s.planFerdig && !utslag) {
    return kort('Siste planlagte runde er ferdig', 'Dere kan avslutte nå, eller ta en runde til.', golden('aksent') || avslutt, neste('Spill én runde til', 'dempet'),
      golden('aksent') && knapp('Avslutt', h.avslutt, { type: 'dempet stor' }));
  }
  const info = s.mangler === 0 ? null : s.mangler === 1 ? '1 kamp mangler resultat.' : `${s.mangler} kamper mangler resultat.`;
  return kort('', info, neste('Neste runde', s.mangler === 0 ? 'aksent klar' : 'dempet'));
}

function nesteKamper(turnering) {
  const n = forhåndsvisNeste(turnering);
  if (!n) return null;
  return el('details', { class: 'kort neste' }, el('summary', {}, 'Neste runde'),
    el('ul', { class: 'kampliste' }, n.kamper.map((k) => kamprad(k))),
    n.sitterOver.length > 0 && el('p', { class: 'liten' }, `Sitter over: ${n.sitterOver.join(', ')}`));
}

// `valg`: { vis, kunLese, lyd, vibrasjon, kanAngre, status, delt }
export function turneringSide(turnering, valg, h) {
  const { oppsett, runder } = turnering;
  const { kunLese = false } = valg;
  const vis = Math.min(valg.vis, runder.length - 1);
  const runde = runder[vis];
  const erSiste = vis === runder.length - 1;

  const kamper = el('div', { class: 'kolonne' },
    kunLese && el('p', { class: 'se-banner', role: 'status' }, ikon('lås', 18), valg.status ?? 'Du følger turneringen. Siden oppdateres av seg selv.'),
    klokke(turnering, kunLese ? null : h.klokke, valg),
    el('div', { class: 'rundetopp' },
      el('h1', {}, turnering.navn || (runde.golden ? 'Golden Match' : `Runde ${runde.nr}`)),
      infolinje(turnering)),
    rundevelger(runder, vis, h.velgRunde),
    !kunLese && !erSiste && el('p', { class: 'liten' }, 'Retter du et resultat her, oppdateres tabellen. Rundene etterpå blir som de er.'),
    el('div', { class: 'kamper' }, runde.kamper.map((k, ki) =>
      kampkort(k, {
        runde, oppsett, sum: oppsett.poeng,
        h: kunLese ? null : {
          settPoeng: (lag, v) => h.settPoeng(vis, ki, lag, v),
          juster: (lag, n) => h.juster(vis, ki, lag, n),
          hent: () => h.hentKamp(vis, ki),
        },
      }))),
    sitterOver(runde),
    !erSiste
      ? knapp(`Gå til ${runder.at(-1).golden ? 'Golden Match' : `runde ${runder.length}`}`, () => h.velgRunde(runder.length - 1), { type: 'dempet stor' })
      : !kunLese && rundeHandling(turnering, h),
    !kunLese && el('div', { class: 'verktøy' },
      knapp('Angre', h.angre, { ikon: 'angre', type: 'dempet', disabled: !valg.kanAngre, id: 'angre' }),
      knapp('Bytt spiller', h.byttSpiller, { ikon: 'bytt', type: 'dempet' }),
      knapp('Del', h.del, { ikon: 'del', type: 'dempet' }),
      knapp('TV-visning', h.tv, { ikon: 'tv', type: 'dempet' })),
    !kunLese && el('p', { class: 'liten lagring', id: 'sky-status', role: 'status' }, valg.status),
    erSiste && nesteKamper(turnering));

  return el('main', { class: 'side todelt' }, kamper,
    el('div', { class: 'kolonne' },
      el('div', { id: 'tabellplass' }, tabellKort(turnering)),
      el('div', { id: 'utslagplass' }, utslagKort(turnering)),
      !kunLese && el('section', { class: 'avslutt' }, knapp('Avslutt turnering', h.avslutt, { ikon: 'flagg', type: 'fare-linje stor' }), el('p', { class: 'liten' }, valg.avsluttTekst))));
}
