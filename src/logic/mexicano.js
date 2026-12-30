// Mexicano: første runde tilfeldig, deretter etter tabellen.
// Per bane: nr. 1 og 4 mot nr. 2 og 3 blant de fire som spiller der.
import { lagAmericanoRunde, velgSitterOver } from './americano.js';

// `rangering`: navnene i tabellrekkefølge (best først).
export function lagMexicanoRunde(spillere, baner, tidligereRunder, rangering, tilfeldig = Math.random) {
  if (tidligereRunder.length === 0) return lagAmericanoRunde(spillere, baner, [], tilfeldig);

  const brukteBaner = Math.min(baner, Math.floor(spillere.length / 4));
  const sitterOver = velgSitterOver(spillere, spillere.length - brukteBaner * 4, tidligereRunder, tilfeldig);
  const ute = new Set(sitterOver);
  const iSpill = new Set(spillere);

  // Tabellrekkefølge, og ta med eventuelle spillere som mangler i tabellen sist.
  const rekkefølge = [...rangering.filter((s) => iSpill.has(s)), ...spillere.filter((s) => !rangering.includes(s))];
  const spiller = rekkefølge.filter((s) => !ute.has(s));

  const kamper = [];
  for (let i = 0; i < brukteBaner; i++) {
    const [a, b, c, d] = spiller.slice(i * 4, i * 4 + 4);
    kamper.push({ bane: i + 1, lag1: [a, d], lag2: [b, c] });
  }
  return { kamper, sitterOver };
}
