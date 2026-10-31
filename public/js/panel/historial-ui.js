import { html } from './vista.js';
import { IconoDescarga, IconoChevron } from './iconos.js';
import { horaMx, fechaHoraMx, duracion } from './formatos.js';
import { motivoLargo, ocultarIdsEmpresa } from './motivos.js';
import { FILTROS, etiquetaOrigen, totalPaginas, ventanaPaginas, textoRango, incluyeFilaEnCurso, textoVacio } from './historial.js';
import { rangoDia } from './rangos.js';
import { deRegistro, nombreCon, duracionDe, esCorte, despuesDe, motivoDelRegistro } from './pasos.js';
import { textoDetalleFila, lineaDetalle, etiquetaDespliegue } from './textos.js';
import { BarraPasos } from './componentes.js';

const T = 'sc-historial-h';
export const clave = c => c.operationId + '|' + c.finishedAt;
const ancho = x => html`<tr><td class="sc-vacio" colspan="7">${x}</td></tr>`;
const boton2 = (t, f) => html`<button type="button" class="sc-boton2" onClick=${() => f()}>${t}</button>`;
const pil = (t, m) => html`<span class=${'sc-pildora sc-pildora--' + m}>${t}</span>`;

export const FiltrosHistorial = ({ filtro, dia, etiquetas, exportando: x, onFiltro, onDia, onExportar }) => html`<div class="sc-controles"><div class="sc-chips" role="group"
aria-label="Filtrar historial">${FILTROS.map(f => html`<button type="button" key=${f.id} class="sc-chip" aria-pressed=${f.id == filtro} onClick=${() => f.id != filtro && onFiltro(f.id)}>${f.etiqueta}</button>`)}</div>
<label class="sc-dia">Día<select class="sc-select" value=${dia} onChange=${e => onDia(e.target.value)}>${['hoy', 'ayer', 'semana'].map(v => html`<option value=${v}>${etiquetas[v]}</option>`)}</select></label>
<button type="button" class="sc-boton2" aria-disabled=${!!x} onClick=${() => x || onExportar()}>${IconoDescarga()}${x ? 'Exportando…' : 'Exportar CSV'}</button></div>`;

export function DetalleEjecucion({ fin, detalle: x, empresas, varias, ahoraMs, onRecargarDetalle }) {
    if (x?.estado == 'fallo') return [html`<p>No se pudieron cargar los pasos de esta ejecución.</p>`, boton2('Volver a cargar los pasos', onRecargarDetalle)];
    if (x?.estado != 'listo') return 'Cargando pasos…';
    const r = x.registros.find(g => g.finishedAt == fin) || x.registros[0], d = Array.isArray(r.steps) && deRegistro(r, empresas);
    let l = d ? [...d.segmentos.filter(s => s.estado == 'error'), ...d.erroresExtra] : [];
    if (!l.length && r.success === false) l = [{ error: motivoDelRegistro(r) }];
    return [html`<p class="sc-detalle__linea">${lineaDetalle(r)}</p>`, d ? html`<${BarraPasos} derivado=${d} ahoraMs=${ahoraMs} />` : html`<p>Esta ejecución no tiene el detalle de sus pasos.</p>`, ...l.map(s => {
        const e = s.error, m = motivoLargo(e);
        return html`<div class="sc-detalle__error">${(s.nombre ? (s.posicion ? 'Paso ' + s.posicion + ' de ' + d.total + ', ' : '') + nombreCon(s, varias) + ': ' : despuesDe(r, d, varias) || 'No corrió ningún paso: ') + m}.${e && m != e && !esCorte(e)
            && html`<span class="sc-detalle__original">Mensaje del servicio: ${ocultarIdsEmpresa(e, empresas)}</span>`}</div>`;
    })];
}

export function TablaHistorial(p) {
    const { dia, operacion: o, derivadoEnCurso: dc, ahoraMs: a, recargando } = p, f = p.datos?.executions || [];
    const ini = v => (dia == 'hoy' ? horaMx : fechaHoraMx)(v);
    const tr = (cl, c, i, ...x) => html`<tr ...${x.pop()} class=${'sc-fila' + cl}>${[i, etiquetaOrigen(c.source), ...x.slice(0, 3), html`<span class="sc-mono">${String(c.operationId ?? '').slice(0, 8)}</span>`]
        .map(v => html`<td>${v}</td>`)}<td title=${x[3]}>${x[3]}</td></tr>`;
    const fija = p.pagina == 1 && incluyeFilaEnCurso({ filtro: p.filtro, rango: rangoDia(dia, a), operacion: o }) && tr(' sc-fila--curso', o, ini(o.startedAt),
        duracion(a - Date.parse(o.startedAt)), dc.correctos + ' de ' + dc.total, pil('En curso', 'curso'), textoDetalleFila(null, { enCurso: dc }), {});
    const v = !f.length && !fija && textoVacio({ filtro: p.filtro, dia, proximaHora: p.proximaHora });
    return html`<div class="sc-tabla-caja"><table class="sc-tabla" aria-labelledby=${T} aria-busy=${recargando}><thead><tr>${['Inicio', 'Origen', 'Duración', 'Pasos', 'Resultado', 'Operación', 'Detalle']
        .map(t => html`<th scope="col">${t}</th>`)}</tr></thead><tbody class=${recargando ? 'sc-recargando' : null}>${fija}${p.fallo ? ancho([html`<p>No se pudo cargar el historial. Revisa la conexión con el servidor y vuelve a intentarlo.</p>`,
        boton2('Volver a cargar el historial', p.onRecargar)]) : p.cargando ? ancho('Cargando historial…') : v ? ancho([html`<b>${v.encabezado}</b>`, v.cuerpo]) : f.flatMap((c, i) => {
        // WR-57: filas planas con clave y sin huecos: el foco no se pierde.
        const k = clave(c), ab = k == p.abierta, id = 'sc-det-' + i, fila = tr(ab ? ' sc-fila--abierta' : '', c, html`<button type="button" class="sc-despliegue" aria-expanded=${ab} aria-controls=${id} aria-label=${etiquetaDespliegue(c, dia == 'hoy' && a)}>${IconoChevron({ abierto: ab })}${ini(c.startedAt)}</button>`,
            duracion(duracionDe(c)), c.stepsTotal ? c.stepsOk + ' de ' + c.stepsTotal : '—', c.success ? pil('Correcta', 'ok') : pil('Con error', 'error'), textoDetalleFila(c, { varias: p.varias }), { key: k, onClick: () => p.onAbrir(c) });
        return ab ? [fila, html`<tr key=${k + '+'} id=${id}><td class="sc-detalle" colspan="7"><${DetalleEjecucion} ...${p} fin=${c.finishedAt} /></td></tr>`] : [fila];
    })}</tbody></table></div>`;
}

export function Paginacion({ pagina: g, total, onPagina }) {
    const n = totalPaginas(total), b = (k, e, t, q, y) => html`<button type="button" key=${k} class=${y ? 'sc-pag sc-pag--actual' : 'sc-pag'} aria-label=${e} aria-current=${y ? 'page' : null}
aria-disabled=${!q} onClick=${() => q && q != g && onPagina(q)}>${t}</button>`;
    return (n > 1 || g > 1) && html`<nav class="sc-paginacion" aria-label="Páginas del historial">${b('a', 'Página anterior', IconoChevron({ dir: 'izquierda' }), g > 1 && g - 1)}${ventanaPaginas(g, n)
        .map((x, i) => x == '…' ? html`<span key=${'p' + i} class="sc-pag__puntos" aria-hidden="true">…</span>` : b(x, 'Página ' + x, x, x, x == g))}${b('s', 'Página siguiente', IconoChevron(), g < n && g + 1)}</nav>`;
}

export function Historial(p) {
    return html`<section class="sc-historial" aria-labelledby=${T}><div class="sc-historial__cabecera"><h2 id=${T}>Historial de ejecuciones</h2><${FiltrosHistorial} ...${p} /></div><${TablaHistorial} ...${p} />
<div class="sc-tabla-pie"><span>${textoRango(p.pagina, 10, p.datos?.total)}</span><${Paginacion} ...${p} total=${p.datos?.total} /></div></section>`;
}
