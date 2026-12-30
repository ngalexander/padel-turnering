// Klokken øverst på spillsiden. Tallene oppdateres av tikk(), uten at siden tegnes på nytt.
import { el } from './dom.js';
import { ikon } from './ikoner.js';
import { STANDARD_TID } from '../logic/oppsett.js';
import { antallRunder } from '../logic/turnering.js';
import { formaterKlokke, klokkeStatus, klokkeslett, minutterPerKamp, tidSiden, MIN } from '../logic/tid.js';

export function klokke(turnering, h = null, valg = {}) {
  const { klokke: k, oppsett, runder } = turnering;
  if (!turnering.startet) return null;
  const golden = runder.at(-1).golden;
  const nr = runder.filter((r) => !r.golden).length;
  const planlagt = oppsett.tid ? Math.max(nr, antallRunder(oppsett)) : null;
  const status = k && klokkeStatus(k);
  const kn = (i, navn, onclick, pressed) => el('button', { type: 'button', class: 'klokkeknapp', 'aria-label': navn, title: navn, onclick, 'aria-pressed': pressed }, ikon(i, 20));

  return el('section', { class: 'klokke', 'aria-label': 'Tid' },
    el('div', { class: 'klokke-hoved' },
      el('div', {},
        el('div', { class: 'klokke-runde' }, golden ? 'Golden Match' : planlagt ? `Runde ${nr} av ${planlagt}` : `Runde ${nr}`),
        el('div', { class: 'klokke-merke', 'data-k': 'merke' }, ' ')),
      k && el('div', { class: 'nedtelling', 'data-k': 'igjen', role: 'timer' }, '0:00')),
    k && el('div', { class: 'fremdrift', role: 'progressbar', 'aria-label': 'Fremdrift i runden', 'aria-valuemin': 0, 'aria-valuemax': 100 }, el('div', { 'data-k': 'strek' })),
    h && k && el('div', { class: 'klokke-knapper' },
      status.venter > 0
        ? el('button', { type: 'button', class: 'klokkeknapp bred', onclick: h.startNå }, ikon('start', 18), 'Start nå')
        : status.går
          ? el('button', { type: 'button', class: 'klokkeknapp bred', onclick: h.pause }, ikon('pause', 18), 'Pause')
          : el('button', { type: 'button', class: 'klokkeknapp bred', onclick: h.fortsett }, ikon('start', 18), 'Fortsett'),
      el('button', { type: 'button', class: 'klokkeknapp bred', onclick: h.merTid }, ikon('mertid', 18), '+2 min'),
      kn(valg.lyd ? 'lyd' : 'lydløs', valg.lyd ? 'Lydsignal er på' : 'Lydsignal er av', h.byttLyd, String(valg.lyd)),
      'vibrate' in navigator && kn(valg.vibrasjon ? 'vibrer' : 'ikkevibrer', valg.vibrasjon ? 'Vibrasjon er på' : 'Vibrasjon er av', h.byttVibrasjon, String(valg.vibrasjon))),
    el('dl', { class: 'klokke-info' },
      el('div', {}, el('dt', {}, 'Spilletid'), el('dd', { 'data-k': 'total' })),
      oppsett.tid && el('div', {}, el('dt', {}, 'Igjen av banetiden'), el('dd', { 'data-k': 'bane' })),
      oppsett.tid && el('div', {}, el('dt', {}, 'Ferdig omtrent'), el('dd', { 'data-k': 'slutt' }))));
}

export function tikk(turnering, nå = new Date()) {
  if (!turnering) return null;
  const sett = (id, tekst) => { for (const n of document.querySelectorAll(`[data-k="${id}"]`)) if (n.textContent !== tekst) n.textContent = tekst; };
  const total = tidSiden(turnering.startet, nå) ?? 0;
  sett('total', formaterKlokke(total));
  const s = turnering.klokke && klokkeStatus(turnering.klokke, nå);
  if (s) {
    sett('igjen', formaterKlokke(Math.ceil((s.venter || s.igjen) / 1000) * 1000));
    const første = turnering.runder.length === 1;
    sett('merke', s.venter ? (første ? 'Oppvarming, starter om' : 'Pause, neste runde om') : s.ferdig ? 'Tiden er ute' : s.går ? 'igjen av runden' : 'Klokken står');
    for (const n of document.querySelectorAll('[data-k="strek"]')) {
      n.style.transform = `scaleX(${s.andel})`;
      n.parentElement.setAttribute('aria-valuenow', Math.round(s.andel * 100));
    }
    for (const n of document.querySelectorAll('.klokke')) n.dataset.tilstand = s.venter ? 'venter' : s.ferdig ? 'ute' : s.igjen <= MIN && s.går ? 'snart' : '';
  }
  if (turnering.oppsett.tid) {
    const tid = { ...STANDARD_TID, ...turnering.oppsett.tid };
    const igjen = tid.bane * MIN - total;
    sett('bane', igjen >= 0 ? formaterKlokke(igjen) : `${formaterKlokke(-igjen)} over`);
    const nr = turnering.runder.filter((r) => !r.golden).length;
    const rest = Math.max(0, antallRunder(turnering.oppsett) - nr);
    const perRunde = turnering.oppsett.poengtype === 'tid' && s ? turnering.klokke.varighet : minutterPerKamp(turnering.oppsett) * MIN;
    const denne = s ? s.venter + Math.max(0, perRunde - s.brukt) : 0;
    sett('slutt', klokkeslett(nå.getTime() + denne + rest * (perRunde + tid.pause * MIN)));
  }
  return s;
}
