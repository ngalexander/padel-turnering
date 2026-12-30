import { el } from './ui/dom.js';
import { oppsettSide } from './ui/oppsettSide.js';
import { turneringSide, tabellSeksjon } from './ui/turneringSide.js';
import { gjengKort, gjengSide, historikkBanner } from './ui/gjengSide.js';
import {
  hentOppsett, lagreOppsett, hentTurnering, lagreTurnering, slettTurnering,
  lagreGjeng, hentLagretGjeng, glemGjeng,
} from './logic/lagring.js';
import { startTurnering, nesteRunde, kanStarte } from './logic/turnering.js';
import { settResultat, manglerResultat } from './logic/poeng.js';
import { lagLenker, lagGjengLenke, lesLenke, utenDeling } from './logic/deling.js';
import { kjenteSpillere } from './logic/historikk.js';
import { formaterKlokke, tidSiden } from './logic/tid.js';
import { sky } from './config.js';

const SE_INTERVALL = 3000;   // se-lenken sjekker etter nytt så ofte
const STYR_INTERVALL = 5000; // andre som styrer, henter endringer så ofte
const LAGRE_ETTER = 600;     // vent litt etter siste tastetrykk før opplasting

const app = document.querySelector('#app');
let oppsett = hentOppsett();
let turnering = hentTurnering();
let visIndeks = turnering ? turnering.runder.length - 1 : 0;

// Delt visning (se-lenke): bare lesing.
let seModus = null; // { id, turnering, oppdatert, feil }

// Gjengen denne enheten er koblet til, og historikken dens.
const gjeng = { gjeng: hentLagretGjeng(), historikk: null, laster: false, feil: '', arbeider: false };
let visning = null; // null = vanlig, { type: 'gjeng' } eller { type: 'historikk', indeks }

// Deling for den som styrer.
const deling = { status: '', arbeider: false, venter: null, sistKjent: null };

// ---------- Tegning ----------

const tid = (iso) => new Date(iso).toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

function topp() {
  return el('header', { class: 'topp' },
    el('span', { class: 'ball', 'aria-hidden': 'true' }),
    el('h1', {}, 'Padel med gjengen'));
}

function tegn({ fokus, melding } = {}) {
  let innhold;
  if (seModus) {
    innhold = seModus.turnering
      ? turneringSide(seModus.turnering, visIndeks, { velgRunde }, {
          kunLese: true,
          sistOppdatert: seModus.oppdatert ? tid(seModus.oppdatert) : null,
        })
      : el('main', { class: 'innhold' },
          el('section', { class: 'kort' },
            el('h2', {}, seModus.feil ? 'Fant ikke turneringen' : 'Henter turneringen …'),
            seModus.feil && el('p', {}, seModus.feil),
            seModus.feil && el('a', { href: location.pathname, class: 'knapp' }, 'Lag din egen turnering')));
  } else if (visning?.type === 'gjeng' && gjeng.gjeng) {
    innhold = gjengSide(gjeng, { tilbake: () => vis(null), visTurnering: (i) => vis({ type: 'historikk', indeks: i }) });
  } else if (visning?.type === 'historikk' && gjeng.historikk?.[visning.indeks]) {
    const h = gjeng.historikk[visning.indeks];
    innhold = el('div', {},
      el('div', { class: 'innhold tilbake-rad' },
        el('button', { class: 'tilbake', type: 'button', onclick: () => vis({ type: 'gjeng' }) }, `← Til ${gjeng.gjeng.navn}`)),
      turneringSide(h.turnering, visIndeks, { velgRunde }, { kunLese: true, banner: historikkBanner(h.ferdig), ferdig: h.ferdig }));
  } else if (turnering) {
    innhold = turneringSide(
      turnering, visIndeks,
      { velgRunde, nesteRunde: lagNesteRunde, avslutt, settPoeng, hentKamp, del },
      {
        deling: delingsInfo(),
        avsluttTekst: gjeng.gjeng && sky.påslått
          ? `Turneringen lagres i historikken til ${gjeng.gjeng.navn}.`
          : 'Rundene slettes fra denne enheten. Lag en gjeng på forsiden for å ta vare på dem.',
      }
    );
  } else {
    innhold = oppsettSide(oppsett, endre, start, melding, {
      gjengKort: sky.påslått ? gjengKort(gjengInfo(), { lagGjeng, visGjeng: () => vis({ type: 'gjeng' }), glemGjeng: koblFra }) : null,
      kjente: gjeng.historikk ? kjenteSpillere(gjeng.historikk.map((h) => h.turnering)) : [],
    });
  }
  app.replaceChildren(topp(), innhold);
  if (fokus) document.getElementById(fokus)?.focus();
}

function delingsInfo() {
  return {
    påslått: sky.påslått,
    arbeider: deling.arbeider,
    status: deling.status,
    lenker: turnering?.deling ? lagLenker(location.href, turnering.deling.id, turnering.deling.kode) : null,
  };
}

function gjengInfo() {
  return { ...gjeng, lenke: gjeng.gjeng ? lagGjengLenke(location.href, gjeng.gjeng.id, gjeng.gjeng.kode) : '' };
}

function vis(ny) {
  visning = ny;
  if (ny?.type === 'historikk') visIndeks = gjeng.historikk[ny.indeks].turnering.runder.length - 1;
  else if (turnering) visIndeks = Math.min(visIndeks, turnering.runder.length - 1);
  tegn();
  window.scrollTo({ top: 0 });
  if (ny?.type === 'gjeng') lastHistorikk();
}

function visStatus(tekst) {
  deling.status = tekst;
  const node = document.getElementById('sky-status');
  if (node) node.textContent = tekst;
}

// ---------- Oppsett og turnering ----------

function endre(nytt, valg = {}) {
  oppsett = nytt;
  lagreOppsett(oppsett);
  tegn(valg);
}

function settTurnering(ny, indeks) {
  turnering = ny;
  visIndeks = indeks;
  if (turnering) lagreTurnering(turnering);
  else slettTurnering();
  planleggOpplasting();
  tegn();
  window.scrollTo({ top: 0 });
}

function start() {
  if (!kanStarte(oppsett)) return;
  deling.status = '';
  settTurnering(startTurnering(oppsett), 0);
}

function lagNesteRunde() {
  const mangler = manglerResultat(turnering.runder.at(-1));
  if (mangler > 0) {
    const tekst = mangler === 1 ? '1 kamp mangler resultat.' : `${mangler} kamper mangler resultat.`;
    const etterTabell = ['mexicano', 'lag-mexicano'].includes(turnering.oppsett.format)
      ? ' Neste runde settes opp etter tabellen, så det bør føres først.' : '';
    if (!confirm(`${tekst}${etterTabell} Lage neste runde likevel?`)) return;
  }
  const ny = nesteRunde(turnering);
  settTurnering(ny, ny.runder.length - 1);
}

const hentKamp = (ri, ki) => turnering.runder[ri].kamper[ki];

// Kalles mens man skriver. Tegner bare tabellen på nytt, så feltet beholder fokus.
function settPoeng(ri, ki, lag, verdi) {
  turnering = settResultat(turnering, ri, ki, lag, verdi);
  lagreTurnering(turnering);
  document.getElementById('tabell')?.replaceWith(tabellSeksjon(turnering));
  planleggOpplasting();
  return hentKamp(ri, ki);
}

function velgRunde(i) {
  visIndeks = i;
  tegn();
}

async function avslutt() {
  if (gjeng.gjeng && sky.påslått) {
    if (!confirm(`Avslutte turneringen og lagre den i historikken til ${gjeng.gjeng.navn}?`)) return;
    clearTimeout(deling.venter);
    deling.venter = null;
    try {
      await sky.lagreIHistorikk(turnering, gjeng.gjeng);
    } catch (e) {
      alert(`${e.message}\n\nTurneringen er ikke avsluttet. Sjekk nettet og prøv igjen.`);
      return;
    }
  } else {
    const delt = turnering.deling ? ' Den delte lenken viser fortsatt slik turneringen ser ut nå.' : '';
    const tips = sky.påslått ? ' Tips: lag en gjeng på forsiden, så tas turneringene vare på.' : '';
    if (!confirm(`Avslutte turneringen? Rundene slettes fra denne enheten, men spillerne og oppsettet beholdes.${delt}${tips}`)) return;
    clearTimeout(deling.venter);
    deling.venter = null;
  }
  deling.status = '';
  settTurnering(null, 0);
  if (gjeng.gjeng) lastHistorikk();
}

// ---------- Gjeng ----------

async function lastHistorikk() {
  if (!gjeng.gjeng || !sky.påslått) return;
  gjeng.laster = true;
  try {
    gjeng.historikk = await sky.hentHistorikk(gjeng.gjeng);
    gjeng.feil = '';
  } catch (e) {
    gjeng.feil = e.message;
  }
  gjeng.laster = false;
  if (!turnering || visning) tegn();
}

async function lagGjeng(navn) {
  gjeng.arbeider = true;
  gjeng.feil = '';
  tegn();
  try {
    gjeng.gjeng = await sky.opprettGjeng(navn);
    lagreGjeng(gjeng.gjeng);
    gjeng.historikk = [];
  } catch (e) {
    gjeng.feil = `${e.message} Sjekk nettet og prøv igjen.`;
  }
  gjeng.arbeider = false;
  tegn();
}

function koblFra() {
  if (!confirm(`Koble denne enheten fra ${gjeng.gjeng.navn}? Historikken blir liggende, og du kommer tilbake med gjeng-lenken.`)) return;
  glemGjeng();
  Object.assign(gjeng, { gjeng: null, historikk: null, feil: '' });
  tegn();
}

async function åpneGjengLenke({ id, kode }) {
  history.replaceState(null, '', location.pathname); // fjern koden fra adresselinjen
  try {
    const navn = await sky.hentGjeng({ id, kode });
    if (!navn) { alert('Fant ikke gjengen. Lenken kan være feil.'); return; }
    if (gjeng.gjeng?.id === id) return;
    const spørsmål = gjeng.gjeng
      ? `Bytte fra ${gjeng.gjeng.navn} til ${navn}? Turneringer du avslutter, lagres da hos ${navn}, og alle med den lenken kan se dem.`
      : `Koble denne enheten til gjengen ${navn}? Turneringer du avslutter, lagres i historikken, og alle med gjeng-lenken kan se dem.`;
    if (!confirm(spørsmål)) return;
    gjeng.gjeng = { id, kode, navn };
    lagreGjeng(gjeng.gjeng);
    gjeng.historikk = null;
    tegn();
    lastHistorikk();
  } catch (e) {
    alert(`Kunne ikke åpne gjengen: ${e.message}`);
  }
}

// ---------- Deling (den som styrer) ----------

async function del() {
  deling.arbeider = true;
  deling.status = '';
  tegn();
  try {
    const info = await sky.opprett(turnering);
    turnering = { ...turnering, deling: info };
    lagreTurnering(turnering);
    deling.status = 'Lagret ✓';
  } catch (e) {
    deling.status = `${e.message} Sjekk nettet og prøv igjen.`;
  }
  deling.arbeider = false;
  tegn();
}

function planleggOpplasting() {
  if (!turnering?.deling || !sky.påslått) return;
  clearTimeout(deling.venter);
  visStatus('Lagrer …');
  deling.venter = setTimeout(lastOpp, LAGRE_ETTER);
}

async function lastOpp() {
  if (!turnering?.deling) { deling.venter = null; return; }
  try {
    await sky.lastOpp(turnering);
    deling.venter = null;
    visStatus('Lagret ✓');
  } catch {
    visStatus('Ikke lagret – prøver igjen');
    deling.venter = setTimeout(lastOpp, 4000);
  }
}

// Henter endringer som noen andre med styrelenken har gjort.
async function hentFraAndre() {
  if (!turnering?.deling || deling.venter || document.hidden) return;
  if (document.activeElement?.tagName === 'INPUT') return; // ikke forstyrr mens noen skriver
  try {
    const svar = await sky.hent(turnering.deling.id, turnering.deling.kode);
    if (!svar || svar.oppdatert === deling.sistKjent || deling.venter || !turnering?.deling) return;
    deling.sistKjent = svar.oppdatert;
    if (JSON.stringify(svar.turnering) === JSON.stringify(utenDeling(turnering))) return;
    const varPåSiste = visIndeks === turnering.runder.length - 1;
    turnering = { ...svar.turnering, deling: turnering.deling };
    lagreTurnering(turnering);
    if (varPåSiste || visIndeks >= turnering.runder.length) visIndeks = turnering.runder.length - 1;
    tegn();
  } catch {
    // Prøver igjen neste gang.
  }
}

// ---------- Se-lenke ----------

async function hentForSe() {
  if (document.hidden && seModus.turnering) return;
  try {
    const svar = await sky.hent(seModus.id);
    if (!svar) {
      seModus.feil = 'Lenken er feil, eller turneringen er slettet.';
    } else if (svar.oppdatert !== seModus.oppdatert) {
      const forrige = seModus.turnering;
      const varPåSiste = !forrige || visIndeks === forrige.runder.length - 1;
      seModus = { ...seModus, turnering: svar.turnering, oppdatert: svar.oppdatert, feil: null };
      if (varPåSiste || visIndeks >= svar.turnering.runder.length) visIndeks = svar.turnering.runder.length - 1;
    } else return;
  } catch {
    if (seModus.turnering) return;
    seModus.feil = 'Fikk ikke kontakt. Sjekk nettet, så prøver siden igjen.';
  }
  tegn();
}

// ---------- Oppstart ----------

async function åpneStyrelenke({ id, kode }) {
  history.replaceState(null, '', location.pathname); // fjern koden fra adresselinjen
  if (turnering?.deling?.id === id) return;
  if (turnering && !confirm('Åpne den delte turneringen? Turneringen som ligger på denne enheten nå, avsluttes.')) return;
  try {
    const svar = await sky.hent(id, kode);
    if (!svar) { alert('Fant ikke turneringen. Lenken kan være feil.'); return; }
    deling.sistKjent = svar.oppdatert;
    deling.status = 'Lagret ✓';
    turnering = { ...svar.turnering, deling: { id, kode } };
    lagreTurnering(turnering);
    visIndeks = turnering.runder.length - 1;
    tegn();
  } catch (e) {
    alert(`Kunne ikke åpne turneringen: ${e.message}`);
  }
}

const lenke = lesLenke(location.hash);
if (lenke && !sky.påslått) {
  seModus = { id: null, turnering: null, oppdatert: null, feil: 'Deling er ikke satt opp på denne siden ennå.' };
  tegn();
} else if (lenke?.modus === 'se') {
  seModus = { id: lenke.id, turnering: null, oppdatert: null, feil: null };
  tegn();
  hentForSe();
  setInterval(hentForSe, SE_INTERVALL);
} else {
  tegn();
  if (lenke?.modus === 'styr') åpneStyrelenke(lenke);
  if (lenke?.modus === 'gjeng') åpneGjengLenke(lenke);
  else lastHistorikk();
  if (sky.påslått) setInterval(hentFraAndre, STYR_INTERVALL);
}

// Spilletid: tell opp alle klokker på siden hvert sekund, uten å tegne siden på nytt.
setInterval(() => {
  for (const node of document.querySelectorAll('[data-startet]')) {
    const ms = tidSiden(node.dataset.startet);
    if (ms != null) node.textContent = formaterKlokke(ms);
  }
}, 1000);

// Limer man inn en ny lenke i samme fane, start på nytt med den.
window.addEventListener('hashchange', () => { if (lesLenke(location.hash)) location.reload(); });
