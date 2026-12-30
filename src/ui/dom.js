// Liten hjelper for å bygge HTML-elementer trygt.
// Tekst settes alltid som tekst, aldri som HTML, så navn som "<b>Ola</b>" vises som de er.
function bygg(node, egenskaper, barn) {
  for (const [k, v] of Object.entries(egenskaper ?? {})) {
    if (v === false || v == null) continue;
    if (k === 'class') node.setAttribute('class', v);
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k in node && typeof v !== 'string' && !(node instanceof SVGElement)) node[k] = v;
    else node.setAttribute(k, v === true ? '' : v);
  }
  for (const b of barn.flat(Infinity)) {
    if (b == null || b === false) continue;
    node.append(b instanceof Node ? b : document.createTextNode(String(b)));
  }
  return node;
}
export const el = (tag, egenskaper = {}, ...barn) => bygg(document.createElement(tag), egenskaper, barn);
export const svg = (tag, egenskaper = {}, ...barn) => bygg(document.createElementNS('http://www.w3.org/2000/svg', tag), egenskaper, barn);
export const roligBevegelse = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
