import qrcode from 'qrcode-generator';
import { el, svg } from './dom.js';
import { dialog, knapp, segment, toast } from './skall.js';
import { ikon } from './ikoner.js';

export function qr(tekst) {
  const q = qrcode(0, 'M');
  q.addData(tekst);
  q.make();
  const n = q.getModuleCount();
  let d = '';
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) d += `M${k + 3} ${r + 3}h1v1h-1z`;
  return svg('svg', { viewBox: `0 0 ${n + 6} ${n + 6}`, class: 'qr', role: 'img', 'aria-label': 'QR-kode', 'shape-rendering': 'crispEdges' }, svg('rect', { width: n + 6, height: n + 6, fill: '#fff' }), svg('path', { d, fill: '#0b1f3a' }));
}

async function kopier(lenke) {
  try {
    await navigator.clipboard.writeText(lenke);
    toast('Lenken er kopiert.');
  } catch {
    toast('Fikk ikke kopiert. Merk lenken og kopier den selv.', { feil: true });
  }
}

function lenkeblokk(lenke, forklaring) {
  return el('div', { class: 'lenkeblokk' }, qr(lenke), el('p', {}, forklaring),
    el('input', { type: 'text', readonly: true, value: lenke, 'aria-label': 'Lenke', onfocus: (e) => e.target.select() }),
    el('div', { class: 'knapperad' }, knapp('Kopier', () => kopier(lenke), { ikon: 'kopier', type: 'dempet' }),
      typeof navigator.share === 'function' && knapp('Del', () => navigator.share({ title: 'Padel med gjengen', url: lenke }).catch(() => {}), { ikon: 'del', type: 'aksent' })));
}

export function delTurnering(lenker) {
  return dialog('Del turneringen', () => {
    const boks = el('div');
    const VALG = {
      se: ['Følg med', lenker.se, 'Venner som åpner lenken, ser kamper og tabell. De kan ikke endre noe.'],
      tabell: ['Tabell', lenker.tabell, 'Går rett til live-tabellen. Kan ikke endre noe.'],
      styr: ['Før poeng', lenker.styr, 'Alle med denne lenken kan endre resultatene. Del den bare med dem som skal føre poeng.'],
    };
    const vis = (id) => boks.replaceChildren(segment(Object.entries(VALG).map(([i, v]) => ({ id: i, navn: v[0] })), id, vis, 'Type lenke'),
      el('div', { class: id === 'styr' ? 'styrlenke' : '' }, id === 'styr' && el('p', { class: 'advarsel' }, ikon('rediger', 16), ' Redigeringslenke'), lenkeblokk(VALG[id][1], VALG[id][2])));
    vis('se');
    return boks;
  });
}

export const delGjeng = (gjeng, lenke, kobleFra) => dialog(gjeng.navn, (lukk) => [
  lenkeblokk(lenke, 'Skann koden for å bli med i gjengen. Alle med lenken ser historikken og kan lagre, rette og slette turneringer, så del den bare med gjengen.'),
  el('div', { class: 'knapperad' }, knapp('Koble fra denne enheten', () => { lukk(); kobleFra(); }, { type: 'fare-linje' }))]);

// Ligapoeng og sesonger. Svarer med nye innstillinger, eller null.
export function ligaDialog(innst, standard) {
  return dialog('Liga og sesonger', (lukk) => {
    let i = structuredClone(innst);
    const rot = el('div', { class: 'ligadialog' });
    const tegn = () => rot.replaceChildren(...[
      el('label', { class: 'bryter' }, el('input', { type: 'checkbox', checked: i.liga.på, onchange: (e) => { i.liga.på = e.target.checked; tegn(); } }), 'Bruk ligapoeng i sammenlagttabellen'),
      el('p', { class: 'liten' }, 'Plasseringen i hver turnering gir poeng, som i Formel 1.'),
      i.liga.på && el('div', { class: 'ligapoeng' }, i.liga.poeng.map((p, n) => el('label', {}, `${n + 1}.`, el('input', { type: 'number', inputmode: 'numeric', min: 0, max: 1000, value: p, onchange: (e) => { i.liga.poeng[n] = Math.max(0, Math.min(1000, Math.round(Number(e.target.value)) || 0)); } }))),
        el('div', { class: 'knapperad' }, knapp('Flere plasser', () => { i.liga.poeng.push(0); tegn(); }, { type: 'dempet', disabled: i.liga.poeng.length >= 30 }), knapp('Færre', () => { i.liga.poeng.pop(); tegn(); }, { type: 'dempet', disabled: i.liga.poeng.length < 2 }), knapp('Formel 1-poeng', () => { i.liga.poeng = [...standard]; tegn(); }, { type: 'dempet' }))),
      el('h3', {}, 'Sesonger'),
      i.sesonger.length === 0 && el('p', { class: 'liten' }, 'Ingen sesonger ennå. En ny sesong starter med blank tabell, og de gamle resultatene ligger trygt i forrige periode.'),
      el('ul', { class: 'liste' }, i.sesonger.map((s, n) => el('li', { class: 'sesongrad' }, el('input', { type: 'text', value: s.navn, maxlength: 40, 'aria-label': 'Navn på sesongen', onchange: (e) => { s.navn = e.target.value.trim() || s.navn; } }), el('span', { class: 'liten' }, `fra ${new Date(s.fra).toLocaleDateString('nb-NO')}`),
        el('button', { type: 'button', class: 'ikonknapp', 'aria-label': `Fjern ${s.navn}`, onclick: () => { i.sesonger.splice(n, 1); tegn(); } }, ikon('slett', 18))))),
      knapp('Start ny sesong nå', () => { i.sesonger.push({ navn: `Sesong ${i.sesonger.length + 1}`, fra: new Date().toISOString() }); tegn(); }, { ikon: 'pluss', type: 'dempet' }),
      el('div', { class: 'dialog-knapper' }, knapp('Avbryt', () => lukk(), { type: 'dempet' }), knapp('Lagre', () => { document.activeElement?.blur(); lukk(i); }, { type: 'aksent' })),
    ].filter(Boolean));
    tegn();
    return rot;
  });
}
