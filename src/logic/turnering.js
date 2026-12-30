// En turnering = { oppsett, runder: [{ nr, kamper: [{ bane, lag1, lag2, poeng1, poeng2 }], sitterOver }] }
import { lagAmericanoRunde } from './americano.js';
import { lagMexicanoRunde } from './mexicano.js';
import { feilIOppsett } from './oppsett.js';
import { tabell } from './poeng.js';
import { lagLagAmericanoRunde, lagLagMexicanoRunde, synkLag } from './fasteLag.js';

// Formater som er bygget ferdig. Resten kommer i senere steg.
export const KLARE_FORMATER = ['americano', 'mexicano', 'lag-americano', 'lag-mexicano'];

export function kanStarte(oppsett) {
  return feilIOppsett(oppsett).length === 0 && KLARE_FORMATER.includes(oppsett.format);
}

function lagRunde(oppsett, tidligere, tilfeldig, nå) {
  const { spillere, baner, lag } = oppsett;
  const rangering = () => tabell({ oppsett, runder: tidligere }).map((r) => r.navn);
  const lagRunde = {
    americano: () => lagAmericanoRunde(spillere, baner, tidligere, tilfeldig),
    mexicano: () => lagMexicanoRunde(spillere, baner, tidligere, rangering(), tilfeldig),
    'lag-americano': () => lagLagAmericanoRunde(lag, baner, tidligere, tilfeldig),
    'lag-mexicano': () => lagLagMexicanoRunde(lag, baner, tidligere, rangering(), tilfeldig),
  }[oppsett.format];
  const { kamper, sitterOver } = lagRunde();
  return {
    nr: tidligere.length + 1,
    kamper: kamper.map((k) => ({ ...k, poeng1: null, poeng2: null })),
    sitterOver,
    startet: nå.toISOString(),
  };
}

export function startTurnering(oppsett, tilfeldig = Math.random, nå = new Date()) {
  const kopi = structuredClone({ ...oppsett, lag: synkLag(oppsett.spillere, oppsett.lag) });
  return { oppsett: kopi, startet: nå.toISOString(), runder: [lagRunde(kopi, [], tilfeldig, nå)] };
}

export function nesteRunde(turnering, tilfeldig = Math.random, nå = new Date()) {
  const runde = lagRunde(turnering.oppsett, turnering.runder, tilfeldig, nå);
  return { ...turnering, runder: [...turnering.runder, runde] };
}
