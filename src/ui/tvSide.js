// Storskjerm: kampene til venstre, tabellen til høyre. Skal kunne leses fra andre siden av rommet.
import { el } from './dom.js';
import { knapp } from './skall.js';
import { kampkort } from './kampkort.js';
import { klokke } from './klokke.js';
import { tabellKort } from './tabeller.js';
import { qr } from './delingDialog.js';
import { utslagKort } from './turneringSide.js';

export function tvSide(turnering, { lenke, tilbake }) {
  const runde = turnering.runder.at(-1);
  return el('main', { class: 'tv' },
    el('div', { class: 'tv-venstre' }, klokke(turnering),
      el('div', { class: 'kamper' }, runde.kamper.map((k) => kampkort(k, { runde, oppsett: turnering.oppsett }))),
      runde.sitterOver.length > 0 && el('p', { class: 'tv-sitter' }, `Sitter over: ${runde.sitterOver.join(', ')}`)),
    el('div', { class: 'tv-høyre' }, tabellKort(turnering, { tittel: turnering.navn || 'Tabell' }), utslagKort(turnering),
      lenke && el('div', { class: 'tv-qr' }, qr(lenke), el('p', {}, 'Skann for å følge med på mobilen'))),
    el('div', { class: 'tv-knapper' },
      document.fullscreenEnabled && !document.fullscreenElement && knapp('Fullskjerm', () => document.documentElement.requestFullscreen().catch(() => {}), { ikon: 'fullskjerm', type: 'dempet' }),
      knapp('Lukk TV-visning', () => { if (document.fullscreenElement) document.exitFullscreen(); tilbake(); }, { ikon: 'lukk', type: 'dempet' })));
}
