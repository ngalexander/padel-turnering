import { el } from './dom.js';
import { lenkeRad } from './lenker.js';
import { samletTabell, oppsummer } from '../logic/historikk.js';
import { formaterVarighet, tidSiden } from '../logic/tid.js';

const dato = (iso) =>
  new Date(iso).toLocaleDateString('nb-NO', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

// `g`: { gjeng, historikk, laster, feil, arbeider, lenke }
// `h`: { lagGjeng(navn), visGjeng(), glemGjeng() }
export function gjengKort(g, h) {
  if (!g.gjeng) {
    const felt = el('input', {
      id: 'gjengnavn', type: 'text', placeholder: 'Navn, f.eks. Torsdagsgjengen', autocomplete: 'off', maxlength: 60,
    });
    const lag = () => { if (felt.value.trim()) h.lagGjeng(felt.value.trim()); };
    felt.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); lag(); } });
    return el('section', { class: 'kort gjeng-kort' },
      el('h2', {}, 'Gjengen'),
      el('p', { class: 'liten' },
        'Lag en gjeng, så lagres turneringene når dere avslutter, og dere får en samlet tabell over flere kvelder.'),
      el('div', { class: 'rad' },
        felt,
        el('button', { class: 'knapp', type: 'button', disabled: g.arbeider, onclick: lag }, g.arbeider ? 'Lager …' : 'Lag gjeng')),
      g.feil && el('p', { class: 'melding' }, g.feil),
      el('p', { class: 'liten' }, 'Har du fått en gjeng-lenke? Åpne den, så kobles denne enheten til.'));
  }

  const antall = g.historikk?.length ?? 0;
  return el('section', { class: 'kort gjeng-kort' },
    el('div', { class: 'kort-topp' },
      el('h2', {}, g.gjeng.navn),
      el('span', { class: 'teller' }, g.laster ? 'Henter …' : `${antall} ${antall === 1 ? 'turnering' : 'turneringer'}`)),
    el('button', { class: 'knapp', type: 'button', onclick: h.visGjeng }, 'Historikk og samlet tabell'),
    g.feil && el('p', { class: 'melding' }, g.feil),
    el('details', { class: 'styrelenke' },
      el('summary', {}, 'Gjeng-lenke'),
      el('p', { class: 'liten' }, 'Alle med lenken ser historikken og kan lagre turneringer i den. Del den med gjengen.'),
      lenkeRad(g.lenke, 'Gjeng-lenke'),
      el('button', { class: 'knapp-lenke', type: 'button', onclick: h.glemGjeng }, 'Koble denne enheten fra gjengen')));
}

function samletTabellSeksjon(historikk) {
  const rader = samletTabell(historikk.map((h) => h.turnering));
  if (rader.length === 0) {
    return el('section', { class: 'kort' },
      el('h2', {}, 'Samlet tabell'),
      el('p', { class: 'liten' }, 'Tabellen fylles ut når dere har avsluttet en turnering med resultater.'));
  }
  return el('section', { class: 'kort' },
    el('h2', {}, 'Samlet tabell'),
    el('table', { class: 'tabell' },
      el('thead', {},
        el('tr', {},
          el('th', { scope: 'col', class: 'tall' }, '#'),
          el('th', { scope: 'col' }, 'Spiller'),
          el('th', { scope: 'col', class: 'tall', title: 'Turneringer spilt' }, 'T'),
          el('th', { scope: 'col', class: 'tall', title: 'Turneringer vunnet' }, 'Seire'),
          el('th', { scope: 'col', class: 'tall', title: 'Kamper spilt' }, 'K'),
          el('th', { scope: 'col', class: 'tall', title: 'Andel av mulige poeng' }, 'Poeng-%'))),
      el('tbody', {},
        rader.map((r) =>
          el('tr', { class: r.plass === 1 ? 'leder' : null },
            el('td', { class: 'tall dempet' }, r.plass),
            el('td', { class: 'navn' }, r.navn),
            el('td', { class: 'tall' }, r.turneringer),
            el('td', { class: 'tall' }, r.seire),
            el('td', { class: 'tall dempet' }, r.kamper),
            el('td', { class: 'tall sterk' }, `${r.prosent.toFixed(1).replace('.', ',')} %`))))),
    el('p', { class: 'liten' },
      'Poeng-% er hvor stor del av de mulige poengene spilleren vant, så kvelder med ulike poeng kan sammenlignes. Seire = turneringer vunnet.'));
}

// `h`: { tilbake(), visTurnering(indeks) }
export function gjengSide(g, h) {
  const nyesteFørst = (g.historikk ?? []).map((t, i) => ({ ...t, indeks: i })).reverse();
  return el('main', { class: 'innhold' },
    el('button', { class: 'tilbake', type: 'button', onclick: h.tilbake }, '← Til oppsettet'),
    el('h2', { class: 'side-tittel' }, g.gjeng.navn),
    g.feil && el('p', { class: 'melding' }, g.feil),
    g.laster && !g.historikk && el('p', { class: 'liten' }, 'Henter historikken …'),
    g.historikk && samletTabellSeksjon(g.historikk),
    g.historikk && el('section', { class: 'kort' },
      el('h2', {}, 'Turneringer'),
      nyesteFørst.length === 0
        ? el('p', { class: 'liten' }, 'Ingen ennå. Når dere trykker «Avslutt turnering», havner den her.')
        : el('ul', { class: 'historikk' },
            nyesteFørst.map((t) => {
              const o = oppsummer(t.turnering);
              const ms = tidSiden(t.turnering.startet, new Date(t.ferdig));
              const varighet = ms != null && ms > 0 ? ` · ${formaterVarighet(ms)}` : '';
              return el('li', {},
                el('button', { type: 'button', class: 'historikk-rad', onclick: () => h.visTurnering(t.indeks) },
                  el('span', { class: 'historikk-dato' }, dato(t.ferdig)),
                  el('span', { class: 'historikk-info' }, `${o.format} · ${o.spillere} spillere · ${o.runder} ${o.runder === 1 ? 'runde' : 'runder'}${varighet}`),
                  o.vinnere.length > 0 && el('span', { class: 'historikk-vinner' }, `Vinner: ${o.vinnere.join(', ')}`)));
            }))));
}

export function historikkBanner(ferdig) {
  return [el('strong', {}, 'Ferdig turnering. '), dato(ferdig)];
}
