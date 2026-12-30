import { describe, it, expect, beforeEach } from 'vitest';
import { lagreOppsett, hentOppsett } from '../src/logic/lagring.js';
import { nyttOppsett } from '../src/logic/oppsett.js';

function falskLager() {
  const data = {};
  return {
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
    removeItem: (k) => { delete data[k]; },
  };
}

describe('lagring', () => {
  let lager;
  beforeEach(() => { lager = falskLager(); });

  it('gir standardoppsett når ingenting er lagret', () => {
    expect(hentOppsett(lager)).toEqual(nyttOppsett());
  });

  it('henter det som ble lagret', () => {
    const o = { spillere: ['Ola', 'Kari'], baner: 2, poeng: 32, format: 'mexicano', lag: [['Ola', 'Kari']] };
    lagreOppsett(o, lager);
    expect(hentOppsett(lager)).toEqual(o);
  });

  it('tåler ødelagte data', () => {
    lager.setItem('padel.oppsett', '{ikke json');
    expect(hentOppsett(lager)).toEqual(nyttOppsett());
  });

  it('retter opp ugyldige verdier fra lagret data', () => {
    lager.setItem(
      'padel.oppsett',
      JSON.stringify({ spillere: ['Ola', 42, 'Ola'], baner: -1, poeng: 'x', format: 'tull' })
    );
    expect(hentOppsett(lager)).toEqual({ spillere: ['Ola'], baner: 1, poeng: 24, format: 'americano', lag: [] });
  });
});
