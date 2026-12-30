// Statistikk på tvers av turneringer. Historikken er [{ id, turnering, ferdig }] med den eldste først.
import { visTabell } from './turnering.js';
import { harResultat } from './poeng.js';
import { navnNøkkel } from './navn.js';
import { samletTabell } from './historikk.js';

// Snitt av få kamper sier lite, så rekorder for par og prosenter krever minst så mange.
export const MIN_KAMPER_PAR = 3;

// ---------- Filter ----------

export function sesongliste(sesonger) {
  if (!sesonger.length) return [];
  return [{ navn: 'Før første sesong', fra: null, til: sesonger[0].fra },
    ...sesonger.map((s, i) => ({ navn: s.navn, fra: s.fra, til: sesonger[i + 1]?.fra ?? null }))];
}

// `periode`: 'alle' | 'maned' | '30' | 'ar' | 'sesong:<nr>'
export function filtrer(historikk, { periode = 'alle', format = 'alle' } = {}, sesonger = [], nå = new Date()) {
  let test = () => true;
  if (periode === 'maned') test = (d) => d.getFullYear() === nå.getFullYear() && d.getMonth() === nå.getMonth();
  if (periode === 'ar') test = (d) => d.getFullYear() === nå.getFullYear();
  if (periode === '30') test = (d) => nå - d <= 30 * 864e5;
  if (periode.startsWith('sesong:')) {
    const s = sesongliste(sesonger)[Number(periode.slice(7))];
    if (s) test = (d) => (!s.fra || d >= new Date(s.fra)) && (!s.til || d < new Date(s.til));
  }
  return historikk.filter((h) => test(new Date(h.ferdig)) && (format === 'alle' || h.turnering.oppsett.format === format));
}

// ---------- Kamper ----------

// Alle ferdigspilte kamper i rekkefølge.
export function alleKamper(historikk) {
  const ut = [];
  for (const h of historikk)
    for (const r of h.turnering.runder)
      for (const k of r.kamper) {
        if (!harResultat(k)) continue;
        const sum = k.poeng1 + k.poeng2;
        const margin = Math.abs(k.poeng1 - k.poeng2);
        ut.push({ h, runde: r.nr, lag: [k.lag1, k.lag2], p: [k.poeng1, k.poeng2], sum, margin });
      }
  return ut;
}

// En kamp er jevn når det skiller høyst to baller, eller 10 % av poengene.
export const erJevn = (k) => k.margin <= Math.max(2, Math.round(k.sum * 0.1));

const utfall = (egne, andre) => (egne > andre ? 'V' : egne < andre ? 'T' : 'U');

function lengsteRekke(rekke, bokstav) {
  let best = { antall: 0, h: null };
  let nå = 0;
  for (const x of rekke) {
    nå = x.u === bokstav ? nå + 1 : 0;
    if (nå > best.antall) best = { antall: nå, h: x.h };
  }
  return best;
}

// Én rad per spiller med alt statistikksiden trenger.
export function spillerstatistikk(historikk, ligapoeng = null) {
  const rader = samletTabell(historikk.map((h) => h.turnering), { ligapoeng });
  const per = new Map(rader.map((r) => [navnNøkkel(r.navn), { ...r, rekke: [], jevne: 0, størsteSeier: null, størsteTap: null }]));
  for (const k of alleKamper(historikk))
    k.lag.forEach((lag, i) => {
      for (const navn of lag) {
        const r = per.get(navnNøkkel(navn));
        if (!r) continue;
        const u = utfall(k.p[i], k.p[1 - i]);
        r.rekke.push({ u, h: k.h, andel: k.sum ? k.p[i] / k.sum : 0.5 });
        if (erJevn(k)) r.jevne++;
        if (u === 'V' && k.margin > (r.størsteSeier?.margin ?? 0)) r.størsteSeier = k;
        if (u === 'T' && k.margin > (r.størsteTap?.margin ?? 0)) r.størsteTap = k;
      }
    });
  return [...per.values()].map((r) => ({
    ...r,
    form: r.rekke.slice(-10).map((x) => x.u),
    seiersrekke: lengsteRekke(r.rekke, 'V'),
    tapsrekke: lengsteRekke(r.rekke, 'T'),
    forbedring: forbedring(historikk, r.navn),
  }));
}

// Poengandel i siste halvdel av turneringene minus første halvdel. null med færre enn to turneringer.
function forbedring(historikk, navn) {
  const k = navnNøkkel(navn);
  const andeler = [];
  for (const h of historikk) {
    let [p, m] = [0, 0];
    for (const x of alleKamper([h]))
      x.lag.forEach((lag, i) => { if (lag.some((s) => navnNøkkel(s) === k)) { p += x.p[i]; m += x.sum; } });
    if (m) andeler.push(p / m);
  }
  if (andeler.length < 2) return null;
  const snitt = (l) => l.reduce((a, b) => a + b, 0) / l.length;
  const halv = Math.floor(andeler.length / 2);
  return 100 * (snitt(andeler.slice(-halv)) - snitt(andeler.slice(0, halv)));
}

// Plassen på sammenlagttabellen etter hver turnering: Map navnNøkkel → [plass | null]
export function utvikling(historikk, valg) {
  const serier = new Map();
  historikk.forEach((_, i) => {
    for (const r of samletTabell(historikk.slice(0, i + 1).map((h) => h.turnering), valg)) {
      const k = navnNøkkel(r.navn);
      if (!serier.has(k)) serier.set(k, { navn: r.navn, plasser: Array(historikk.length).fill(null) });
      serier.get(k).navn = r.navn;
      serier.get(k).plasser[i] = r.plass;
    }
  });
  return [...serier.values()];
}

// ---------- Makkerpar ----------

export function makkerpar(historikk) {
  const par = new Map();
  for (const k of alleKamper(historikk))
    k.lag.forEach((lag, i) => {
      const [a, b] = [...lag].sort((x, y) => navnNøkkel(x).localeCompare(navnNøkkel(y), 'nb'));
      const id = `${navnNøkkel(a)}\u0000${navnNøkkel(b)}`;
      const r = par.get(id) ?? { id, a, b, kamper: 0, vunnet: 0, uavgjort: 0, tapt: 0, poeng: 0, mulige: 0 };
      Object.assign(r, { a, b });
      r.kamper++;
      r.poeng += k.p[i];
      r.mulige += k.sum;
      r[{ V: 'vunnet', T: 'tapt', U: 'uavgjort' }[utfall(k.p[i], k.p[1 - i])]]++;
      par.set(id, r);
    });
  return [...par.values()].map((r) => ({
    ...r, navn: `${r.a} & ${r.b}`,
    seier: (100 * r.vunnet) / r.kamper,
    andel: r.mulige ? (100 * r.poeng) / r.mulige : 50,
  }));
}

const etterStyrke = (a, b) => b.seier - a.seier || b.andel - a.andel || b.kamper - a.kamper;

export function kjemi(historikk) {
  const par = makkerpar(historikk);
  const nok = par.filter((p) => p.kamper >= MIN_KAMPER_PAR).sort(etterStyrke);
  return {
    par,
    beste: nok[0] ?? null,
    dårligste: nok.length > 1 ? nok.at(-1) : null,
    mest: [...par].sort((a, b) => b.kamper - a.kamper || etterStyrke(a, b))[0] ?? null,
    besteAndel: [...nok].sort((a, b) => b.andel - a.andel)[0] ?? null,
  };
}

export function motHverandre(historikk, navnA, navnB) {
  const [a, b] = [navnNøkkel(navnA), navnNøkkel(navnB)];
  const har = (lag, x) => lag.some((s) => navnNøkkel(s) === x);
  const mot = { kamper: 0, seireA: 0, seireB: 0, uavgjort: 0, poengA: 0, poengB: 0, siste: [] };
  for (const k of alleKamper(historikk)) {
    const i = k.lag.findIndex((l) => har(l, a));
    if (i === -1 || !har(k.lag[1 - i], b)) continue;
    const [pa, pb] = [k.p[i], k.p[1 - i]];
    mot.kamper++;
    mot.poengA += pa;
    mot.poengB += pb;
    mot[pa > pb ? 'seireA' : pa < pb ? 'seireB' : 'uavgjort']++;
    mot.siste.push({ h: k.h, a: pa, b: pb, lagA: k.lag[i], lagB: k.lag[1 - i] });
  }
  mot.siste = mot.siste.slice(-5).reverse();
  mot.snittDiff = mot.kamper ? (mot.poengA - mot.poengB) / mot.kamper : 0;
  const sammen = makkerpar(historikk).find((p) => p.id === [a, b].sort((x, y) => x.localeCompare(y, 'nb')).join('\u0000')) ?? null;
  return { mot, sammen };
}

// ---------- Rekorder ----------

// Finner den eller de beste. Gir null når ingen har noe å vise til.
function topp(rader, verdi, minst = 1) {
  const med = rader.map((r) => ({ r, v: verdi(r) })).filter((x) => x.v != null && x.v >= minst);
  if (!med.length) return null;
  const v = Math.max(...med.map((x) => x.v));
  const vinnere = med.filter((x) => Math.abs(x.v - v) < 1e-9).map((x) => x.r);
  return { v, hvem: vinnere.length > 3 && vinnere.length === rader.length ? 'Alle likt' : vinnere.map((r) => r.navn).join(', '), r: vinnere[0] };
}

const ganger = (n, en, flere) => `${n} ${n === 1 ? en : flere}`;
const prosent = (n) => `${Math.round(n)} %`;
export const lagTekst = (lag) => lag.join(' & ');

export function rekorder(historikk) {
  const s = spillerstatistikk(historikk);
  const kamper = alleKamper(historikk);
  const { beste, dårligste } = kjemi(historikk);
  const fame = [];
  const shame = [];
  const til = (liste, tittel, t, verdi, tekst, h = null) => { if (t) liste.push({ tittel, hvem: t.hvem, verdi, tekst, h }); };

  let t = topp(s, (r) => r.seire);
  til(fame, 'Flest turneringsseire', t, t && ganger(t.v, 'seier', 'seire'), 'Pokalskapet begynner å bli trangt.');
  t = topp(s, (r) => r.seiersrekke.antall, 2);
  til(fame, 'Lengste seiersrekke', t, t && `${t.v} på rad`, 'Noen burde sjekket racketen for ulovlige stoffer.', t?.r.seiersrekke.h);

  // Beste enkeltturnering: høyest poengandel på én kveld, minst tre kamper.
  let best = null;
  for (const h of historikk)
    for (const r of visTabell(h.turnering)) {
      if (r.spilt < 3 || !(r.poeng + r.poengMot)) continue;
      const v = (100 * r.poeng) / (r.poeng + r.poengMot);
      if (!best || v > best.v) best = { v, hvem: r.navn, h };
    }
  til(fame, 'Beste enkeltturnering', best, best && prosent(best.v), 'Andel av poengene. En kveld de andre helst vil glemme.', best?.h);

  const størst = kamper.filter((k) => k.margin > 0).reduce((a, k) => (!a || k.margin > a.margin ? k : a), null);
  if (størst) {
    const v = størst.p[0] > størst.p[1] ? 0 : 1;
    const res = `${størst.p[v]}–${størst.p[1 - v]}`;
    til(fame, 'Største seier', { hvem: lagTekst(størst.lag[v]) }, res, `Mot ${lagTekst(størst.lag[1 - v])}, som sikkert hadde sola i øynene.`, størst.h);
    til(shame, 'Største tap', { hvem: lagTekst(størst.lag[1 - v]) }, res.split('–').reverse().join('–'), 'Banen var visst skjev den dagen.', størst.h);
  }
  til(fame, 'Beste makkerpar', beste && { hvem: beste.navn }, beste && prosent(beste.seier), beste && `Seier i ${beste.vunnet} av ${beste.kamper} kamper sammen. Få dere et rom.`);
  t = topp(s, (r) => r.kamper);
  til(fame, 'Flest kamper', t, t && ganger(t.v, 'kamp', 'kamper'), 'Bor mer eller mindre på banen.');
  t = topp(s, (r) => r.pall);
  til(fame, 'Flest pallplasser', t, t && ganger(t.v, 'gang', 'ganger'), 'Kjenner seierspallen bedre enn sofaen.');
  t = topp(s, (r) => r.forbedring, 0.5);
  til(fame, 'Mest forbedret', t, t && `+${t.v.toFixed(1).replace('.', ',')} pp`, 'Økning i poengandel, prosentpoeng, fra første til siste halvdel av turneringene. Har tatt timer i smug.');

  t = topp(s, (r) => r.sisteplasser);
  til(shame, 'Flest sisteplasser', t, t && ganger(t.v, 'gang', 'ganger'), 'Noen må holde de andre oppe.');
  t = topp(s, (r) => r.tapsrekke.antall, 2);
  til(shame, 'Lengste tapsrekke', t, t && `${t.v} på rad`, 'Det er lov å bytte sport.', t?.r.tapsrekke.h);
  let tap = null;
  for (const h of historikk) for (const r of visTabell(h.turnering)) if (r.tapt > (tap?.v ?? 0)) tap = { v: r.tapt, hvem: r.navn, h };
  til(shame, 'Flest tap på én kveld', tap, tap && ganger(tap.v, 'tap', 'tap'), 'Men stemningen i garderoben var god.', tap?.h);
  til(shame, 'Dårligste makkerpar', dårligste && { hvem: dårligste.navn }, dårligste && prosent(dårligste.seier), dårligste && `Seier i ${dårligste.vunnet} av ${dårligste.kamper} kamper sammen. Gode venner likevel.`);
  t = topp(s.filter((r) => r.seire === 0), (r) => r.andreplasser);
  til(shame, 'Flest andreplasser uten seier', t, t && ganger(t.v, 'gang', 'ganger'), 'Alltid brudepike, aldri brud.');

  const sist = s.filter((r) => r.seire > 0).map((r) => {
    const h = [...historikk].reverse().find((x) => vinnernavn(x.turnering).some((n) => navnNøkkel(n) === navnNøkkel(r.navn)));
    return { r, h };
  }).filter((x) => x.h).sort((a, b) => Date.parse(a.h.ferdig) - Date.parse(b.h.ferdig))[0];
  if (sist && sist.h !== historikk.at(-1)) {
    const siden = historikk.length - 1 - historikk.indexOf(sist.h);
    til(shame, 'Lengst siden siste turneringsseier', { hvem: sist.r.navn }, ganger(siden, 'turnering siden', 'turneringer siden'), 'Snakker fortsatt om den kvelden.', sist.h);
  }
  return { fame, shame };
}

export function vinnernavn(turnering) {
  const rader = visTabell(turnering);
  if (!rader.some((r) => r.spilt > 0)) return [];
  return rader.filter((r) => r.plass === 1).flatMap((r) => r.spillere ?? [r.navn]);
}

export { topp as finnTopp };
