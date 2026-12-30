// Kveldens utmerkelser. Alt regnes ut fra resultatene, og hver utmerkelse sier hvordan.
import { visTabell } from './turnering.js';
import { alleKamper, erJevn, finnTopp, lagTekst, makkerpar } from './statistikk.js';
import { erFasteLag } from './oppsett.js';

const n = (x, desimaler = 1) => x.toFixed(desimaler).replace('.', ',');
const res = (k, i) => `${k.p[i]}–${k.p[1 - i]}`;

export function utmerkelser(turnering) {
  const ut = [];
  const rader = visTabell(turnering).filter((r) => r.spilt > 0);
  if (rader.length < 2) return ut;
  const faste = erFasteLag(turnering.oppsett.format);
  const kamper = alleKamper([{ turnering }]);
  const til = (id, tittel, hvem, verdi, hvorfor, humor) => ut.push({ id, tittel, hvem, verdi, hvorfor, humor });

  // MVP: best poengandel blant dem som har spilt minst halvparten så mye som de ivrigste.
  const mest = Math.max(...rader.map((r) => r.spilt));
  let t = finnTopp(rader.filter((r) => r.spilt * 2 >= mest), (r) => (r.poeng + r.poengMot ? (100 * r.poeng) / (r.poeng + r.poengMot) : null));
  if (t) til('mvp', 'Kveldens MVP', t.hvem, `${Math.round(t.v)} % av poengene`, 'Høyest andel av poengene i egne kamper.', 'Kommer til å nevne det i gruppechatten.');

  t = finnTopp(rader, (r) => r.vunnet);
  if (t) til('seire', 'Flest seire', t.hvem, `${t.v} av ${t.r.spilt}`, 'Flest vunne kamper.', 'Glemte hvordan man taper.');

  if (!faste) {
    // Alle par må ha spilt like mye for at det skal være rettferdig: bruk dem med flest kamper sammen.
    const par = makkerpar([{ turnering }]);
    const maks = Math.max(...par.map((p) => p.kamper));
    const best = par.filter((p) => p.kamper * 2 >= maks && p.vunnet > 0).sort((a, b) => b.andel - a.andel || b.kamper - a.kamper)[0];
    if (best) til('par', 'Beste makkerpar', best.navn, `${Math.round(best.andel)} % av poengene`, `Høyest poengandel sammen (${best.kamper} ${best.kamper === 1 ? 'kamp' : 'kamper'}).`, 'Bør vurdere felles kallenavn.');
  }

  const avgjort = kamper.filter((k) => k.margin > 0);
  if (avgjort.length) {
    const s = avgjort.reduce((a, k) => (k.margin > a.margin ? k : a));
    const i = s.p[0] > s.p[1] ? 0 : 1;
    til('storst', 'Største seier', lagTekst(s.lag[i]), res(s, i), `Mot ${lagTekst(s.lag[1 - i])} i runde ${s.runde}.`, 'Ringte ikke etterpå.');
  }
  if (kamper.length > 1) {
    const j = kamper.reduce((a, k) => (k.margin < a.margin ? k : a));
    if (erJevn(j)) til('jevn', 'Jevneste kamp', `${lagTekst(j.lag[0])} mot ${lagTekst(j.lag[1])}`, res(j, 0), `Minst margin, i runde ${j.runde}.`, 'Pulsklokkene kom med advarsel.');
  }

  const rekke = (form, b) => form.reduce(([best, nå], u) => { const x = u === b ? nå + 1 : 0; return [Math.max(best, x), x]; }, [0, 0])[0];
  t = finnTopp(rader, (r) => rekke(r.form, 'V'), 2);
  if (t) til('rekke', 'Lengste seiersrekke', t.hvem, `${t.v} på rad`, 'Flest seire på rad.', 'Uutholdelig fra og med den tredje.');

  // Klatring: dårligste plass underveis (etter runde 1) mot plassen til slutt.
  const vanlige = turnering.runder.filter((r) => !r.golden);
  if (vanlige.length >= 3) {
    const verst = new Map();
    for (let i = 1; i < vanlige.length; i++)
      for (const r of visTabell({ ...turnering, runder: vanlige.slice(0, i) })) if (r.spilt > 0) verst.set(r.navn, Math.max(verst.get(r.navn) ?? 0, r.plass));
    t = finnTopp(rader, (r) => (verst.get(r.navn) ?? r.plass) - r.plass, 2);
    if (t) til('klatring', 'Største klatring', t.hvem, `opp ${t.v} plasser`, `Fra ${verst.get(t.r.navn)}. til ${t.r.plass}. plass på tabellen.`, 'Trengte bare litt oppvarming.');
  }

  // Comeback: snittpoeng i siste halvdel av kampene minus første halvdel.
  const perSpiller = new Map();
  for (const k of kamper) k.lag.forEach((lag, i) => {
    for (const s of faste ? [lagTekst(lag)] : lag) perSpiller.set(s, [...(perSpiller.get(s) ?? []), k.sum ? (100 * k.p[i]) / k.sum : 50]);
  });
  const snitt = (l) => l.reduce((a, b) => a + b, 0) / l.length;
  const hopp = [...perSpiller].filter(([, l]) => l.length >= 4)
    .map(([navn, l]) => ({ navn, d: snitt(l.slice(-Math.floor(l.length / 2))) - snitt(l.slice(0, Math.floor(l.length / 2))) }));
  t = finnTopp(hopp, (x) => x.d, 5);
  if (t) til('comeback', 'Kveldens comeback', t.hvem, `+${n(t.v, 0)} prosentpoeng`, 'Størst økning i poengandel fra første til siste halvdel.', 'Fant briller i bagen.');

  t = finnTopp(rader.map((r) => ({
    navn: r.navn,
    tap: kamper.filter((k) => erJevn(k) && k.margin > 0 && k.lag[k.p[0] < k.p[1] ? 0 : 1].some((s) => (r.spillere ?? [r.navn]).includes(s))).length,
  })), (x) => x.tap);
  if (t) til('uheldig', 'Mest uheldig', t.hvem, `${t.v} ${t.v === 1 ? 'knepent tap' : 'knepne tap'}`, 'Flest tap med liten margin.', 'Nettkanten hadde noe personlig.');

  const sist = rader.filter((r) => r.plass === rader.at(-1).plass && r.plass > 1);
  if (sist.length) til('taper', 'Kveldens taper', sist.map((r) => r.navn).join(', '), `${rader.at(-1).plass}. plass`, 'Nederst på tabellen.', 'Tar første runde i baren.');
  return ut;
}
