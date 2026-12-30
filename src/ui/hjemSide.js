import { el } from './dom.js';
import { ikon } from './ikoner.js';
import { knapp } from './skall.js';
import { plassmerke, pst, sirkel, tall } from './tabeller.js';
import { kortDato, månedsnavn } from './dato.js';
import { samletTabell } from '../logic/historikk.js';
import { alleKamper, filtrer, rekorder } from '../logic/statistikk.js';
import { visTabell, antallRunder } from '../logic/turnering.js';
import { formatInfo } from '../logic/oppsett.js';

export const turneringsnavn = (t) => t.navn || `${formatInfo(t.oppsett.format)?.navn ?? 'Turnering'}`;

function pågående(t, h) {
  const rader = visTabell(t).filter((r) => r.spilt > 0);
  const nr = t.runder.filter((r) => !r.golden).length;
  return el('section', { class: 'pågående' },
    el('div', {}, el('h2', {}, turneringsnavn(t)),
      el('p', {}, `Runde ${nr}${t.oppsett.tid ? ` av ${Math.max(nr, antallRunder(t.oppsett))}` : ''}${rader[0] ? `. ${rader[0].navn} leder.` : '. Ingen resultater ennå.'}`)),
    knapp('Fortsett turneringen', () => h.gå('spill'), { ikon: 'start', type: 'aksent stor' }));
}

function gjengSeksjon(a, h) {
  if (!a.skyPå) return null;
  if (!a.gjeng) {
    const felt = el('input', { id: 'gjengnavn', type: 'text', placeholder: 'F.eks. Torsdagsgjengen', autocomplete: 'off', maxlength: 60, 'aria-label': 'Navn på gjengen' });
    const lag = () => { if (felt.value.trim()) h.lagGjeng(felt.value.trim()); };
    felt.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); lag(); } });
    return el('section', { class: 'kort' }, el('h2', {}, 'Lag en gjeng'),
      el('p', {}, 'Da samles turneringene på ett sted, og alle i gjengen ser den samme tabellen. Dere trenger ingen konto.'),
      el('div', { class: 'rad' }, felt, knapp(a.arbeider ? 'Lager …' : 'Lag gjeng', lag, { disabled: a.arbeider })),
      el('p', { class: 'liten' }, 'Har du fått en gjenglenke? Åpne den, så kobles denne enheten til.'));
  }
  return el('section', { class: 'kort rad-kort' }, el('div', {}, el('h2', {}, 'Få med flere'), el('p', { class: 'liten' }, 'Alle med gjenglenken ser historikken og kan lagre turneringer.')),
    knapp('Vis QR-kode', h.visGjengLenke, { ikon: 'qr', type: 'dempet' }));
}

export function hjemSide(a, h) {
  const hist = a.historikk;
  const start = [
    knapp('Start ny turnering', h.nyTurnering, { ikon: 'start', type: a.turnering ? 'dempet stor' : 'aksent stor' }),
    !a.turnering && a.kanStarteSist && knapp('Samme oppsett som sist', h.startSomSist, { ikon: 'gjenta', type: 'dempet stor' }),
  ];
  const topp = el('div', { class: 'hjem-topp' },
    el('h1', {}, a.gjeng?.navn ?? 'Klar for padel?'),
    a.turnering && pågående(a.turnering, h), start);

  if (hist.length === 0) {
    return el('main', { class: 'side smal' }, topp, a.laster && el('p', { class: 'liten' }, 'Henter historikken …'),
      !a.laster && !a.turnering && el('p', { class: 'intro' }, 'Skriv inn hvem som spiller, så settes kampene opp. Vinnere, tabeller og rekorder dukker opp her etter første turnering.'),
      a.feil && el('p', { class: 'advarsel' }, a.feil), gjengSeksjon(a, h));
  }

  const siste = hist.at(-1);
  const pall = visTabell(siste.turnering).filter((r) => r.spilt > 0 && r.plass <= 3);
  const vinnere = pall.filter((r) => r.plass === 1);
  const liga = a.innst.liga.på ? a.innst.liga.poeng : null;
  const samlet = samletTabell(hist.map((x) => x.turnering), { ligapoeng: liga });
  const nå = new Date();
  const iMåned = filtrer(hist, { periode: 'maned' });
  const måned = samletTabell(iMåned.map((x) => x.turnering), { ligapoeng: a.innst.liga.poeng })[0];
  const { fame } = rekorder(hist);

  return el('main', { class: 'side todelt' },
    el('div', { class: 'kolonne' }, topp,
      el('button', { type: 'button', class: 'kort siste-vinner', onclick: () => h.gå(`historikk/${siste.id}`) },
        el('div', { class: 'kort-topp' }, el('h2', {}, vinnere.length > 1 ? 'Siste vinnere' : 'Siste vinner'), el('span', { class: 'liten' }, kortDato(siste.ferdig))),
        vinnere.length > 0 && el('p', { class: 'vinnernavn' }, ikon('pokal', 26), vinnere.map((r) => r.navn).join(', ')),
        el('ol', { class: 'pall-liste' }, pall.map((r) => el('li', {}, plassmerke(r.plass), el('span', {}, r.navn), el('b', {}, `${r.poeng} poeng`)))),
        el('span', { class: 'liten' }, turneringsnavn(siste.turnering), ikon('høyre', 16))),
      hist.length > 1 && el('section', { class: 'kort' }, el('h2', {}, 'Siste turneringer'),
        el('ul', { class: 'liste' }, hist.slice(-4, -1).reverse().map((x) => el('li', {}, turneringsrad(x, h)))))),
    el('div', { class: 'kolonne' },
      el('section', { class: 'kort' }, el('div', { class: 'kort-topp' }, el('h2', {}, 'Topp tre sammenlagt'), el('button', { type: 'button', class: 'lenkeknapp', onclick: h.visSammenlagt }, 'Se tabellen')),
        el('ol', { class: 'pall-liste' }, samlet.slice(0, 3).map((r) => el('li', {}, plassmerke(r.plass), el('span', {}, r.navn), el('b', {}, liga ? `${r.liga} poeng` : `${tall(r.prosent)} %`)))),
        !liga && el('p', { class: 'liten' }, 'Andel av alle poeng i egne kamper.')),
      måned && el('section', { class: 'kort rad-kort' }, sirkel(måned.navn, 'stor-sirkel'),
        el('div', {}, el('h2', {}, `Månedens spiller i ${månedsnavn(nå)}`), el('p', { class: 'stort-navn' }, måned.navn),
          el('p', { class: 'liten' }, `${måned.liga} ligapoeng på ${måned.turneringer} ${måned.turneringer === 1 ? 'turnering' : 'turneringer'}, ${pst(måned.seiersprosent)} av kampene vunnet.`))),
      el('dl', { class: 'tallrad' }, el('div', {}, el('dd', {}, hist.length), el('dt', {}, hist.length === 1 ? 'turnering' : 'turneringer')), el('div', {}, el('dd', {}, alleKamper(hist).length), el('dt', {}, 'kamper spilt'))),
      el('section', { class: 'kort' }, el('div', { class: 'kort-topp' }, el('h2', {}, 'Gjengens rekorder'), el('button', { type: 'button', class: 'lenkeknapp', onclick: h.visRekorder }, 'Se alle')),
        el('ul', { class: 'liste rekordliste' }, fame.filter((r) => ['Største seier', 'Lengste seiersrekke', 'Flest turneringsseire'].includes(r.tittel)).map((r) => el('li', {}, el('div', {}, el('span', { class: 'liten' }, r.tittel), el('strong', {}, r.hvem)), el('b', {}, r.verdi))))),
      gjengSeksjon(a, h)));
}

export function turneringsrad(x, h) {
  const t = x.turnering;
  const pall = visTabell(t).filter((r) => r.spilt > 0 && r.plass <= 3);
  const vinnere = pall.filter((r) => r.plass === 1).map((r) => r.navn).join(', ');
  return el('button', { type: 'button', class: 'listerad', onclick: () => h.gå(`historikk/${x.id}`) },
    el('span', {}, el('strong', {}, turneringsnavn(t)), el('span', { class: 'liten' }, kortDato(x.ferdig))),
    vinnere && el('span', { class: 'rad-vinner' }, ikon('pokal', 16), vinnere), ikon('høyre', 18));
}
