// Slår sammen endringer når flere fører poeng samtidig fra hver sin mobil.
// base = siste versjon begge kjente til, lokal = denne enheten, fjern = det som ligger i skyen nå.

const lik = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const velg = (base, lokal, fjern) => (lik(base, lokal) ? fjern : lokal);

export function flett(base, lokal, fjern) {
  if (!base) return fjern;
  if (lik(base, lokal)) return fjern;
  if (lik(base, fjern)) return lokal;

  // Er turneringen avsluttet et annet sted, gjelder den.
  const ut = {};
  for (const k of new Set([...Object.keys(fjern), ...Object.keys(lokal)])) {
    const v = velg(base[k], lokal[k], fjern[k]);
    if (v !== undefined) ut[k] = v;
  }

  // Bytter av spillere og nye runder henger sammen. Har begge gjort noe slikt, vinner det som kom først i skyen.
  const struktur = (t) => ({ oppsett: t.oppsett, erstattet: t.erstattet, plan: t.plan, n: t.runder.length });
  const lokalNy = !lik(struktur(base), struktur(lokal));
  const fjernNy = !lik(struktur(base), struktur(fjern));
  const grunn = lokalNy && !fjernNy ? lokal : fjern;
  for (const k of ['oppsett', 'erstattet', 'plan', ...(lokalNy || fjernNy ? ['klokke'] : [])]) {
    if (grunn[k] === undefined) delete ut[k];
    else ut[k] = grunn[k];
  }

  const poeng = (k) => k && [k.poeng1, k.poeng2];
  const sammeLag = (a, b) => a && b && lik([a.lag1, a.lag2], [b.lag1, b.lag2]);
  ut.runder = grunn.runder.map((r, ri) => ({
    ...r,
    kamper: r.kamper.map((k, ki) => {
      const finn = (t) => t.runder[ri]?.kamper[ki];
      const [b, l, f] = [finn(base), finn(lokal), finn(fjern)];
      if (!b) return k;                       // ny runde: tas fra grunnlaget
      const endretLokalt = l && !lik(poeng(b), poeng(l));
      const kilde = endretLokalt && (sammeLag(l, k) || poeng(l).every((x) => x != null)) ? l : f ?? k;
      if (poeng(kilde).every((x) => x != null) && !sammeLag(kilde, k)) return { ...k, ...kilde };
      return { ...k, poeng1: kilde.poeng1, poeng2: kilde.poeng2 };
    }),
  }));
  return ut;
}
