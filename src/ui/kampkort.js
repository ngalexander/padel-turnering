// Kampkortet er en padelbane sett ovenfra: ett lag på hver side av nettet.
import { el, svg } from './dom.js';
import { ikon } from './ikoner.js';
import { sirkel } from './tabeller.js';
import { omgangNavn } from '../logic/cup.js';

const linjer = () => svg('svg', { class: 'banelinjer', viewBox: '0 0 200 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' },
  svg('path', { d: 'M30 0V100M170 0V100M30 50H170', 'vector-effect': 'non-scaling-stroke' }),
  svg('path', { d: 'M100 0V100', class: 'nett', 'vector-effect': 'non-scaling-stroke' }));

const harResultat = (k) => k.poeng1 != null && k.poeng2 != null;

export function kampnavn(kamp, runde, oppsett) {
  if (runde?.golden) return 'Golden Match';
  if (kamp.fase?.type === 'bronse') return 'Bronsefinale';
  if (kamp.fase?.type === 'gruppe') return `Gruppe ${'ABCD'[kamp.fase.gruppe]}`;
  if (kamp.fase?.type === 'cup') {
    const n = oppsett.lag.length;
    const antallLag = oppsett.format === 'cup' ? n : n >= 12 ? 8 : n >= 5 ? 4 : 2; // så mange går til sluttspill
    let p = 2;
    while (p < antallLag) p *= 2;
    return omgangNavn(p / 2 / 2 ** kamp.fase.omg);
  }
  return null;
}

// `h`: { settPoeng(lag, verdi) → kamp, juster(lag, steg) → kamp }, eller null når kortet bare skal vises.
export function kampkort(kamp, { runde, oppsett, h = null, sum = null }) {
  const node = el('article', { class: 'bane' });
  const navn = kampnavn(kamp, runde, oppsett);
  const status = el('span', { class: 'status' });
  const sider = {};
  const felt = {};

  const tegnStatus = (k) => {
    const ferdig = harResultat(k);
    status.replaceChildren(...(ferdig ? [ikon('hake', 15), k.poeng1 === k.poeng2 ? 'Uavgjort' : 'Ført'] : [h ? 'Ikke ført' : 'Pågår']));
    status.className = `status ${ferdig ? 'ferdig' : ''}`;
    for (const [lag, egne, andre] of [[1, k.poeng1, k.poeng2], [2, k.poeng2, k.poeng1]]) {
      sider[lag].className = `halvdel side${lag} ${ferdig && egne > andre ? 'leder' : ferdig && egne < andre ? 'bak' : ''}`;
      if (!h) felt[lag].textContent = egne ?? '–';
      else if (document.activeElement !== felt[lag] || String(egne ?? '') !== felt[lag].value.trim()) felt[lag].value = egne ?? '';
    }
  };

  const side = (lag, spillere) => {
    felt[lag] = h
      ? el('input', {
          type: 'text', inputmode: 'numeric', pattern: '[0-9]*', maxlength: 3, placeholder: '–', class: 'poeng', autocomplete: 'off',
          'aria-label': `Poeng for ${spillere.join(' og ')}`,
          onfocus: (e) => e.target.select(),
          onkeydown: (e) => { if (e.key === 'Enter') e.target.blur(); },
          oninput: (e) => { e.target.value = e.target.value.replace(/\D/g, ''); tegnMotsatt(lag, h.settPoeng(lag, e.target.value)); },
          onchange: () => tegnStatus(h.hent()),
        })
      : el('span', { class: 'poeng' });
    const steg = (n) => el('button', {
      type: 'button', class: 'steg', 'aria-label': `${n > 0 ? 'Ett poeng mer' : 'Ett poeng mindre'} til ${spillere.join(' og ')}`,
      onclick: () => tegnStatus(h.juster(lag, n)),
    }, ikon(n > 0 ? 'pluss' : 'minus', 20));
    sider[lag] = el('div', { class: `halvdel side${lag}` },
      el('div', { class: 'spillere' }, spillere.map((s) => el('div', { class: 'spiller' }, sirkel(s), el('span', {}, s)))),
      el('div', { class: 'føring' }, h && steg(-1), felt[lag], h && steg(1)));
    return sider[lag];
  };
  // Mens man skriver: oppdater alt unntatt feltet man står i.
  const tegnMotsatt = (lag, k) => { const v = felt[lag].value; tegnStatus(k); felt[lag].value = v; };

  node.append(
    el('div', { class: 'bane-topp' }, el('h3', {}, `Bane ${kamp.bane}`), navn && el('span', { class: 'fase' }, navn), status),
    el('div', { class: 'gulv' }, linjer(), side(1, kamp.lag1), side(2, kamp.lag2)));
  if (h && sum) node.dataset.sum = sum;
  tegnStatus(kamp);
  return node;
}

// Kompakt rad til historikk og forhåndsvisning.
export function kamprad(kamp, { runde, oppsett } = {}) {
  const v = harResultat(kamp) ? Math.sign(kamp.poeng1 - kamp.poeng2) : 0;
  const navn = oppsett && kampnavn(kamp, runde, oppsett);
  return el('li', { class: 'kamprad' },
    el('span', { class: 'kamprad-bane' }, navn ?? `Bane ${kamp.bane}`),
    el('span', { class: `kamprad-lag ${v > 0 ? 'vant' : ''}` }, kamp.lag1.join(' & ')),
    el('span', { class: 'kamprad-res' }, harResultat(kamp) ? `${kamp.poeng1}–${kamp.poeng2}` : 'mot'),
    el('span', { class: `kamprad-lag ${v < 0 ? 'vant' : ''}` }, kamp.lag2.join(' & ')));
}
