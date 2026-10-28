/**
 * Conjunto fijo de 25 registros del historial (fase 25, plan 25-01).
 *
 * Lo comparten las pruebas de src/utils/HistoryQuery.js, las de las rutas del
 * historial (25-07) y la vista previa local del panel (25-10). Los esperados
 * de ESPERADOS están escritos a mano: nunca se recalculan con el módulo.
 *
 * Reloj: AHORA_FIJO = 2026-10-27T18:00:00Z = 27/10/2026 12:00 en México
 * (America/Mexico_City, UTC-6 todo el año desde 2022).
 *
 * - Hoy (27/10 en México): h01..h12, uno por hora desde las 00:15 de México;
 *   duración i × 10 s; h01..h08 automáticas, h09..h12 del botón; h03 y h10 fallan.
 * - Ayer (26/10): y01..y07 cada 2 h desde las 00:30 de México, y y08 a las 23:30
 *   (2026-10-27T05:30:00Z, el borde que no debe contar como de hoy); y04 es un
 *   registro viejo sin pasos y sin origen; y06..y08 del botón; y02 y y07 fallan.
 * - Semana sin hoy ni ayer: w01 (00:00 del 21/10, borde incluido), w02 (del botón),
 *   w03 (falla) y w04.
 * - Fuera de los 7 días: o01.
 *
 * Los que fallan siguen el patrón de REQ-2: Proveedores correcto, Facturas con
 * 'timeout of 30000ms exceeded' e importador correcto; sus `errors` tienen la forma
 * que guarda producción, armada con stepErrorText del propio módulo.
 */
const { CYCLE_STEPS, IMPORTER_STEP, stepErrorText } = require('../../src/utils/HistoryQuery');

const AHORA_FIJO = Date.parse('2026-10-27T18:00:00.000Z');

// Id a propósito inconfundible: nunca 'T1', que aparece dentro de cualquier fecha ISO.
const TENANTS = Object.freeze([Object.freeze({ id: 'tnt-portal-7f3a', database: 'COPDAT' })]);

const RANGOS = Object.freeze({
    hoy: Object.freeze({ from: '2026-10-27T06:00:00.000Z', to: '2026-10-28T06:00:00.000Z' }),
    ayer: Object.freeze({ from: '2026-10-26T06:00:00.000Z', to: '2026-10-27T06:00:00.000Z' }),
    semana: Object.freeze({ from: '2026-10-21T06:00:00.000Z', to: '2026-10-28T06:00:00.000Z' }),
});

// Opciones de consulta de cada filtro del panel (chips «Todas», «Botón», «Automáticas», «Con error»).
const FILTROS_CONSULTA = Object.freeze({
    todas: Object.freeze({}),
    manual: Object.freeze({ origin: 'manual' }),
    cron: Object.freeze({ origin: 'cron' }),
    error: Object.freeze({ result: 'error' }),
});

const ERROR_FACTURAS = 'timeout of 30000ms exceeded';
const HORA_MS = 60 * 60 * 1000;

function iso(ms) {
    return new Date(ms).toISOString();
}

/**
 * Pasos de un registro. Correcto: los 7 de la empresa y el importador, todos
 * terminados sin error. Con error: Proveedores correcto, Facturas con error e
 * importador correcto (los demás pasos de la empresa no corrieron).
 */
function pasos(inicioMs, duracionMs, falla) {
    const tramo = duracionMs / 8;
    const tenant = TENANTS[0].id;
    const paso = (step, ten, k, error) => ({
        step,
        tenant: ten,
        startedAt: iso(inicioMs + Math.round(k * tramo)),
        finishedAt: iso(inicioMs + Math.round((k + 1) * tramo)),
        error: error || null,
    });
    if (falla) {
        return [
            paso('buildProviders', tenant, 0),
            paso('downloadCFDI', tenant, 1, ERROR_FACTURAS),
            paso(IMPORTER_STEP, null, 7),
        ];
    }
    const lista = CYCLE_STEPS.map((step, k) => paso(step, tenant, k));
    lista.push(paso(IMPORTER_STEP, null, 7));
    return lista;
}

function registro(operationId, inicioIso, duracionMs, { source, falla = false, sinPasos = false } = {}) {
    const inicioMs = Date.parse(inicioIso);
    const r = {
        taskId: 'forResponse',
        operationId,
        startedAt: iso(inicioMs),
        finishedAt: iso(inicioMs + duracionMs),
        success: !falla,
        errors: falla ? [stepErrorText('downloadCFDI', ERROR_FACTURAS, TENANTS[0].id, TENANTS)] : [],
        summary: falla ? 'Background cycle failed' : 'Background cycle completed',
    };
    if (source !== undefined) r.source = source;
    if (!sinPasos) r.steps = pasos(inicioMs, duracionMs, falla);
    return r;
}

/**
 * Arreglo nuevo en cada llamada (las pruebas pueden mutarlo sin afectar a otras).
 * El orden de inserción es cronológico, como lo agrega OperationManager.
 */
function crearRegistros() {
    const lista = [];

    lista.push(registro('o01', '2026-10-20T12:00:00.000Z', 20000, { source: 'cron' }));

    lista.push(registro('w01', '2026-10-21T06:00:00.000Z', 70000, { source: 'cron' }));
    lista.push(registro('w02', '2026-10-22T15:00:00.000Z', 70000, { source: 'manual' }));
    lista.push(registro('w03', '2026-10-23T15:00:00.000Z', 70000, { source: 'cron', falla: true }));
    lista.push(registro('w04', '2026-10-25T15:00:00.000Z', 70000, { source: 'cron' }));

    const inicioAyer = Date.parse('2026-10-26T06:30:00.000Z');
    for (let i = 1; i <= 7; i++) {
        const id = 'y0' + i;
        const inicio = iso(inicioAyer + (i - 1) * 2 * HORA_MS);
        if (i === 4) {
            lista.push(registro(id, inicio, 50000, { sinPasos: true }));
            continue;
        }
        lista.push(registro(id, inicio, 50000, {
            source: i <= 5 ? 'cron' : 'manual',
            falla: i === 2 || i === 7,
        }));
    }
    lista.push(registro('y08', '2026-10-27T05:30:00.000Z', 50000, { source: 'manual' }));

    const inicioHoy = Date.parse('2026-10-27T06:15:00.000Z');
    for (let i = 1; i <= 12; i++) {
        const id = 'h' + String(i).padStart(2, '0');
        lista.push(registro(id, iso(inicioHoy + (i - 1) * HORA_MS), i * 10000, {
            source: i <= 8 ? 'cron' : 'manual',
            falla: i === 3 || i === 10,
        }));
    }

    return lista;
}

/**
 * Esperados por día y filtro: total y operationId de cada página de 10, en orden
 * de inicio descendente. Escritos a mano.
 */
const ESPERADOS = Object.freeze({
    hoy: Object.freeze({
        todas: { total: 12, paginas: [
            ['h12', 'h11', 'h10', 'h09', 'h08', 'h07', 'h06', 'h05', 'h04', 'h03'],
            ['h02', 'h01'],
        ] },
        manual: { total: 4, paginas: [['h12', 'h11', 'h10', 'h09']] },
        cron: { total: 8, paginas: [['h08', 'h07', 'h06', 'h05', 'h04', 'h03', 'h02', 'h01']] },
        error: { total: 2, paginas: [['h10', 'h03']] },
    }),
    ayer: Object.freeze({
        todas: { total: 8, paginas: [['y08', 'y07', 'y06', 'y05', 'y04', 'y03', 'y02', 'y01']] },
        manual: { total: 3, paginas: [['y08', 'y07', 'y06']] },
        cron: { total: 4, paginas: [['y05', 'y03', 'y02', 'y01']] },
        error: { total: 2, paginas: [['y07', 'y02']] },
    }),
    semana: Object.freeze({
        todas: { total: 24, paginas: [
            ['h12', 'h11', 'h10', 'h09', 'h08', 'h07', 'h06', 'h05', 'h04', 'h03'],
            ['h02', 'h01', 'y08', 'y07', 'y06', 'y05', 'y04', 'y03', 'y02', 'y01'],
            ['w04', 'w03', 'w02', 'w01'],
        ] },
        manual: { total: 8, paginas: [['h12', 'h11', 'h10', 'h09', 'y08', 'y07', 'y06', 'w02']] },
        cron: { total: 15, paginas: [
            ['h08', 'h07', 'h06', 'h05', 'h04', 'h03', 'h02', 'h01', 'y05', 'y03'],
            ['y02', 'y01', 'w04', 'w03', 'w01'],
        ] },
        error: { total: 5, paginas: [['h10', 'h03', 'y07', 'y02', 'w03']] },
    }),
});

module.exports = {
    AHORA_FIJO,
    TENANTS,
    RANGOS,
    FILTROS_CONSULTA,
    ESPERADOS,
    crearRegistros,
};
