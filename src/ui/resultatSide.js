// Resultatsiden: seierspall, utmerkelser, sluttabell og alle kampene. Brukes både rett etter turneringen og fra historikken.
import { el, roligBevegelse } from './dom.js';
import { ikon } from './ikoner.js';
import { knapp } from './skall.js';
import { kampkort, kamprad } from './kampkort.js';
import { sirkel, tabellKort } from './tabeller.js';
import { infolinje, utslagKort } from './turneringSide.js';
import { turneringsnavn } from './hjemSide.js';
import { datoTid } from './dato.js';
import { visTabell } from '../logic/turnering.js';
import { utmerkelser } from '../logic/utmerkelser.js';
import { alleKamper, erJevn } from '../logic/statistikk.js';
import { formaterVarighet, tidSiden } from '../logic/tid.js';

export const varighet = (x) => { const ms = tidSiden(x.turnering.startet, new Date(x.ferdig)); return ms != null && ms > 0 && ms < 864e5 ? formaterVarighet(ms) : null; };

export function seierspall(turnering, animer) {
  const rader = visTabell(turnering).filter((r) => r.spilt > 0);
  if (!rader.length) return null;
  const trinn = [2, 1, 3].map((p) => ({ p, hvem: rader.filter((r) => r.plass === p) })).filter((t) => t.hvem.length);
  return el('div', { class: `seierspall ${animer ? 'animer' : ''}` }, trinn.map(({ p, hvem }) => el('div', { class: `trinn t${p}` },
    el('div', { class: 'trinn-hvem' }, hvem.slice(0, 3).map((r) => el('div', {}, sirkel(r.navn, p === 1 ? 'stor-sirkel' : ''), el('strong', {}, r.navn))), el('span', { class: 'liten' }, `${hvem[0].poeng} poeng`)),
    el('div', { class: 'trinn-kloss' }, p))));
}

export function konfetti() {
  if (roligBevegelse()) return;
  const boks = el('div', { class: 'konfetti', 'aria-hidden': 'true' }, Array.from({ length: 42 }, (_, i) =>
    el('i', { style: `left:${Math.random() * 100}%;animation-delay:${(Math.random() * 0.9).toFixed(2)}s;animation-duration:${(2.2 + Math.random() * 1.6).toFixed(2)}s;--drift:${Math.round(Math.random() * 120 - 60)}px`, class: `k${i % 3}` })));
  document.body.append(boks);
  setTimeout(() => boks.remove(), 5000);
}

// `valg`: { ny, kunLese, lokal, venter, kanLeggesIGjeng, gjengnavn, rediger: turnering | null }
export function resultatSide(x, valg, h) {
  const t = valg.rediger ?? x.turnering;
  const rader = visTabell(t).filter((r) => r.spilt > 0);
  const vinnere = rader.filter((r) => r.plass === 1).map((r) => r.navn);
  const kamper = alleKamper([{ turnering: t }]);
  const pris = utmerkelser(t);
  const tid = varighet(x);
  const punkt = (v, n) => el('div', {}, el('dd', {}, v), el('dt', {}, n));

  return el('main', { class: 'side resultat' },
    !valg.kunLese && !valg.ny && el('a', { class: 'tilbake', href: '#/historikk' }, ikon('venstre', 18), 'Historikk'),
    el('section', { class: 'resultat-topp' },
      el('p', { class: 'resultat-når' }, datoTid(x.ferdig)),
      el('h1', {}, vinnere.length ? (vinnere.length === 1 ? `${vinnere[0]} vant!` : `${vinnere.join(' og ')} delte seieren`) : 'Ingen resultater'),
      el('p', {}, turneringsnavn(t)), seierspall(t, valg.ny)),
    valg.venter && el('p', { class: 'advarsel' }, ikon('frakoblet', 18), ' Lagret på denne enheten. Sendes til gjengen når du er på nett.'),
    valg.kanLeggesIGjeng && el('section', { class: 'kort rad-kort' }, el('p', {}, 'Turneringen ligger bare på denne enheten.'), knapp(`Lagre i ${valg.gjengnavn}`, h.leggIGjeng, { type: 'aksent' })),
    !valg.kunLese && !valg.rediger && el('div', { class: 'knapperad handlinger' },
      knapp('Del som bilde', h.delBilde, { ikon: 'bilde', type: 'aksent' }),
      knapp(valg.ny ? 'Spill igjen med samme spillere' : 'Kopier oppsettet', h.spillIgjen, { ikon: 'gjenta', type: 'dempet' }),
      valg.ny && knapp('Ny turnering', h.nyTurnering, { ikon: 'start', type: 'dempet' }),
      valg.ny && knapp('Til forsiden', () => h.gå('hjem'), { ikon: 'hjem', type: 'dempet' })),
    pris.length > 0 && !valg.rediger && el('section', { class: 'utmerkelser' }, el('h2', {}, 'Kveldens utmerkelser'),
      el('ul', {}, pris.map((p) => el('li', { class: `kort pris-${p.id}` }, el('h3', {}, p.tittel), el('strong', {}, p.hvem), el('b', {}, p.verdi), el('p', {}, p.humor), el('p', { class: 'liten' }, p.hvorfor))))),
    el('div', { class: 'todelt' },
      el('div', { class: 'kolonne' },
        el('div', { id: 'resultat-tabell' }, tabellKort(t, { tittel: 'Sluttabell', piler: false })), utslagKort(t),
        el('section', { class: 'kort' }, el('h2', {}, 'Om turneringen'), infolinje(t),
          el('dl', { class: 'tallrad' }, tid && punkt(tid, 'varighet'), punkt(kamper.length, 'kamper'), punkt(t.runder.length, 'runder'), punkt(kamper.reduce((s, k) => s + k.sum, 0), 'poeng spilt'), punkt(kamper.filter(erJevn).length, 'jevne kamper')))),
      el('section', { class: 'kort' }, el('div', { class: 'kort-topp' }, el('h2', {}, 'Alle kampene'), !valg.kunLese && !valg.rediger && el('button', { type: 'button', class: 'lenkeknapp', onclick: h.startRetting }, ikon('rediger', 16), 'Rett resultater')),
        valg.rediger && el('div', { class: 'rette-linje' }, el('p', {}, 'Rett poengene. Tabeller og statistikk regnes ut på nytt når du lagrer.'), el('div', { class: 'knapperad' }, knapp('Avbryt', h.avbrytRetting, { type: 'dempet' }), knapp('Lagre rettelsene', h.lagreRetting, { type: 'aksent' }))),
        t.runder.map((r, ri) => el('div', { class: 'runde-blokk' }, el('h3', {}, r.golden ? 'Golden Match' : `Runde ${r.nr}`),
          valg.rediger
            ? r.kamper.map((k, ki) => kampkort(k, { runde: r, oppsett: t.oppsett, h: { settPoeng: (l, v) => h.rett(ri, ki, l, v), juster: (l, n) => h.rettSteg(ri, ki, l, n), hent: () => h.hentRettet(ri, ki) } }))
            : el('ul', { class: 'kampliste' }, r.kamper.map((k) => kamprad(k, { runde: r, oppsett: t.oppsett }))),
          r.sitterOver.length > 0 && !valg.rediger && el('p', { class: 'liten' }, `Satt over: ${r.sitterOver.join(', ')}`))))),
    !valg.kunLese && !valg.rediger && el('div', { class: 'knapperad' },
      knapp('Gi nytt navn', h.giNavn, { ikon: 'rediger', type: 'dempet' }), knapp('Last ned til Excel', h.csv, { ikon: 'lastned', type: 'dempet' }), knapp('Slett turneringen', h.slett, { ikon: 'slett', type: 'fare-linje' })));
}
