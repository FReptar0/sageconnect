import { html } from './vista.js';

const svg = (tam, hijos, extra) => html`<svg width=${tam} height=${tam} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" ...${extra}>${hijos}</svg>`;
const p = (...d) => d.map((x) => html`<path d=${x} />`);
const circulo = () => html`<circle cx="12" cy="12" r="9" />`;

export const IconoMarca = () => svg(20, p('M20 11a8 8 0 0 0-14.9-3', 'M4 13a8 8 0 0 0 14.9 3', 'M4 4v4h4', 'M20 20v-4h-4'));
export const IconoServidor = () => svg(16, [html`<rect x="3" y="4" width="18" height="7" rx="2" />`, html`<rect x="3" y="13" width="18" height="7" rx="2" />`, p('M7 7.5h.01', 'M7 16.5h.01')]);
export const IconoPlay = () => svg(16, p('M8 5l11 7-11 7z'), { fill: 'currentColor', stroke: 'none' });
export const IconoSpinner = () => svg(16, [html`<circle cx="12" cy="12" r="9" stroke-opacity="0.25" />`, p('M21 12a9 9 0 0 0-9-9')], { class: 'sc-gira' });
export const IconoAdvertencia = () => svg(20, p('M12 3l9.5 17h-19z', 'M12 10v4', 'M12 17.5v.5'));
export const IconoDescarga = () => svg(16, p('M12 4v12', 'M7 11l5 5 5-5', 'M4 20h16'));
export const IconoChevron = ({ dir, abierto } = {}) => svg(16, p(dir === 'izquierda' ? 'M15 6l-6 6 6 6' : 'M9 6l6 6-6 6'), { class: abierto ? 'sc-chevron sc-chevron--abierto' : 'sc-chevron' });
export const IconoInfo = () => svg(20, [circulo(), p('M12 11v5', 'M12 8v.5')]);
export const IconoExito = () => svg(20, [circulo(), p('M8 12.5l2.5 2.5L16 9.5')]);
export const IconoError = () => svg(20, [circulo(), p('M9 9l6 6', 'M15 9l-6 6')]);
export const IconoCerrar = () => svg(16, p('M6 6l12 12', 'M18 6L6 18'));
