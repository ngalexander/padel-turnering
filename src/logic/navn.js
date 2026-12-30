// Spillere kjennes bare igjen på navnet. «  ola  NORDMANN » og «Ola Nordmann» er samme person.
export const ryddNavn = (navn) => String(navn ?? '').normalize('NFC').trim().replace(/\s+/g, ' ');
export const navnNøkkel = (navn) => ryddNavn(navn).toLocaleLowerCase('nb');

// Bruker skrivemåten gjengen har fra før, hvis navnet er kjent.
export function kjentSkrivemåte(navn, kjente = []) {
  const k = navnNøkkel(navn);
  return kjente.find((s) => navnNøkkel(s) === k) ?? ryddNavn(navn);
}

export function initialer(navn) {
  const deler = ryddNavn(navn).split(' ').filter(Boolean);
  if (deler.length === 0) return '?';
  const bokstaver = [...deler[0]];
  if (deler.length === 1) return (bokstaver[0] + (bokstaver[1] ?? '')).toLocaleUpperCase('nb');
  return (bokstaver[0] + [...deler.at(-1)][0]).toLocaleUpperCase('nb');
}
