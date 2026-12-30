// Tabellen for én turnering, med medaljer, piler og myk flytting når rekkefølgen endrer seg.
import { el, roligBevegelse } from './dom.js';
import { ikon } from './ikoner.js';
import { initialer } from '../logic/navn.js';
import { RANGERINGER, erFasteLag } from '../logic/oppsett.js';
import { plassendring, visTabell } from '../logic/turnering.js';

export const tall = (n, d = 1) => (Number.isInteger(n) ? String(n) : n.toFixed(d).replace('.', ','));
export const medTegn = (n) => (n > 0 ? `+${tall(n)}` : n < 0 ? `−${tall(-n)}` : '0');
export const pst = (n) => `${Math.round(n)} %`;

export const sirkel = (navn, klasse = '') => el('span', { class: `sirkel ${klasse}`, 'aria-hidden': 'true' }, initialer(navn));
export const plassmerke = (plass, vis = true) => el('span', { class: `plass ${vis && plass <= 3 ? `medalje m${plass}` : ''}` }, plass);
const UTFALL = { V: 'Vunnet', U: 'Uavgjort', T: 'Tapt' };
export const form = (liste) => el('span', { class: 'form' }, liste.map((u) => el('abbr', { class: `f${u}`, title: UTFALL[u] }, u)));

const KOLONNER = [
  { id: 'spilt', kort: 'K', navn: 'Kamper spilt', v: (r) => r.spilt },
  { id: 'vunnet', kort: 'V', navn: 'Vunnet', v: (r) => r.vunnet, ekstra: true },
  { id: 'uavgjort', kort: 'U', navn: 'Uavgjort', v: (r) => r.uavgjort, ekstra: true },
  { id: 'tapt', kort: 'T', navn: 'Tapt', v: (r) => r.tapt, ekstra: true },
  { id: 'prosent', kort: 'Seier', navn: 'Seiersprosent', v: (r) => r.prosent, vis: (r) => pst(100 * r.prosent), ekstra: true, metode: 'seier' },
  { id: 'poengMot', kort: 'Mot', navn: 'Poeng mot', v: (r) => r.poengMot, ekstra: true },
  { id: 'forskjell', kort: '+/−', navn: 'Poengdifferanse', v: (r) => r.forskjell, vis: (r) => medTegn(r.forskjell), metode: 'differanse' },
  { id: 'snitt', kort: 'Snitt', navn: 'Poeng i snitt per kamp', v: (r) => r.snitt, vis: (r) => tall(r.snitt), metode: 'snitt' },
  { id: 'poeng', kort: 'Poeng', navn: 'Poeng for, totalt', v: (r) => r.poeng, metode: 'poeng' },
];

// Hva brukeren har valgt å se. Huskes mens siden er åpen.
const visning = { utvidet: false, sorter: null };

export function rangeringsforklaring(oppsett) {
  const metode = RANGERINGER.find((r) => r.id === (oppsett.rangering ?? 'poeng'));
  const f = {
    king: 'Banen du sist spilte på, teller mest, og vinnerne ligger over taperne. Deretter: ',
    box: 'Boksen du står i, teller mest, og så poengene i boksen. Deretter: ',
    cup: 'Hvor langt laget kom i cupen, teller mest. Deretter: ',
    gruppespill: 'Hvor langt laget kom, teller mest. Deretter: ',
  }[oppsett.format] ?? '';
  const golden = oppsett.golden === 'avgjor' ? ' Golden Match avgjør de fire øverste plassene.' : '';
  return `${f}${metode.navn}. ${metode.info}${golden} Den som sitter over, får ingen poeng for runden.`;
}

export function tabellKort(turnering, { id = 'live-tabell', tittel = 'Tabell', piler = true, alt = false } = {}) {
  const tegn = () => {
    const faste = erFasteLag(turnering.oppsett.format);
    let rader = visTabell(turnering);
    const noenSpilt = rader.some((r) => r.spilt > 0);
    const endring = piler ? plassendring(turnering) : new Map();
    const kol = KOLONNER.find((k) => k.id === visning.sorter);
    if (kol) rader = [...rader].sort((a, b) => kol.v(b) - kol.v(a) || a.plass - b.plass);
    const utvidet = visning.utvidet || alt;
    const metode = turnering.oppsett.rangering ?? 'poeng';

    const pil = (r) => {
      const d = endring.get(r.navn) ?? 0;
      return d === 0 ? null : el('span', { class: `pil ${d > 0 ? 'opp' : 'ned'}`, title: `${d > 0 ? 'Opp' : 'Ned'} ${Math.abs(d)}` }, ikon(d > 0 ? 'opp' : 'ned', 14), Math.abs(d));
    };
    const bytt = (v) => { Object.assign(visning, v); const før = plasser(node); node.replaceWith((node = tegn())); flytt(node, før); };

    const ny = el('section', { class: `kort tabellkort ${utvidet ? 'utvidet' : ''}`, id },
      el('div', { class: 'kort-topp' }, el('h2', {}, tittel),
        el('button', { type: 'button', class: 'lenkeknapp bare-smal', 'aria-expanded': String(utvidet), onclick: () => bytt({ utvidet: !visning.utvidet }) }, utvidet ? 'Vis mindre' : 'Vis alt')),
      !noenSpilt && el('p', { class: 'liten' }, 'Tabellen fylles ut når dere fører poeng.'),
      el('div', { class: 'rull' }, el('table', { class: 'tabell' },
        el('thead', {}, el('tr', {},
          el('th', { scope: 'col' }, el('button', { type: 'button', class: visning.sorter ? '' : 'valgt', onclick: () => bytt({ sorter: null }), title: 'Sorter etter plassering' }, '#')),
          el('th', { scope: 'col', class: 'navn' }, faste ? 'Lag' : 'Spiller'),
          KOLONNER.map((k) => el('th', { scope: 'col', class: k.ekstra ? 'ekstra' : null, 'aria-sort': visning.sorter === k.id ? 'descending' : null },
            el('button', { type: 'button', class: visning.sorter === k.id ? 'valgt' : '', title: `${k.navn}. Trykk for å sortere.`, onclick: () => bytt({ sorter: k.id }) }, k.kort))),
          el('th', { scope: 'col', class: 'ekstra' }, 'Form'))),
        el('tbody', {}, rader.map((r) => el('tr', { 'data-rad': r.navn },
          el('td', { class: 'plass-celle' }, plassmerke(r.plass, noenSpilt), pil(r)),
          el('td', { class: 'navn' }, r.navn),
          KOLONNER.map((k) => el('td', { class: `${k.ekstra ? 'ekstra' : ''} ${k.metode === metode ? 'sterk' : ''}` }, k.vis ? k.vis(r) : k.v(r))),
          el('td', { class: 'ekstra' }, form(r.form.slice(-5)))))))),
      el('details', { class: 'forklaring' }, el('summary', {}, 'Slik rangeres dere'),
        el('p', {}, rangeringsforklaring(turnering.oppsett)),
        el('p', {}, 'K er kamper spilt. Trykk på en kolonne for å sortere etter den.')));
    return ny;
  };
  let node = tegn();
  return node;
}

// FLIP: husk hvor radene var, og gli dem til den nye plassen.
export const plasser = (rot) => new Map([...rot.querySelectorAll('tr[data-rad]')].map((n) => [n.dataset.rad, n.getBoundingClientRect().top - rot.getBoundingClientRect().top]));
export function flytt(rot, før) {
  if (roligBevegelse() || !før.size) return;
  const nå = plasser(rot);
  for (const n of rot.querySelectorAll('tr[data-rad]')) {
    const d = (før.get(n.dataset.rad) ?? nå.get(n.dataset.rad)) - nå.get(n.dataset.rad);
    if (Math.abs(d) < 2) continue;
    n.classList.add(d > 0 ? 'klatrer' : 'faller');
    n.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 480, easing: 'cubic-bezier(.2,.8,.2,1)' })
      .finished.then(() => setTimeout(() => n.classList.remove('klatrer', 'faller'), 500), () => {});
  }
}
