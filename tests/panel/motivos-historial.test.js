/**
 * Fase 25 (25-05): motivos de error amigables (UI-SPEC «Motivos de error», H-7) y lógica
 * pura del historial: chips, parámetros, páginas, pie de la tabla, fila en curso y vacíos.
 */
const m = require('../../public/js/panel/motivos.js');
const h = require('../../public/js/panel/historial.js');
const { rangoDia } = require('../../public/js/panel/rangos.js');

describe('motivos.js', () => {
    test('M-01: tiempo agotado del paso, sin la cola con el id de empresa', () => {
        const msg = 'Step timeout after 5m — step=downloadCFDI tenant=abc123';
        expect(m.motivoLargo(msg)).toBe('el paso no terminó en 5 min');
        expect(m.motivoCorto(msg)).toBe('tiempo agotado');
        expect(m.motivoLargo(msg)).not.toContain('abc123');
        expect(m.motivoLargo('Step timeout after 14m 32s — step=x tenant=y')).toBe('el paso no terminó en 14 min 32 s');
        expect(m.motivoLargo('Step timeout after 42s — step=x tenant=y')).toBe('el paso no terminó en 42 s');
    });

    test('M-02: el portal no respondió', () => {
        const msg = 'timeout of 30000ms exceeded';
        expect(m.motivoLargo(msg)).toBe('el portal no respondió en 30 s');
        expect(m.motivoCorto(msg)).toBe('sin respuesta del portal');
    });

    test('M-03: error HTTP del portal', () => {
        const msg = 'Request failed with status code 502';
        expect(m.motivoLargo(msg)).toBe('el portal respondió con el error 502');
        expect(m.motivoCorto(msg)).toBe('error 502 del portal');
    });

    test('M-04: tiempo agotado del registro en Sage', () => {
        const msg = 'Child process timeout after 10m — killed (PID was 42)';
        expect(m.motivoLargo(msg)).toBe('el registro en Sage no terminó en 10 min y se detuvo');
        expect(m.motivoCorto(msg)).toBe('tiempo agotado');
    });

    test('M-05: el registro en Sage terminó con código', () => {
        const msg = 'Child process failed with code 3';
        expect(m.motivoLargo(msg)).toBe('el registro en Sage terminó con el código 3');
        expect(m.motivoCorto(msg)).toBe('código 3');
    });

    test('M-06: códigos internos nunca se muestran crudos', () => {
        expect(m.motivoLargo('Timeout')).toBe('se agotó el tiempo máximo de la ejecución');
        expect(m.motivoCorto('Timeout')).toBe('tiempo máximo agotado');
        expect(m.motivoLargo('ManualForceRelease')).toBe('se liberó a mano');
        expect(m.motivoCorto('ManualForceRelease')).toBe('liberada a mano');
    });

    test('M-07: cualquier otro mensaje y el vacío', () => {
        const corto = 'Falla de conexión';
        expect(m.motivoLargo(corto)).toBe(corto);
        expect(m.motivoCorto(corto)).toBe(corto);
        const largo = 'Login failed for user sa: la base no respondió a tiempo';
        expect(m.motivoLargo(largo)).toBe(largo);
        expect(m.motivoCorto(largo)).toBe(largo.slice(0, 32) + '…');
        for (const v of ['', null, undefined]) {
            expect(m.motivoLargo(v)).toBe('sin detalle del error');
            expect(m.motivoCorto(v)).toBe('sin detalle');
        }
    });

    test('M-07b: un mensaje no reconocido con la cola step=/tenant= la pierde', () => {
        expect(m.motivoLargo('falló algo — step=checkPayments tenant=abc123')).toBe('falló algo');
    });

    test('M-08: recortar y ocultarIdsEmpresa', () => {
        const t = 'a'.repeat(250);
        const r = m.recortar(t, 200);
        expect(r).toBe('a'.repeat(200) + '…');
        expect(r.length).toBe(201);
        expect(m.recortar('corto', 200)).toBe('corto');
        expect(m.ocultarIdsEmpresa('x tenant=abc123', [{ id: 'abc123', base: 'COPDAT' }])).toBe('x tenant=COPDAT');
        expect(m.ocultarIdsEmpresa('a abc123 b abc123', [{ id: 'abc123', base: 'COPDAT' }, { id: '', base: 'X' }])).toBe('a COPDAT b COPDAT');
        expect(m.ocultarIdsEmpresa('sin cambios', null)).toBe('sin cambios');
    });
});

describe('historial.js', () => {
    const ahora = Date.parse('2026-10-27T18:00:00Z');
    const hoy = rangoDia('hoy', ahora);
    const ayer = rangoDia('ayer', ahora);

    test('FILTROS: los cuatro chips en orden y congelados', () => {
        expect(h.FILTROS.map(f => f.etiqueta)).toEqual(['Todas', 'Botón', 'Automáticas', 'Con error']);
        expect(h.FILTROS.map(f => f.id)).toEqual(['todas', 'boton', 'automaticas', 'con-error']);
        expect(Object.isFrozen(h.FILTROS)).toBe(true);
    });

    test('H-01: parámetros del historial y del rango', () => {
        const p = h.paramsHistorial({ filtro: 'boton', rango: hoy, page: 2 });
        expect(p.get('from')).toBe(hoy.desde);
        expect(p.get('to')).toBe(hoy.hasta);
        expect(p.get('page')).toBe('2');
        expect(p.get('pageSize')).toBe('10');
        expect(p.get('origin')).toBe('manual');
        expect(p.has('result')).toBe(false);
        expect(h.paramsHistorial({ filtro: 'automaticas', rango: hoy, page: 1 }).get('origin')).toBe('cron');
        const e = h.paramsHistorial({ filtro: 'con-error', rango: hoy, page: 1 });
        expect(e.get('result')).toBe('error');
        expect(e.has('origin')).toBe(false);
        const t = h.paramsHistorial({ filtro: 'todas', rango: hoy, page: 1 });
        expect(t.has('origin') || t.has('result')).toBe(false);
        const r = h.paramsRango({ filtro: 'con-error', rango: ayer });
        expect(r.get('from')).toBe(ayer.desde);
        expect(r.get('to')).toBe(ayer.hasta);
        expect(r.get('result')).toBe('error');
        expect(r.has('page') || r.has('pageSize')).toBe(false);
    });

    test('H-02: ventana de páginas y total de páginas', () => {
        expect(h.ventanaPaginas(1, 5)).toEqual([1, 2, 3, 4, 5]);
        expect(h.ventanaPaginas(5, 12)).toEqual([1, '…', 4, 5, 6, '…', 12]);
        expect(h.ventanaPaginas(1, 12)).toEqual([1, 2, '…', 12]);
        expect(h.ventanaPaginas(12, 12)).toEqual([1, '…', 11, 12]);
        expect(h.ventanaPaginas(2, 12)).toEqual([1, 2, 3, '…', 12]);
        expect(h.ventanaPaginas(3, 12)).toEqual([1, 2, 3, 4, '…', 12]);
        expect(h.ventanaPaginas(1, 0)).toEqual([]);
        expect(h.totalPaginas(49, 10)).toBe(5);
        expect(h.totalPaginas(50, 10)).toBe(5);
        expect(h.totalPaginas(0, 10)).toBe(0);
    });

    test('H-03: texto del pie de la tabla', () => {
        expect(h.textoRango(1, 10, 49)).toBe('1–10 de 49 · El historial guarda los últimos 7 días.');
        expect(h.textoRango(5, 10, 49)).toBe('41–49 de 49 · El historial guarda los últimos 7 días.');
        expect(h.textoRango(1, 10, 0)).toBe('El historial guarda los últimos 7 días.');
    });

    test('H-04: vocabulario de origen', () => {
        expect(h.etiquetaOrigen('manual', 'columna')).toBe('Botón');
        expect(h.etiquetaOrigen('cron', 'columna')).toBe('Automática');
        expect(h.etiquetaOrigen('manual', 'enCurso')).toBe('iniciada con el botón');
        expect(h.etiquetaOrigen('cron', 'enCurso')).toBe('automática');
        expect(h.etiquetaOrigen('manual', 'terminada')).toBe('con el botón');
        expect(h.etiquetaOrigen('cron', 'terminada')).toBe('automática');
        expect(h.etiquetaOrigen(undefined, 'columna')).toBe('—');
        expect(h.etiquetaOrigen('constructor', 'columna')).toBe('—');
        expect(h.etiquetaOrigen(null, 'enCurso')).toBeNull();
        expect(h.etiquetaOrigen(undefined, 'terminada')).toBeNull();
    });

    test('H-05: fila en curso', () => {
        const operacion = { operationId: 'op-1', startedAt: '2026-10-27T17:55:00Z', source: 'manual' };
        expect(h.incluyeFilaEnCurso({ filtro: 'todas', rango: hoy, operacion })).toBe(true);
        expect(h.incluyeFilaEnCurso({ filtro: 'boton', rango: hoy, operacion })).toBe(true);
        expect(h.incluyeFilaEnCurso({ filtro: 'automaticas', rango: hoy, operacion })).toBe(false);
        expect(h.incluyeFilaEnCurso({ filtro: 'con-error', rango: hoy, operacion })).toBe(false);
        expect(h.incluyeFilaEnCurso({ filtro: 'todas', rango: ayer, operacion })).toBe(false);
        expect(h.incluyeFilaEnCurso({ filtro: 'todas', rango: hoy, operacion: null })).toBe(false);
        const cron = { ...operacion, source: 'cron' };
        expect(h.incluyeFilaEnCurso({ filtro: 'automaticas', rango: hoy, operacion: cron })).toBe(true);
        expect(h.incluyeFilaEnCurso({ filtro: 'boton', rango: hoy, operacion: cron })).toBe(false);
    });

    test('H-06: estados vacíos', () => {
        const usa = 'usa «Ejecutar proceso ahora».';
        expect(h.textoVacio({ filtro: 'todas', dia: 'hoy', proximaHora: '12:00' })).toEqual({
            encabezado: 'No hay ejecuciones hoy',
            cuerpo: 'La primera automática de hoy corre a las 12:00. Si la necesitas antes, ' + usa
        });
        expect(h.textoVacio({ filtro: 'todas', dia: 'hoy' }).cuerpo).toBe('Si necesitas correr el proceso ahora, ' + usa);
        const otro = 'Cambia el filtro o el día para ver otras ejecuciones.';
        expect(h.textoVacio({ filtro: 'con-error', dia: 'hoy' })).toEqual({ encabezado: 'No hay ejecuciones con error hoy', cuerpo: otro });
        expect(h.textoVacio({ filtro: 'automaticas', dia: 'ayer' }).encabezado).toBe('No hay ejecuciones automáticas ayer');
        expect(h.textoVacio({ filtro: 'boton', dia: 'hoy' }).encabezado).toBe('No hay ejecuciones con el botón hoy');
        const sem = h.textoVacio({ filtro: 'todas', dia: 'semana' });
        expect(sem).toEqual({ encabezado: 'No hay ejecuciones en los últimos 7 días', cuerpo: otro });
        expect(sem.encabezado).not.toMatch(/ {2}/);
    });

    test('H-07: página válida (entera, entre 1 y la última página del total)', () => {
        expect(h.paginaValida(3, 1)).toBe(1);
        expect(h.paginaValida(3, 12)).toBe(2);
        expect(h.paginaValida(2, 25)).toBe(2);
        expect(h.paginaValida(1, 0)).toBe(1);
        expect(h.paginaValida(5, 0)).toBe(1);
        expect(h.paginaValida(0, 30)).toBe(1);
        expect(h.paginaValida(4, 30)).toBe(3);
        expect(h.paginaValida(2.7, 25)).toBe(2);
    });
});

// 25-22 (WR-102): el texto de pasos incompletos que escribe el servidor tiene su fila en el catálogo, solo si es exacto.
describe('motivos.js — pasos incompletos (25-22)', () => {
    const { INCOMPLETE_STEPS_TEXT } = require('../../src/utils/HistoryStore');

    test('M-09: largo «la ejecución siguió después de soltar el candado» y corto «pasos sin registrar»; otro texto con el mismo prefijo no', () => {
        expect(m.motivoLargo(INCOMPLETE_STEPS_TEXT)).toBe('la ejecución siguió después de soltar el candado');
        expect(m.motivoCorto(INCOMPLETE_STEPS_TEXT)).toBe('pasos sin registrar');
        expect(m.motivoLargo(INCOMPLETE_STEPS_TEXT + ' — step=downloadCFDI tenant=abc123')).toBe('la ejecución siguió después de soltar el candado');
        expect(m.motivoLargo('Pasos incompletos: otra cosa')).toBe('Pasos incompletos: otra cosa');
    });
});
