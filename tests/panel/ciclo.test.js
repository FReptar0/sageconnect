/**
 * Fase 25 (25-17): ciclo de cada petición del panel (WR-54, D-20, REQ-25-07).
 *
 * C-01 a C-05: topes por tipo de petición y registro de las que están en vuelo.
 * C-06: la consulta de estado nunca se encima; si llega otra, se repite una vez.
 * C-06b: conTope abre la entrada, le pasa la señal a la petición y la cierra al
 * terminar bien, al fallar o al vencer.
 * Sin temporizadores: el reloj es el argumento ahoraMs, como en el tick de 3.5 s.
 */
const c = require('../../public/js/panel/ciclo.js');

const diferido = () => {
    const d = {};
    d.promesa = new Promise((resolver, rechazar) => Object.assign(d, { resolver, rechazar }));
    return d;
};
const microtareas = async () => {
    for (let i = 0; i < 20; i++) await Promise.resolve();
};
// Como fetch: solo termina cuando se cancela su señal, y entonces rechaza con AbortError.
const colgada = s => new Promise((_, rechazar) => s.addEventListener('abort', () => {
    const e = new Error('cancelada');
    e.name = 'AbortError';
    rechazar(e);
}));

describe('ciclo.js — topes y registro de peticiones en vuelo (C-01 a C-05)', () => {
    test('C-01: TOPES congelado y la consulta de estado vence antes de la cadencia de 3.5 s', () => {
        expect(c.TOPES).toEqual({ estado: 3000, otro: 10000, csv: 30000 });
        expect(Object.isFrozen(c.TOPES)).toBe(true);
        expect(c.TOPES.estado).toBeLessThan(3500);
    });

    test('C-02: la de estado se cancela al llegar a su vencimiento, no antes', () => {
        const v = c.crearVuelos();
        const e = v.abrir('estado', 1000);
        expect(e.senal.aborted).toBe(false);
        expect(v.vencer(3999)).toBe(0);
        expect(e.senal.aborted).toBe(false);
        expect(v.vencer(4000)).toBe(1);
        expect(e.senal.aborted).toBe(true);
        expect(v.cuantos()).toBe(0);
    });

    test('C-03: 10 s las demás, 30 s el CSV y un tipo desconocido usa el tope de las demás', () => {
        const v = c.crearVuelos();
        const otro = v.abrir('otro', 0), csv = v.abrir('csv', 0), raro = v.abrir('raro', 0);
        expect(v.vencer(9999)).toBe(0);
        expect(v.vencer(10000)).toBe(2);
        expect([otro.senal.aborted, raro.senal.aborted, csv.senal.aborted]).toEqual([true, true, false]);
        expect(v.vencer(29999)).toBe(0);
        expect(v.vencer(30000)).toBe(1);
        expect(csv.senal.aborted).toBe(true);
        expect(v.cuantos()).toBe(0);
    });

    test('C-04: cerrar saca la entrada sin cancelarla y se puede repetir', () => {
        const v = c.crearVuelos();
        const e = v.abrir('estado', 0), otra = v.abrir('otro', 0);
        e.cerrar();
        e.cerrar();
        expect(e.senal.aborted).toBe(false);
        expect(v.cuantos()).toBe(1);
        otra.cerrar();
        expect(v.cuantos()).toBe(0);
        expect(v.vencer(1e12)).toBe(0);
        expect([e.senal.aborted, otra.senal.aborted]).toEqual([false, false]);
    });

    test('C-05: cancelar por tipo (al ocultar la pestaña) y todas (al desmontar)', () => {
        const v = c.crearVuelos();
        const estado = v.abrir('estado', 0), a = v.abrir('otro', 0), b = v.abrir('otro', 0);
        expect([v.cuantos('estado'), v.cuantos('otro'), v.cuantos()]).toEqual([1, 2, 3]);
        expect(v.cancelar('estado')).toBe(1);
        expect([estado, a, b].map(e => e.senal.aborted)).toEqual([true, false, false]);
        expect(v.cancelar()).toBe(2);
        expect([a, b].map(e => e.senal.aborted)).toEqual([true, true]);
        expect(v.cuantos()).toBe(0);
        expect(v.cancelar()).toBe(0);
    });
});

describe('ciclo.js — la consulta de estado nunca se encima (C-06)', () => {
    test('C-06: tres llamadas con una en vuelo dejan una sola repetición', async () => {
        const pendientes = [];
        const f = jest.fn(() => {
            const d = diferido();
            pendientes.push(d);
            return d.promesa;
        });
        const g = c.unaALaVez(f);
        const promesas = [g(), g(), g()];
        expect(f).toHaveBeenCalledTimes(1);
        pendientes[0].resolver();
        await microtareas();
        expect(f).toHaveBeenCalledTimes(2);
        pendientes[1].resolver();
        await microtareas();
        expect(f).toHaveBeenCalledTimes(2);
        await expect(Promise.all(promesas)).resolves.toHaveLength(3);
    });

    test('C-06: si la consulta falla, la guarda se libera, la repetición corre y nada rechaza', async () => {
        const pendientes = [];
        const f = jest.fn(() => {
            const d = diferido();
            pendientes.push(d);
            return d.promesa;
        });
        const g = c.unaALaVez(f);
        const p1 = g(), p2 = g();
        expect(f).toHaveBeenCalledTimes(1);
        pendientes[0].rechazar(new Error('sin respuesta'));
        await microtareas();
        expect(f).toHaveBeenCalledTimes(2);
        pendientes[1].rechazar(new Error('sin respuesta'));
        await microtareas();
        await expect(p1).resolves.toBeUndefined();
        await expect(p2).resolves.toBeUndefined();
        const p3 = g();
        expect(f).toHaveBeenCalledTimes(3);
        pendientes[2].resolver();
        await expect(p3).resolves.toBeUndefined();
        const lanza = jest.fn(() => {
            throw new Error('lanza sin promesa');
        });
        const h = c.unaALaVez(lanza);
        await expect(h()).resolves.toBeUndefined();
        await expect(h()).resolves.toBeUndefined();
        expect(lanza).toHaveBeenCalledTimes(2);
    });
});

describe('ciclo.js — conTope: cada petición abre su entrada y la cierra al terminar (C-06b)', () => {
    test('C-06b: bien — devuelve lo mismo y cierra sin cancelar', async () => {
        const v = c.crearVuelos(), d = diferido();
        let senal = null;
        const p = c.conTope(v, 'estado', 0, s => {
            senal = s;
            return d.promesa;
        });
        expect([v.cuantos('estado'), v.cuantos('otro')]).toEqual([1, 0]);
        d.resolver('respuesta');
        await expect(p).resolves.toBe('respuesta');
        expect(v.cuantos()).toBe(0);
        expect(senal.aborted).toBe(false);
    });

    test('C-06b: mal — rechaza con el mismo error y cierra, también si f lanza sin devolver promesa', async () => {
        const v = c.crearVuelos(), falla = new Error('falló'), lanza = new Error('lanzó');
        const p = c.conTope(v, 'otro', 0, () => Promise.reject(falla));
        await expect(p).rejects.toBe(falla);
        expect(v.cuantos()).toBe(0);
        const q = c.conTope(v, 'csv', 0, () => {
            throw lanza;
        });
        await expect(q).rejects.toBe(lanza);
        expect(v.cuantos()).toBe(0);
    });

    test('C-06b: vencida — la petición colgada se cancela en su tope (10 s y 30 s) y rechaza con AbortError', async () => {
        const v = c.crearVuelos();
        const p = c.conTope(v, 'otro', 1000, colgada);
        expect(v.cuantos('otro')).toBe(1);
        expect(v.vencer(10999)).toBe(0);
        expect(v.vencer(11000)).toBe(1);
        await expect(p).rejects.toHaveProperty('name', 'AbortError');
        expect(v.cuantos()).toBe(0);
        const w = c.crearVuelos();
        const q = c.conTope(w, 'csv', 0, colgada);
        expect(w.vencer(29999)).toBe(0);
        expect(w.vencer(30000)).toBe(1);
        await expect(q).rejects.toHaveProperty('name', 'AbortError');
        expect(w.cuantos()).toBe(0);
    });
});

// 25-18 (WR-51, WR-52): las decisiones sobre el registro de la última ejecución, sin DOM ni temporizadores.
// C-07: un registro anterior al que ya se muestra nunca lo reemplaza. C-08: un 404 del detalle es
// «no existe», no una falla de lectura. C-09: qué hace la tarjeta con cada respuesta del resumen.
describe('ciclo.js — el registro de la última ejecución (C-07 a C-09, WR-51 y WR-52)', () => {
    const r10 = { operationId: 'a', startedAt: '2026-10-27T17:10:00Z', finishedAt: '2026-10-27T17:12:00Z' };
    const r11 = { operationId: 'b', startedAt: '2026-10-27T17:11:00Z', finishedAt: '2026-10-27T17:13:00Z' };

    test('C-07: aceptaUltimo acepta el primero y uno que empezó igual o después; nunca uno anterior, ni nulo, ni sin inicio', () => {
        expect(c.aceptaUltimo(null, r10)).toBe(true);
        expect(c.aceptaUltimo(r10, r11)).toBe(true);
        expect(c.aceptaUltimo(r11, r10)).toBe(false);
        expect(c.aceptaUltimo(r10, { ...r10, operationId: 'c', finishedAt: '2026-10-27T17:14:00Z' })).toBe(true);
        expect(c.aceptaUltimo(r10, null)).toBe(false);
        expect(c.aceptaUltimo(r10, { startedAt: 'x' })).toBe(false);
    });

    test('C-08: lecturaDetalle distingue el registro, el 404 (no existe) y la falla de lectura (red, 5xx o vacío)', () => {
        const A = { operationId: 'a', summary: 'Background cycle completed' }, B = { operationId: 'a', summary: 'Manual force release' };
        expect(c.lecturaDetalle({ ok: true, status: 200, cuerpo: { data: { executions: [A, B] } } })).toEqual({ tipo: 'registro', registros: [A, B] });
        expect(c.lecturaDetalle({ ok: false, status: 404 })).toEqual({ tipo: 'sin-registro', registros: [] });
        expect(c.lecturaDetalle({ ok: false, status: 0 })).toEqual({ tipo: 'fallo', registros: [] });
        expect(c.lecturaDetalle({ ok: false, status: 500 })).toEqual({ tipo: 'fallo', registros: [] });
        expect(c.lecturaDetalle({ ok: true, cuerpo: { data: { executions: [] } } })).toEqual({ tipo: 'fallo', registros: [] });
    });

    test('C-09: trasResumen marca la falla sin último registro, la limpia al confirmar el que se muestra y pide el detalle de otro', () => {
        const d = latest => ({ latest, lastOk: null, lastError: null });
        expect(c.trasResumen(null, false)).toEqual({ parche: { lecturaFallo: true }, pedir: null });
        expect(c.trasResumen(null, undefined)).toEqual({ parche: { lecturaFallo: true }, pedir: null });
        expect(c.trasResumen(r10, false)).toEqual({ parche: {}, pedir: null });
        expect(c.trasResumen(r10, d(null))).toEqual({ parche: { ultimo: null, lecturaFallo: false }, pedir: null });
        expect(c.trasResumen(r10, d({ operationId: 'a', finishedAt: r10.finishedAt }))).toEqual({ parche: { lecturaFallo: false }, pedir: null });
        expect(c.trasResumen(r10, d({ operationId: 'b', finishedAt: r11.finishedAt }))).toEqual({ parche: {}, pedir: 'b' });
        expect(c.trasResumen(r10, d({ operationId: 'a', finishedAt: '2026-10-27T17:15:00Z' }))).toEqual({ parche: {}, pedir: 'a' });
        expect(c.trasResumen(null, d({ operationId: 'b', finishedAt: r11.finishedAt }))).toEqual({ parche: {}, pedir: 'b' });
    });
});
