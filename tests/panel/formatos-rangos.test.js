/**
 * Fase 25 (25-05): formatos de hora y cortes de día en hora de México (D-07, D-17, REQ-25-12).
 * La suite debe pasar igual con TZ=Asia/Tokyo y TZ=UTC: nada depende de la zona del proceso.
 */
const f = require('../../public/js/panel/formatos.js');
const r = require('../../public/js/panel/rangos.js');

const MENOS = '−';

describe('formatos.js', () => {
    test('F-01: 2026-10-27T05:30:00Z en hora de México', () => {
        const iso = '2026-10-27T05:30:00Z';
        expect(f.horaMx(iso)).toBe('23:30:00');
        expect(f.fechaHoraMx(iso)).toBe('26/10 23:30:00');
        expect(f.fechaHoraMx(iso)).toContain('26/10 23:30');
        expect(f.fechaCompletaMx(iso)).toBe('26/10/2026 23:30:00');
        expect(f.fechaCortaMx(iso)).toBe('26/10');
        expect(f.horaCortaMx(iso)).toBe('23:30');
        expect(f.claveDiaMx(iso)).toBe('2026-10-26');
    });

    test('F-01b: acepta Date y milisegundos', () => {
        const ms = Date.parse('2026-10-27T05:30:00Z');
        expect(f.horaMx(ms)).toBe('23:30:00');
        expect(f.horaMx(new Date(ms))).toBe('23:30:00');
    });

    test('F-02: la medianoche es 00, nunca 24', () => {
        expect(f.horaMx('2026-10-27T06:00:00Z')).toBe('00:00:00');
        expect(f.horaCortaMx('2026-10-27T06:00:00Z')).toBe('00:00');
    });

    test('F-03: valores inválidos dan «—» o null y nunca lanzan', () => {
        for (const v of [null, undefined, 'x', NaN, '']) {
            expect(f.horaMx(v)).toBe('—');
            expect(f.horaCortaMx(v)).toBe('—');
            expect(f.fechaCortaMx(v)).toBe('—');
            expect(f.fechaHoraMx(v)).toBe('—');
            expect(f.fechaCompletaMx(v)).toBe('—');
            expect(f.claveDiaMx(v)).toBeNull();
        }
    });

    test('F-04: duracion', () => {
        expect(f.duracion(3000)).toBe('3 s');
        expect(f.duracion(41000)).toBe('41 s');
        expect(f.duracion(62000)).toBe('1 min 02 s');
        expect(f.duracion(138000)).toBe('2 min 18 s');
        expect(f.duracion(300000)).toBe('5 min 00 s');
        expect(f.duracion(3900000)).toBe('1 h 05 min');
        expect(f.duracion(-1)).toBe('—');
        expect(f.duracion(NaN)).toBe('—');
        expect(f.duracion(null)).toBe('—');
    });

    test('F-05: duracionFutura', () => {
        expect(f.duracionFutura(30000)).toBe('en menos de 1 min');
        expect(f.duracionFutura(330000)).toBe('en 6 min');
        expect(f.duracionFutura(3900000)).toBe('en 1 h 05 min');
        expect(f.duracionFutura(0)).toBe('ahora');
        expect(f.duracionFutura(-5000)).toBe('ahora');
    });

    test('F-06: limiteLegible', () => {
        expect(f.limiteLegible('5m')).toBe('5 min');
        expect(f.limiteLegible('42s')).toBe('42 s');
        expect(f.limiteLegible('14m 32s')).toBe('14 min 32 s');
        expect(f.limiteLegible('30000ms')).toBe('30 s');
    });

    test('F-07: compensacionMx con signo menos tipográfico', () => {
        expect(f.compensacionMx(new Date('2026-10-27T18:00:00Z'))).toBe('UTC' + MENOS + '06:00');
    });

    test('F-07b: sin longOffset en Intl devuelve cadena vacía', () => {
        const Original = Intl.DateTimeFormat;
        Intl.DateTimeFormat = function (loc, op) {
            if (op && op.timeZoneName === 'longOffset') throw new RangeError('sin longOffset');
            return new Original(loc, op);
        };
        try {
            jest.isolateModules(() => {
                const g = require('../../public/js/panel/formatos.js');
                expect(g.compensacionMx(new Date('2026-10-27T18:00:00Z'))).toBe('');
                expect(g.horaMx('2026-10-27T05:30:00Z')).toBe('23:30:00');
            });
        } finally {
            Intl.DateTimeFormat = Original;
        }
    });
});

describe('rangos.js', () => {
    const ahora = Date.parse('2026-10-27T18:00:00Z');

    test('R-01: inicioDiaMx', () => {
        expect(r.inicioDiaMx('2026-10-27').toISOString()).toBe('2026-10-27T06:00:00.000Z');
    });

    test('R-02: hoy, ayer y últimos 7 días', () => {
        const hoy = r.rangoDia('hoy', ahora);
        expect(hoy.desde).toBe('2026-10-27T06:00:00.000Z');
        expect(hoy.hasta).toBe('2026-10-28T06:00:00.000Z');
        expect(hoy.tipo).toBe('hoy');
        const ayer = r.rangoDia('ayer', ahora);
        expect([ayer.desde, ayer.hasta]).toEqual(['2026-10-26T06:00:00.000Z', '2026-10-27T06:00:00.000Z']);
        const semana = r.rangoDia('semana', ahora);
        expect([semana.desde, semana.hasta]).toEqual(['2026-10-21T06:00:00.000Z', '2026-10-28T06:00:00.000Z']);
    });

    test('R-03 (REQ-12): 05:30Z del 27/10 cae en «Ayer», no en «Hoy»', () => {
        const iso = '2026-10-27T05:30:00Z';
        expect(r.enRango(iso, r.rangoDia('ayer', ahora))).toBe(true);
        expect(r.enRango(iso, r.rangoDia('hoy', ahora))).toBe(false);
        expect(f.fechaHoraMx(iso)).toContain('26/10 23:30');
    });

    test('R-04: etiquetasDia', () => {
        expect(r.etiquetasDia(ahora)).toEqual({ hoy: 'Hoy, 27/10', ayer: 'Ayer, 26/10', semana: 'Últimos 7 días' });
    });

    test('R-05: el cambio de día ocurre a la medianoche de México', () => {
        expect(r.rangoDia('hoy', Date.parse('2026-10-28T05:59:59Z')).clave).toBe('2026-10-27');
        expect(r.rangoDia('hoy', Date.parse('2026-10-28T06:00:00Z')).clave).toBe('2026-10-28');
    });

    test('R-06: sumarDias cruza meses', () => {
        expect(r.sumarDias('2026-10-31', 1)).toBe('2026-11-01');
        expect(r.sumarDias('2026-03-01', -1)).toBe('2026-02-28');
    });
});
