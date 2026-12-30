import { el } from './dom.js';

function kopierKnapp(tekst, lenke) {
  return el('button', {
    class: 'knapp liten-knapp', type: 'button',
    onclick: async (e) => {
      const knapp = e.currentTarget;
      try {
        await navigator.clipboard.writeText(lenke);
        knapp.textContent = 'Kopiert!';
      } catch {
        knapp.textContent = 'Merk og kopier selv';
      }
      setTimeout(() => { knapp.textContent = tekst; }, 2000);
    },
  }, tekst);
}

export function lenkeRad(lenke, merkelapp) {
  return el('div', { class: 'lenke-rad' },
    el('input', { type: 'text', readonly: true, value: lenke, 'aria-label': merkelapp, onfocus: (e) => e.target.select() }),
    kopierKnapp('Kopier', lenke),
    typeof navigator.share === 'function' &&
      el('button', {
        class: 'knapp liten-knapp', type: 'button',
        onclick: () => navigator.share({ title: 'Padel med gjengen', url: lenke }).catch(() => {}),
      }, 'Del')
  );
}

