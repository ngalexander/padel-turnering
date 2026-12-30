// Spilletid: hvor lenge turneringen og runden har pågått.

export function tidSiden(iso, nå = new Date()) {
  const start = Date.parse(iso ?? '');
  return Number.isNaN(start) ? null : nå.getTime() - start;
}

const tosifret = (n) => String(n).padStart(2, '0');

// 12:34 eller 1:23:45
export function formaterKlokke(ms) {
  const sek = Math.max(0, Math.floor(ms / 1000));
  const t = Math.floor(sek / 3600);
  const m = Math.floor((sek % 3600) / 60);
  const s = sek % 60;
  return t > 0 ? `${t}:${tosifret(m)}:${tosifret(s)}` : `${m}:${tosifret(s)}`;
}

// 45 min, 1 t 25 min, 2 t
export function formaterVarighet(ms) {
  const min = Math.floor(Math.max(0, ms) / 60_000);
  if (min < 1) return 'under 1 min';
  const t = Math.floor(min / 60);
  const m = min % 60;
  if (t === 0) return `${m} min`;
  return m === 0 ? `${t} t` : `${t} t ${m} min`;
}
