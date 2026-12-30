// CSV som norsk Excel åpner riktig: semikolon mellom kolonnene, komma i desimaltall og BOM for æøå.
import { visTabell } from './turnering.js';
import { formatInfo } from './oppsett.js';

function celle(v) {
  if (typeof v === 'number') return String(Math.round(v * 100) / 100).replace('.', ',');
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // Excel skal ikke tolke et navn som en formel
  return /[";\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

export function tilCsv(turnering, ferdig) {
  const linjer = [
    ['Turnering', turnering.navn || 'Padelturnering'],
    ['Dato', new Date(ferdig).toLocaleString('nb-NO', { dateStyle: 'short', timeStyle: 'short' })],
    ['Format', formatInfo(turnering.oppsett.format)?.navn],
    [],
    ['Plass', 'Navn', 'Kamper', 'Vunnet', 'Uavgjort', 'Tapt', 'Poeng for', 'Poeng mot', 'Differanse', 'Snitt'],
    ...visTabell(turnering).map((r) => [r.plass, r.navn, r.spilt, r.vunnet, r.uavgjort, r.tapt, r.poeng, r.poengMot, r.forskjell, r.snitt]),
    [],
    ['Runde', 'Bane', 'Lag 1', 'Lag 2', 'Poeng 1', 'Poeng 2', 'Sitter over'],
    ...turnering.runder.flatMap((r) => r.kamper.map((k, i) => [
      r.golden ? 'Golden Match' : r.nr, k.bane, k.lag1.join(' & '), k.lag2.join(' & '), k.poeng1 ?? '', k.poeng2 ?? '', i === 0 ? r.sitterOver.join(', ') : '',
    ])),
  ];
  return `\uFEFF${linjer.map((l) => l.map(celle).join(';')).join('\r\n')}\r\n`;
}
