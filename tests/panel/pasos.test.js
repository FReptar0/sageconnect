/**
 * Fase 25 (25-08): segmentos de la barra de pasos (D-21, D-22, REQ-25-02, REQ-25-08).
 */
const p = require('../../public/js/panel/pasos.js');

const T = (step, tenant, ini, fin, error = null) => ({
    step,
    tenant,
    startedAt: '2026-10-27T17:30:' + ini + 'Z',
    finishedAt: fin === null ? null : '2026-10-27T17:30:' + fin + 'Z',
    error
});
const UNA = [{ id: 'T1', base: 'COPDAT' }];
const estados = d => d.segmentos.map(s => s.estado);

describe('pasos.js', () => {
    test('catálogo: 7 pasos en el orden de forResponse y el importador al final', () => {
        expect(p.PASOS_EMPRESA).toEqual(['buildProviders', 'downloadCFDI', 'checkPayments', 'uploadPayments',
            'createPurchaseOrders', 'processOrderChanges', 'closePurchaseOrders']);
        expect(p.PASO_IMPORTADOR).toBe('startChildProcess');
        expect(p.PASOS_EMPRESA.concat(p.PASO_IMPORTADOR).map(p.nombrePaso)).toEqual(['Proveedores', 'Facturas',
            'Complementos', 'Pagos', 'OC nuevas', 'Cambios en OC', 'Cierre de OC', 'Registro en Sage']);
        expect(p.nombrePaso('otraCosa')).toBe('otraCosa');
        expect(p.nombrePaso('constructor')).toBe('constructor');
    });

    test('P-01 (REQ-2): 1 correcto, 1 con error, 5 No corrió y el importador correcto', () => {
        const d = p.derivarPasos({
            steps: [T('buildProviders', 'T1', '00', '10'), T('downloadCFDI', 'T1', '10', '40', 'timeout of 30000ms exceeded'),
                T('startChildProcess', null, '41', '55')],
            empresas: UNA,
            enCurso: false
        });
        expect(estados(d)).toEqual(['correcto', 'error', 'nocorrio', 'nocorrio', 'nocorrio', 'nocorrio', 'nocorrio', 'correcto']);
        expect(d.correctos).toBe(2);
        expect(d.conError).toBe(1);
        expect(d.noCorrio).toBe(5);
        expect(d.total).toBe(8);
        expect(d.grupos).toHaveLength(1);
        expect(d.grupos[0].segmentos).toHaveLength(7);
        expect(d.importador.estado).toBe('correcto');
        expect(d.segmentos[1].error).toBe('timeout of 30000ms exceeded');
        expect(d.posicionActual).toBeNull();
    });

    test('P-02: en curso con 3 terminados y el 4.º abierto', () => {
        const d = p.derivarPasos({
            steps: [T('buildProviders', 'T1', '00', '01'), T('downloadCFDI', 'T1', '01', '02'),
                T('checkPayments', 'T1', '02', '03'), T('uploadPayments', 'T1', '03', null)],
            empresas: UNA,
            enCurso: true
        });
        expect(estados(d)).toEqual(['correcto', 'correcto', 'correcto', 'curso', 'pendiente', 'pendiente', 'pendiente', 'pendiente']);
        expect(d.posicionActual).toBe(4);
    });

    test('P-03: los 7 terminados y el importador abierto', () => {
        const steps = p.PASOS_EMPRESA.map((k, i) => T(k, 'T1', '0' + i, '0' + (i + 1)));
        steps.push(T('startChildProcess', null, '08', null));
        const d = p.derivarPasos({ steps, empresas: UNA, enCurso: true });
        expect(d.segmentos[7].estado).toBe('curso');
        expect(d.importador.estado).toBe('curso');
        expect(p.estaImportando(steps)).toBe(true);
        expect(d.posicionActual).toBe(8);
    });

    test('P-04: paso sin finishedAt en un registro terminado cuenta como error con el motivo del registro', () => {
        const d = p.derivarPasos({
            steps: [T('buildProviders', 'T1', '00', '01'), T('downloadCFDI', 'T1', '01', '02'), T('checkPayments', 'T1', '02', null)],
            empresas: UNA,
            enCurso: false,
            motivoRegistro: 'Timeout'
        });
        expect(d.segmentos[2].estado).toBe('error');
        expect(d.segmentos[2].error).toBe('Timeout');
        expect(estados(d).slice(3)).toEqual(['nocorrio', 'nocorrio', 'nocorrio', 'nocorrio', 'nocorrio']);
        expect(d.importador.estado).toBe('nocorrio');
    });

    test('P-05: 2 empresas → 15 segmentos; el error de la primera no afecta a la segunda', () => {
        const steps = [T('buildProviders', 'T1', '00', '01'), T('downloadCFDI', 'T1', '01', '02', 'x')]
            .concat(p.PASOS_EMPRESA.map(k => T(k, 'T2', '03', '04')));
        const d = p.derivarPasos({ steps, empresas: [{ id: 'T1', base: 'COPDAT' }, { id: 'T2', base: 'OTRA' }], enCurso: false });
        expect(d.total).toBe(15);
        expect(d.grupos.map(g => g.base)).toEqual(['COPDAT', 'OTRA']);
        expect(estados(d).slice(0, 7)).toEqual(['correcto', 'error', 'nocorrio', 'nocorrio', 'nocorrio', 'nocorrio', 'nocorrio']);
        expect(estados(d).slice(7, 14)).toEqual(Array(7).fill('correcto'));
        expect(d.segmentos[14].clave).toBe('startChildProcess');
        expect(d.segmentos[14].estado).toBe('nocorrio');
        expect(d.segmentos[9].posicion).toBe(10);
    });

    test('P-06: sin empresas configuradas, grupos por las empresas de los pasos; sin nada, 8', () => {
        const d = p.derivarPasos({ steps: [T('buildProviders', 'A', '00', '01'), T('buildProviders', 'B', '01', '02')], enCurso: false });
        expect(d.grupos.map(g => [g.empresaId, g.base])).toEqual([['A', null], ['B', null]]);
        expect(d.total).toBe(15);
        const v = p.derivarPasos({ steps: [], empresas: [], enCurso: true });
        expect(v.grupos).toHaveLength(1);
        expect(v.total).toBe(8);
        expect(v.posicionActual).toBe(1);
    });

    test('P-07: sin pasos (null o undefined) → 8 segmentos sin datos', () => {
        for (const steps of [null, undefined]) {
            const d = p.derivarPasos({ steps, empresas: UNA, enCurso: true });
            expect(estados(d)).toEqual(Array(8).fill('sindatos'));
            expect(d.posicionActual).toBeNull();
        }
        expect(p.derivarPasos({}).total).toBe(8);
    });

    test('P-08: clave fuera de la lista con error → no es segmento; va a erroresExtra', () => {
        const d = p.derivarPasos({ steps: [T('pasoNuevo', 'T1', '00', '01', 'falló'), T('pasoMudo', 'T1', '00', '01')], empresas: UNA, enCurso: false });
        expect(d.segmentos.some(s => s.clave === 'pasoNuevo')).toBe(false);
        expect(d.erroresExtra).toEqual([expect.objectContaining({ clave: 'pasoNuevo', nombre: 'pasoNuevo', error: 'falló' })]);
    });

    test('P-09: dos entradas de la misma clave y empresa → cuenta la última', () => {
        const d = p.derivarPasos({
            steps: [T('buildProviders', 'T1', '00', '01', 'viejo'), T('buildProviders', 'T1', '02', '05')],
            empresas: UNA,
            enCurso: false
        });
        expect(d.segmentos[0].estado).toBe('correcto');
        expect(d.segmentos[0].duracionMs).toBe(3000);
    });

    test('P-10: estaImportando y ultimoPasoAbierto nunca lanzan', () => {
        const abierto = T('downloadCFDI', 'T1', '01', null);
        expect(p.estaImportando([T('startChildProcess', null, '00', null), abierto])).toBe(false);
        for (const x of [null, undefined, 'x', {}, 3]) expect(p.estaImportando(x)).toBe(false);
        expect(p.estaImportando([null, T('startChildProcess', null, '00', null)])).toBe(true);
        expect(p.ultimoPasoAbierto([T('buildProviders', 'T1', '00', '01'), abierto, T('checkPayments', 'T1', '02', '03')])).toBe(abierto);
        expect(p.ultimoPasoAbierto([T('buildProviders', 'T1', '00', '01')])).toBeNull();
        expect(p.ultimoPasoAbierto(null)).toBeNull();
    });

    test('P-11: forma de cada segmento', () => {
        const d = p.derivarPasos({ steps: [T('buildProviders', 'T1', '00', '41')], empresas: UNA, enCurso: true });
        expect(d.segmentos[0]).toEqual({
            clave: 'buildProviders',
            nombre: 'Proveedores',
            empresaId: 'T1',
            base: 'COPDAT',
            estado: 'correcto',
            inicio: '2026-10-27T17:30:00Z',
            fin: '2026-10-27T17:30:41Z',
            duracionMs: 41000,
            error: null,
            posicion: 1
        });
        expect(d.segmentos[1]).toMatchObject({ clave: 'downloadCFDI', estado: 'pendiente', inicio: null, fin: null, duracionMs: null, posicion: 2 });
        expect(d.importador).toMatchObject({ nombre: 'Registro en Sage', empresaId: null, base: null, posicion: 8 });
    });

    test('primerError y masErrores (apoyo de franja, avisos y detalle)', () => {
        const d = p.derivarPasos({
            steps: [T('buildProviders', 'T1', '00', '10'), T('downloadCFDI', 'T1', '10', '40', 'e1'), T('startChildProcess', null, '41', '55', 'e2')],
            empresas: UNA,
            enCurso: false
        });
        expect(p.primerError(d).clave).toBe('downloadCFDI');
        expect(p.primerError(null)).toBeNull();
        expect(p.masErrores({ errors: ['a', 'b', 'c'] }, d)).toBe(2);
        expect(p.masErrores({ errors: [] }, d)).toBe(1);
        expect(p.masErrores(null, null)).toBe(0);
        expect(p.nombreCon(d.segmentos[1], true)).toBe('Facturas (COPDAT)');
        expect(p.nombreCon(d.segmentos[1], false)).toBe('Facturas');
    });
});

// 25-22 (WR-102): registro cortado; la detección se ata a los textos que escribe el servidor.
describe('pasos.js — registro cortado (WR-102)', () => {
    const { INCOMPLETE_STEPS_TEXT, SOURCELESS_ERROR_CODES } = require('../../src/utils/HistoryStore');
    const e = require('../../public/js/panel/estado.js');
    const ok = (tenant, n, d = '0') => p.PASOS_EMPRESA.slice(0, n).map((k, i) => T(k, tenant, d + i, d + (i + 1)));

    test('P-12: motivoCorte y esCorte reconocen Timeout, ManualForceRelease y el texto de pasos incompletos, en cualquier posición', () => {
        for (const c of SOURCELESS_ERROR_CODES.concat(INCOMPLETE_STEPS_TEXT)) {
            expect(p.motivoCorte({ errors: [c] })).toBe(c);
            expect(p.motivoCorte({ errors: ['downloadCFDI (COPDAT): x', c] })).toBe(c);
            expect(p.esCorte(c)).toBe(true);
        }
        for (const r of [{ errors: [] }, { errors: ['x'] }, { errors: ['Step timeout after 5m'] }, { errors: ['Timeout extra'] }, { errors: 'Timeout' }, {}, null, undefined]) {
            expect(p.motivoCorte(r)).toBeUndefined();
        }
        for (const x of ['x', 'Timeout extra', 'Step timeout after 5m', '', null, undefined]) expect(p.esCorte(x)).toBe(false);
    });

    test('P-13: con cortado, lo que no tiene entrada después del corte queda sin datos; lo que se saltó una falla, No corrió', () => {
        const a = { steps: [T('buildProviders', 'T1', '00', '10'), T('downloadCFDI', 'T1', '10', null)], empresas: UNA, enCurso: false, motivoRegistro: 'Timeout' };
        const da = p.derivarPasos({ ...a, cortado: true });
        expect(estados(da)).toEqual(['correcto', 'error', 'sindatos', 'sindatos', 'sindatos', 'sindatos', 'sindatos', 'sindatos']);
        expect(da.noCorrio).toBe(0);
        expect(da.segmentos[1].error).toBe('Timeout');
        const db = p.derivarPasos({ steps: [T('buildProviders', 'T1', '00', '10'), T('downloadCFDI', 'T1', '10', '20', 'e1'), T('startChildProcess', null, '21', null)],
            empresas: UNA, enCurso: false, motivoRegistro: 'Timeout', cortado: true });
        expect(estados(db)).toEqual(['correcto', 'error', 'nocorrio', 'nocorrio', 'nocorrio', 'nocorrio', 'nocorrio', 'error']);
        const dc = p.derivarPasos({ steps: ok('T1', 7), empresas: UNA, enCurso: false, motivoRegistro: 'ManualForceRelease', cortado: true });
        expect(estados(dc)).toEqual(Array(7).fill('correcto').concat('sindatos'));
        expect(e.textoResumenPasos({ derivado: dc, duracionMs: 1500000 })).toBe('7 de 8 correctos');
        const dv = p.derivarPasos({ steps: [], empresas: UNA, enCurso: false, motivoRegistro: 'Timeout', cortado: true });
        expect(estados(dv)).toEqual(Array(8).fill('sindatos'));
        expect(e.textoResumenPasos({ derivado: dv, duracionMs: 1500000 })).toBe('0 de 8 correctos');
        expect(estados(p.derivarPasos(a)).slice(2)).toEqual(Array(6).fill('nocorrio'));
    });

    test('P-14: deRegistro deriva con el corte, y el paso abierto lleva el motivo del corte aunque errors traiga antes otro (motivoDelRegistro)', () => {
        const r = { errors: ['downloadCFDI (COPDAT): e1', 'Timeout'], steps: [T('buildProviders', 'T1', '00', '10'), T('downloadCFDI', 'T1', '10', '20', 'e1'), T('startChildProcess', null, '21', null)] };
        const d = p.deRegistro(r, UNA);
        expect(d.importador).toMatchObject({ estado: 'error', error: 'Timeout' });
        expect(estados(d).slice(2, 7)).toEqual(Array(5).fill('nocorrio'));
        const sin = p.deRegistro({ errors: ['downloadCFDI (COPDAT): e1'], steps: [T('buildProviders', 'T1', '00', '10'), T('downloadCFDI', 'T1', '10', '20', 'e1')] }, UNA);
        expect(estados(sin).slice(2)).toEqual(Array(6).fill('nocorrio'));
        expect(p.motivoDelRegistro(r)).toBe('Timeout');
        expect(p.motivoDelRegistro({ errors: ['a', 'b'] })).toBe('a');
        for (const x of [{ errors: [] }, {}, null]) expect(p.motivoDelRegistro(x)).toBeUndefined();
    });

    test('P-15: despuesDe nombra el último paso que empezó en un corte entre pasos', () => {
        const r = { errors: ['Timeout'], steps: ok('T1', 4) };
        expect(p.despuesDe(r, p.deRegistro(r, UNA))).toBe('Después del paso 4 de 8, Pagos: ');
        const DOS = UNA.concat([{ id: 'T2', base: 'OTRA' }]);
        const r2 = { errors: ['ManualForceRelease'], steps: ok('T1', 7).concat(ok('T2', 4, '1')) };
        expect(p.despuesDe(r2, p.deRegistro(r2, DOS), true)).toBe('Después del paso 11 de 15, Pagos (OTRA): ');
        const sinCorte = { errors: ['x'], steps: r.steps };
        expect(p.despuesDe(sinCorte, p.deRegistro(sinCorte, UNA))).toBe('');
        const vacio = { errors: ['Timeout'], steps: [] };
        expect(p.despuesDe(vacio, p.deRegistro(vacio, UNA))).toBe('');
        for (const x of [null, false]) expect(p.despuesDe(r, x)).toBe('');
    });
});
