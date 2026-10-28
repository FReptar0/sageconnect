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

export function derivarPasos({ steps, empresas, enCurso, motivoRegistro } = {}) {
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
    const actual = segmentos.find(s => s.estado == 'curso') || segmentos.find(s => s.estado == 'pendiente');
    return { grupos, importador, segmentos, total: segmentos.length, correctos: cuenta('correcto'), conError: cuenta('error'), noCorrio: cuenta('nocorrio'),
        posicionActual: enCurso && L ? actual?.posicion ?? segmentos.length : null,
        erroresExtra: (L || []).filter(s => s.error && !enCatalogo(s.step)).map(s => ({ clave: s.step, nombre: s.step, empresaId: s.tenant ?? null, base: null, error: s.error, posicion: null })) };
}

export const primerError = d => d && (d.segmentos.find(s => s.estado == 'error') || d.erroresExtra[0]) || null;
export const masErrores = (r, d) => Math.max(1, r && Array.isArray(r.errors) ? r.errors.length : 0, d ? d.conError + d.erroresExtra.length : 0) - 1;
export const nombreCon = (s, varias) => s.nombre + (varias && s.base ? ' (' + s.base + ')' : '');
export const deRegistro = (r, empresas) => derivarPasos({ steps: r && r.steps, empresas, motivoRegistro: r && Array.isArray(r.errors) ? r.errors[0] : undefined });
export const duracionDe = r => Number.isFinite(r.durationMs) ? r.durationMs : Date.parse(r.finishedAt) - Date.parse(r.startedAt);
