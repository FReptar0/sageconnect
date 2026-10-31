export const NOMBRE_PASO = Object.freeze({ buildProviders: 'Proveedores', downloadCFDI: 'Facturas', checkPayments: 'Complementos', uploadPayments: 'Pagos',
    createPurchaseOrders: 'OC nuevas', processOrderChanges: 'Cambios en OC', closePurchaseOrders: 'Cierre de OC', startChildProcess: 'Registro en Sage' });
export const PASOS_EMPRESA = Object.keys(NOMBRE_PASO).slice(0, 7);
export const PASO_IMPORTADOR = 'startChildProcess';
const enCatalogo = k => Object.prototype.hasOwnProperty.call(NOMBRE_PASO, k);
export const nombrePaso = k => enCatalogo(k) ? NOMBRE_PASO[k] : k;

export function ultimoPasoAbierto(sp) {
    for (let i = Array.isArray(sp) ? sp.length : 0; i--;) if (sp[i] && !sp[i].finishedAt) return sp[i];
    return null;
}

export const estaImportando = sp => (ultimoPasoAbierto(sp) || {}).step === 'startChildProcess';

// Textos de corte; el de pasos incompletos lo escribe HistoryStore.js (INCOMPLETE_STEPS_TEXT).
const CORTE = /^(?:Timeout|ManualForceRelease)$|^Pasos incompletos/;
export const esCorte = e => CORTE.test(e);
export const motivoCorte = r => r && Array.isArray(r.errors) ? r.errors.find(esCorte) : undefined;
// Regla 3 de la UI-SPEC: el motivo del registro es el del corte, si lo hay; si no, el primer error.
export const motivoDelRegistro = r => motivoCorte(r) || (r && Array.isArray(r.errors) ? r.errors[0] : undefined);

export function derivarPasos({ steps, empresas, enCurso, motivoRegistro, cortado } = {}) {
    const L = Array.isArray(steps) ? steps.filter(s => s && typeof s == 'object') : null;
    const segmentos = [];
    const cuenta = e => segmentos.filter(s => s.estado == e).length;
    let emp = (Array.isArray(empresas) ? empresas : []).filter(Boolean).map(e => ({ id: e.id ?? null, base: e.base ?? null }));
    if (!emp.length) for (const s of L || []) if (s.tenant != null && PASOS_EMPRESA.includes(s.step) && !emp.some(e => e.id === s.tenant)) emp.push({ id: s.tenant, base: null });
    if (!emp.length) emp = [{ id: null, base: null }];
    const seg = (clave, e, cayo) => {
        let x;
        for (const s of L || []) if (s.step === clave && (s.tenant ?? null) === e.id) x = s;
        const inicio = x?.startedAt ?? null, fin = x?.finishedAt ?? null, ms = Date.parse(fin) - Date.parse(inicio);
        const estado = !L ? 'sindatos' : x ? (x.error || !(fin || enCurso) ? 'error' : fin ? 'correcto' : 'curso') : cayo || !enCurso ? 'nocorrio' : 'pendiente';
        const r = { clave, nombre: nombrePaso(clave), empresaId: e.id, base: e.base, estado, inicio, fin, duracionMs: estado == 'correcto' && ms >= 0 ? ms : null,
            error: estado == 'error' ? x.error || motivoRegistro || null : null, posicion: segmentos.length + 1 };
        segmentos.push(r);
        return r;
    };
    const grupos = emp.map(e => {
        let cayo = false;
        return { empresaId: e.id, base: e.base, segmentos: PASOS_EMPRESA.map(k => {
            const r = seg(k, e, cayo);
            cayo ||= r.estado == 'error';
            return r;
        }) };
    });
    const importador = seg(PASO_IMPORTADOR, { id: null, base: null });
    // WR-102: en un registro cortado, lo que no tiene entrada después del último paso que empezó no se sabe.
    if (cortado) {
        const u = Math.max(0, ...segmentos.filter(s => s.inicio).map(s => s.posicion));
        for (const s of segmentos) if (s.estado == 'nocorrio' && s.posicion > u) s.estado = 'sindatos';
    }
    const actual = segmentos.find(s => s.estado == 'curso') || segmentos.find(s => s.estado == 'pendiente');
    return { grupos, importador, segmentos, total: segmentos.length, correctos: cuenta('correcto'), conError: cuenta('error'), noCorrio: cuenta('nocorrio'), cortado: !!cortado,
        posicionActual: enCurso && L ? actual?.posicion ?? segmentos.length : null,
        erroresExtra: (L || []).filter(s => s.error && !enCatalogo(s.step)).map(s => ({ clave: s.step, nombre: s.step, empresaId: s.tenant ?? null, base: null, error: s.error, posicion: null })) };
}

export const primerError = d => d && (d.segmentos.find(s => s.estado == 'error') || d.erroresExtra[0]) || null;
export const masErrores = (r, d) => Math.max(1, r && Array.isArray(r.errors) ? r.errors.length : 0, d ? d.conError + d.erroresExtra.length : 0) - 1;
export const nombreCon = (s, varias) => s.nombre + (varias && s.base ? ' (' + s.base + ')' : '');
// Decisión de Yahir del 2026-10-30 («Después del paso N…»): en un corte, el último paso que empezó.
export function despuesDe(r, d, varias) {
    const u = motivoCorte(r) && d && d.segmentos.filter(s => s.inicio).at(-1);
    return u ? 'Después del paso ' + u.posicion + ' de ' + d.total + ', ' + nombreCon(u, varias) + ': ' : '';
}
export const deRegistro = (r, empresas) => derivarPasos({ steps: r && r.steps, empresas, cortado: !!motivoCorte(r), motivoRegistro: motivoDelRegistro(r) });
export const duracionDe = r => Number.isFinite(r.durationMs) ? r.durationMs : Date.parse(r.finishedAt) - Date.parse(r.startedAt);
