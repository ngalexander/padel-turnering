import { el } from './dom.js';
import { knapp, segment, tomSide } from './skall.js';
import { plassmerke, pst, tabellKort, tall } from './tabeller.js';
import { samletTabell } from '../logic/historikk.js';
import { filtrer, sesongliste } from '../logic/statistikk.js';
import { FORMATER } from '../logic/oppsett.js';
import { utslagKort } from './turneringSide.js';

export function periodevalg(sesonger) {
  return [{ id: 'alle', navn: 'Alle turneringer' }, { id: 'maned', navn: 'Denne måneden' }, { id: '30', navn: 'Siste 30 dager' }, { id: 'ar', navn: 'Dette året' },
    ...sesongliste(sesonger).map((s, i) => ({ id: `sesong:${i}`, navn: s.navn })).reverse()];
}

export function filterlinje(filter, innst, endre, { format = true } = {}) {
  const valg = (navn, liste, valgt, felt) => el('label', { class: 'filter' }, el('span', { class: 'skjult' }, navn),
    el('select', { id: `filter-${felt}`, onchange: (e) => endre({ ...filter, [felt]: e.target.value }) }, liste.map((v) => el('option', { value: v.id, selected: v.id === valgt }, v.navn))));
  return el('div', { class: 'filterlinje' }, valg('Periode', periodevalg(innst.sesonger), filter.periode, 'periode'),
    format && valg('Format', [{ id: 'alle', navn: 'Alle formater' }, ...FORMATER], filter.format, 'format'));
}

let sorter = null;
const KOL = [
  { id: 'liga', kort: 'Liga', navn: 'Ligapoeng', v: (r) => r.liga, liga: true },
  { id: 'seire', kort: 'Seire', navn: 'Turneringsseire', v: (r) => r.seire },
  { id: 'turneringer', kort: 'Turn.', navn: 'Turneringer spilt', v: (r) => r.turneringer },
  { id: 'kamper', kort: 'K', navn: 'Kamper spilt', v: (r) => r.kamper, ekstra: true },
  { id: 'vunnet', kort: 'V', navn: 'Kamper vunnet', v: (r) => r.vunnet, ekstra: true },
  { id: 'seiersprosent', kort: 'Seier', navn: 'Seiersprosent', v: (r) => r.seiersprosent, vis: (r) => pst(r.seiersprosent), ekstra: true },
  { id: 'snittplass', kort: 'Snittpl.', navn: 'Plassering i snitt', v: (r) => -(r.snittplass ?? 99), vis: (r) => (r.snittplass ? tall(r.snittplass) : '–'), ekstra: true },
  { id: 'prosent', kort: 'Andel', navn: 'Andel av poengene i egne kamper', v: (r) => r.prosent, vis: (r) => `${tall(r.prosent)} %` },
  { id: 'poeng', kort: 'Poeng', navn: 'Poeng til sammen', v: (r) => r.poeng, ekstra: true },
];

export function samletKort(historikk, a, h) {
  const { liga } = a.innst;
  let rader = samletTabell(historikk.map((x) => x.turnering), { ligapoeng: liga.på ? liga.poeng : null });
  const kolonner = KOL.filter((k) => !k.liga || liga.på);
  const kol = kolonner.find((k) => k.id === sorter);
  if (kol) rader = [...rader].sort((x, y) => kol.v(y) - kol.v(x) || x.plass - y.plass);
  const sett = (id) => { sorter = id; h.tegn(); };
  return el('section', { class: `kort tabellkort ${a.utvidet ? 'utvidet' : ''}` },
    el('div', { class: 'kort-topp' }, el('h2', {}, 'Sammenlagt'), el('button', { type: 'button', class: 'lenkeknapp bare-smal', 'aria-expanded': String(a.utvidet), onclick: h.utvid }, a.utvidet ? 'Vis mindre' : 'Vis alt')),
    rader.length === 0 ? el('p', {}, 'Ingen turneringer i denne perioden.') : el('div', { class: 'rull' }, el('table', { class: 'tabell' },
      el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, el('button', { type: 'button', class: sorter ? '' : 'valgt', onclick: () => sett(null) }, '#')), el('th', { scope: 'col', class: 'navn' }, 'Spiller'),
        kolonner.map((k) => el('th', { scope: 'col', class: k.ekstra ? 'ekstra' : null }, el('button', { type: 'button', title: k.navn, class: sorter === k.id ? 'valgt' : '', onclick: () => sett(k.id) }, k.kort))))),
      el('tbody', {}, rader.map((r) => el('tr', {}, el('td', { class: 'plass-celle' }, plassmerke(r.plass)), el('td', { class: 'navn' }, r.navn),
        kolonner.map((k) => el('td', { class: `${k.ekstra ? 'ekstra' : ''} ${k.id === (liga.på ? 'liga' : 'prosent') ? 'sterk' : ''}` }, k.vis ? k.vis(r) : k.v(r)))))))),
    el('details', { class: 'forklaring' }, el('summary', {}, 'Slik rangeres dere'),
      el('p', {}, liga.på ? `Plasseringen i hver turnering gir ligapoeng: ${liga.poeng.join(', ')}. Likt avgjøres på turneringsseire, så poengandel.`
        : 'Andel er hvor mange prosent av poengene i egne kamper spilleren har tatt. Da kan kvelder med ulik poengsum sammenlignes. Likt avgjøres på turneringsseire, så antall kamper.'),
      el('p', {}, 'Med faste lag får begge på laget plasseringen.')));
}

export function tabellSide(a, h) {
  const live = a.turnering;
  const vis = live && a.tabellvalg !== 'samlet' ? 'live' : 'samlet';
  const hode = [el('h1', {}, 'Tabell'), live && segment([{ id: 'live', navn: 'Nå' }, { id: 'samlet', navn: 'Sammenlagt' }], vis, h.velgTabell, 'Hvilken tabell')];
  if (vis === 'live') return el('main', { class: 'side' }, hode, tabellKort(live), utslagKort(live));
  if (a.historikk.length === 0) return el('main', { class: 'side smal' }, hode, tomSide('Ingen ferdige turneringer', a.laster ? 'Henter historikken …' : 'Sammenlagttabellen fylles ut når dere avslutter den første turneringen.', !live && knapp('Start ny turnering', h.nyTurnering, { type: 'aksent' })));
  return el('main', { class: 'side' }, hode, filterlinje(a.filter, a.innst, h.settFilter),
    samletKort(filtrer(a.historikk, a.filter, a.innst.sesonger), a, h),
    el('div', { class: 'knapperad' }, knapp('Liga og sesonger', h.liga, { ikon: 'innstillinger', type: 'dempet' })));
}
