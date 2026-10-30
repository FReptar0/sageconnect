import { enRango } from './rangos.js';

const fijo = Object.freeze;
export const FILTROS = fijo([
    { id: 'todas', etiqueta: 'Todas' },
    { id: 'boton', etiqueta: 'Botón', origin: 'manual' },
    { id: 'automaticas', etiqueta: 'Automáticas', origin: 'cron' },
    { id: 'con-error', etiqueta: 'Con error', result: 'error' }
].map(fijo));

export const ORIGEN = fijo({
    manual: fijo({ columna: 'Botón', enCurso: 'iniciada con el botón', terminada: 'con el botón' }),
    cron: fijo({ columna: 'Automática', enCurso: 'automática', terminada: 'automática' })
});

export function etiquetaOrigen(source, forma = 'columna') {
    const o = source === 'manual' || source === 'cron' ? ORIGEN[source] : null;
    return o ? o[forma] : forma === 'columna' ? '—' : null;
}

const filtroDe = id => FILTROS.find(f => f.id === id) || FILTROS[0];

export function paramsRango({ filtro, rango }) {
    const f = filtroDe(filtro);
    const p = new URLSearchParams({ from: rango.desde, to: rango.hasta });
    if (f.origin) p.set('origin', f.origin);
    if (f.result) p.set('result', f.result);
    return p;
}

export function paramsHistorial({ filtro, rango, page = 1, pageSize = 10 }) {
    const p = paramsRango({ filtro, rango });
    p.set('page', Math.max(1, page | 0));
    p.set('pageSize', pageSize);
    return p;
}

export const totalPaginas = (total, pageSize = 10) => total > 0 && pageSize > 0 ? Math.ceil(total / pageSize) : 0;
export const paginaValida = (pagina, total, pageSize = 10) => Math.min(Math.max(1, pagina | 0), totalPaginas(total, pageSize) || 1);

export function ventanaPaginas(actual, total) {
    if (total <= 7) return Array.from({ length: Math.max(0, total) }, (_, i) => i + 1);
    const a = Math.min(Math.max(actual, 1), total);
    const v = [];
    for (const x of [1, a - 1, a, a + 1, total]) {
        const u = v[v.length - 1];
        if (x < 1 || x > total || x <= u) continue;
        if (x - u > 1) v.push('…');
        v.push(x);
    }
    return v;
}

const GUARDA = 'El historial guarda los últimos 7 días.';
export function textoRango(page, pageSize, total) {
    if (!(total > 0)) return GUARDA;
    return ((page - 1) * pageSize + 1) + '–' + Math.min(page * pageSize, total) + ' de ' + total + ' · ' + GUARDA;
}

export function incluyeFilaEnCurso({ filtro, rango, operacion }) {
    const f = filtroDe(filtro);
    return !!operacion && enRango(operacion.startedAt, rango) && !f.result && (!f.origin || f.origin === operacion.source);
}

const VACIO = { todas: '', boton: ' con el botón', automaticas: ' automáticas', 'con-error': ' con error' };
const USA = 'usa «Ejecutar proceso ahora».';
export function textoVacio({ filtro, dia, proximaHora }) {
    const f = filtroDe(filtro).id;
    const d = dia === 'ayer' ? 'ayer' : dia === 'semana' ? 'en los últimos 7 días' : 'hoy';
    const encabezado = 'No hay ejecuciones' + VACIO[f] + ' ' + d;
    const cuerpo = f !== 'todas' || d !== 'hoy' ? 'Cambia el filtro o el día para ver otras ejecuciones.'
        : proximaHora ? 'La primera automática de hoy corre a las ' + proximaHora + '. Si la necesitas antes, ' + USA
            : 'Si necesitas correr el proceso ahora, ' + USA;
    return { encabezado, cuerpo };
}
