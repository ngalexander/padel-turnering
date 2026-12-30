// Ny turnering. Spillere og format først, resten har fornuftige valg fra før.
import { el } from './dom.js';
import { ikon } from './ikoner.js';
import { dialog, knapp, segment, spørTekst, toast } from './skall.js';
import { sirkel } from './tabeller.js';
import {
  FORMATER, POENGTYPER, RANGERINGER, anbefaltRangering, endreNavn, erFasteLag, erFriPoeng, erUtslag, feilIOppsett, fjernSpiller, formatInfo,
  leggTilSpillere, maksBaner, settBaner, settFormat, settLag, settPoeng, settPoengtype, settRunder, settTid, sitterOverPerRunde, MIN_POENG, MAKS_POENG,
} from '../logic/oppsett.js';
import { kanStarte, oppsummerOppsett } from '../logic/turnering.js';
import { balanserteLag, byttSpillere, synkLag, trekkLag } from '../logic/fasteLag.js';
import { navnNøkkel } from '../logic/navn.js';
import { formaterVarighet, MIN } from '../logic/tid.js';

const HURTIGPOENG = [16, 21, 24, 32];
const BANETID = [60, 90, 120];
let valgtForBytte = null; // spilleren som er trykket på for å bytte lag
let flereÅpen = false;
let formaterÅpne = false;

export function visRegler(f) {
  return dialog(f.navn, () => [el('p', {}, f.info), el('ul', { class: 'regler' }, f.regler.map((r) => el('li', {}, r)))]);
}

function teller(id, navn, verdi, { min = 1, maks = 99, vis = verdi, endre }) {
  return el('div', { class: 'teller' }, el('span', { id: `t-${id}` }, navn),
    el('div', { role: 'group', 'aria-labelledby': `t-${id}` },
      el('button', { type: 'button', class: 'steg', id: `${id}-ned`, 'aria-label': `Færre: ${navn}`, disabled: verdi <= min, onclick: () => endre(verdi - 1, `${id}-ned`) }, ikon('minus')),
      el('output', {}, vis),
      el('button', { type: 'button', class: 'steg', id: `${id}-opp`, 'aria-label': `Flere: ${navn}`, disabled: verdi >= maks, onclick: () => endre(verdi + 1, `${id}-opp`) }, ikon('pluss'))));
}

function lagSeksjon(o, endre, styrke) {
  const lag = synkLag(o.spillere, o.lag);
  const iLag = new Set(lag.flat());
  const uten = o.spillere.filter((s) => !iLag.has(s));
  if (valgtForBytte && !iLag.has(valgtForBytte)) valgtForBytte = null;
  const trykk = (navn) => {
    if (valgtForBytte === null) valgtForBytte = navn;
    else if (valgtForBytte === navn) valgtForBytte = null;
    else {
      const ny = byttSpillere(lag, valgtForBytte, navn);
      valgtForBytte = ny === lag ? navn : null;
      return endre(settLag(o, ny));
    }
    endre(o);
  };
  const nyeLag = (l) => { valgtForBytte = null; endre(settLag(o, l)); };
  return el('section', { class: 'kort' },
    el('div', { class: 'kort-topp' }, el('h2', {}, 'Lag'), el('span', { class: 'liten' }, `${lag.length} lag`)),
    el('div', { class: 'knapperad' },
      knapp('Trekk lag', () => nyeLag(trekkLag(o.spillere)), { ikon: 'stokk', type: 'dempet', disabled: o.spillere.length < 4 }),
      knapp('Jevne lag', () => {
        if (!styrke.size) return toast('Jevne lag bygger på tidligere resultater. Spill en turnering først.');
        nyeLag(balanserteLag(o.spillere, styrke));
      }, { ikon: 'vekt', type: 'dempet', disabled: o.spillere.length < 4 })),
    lag.length > 0 && el('p', { class: 'liten' }, valgtForBytte ? `Trykk på den som skal bytte plass med ${valgtForBytte}.` : 'Trykk på to spillere for å bytte dem.'),
    el('ol', { class: 'lagliste' }, lag.map((par) => el('li', {}, par.map((navn) =>
      el('button', { type: 'button', class: 'brikke', 'aria-pressed': String(navn === valgtForBytte), onclick: () => trykk(navn) }, navn))))),
    uten.length > 0 && el('p', { class: 'advarsel' }, `Uten lag: ${uten.join(', ')}`));
}

function spillerSeksjon(o, endre, e) {
  const n = o.spillere.length;
  const felt = el('input', { id: 'navn', type: 'text', placeholder: 'Navn, eller flere med komma', autocomplete: 'off', autocapitalize: 'words', enterkeyhint: 'done', 'aria-label': 'Legg til spillere' });
  const leggTil = () => {
    if (!felt.value.trim()) return;
    const { oppsett, avvist } = leggTilSpillere(o, felt.value, e.kjente);
    if (avvist.length) toast(`${avvist.join(', ')} er allerede med.`);
    endre(oppsett, 'navn');
  };
  felt.addEventListener('keydown', (x) => { if (x.key === 'Enter' || x.key === ',') { x.preventDefault(); leggTil(); } });
  const med = new Set(o.spillere.map(navnNøkkel));
  const forslag = e.kjente.filter((s) => !med.has(navnNøkkel(s)));
  const fraSist = e.forrige.filter((s) => !med.has(navnNøkkel(s)));
  const rediger = async (navn) => {
    const nytt = await spørTekst('Endre navn', { etikett: 'Navn', verdi: navn });
    if (!nytt || nytt === navn) return;
    const ny = endreNavn(o, navn, nytt);
    if (ny === o) toast(`${nytt} er allerede med.`);
    else endre(ny);
  };
  return el('section', { class: 'kort' },
    el('div', { class: 'kort-topp' }, el('h2', {}, 'Hvem spiller?'), el('span', { class: 'liten' }, `${n} ${n === 1 ? 'spiller' : 'spillere'}`)),
    fraSist.length > 1 && knapp(`Alle fra sist (${e.forrige.length})`, () => endre(leggTilSpillere(o, e.forrige.join('\n')).oppsett), { ikon: 'folk', type: 'dempet stor' }),
    forslag.length > 0 && el('div', { class: 'brikker' }, forslag.map((s) =>
      el('button', { type: 'button', class: 'brikke', 'aria-label': `Legg til ${s}`, onclick: () => endre(leggTilSpillere(o, s).oppsett) }, ikon('pluss', 16), s))),
    el('div', { class: 'rad' }, felt, knapp('Legg til', leggTil, {})),
    n > 0 && el('ul', { class: 'spillerliste' }, o.spillere.map((s) => el('li', {},
      sirkel(s), el('button', { type: 'button', class: 'navneknapp', 'aria-label': `Endre navnet ${s}`, onclick: () => rediger(s) }, s),
      el('button', { type: 'button', class: 'ikonknapp', 'aria-label': `Fjern ${s}`, onclick: () => endre(fjernSpiller(o, s)) }, ikon('lukk', 18))))),
    n > 1 && el('button', { type: 'button', class: 'lenkeknapp', onclick: () => {
      endre({ ...o, spillere: [], lag: [] });
      toast('Spillerlisten er tømt.', { handling: 'Angre', utfør: () => endre(o) });
    } }, 'Tøm listen'));
}

function formatSeksjon(o, endre) {
  const valgt = formatInfo(o.format);
  // Viser de vanligste først. Resten åpnes ved behov.
  const vis = formaterÅpne ? FORMATER : [...new Set([valgt, ...FORMATER.slice(0, 3)])].slice(0, 3);
  return el('section', { class: 'kort' }, el('h2', {}, 'Format'),
    el('div', { class: 'formater', role: 'radiogroup', 'aria-label': 'Format' }, vis.map((f) => el('div', { class: `format ${f === valgt ? 'valgt' : ''}` },
      el('label', {}, el('input', { type: 'radio', name: 'format', value: f.id, checked: f === valgt, onchange: () => endre(settFormat(o, f.id)) }),
        el('span', {}, el('strong', {}, f.navn), el('small', {}, f.info))),
      el('button', { type: 'button', class: 'ikonknapp', 'aria-label': `Regler for ${f.navn}`, onclick: () => visRegler(f) }, ikon('info'))))),
    el('button', { type: 'button', class: 'lenkeknapp', onclick: () => { formaterÅpne = !formaterÅpne; endre(o); } }, formaterÅpne ? 'Vis færre' : `Vis alle ${FORMATER.length} formater`),
    valgt.golden && el('div', { class: 'felt' }, el('span', { class: 'etikett' }, 'Golden Match til slutt'),
      segment([{ id: 'nei', navn: 'Nei' }, { id: 'avgjor', navn: 'Avgjør vinneren' }, { id: 'bonus', navn: 'Bonuskamp' }], o.golden ?? 'nei',
        (v) => endre({ ...o, golden: v === 'nei' ? null : v }), 'Golden Match'),
      o.golden && el('p', { class: 'liten' }, 'Nummer 1 og 4 mot nummer 2 og 3.', o.golden === 'avgjor'
        ? ' Vinnerlaget tar de to øverste plassene, og den av dem som lå best an, vinner turneringen.' : ' Kampen endrer ikke tabellen.')),
    erUtslag(o.format) && el('label', { class: 'bryter' }, el('input', { type: 'checkbox', checked: o.bronse !== false, onchange: (e) => endre({ ...o, bronse: e.target.checked }) }), 'Spill bronsefinale'));
}

function baneSeksjon(o, endre) {
  const n = o.spillere.length;
  const typer = POENGTYPER.filter((p) => p.id !== 'fri' || o.format === 'egendefinert');
  const type = typer.some((t) => t.id === o.poengtype) ? o.poengtype : 'sum';
  const sitter = sitterOverPerRunde(n, o.baner);
  const plass = maksBaner(n);
  return el('section', { class: 'kort' }, el('h2', {}, 'Bane og poeng'),
    teller('baner', 'Baner', o.baner, { maks: 20, endre: (v, f) => endre(settBaner(o, v), f) }),
    n >= 4 && (o.baner < plass
      ? el('button', { type: 'button', class: 'lenkeknapp', onclick: () => endre(settBaner(o, plass)) }, `Dere er nok til ${plass} baner. Bruk ${plass}.`)
      : el('p', { class: 'liten' }, sitter === 0 ? 'Alle spiller hver runde.' : `${sitter} sitter over hver runde.`)),
    el('div', { class: 'felt' }, el('span', { class: 'etikett' }, 'Slik teller dere'),
      segment(typer, type, (v) => endre(settPoengtype(o, v)), 'Poengsystem'), el('p', { class: 'liten' }, POENGTYPER.find((p) => p.id === type).info)),
    !erFriPoeng({ poengtype: type }) && el('div', { class: 'felt' }, el('span', { class: 'etikett' }, 'Poeng per kamp'),
      el('div', { class: 'brikker' }, HURTIGPOENG.map((p) => el('button', { type: 'button', class: 'brikke', 'aria-pressed': String(p === o.poeng), onclick: () => endre(settPoeng(o, p)) }, p)),
        el('label', { class: 'eget' }, 'Eget', el('input', { id: 'poeng', type: 'number', inputmode: 'numeric', min: MIN_POENG, max: MAKS_POENG, value: o.poeng, onchange: (e) => endre(settPoeng(o, e.target.value)) })))));
}

function flereValg(o, endre) {
  const tid = o.tid;
  const s = oppsummerOppsett(o);
  const anbefalt = anbefaltRangering(o);
  const rang = o.rangering ?? anbefalt;
  const utslag = erUtslag(o.format);
  const tall = (felt, navn, maks) => teller(felt, navn, tid[felt], { min: 0, maks, vis: `${tid[felt]} min`, endre: (v, f) => endre(settTid(o, felt, v), f) });
  return el('details', { class: 'kort', open: flereÅpen, ontoggle: (e) => { flereÅpen = e.target.open; } },
    el('summary', {}, el('h2', {}, 'Tid, runder og rangering'), el('span', { class: 'liten' }, `${tid.bane} min, ${s.runder} runder`)),
    el('div', { class: 'felt' }, el('span', { class: 'etikett' }, 'Hvor lenge er banen booket?'),
      el('div', { class: 'brikker' }, BANETID.map((m) => el('button', { type: 'button', class: 'brikke', 'aria-pressed': String(m === tid.bane), onclick: () => endre(settTid(o, 'bane', m)) }, `${m} min`)),
        el('label', { class: 'eget' }, 'Egendefinert', el('input', { type: 'number', inputmode: 'numeric', min: 10, max: 600, value: tid.bane, onchange: (e) => endre(settTid(o, 'bane', e.target.value)) })))),
    tall('oppvarming', 'Oppvarming', 60),
    tall('pause', 'Pause mellom rundene', 30),
    utslag
      ? el('p', { class: 'liten' }, `Formatet gir ${s.runder} runder med ${s.baner} ${s.baner === 1 ? 'bane' : 'baner'}.`)
      : [teller('runder', 'Runder', s.runder, { maks: 60, endre: (v, f) => endre(settRunder(o, o.format === 'box' ? s.runder + 3 * Math.sign(v - s.runder) : v), f) }),
        o.runder == null ? el('p', { class: 'liten' }, 'Regnet ut fra banetiden.') : el('button', { type: 'button', class: 'lenkeknapp', onclick: () => endre(settRunder(o, null)) }, 'Regn ut fra banetiden')],
    el('p', { class: 'liten' }, `Anbefalt lengde per runde: ${(s.rundeMs / MIN).toLocaleString('nb-NO')} min.`),
    el('div', { class: 'felt' }, el('label', { class: 'etikett', for: 'rangering' }, 'Rangering'),
      el('select', { id: 'rangering', onchange: (e) => endre({ ...o, rangering: e.target.value }) },
        RANGERINGER.map((r) => el('option', { value: r.id, selected: r.id === rang }, r.navn + (r.id === anbefalt ? ' (anbefalt)' : '')))),
      el('p', { class: 'liten' }, RANGERINGER.find((r) => r.id === rang).info),
      anbefalt === 'snitt' && rang === 'poeng' && el('p', { class: 'advarsel' }, 'Spillerne får ulikt antall kamper. Med totale poeng taper de som sitter over mest.')),
    el('div', { class: 'felt' }, el('label', { class: 'etikett', for: 'tnavn' }, 'Navn på turneringen (valgfritt)'),
      el('input', { id: 'tnavn', type: 'text', maxlength: 60, value: o.navn, placeholder: 'F.eks. Romjulscupen', autocomplete: 'off', onchange: (e) => endre({ ...o, navn: e.target.value.trim() }) })));
}

// Bygger kampene i formatet Egendefinert. Trykk navn for å fylle plassene i tur og orden.
export function velgKamper(spillere, baner) {
  const maks = Math.min(baner, Math.floor(spillere.length / 4));
  return dialog('Sett opp kampene', (lukk) => {
    let plasser = Array(maks * 4).fill(null);
    const rot = el('div', { class: 'kampvelger' });
    const tegn = () => {
      const fulle = Array.from({ length: maks }, (_, i) => plasser.slice(i * 4, i * 4 + 4)).filter((p) => p.every(Boolean));
      const halve = plasser.filter(Boolean).length !== fulle.length * 4;
      const plass = (i) => el('button', { type: 'button', class: `brikke ${plasser[i] ? '' : 'ledig'}`, 'aria-label': plasser[i] ? `Fjern ${plasser[i]}` : 'Ledig plass', onclick: () => { plasser[i] = null; tegn(); } }, plasser[i] ?? 'Ledig');
      rot.replaceChildren(
        el('div', { class: 'brikker' }, spillere.map((s) => el('button', { type: 'button', class: 'brikke', disabled: plasser.includes(s), onclick: () => { const i = plasser.indexOf(null); if (i !== -1) plasser[i] = s; tegn(); } }, s))),
        ...Array.from({ length: maks }, (_, b) => el('div', { class: 'velg-bane' }, el('strong', {}, `Bane ${b + 1}`),
          el('div', {}, plass(b * 4), plass(b * 4 + 1)), el('span', { class: 'liten' }, 'mot'), el('div', {}, plass(b * 4 + 2), plass(b * 4 + 3)))),
        el('div', { class: 'dialog-knapper' }, knapp('Trekk resten', () => {
          const igjen = trekkLag(spillere.filter((s) => !plasser.includes(s))).flat();
          const alle = [...igjen, ...spillere.filter((s) => !plasser.includes(s) && !igjen.includes(s))];
          plasser = plasser.map((p) => p ?? alle.shift() ?? null);
          tegn();
        }, { ikon: 'stokk', type: 'dempet' }),
        knapp('Start runden', () => lukk(fulle.map(([a, b, c, d]) => ({ lag1: [a, b], lag2: [c, d] }))), { type: 'aksent', disabled: fulle.length === 0 || halve })));
    };
    tegn();
    return [el('p', { class: 'liten' }, 'Trykk på navnene i rekkefølge: først makkerne, så motstanderne.'), rot];
  });
}

export function oppsettSide(o, e, h) {
  const endre = h.endre;
  const feil = feilIOppsett(o);
  const n = o.spillere.length;
  const s = n >= 4 ? oppsummerOppsett(o) : null;
  const punkt = (tall, navn) => el('div', {}, el('dd', {}, tall), el('dt', {}, navn));
  const pauser = s && (s.pauser === null ? '–' : s.pauser[0] === s.pauser[1] ? s.pauser[0] : `${s.pauser[0]}–${s.pauser[1]}`);

  return el('main', { class: 'side todelt oppsett' },
    el('div', { class: 'kolonne' }, el('h1', {}, 'Ny turnering'), spillerSeksjon(o, endre, e), erFasteLag(o.format) && lagSeksjon(o, endre, e.styrke)),
    el('div', { class: 'kolonne' }, formatSeksjon(o, endre), baneSeksjon(o, endre), flereValg(o, endre),
      s && el('section', { class: 'oppsummering' }, el('h2', {}, 'Oppsummering'),
        el('dl', {}, punkt(s.spillere, 'spillere'), punkt(s.baner, s.baner === 1 ? 'bane' : 'baner'), punkt(s.runder, 'runder'), punkt(s.kamper, 'kamper'),
          punkt(formaterVarighet(s.estimertMin * MIN), 'spilletid'), punkt(pauser, 'pauser per spiller')),
        s.overMin > 4 && el('p', { class: 'advarsel' }, `Det blir omtrent ${s.overMin} minutter mer enn banetiden. Velg færre runder eller færre poeng.`))),
    el('div', { class: 'startlinje' },
      feil.length > 0 && el('ul', { class: 'advarsel' }, feil.map((f) => el('li', {}, f))),
      knapp('Start turnering', h.start, { ikon: 'start', type: 'aksent stor', disabled: !kanStarte(o) })));
}
