// Poengføring og tabell.

// Setter poeng for ett lag (1 eller 2). Det andre laget får resten opp til totalen.
// Tomt eller ugyldig felt fjerner resultatet.
export function settResultat(turnering, rundeIndeks, kampIndeks, lag, verdi) {
  const total = turnering.oppsett.poeng;
  const tekst = String(verdi ?? '').trim();
  const tall = Math.floor(Number(tekst));
  let poeng1 = null;
  let poeng2 = null;

  if (tekst !== '' && Number.isFinite(tall)) {
    const egne = Math.min(total, Math.max(0, tall));
    poeng1 = lag === 1 ? egne : total - egne;
    poeng2 = total - poeng1;
  }

  const runder = turnering.runder.map((r, ri) =>
    ri !== rundeIndeks
      ? r
      : { ...r, kamper: r.kamper.map((k, ki) => (ki !== kampIndeks ? k : { ...k, poeng1, poeng2 })) }
  );
  return { ...turnering, runder };
}

const harResultat = (k) => k.poeng1 != null && k.poeng2 != null;

export function manglerResultat(runde) {
  return runde.kamper.filter((k) => !harResultat(k)).length;
}

const sammenlign = (a, b) =>
  b.poeng - a.poeng || b.vunnet - a.vunnet || b.forskjell - a.forskjell;

export function tabell(turnering) {
  const rader = new Map(
    turnering.oppsett.spillere.map((navn) => [
      navn,
      { navn, poeng: 0, spilt: 0, vunnet: 0, uavgjort: 0, tapt: 0, forskjell: 0, sittetOver: 0 },
    ])
  );
  const rad = (navn) => rader.get(navn);

  for (const runde of turnering.runder) {
    for (const s of runde.sitterOver) if (rad(s)) rad(s).sittetOver++;
    for (const k of runde.kamper) {
      if (!harResultat(k)) continue;
      for (const [lag, egne, andre] of [[k.lag1, k.poeng1, k.poeng2], [k.lag2, k.poeng2, k.poeng1]]) {
        for (const s of lag) {
          const r = rad(s);
          if (!r) continue;
          r.poeng += egne;
          r.spilt++;
          r.forskjell += egne - andre;
          if (egne > andre) r.vunnet++;
          else if (egne < andre) r.tapt++;
          else r.uavgjort++;
        }
      }
    }
  }

  return ranger([...rader.values()]);
}

// Sorterer rader og gir plassnummer. Like rader deler plass.
export function ranger(rader) {
  const sortert = [...rader].sort((a, b) => sammenlign(a, b) || a.navn.localeCompare(b.navn, 'nb'));
  sortert.forEach((r, i) => {
    r.plass = i > 0 && sammenlign(sortert[i - 1], r) === 0 ? sortert[i - 1].plass : i + 1;
  });
  return sortert;
}
