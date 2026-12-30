// En turnering = { oppsett, runder: [{ nr, kamper: [{ bane, lag1, lag2, poeng1, poeng2 }], sitterOver }] }
import { lagAmericanoRunde } from './americano.js';
import { feilIOppsett } from './oppsett.js';

// Formater som er bygget ferdig. Resten kommer i senere steg.
export const KLARE_FORMATER = ['americano'];

export function kanStarte(oppsett) {
  return feilIOppsett(oppsett).length === 0 && KLARE_FORMATER.includes(oppsett.format);
}

function lagRunde(oppsett, tidligere, tilfeldig) {
  const { kamper, sitterOver } = lagAmericanoRunde(oppsett.spillere, oppsett.baner, tidligere, tilfeldig);
  return {
    nr: tidligere.length + 1,
    kamper: kamper.map((k) => ({ ...k, poeng1: null, poeng2: null })),
    sitterOver,
  };
}

export function startTurnering(oppsett, tilfeldig = Math.random) {
  const kopi = structuredClone(oppsett);
  return { oppsett: kopi, runder: [lagRunde(kopi, [], tilfeldig)] };
}

export function nesteRunde(turnering, tilfeldig = Math.random) {
  const runde = lagRunde(turnering.oppsett, turnering.runder, tilfeldig);
  return { ...turnering, runder: [...turnering.runder, runde] };
}
