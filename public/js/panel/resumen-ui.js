import { html } from './vista.js';
import { duracion } from './formatos.js';

const PORTAL = { produccion: 'producción', pruebas: 'pruebas' };
const mosaico = (e, v) => html`<div class="sc-mosaico"><span class="sc-mosaico__etiqueta">${e}</span><span class="sc-mosaico__valor">${v}</span></div>`;

export const MosaicosClave = ({ proxima, ultimaCorrecta, ultimoError, servicio, servicioOk }) => html`<div class="sc-mosaicos">${mosaico('Próxima automática', proxima)}${mosaico('Última correcta', ultimaCorrecta)}
${mosaico('Último error', ultimoError)}${mosaico('Servicio de Windows', [html`<span class=${'sc-punto sc-punto--' + (servicioOk ? 'verde' : 'rojo')}></span>`, servicio])}</div>`;

export function ResumenHoy({ resumen: x, cargando, fallo }) {
    const v = !cargando && !fallo && x;
    const c = (e, n, m) => html`<div class="sc-resumen__mosaico">${e}<span class=${m ? 'sc-cifra sc-cifra--' + m : 'sc-cifra'}>${v ? n : '—'}</span></div>`;
    return html`<section class="sc-resumen" aria-labelledby="sc-resumen-titulo"><h2 id="sc-resumen-titulo" class="sc-oculto">Resumen de hoy</h2>${c('Ejecuciones hoy', x?.total)}
${c('Correctas', x?.ok, 'ok')}${c('Con error', x?.error, v && x.error > 0 && 'error')}${c('Duración promedio', duracion(x?.avgDurationMs))}</section>`;
}

export function Pie({ info: i, horaServidor: h, compensacion: c, actualizado: a }) {
    const p = i ? ['SageConnect' + (i.version ? ' ' + i.version : '') + (i.build ? ' · build ' + i.build : ''), i.host && 'Servidor ' + i.host,
        PORTAL[i.portalEnv] && 'Portal: ' + PORTAL[i.portalEnv], i.companies?.length && 'Sage 300: ' + i.companies.join(', ')] : ['Sin datos del servicio'];
    return html`<footer class="sc-pie">${[...p, h && 'Hora del servidor ' + h + (c ? ' (' + c + ')' : ''), a ? 'Actualizado a las ' + a : 'Sin actualizar todavía']
        .filter(Boolean).map(t => html`<span>${t}</span>`)}</footer>`;
}
