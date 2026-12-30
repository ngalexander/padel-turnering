// Rammen rundt sidene: logo, navigasjon, dialoger og beskjeder.
import { el, svg } from './dom.js';
import { ikon } from './ikoner.js';

export const FANER = [
  { id: 'hjem', navn: 'Hjem' },
  { id: 'spill', navn: 'Spill' },
  { id: 'tabell', navn: 'Tabell' },
  { id: 'statistikk', navn: 'Statistikk' },
  { id: 'historikk', navn: 'Historikk' },
];

// Padelracket med hull, og ballen ved siden av.
export function logo(størrelse = 32) {
  const hull = [[-4, -4], [0, -5.2], [4, -4], [-5, 0], [-1.7, -1], [1.7, -1], [5, 0], [-3, 3.2], [0, 3], [3, 3.2]];
  return svg('svg', { viewBox: '0 0 40 40', width: størrelse, height: størrelse, class: 'logo', 'aria-hidden': 'true' },
    svg('g', { transform: 'rotate(38 17 17)' },
      svg('path', { d: 'M17 3c6.4 0 10.6 4.4 10.6 10.2 0 5-3 8.300-6.600 10.800l-1.600 2.200V36a2.400 2.400 0 0 1-4.800 0V26.200L13 24c-3.600-2.500-6.600-5.800-6.600-10.800C6.400 7.400 10.600 3 17 3Z', class: 'logo-racket' }),
      hull.map(([x, y]) => svg('circle', { cx: 17 + x, cy: 13.5 + y, r: 1.05, class: 'logo-hull' }))),
    svg('circle', { cx: 32, cy: 31, r: 5.2, class: 'logo-ball' }),
    svg('path', { d: 'M28.200 27.600c2.300 1.600 2.900 4.800 1.300 8', class: 'logo-som' }));
}

export function topp({ fane, velg, tema, byttTema, uten = false }) {
  return el('header', { class: 'topp' },
    el('div', { class: 'topp-innhold' },
      el(uten ? 'span' : 'a', { class: 'merke', href: uten ? null : '#/hjem' }, logo(34), el('span', {}, 'Padel med gjengen')),
      !uten && el('nav', { class: 'toppnav', 'aria-label': 'Hovedmeny' }, FANER.map((f) => faneknapp(f, fane, velg, false))),
      el('button', { type: 'button', class: 'ikonknapp', onclick: byttTema, 'aria-label': `Utseende: ${tema}. Trykk for å bytte.`, title: `Utseende: ${tema}` },
        ikon({ auto: 'auto', lys: 'sol', mørk: 'måne' }[tema]))));
}

function faneknapp(f, fane, velg, medIkon) {
  return el('a', { href: `#/${f.id}`, class: 'fane', 'aria-current': f.id === fane ? 'page' : null, onclick: () => velg?.(f.id) },
    medIkon && ikon(f.id, 22), el('span', {}, f.navn));
}

export const bunnmeny = (fane, velg) =>
  el('nav', { class: 'bunnmeny', 'aria-label': 'Hovedmeny' }, FANER.map((f) => faneknapp(f, fane, velg, true)));

export const knapp = (tekst, onclick, { ikon: i, type = '', ...resten } = {}) =>
  el('button', { type: 'button', class: `knapp ${type}`, onclick, ...resten }, i && ikon(i, 19), el('span', {}, tekst));

// Valg mellom noen få alternativer. `valg`: [{ id, navn }]
export function segment(valg, valgt, velg, navn) {
  return el('div', { class: 'segment', role: 'group', 'aria-label': navn },
    valg.map((v) => el('button', { type: 'button', 'aria-pressed': String(v.id === valgt), onclick: () => velg(v.id) }, v.navn)));
}

export const tomSide = (tittel, tekst, ...handlinger) =>
  el('section', { class: 'tom' }, logo(56), el('h2', {}, tittel), el('p', {}, tekst), handlinger);

// ---------- Dialog ----------

// `bygg(lukk)` lager innholdet. Løftet gir verdien som sendes til lukk(), eller null.
export function dialog(tittel, bygg, { bred = false } = {}) {
  return new Promise((ferdig) => {
    let svar = null;
    const d = el('dialog', { class: `dialog ${bred ? 'bred' : ''}`, 'aria-label': tittel });
    const lukk = (v = null) => { svar = v; d.close(); };
    d.append(
      el('div', { class: 'dialog-topp' }, el('h2', {}, tittel),
        el('button', { type: 'button', class: 'ikonknapp', 'aria-label': 'Lukk', onclick: () => lukk() }, ikon('lukk'))),
      el('div', { class: 'dialog-innhold' }, bygg(lukk, d)));
    d.addEventListener('close', () => { d.remove(); ferdig(svar); });
    d.addEventListener('click', (e) => { if (e.target === d) lukk(); });
    document.body.append(d);
    d.showModal();
  });
}

export const bekreft = (tittel, tekst, ja, { farlig = false, nei = 'Avbryt' } = {}) =>
  dialog(tittel, (lukk) => [
    [].concat(tekst).map((t) => el('p', {}, t)),
    el('div', { class: 'dialog-knapper' }, knapp(nei, () => lukk(false), { type: 'dempet' }), knapp(ja, () => lukk(true), { type: farlig ? 'fare' : 'aksent' })),
  ]);

export const beskjed = (tittel, tekst) =>
  dialog(tittel, (lukk) => [[].concat(tekst).map((t) => el('p', {}, t)), el('div', { class: 'dialog-knapper' }, knapp('Greit', () => lukk(), {}))]);

export function spørTekst(tittel, { etikett, verdi = '', ja = 'Lagre', maks = 60, forslag = [], tekst }) {
  return dialog(tittel, (lukk) => {
    const felt = el('input', { type: 'text', value: verdi, maxlength: maks, autocomplete: 'off', autocapitalize: 'words', id: 'dialog-felt' });
    const send = () => { if (felt.value.trim()) lukk(felt.value.trim()); };
    felt.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); send(); } });
    return [
      tekst && el('p', {}, tekst),
      el('label', { for: 'dialog-felt', class: 'etikett' }, etikett), felt,
      forslag.length > 0 && el('div', { class: 'brikker' }, forslag.map((f) => el('button', { type: 'button', class: 'brikke', onclick: () => lukk(f) }, f))),
      el('div', { class: 'dialog-knapper' }, knapp('Avbryt', () => lukk(), { type: 'dempet' }), knapp(ja, send, { type: 'aksent' })),
    ];
  });
}

// ---------- Beskjed nederst ----------

let toastTid;
export function toast(tekst, { handling, utfør, feil = false, ms = 5000 } = {}) {
  document.querySelector('.toast')?.remove();
  clearTimeout(toastTid);
  const t = el('div', { class: `toast ${feil ? 'feil' : ''}`, role: feil ? 'alert' : 'status' }, el('span', {}, tekst),
    handling && el('button', { type: 'button', onclick: () => { t.remove(); utfør(); } }, handling));
  document.body.append(t);
  toastTid = setTimeout(() => t.remove(), handling ? 10000 : feil ? 8000 : ms);
}
