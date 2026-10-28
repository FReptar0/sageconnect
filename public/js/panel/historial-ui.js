import { html } from './vista.js';
import { IconoDescarga, IconoChevron } from './iconos.js';
import { horaMx, fechaHoraMx, duracion } from './formatos.js';
import { motivoLargo, ocultarIdsEmpresa } from './motivos.js';
import { FILTROS, etiquetaOrigen, totalPaginas, ventanaPaginas, textoRango, incluyeFilaEnCurso, textoVacio } from './historial.js';
import { rangoDia } from './rangos.js';
import { derivarPasos, nombreCon, duracionDe } from './pasos.js';
import { textoDetalleFila, lineaDetalle, etiquetaDespliegue } from './textos.js';
import { BarraPasos } from './componentes.js';

const T = 'sc-historial-titulo';
const COLUMNAS = ['Inicio', 'Origen', 'Duración', 'Pasos', 'Resultado', 'Operación', 'Detalle'];
const NINGUNO = 'No corrió ningún paso: ';
const ancho = x => html`<tr><td class="sc-vacio" colspan="7">${x}</td></tr>`;
const boton2 = (t, f) => html`<button type="button" class="sc-boton2" onClick=${() => f()}>${t}</button>`;
const pildora = (t, m) => html`<span class=${'sc-pildora sc-pildora--' + m}>${t}</span>`;

export const FiltrosHistorial = ({ filtro, dia, etiquetas, exportando, onFiltro, onDia, onExportar }) => html`<div class="sc-controles">
<div class="sc-chips" role="group" aria-label="Filtrar historial">${FILTROS.map(f => html`<button type="button" key=${f.id} class="sc-chip" aria-pressed=${f.id == filtro}
onClick=${() => f.id != filtro && onFiltro(f.id)}>${f.etiqueta}</button>`)}</div>
<label class="sc-dia">Día<select class="sc-select" value=${dia} onChange=${e => onDia(e.target.value)}>${['hoy', 'ayer', 'semana'].map(v => html`<option value=${v}>${etiquetas[v]}</option>`)}</select></label>
<button type="button" class="sc-boton2" aria-disabled=${!!exportando} onClick=${() => onExportar()}>${IconoDescarga()}${exportando ? 'Exportando…' : 'Exportar CSV'}</button></div>`;

export function DetalleEjecucion({ fin, detalle: x, empresas, varias, ahoraMs, onRecargarDetalle }) {
    if (x?.estado == 'fallo') return [html`<p>No se pudieron cargar los pasos de esta ejecución.</p>`, boton2('Volver a cargar los pasos', onRecargarDetalle)];
    if (x?.estado != 'listo') return 'Cargando pasos…';
    const r = x.registros.find(g => g.finishedAt == fin) || x.registros[0], e = r.errors?.[0];
    const d = Array.isArray(r.steps) && derivarPasos({ steps: r.steps, empresas, enCurso: false, motivoRegistro: e });
    let l = d ? [...d.segmentos.filter(s => s.estado == 'error'), ...d.erroresExtra] : [];
    if (!l.length && r.success === false) l = [{ error: e }];
    return [html`<p class="sc-detalle__linea">${lineaDetalle(r)}</p>`, d ? html`<${BarraPasos} derivado=${d} ahoraMs=${ahoraMs} />` : html`<p>Esta ejecución no tiene el detalle de sus pasos.</p>`,
        ...l.map(s => {
            const m = motivoLargo(s.error);
            return html`<div class="sc-detalle__error">${(s.nombre ? (s.posicion ? 'Paso ' + s.posicion + ' de ' + d.total + ', ' : '') + nombreCon(s, varias) + ': ' : NINGUNO) + m}.${s.error && m != s.error
                && html`<span class="sc-detalle__original">Mensaje del servicio: ${ocultarIdsEmpresa(s.error, empresas)}</span>`}</div>`;
        })];
}

export function TablaHistorial(p) {
    const { dia, datos: x, operacion: o, derivadoEnCurso: dc, abierta, varias, ahoraMs: a, recargando } = p;
    const ini = v => dia == 'hoy' ? horaMx(v) : fechaHoraMx(v);
    const celdas = (inicio, c, dur, pasos, pil, det) => [inicio, etiquetaOrigen(c.source), dur, pasos, pil, html`<span class="sc-mono">${String(c.operationId ?? '').slice(0, 8)}</span>`, det]
        .map((v, i) => html`<td title=${i > 5 ? v : null}>${v}</td>`);
    const fija = p.pagina == 1 && incluyeFilaEnCurso({ filtro: p.filtro, rango: rangoDia(dia, a), operacion: o }) && html`<tr class="sc-fila sc-fila--curso">${celdas(ini(o.startedAt), o,
        duracion(a - Date.parse(o.startedAt)), dc.correctos + ' de ' + dc.total, pildora('En curso', 'curso'), textoDetalleFila(null, { enCurso: dc }))}</tr>`;
    const filas = x?.executions || [], v = !filas.length && !fija && textoVacio({ filtro: p.filtro, dia, proximaHora: p.proximaHora });
    const fila = (c, i) => {
        const k = c.operationId + '|' + c.finishedAt, ab = k == abierta, id = 'sc-det-' + i;
        return [html`<tr key=${k} class=${ab ? 'sc-fila sc-fila--abierta' : 'sc-fila'} onClick=${() => p.onAbrir(c)}>${celdas(html`<button type="button" class="sc-despliegue"
aria-expanded=${ab} aria-controls=${id} aria-label=${etiquetaDespliegue(c, dia == 'hoy' ? a : 0)}>${IconoChevron({ abierto: ab })}${ini(c.startedAt)}</button>`, c, duracion(duracionDe(c)),
            c.stepsTotal ? c.stepsOk + ' de ' + c.stepsTotal : '—', c.success ? pildora('Correcta', 'ok') : pildora('Con error', 'error'), textoDetalleFila(c, { varias }))}</tr>`,
            ab && html`<tr key=${k + '+'} id=${id}><td class="sc-detalle" colspan="7"><${DetalleEjecucion} ...${p} fin=${c.finishedAt} /></td></tr>`];
    };
    return html`<div class="sc-tabla-caja"><table class="sc-tabla" aria-labelledby=${T} aria-busy=${!!recargando}><thead><tr>${COLUMNAS.map(t => html`<th scope="col">${t}</th>`)}</tr></thead>
<tbody class=${recargando ? 'sc-recargando' : null}>${fija}${p.fallo ? ancho([html`<p>No se pudo cargar el historial. Revisa la conexión con el servidor y vuelve a intentarlo.</p>`,
        boton2('Volver a cargar el historial', p.onRecargar)]) : p.cargando ? ancho('Cargando historial…') : v ? ancho([html`<b>${v.encabezado}</b>`, v.cuerpo]) : filas.map(fila)}</tbody></table></div>`;
}

export function Paginacion({ pagina, total, onPagina }) {
    const n = totalPaginas(total);
    const b = (k, et, t, q, act) => html`<button type="button" key=${k} class=${act ? 'sc-pag sc-pag--actual' : 'sc-pag'} aria-label=${et} aria-current=${act ? 'page' : null}
aria-disabled=${q ? null : 'true'} onClick=${() => q && q != pagina && onPagina(q)}>${t}</button>`;
    return n > 1 && html`<nav class="sc-paginacion" aria-label="Páginas del historial">${b('a', 'Página anterior', IconoChevron({ dir: 'izquierda' }), pagina > 1 && pagina - 1)}
${ventanaPaginas(pagina, n).map((x, i) => x == '…' ? html`<span key=${'p' + i} class="sc-pag__puntos" aria-hidden="true">…</span>` : b(x, 'Página ' + x, x, x, x == pagina))}
${b('s', 'Página siguiente', IconoChevron(), pagina < n && pagina + 1)}</nav>`;
}

export function Historial(p) {
    return html`<section class="sc-historial" aria-labelledby=${T}><div class="sc-historial__cabecera"><h2 id=${T}>Historial de ejecuciones</h2><${FiltrosHistorial} ...${p} /></div>
<${TablaHistorial} ...${p} /><div class="sc-tabla-pie"><span>${textoRango(p.pagina, 10, p.datos?.total)}</span><${Paginacion} pagina=${p.pagina} total=${p.datos?.total} onPagina=${p.onPagina} /></div></section>`;
}
