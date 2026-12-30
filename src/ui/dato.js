const f = (valg) => (iso) => new Date(iso).toLocaleDateString('nb-NO', valg);
export const dato = f({ day: 'numeric', month: 'long', year: 'numeric' });
export const kortDato = f({ day: 'numeric', month: 'short', year: 'numeric' });
export const datoTid = (iso) => new Date(iso).toLocaleString('nb-NO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
export const månedsnavn = (d) => d.toLocaleDateString('nb-NO', { month: 'long' });
