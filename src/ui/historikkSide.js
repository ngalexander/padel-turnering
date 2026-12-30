import { el } from './dom.js';
import { ikon } from './ikoner.js';
import { knapp, tomSide } from './skall.js';
import { plassmerke } from './tabeller.js';
import { filterlinje } from './tabellSide.js';
import { turneringsnavn } from './hjemSide.js';
import { varighet } from './resultatSide.js';
import { datoTid } from './dato.js';
import { filtrer } from '../logic/statistikk.js';
import { visTabell } from '../logic/turnering.js';
import { formatInfo } from '../logic/oppsett.js';
import { navnNøkkel } from '../logic/navn.js';

let søk = '';

const treffer = (x) => navnNøkkel([turneringsnavn(x.turnering), formatInfo(x.turnering.oppsett.format)?.navn, datoTid(x.ferdig), ...x.turnering.oppsett.spillere].join(' ')).includes(navnNøkkel(søk));

function kort(x, a, h) {
  const t = x.turnering;
  const pall = visTabell(t).filter((r) => r.spilt > 0 && r.plass <= 3).slice(0, 4);
  const n = t.oppsett.spillere.length;
  return el('li', {}, el('button', { type: 'button', class: 'kort turneringskort', onclick: () => h.gå(`historikk/${x.id}`) },
    el('div', { class: 'kort-topp' }, el('h2', {}, turneringsnavn(t)), x.venter ? el('span', { class: 'merkelapp' }, 'Venter på nett') : a.gjeng && x.lokal && el('span', { class: 'merkelapp' }, 'Bare her')),
    el('p', { class: 'liten' }, datoTid(x.ferdig)),
    el('ol', { class: 'pall-liste' }, pall.map((r) => el('li', {}, plassmerke(r.plass), el('span', {}, r.navn), el('b', {}, r.poeng)))),
    el('ul', { class: 'info-linje' }, [t.navn && formatInfo(t.oppsett.format)?.navn, `${n} spillere`, `${t.oppsett.baner} ${t.oppsett.baner === 1 ? 'bane' : 'baner'}`, varighet(x)].filter(Boolean).map((i) => el('li', {}, i)))));
}

export function historikkSide(a, h) {
  if (a.historikk.length === 0) {
    return el('main', { class: 'side smal' }, el('h1', {}, 'Historikk'), a.feil && el('p', { class: 'advarsel' }, a.feil),
      tomSide('Ingen turneringer ennå', a.laster ? 'Henter historikken …' : 'Når dere avslutter en turnering, havner den her med alle resultatene.', !a.turnering && knapp('Start ny turnering', h.nyTurnering, { type: 'aksent' })));
  }
  const liste = el('ul', { class: 'turneringsliste' });
  const tegnListe = () => {
    const treff = filtrer(a.historikk, a.filter, a.innst.sesonger).filter(treffer).reverse();
    liste.replaceChildren(...(treff.length ? treff.map((x) => kort(x, a, h)) : [el('li', { class: 'kort' }, 'Ingen turneringer passer med søket.')]));
  };
  tegnListe();
  const løse = a.gjeng ? a.historikk.filter((x) => x.lokal && !x.venter && !x.gjeng).length : 0;
  return el('main', { class: 'side' }, el('h1', {}, 'Historikk'), a.feil && el('p', { class: 'advarsel' }, a.feil),
    løse > 0 && el('section', { class: 'kort rad-kort' }, el('p', {}, løse === 1 ? 'Én turnering ligger bare på denne enheten.' : `${løse} turneringer ligger bare på denne enheten.`), knapp(`Lagre i ${a.gjeng.navn}`, h.leggAlleIGjeng, { type: 'aksent' })),
    el('label', { class: 'søk' }, ikon('søk'), el('span', { class: 'skjult' }, 'Søk'), el('input', { type: 'search', value: søk, placeholder: 'Søk på navn, spiller eller dato', oninput: (e) => { søk = e.target.value; tegnListe(); } })),
    filterlinje(a.filter, a.innst, h.settFilter), liste);
}
