// Små, egne grafer. Hver graf viser én ting og kan leses uten farger.
import { el, svg } from './dom.js';

// Liggende søyler med tallet bak. `rader`: [{ navn, verdi, vis }]
export function søyler(rader, { maks = Math.max(...rader.map((r) => r.verdi), 0) } = {}) {
  return el('ul', { class: 'søyler' }, rader.map((r) => el('li', { title: `${r.navn}: ${r.vis}` },
    el('span', { class: 'søyle-navn' }, r.navn),
    el('span', { class: 'søyle-spor' }, el('span', { class: 'søyle', style: `width:${maks ? Math.max(0, (100 * r.verdi) / maks) : 0}%` })),
    el('span', { class: 'søyle-tall' }, r.vis))));
}

// Plassering over tid. Én spiller løftes frem, resten ligger grå bak.
export function plassgraf(serier, valgt, etiketter) {
  const n = etiketter.length;
  const maks = Math.max(...serier.flatMap((s) => s.plasser.filter(Boolean)), 2);
  const [B, H, V, T, HØ, BU] = [640, 260, 30, 14, 16, 26];
  const x = (i) => V + (n === 1 ? 0 : (i * (B - V - HØ)) / (n - 1));
  const y = (p) => T + ((p - 1) * (H - T - BU)) / (maks - 1);
  const sti = (s) => s.plasser.map((p, i) => (p == null ? '' : `${s.plasser[i - 1] == null ? 'M' : 'L'}${x(i).toFixed(1)} ${y(p).toFixed(1)}`)).join('');
  const s = serier.find((r) => r.navn === valgt);
  const steg = Math.max(1, Math.ceil(maks / 6));
  const infoboks = el('p', { class: 'graf-info', 'aria-live': 'polite' });
  const markør = svg('path', { class: 'graf-markør' });
  const vis = (i) => {
    markør.setAttribute('d', `M${x(i)} ${T}V${H - BU}`);
    infoboks.textContent = `${etiketter[i]}: ${s?.plasser[i] ? `${valgt} lå på ${s.plasser[i]}. plass` : `${valgt} var ikke med ennå`}`;
  };
  const graf = svg('svg', { viewBox: `0 0 ${B} ${H}`, class: 'plassgraf', role: 'img', 'aria-label': `Plassen til ${valgt} på sammenlagttabellen etter hver turnering: ${s?.plasser.map((p) => p ?? 'ikke med').join(', ')}` },
    Array.from({ length: maks }, (_, i) => i + 1).filter((p) => (p - 1) % steg === 0).map((p) => [
      svg('path', { d: `M${V} ${y(p)}H${B - HØ}`, class: 'graf-linje' }), svg('text', { x: V - 10, y: y(p) + 4, 'text-anchor': 'end' }, p)]),
    svg('text', { x: V, y: H - 5 }, etiketter[0]), n > 1 && svg('text', { x: B - HØ, y: H - 5, 'text-anchor': 'end' }, etiketter.at(-1)),
    markør,
    serier.filter((r) => r !== s).map((r) => svg('path', { d: sti(r), class: 'serie' })),
    s && svg('path', { d: sti(s), class: 'serie valgt' }),
    s && s.plasser.map((p, i) => p && svg('circle', { cx: x(i), cy: y(p), r: 5, class: 'punkt' })));
  const treff = (e) => {
    const r = graf.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * B;
    vis(Math.max(0, Math.min(n - 1, Math.round(((px - V) / (B - V - HØ)) * (n - 1)))));
  };
  graf.addEventListener('pointermove', treff);
  graf.addEventListener('pointerdown', treff);
  vis(n - 1);
  return el('div', { class: 'graf' }, graf, infoboks);
}

// Todelt stolpe for sammenligning av to spillere.
export function duellrad(navn, a, b, visA = a, visB = b) {
  const sum = a + b;
  return el('div', { class: 'duellrad' },
    el('b', { class: a > b ? 'best' : '' }, visA), el('span', {}, navn), el('b', { class: b > a ? 'best' : '' }, visB),
    el('div', { class: 'duellstolpe', 'aria-hidden': 'true' }, el('i', { style: `flex:${sum ? a / sum : 0.5}` }), el('i', { style: `flex:${sum ? b / sum : 0.5}` })));
}
