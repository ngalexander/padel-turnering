// Tegner resultatbildet på et lerret i nettleseren. Ingenting sendes noe sted før brukeren deler det.
import { el } from './dom.js';
import { dialog, knapp, segment, toast } from './skall.js';
import { turneringsnavn } from './hjemSide.js';
import { dato } from './dato.js';
import { visTabell } from '../logic/turnering.js';
import { utmerkelser } from '../logic/utmerkelser.js';
import { formatInfo } from '../logic/oppsett.js';
import { tall } from './tabeller.js';

const NATT = '#0b1f3a';
const BANE = '#16417a';
const LIME = '#d7f04a';
const HVIT = '#ffffff';
const DEMPET = '#a9bbd3';
const MEDALJE = { 1: '#f2c230', 2: '#c5ced9', 3: '#d18a4a' };
const FONT = '"Manrope Variable", system-ui, sans-serif';

export const FORMATER = { story: { navn: '9:16 Story', b: 1080, h: 1920 }, kvadrat: { navn: '1:1 Kvadrat', b: 1080, h: 1080 } };

export async function tegnBilde(x, format) {
  await Promise.all([500, 700, 800].map((v) => document.fonts.load(`${v} 40px "Manrope Variable"`)));
  const t = x.turnering;
  const { b, h } = FORMATER[format];
  const høy = format === 'story';
  const c = el('canvas', { width: b, height: h });
  const g = c.getContext('2d');
  const M = 72;

  // Skriver tekst som krymper til den får plass. Er den fortsatt for lang, kuttes den.
  const skriv = (tekst, px, y, { str = 40, vekt = 700, farge = HVIT, maks = b - 2 * M, side = 'left', minst = 0.62 } = {}) => {
    let s = str;
    g.textAlign = side;
    g.fillStyle = farge;
    g.font = `${vekt} ${s}px ${FONT}`;
    while (g.measureText(tekst).width > maks && s > str * minst) { s -= 1; g.font = `${vekt} ${s}px ${FONT}`; }
    let ut = tekst;
    while (g.measureText(ut).width > maks && ut.length > 2) ut = `${ut.replace(/…$/, '').slice(0, -1)}…`;
    g.fillText(ut, px, y);
  };
  const boks = (px, y, br, hø, r, farge) => { g.fillStyle = farge; g.beginPath(); g.roundRect(px, y, br, hø, r); g.fill(); };

  g.fillStyle = NATT;
  g.fillRect(0, 0, b, h);
  // Banelinjer i bakgrunnen
  g.strokeStyle = 'rgba(255,255,255,.07)';
  g.lineWidth = 6;
  g.strokeRect(36, 36, b - 72, h - 72);
  g.beginPath(); g.moveTo(36, h * 0.5); g.lineTo(b - 36, h * 0.5); g.moveTo(b / 2, h * 0.14); g.lineTo(b / 2, h * 0.86); g.stroke();

  // Logo. Story-formatet har luft øverst og nederst, der appene legger sine egne knapper.
  let y = høy ? 200 : 110;
  const L = høy ? 84 : 64;
  g.save();
  g.translate(M, y - L * 0.78);
  g.scale(L / 40, L / 40);
  g.save();
  g.translate(17, 17); g.rotate((38 * Math.PI) / 180); g.translate(-17, -17);
  g.fillStyle = HVIT;
  g.fill(new Path2D('M17 3c6.4 0 10.6 4.4 10.6 10.2 0 5-3 8.3-6.6 10.8l-1.6 2.2V36a2.4 2.4 0 0 1-4.8 0V26.2L13 24c-3.6-2.5-6.6-5.8-6.6-10.8C6.4 7.4 10.6 3 17 3Z'));
  g.fillStyle = NATT;
  for (const [dx, dy] of [[-4, -4], [0, -5.2], [4, -4], [-5, 0], [-1.7, -1], [1.7, -1], [5, 0], [-3, 3.2], [0, 3], [3, 3.2]]) { g.beginPath(); g.arc(17 + dx, 13.5 + dy, 1.05, 0, 7); g.fill(); }
  g.restore();
  g.fillStyle = LIME;
  g.beginPath(); g.arc(32, 31, 5.2, 0, 7); g.fill();
  g.restore();
  skriv('Padel med gjengen', M + L + 20, y - (høy ? 16 : 10), { str: høy ? 46 : 36, vekt: 800, maks: høy ? 800 : 440 });
  const undertekst = `${dato(x.ferdig)}, ${formatInfo(t.oppsett.format)?.navn}`;
  if (høy) skriv(undertekst, M + L + 20, y + 34, { str: 32, vekt: 500, farge: DEMPET, maks: 800 });
  else skriv(undertekst, b - M, y - 10, { str: 26, vekt: 500, farge: DEMPET, side: 'right', maks: 420 });

  const rader = visTabell(t).filter((r) => r.spilt > 0);
  y += høy ? 130 : 66;
  if (t.navn) { skriv(turneringsnavn(t), b / 2, y + 10, { str: høy ? 56 : 38, vekt: 800, side: 'center' }); y += høy ? 60 : 26; }

  // Seierspall
  const pallH = høy ? 330 : 190;
  const br = høy ? 280 : 270;
  const bunn = y + pallH + (høy ? 170 : 110);
  for (const [p, i, hø] of [[2, 0, 0.68], [1, 1, 1], [3, 2, 0.46]]) {
    const hvem = rader.filter((r) => r.plass === p);
    const px = b / 2 - 1.5 * br - 12 + i * (br + 12);
    const top = bunn - pallH * hø;
    if (!hvem.length) continue;
    boks(px, top, br, pallH * hø, [18, 18, 0, 0], p === 1 ? LIME : BANE);
    skriv(String(p), px + br / 2, top + (høy ? 88 : 62), { str: høy ? 78 : 52, vekt: 800, side: 'center', farge: p === 1 ? NATT : MEDALJE[p] });
    const linjer = hvem.slice(0, 2).map((r) => r.navn);
    linjer.forEach((n, k) => skriv(n, px + br / 2, top - (høy ? 58 : 42) - (linjer.length - 1 - k) * (høy ? 46 : 34), { str: høy ? 42 : 30, vekt: 800, side: 'center', maks: br - 8, minst: 0.5 }));
    skriv(`${hvem[0].poeng} poeng`, px + br / 2, top - (høy ? 18 : 12), { str: høy ? 30 : 23, vekt: 500, farge: DEMPET, side: 'center' });
  }
  y = bunn + (høy ? 60 : 34);

  // Sluttabell
  const priser = utmerkelser(t);
  const mvp = priser.find((p) => p.id === 'mvp');
  const moro = ['uheldig', 'taper', 'comeback', 'par', 'storst'].map((id) => priser.find((p) => p.id === id)).filter(Boolean).slice(0, høy ? 2 : 1);
  const kort = [mvp, ...moro].filter(Boolean);
  const kortH = høy ? 128 : 104;
  const kortPlass = høy ? kort.length * (kortH + 16) : kortH + 16;
  const slutt = h - (høy ? 170 : 60);
  const plass = slutt - kortPlass - y;
  const maksRad = høy ? 62 : 42;
  const antall = Math.min(rader.length, Math.floor(plass / (høy ? 44 : 32)) - 1);
  const rh = Math.min(maksRad, plass / (antall + 1));
  const str = Math.min(høy ? 34 : 26, rh * 0.62);
  const kol = [['K', b - M - 380, (r) => r.spilt], ['+/−', b - M - 250, (r) => (r.forskjell > 0 ? `+${r.forskjell}` : String(r.forskjell).replace('-', '−'))], ['Snitt', b - M - 120, (r) => tall(r.snitt)], ['Poeng', b - M, (r) => r.poeng]];
  kol.forEach(([n, px]) => skriv(n, px, y + rh * 0.6, { str: str * 0.8, vekt: 500, farge: DEMPET, side: 'right' }));
  rader.slice(0, antall).forEach((r, i) => {
    const ry = y + rh * (i + 1);
    g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(M, ry, b - 2 * M, 2);
    const ty = ry + rh * 0.68;
    skriv(String(r.plass), M + 8, ty, { str, vekt: 800, farge: MEDALJE[r.plass] ?? DEMPET });
    skriv(r.navn, M + 70, ty, { str, maks: 400 });
    kol.forEach(([n, px, v]) => skriv(String(v(r)), px, ty, { str, vekt: n === 'Poeng' ? 800 : 500, side: 'right' }));
  });
  if (rader.length > antall) skriv(`og ${rader.length - antall} til`, M + 70, y + rh * (antall + 1) + 24, { str: 22, vekt: 500, farge: DEMPET });

  // Utmerkelser
  const ky = slutt - kortPlass + 16;
  const kb = høy ? b - 2 * M : (b - 2 * M - 16 * (kort.length - 1)) / kort.length;
  kort.forEach((p, i) => {
    const px = høy ? M : M + i * (kb + 16);
    const py = høy ? ky + i * (kortH + 16) : ky;
    boks(px, py, kb, kortH, 18, p === mvp ? LIME : BANE);
    const f = p === mvp ? NATT : HVIT;
    skriv(p.tittel, px + 26, py + kortH * 0.36, { str: høy ? 27 : 22, vekt: 500, farge: p === mvp ? NATT : DEMPET, maks: kb - 52 });
    skriv(p.hvem, px + 26, py + kortH * 0.76, { str: høy ? 42 : 30, vekt: 800, farge: f, maks: høy ? kb - 360 : kb - 52 });
    if (høy) skriv(p.verdi, px + kb - 26, py + kortH * 0.74, { str: 30, vekt: 700, farge: f, side: 'right', maks: 300 });
  });
  return c;
}

export function bildeDialog(x) {
  return dialog('Del resultatet', () => {
    const rot = el('div', { class: 'bildedialog' });
    let fil = null;
    let url = null;
    const vis = async (format) => {
      rot.replaceChildren(segment(Object.entries(FORMATER).map(([id, f]) => ({ id, navn: f.navn })), format, vis, 'Bildeformat'), el('p', {}, 'Lager bildet …'));
      try {
        const c = await tegnBilde(x, format);
        const blob = await new Promise((ok) => c.toBlob(ok, 'image/png'));
        if (url) URL.revokeObjectURL(url);
        url = URL.createObjectURL(blob);
        const navn = `padel-${x.ferdig.slice(0, 10)}-${format}.png`;
        fil = new File([blob], navn, { type: 'image/png' });
        const kanDele = navigator.canShare?.({ files: [fil] });
        rot.lastChild.replaceWith(el('div', {}, el('img', { src: url, alt: 'Resultatbildet', class: format }),
          el('div', { class: 'knapperad' },
            kanDele && knapp('Del bildet', () => navigator.share({ files: [fil] }).catch((e) => { if (e.name !== 'AbortError') toast('Fikk ikke delt. Last ned bildet og del det derfra.', { feil: true }); }), { ikon: 'del', type: 'aksent' }),
            el('a', { class: `knapp ${kanDele ? 'dempet' : 'aksent'}`, href: url, download: navn }, 'Last ned'))));
      } catch {
        rot.lastChild.replaceWith(el('p', { class: 'advarsel' }, 'Klarte ikke å lage bildet. Prøv igjen, eller ta et skjermbilde.'));
      }
    };
    vis('story');
    return rot;
  });
}
