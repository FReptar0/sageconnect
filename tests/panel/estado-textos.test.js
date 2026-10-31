/**
 * Fase 25 (25-08): estado de la página, franja de error, avisos, columna Detalle,
 * fila desplegada y mosaicos (REQ-25-07, REQ-25-09, REQ-25-12, D-05, D-06, H-7).
 */
const p = require('../../public/js/panel/pasos.js');
const e = require('../../public/js/panel/estado.js');
const t = require('../../public/js/panel/textos.js');

const OP = '7f3c9a2e-0000-0000-0000-000000000000';
const OP2 = '4d9e0b71-0000-0000-0000-000000000000';
const TEN = 'tnt-9f8e7d6c';
const UNA = [{ id: TEN, base: 'COPDAT' }];
// 11:39:18 en México (UTC−6)
const AHORA = Date.parse('2026-10-27T17:39:18Z');
const S = (step, tenant, ini, fin, error = null) => ({
    step,
    tenant,
    startedAt: '2026-10-27T17:' + ini + 'Z',
    finishedAt: fin === null ? null : '2026-10-27T17:' + fin + 'Z',
    error
});
const EMP = p.PASOS_EMPRESA;
const okHasta = n => EMP.slice(0, n).map((k, i) => S(k, TEN, '45:0' + i, '45:0' + (i + 1)));
const der = (steps, enCurso = false, empresas = UNA, motivoRegistro) => p.derivarPasos({ steps, empresas, enCurso, motivoRegistro });

// Registro del diseño (REQ-2): Proveedores bien, Facturas con error, importador bien.
const PASOS_REQ2 = [S('buildProviders', TEN, '45:02', '45:20'),
    S('downloadCFDI', TEN, '45:20', '45:50', 'timeout of 30000ms exceeded — step=downloadCFDI tenant=' + TEN),
    S('startChildProcess', null, '46:00', '50:53')];
const REG_REQ2 = {
    operationId: OP2, startedAt: '2026-10-27T17:45:02Z', finishedAt: '2026-10-27T17:50:53Z',
    success: false, source: 'cron', errors: ['downloadCFDI (COPDAT): timeout of 30000ms exceeded'], steps: PASOS_REQ2
};
const textos = [];
const guarda = x => (textos.push(x), x);

describe('estado.js — derivarEstadoPagina (E-01, E-02)', () => {
    const enCurso = okHasta(3).concat([S('uploadPayments', TEN, '45:03', null)]);
    const opBoton = { operationId: OP, startedAt: '2026-10-27T17:38:04Z', stepProgress: enCurso, source: 'manual' };
    const base = { respondio: true, fallo: false, es503: false, ahoraMs: AHORA, M: 8 };
    const ultimoOk = { operationId: OP, startedAt: '2026-10-27T17:30:12Z', finishedAt: '2026-10-27T17:32:30Z', durationMs: 138000, success: true, source: 'cron' };

    test('S0: sin primera respuesta', () => {
        const r = guarda(e.derivarEstadoPagina({ respondio: false, M: 8, ahoraMs: AHORA }));
        expect(r).toMatchObject({ id: 'S0', punto: 'gris', pulso: false, titulo: 'Consultando el estado…', metadatos: '', franja: null,
            boton: { etiqueta: 'Ejecutar proceso ahora', deshabilitado: false, icono: 'play' },
            ayuda: 'Corre los mismos 8 pasos que la ejecución automática.' });
    });

    test('S5: la última consulta falló, aunque haya operación', () => {
        const r = guarda(e.derivarEstadoPagina({ ...base, fallo: true, operacion: opBoton, ultimoDatoMs: Date.parse('2026-10-27T17:39:02Z') }));
        expect(r).toMatchObject({ id: 'S5', punto: 'gris', titulo: 'No hay conexión con el servicio',
            metadatos: 'Último dato a las 11:39:02. El panel vuelve a intentarlo solo.',
            boton: { etiqueta: 'Ejecutar proceso ahora', deshabilitado: false },
            ayuda: 'Si ya hay una ejecución en curso, el servicio no inicia otra.' });
        expect(e.derivarEstadoPagina({ ...base, fallo: true }).metadatos)
            .toBe('Todavía no se pudo leer el estado. El panel vuelve a intentarlo solo.');
    });

    test('S6: 503 con y sin mensaje', () => {
        const r = guarda(e.derivarEstadoPagina({ ...base, fallo: true, es503: true, mensaje503: 'Servicio en mantenimiento.' }));
        expect(r).toMatchObject({ id: 'S6', punto: 'rojo', titulo: 'El servicio no está disponible',
            metadatos: 'Servicio en mantenimiento. El panel vuelve a intentarlo solo.',
            boton: { etiqueta: 'Ejecutar proceso ahora', deshabilitado: false } });
        expect(e.derivarEstadoPagina({ ...base, es503: true }).metadatos)
            .toBe('El servicio respondió sin datos. El panel vuelve a intentarlo solo.');
    });

    test('S2 y S3: operación en curso (E-02 con el botón)', () => {
        const r = guarda(e.derivarEstadoPagina({ ...base, operacion: opBoton, derivado: der(enCurso, true), ultimo: REG_REQ2 }));
        expect(r).toMatchObject({ id: 'S2', punto: 'azul', pulso: true, titulo: 'Sincronizando · paso 4 de 8',
            metadatos: 'Operación 7f3c9a2e · iniciada con el botón · 11:38:04 · lleva 1 min 14 s',
            boton: { etiqueta: 'Sincronizando…', deshabilitado: true, icono: 'spinner' },
            ayuda: 'El botón se habilita cuando termine.', franja: null });
        const imp = okHasta(7).concat([S('startChildProcess', null, '46:00', null)]);
        const r3 = guarda(e.derivarEstadoPagina({ ...base, operacion: { ...opBoton, stepProgress: imp, source: undefined }, derivado: der(imp, true) }));
        expect(r3).toMatchObject({ id: 'S3', titulo: 'Importando a Sage', metadatos: 'Operación 7f3c9a2e · 11:38:04 · lleva 1 min 14 s',
            boton: { etiqueta: 'Importando a Sage…', deshabilitado: true, icono: 'spinner' } });
    });

    test('S1a: leyendo el resultado y lectura fallida', () => {
        const r = guarda(e.derivarEstadoPagina({ ...base, leyendo: true, ultimo: REG_REQ2 }));
        expect(r).toMatchObject({ id: 'S1a', punto: 'gris', titulo: 'Listo para ejecutar', metadatos: 'Leyendo el resultado de la última ejecución…',
            boton: { etiqueta: 'Ejecutar proceso ahora', deshabilitado: false }, ayuda: 'Corre los mismos 8 pasos que la ejecución automática.' });
        expect(e.derivarEstadoPagina({ ...base, lecturaFallo: true }).metadatos).toBe('No se pudo leer el resultado de la última ejecución.');
    });

    test('S4: el último registro falló (E-02 automática)', () => {
        const ahora = Date.parse('2026-10-27T17:55:00Z');
        const r = guarda(e.derivarEstadoPagina({ ...base, ahoraMs: ahora, ultimo: REG_REQ2, derivado: der(PASOS_REQ2), proxima: '2026-10-27T18:00:00Z' }));
        expect(r).toMatchObject({ id: 'S4', punto: 'rojo', pulso: false, titulo: 'La última ejecución terminó con error',
            metadatos: 'Operación 4d9e0b71 · automática · 11:45:02 · duró 5 min 51 s',
            boton: { etiqueta: 'Ejecutar de nuevo', deshabilitado: false, icono: 'play' }, ayuda: 'O espera la automática de las 12:00.' });
        expect(r.franja[0].texto).toBe('Paso 2 de 8, Facturas: el portal no respondió en 30 s.');
        expect(e.derivarEstadoPagina({ ...base, ultimo: REG_REQ2, derivado: der(PASOS_REQ2) }).ayuda).toBe('O espera la próxima ejecución automática.');
        expect(e.derivarEstadoPagina({ ...base, ahoraMs: Date.parse('2026-10-28T17:00:00Z'), ultimo: REG_REQ2 }).metadatos)
            .toBe('Operación 4d9e0b71 · automática · 27/10 11:45:02 · duró 5 min 51 s');
    });

    test('S1: listo, con y sin registros', () => {
        const r = guarda(e.derivarEstadoPagina({ ...base, ultimo: ultimoOk }));
        expect(r).toMatchObject({ id: 'S1', punto: 'verde', titulo: 'Listo para ejecutar',
            metadatos: 'Última ejecución 11:30:12 · automática · correcta en 2 min 18 s',
            boton: { etiqueta: 'Ejecutar proceso ahora', deshabilitado: false, icono: 'play' }, franja: null });
        expect(e.derivarEstadoPagina({ ...base }).metadatos).toBe('Todavía no hay ejecuciones registradas.');
        expect(e.derivarEstadoPagina({ ...base, ultimo: { ...ultimoOk, source: 'manual' } }).metadatos)
            .toBe('Última ejecución 11:30:12 · con el botón · correcta en 2 min 18 s');
    });

    test('M sale del derivado si no llega', () => {
        expect(e.derivarEstadoPagina({ respondio: false, derivado: der(null, false, UNA.concat([{ id: 'x', base: 'B' }])) }).ayuda)
            .toBe('Corre los mismos 15 pasos que la ejecución automática.');
    });
});

describe('estado.js — textoResumenPasos (E-03)', () => {
    test('las seis situaciones', () => {
        const curso = der(okHasta(3).concat([S('uploadPayments', TEN, '45:03', null)]), true);
        expect(e.textoResumenPasos({ derivado: curso, enCurso: true, transcurridoMs: 74000 })).toBe('Paso 4 de 8 · lleva 1 min 14 s');
        const bien = der(okHasta(7).concat([S('startChildProcess', null, '46:00', '46:10')]));
        expect(e.textoResumenPasos({ derivado: bien, duracionMs: 138000 })).toBe('8 de 8 correctos · 2 min 18 s');
        expect(e.textoResumenPasos({ derivado: der(PASOS_REQ2) })).toBe('2 de 8 correctos · 1 con error · 5 no corrieron');
        const uno = der(okHasta(5).concat([S('processOrderChanges', TEN, '46:00', '46:01', 'x')]));
        expect(e.textoResumenPasos({ derivado: uno })).toBe('5 de 8 correctos · 1 con error · 2 no corrieron');
        const unoSolo = der(okHasta(5).concat([S('processOrderChanges', TEN, '46:00', '46:01', 'x'), S('startChildProcess', null, '46:02', '46:03')]));
        expect(e.textoResumenPasos({ derivado: unoSolo })).toBe('6 de 8 correctos · 1 con error · 1 no corrió');
        const sinNoCorrio = der(okHasta(6).concat([S('closePurchaseOrders', TEN, '46:00', '46:01', 'x'), S('startChildProcess', null, '46:02', '46:03')]));
        expect(e.textoResumenPasos({ derivado: sinNoCorrio })).toBe('7 de 8 correctos · 1 con error');
        const ninguno = der([S('buildProviders', TEN, '45:00', '45:01', 'x')]);
        expect(e.textoResumenPasos({ derivado: ninguno })).toBe('0 de 8 correctos · 1 con error · 7 no corrieron');
        expect(e.textoResumenPasos({ sinEjecuciones: true })).toBe('Todavía no hay ejecuciones registradas');
        expect(e.textoResumenPasos({ cargando: true })).toBe('Cargando pasos…');
        expect(e.textoResumenPasos({ derivado: curso, enCurso: true, congeladoMs: Date.parse('2026-10-27T17:39:02Z') })).toBe('Datos de las 11:39:02');
    });
});

describe('estado.js — textoFranja (E-04, E-05)', () => {
    const fr = (steps, extra = {}, varias = false, empresas = UNA) => {
        const reg = { ...REG_REQ2, steps, ...extra };
        const motivo = Array.isArray(reg.errors) ? reg.errors[0] : undefined;
        return guarda(e.textoFranja({ registro: reg, derivado: der(steps, false, empresas, motivo), varias }));
    };
    const D = { texto: 'La siguiente ejecución vuelve a correr todos los pasos.', fuerte: false };

    test('E-04: el ejemplo del diseño', () => {
        expect(fr(PASOS_REQ2)).toEqual([
            { texto: 'Paso 2 de 8, Facturas: el portal no respondió en 30 s.', fuerte: true },
            { texto: 'Los pasos 3 a 7 de COPDAT no corrieron; el registro en Sage sí.', fuerte: false },
            D
        ]);
    });

    test('E-05: un solo paso sin correr y sin B', () => {
        const uno = okHasta(5).concat([S('processOrderChanges', TEN, '46:00', '46:01', 'Request failed with status code 502'),
            S('startChildProcess', null, '46:02', '46:03')]);
        expect(fr(uno)[1].texto).toBe('El paso 7 de COPDAT no corrió; el registro en Sage sí.');
        const sinB = okHasta(6).concat([S('closePurchaseOrders', TEN, '46:00', '46:01', 'x'), S('startChildProcess', null, '46:02', '46:03')]);
        expect(fr(sinB)).toEqual([{ texto: 'Paso 7 de 8, Cierre de OC: x.', fuerte: true }, { texto: 'El registro en Sage sí corrió.', fuerte: false }, D]);
    });

    test('E-05: el registro en Sage con error o sin correr', () => {
        const conB = PASOS_REQ2.slice(0, 2).concat([S('startChildProcess', null, '46:00', '46:10', 'Child process failed with code 1')]);
        expect(fr(conB, { errors: ['a', 'b'] })[1].texto).toBe('Los pasos 3 a 7 de COPDAT no corrieron; el registro en Sage también terminó con error.');
        const sinB = okHasta(6).concat([S('closePurchaseOrders', TEN, '46:00', '46:01', 'x'), S('startChildProcess', null, '46:02', '46:03', 'y')]);
        expect(fr(sinB, { errors: ['a', 'b'] })[1].texto).toBe('El registro en Sage también terminó con error.');
        expect(fr(PASOS_REQ2.slice(0, 2))[1].texto).toBe('Los pasos 3 a 7 de COPDAT no corrieron; el registro en Sage tampoco corrió.');
        expect(fr(okHasta(6).concat([S('closePurchaseOrders', TEN, '46:00', '46:01', 'x')]))[1].texto).toBe('El registro en Sage no corrió.');
    });

    test('E-05: el error es el propio registro en Sage → sin B ni C', () => {
        const imp = okHasta(7).concat([S('startChildProcess', null, '46:00', '56:00', 'Child process timeout after 10m')]);
        expect(fr(imp)).toEqual([{ texto: 'Paso 8 de 8, Registro en Sage: el registro en Sage no terminó en 10 min y se detuvo.', fuerte: true }, D]);
    });

    test("E-05: A' sin pasos, E con más errores y varias empresas", () => {
        expect(fr([], { errors: ['Licencia inactiva'] })).toEqual([{ texto: 'No corrió ningún paso: Licencia inactiva.', fuerte: true }, D]);
        expect(fr(undefined, { errors: ['Licencia inactiva', 'Otro'] })).toEqual([
            { texto: 'No corrió ningún paso: Licencia inactiva.', fuerte: true },
            { texto: 'Hay 1 error más en esta ejecución; ábrela en el historial para verlo.', fuerte: false }, D]);
        const dos = fr(PASOS_REQ2, { errors: ['a', 'b'] });
        expect(dos[2]).toEqual({ texto: 'Hay 1 error más en esta ejecución; ábrela en el historial para verlo.', fuerte: false });
        expect(fr(PASOS_REQ2, { errors: ['a', 'b', 'c'] })[2].texto).toBe('Hay 2 errores más en esta ejecución; ábrela en el historial para verlos.');
        const varias = fr(PASOS_REQ2, {}, true, UNA.concat([{ id: 'otro', base: 'OTRA' }]));
        expect(varias[0].texto).toBe('Paso 2 de 15, Facturas (COPDAT): el portal no respondió en 30 s.');
    });

    test('E-05: paso abierto de un registro cortado por tiempo', () => {
        const corte = okHasta(2).concat([S('checkPayments', TEN, '46:00', null)]);
        expect(fr(corte, { errors: ['Timeout'] })[0].texto).toBe('Paso 3 de 8, Complementos: se agotó el tiempo máximo de la ejecución.');
    });

    test('sin derivado, la franja y el aviso lo sacan del registro (deRegistro)', () => {
        const d = p.deRegistro({ ...REG_REQ2, errors: ['Timeout'] }, UNA);
        expect(d.total).toBe(8);
        expect(d.segmentos[0].base).toBe('COPDAT');
        expect(guarda(e.textoFranja({ registro: REG_REQ2 }))[0].texto).toBe('Paso 2 de 8, Facturas: el portal no respondió en 30 s.');
        expect(t.avisoFin({ registro: REG_REQ2, op8: '4d9e0b71' }).cuerpo).toBe('Operación 4d9e0b71 · Facturas: el portal no respondió en 30 s.');
        const corte = p.deRegistro({ steps: okHasta(2).concat([S('checkPayments', TEN, '46:00', null)]), errors: ['Timeout'] }, UNA);
        expect(corte.segmentos[2].error).toBe('Timeout');
    });

    test('motivo largo recortado a 200 en la franja', () => {
        const largo = 'z'.repeat(250);
        const r = fr([S('buildProviders', TEN, '45:00', '45:01', largo)]);
        expect(r[0].texto).toBe('Paso 1 de 8, Proveedores: ' + 'z'.repeat(200) + '….');
    });
});

describe('estado.js — subtitulo y textoEmpresa (E-11)', () => {
    test('subtitulo', () => {
        const cada = 'El proceso corre solo cada 15 minutos. Con el botón lo corres en este momento.';
        expect(e.subtitulo('*/15 * * * *')).toBe(cada);
        expect(e.subtitulo('0 */15 * * * *')).toBe(cada);
        const otra = 'El proceso corre solo según su programación. Con el botón lo corres en este momento.';
        expect(e.subtitulo('5 4 * * *')).toBe(otra);
        expect(e.subtitulo(undefined)).toBe(otra);
    });

    test('textoEmpresa', () => {
        expect(e.textoEmpresa({ companies: ['COPDAT'], companyName: 'Empresa SA' })).toEqual({ etiqueta: 'Empresa:', valor: 'COPDAT', nombre: 'Empresa SA' });
        expect(e.textoEmpresa({ companies: ['COPDAT'] })).toEqual({ etiqueta: 'Empresa:', valor: 'COPDAT', nombre: null });
        expect(e.textoEmpresa({ companies: ['A', 'B'], companyName: 'X' })).toEqual({ etiqueta: 'Empresas:', valor: 'A, B', nombre: null });
        expect(e.textoEmpresa(null)).toBeNull();
        expect(e.textoEmpresa({ companies: [] })).toBeNull();
    });
});

describe('textos.js — avisos (E-06, E-07)', () => {
    test('E-06: avisos del clic', () => {
        expect(t.avisoInicio('7f3c9a2e')).toEqual({ tipo: 'info', titulo: 'Ejecución iniciada', cuerpo: 'Operación 7f3c9a2e. Te aviso aquí cuando termine.' });
        expect(t.avisoClic(409)).toEqual({ tipo: 'info', titulo: 'Ya hay una ejecución en curso', cuerpo: 'El panel muestra su avance; el botón se habilita cuando termine.' });
        expect(t.avisoClic(429)).toEqual({ tipo: 'info', titulo: 'Demasiados intentos seguidos', cuerpo: 'Espera un minuto e inténtalo de nuevo.' });
        const NO = 'No se pudo iniciar la ejecución';
        expect(t.avisoClic(401)).toEqual({ tipo: 'error', titulo: NO, cuerpo: 'El servicio rechazó la petición de esta página. Recarga la página e inténtalo de nuevo.' });
        expect(t.avisoClic(503, { errors: ['Servicio en mantenimiento'] })).toEqual({ tipo: 'error', titulo: NO, cuerpo: 'Servicio en mantenimiento' });
        const omision = 'El servicio no está disponible en este momento. Inténtalo de nuevo en unos minutos.';
        expect(t.avisoClic(503).cuerpo).toBe(omision);
        expect(t.avisoClic(503, { errors: [] }).cuerpo).toBe(omision);
        expect(t.avisoClic(503, { errors: [{}] }).cuerpo).toBe(omision);
        for (const s of [0, 500, 502]) {
            expect(t.avisoClic(s)).toEqual({ tipo: 'error', titulo: NO, cuerpo: 'No hubo respuesta del servidor. Revisa la conexión e inténtalo de nuevo.' });
        }
    });

    test('E-07: avisos de fin (D-05)', () => {
        const bien = der(okHasta(7).concat([S('startChildProcess', null, '46:00', '46:10')]));
        const regOk = { operationId: OP, startedAt: '2026-10-27T17:30:12Z', finishedAt: '2026-10-27T17:32:30Z', success: true, errors: [] };
        expect(guarda(t.avisoFin({ registro: { ...regOk, source: 'manual' }, op8: '7f3c9a2e', derivado: bien })))
            .toEqual({ tipo: 'exito', titulo: 'Ejecución terminada sin errores', cuerpo: 'Operación 7f3c9a2e · 8 de 8 pasos en 2 min 18 s.' });
        expect(t.avisoFin({ registro: regOk, source: 'manual', op8: '7f3c9a2e', derivado: bien }).tipo).toBe('exito');
        expect(t.avisoFin({ registro: { ...regOk, source: 'cron' }, op8: '7f3c9a2e', derivado: bien })).toBeNull();
        const err = guarda(t.avisoFin({ registro: REG_REQ2, op8: '4d9e0b71', derivado: der(PASOS_REQ2) }));
        expect(err).toEqual({ tipo: 'error', titulo: 'La ejecución terminó con error', cuerpo: 'Operación 4d9e0b71 · Facturas: el portal no respondió en 30 s.' });
        expect(t.avisoFin({ registro: { ...REG_REQ2, source: 'manual', errors: ['a', 'b'] }, op8: '4d9e0b71', derivado: der(PASOS_REQ2) }).cuerpo)
            .toBe('Operación 4d9e0b71 · Facturas: el portal no respondió en 30 s. Hay 1 más en el historial.');
        expect(t.avisoFin({ registro: { ...REG_REQ2, steps: [], errors: ['Licencia inactiva'] }, op8: '4d9e0b71', derivado: der([]) }).cuerpo)
            .toBe('Operación 4d9e0b71 · No corrió ningún paso: Licencia inactiva.');
        const varias = t.avisoFin({ registro: REG_REQ2, op8: '4d9e0b71', derivado: der(PASOS_REQ2, false, UNA.concat([{ id: 'o', base: 'OTRA' }])), varias: true });
        expect(varias.cuerpo).toBe('Operación 4d9e0b71 · Facturas (COPDAT): el portal no respondió en 30 s.');
        expect(t.avisoFin({ registro: null, source: 'manual', op8: '7f3c9a2e' }))
            .toEqual({ tipo: 'info', titulo: 'La ejecución terminó', cuerpo: 'Operación 7f3c9a2e. Revisa su resultado en el historial.' });
        expect(t.avisoFin({ registro: null, source: 'cron', op8: '7f3c9a2e' })).toBeNull();
    });
});

describe('textos.js — Detalle y fila desplegada (E-08, E-09)', () => {
    const c = { operationId: OP, startedAt: '2026-10-27T17:30:12Z', finishedAt: '2026-10-27T17:32:30Z', durationMs: 138000, success: true, errors: [] };
    const conErr = { ...c, success: false, failedStep: 'downloadCFDI', failedCompany: 'COPDAT', failedReason: 'timeout of 30000ms exceeded', errors: ['a'] };

    test('E-08: columna Detalle', () => {
        expect(t.textoDetalleFila(c)).toBe('—');
        expect(guarda(t.textoDetalleFila(conErr))).toBe('Facturas: el portal no respondió en 30 s');
        expect(t.textoDetalleFila(conErr, { varias: true })).toBe('Facturas (COPDAT): el portal no respondió en 30 s');
        expect(t.textoDetalleFila({ ...conErr, errors: ['a', 'b', 'c'] })).toBe('Facturas: el portal no respondió en 30 s · y 2 más');
        expect(t.textoDetalleFila({ ...conErr, failedStep: null, failedCompany: null, failedReason: 'Licencia inactiva' })).toBe('No corrió ningún paso: Licencia inactiva');
        expect(t.textoDetalleFila({ ...conErr, failedStep: 'checkPayments', failedReason: 'Timeout', errors: ['Timeout'] }))
            .toBe('Complementos: se agotó el tiempo máximo de la ejecución');
        const curso = der(okHasta(3).concat([S('uploadPayments', TEN, '45:03', null)]), true);
        expect(t.textoDetalleFila({ operationId: OP, startedAt: c.startedAt }, { enCurso: curso })).toBe('Paso 4 de 8: Pagos');
    });

    test('E-09: línea de datos y etiqueta del despliegue', () => {
        const r = { ...c, source: 'cron' };
        expect(t.lineaDetalle(r)).toBe('Operación ' + OP + ' · Automática · 27/10/2026 11:30:12 a 11:32:30 · duró 2 min 18 s');
        const { durationMs, ...sinDur } = r;
        expect(t.lineaDetalle(sinDur)).toBe(t.lineaDetalle(r));
        expect(t.lineaDetalle({ ...r, source: 'manual' })).toContain(' · Botón · ');
        expect(t.lineaDetalle({ ...c, startedAt: '2026-10-27T05:59:00Z', finishedAt: '2026-10-27T06:01:00Z', durationMs: 120000 }))
            .toBe('Operación ' + OP + ' · 26/10/2026 23:59:00 a 27/10 00:01:00 · duró 2 min 00 s');
        expect(t.etiquetaDespliegue(c, AHORA)).toBe('Pasos de la ejecución de las 11:30:12');
        expect(t.etiquetaDespliegue({ startedAt: '2026-10-27T05:30:00Z' }, AHORA)).toBe('Pasos de la ejecución del 26/10 a las 23:30:00');
    });
});

describe('textos.js — mosaicos (E-10)', () => {
    test('Próxima automática', () => {
        expect(t.textoProxima('2026-10-27T17:45:00Z', Date.parse('2026-10-27T17:39:30Z'))).toBe('11:45:00 · en 6 min');
        expect(t.textoProxima('2026-10-27T17:45:00Z', Date.parse('2026-10-27T17:46:00Z'))).toBe('11:45:00 · ahora');
        expect(t.textoProxima(null, AHORA)).toBe('No programada');
        expect(t.textoProxima('x', AHORA)).toBe('No programada');
    });

    test('Última correcta', () => {
        const c = { startedAt: '2026-10-27T17:30:12Z', durationMs: 138000, success: true };
        expect(t.textoUltimaCorrecta(c, AHORA)).toBe('11:30:12 · 2 min 18 s');
        expect(t.textoUltimaCorrecta({ ...c, startedAt: '2026-10-27T05:30:00Z' }, AHORA)).toBe('26/10 23:30:00 · 2 min 18 s');
        expect(t.textoUltimaCorrecta(null, AHORA)).toBe('Sin ejecuciones correctas en los últimos 7 días');
    });

    test('Último error', () => {
        const c = { startedAt: '2026-10-27T17:45:02Z', success: false, failedStep: 'downloadCFDI', failedCompany: 'COPDAT', failedReason: 'timeout of 30000ms exceeded' };
        const ahora = Date.parse('2026-10-27T17:55:00Z');
        expect(guarda(t.textoUltimoError(c, ahora))).toBe('11:45:02 · Facturas: sin respuesta del portal');
        expect(t.textoUltimoError(c, ahora, true)).toBe('11:45:02 · Facturas (COPDAT): sin respuesta del portal');
        expect(t.textoUltimoError({ ...c, failedStep: null, failedReason: 'Timeout' }, ahora)).toBe('11:45:02 · tiempo máximo agotado');
        expect(t.textoUltimoError({ ...c, startedAt: '2026-10-26T17:45:02Z' }, ahora)).toBe('26/10 11:45:02 · Facturas: sin respuesta del portal');
        expect(t.textoUltimoError(null, ahora)).toBe('Sin errores en los últimos 7 días');
    });

    test('Servicio de Windows', () => {
        expect(t.textoServicio({ uptime: 3600, timestamp: '2026-10-27T18:00:00Z' })).toBe('En ejecución · desde 27/10 11:00');
        expect(t.textoServicio(null)).toBe('Sin respuesta');
        expect(t.textoServicio({ uptime: 'x', timestamp: '2026-10-27T18:00:00Z' })).toBe('Sin respuesta');
        expect(t.textoServicio({ uptime: 5 })).toBe('Sin respuesta');
    });
});

describe('E-12 (H-7): ningún texto lleva el id de empresa del portal', () => {
    test('el id no aparece en ningún texto producido', () => {
        expect(textos.length).toBeGreaterThan(10);
        expect(JSON.stringify(textos)).not.toContain(TEN);
    });
});

// 25-17 (WR-58): va después de E-12 y sin guarda(), para no cambiar la lista que E-12 revisa.
describe('textos.js — servicio sin respuesta en S5 (E-13, WR-58)', () => {
    test('con la consulta de estado fallando, el mosaico dice «Sin respuesta» aunque la última salud haya sido buena', () => {
        const salud = { uptime: 3600, timestamp: '2026-10-27T18:00:00Z' };
        expect(t.textoServicio(salud, true)).toBe('Sin respuesta');
        expect(t.textoServicio(salud, false)).toBe('En ejecución · desde 27/10 11:00');
        expect(t.textoServicio(salud)).toBe('En ejecución · desde 27/10 11:00');
    });
});

// 25-18 (WR-52): va al final y sin guarda(), para no cambiar la lista que E-12 revisa.
describe('textos.js — fin de una ejecución que no quedó en el historial (E-14, WR-52)', () => {
    test('con el registro en 404, la del botón da el aviso de error «La ejecución no terminó» y la automática no avisa', () => {
        expect(t.avisoFin({ registro: null, sinRegistro: true, source: 'manual', op8: '8c2d4e6f' })).toEqual({
            tipo: 'error',
            titulo: 'La ejecución no terminó',
            cuerpo: 'Operación 8c2d4e6f. Se interrumpió antes de terminar, por ejemplo por un reinicio del servicio, y no quedó en el historial.'
        });
        expect(t.avisoFin({ registro: null, sinRegistro: true, source: 'cron', op8: '8c2d4e6f' })).toBeNull();
        expect(t.avisoFin({ registro: null, source: 'manual', op8: '8c2d4e6f' }))
            .toEqual({ tipo: 'info', titulo: 'La ejecución terminó', cuerpo: 'Operación 8c2d4e6f. Revisa su resultado en el historial.' });
    });
});

// 25-22 (WR-102): va al final y sin guarda(), para no cambiar la lista que revisa E-12.
describe('estado.js — registro cortado (E-15, WR-102)', () => {
    const FRASE = 'Lo que la ejecución hizo después del corte no quedó registrado.';
    const D = { texto: 'La siguiente ejecución vuelve a correr todos los pasos.', fuerte: false };
    const corte = (errors, steps = [S('buildProviders', TEN, '45:02', '45:20'), S('downloadCFDI', TEN, '45:20', null)]) => ({
        operationId: OP2, startedAt: '2026-10-27T17:45:02Z', finishedAt: '2026-10-27T18:10:02Z', success: false, source: 'cron', errors, steps
    });
    const une = f => f.map(x => x.texto).join(' ');

    test('E-15: pasos incompletos: «—» después del corte, una sola frase en la franja y el resumen sin «no corrió»', () => {
        const r = corte(['Pasos incompletos: la ejecución siguió después de soltar el candado']);
        const d = p.deRegistro(r, UNA);
        expect(d.segmentos.map(s => s.estado)).toEqual(['correcto', 'error', 'sindatos', 'sindatos', 'sindatos', 'sindatos', 'sindatos', 'sindatos']);
        const f = e.textoFranja({ registro: r, derivado: d });
        expect(f).toEqual([{ texto: 'Paso 2 de 8, Facturas: la ejecución siguió después de soltar el candado.', fuerte: true }, { texto: FRASE, fuerte: false }, D]);
        const resumen = e.textoResumenPasos({ derivado: d });
        expect(resumen).toBe('1 de 8 correctos · 1 con error');
        for (const x of ['no corrieron', 'no corrió', 'tampoco corrió']) {
            expect(une(f)).not.toContain(x);
            expect(resumen).not.toContain(x);
        }
        const s4 = e.derivarEstadoPagina({ respondio: true, ahoraMs: Date.parse('2026-10-27T18:20:00Z'), ultimo: r, derivado: d });
        expect(s4.id).toBe('S4');
        expect(s4.franja).toEqual(f);
        expect(e.textoFranja({ registro: r })).toEqual(f);
    });

    test('E-16: corte por tiempo y liberación a mano con el paso abierto', () => {
        const r = corte(['Timeout']);
        expect(e.textoFranja({ registro: r, derivado: p.deRegistro(r, UNA) }))
            .toEqual([{ texto: 'Paso 2 de 8, Facturas: se agotó el tiempo máximo de la ejecución.', fuerte: true }, { texto: FRASE, fuerte: false }, D]);
        const m = corte(['ManualForceRelease']);
        expect(une(e.textoFranja({ registro: m, derivado: p.deRegistro(m, UNA) })))
            .toBe('Paso 2 de 8, Facturas: se liberó a mano. Lo que la ejecución hizo después del corte no quedó registrado. La siguiente ejecución vuelve a correr todos los pasos.');
    });

    test('E-17: corte con un paso fallido antes: la frase va en lugar de B y C', () => {
        const r = corte(['downloadCFDI (COPDAT): timeout of 30000ms exceeded', 'Timeout'], [S('buildProviders', TEN, '45:02', '45:20'),
            S('downloadCFDI', TEN, '45:20', '45:50', 'timeout of 30000ms exceeded'), S('startChildProcess', null, '46:00', null)]);
        const f = une(e.textoFranja({ registro: r, derivado: p.deRegistro(r, UNA) }));
        expect(f).toContain(FRASE);
        expect(f).not.toContain('registro en Sage');
        expect(f).not.toContain('no corrieron');
    });

    test('E-18: un registro sin corte se pinta igual que antes', () => {
        const f = e.textoFranja({ registro: REG_REQ2, derivado: p.deRegistro(REG_REQ2, UNA) });
        expect(f[1].texto).toBe('Los pasos 3 a 7 de COPDAT no corrieron; el registro en Sage sí.');
        expect(une(f)).not.toContain(FRASE);
    });

    test("E-19: corte entre pasos: «Después del paso N de T, …» en la franja y en el aviso; «No corrió ningún paso» solo si no empezó ninguno", () => {
        const r = corte(['Timeout'], okHasta(4));
        const d = p.deRegistro(r, UNA);
        expect(e.textoFranja({ registro: r, derivado: d }))
            .toEqual([{ texto: 'Después del paso 4 de 8, Pagos: se agotó el tiempo máximo de la ejecución.', fuerte: true }, { texto: FRASE, fuerte: false }, D]);
        expect(e.textoResumenPasos({ derivado: d, duracionMs: 1500000 })).toBe('4 de 8 correctos');
        expect(t.avisoFin({ registro: r, op8: '4d9e0b71', derivado: d }).cuerpo)
            .toBe('Operación 4d9e0b71 · Después del paso 4 de 8, Pagos: se agotó el tiempo máximo de la ejecución.');
        const dos = p.deRegistro(r, UNA.concat([{ id: 'otro', base: 'OTRA' }]));
        expect(e.textoFranja({ registro: r, derivado: dos })[0].texto).toBe('Después del paso 4 de 15, Pagos (COPDAT): se agotó el tiempo máximo de la ejecución.');
        const v = corte(['Timeout'], []);
        expect(e.textoFranja({ registro: v, derivado: p.deRegistro(v, UNA) }))
            .toEqual([{ texto: 'No corrió ningún paso: se agotó el tiempo máximo de la ejecución.', fuerte: true }, D]);
        expect(t.avisoFin({ registro: v, op8: '4d9e0b71', derivado: p.deRegistro(v, UNA) }).cuerpo)
            .toBe('Operación 4d9e0b71 · No corrió ningún paso: se agotó el tiempo máximo de la ejecución.');
        expect(une(e.textoFranja({ registro: r }))).not.toContain('No corrió ningún paso');
        expect(t.avisoFin({ registro: r, op8: '4d9e0b71' }).cuerpo).not.toContain('No corrió ningún paso');
    });
});

// 25-23: la columna Detalle sale del registro compacto del servidor y dice lo mismo que la parte A de la franja; al final y sin guarda().
describe('textos.js — columna Detalle de un corte entre pasos (E-20, 25-23)', () => {
    const HQ = require('../../src/utils/HistoryQuery');
    const SERVIDOR = [{ id: TEN, database: 'COPDAT' }];
    const r = { operationId: OP2, startedAt: '2026-10-27T17:45:00Z', finishedAt: '2026-10-27T17:59:00Z', success: false, source: 'cron', errors: ['Timeout'], steps: okHasta(4) };
    const parteA = (registro, empresas) => e.textoFranja({ registro, derivado: p.deRegistro(registro, empresas) })[0].texto;

    test('E-20: «Después del paso N de T, …» con el compacto del servidor, igual que la franja; «No corrió ningún paso» solo sin pasos', () => {
        const una = 'Después del paso 4 de 8, Pagos: se agotó el tiempo máximo de la ejecución';
        expect(t.textoDetalleFila(HQ.toCompactRecord(r, SERVIDOR))).toBe(una);
        expect(parteA(r, UNA)).toBe(una + '.');
        const c2 = HQ.toCompactRecord(r, SERVIDOR.concat([{ id: 'otro', database: 'OTRA' }]));
        const dos = 'Después del paso 4 de 15, Pagos (COPDAT): se agotó el tiempo máximo de la ejecución';
        expect(t.textoDetalleFila(c2, { varias: true })).toBe(dos);
        expect(parteA(r, UNA.concat([{ id: 'otro', base: 'OTRA' }]))).toBe(dos + '.');
        const m = { ...r, errors: ['ManualForceRelease'], steps: okHasta(7).concat([S('startChildProcess', null, '46:00', '46:30')]) };
        expect(t.textoDetalleFila(HQ.toCompactRecord(m, SERVIDOR))).toBe('Después del paso 8 de 8, Registro en Sage: se liberó a mano');
        expect(t.textoDetalleFila(HQ.toCompactRecord({ ...r, steps: [] }, SERVIDOR))).toBe('No corrió ningún paso: se agotó el tiempo máximo de la ejecución');
    });
});
