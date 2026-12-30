import { el } from './dom.js';
import { FORMATER, erFasteLag } from '../logic/oppsett.js';
import { tabell } from '../logic/poeng.js';
import { lagTabell } from '../logic/fasteLag.js';

const vinnerKlasse = (egne, andre) =>
  egne == null || andre == null ? '' : egne > andre ? 'vant' : egne < andre ? 'tapte' : 'likt';

// Ett poengfelt. Når det endres, får det andre feltet resten av poengene med en gang.
function kampKort(kamp, rundeIndeks, kampIndeks, total, handlinger) {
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

// `handlinger`: { velgRunde(i), nesteRunde(), avslutt(), settPoeng(ri, ki, lag, verdi) → kamp, hentKamp(ri, ki) → kamp }
export function turneringSide(turnering, visIndeks, handlinger) {
  const { oppsett, runder } = turnering;
  const runde = runder[visIndeks];
  const erSiste = visIndeks === runder.length - 1;
  const format = FORMATER.find((f) => f.id === oppsett.format)?.navn ?? oppsett.format;

  return el('main', { class: 'innhold' },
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
      !erSiste && oppsett.format === 'mexicano' &&
        el('p', { class: 'liten' }, 'Endrer du resultater her, oppdateres tabellen, men rundene etter blir som de er.'),
      el('p', { class: 'liten' }, `Skriv poengene til ett av lagene, så regnes det andre ut (til sammen ${oppsett.poeng}).`),
      el('div', { class: 'kamper' },
        runde.kamper.map((k, ki) => kampKort(k, visIndeks, ki, oppsett.poeng, handlinger))),
      runde.sitterOver.length > 0 &&
        el('p', { class: 'sitter' },
          el('strong', {}, 'Sitter over: '),
          runde.sitterOver.join(', '))
    ),

    el('section', { class: 'start' },
      erSiste && oppsett.format === 'mexicano' &&
        el('p', { class: 'liten midt' }, 'Neste runde settes opp etter tabellen: 1 og 4 mot 2 og 3 på bane 1, og så videre.'),
      erSiste
        ? el('button', { class: 'knapp stor', type: 'button', onclick: handlinger.nesteRunde }, 'Neste runde')
        : el('button', {
            class: 'knapp stor', type: 'button',
            onclick: () => handlinger.velgRunde(runder.length - 1),
          }, `Gå til runde ${runder.length}`)
    ),

    tabellSeksjon(turnering),

    el('section', { class: 'start' },
      el('button', { class: 'knapp-lenke', type: 'button', onclick: handlinger.avslutt }, 'Avslutt turnering')
    )
  );
}
