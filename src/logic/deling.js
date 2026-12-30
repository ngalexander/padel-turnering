// Lenker og hemmeligheter for deling. Ingen nettverk her, så alt kan testes.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const KODE = /^[0-9a-f]{32}$/;

const hex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');

export function lagStyrekode() {
  return hex(crypto.getRandomValues(new Uint8Array(16)));
}

export function nyId() {
  return crypto.randomUUID();
}

export async function sha256Hex(tekst) {
  const sum = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(tekst));
  return hex(new Uint8Array(sum));
}

// Alt etter # blir aldri sendt til noen server, så koden havner ikke i logger.
export function lagLenker(adresse, id, kode) {
  const base = adresse.split('#')[0].split('?')[0];
  return { se: `${base}#se=${id}`, styr: `${base}#styr=${id}.${kode}`, tabell: `${base}#se=${id}&vis=tabell`, tv: `${base}#se=${id}&vis=tv` };
}

export function lagGjengLenke(adresse, id, kode) {
  const base = adresse.split('#')[0].split('?')[0];
  return `${base}#gjeng=${id}.${kode}`;
}

export function lesLenke(hash) {
  const h = String(hash ?? '').replace(/^#/, '');
  const se = h.match(/^se=([^&]+)(?:&vis=(tabell|tv))?$/);
  if (se && UUID.test(se[1])) return { modus: 'se', id: se[1], ...(se[2] && { vis: se[2] }) };
  const styr = h.match(/^styr=([^.]+)\.(.+)$/);
  if (styr && UUID.test(styr[1]) && KODE.test(styr[2])) return { modus: 'styr', id: styr[1], kode: styr[2] };
  const gjeng = h.match(/^gjeng=([^.]+)\.(.+)$/);
  if (gjeng && UUID.test(gjeng[1]) && KODE.test(gjeng[2])) return { modus: 'gjeng', id: gjeng[1], kode: gjeng[2] };
  return null;
}

// Det som lastes opp: alt unntatt delingsinfoen (styrekoden skal aldri ligge i dataene).
export function utenDeling(turnering) {
  const { deling, ...resten } = turnering;
  return resten;
}
