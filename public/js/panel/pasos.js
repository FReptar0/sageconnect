export const PASOS_EMPRESA = ['buildProviders', 'downloadCFDI', 'checkPayments', 'uploadPayments', 'createPurchaseOrders', 'processOrderChanges', 'closePurchaseOrders'];
export const PASO_IMPORTADOR = 'startChildProcess';
export const NOMBRE_PASO = Object.freeze({
    buildProviders: 'Proveedores',
    downloadCFDI: 'Facturas',
    checkPayments: 'Complementos',
    uploadPayments: 'Pagos',
    createPurchaseOrders: 'OC nuevas',
    processOrderChanges: 'Cambios en OC',
    closePurchaseOrders: 'Cierre de OC',
    startChildProcess: 'Registro en Sage'
});

const enCatalogo = k => Object.prototype.hasOwnProperty.call(NOMBRE_PASO, k);
export const nombrePaso = k => enCatalogo(k) ? NOMBRE_PASO[k] : k;

export function ultimoPasoAbierto(sp) {
    if (!Array.isArray(sp)) return null;
    for (let i = sp.length - 1; i >= 0; i--) if (sp[i] && !sp[i].finishedAt) return sp[i];
    return null;
}

export function estaImportando(sp) {
    const p = ultimoPasoAbierto(sp);
    return !!p && p.step === 'startChildProcess';
}

export function derivarPasos({ steps, empresas, enCurso, motivoRegistro } = {}) {
    const lista = Array.isArray(steps) ? steps.filter(s => s && typeof s === 'object') : null;
    let emp = Array.isArray(empresas) ? empresas.filter(Boolean).map(e => ({ id: e.id ?? null, base: e.base ?? null })) : [];
    if (!emp.length) {
        const ids = [];
        for (const s of lista || []) if (s.tenant != null && PASOS_EMPRESA.includes(s.step) && !ids.includes(s.tenant)) ids.push(s.tenant);
        emp = ids.length ? ids.map(id => ({ id, base: null })) : [{ id: null, base: null }];
    }
    const segmentos = [];
    const seg = (clave, e, cayo) => {
        let x = null;
        for (const s of lista || []) if (s.step === clave && (s.tenant ?? null) === e.id) x = s;
        const ini = x ? x.startedAt ?? null : null;
        const fin = x ? x.finishedAt ?? null : null;
        const estado = !lista ? 'sindatos'
            : x ? (x.error ? 'error' : fin ? 'correcto' : enCurso ? 'curso' : 'error')
                : cayo || !enCurso ? 'nocorrio' : 'pendiente';
        const ms = Date.parse(fin) - Date.parse(ini);
        const r = {
            clave,
            nombre: nombrePaso(clave),
            empresaId: e.id,
            base: e.base,
            estado,
            inicio: ini,
            fin,
            duracionMs: estado === 'correcto' && ms >= 0 ? ms : null,
            error: estado === 'error' ? x.error || motivoRegistro || null : null,
            posicion: segmentos.length + 1
        };
        segmentos.push(r);
        return r;
    };
    const grupos = emp.map(e => {
        let cayo = false;
        return { empresaId: e.id, base: e.base, segmentos: PASOS_EMPRESA.map(k => {
            const r = seg(k, e, cayo);
            cayo = cayo || r.estado === 'error';
            return r;
        }) };
    });
    const importador = seg(PASO_IMPORTADOR, { id: null, base: null }, false);
    const cuenta = e => segmentos.filter(s => s.estado === e).length;
    const actual = segmentos.find(s => s.estado === 'curso') || segmentos.find(s => s.estado === 'pendiente');
    return {
        grupos,
        importador,
        segmentos,
        total: segmentos.length,
        correctos: cuenta('correcto'),
        conError: cuenta('error'),
        noCorrio: cuenta('nocorrio'),
        posicionActual: !enCurso || !lista ? null : actual ? actual.posicion : segmentos.length,
        erroresExtra: (lista || []).filter(s => s.error && !enCatalogo(s.step))
            .map(s => ({ clave: s.step, nombre: s.step, empresaId: s.tenant ?? null, base: null, error: s.error, posicion: null }))
    };
}

export const primerError = d => d && (d.segmentos.find(s => s.estado === 'error') || d.erroresExtra[0]) || null;

export function masErrores(reg, d) {
    const n = Math.max(reg && Array.isArray(reg.errors) ? reg.errors.length : 0, d ? d.conError + d.erroresExtra.length : 0);
    return Math.max(0, n - 1);
}

export const nombreCon = (s, varias) => s.nombre + (varias && s.base ? ' (' + s.base + ')' : '');
