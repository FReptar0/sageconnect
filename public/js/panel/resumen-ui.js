import { html } from './vista.js';
import { duracion } from './formatos.js';

const PORTAL = { produccion: 'producción', pruebas: 'pruebas' };
const m = (e, v) => html`<div class="sc-mosaico"><span class="sc-mosaico__etiqueta">${e}</span><span class="sc-mosaico__valor">${v}</span></div>`;

export const MosaicosClave = ({ proxima, ultimaCorrecta, ultimoError, servicio, servicioOk }) => html`<div class="sc-mosaicos">${m('Próxima automática', proxima)}${m('Última correcta', ultimaCorrecta)}
${m('Último error', ultimoError)}${m('Servicio de Windows', [html`<span class=${'sc-punto sc-punto--' + (servicioOk ? 'verde' : 'rojo')}></span>`, servicio])}</div>`;

export function ResumenHoy({ resumen: x, cargando, fallo }) {
    const v = !cargando && !fallo && x, c = (e, n, k) => html`<div class="sc-resumen__mosaico">${e}<span class=${'sc-cifra' + (k ? ' sc-cifra--' + k : '')}>${v ? n : '—'}</span></div>`;
    return html`<section class="sc-resumen" aria-labelledby="sc-resumen-h"><h2 id="sc-resumen-h" class="sc-oculto">Resumen de hoy</h2>${c('Ejecuciones hoy', x?.total)}${c('Correctas', x?.ok, 'ok')}
${c('Con error', x?.error, v && x.error > 0 && 'error')}${c('Duración promedio', duracion(x?.avgDurationMs))}</section>`;
}

export const Pie = ({ info: i, horaServidor: h, compensacion: c, actualizado: a }) => html`<footer class="sc-pie">${[...i ? ['SageConnect' + (i.version ? ' ' + i.version : '')
    + (i.build ? ' · build ' + i.build : ''), i.host && 'Servidor ' + i.host, PORTAL[i.portalEnv] && 'Portal: ' + PORTAL[i.portalEnv], i.companies?.length && 'Sage 300: ' + i.companies.join(', ')]
    : ['Sin datos del servicio'], h && 'Hora del servidor ' + h + (c ? ' (' + c + ')' : ''), a ? 'Actualizado a las ' + a : 'Sin actualizar todavía'].filter(Boolean).map(t => html`<span>${t}</span>`)}</footer>`;
