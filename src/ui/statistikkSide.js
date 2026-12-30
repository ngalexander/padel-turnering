import { el } from './dom.js';
import { knapp, segment, tomSide } from './skall.js';
import { form, pst, tall } from './tabeller.js';
import { duellrad, plassgraf, søyler } from './graf.js';
import { filterlinje } from './tabellSide.js';
import { kortDato } from './dato.js';
import { turneringsnavn } from './hjemSide.js';
import { MIN_KAMPER_PAR, filtrer, finnTopp, kjemi, lagTekst, motHverandre, rekorder, spillerstatistikk, utvikling } from '../logic/statistikk.js';
import { navnNøkkel } from '../logic/navn.js';

// Valgene huskes mens siden er åpen.
const valg = { del: 'oversikt', graf: 'seire', spiller: null, a: null, b: null, par: null };
export const velgDel = (d) => { valg.del = d; };

const g = (n, en, flere) => `${n} ${n === 1 ? en : flere}`;
const nedtrekk = (id, navn, liste, valgt, endre) => el('label', { class: 'felt' }, el('span', { class: 'etikett' }, navn),
  el('select', { id, onchange: (e) => endre(e.target.value) }, liste.map((s) => el('option', { value: s, selected: s === valgt }, s))));

function oversikt(hist, a, h) {
  const liga = a.innst.liga.på ? a.innst.liga.poeng : null;
  const s = spillerstatistikk(hist, liga);
  const svar = (spørsmål, t, vis) => el('li', {}, el('span', { class: 'liten' }, spørsmål), el('strong', {}, t ? t.hvem : 'Ingen ennå'), el('b', {}, t ? vis(t) : ''));
  const GRAFER = {
    seire: { navn: 'Turneringsseire', v: (r) => r.seire, vis: (r) => String(r.seire) },
    seier: { navn: 'Seiersprosent', v: (r) => r.seiersprosent, vis: (r) => pst(r.seiersprosent), maks: 100, info: 'Andel av kampene som er vunnet.' },
    kamper: { navn: 'Kamper', v: (r) => r.kamper, vis: (r) => String(r.kamper) },
    plass: { navn: 'Snittplassering', v: (r) => r.snittplass ?? 0, vis: (r) => tall(r.snittplass ?? 0), snu: true, info: 'Lavest er best, så korte søyler er bra.' },
  };
  const graf = GRAFER[valg.graf];
  const rader = [...s].sort((x, y) => (graf.snu ? graf.v(x) - graf.v(y) : graf.v(y) - graf.v(x)) || x.navn.localeCompare(y.navn, 'nb'));
  const serier = utvikling(hist, { ligapoeng: liga });
  const navn = s.map((r) => r.navn);
  const valgt = navn.includes(valg.spiller) ? valg.spiller : navn[0];
  const minst = Math.min(5, Math.max(...s.map((r) => r.kamper)));

  return [
    el('section', { class: 'kort' }, el('h2', {}, 'Hvem har …'), el('ul', { class: 'svarliste' },
      svar('Vunnet flest turneringer', finnTopp(s, (r) => r.seire), (t) => g(t.v, 'seier', 'seire')),
      svar(`Høyest seiersprosent (minst ${minst} kamper)`, finnTopp(s.filter((r) => r.kamper >= minst), (r) => r.seiersprosent, 0.1), (t) => pst(t.v)),
      svar('Spilt flest kamper', finnTopp(s, (r) => r.kamper), (t) => t.v),
      svar('Flest andreplasser', finnTopp(s, (r) => r.andreplasser), (t) => t.v),
      svar('Flest sisteplasser', finnTopp(s, (r) => r.sisteplasser), (t) => t.v),
      svar('Lengst seiersrekke', finnTopp(s, (r) => r.seiersrekke.antall), (t) => t.v),
      svar('Lengst tapsrekke', finnTopp(s, (r) => r.tapsrekke.antall), (t) => t.v),
      svar('Størst forbedring', finnTopp(s, (r) => r.forbedring, 0.1), (t) => `+${tall(t.v)} pp`),
      svar('Vunnet med størst margin', finnTopp(s, (r) => r.størsteSeier?.margin), (t) => `+${t.v}`),
      svar('Tapt med størst margin', finnTopp(s, (r) => r.størsteTap?.margin), (t) => `−${t.v}`),
      svar('Spilt flest jevne kamper', finnTopp(s, (r) => r.jevne), (t) => t.v)),
      el('details', { class: 'forklaring' }, el('summary', {}, 'Slik regnes det'),
        el('p', {}, 'Forbedring er forskjellen i poengandel (prosentpoeng) mellom første og siste halvdel av turneringene. En kamp er jevn når det skiller høyst to poeng, eller ti prosent av poengene.'))),
    el('section', { class: 'kort' }, el('h2', {}, graf.navn),
      segment(Object.entries(GRAFER).map(([id, x]) => ({ id, navn: x.navn })), valg.graf, (v) => { valg.graf = v; h.tegn(); }, 'Velg graf'),
      søyler(rader.map((r) => ({ navn: r.navn, verdi: graf.v(r), vis: graf.vis(r) })), { maks: graf.maks }), graf.info && el('p', { class: 'liten' }, graf.info)),
    hist.length > 1 && el('section', { class: 'kort' }, el('h2', {}, 'Utvikling i sammenlagttabellen'),
      nedtrekk('utvikling-spiller', 'Spiller', navn, valgt, (v) => { valg.spiller = v; h.tegn(); }),
      plassgraf(serier, valgt, hist.map((x) => kortDato(x.ferdig)))),
    el('section', { class: 'kort' }, el('h2', {}, 'Form siste ti kamper'), el('ul', { class: 'formliste' }, s.map((r) => el('li', {}, el('span', {}, r.navn), form(r.form)))), el('p', { class: 'liten' }, 'Nyeste kamp til høyre. V er seier, U er uavgjort og T er tap.')),
  ];
}

function duell(hist, a, h) {
  const s = spillerstatistikk(hist);
  const navn = s.map((r) => r.navn).sort((x, y) => x.localeCompare(y, 'nb'));
  if (navn.length < 2) return el('p', {}, 'Velg en periode med minst to spillere.');
  const A = navn.includes(valg.a) ? valg.a : s[0].navn;
  const B = navn.includes(valg.b) && valg.b !== A ? valg.b : s.find((r) => r.navn !== A).navn;
  const { mot, sammen } = motHverandre(hist, A, B);
  const [ra, rb] = [A, B].map((x) => s.find((r) => r.navn === x));
  const sett = (felt, annen) => (v) => { if (v === annen) { [valg.a, valg.b] = [B, A]; } else { valg.a = A; valg.b = B; valg[felt] = v; } h.tegn(); };
  return [
    el('section', { class: 'kort duell' }, el('h2', {}, 'Head-to-head'),
      el('div', { class: 'duellvalg' }, nedtrekk('duell-a', 'Spiller', navn, A, sett('a', B)), el('span', {}, 'mot'), nedtrekk('duell-b', 'Motspiller', navn, B, sett('b', A))),
      mot.kamper === 0 ? el('p', {}, `${A} og ${B} har ikke møtt hverandre ennå.`) : [
        el('p', { class: 'liten' }, `${g(mot.kamper, 'kamp', 'kamper')} mot hverandre, ${mot.uavgjort} uavgjort`),
        duellrad('Seire', mot.seireA, mot.seireB), duellrad('Poeng', mot.poengA, mot.poengB)],
      duellrad('Turneringsseire', ra.seire, rb.seire), duellrad('Seiersprosent totalt', ra.seiersprosent, rb.seiersprosent, pst(ra.seiersprosent), pst(rb.seiersprosent)),
      mot.kamper > 0 && el('p', {}, Math.abs(mot.snittDiff) < 0.05 ? 'Helt likt på poeng i snitt.' : `${mot.snittDiff > 0 ? A : B} vinner med ${tall(Math.abs(mot.snittDiff))} poeng i snitt.`)),
    mot.siste.length > 0 && el('section', { class: 'kort' }, el('h2', {}, 'Siste møter'), el('ul', { class: 'liste' }, mot.siste.map((m) => el('li', { class: 'møte' },
      form([m.a > m.b ? 'V' : m.a < m.b ? 'T' : 'U']), el('span', {}, `${lagTekst(m.lagA)} mot ${lagTekst(m.lagB)}`, el('small', { class: 'liten' }, kortDato(m.h.ferdig))), el('b', {}, `${m.a}–${m.b}`)))),
      el('p', { class: 'liten' }, `Resultatene er sett fra ${A}.`)),
    el('section', { class: 'kort' }, el('h2', {}, 'Når de spiller sammen'), sammen
      ? el('dl', { class: 'tallrad' }, el('div', {}, el('dd', {}, pst(sammen.seier)), el('dt', {}, 'seier')), el('div', {}, el('dd', {}, `${sammen.vunnet}–${sammen.uavgjort}–${sammen.tapt}`), el('dt', {}, 'vunnet, uavgjort, tapt')), el('div', {}, el('dd', {}, pst(sammen.andel)), el('dt', {}, 'av poengene')))
      : el('p', {}, 'De har ikke vært makkere ennå.')),
  ];
}

function makkere(hist, a, h) {
  const k = kjemi(hist);
  const navn = spillerstatistikk(hist).map((r) => r.navn).sort((x, y) => x.localeCompare(y, 'nb'));
  const finn = (x, y) => k.par.find((p) => p.id === [navnNøkkel(x), navnNøkkel(y)].sort((m, n) => m.localeCompare(n, 'nb')).join('\u0000'));
  const kort = (tittel, p, verdi) => el('li', {}, el('span', { class: 'liten' }, tittel), el('strong', {}, p ? p.navn : `Ingen par med ${MIN_KAMPER_PAR} kamper ennå`), el('b', {}, p ? verdi(p) : ''));
  const valgt = valg.par && k.par.find((p) => p.id === valg.par);
  return [
    el('section', { class: 'kort' }, el('h2', {}, 'Makkerkjemi'), el('ul', { class: 'svarliste' },
      kort('Beste makkerpar', k.beste, (p) => `${pst(p.seier)} av ${p.kamper}`), kort('Dårligste makkerpar', k.dårligste, (p) => `${pst(p.seier)} av ${p.kamper}`),
      kort('Spiller mest sammen', k.mest, (p) => g(p.kamper, 'kamp', 'kamper')), kort('Høyest poengandel sammen', k.besteAndel, (p) => `${pst(p.andel)} på ${p.kamper}`)),
      el('p', { class: 'liten' }, `Beste og dårligste par må ha spilt minst ${MIN_KAMPER_PAR} kamper sammen. Tallet er seiersprosent av antall kamper.`)),
    el('section', { class: 'kort' }, el('h2', {}, 'Hvem passer sammen?'),
      el('p', { class: 'liten' }, 'Seiersprosent som makkere, med antall kamper under. Trykk på en rute for detaljer.'),
      el('div', { class: 'rull' }, el('table', { class: 'varmekart' },
        el('thead', {}, el('tr', {}, el('th', {}), navn.map((n) => el('th', { scope: 'col' }, el('span', {}, n))))),
        el('tbody', {}, navn.map((x) => el('tr', {}, el('th', { scope: 'row' }, x), navn.map((y) => {
          if (x === y) return el('td', { class: 'seg-selv' });
          const p = finn(x, y);
          if (!p) return el('td', {}, el('span', { class: 'rute ingen', title: `${x} og ${y} har ikke spilt sammen` }, '–'));
          return el('td', {}, el('button', { type: 'button', class: `rute ${p.seier >= 60 ? 'høy' : p.seier >= 40 ? 'middels' : 'lav'}`, 'aria-pressed': String(p.id === valg.par), 'aria-label': `${x} og ${y}: ${pst(p.seier)} seier på ${p.kamper} kamper`,
            onclick: () => { valg.par = p.id; h.tegn(); } }, el('b', {}, Math.round(p.seier)), el('small', {}, p.kamper)));
        })))))),
      valgt && el('p', { class: 'par-info', role: 'status' }, el('strong', {}, valgt.navn), ` har vunnet ${valgt.vunnet} av ${g(valgt.kamper, 'kamp', 'kamper')} sammen og tatt ${pst(valgt.andel)} av poengene.`),
      el('ul', { class: 'tegnforklaring' }, [['høy', '60 % eller mer'], ['middels', '40–59 %'], ['lav', 'Under 40 %'], ['ingen', 'Ikke spilt sammen']].map(([c, t]) => el('li', {}, el('i', { class: c }), t)))),
  ];
}

function hall(hist, a, h) {
  const { fame, shame } = rekorder(hist);
  const liste = (rader) => el('ul', { class: 'rekorder' }, rader.map((r) => el('li', {},
    el('div', {}, el('span', { class: 'rekord-tittel' }, r.tittel), el('strong', {}, r.hvem), el('p', {}, r.tekst),
      r.h && el('button', { type: 'button', class: 'lenkeknapp', onclick: () => h.gå(`historikk/${r.h.id}`) }, `${turneringsnavn(r.h.turnering)}, ${kortDato(r.h.ferdig)}`)),
    el('b', {}, r.verdi))));
  return [
    el('section', { class: 'kort fame' }, el('h2', {}, 'Hall of Fame'), fame.length ? liste(fame) : el('p', {}, 'Ingen rekorder i denne perioden.')),
    el('section', { class: 'kort shame' }, el('div', { class: 'kort-topp' }, el('h2', {}, 'Hall of Shame'), el('button', { type: 'button', class: 'lenkeknapp', onclick: h.byttShame }, a.innst.shame ? 'Skjul' : 'Vis')),
      a.innst.shame && (shame.length ? liste(shame) : el('p', {}, 'Ingen har dummet seg ut ennå.'))),
  ];
}

export function statistikkSide(a, h) {
  if (a.historikk.length === 0) {
    return el('main', { class: 'side smal' }, el('h1', {}, 'Statistikk'), tomSide('Ingen statistikk ennå', a.laster ? 'Henter historikken …' : 'Avslutt en turnering, så kommer rekorder, dueller og makkerkjemi her.', !a.turnering && knapp('Start ny turnering', h.nyTurnering, { type: 'aksent' })));
  }
  const hist = filtrer(a.historikk, a.filter, a.innst.sesonger).filter((x) => x.turnering.runder.some((r) => r.kamper.some((k) => k.poeng1 != null && k.poeng2 != null)));
  const del = { oversikt, duell, makkere, hall }[valg.del];
  return el('main', { class: 'side' }, el('h1', {}, 'Statistikk'),
    segment([{ id: 'oversikt', navn: 'Oversikt' }, { id: 'duell', navn: 'Duell' }, { id: 'makkere', navn: 'Makkere' }, { id: 'hall', navn: 'Rekorder' }], valg.del, (v) => { valg.del = v; h.tegn(); }, 'Velg statistikk'),
    filterlinje(a.filter, a.innst, h.settFilter),
    hist.length === 0 ? el('p', { class: 'kort' }, 'Ingen turneringer passer med filteret. Velg en lengre periode eller et annet format.') : el('div', { class: 'rutenett' }, del(hist, a, h)));
}
