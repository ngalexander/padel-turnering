import { el } from './dom.js';
import { FORMATER, erFasteLag } from '../logic/oppsett.js';
import { tabell } from '../logic/poeng.js';
import { lagTabell } from '../logic/fasteLag.js';
import { lenkeRad } from './lenker.js';
import { formaterKlokke, formaterVarighet, tidSiden } from '../logic/tid.js';

const vinnerKlasse = (egne, andre) =>
  egne == null || andre == null ? '' : egne > andre ? 'vant' : egne < andre ? 'tapte' : 'likt';

// Ett poengfelt. Når det endres, får det andre feltet resten av poengene med en gang.
function kampKort(kamp, rundeIndeks, kampIndeks, total, handlinger, kunLese) {
  if (kunLese) {
    const rad = (spillere, egne, andre) =>
      el('div', { class: `lag-rad ${vinnerKlasse(egne, andre)}` },
        el('div', { class: 'lag' }, el('span', {}, spillere[0]), el('span', {}, spillere[1])),
        el('span', { class: 'poeng-vis' }, egne ?? '–'));
    return el('article', { class: 'kamp' },
      el('div', { class: 'bane-merke' }, `Bane ${kamp.bane}`),
      rad(kamp.lag1, kamp.poeng1, kamp.poeng2),
      el('div', { class: 'mot' }, 'mot'),
      rad(kamp.lag2, kamp.poeng2, kamp.poeng1));
  }
  const felt = {};
  const rader = {};

  const oppdater = (lag, verdi) => {
    const ny = handlinger.settPoeng(rundeIndeks, kampIndeks, lag, verdi);
    const andre = lag === 1 ? 2 : 1;
    const andreVerdi = andre === 1 ? ny.poeng1 : ny.poeng2;
    felt[andre].value = andreVerdi ?? '';
    rader[1].className = `lag-rad ${vinnerKlasse(ny.poeng1, ny.poeng2)}`;
    rader[2].className = `lag-rad ${vinnerKlasse(ny.poeng2, ny.poeng1)}`;
  };

  const lagRad = (lag, spillere, egne, andre) => {
    felt[lag] = el('input', {
      type: 'number',
      inputmode: 'numeric',
      min: 0,
      max: total,
      placeholder: '–',
      value: egne ?? '',
      'aria-label': `Poeng for ${spillere.join(' og ')}`,
      oninput: (e) => oppdater(lag, e.target.value),
      onchange: (e) => {
        // Skrev man for høyt tall, vis det som faktisk ble lagret.
        const lagret = handlinger.hentKamp(rundeIndeks, kampIndeks);
        e.target.value = (lag === 1 ? lagret.poeng1 : lagret.poeng2) ?? '';
      },
      onfocus: (e) => e.target.select(),
    });
    rader[lag] = el('div', { class: `lag-rad ${vinnerKlasse(egne, andre)}` },
      el('div', { class: 'lag' }, el('span', {}, spillere[0]), el('span', {}, spillere[1])),
      felt[lag]
    );
    return rader[lag];
  };

  return el('article', { class: 'kamp' },
    el('div', { class: 'bane-merke' }, `Bane ${kamp.bane}`),
    lagRad(1, kamp.lag1, kamp.poeng1, kamp.poeng2),
    el('div', { class: 'mot' }, 'mot'),
    lagRad(2, kamp.lag2, kamp.poeng2, kamp.poeng1)
  );
}

export function tabellSeksjon(turnering) {
  const faste = erFasteLag(turnering.oppsett.format);
  const rader = faste ? lagTabell(turnering) : tabell(turnering);
  const noenSpilt = rader.some((r) => r.spilt > 0);
  return el('section', { class: 'kort', id: 'tabell' },
    el('h2', {}, 'Tabell'),
    !noenSpilt && el('p', { class: 'liten' }, 'Tabellen fylles ut når dere fører inn poeng.'),
    el('table', { class: 'tabell' },
      el('thead', {},
        el('tr', {},
          el('th', { scope: 'col', class: 'tall' }, '#'),
          el('th', { scope: 'col' }, faste ? 'Lag' : 'Spiller'),
          el('th', { scope: 'col', class: 'tall', title: 'Kamper spilt' }, 'K'),
          el('th', { scope: 'col', class: 'tall', title: 'Seier – uavgjort – tap' }, 'V-U-T'),
          el('th', { scope: 'col', class: 'tall', title: 'Poengforskjell' }, '+/−'),
          el('th', { scope: 'col', class: 'tall' }, 'Poeng')
        )
      ),
      el('tbody', {},
        rader.map((r) =>
          el('tr', { class: r.plass === 1 && noenSpilt ? 'leder' : null },
            el('td', { class: 'tall dempet' }, r.plass),
            el('td', { class: 'navn' }, r.navn),
            el('td', { class: 'tall' }, r.spilt),
            el('td', { class: 'tall dempet' }, `${r.vunnet}-${r.uavgjort}-${r.tapt}`),
            el('td', { class: 'tall' }, r.forskjell > 0 ? `+${r.forskjell}` : r.forskjell),
            el('td', { class: 'tall sterk' }, r.poeng)
          )
        )
      )
    ),
    el('p', { class: 'liten' }, `${faste ? 'Lag' : 'De'} som sitter over får ikke poeng. K = kamper spilt.`)
  );
}

// `deling`: { påslått, lenker: { se, styr } | null, status, arbeider }
function delingSeksjon(turnering, deling, handlinger) {
  if (!deling.påslått) {
    return el('section', { class: 'kort' },
      el('h2', {}, 'Del med gjengen'),
      el('p', { class: 'liten' }, 'Deling er ikke satt opp ennå. Turneringen ligger bare på denne enheten.'));
  }
  if (!turnering.deling) {
    return el('section', { class: 'kort' },
      el('h2', {}, 'Del med gjengen'),
      el('p', { class: 'liten' },
        'Nå ligger turneringen bare på denne enheten. Deler du den, får gjengen en lenke der de ser kampene og tabellen oppdatert.'),
      el('button', { class: 'knapp', type: 'button', disabled: deling.arbeider, onclick: handlinger.del },
        deling.arbeider ? 'Deler …' : 'Del med gjengen'),
      deling.status && el('p', { class: 'melding', id: 'sky-status' }, deling.status));
  }
  return el('section', { class: 'kort' },
    el('div', { class: 'kort-topp' },
      el('h2', {}, 'Delt med gjengen'),
      el('span', { class: 'teller', id: 'sky-status', role: 'status' }, deling.status ?? '')),
    el('p', { class: 'liten' }, 'Se-lenke: alle kan følge med, men ikke endre noe.'),
    lenkeRad(deling.lenker.se, 'Se-lenke'),
    el('details', { class: 'styrelenke' },
      el('summary', {}, 'Styrelenke (for de som skal føre poeng)'),
      el('p', { class: 'liten' }, 'Alle med denne lenken kan endre turneringen. Del den bare med dem som skal føre poeng.'),
      lenkeRad(deling.lenker.styr, 'Styrelenke')));
}

// Spilletid. Elementer med data-startet telles opp hvert sekund av main.js.
function klokke(turnering, runde, erSiste, ferdig) {
  if (!turnering.startet) return null;
  if (ferdig) {
    const ms = tidSiden(turnering.startet, new Date(ferdig));
    return ms == null ? null : el('section', { class: 'klokke' },
      el('div', { class: 'klokke-del' },
        el('span', { class: 'klokke-merke' }, 'Spilletid'),
        el('span', { class: 'klokke-tall' }, formaterVarighet(ms))));
  }
  const teller = (iso) => el('span', { class: 'klokke-tall', 'data-startet': iso }, formaterKlokke(tidSiden(iso) ?? 0));
  return el('section', { class: 'klokke', 'aria-label': 'Spilletid' },
    el('div', { class: 'klokke-del' },
      el('span', { class: 'klokke-merke' }, 'Spilletid'),
      teller(turnering.startet)),
    erSiste && runde.startet && el('div', { class: 'klokke-del runde-klokke' },
      el('span', { class: 'klokke-merke' }, `Runde ${runde.nr}`),
      teller(runde.startet)));
}

// `handlinger`: { velgRunde(i), nesteRunde(), avslutt(), settPoeng(ri, ki, lag, verdi) → kamp, hentKamp(ri, ki) → kamp, del() }
// `valg`: { kunLese, deling, sistOppdatert, banner, ferdig, avsluttTekst }
export function turneringSide(turnering, visIndeks, handlinger, valg = {}) {
  const { kunLese = false } = valg;
  const { oppsett, runder } = turnering;
  const runde = runder[visIndeks];
  const erSiste = visIndeks === runder.length - 1;
  const format = FORMATER.find((f) => f.id === oppsett.format)?.navn ?? oppsett.format;
  const etterTabell = oppsett.format === 'mexicano' || oppsett.format === 'lag-mexicano';
  const tabellRegel = oppsett.format === 'lag-mexicano'
    ? 'Neste runde settes opp etter tabellen: lag 1 mot lag 2 på bane 1, og så videre.'
    : 'Neste runde settes opp etter tabellen: 1 og 4 mot 2 og 3 på bane 1, og så videre.';

  return el('main', { class: 'innhold' },
    kunLese && el('p', { class: 'se-banner', role: 'status' },
      valg.banner ?? [
        el('strong', {}, 'Du følger turneringen. '),
        valg.sistOppdatert ? `Oppdateres av seg selv · sist endret ${valg.sistOppdatert}` : 'Oppdateres av seg selv.',
      ]),
    klokke(turnering, runde, erSiste, valg.ferdig),

    el('p', { class: 'info-linje' },
      `${format} · ${erFasteLag(oppsett.format) ? `${oppsett.lag.length} lag` : `${oppsett.spillere.length} spillere`} · ${oppsett.baner} ${oppsett.baner === 1 ? 'bane' : 'baner'} · ${oppsett.poeng} poeng per kamp`),

    runder.length > 1 && el('nav', { class: 'runde-velger', 'aria-label': 'Velg runde' },
      runder.map((r, i) =>
        el('button', {
          type: 'button',
          class: i === visIndeks ? 'brikke valgt' : 'brikke',
          'aria-current': i === visIndeks ? 'true' : null,
          onclick: () => handlinger.velgRunde(i),
        }, r.nr)
      )
    ),

    el('section', { class: 'kort' },
      el('div', { class: 'kort-topp' },
        el('h2', {}, `Runde ${runde.nr}`),
        !erSiste && el('span', { class: 'teller' }, 'Tidligere runde')
      ),
      !kunLese && !erSiste && etterTabell &&
        el('p', { class: 'liten' }, 'Endrer du resultater her, oppdateres tabellen, men rundene etter blir som de er.'),
      !kunLese && el('p', { class: 'liten' }, `Skriv poengene til ett av lagene, så regnes det andre ut (til sammen ${oppsett.poeng}).`),
      el('div', { class: 'kamper' },
        runde.kamper.map((k, ki) => kampKort(k, visIndeks, ki, oppsett.poeng, handlinger, kunLese))),
      runde.sitterOver.length > 0 &&
        el('p', { class: 'sitter' },
          el('strong', {}, 'Sitter over: '),
          runde.sitterOver.join(', '))
    ),

    kunLese
      ? (!erSiste && el('section', { class: 'start' },
          el('button', { class: 'knapp stor', type: 'button', onclick: () => handlinger.velgRunde(runder.length - 1) },
            `Gå til runde ${runder.length}`)))
      : el('section', { class: 'start' },
      erSiste && etterTabell && el('p', { class: 'liten midt' }, tabellRegel),
      erSiste
        ? el('button', { class: 'knapp stor', type: 'button', onclick: handlinger.nesteRunde }, 'Neste runde')
        : el('button', {
            class: 'knapp stor', type: 'button',
            onclick: () => handlinger.velgRunde(runder.length - 1),
          }, `Gå til runde ${runder.length}`)
    ),

    tabellSeksjon(turnering),

    !kunLese && valg.deling && delingSeksjon(turnering, valg.deling, handlinger),

    !kunLese && el('section', { class: 'start avslutt-seksjon' },
      el('button', { class: 'knapp stor avslutt-knapp', type: 'button', onclick: handlinger.avslutt }, 'Avslutt turnering'),
      valg.avsluttTekst && el('p', { class: 'liten midt' }, valg.avsluttTekst)
    )
  );
}
