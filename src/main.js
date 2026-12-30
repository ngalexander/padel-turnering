import '@fontsource-variable/manrope';
import './style.css';
import { el } from './ui/dom.js';
import { bekreft, beskjed, bunnmeny, dialog, knapp, spørTekst, toast, tomSide, topp } from './ui/skall.js';
import { hjemSide } from './ui/hjemSide.js';
import { oppsettSide, velgKamper } from './ui/oppsettSide.js';
import { rundeHandling, turneringSide, utslagKort } from './ui/turneringSide.js';
import { flytt, plasser, tabellKort } from './ui/tabeller.js';
import { tabellSide } from './ui/tabellSide.js';
import { statistikkSide, velgDel } from './ui/statistikkSide.js';
import { historikkSide } from './ui/historikkSide.js';
import { konfetti, resultatSide } from './ui/resultatSide.js';
import { bildeDialog } from './ui/delebilde.js';
import { delGjeng, delTurnering, ligaDialog } from './ui/delingDialog.js';
import { tvSide } from './ui/tvSide.js';
import { tikk } from './ui/klokke.js';
import * as lager from './logic/lagring.js';
import { forhåndsvisNeste, kanStarte, leggTilGolden, nesteRunde, startTurnering, turneringStatus } from './logic/turnering.js';
import { justerResultat, settResultat } from './logic/poeng.js';
import { erstattSpiller } from './logic/erstatt.js';
import { erUtslagGyldig } from './logic/cup.js';
import { aktive, erUtslag } from './logic/oppsett.js';
import { lagGjengLenke, lagLenker, lagStyrekode, lesLenke, nyId, utenDeling } from './logic/deling.js';
import { kjenteSpillere, samletTabell } from './logic/historikk.js';
import { navnNøkkel } from './logic/navn.js';
import { flett } from './logic/flett.js';
import { tilCsv } from './logic/csv.js';
import { fortsettKlokke, klokkeStatus, leggTilTid, MIN, pauseKlokke, startNå } from './logic/tid.js';
import { sky } from './config.js';

const SE_INTERVALL = 3000;   // de som følger med, sjekker etter nytt så ofte
const STYR_INTERVALL = 5000; // andre som fører poeng, henter endringer så ofte
const LAGRE_ETTER = 600;     // vent litt etter siste endring før opplasting
const SYNK = 'padel.synk';   // siste versjon som både denne enheten og skyen kjente til

const app = document.querySelector('#app');
const s = {
  oppsett: lager.hentOppsett(),
  turnering: lager.hentTurnering(),
  vis: 0,
  valg: lager.hentValg(),
  gjeng: lager.hentLagretGjeng(),
  innst: lager.hentInnstillinger(),
  lokal: lager.hentLokalHistorikk(),
  skyrader: null,
  laster: false, feil: '', arbeider: false,
  filter: { periode: 'alle', format: 'alle' },
  tabellvalg: 'live', utvidet: false,
  ny: null,        // id til turneringen som nettopp ble ferdig
  retting: null,   // { id, turnering } mens gamle resultater rettes
  tv: false,
};
if (s.turnering) s.vis = s.turnering.runder.length - 1;
if (s.gjeng) s.skyrader = lager.hentMellomlager(s.gjeng.id);

const deling = { status: '', venter: null, laster: false, ...(hentSynk() ?? { id: null, sist: null, base: null }) };
let angrestabel = [];
let se = null; // { id, turnering, oppdatert, feil, fane } når siden er åpnet med en leselenke

// ---------- Historikk ----------

function historikk() {
  const fraSky = (s.skyrader ?? []).map((r) => ({ ...r, ferdig: r.turnering.avsluttet ?? r.ferdig }));
  const ider = new Set(fraSky.map((r) => r.id));
  const lokale = s.lokal.filter((r) => !ider.has(r.id) && (!r.gjeng || r.gjeng.id === s.gjeng?.id)).map((r) => ({ ...r, lokal: true }));
  return [...fraSky, ...lokale].sort((a, b) => Date.parse(a.ferdig) - Date.parse(b.ferdig));
}
const finn = (id) => historikk().find((x) => x.id === id);

function lagreLokal(liste) {
  s.lokal = liste;
  const ok = lager.lagreLokalHistorikk(liste);
  if (!ok) toast('Fikk ikke lagret på denne enheten. Lagringsplassen kan være full, eller nettleseren er i privat modus.', { feil: true });
  return ok;
}

async function lastHistorikk() {
  const g = s.gjeng;
  if (!g || !sky.påslått) return;
  s.laster = true;
  try {
    const [rader, innst] = await Promise.all([sky.hentHistorikk(g), sky.hentInnstillinger(g)]);
    if (s.gjeng?.id !== g.id) return;
    s.skyrader = rader;
    s.feil = '';
    lager.lagreMellomlager(g.id, rader);
    if (innst && Object.keys(innst).length) { s.innst = lager.rensInnstillinger(innst); lager.lagreInnstillinger(s.innst); }
    const ider = new Set(rader.map((r) => r.id));
    if (s.lokal.some((r) => ider.has(r.id))) lagreLokal(s.lokal.filter((r) => !ider.has(r.id)));
  } catch {
    s.feil = navigator.onLine === false
      ? 'Du er ikke på nett. Historikken viser det som var lagret sist.'
      : 'Fikk ikke hentet historikken. Sjekk nettet og last siden på nytt.';
  } finally {
    s.laster = false;
    if (rute().side !== 'spill' && !s.retting && !skriver()) tegn();
  }
}

// Sender ferdige turneringer som venter på nett. Samme id brukes hver gang, så ingenting lagres dobbelt.
let synker = false;
async function synkKø() {
  if (synker || !sky.påslått) return;
  synker = true;
  let sendt = false;
  for (const rad of s.lokal.filter((r) => r.venter && r.gjeng)) {
    const nøkler = { id: rad.id, kode: rad.kode };
    try {
      await sky.lagreIHistorikk({ ...rad.turnering, ...(rad.delt && { deling: nøkler }) }, rad.gjeng, new Date(rad.ferdig), nøkler);
      lagreLokal(s.lokal.map((r) => (r.id === rad.id ? { ...r, venter: false } : r)));
      sendt = true;
    } catch {
      // Prøver igjen når nettet er tilbake.
    }
  }
  synker = false;
  if (sendt) await lastHistorikk();
}

// Lagrer en endret ferdig turnering der den hører hjemme.
async function endreFerdig(id, turnering) {
  const x = finn(id);
  if (x.lokal) return lagreLokal(s.lokal.map((r) => (r.id === id ? { ...r, turnering } : r)));
  await sky.endreFerdig(id, s.gjeng, { data: turnering });
  s.skyrader = s.skyrader.map((r) => (r.id === id ? { ...r, turnering } : r));
  lager.lagreMellomlager(s.gjeng.id, s.skyrader);
  return true;
}

// ---------- Tegning ----------

function rute() {
  const [side = 'hjem', id] = location.hash.replace(/^#\/?/, '').split('/');
  return { side: ['hjem', 'spill', 'tabell', 'statistikk', 'historikk'].includes(side) ? side : 'hjem', id };
}
const gå = (sti) => { if (location.hash === `#/${sti}`) tegn(true); else location.hash = `#/${sti}`; };
const skriver = () => document.activeElement?.matches?.('input, select, textarea') || Boolean(document.querySelector('dialog[open]'));

function modell() {
  const h = historikk();
  return {
    ...s, historikk: h, skyPå: sky.påslått,
    kanStarteSist: kanStarte(s.oppsett) && s.oppsett.format !== 'egendefinert',
  };
}

function tegn(tilToppen = false) {
  const { side, id } = rute();
  const m = se ? null : modell();
  let innhold;
  let fane = side;
  if (se) innhold = tegnSe();
  else if (s.tv && s.turnering) innhold = tvSide(s.turnering, { lenke: s.turnering.deling && lenker().se, tilbake: () => { s.tv = false; tegn(); } });
  else if (side === 'historikk' && id) innhold = tegnResultat(id, m);
  else if (side === 'historikk') innhold = historikkSide(m, h);
  else if (side === 'tabell') innhold = tabellSide(m, h);
  else if (side === 'statistikk') innhold = statistikkSide(m, h);
  else if (side === 'spill') innhold = s.turnering ? turneringSide(s.turnering, spillvalg(), h) : oppsettSide(s.oppsett, oppsettdata(m), h);
  else innhold = hjemSide(m, h);

  const y = window.scrollY;
  const skjermfyll = se?.fane === 'tv' || (s.tv && s.turnering);
  document.body.classList.toggle('tv-modus', Boolean(skjermfyll));
  app.replaceChildren(...[
    !skjermfyll && topp({ fane, tema: s.valg.tema, byttTema, uten: Boolean(se) }), innhold,
    !skjermfyll && !se && bunnmeny(fane)].filter(Boolean));
  window.scrollTo({ top: tilToppen ? 0 : y, behavior: 'instant' });
  tikk(se ? se.turnering : s.turnering);
  holdVåken();
}

const spillvalg = () => ({
  vis: s.vis, lyd: s.valg.lyd, vibrasjon: s.valg.vibrasjon, kanAngre: angrestabel.length > 0,
  status: deling.status || (s.turnering.deling ? '' : 'Lagres på denne enheten underveis.'),
  avsluttTekst: s.gjeng ? `Turneringen lagres i historikken til ${s.gjeng.navn}.` : 'Turneringen lagres i historikken på denne enheten.',
});

function oppsettdata(m) {
  const turneringer = m.historikk.map((x) => x.turnering);
  const siste = turneringer.at(-1)?.oppsett;
  return {
    kjente: kjenteSpillere(turneringer),
    forrige: siste ? aktive(siste) : [],
    styrke: { get: (n) => styrke().get(navnNøkkel(n)), size: turneringer.length },
  };
  function styrke() { return (styrke.m ??= new Map(samletTabell(turneringer).map((r) => [navnNøkkel(r.navn), r.prosent / 100]))); }
}

function tegnResultat(id, m) {
  const x = finn(id);
  if (!x) return el('main', { class: 'side smal' }, tomSide('Fant ikke turneringen', m.laster ? 'Henter historikken …' : 'Den kan være slettet, eller ligge på en annen enhet.', knapp('Til historikken', () => gå('historikk'), { type: 'dempet' })));
  const rediger = s.retting?.id === id ? s.retting.turnering : null;
  return resultatSide(x, {
    ny: s.ny === id, venter: x.venter, rediger, gjengnavn: s.gjeng?.navn,
    kanLeggesIGjeng: Boolean(s.gjeng && x.lokal && !x.venter && sky.påslått),
  }, resultathandlinger(x));
}

// ---------- Turneringen som pågår ----------

// Alle endringer går gjennom her: angre, lagring og opplasting.
function sett(ny, { angre = true, merke = null } = {}) {
  if (angre && s.turnering) {
    const sist = angrestabel.at(-1);
    // Flere tastetrykk i samme felt er én handling.
    if (!merke || sist?.merke !== merke || Date.now() - sist.tid > 4000) angrestabel.push({ turnering: s.turnering, vis: s.vis, merke, tid: Date.now() });
    else sist.tid = Date.now();
    angrestabel = angrestabel.slice(-30);
  }
  s.turnering = ny;
  lager.lagreTurnering(ny);
  planleggOpplasting();
}

// Oppdaterer tabell og knapper uten å røre kampkortene, så feltet man skriver i, beholder fokus.
function oppdaterRundt() {
  const t = s.turnering;
  const gammel = document.getElementById('live-tabell');
  if (gammel) {
    const før = plasser(gammel);
    const ny = tabellKort(t);
    gammel.replaceWith(ny);
    flytt(ny, før);
  }
  document.getElementById('utslagplass')?.replaceChildren(...[utslagKort(t)].flat().filter(Boolean));
  document.getElementById('runde-handling')?.replaceWith(rundeHandling(t, h));
  const a = document.getElementById('angre');
  if (a) a.disabled = angrestabel.length === 0;
}

function føring(lagNy, ri, ki, merke) {
  const ny = lagNy();
  if (erUtslag(ny.oppsett.format) && ri < ny.runder.length - 1 && !erUtslagGyldig(ny.oppsett, ny.runder)) {
    toast('Det ville endret hvem som gikk videre, og de kampene er alt satt opp. Bruk Angre til du er tilbake i runden.', { feil: true });
  } else {
    sett(ny, { merke });
    oppdaterRundt();
  }
  return s.turnering.runder[ri].kamper[ki];
}

function visSisteRunde() {
  s.vis = s.turnering.runder.length - 1;
  tegn(true);
}

async function start(oppsett = s.oppsett) {
  if (!kanStarte(oppsett)) return;
  if (s.turnering) {
    if (!(await bekreft('Det pågår en turnering', 'Avslutt den før du starter en ny. Resultatene blir lagret i historikken.', 'Avslutt og lagre'))) return;
    if (!(await avsluttStille())) return;
  }
  let egne = null;
  if (oppsett.format === 'egendefinert') {
    egne = await velgKamper(oppsett.spillere, oppsett.baner);
    if (!egne) return;
  }
  Object.assign(deling, { status: '', id: null, sist: null, base: null });
  angrestabel = [];
  s.ny = null;
  sett(startTurnering(oppsett, Math.random, new Date(), egne), { angre: false });
  s.vis = 0;
  gå('spill');
  låsOppLyd();
}

async function lagNesteRunde() {
  const t = s.turnering;
  const st = turneringStatus(t);
  if (st.mangler > 0) {
    const tekst = st.mangler === 1 ? '1 kamp mangler resultat.' : `${st.mangler} kamper mangler resultat.`;
    if (erUtslag(t.oppsett.format)) return beskjed('Før resultatene først', `${tekst} Vinnerne avgjør hvem som møtes i neste runde.`);
    const avhengig = !forhåndsvisNeste(t) && t.oppsett.format !== 'egendefinert' ? ' Neste runde settes opp etter resultatene.' : '';
    if (!(await bekreft('Gå videre uten alle resultater?', `${tekst}${avhengig} Du kan føre dem senere ved å gå tilbake til runden.`, 'Gå videre'))) return;
  }
  let egne = null;
  if (t.oppsett.format === 'egendefinert') {
    egne = await velgKamper(aktive(t.oppsett), t.oppsett.baner);
    if (!egne) return;
  }
  if (s.turnering.runder.length !== t.runder.length) return; // noen andre rakk det først
  sett(nesteRunde(s.turnering, Math.random, new Date(), egne));
  visSisteRunde();
}

async function golden() {
  const st = turneringStatus(s.turnering);
  if (st.mangler > 0 && !(await bekreft('Gå videre uten alle resultater?', 'Finalistene velges fra tabellen slik den er nå.', 'Spill Golden Match'))) return;
  sett(leggTilGolden(s.turnering));
  visSisteRunde();
}

async function byttSpiller() {
  const t = s.turnering;
  const ut = await dialog('Hvem skal ut?', (lukk) => el('div', { class: 'brikker' }, aktive(t.oppsett).map((n) => knapp(n, () => lukk(n), { type: 'dempet' }))));
  if (!ut) return;
  const inne = new Set(aktive(t.oppsett).map(navnNøkkel));
  const forslag = kjenteSpillere([...historikk().map((x) => x.turnering), t]).filter((n) => !inne.has(navnNøkkel(n))).slice(0, 12);
  const inn = await spørTekst(`Hvem spiller i stedet for ${ut}?`, { etikett: 'Navn', ja: 'Bytt', forslag, tekst: 'Den nye overtar plassen i kampene som ikke er ferdige. Resultatene til nå blir stående.' });
  if (!inn) return;
  try {
    sett(erstattSpiller(s.turnering, ut, inn));
    tegn();
    toast(`${inn} spiller nå i stedet for ${ut}.`);
  } catch (e) {
    toast(e.message, { feil: true });
  }
}

function angre() {
  const f = angrestabel.pop();
  if (!f) return;
  s.vis = Math.min(f.vis, f.turnering.runder.length - 1);
  sett({ ...f.turnering, ...(s.turnering.deling && { deling: s.turnering.deling }) }, { angre: false });
  tegn();
  toast('Siste handling er angret.');
}

async function avslutt() {
  const st = turneringStatus(s.turnering);
  const utenResultat = s.turnering.runder.every((r) => r.kamper.every((k) => k.poeng1 == null || k.poeng2 == null));
  if (utenResultat) {
    if (!(await bekreft('Forkaste turneringen?', 'Ingen resultater er ført, så det er ingenting å lagre.', 'Forkast', { farlig: true }))) return;
    rydd();
    return gå('hjem');
  }
  const hvor = s.gjeng ? `historikken til ${s.gjeng.navn}` : 'historikken på denne enheten';
  const mangler = st.mangler ? ` ${st.mangler === 1 ? '1 kamp' : `${st.mangler} kamper`} uten resultat teller ikke.` : '';
  if (!(await bekreft('Avslutte turneringen?', `Resultatet lagres i ${hvor}.${mangler}`, 'Avslutt'))) return;
  const id = await avsluttStille();
  if (!id) return;
  s.ny = id;
  gå(`historikk/${id}`);
  konfetti();
}

function rydd() {
  clearTimeout(deling.venter);
  Object.assign(deling, { venter: null, status: '', id: null, sist: null, base: null });
  lagreSynk();
  s.turnering = null;
  s.vis = 0;
  angrestabel = [];
  lager.slettTurnering();
}

// Lagrer lokalt først, så ingenting går tapt om nettet er borte. Så sendes den til gjengen.
async function avsluttStille() {
  while (deling.laster) await new Promise((ok) => setTimeout(ok, 100));
  if (s.turnering?.deling) await lastOpp(); // ta med det andre har ført
  if (!s.turnering) return null;
  const { deling: d, plan, klokke, ...resten } = s.turnering;
  const turnering = { ...resten, avsluttet: new Date().toISOString() };
  const id = d?.id ?? nyId();
  const rad = {
    id, kode: d?.kode ?? lagStyrekode(), delt: Boolean(d), turnering, ferdig: turnering.avsluttet,
    gjeng: s.gjeng, venter: Boolean(s.gjeng && sky.påslått),
  };
  if (!lagreLokal([...s.lokal.filter((r) => r.id !== id), rad])) return null;
  if (d && !s.gjeng) sky.lastOpp({ ...turnering, deling: d }).catch(() => toast('De som følger med, ser ikke sluttresultatet, fordi du er uten nett.', { feil: true }));
  rydd();
  synkKø();
  return id;
}

// ---------- Deling av turneringen som pågår ----------

function hentSynk() {
  try { return JSON.parse(localStorage.getItem(SYNK)); } catch { return null; }
}
function lagreSynk() {
  try { localStorage.setItem(SYNK, JSON.stringify({ id: deling.id, sist: deling.sist, base: deling.base })); } catch { /* fletting virker til siden lukkes */ }
}
const settBase = (id, turnering, sist) => { Object.assign(deling, { id, base: turnering, sist }); lagreSynk(); };
const lenker = () => lagLenker(location.href, s.turnering.deling.id, s.turnering.deling.kode);

function visStatus(tekst) {
  deling.status = tekst;
  const node = document.getElementById('sky-status');
  if (node) node.textContent = tekst;
}

async function del() {
  if (!sky.påslått) return beskjed('Deling er ikke satt opp', 'Turneringen ligger bare på denne enheten.');
  if (!s.turnering.deling) {
    visStatus('Deler …');
    try {
      const sendt = s.turnering;
      const info = await sky.opprett(sendt);
      s.turnering = { ...s.turnering, deling: info };
      lager.lagreTurnering(s.turnering);
      settBase(info.id, utenDeling(sendt), null);
      visStatus('Lagret og delt');
      planleggOpplasting();
    } catch {
      visStatus('');
      return toast('Fikk ikke delt turneringen. Sjekk nettet og prøv igjen.', { feil: true });
    }
  }
  return delTurnering(lenker());
}

function planleggOpplasting() {
  if (!s.turnering?.deling || !sky.påslått) return;
  clearTimeout(deling.venter);
  visStatus('Lagrer …');
  deling.venter = setTimeout(lastOpp, LAGRE_ETTER);
}

function taImot(turnering) {
  const før = s.turnering;
  const varPåSiste = s.vis === før.runder.length - 1;
  s.turnering = { ...turnering, deling: før.deling };
  lager.lagreTurnering(s.turnering);
  if (varPåSiste || s.vis >= turnering.runder.length) s.vis = turnering.runder.length - 1;
  if (!skriver()) tegn();
  else oppdaterRundt();
}

async function lastOpp() {
  clearTimeout(deling.venter);
  if (deling.laster) { deling.venter = setTimeout(lastOpp, 300); return; }
  if (!s.turnering?.deling) { deling.venter = null; return; }
  deling.laster = true;
  const { id, kode } = s.turnering.deling;
  if (deling.id !== id) Object.assign(deling, { id, sist: null, base: null });
  try {
    for (let forsøk = 0; ; forsøk++) {
      const sendt = s.turnering;
      const oppdatert = await sky.lastOpp(sendt, deling.sist);
      if (oppdatert !== null) {
        settBase(id, utenDeling(sendt), oppdatert);
        deling.venter = null;
        visStatus('Lagret og delt');
        if (s.turnering !== sendt && s.turnering) planleggOpplasting();
        break;
      }
      // Noen andre har lagret siden sist: hent, flett og prøv igjen.
      const svar = await sky.hent(id, kode);
      if (!svar || forsøk > 5) throw new Error('Fikk ikke flettet');
      if (svar.turnering.avsluttet) { ferdigAnnetSted(svar.turnering); break; }
      const flettet = flett(deling.base, utenDeling(s.turnering), svar.turnering);
      settBase(id, svar.turnering, svar.oppdatert);
      if (JSON.stringify(flettet) !== JSON.stringify(utenDeling(s.turnering))) taImot(flettet);
    }
  } catch {
    visStatus('Ikke på nett. Endringene er trygge her og sendes når nettet er tilbake.');
    deling.venter = setTimeout(lastOpp, 4000);
  }
  deling.laster = false;
}

// En annen med redigeringslenken avsluttet turneringen.
function ferdigAnnetSted(turnering) {
  const { id, kode } = s.turnering.deling;
  lagreLokal([...s.lokal.filter((r) => r.id !== id), { id, kode, delt: true, turnering, ferdig: turnering.avsluttet, gjeng: null, venter: false }]);
  rydd();
  s.ny = id;
  toast('Turneringen er avsluttet på en annen mobil.');
  gå(`historikk/${id}`);
  lastHistorikk();
}

async function hentFraAndre() {
  if (!s.turnering?.deling || deling.venter || deling.laster || document.hidden || skriver()) return;
  const { id, kode } = s.turnering.deling;
  try {
    const svar = await sky.hent(id, kode);
    if (!svar || deling.venter || deling.laster || s.turnering?.deling?.id !== id || svar.oppdatert === deling.sist) return;
    if (svar.turnering.avsluttet) return ferdigAnnetSted(svar.turnering);
    const lokal = utenDeling(s.turnering);
    const flettet = flett(deling.id === id ? deling.base : null, lokal, svar.turnering);
    settBase(id, svar.turnering, svar.oppdatert);
    if (JSON.stringify(flettet) !== JSON.stringify(lokal)) { angrestabel = []; taImot(flettet); }
    if (JSON.stringify(flettet) !== JSON.stringify(svar.turnering)) planleggOpplasting();
  } catch {
    // Prøver igjen neste gang.
  }
}

// ---------- Leselenke ----------

function tegnSe() {
  if (!se.turnering) return el('main', { class: 'side smal' }, tomSide(se.feil ? 'Fant ikke turneringen' : 'Henter turneringen …', se.feil ?? '', se.feil && el('a', { class: 'knapp', href: location.pathname }, 'Lag din egen turnering')));
  const t = se.turnering;
  if (t.avsluttet) return resultatSide({ id: se.id, turnering: t, ferdig: t.avsluttet }, { kunLese: true }, {});
  const seH = { velgRunde: (i) => { se.vis = i; tegn(); } };
  const bytt = (f) => { se.fane = f; tegn(true); };
  if (se.fane === 'tv') return tvSide(t, { lenke: lagLenker(location.href, se.id, '').se, tilbake: () => bytt('kamper') });
  const status = `Du følger turneringen. Sist endret ${new Date(se.oppdatert).toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit', hour12: false })}.`;
  const knapper = el('div', { class: 'side se-valg' }, el('div', { class: 'segment', role: 'group', 'aria-label': 'Visning' },
    [['kamper', 'Kamper'], ['tabell', 'Tabell'], ['tv', 'TV']].map(([i, n]) => el('button', { type: 'button', 'aria-pressed': String(se.fane === i), onclick: () => bytt(i) }, n))));
  return el('div', {}, knapper, se.fane === 'tabell'
    ? el('main', { class: 'side' }, el('h1', {}, t.navn || 'Tabell'), tabellKort(t), utslagKort(t))
    : turneringSide(t, { vis: se.vis, kunLese: true, status }, seH));
}

async function hentForSe() {
  if (document.hidden && se.turnering) return;
  try {
    const svar = await sky.hent(se.id);
    if (!svar) se.feil = 'Lenken er feil, eller turneringen er slettet.';
    else if (svar.oppdatert !== se.oppdatert) {
      const forrige = se.turnering;
      const før = document.getElementById('live-tabell') && plasser(document.getElementById('live-tabell'));
      const påSiste = !forrige || se.vis === forrige.runder.length - 1;
      Object.assign(se, { turnering: svar.turnering, oppdatert: svar.oppdatert, feil: null });
      if (påSiste || se.vis >= svar.turnering.runder.length) se.vis = svar.turnering.runder.length - 1;
      tegn();
      if (før) flytt(document.getElementById('live-tabell') ?? app, før);
      if (forrige && !forrige.avsluttet && svar.turnering.avsluttet) konfetti();
      return;
    } else return;
  } catch {
    if (se.turnering) return;
    se.feil = 'Fikk ikke kontakt. Sjekk nettet, så prøver siden igjen.';
  }
  tegn();
}

// ---------- Gjeng ----------

async function lagGjeng(navn) {
  Object.assign(s, { arbeider: true, feil: '' });
  tegn();
  try {
    s.gjeng = await sky.opprettGjeng(navn);
    lager.lagreGjeng(s.gjeng);
    s.skyrader = [];
    if (s.innst.liga.på || s.innst.sesonger.length) sky.lagreInnstillinger(s.gjeng, s.innst).catch(() => {});
    if (s.lokal.some((r) => !r.gjeng) && await bekreft('Ta med tidligere turneringer?', `Turneringene på denne enheten kan lagres i ${navn}, så alle ser dem.`, 'Ta med', { nei: 'Ikke nå' })) leggIGjeng(() => true);
  } catch {
    s.feil = 'Fikk ikke laget gjengen. Sjekk nettet og prøv igjen.';
    toast(s.feil, { feil: true });
  }
  s.arbeider = false;
  tegn();
}

function leggIGjeng(test) {
  lagreLokal(s.lokal.map((r) => (!r.gjeng && test(r) ? { ...r, gjeng: s.gjeng, venter: true } : r)));
  tegn();
  synkKø().then(() => { if (!s.lokal.some((r) => r.venter)) toast(`Lagret i ${s.gjeng.navn}.`); });
}

async function koblFra() {
  if (!(await bekreft(`Koble fra ${s.gjeng.navn}?`, 'Historikken blir liggende hos gjengen, og du kommer tilbake med gjenglenken.', 'Koble fra', { farlig: true }))) return;
  lager.glemGjeng();
  Object.assign(s, { gjeng: null, skyrader: null, feil: '' });
  tegn();
}

async function åpneGjengLenke({ id, kode }) {
  try {
    const navn = await sky.hentGjeng({ id, kode });
    if (!navn) return beskjed('Fant ikke gjengen', 'Lenken kan være feil. Be om en ny.');
    if (s.gjeng?.id === id) return lastHistorikk();
    const ok = await bekreft(s.gjeng ? `Bytte til ${navn}?` : `Bli med i ${navn}?`,
      [s.gjeng ? `Denne enheten er koblet til ${s.gjeng.navn} nå.` : null, `Turneringer du avslutter, lagres hos ${navn}, og alle med gjenglenken kan se dem.`].filter(Boolean), s.gjeng ? 'Bytt' : 'Bli med');
    if (!ok) return;
    s.gjeng = { id, kode, navn };
    lager.lagreGjeng(s.gjeng);
    s.skyrader = null;
    s.laster = true;
    tegn();
    await lastHistorikk();
  } catch {
    toast('Fikk ikke åpnet gjengen. Sjekk nettet og prøv lenken på nytt.', { feil: true });
  }
}

async function åpneStyrelenke({ id, kode }) {
  if (s.turnering?.deling?.id === id) return gå('spill');
  try {
    const svar = await sky.hent(id, kode);
    if (!svar) return beskjed('Fant ikke turneringen', 'Lenken kan være feil. Be om en ny.');
    if (svar.turnering.avsluttet) return beskjed('Turneringen er avsluttet', 'Resultatet ligger i historikken til gjengen.');
    if (s.turnering) {
      if (!(await bekreft('Åpne den delte turneringen?', 'Turneringen som pågår på denne enheten, avsluttes og lagres i historikken.', 'Åpne'))) return;
      if (!(await avsluttStille())) return;
    }
    settBase(id, svar.turnering, svar.oppdatert);
    s.turnering = { ...svar.turnering, deling: { id, kode } };
    lager.lagreTurnering(s.turnering);
    s.vis = s.turnering.runder.length - 1;
    gå('spill');
  } catch {
    toast('Fikk ikke åpnet turneringen. Sjekk nettet og prøv lenken på nytt.', { feil: true });
  }
}

async function liga() {
  const ny = await ligaDialog(s.innst, lager.F1_POENG);
  if (ny) settInnstillinger(ny);
}
async function settInnstillinger(ny, stille = false) {
  s.innst = lager.rensInnstillinger(ny);
  lager.lagreInnstillinger(s.innst);
  if (s.filter.periode.startsWith('sesong:')) s.filter.periode = 'alle';
  tegn();
  if (s.gjeng && sky.påslått && !stille) {
    try { await sky.lagreInnstillinger(s.gjeng, s.innst); toast('Lagret for hele gjengen.'); } catch (e) { toast(e.message, { feil: true }); }
  }
}

// ---------- Ferdige turneringer ----------

function resultathandlinger(x) {
  const rett = (lagNy, ri, ki) => { s.retting.turnering = lagNy(s.retting.turnering); return s.retting.turnering.runder[ri].kamper[ki]; };
  return {
    gå, nyTurnering: h.nyTurnering,
    delBilde: () => bildeDialog(x),
    spillIgjen: () => {
      const o = x.turnering.oppsett;
      h.endre({ ...lager.rensOppsett({ ...o, spillere: aktive(o) }), navn: '' }, null, false);
      gå('spill');
    },
    leggIGjeng: () => leggIGjeng((r) => r.id === x.id),
    startRetting: () => { s.retting = { id: x.id, turnering: x.turnering }; tegn(); },
    avbrytRetting: () => { s.retting = null; tegn(); },
    rett: (ri, ki, lag, v) => rett((t) => settResultat(t, ri, ki, lag, v), ri, ki),
    rettSteg: (ri, ki, lag, n) => rett((t) => justerResultat(t, ri, ki, lag, n), ri, ki),
    hentRettet: (ri, ki) => s.retting.turnering.runder[ri].kamper[ki],
    lagreRetting: async () => {
      const t = s.retting.turnering;
      if (erUtslag(t.oppsett.format) && !erUtslagGyldig(t.oppsett, t.runder)) return beskjed('Kan ikke lagre', 'Rettelsen endrer hvem som gikk videre i sluttspillet, og da stemmer ikke kampene som ble spilt etterpå.');
      try {
        if (!(await endreFerdig(x.id, t))) return;
        s.retting = null;
        tegn();
        toast('Rettelsene er lagret, og statistikken er regnet ut på nytt.');
      } catch (e) {
        beskjed('Rettelsene er ikke lagret', e.message);
      }
    },
    giNavn: async () => {
      const navn = await spørTekst('Navn på turneringen', { etikett: 'Navn', verdi: x.turnering.navn ?? '' });
      if (!navn) return;
      try { if (await endreFerdig(x.id, { ...x.turnering, navn })) tegn(); } catch (e) { beskjed('Navnet er ikke lagret', e.message); }
    },
    csv: () => {
      const url = URL.createObjectURL(new Blob([tilCsv(x.turnering, x.ferdig)], { type: 'text/csv;charset=utf-8' }));
      const a = el('a', { href: url, download: `padel-${x.ferdig.slice(0, 10)}.csv` });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    },
    slett: async () => {
      const hvor = x.lokal ? '' : ` Den forsvinner for alle i ${s.gjeng.navn}.`;
      if (!(await bekreft('Slette turneringen?', `Resultatene tas også ut av tabeller og statistikk.${hvor}`, 'Slett', { farlig: true }))) return;
      try {
        if (x.lokal) {
          const rad = s.lokal.find((r) => r.id === x.id);
          lagreLokal(s.lokal.filter((r) => r.id !== x.id));
          gå('historikk');
          toast('Turneringen er slettet.', { handling: 'Angre', utfør: () => { lagreLokal([...s.lokal, rad]); tegn(); synkKø(); } });
        } else {
          await sky.endreFerdig(x.id, s.gjeng, { slettet: true });
          s.skyrader = s.skyrader.filter((r) => r.id !== x.id);
          lager.lagreMellomlager(s.gjeng.id, s.skyrader);
          gå('historikk');
          toast('Turneringen er slettet.', { handling: 'Angre', utfør: async () => {
            try { await sky.endreFerdig(x.id, s.gjeng, { slettet: false }); await lastHistorikk(); tegn(); } catch (e) { beskjed('Fikk ikke angret', e.message); }
          } });
        }
      } catch (e) {
        beskjed('Turneringen er ikke slettet', e.message);
      }
    },
  };
}

// ---------- Handlinger sidene bruker ----------

const klokkeEndring = (f) => () => { if (s.turnering?.klokke) { sett({ ...s.turnering, klokke: f(s.turnering.klokke) }, { angre: false }); låsOppLyd(); tegn(); } };
const settValg = (v) => { Object.assign(s.valg, v); lager.lagreValg(s.valg); };

const h = {
  gå, tegn: () => tegn(), start: () => start(), avslutt, golden, byttSpiller, angre, del, liga, lagGjeng,
  nesteRunde: lagNesteRunde,
  endre: (o, fokus, tegnNå = true) => {
    s.oppsett = o;
    lager.lagreOppsett(o);
    if (!tegnNå) return;
    tegn();
    if (fokus) document.getElementById(fokus)?.focus({ preventScroll: true });
  },
  startSomSist: () => start(),
  nyTurnering: async () => {
    if (s.turnering) {
      if (!(await bekreft('Det pågår en turnering', 'Avslutt den før du starter en ny. Resultatene blir lagret i historikken.', 'Avslutt og lagre'))) return;
      if (!(await avsluttStille())) return;
    }
    gå('spill');
  },
  velgRunde: (i) => { s.vis = i; tegn(); },
  settPoeng: (ri, ki, lag, v) => føring(() => settResultat(s.turnering, ri, ki, lag, v), ri, ki, `${ri}-${ki}-${lag}`),
  juster: (ri, ki, lag, n) => føring(() => justerResultat(s.turnering, ri, ki, lag, n), ri, ki, `${ri}-${ki}-steg`),
  hentKamp: (ri, ki) => s.turnering.runder[ri].kamper[ki],
  tv: () => { s.tv = true; tegn(true); },
  klokke: {
    pause: klokkeEndring((k) => pauseKlokke(k)), fortsett: klokkeEndring((k) => fortsettKlokke(k)),
    startNå: klokkeEndring((k) => startNå(k)), merTid: klokkeEndring((k) => leggTilTid(k, 2 * MIN)),
    byttLyd: () => { settValg({ lyd: !s.valg.lyd }); låsOppLyd(); if (s.valg.lyd) pip(1); tegn(); },
    byttVibrasjon: () => { settValg({ vibrasjon: !s.valg.vibrasjon }); if (s.valg.vibrasjon) navigator.vibrate?.(100); tegn(); },
  },
  velgTabell: (v) => { s.tabellvalg = v; tegn(); },
  visSammenlagt: () => { s.tabellvalg = 'samlet'; gå('tabell'); },
  visRekorder: () => { velgDel('hall'); gå('statistikk'); },
  settFilter: (f) => { s.filter = f; tegn(); },
  utvid: () => { s.utvidet = !s.utvidet; tegn(); },
  byttShame: () => settInnstillinger({ ...s.innst, shame: !s.innst.shame }, true),
  visGjengLenke: () => delGjeng(s.gjeng, lagGjengLenke(location.href, s.gjeng.id, s.gjeng.kode), koblFra),
  leggAlleIGjeng: () => leggIGjeng(() => true),
};

// ---------- Utseende, lyd og skjerm ----------

function settTema() {
  const mørk = s.valg.tema === 'mørk' || (s.valg.tema === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.tema = mørk ? 'mørk' : 'lys';
}
function byttTema() {
  settValg({ tema: { auto: 'lys', lys: 'mørk', mørk: 'auto' }[s.valg.tema] });
  settTema();
  tegn();
  toast({ auto: 'Følger innstillingen på enheten.', lys: 'Lyst utseende.', mørk: 'Mørkt utseende.' }[s.valg.tema], { ms: 1800 });
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', settTema);

let lyd = null;
// iPhone tillater bare lyd etter et trykk på siden.
function låsOppLyd() {
  try {
    lyd ??= new (window.AudioContext ?? window.webkitAudioContext)();
    if (lyd.state === 'suspended') lyd.resume();
  } catch { /* ingen lyd */ }
}
document.addEventListener('pointerdown', () => { if (s.turnering && s.valg.lyd) låsOppLyd(); });
function pip(antall) {
  if (!lyd) return;
  for (let i = 0; i < antall; i++) {
    const t = lyd.currentTime + i * 0.35;
    const o = lyd.createOscillator();
    const g = lyd.createGain();
    o.type = 'square';
    o.frequency.value = antall > 1 ? 880 : 660;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    o.connect(g).connect(lyd.destination);
    o.start(t);
    o.stop(t + 0.3);
  }
}

// Holder skjermen på mens turneringen vises, der nettleseren støtter det.
let våken = null;
async function holdVåken() {
  const vil = !document.hidden && Boolean(se?.fane === 'tv' || (s.turnering && !se && rute().side === 'spill'));
  try {
    if (vil && !våken && navigator.wakeLock) { våken = await navigator.wakeLock.request('screen'); våken.addEventListener('release', () => { våken = null; }); }
    else if (!vil && våken) await våken.release();
  } catch { våken = null; }
}

// Varsler én gang per klokke, også når man kommer tilbake til siden like etterpå.
const varslet = new Set();
function varsle(status) {
  const k = s.turnering?.klokke;
  if (!status?.går || !k || se) return;
  const si = (hva, antall, tekst) => {
    const id = `${hva}${k.varighet}-${k.ekstra}-${s.turnering.runder.length}-${s.turnering.startet}`;
    if (varslet.has(id)) return;
    varslet.add(id);
    if (s.valg.lyd) pip(antall);
    if (s.valg.vibrasjon) navigator.vibrate?.(antall > 1 ? [300, 150, 300, 150, 500] : 200);
    toast(tekst);
  };
  if (status.ferdig) { if (status.brukt - status.total < MIN) si('slutt', 3, 'Tiden er ute. Før resultatene.'); }
  else if (!status.venter && status.igjen <= MIN && status.total > 2 * MIN) si('snart', 1, 'Ett minutt igjen av runden.');
}

// ---------- Oppstart ----------

settTema();
const lenke = lesLenke(location.hash);
if (lenke && !sky.påslått) {
  se = { id: null, turnering: null, feil: 'Deling er ikke satt opp på denne siden.' };
  tegn();
} else if (lenke?.modus === 'se') {
  se = { id: lenke.id, turnering: null, oppdatert: null, feil: null, vis: 0, fane: lenke.vis ?? 'kamper' };
  tegn();
  hentForSe();
  setInterval(hentForSe, SE_INTERVALL);
} else {
  if (lenke) history.replaceState(null, '', `${location.pathname}#/hjem`); // fjern koden fra adresselinjen
  s.laster = Boolean(s.gjeng && sky.påslått && !s.skyrader);
  tegn();
  if (lenke?.modus === 'styr') åpneStyrelenke(lenke);
  if (lenke?.modus === 'gjeng') åpneGjengLenke(lenke);
  else lastHistorikk();
  synkKø();
  if (s.turnering?.deling) planleggOpplasting();
  if (sky.påslått) {
    setInterval(hentFraAndre, STYR_INTERVALL);
    window.addEventListener('online', () => { synkKø(); if (deling.venter) lastOpp(); if (s.feil) lastHistorikk(); });
  }
}

setInterval(() => varsle(tikk(se ? se.turnering : s.turnering)), 500);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { tikk(se ? se.turnering : s.turnering); if (se) hentForSe(); else hentFraAndre(); } holdVåken(); });

window.addEventListener('hashchange', () => {
  if (lesLenke(location.hash)) return location.reload(); // ny delt lenke i samme fane
  if (se) return;
  s.tv = false;
  s.retting = null;
  document.querySelector('dialog[open]')?.close();
  if (s.ny && !location.hash.endsWith(s.ny)) s.ny = null;
  tegn(true);
});

if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
