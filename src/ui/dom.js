// Liten hjelper for å bygge HTML-elementer trygt.
// Tekst settes alltid som tekst, aldri som HTML, så navn som "<b>Ola</b>" vises som de er.
export function el(tag, egenskaper = {}, ...barn) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(egenskaper)) {
    if (v === false || v == null) continue;
    if (k === 'class') node.className = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k in node && typeof v !== 'string') node[k] = v;
    else node.setAttribute(k, v === true ? '' : v);
  }
  for (const b of barn.flat()) {
    if (b == null || b === false) continue;
    node.append(b instanceof Node ? b : document.createTextNode(String(b)));
  }
  return node;
}
