const { describe, test, expect, beforeAll, beforeEach, afterEach, afterAll } = require('@jest/globals');
const fs = require('fs');
const path = require('path');
const express = require('express');
const request = require('supertest');

/**
 * Rutas del historial (fase 25, plan 25-07, casos A-01..A-09).
 * El plan 25-16 agrega tres filas de A-03 y A-10: from y to exigen zona explícita (IN-03, D-17).
 *
 * GET /api/schedule/history en sus dos modos (sin parámetros: las últimas 24 h con la
 * forma de siempre; con parámetros: rango, filtros y páginas de registros compactos),
 * /history/summary, /history/export (CSV) y /history/:operationId; además, el origen
 * 'manual' del disparo y el disparo con el archivo del historial fallando (REQ-5, H-2).
 *
 * OperationManager y HistoryQuery son los REALES: los 25 registros del conjunto fijo
 * entran por addHistory, como en producción. Solo se simulan las orillas: el cron, el
 * ciclo y el importador, el correo, la bitácora, la base de datos, los límites de tasa
 * y la llave.
 *
 * La app escucha solo en 127.0.0.1 (D-25-01 de deferred-items.md de la fase): con
 * request(app), supertest escucha en [::] y pide a 127.0.0.1, y en macOS un proceso
 * ajeno atado a 127.0.0.1 en el mismo puerto puede contestar en lugar de la app.
 */

// Carpeta propia del proceso para el archivo del historial (A-08); nunca el LOG_PATH real.
jest.mock('../../src/config', () => {
    const nodePath = require('path');
    const nodeOs = require('os');
    const nodeFs = require('fs');
    const dir = nodePath.join(nodeOs.tmpdir(), `sageconnect-historial-api-${process.pid}`);
    nodeFs.mkdirSync(dir, { recursive: true });
    return {
        portal: {
            url: 'http://test-portal',
            // Mismo id y base que TENANTS de tests/helpers/historial-fixture.js.
            tenants: [
                { id: 'tnt-portal-7f3a', key: 'k1', secret: 's1', database: 'COPDAT', externalId: 'E1' },
            ],
        },
        security: { apiKey: 'test-api-key' },
        database: { user: 'u', password: 'p', server: 's', database: 'd' },
        paths: { logs: dir, downloads: dir, providers: dir },
        schedule: {
            cronExpression: '*/15 * * * *',
            operationDelayMs: 5000,
            lockTimeoutMs: 60000,
            childProcessTimeoutMs: 600000,
        },
        app: {
            timezone: 'America/Mexico_City',
            importRoute: '/test',
            arg: 'ARG',
            company: 'Test',
            rfc: 'RFC',
            regimen: 'REG',
            defaultAddress: {
                city: 'C', country: 'MX', identifier: 'I',
                municipality: 'M', state: 'S', street: 'ST', zip: '00000',
            },
            addressIdentifiersSkip: [],
        },
        mailing: {},
    };
});

jest.mock('../../src/services/CronScheduler', () => ({
    getSchedulerStatus: jest.fn().mockReturnValue({
        cronExpression: '*/15 * * * *',
        status: 'idle',
        nextRun: '2026-03-24T00:15:00.000Z',
        lastRun: null,
    }),
    getTask: jest.fn(),
}));

const mockForResponse = jest.fn();
const mockStartChildProcess = jest.fn();
jest.mock('../../src/background', () => ({
    forResponse: mockForResponse,
    startChildProcess: mockStartChildProcess,
}));

jest.mock('../../src/utils/AdminEmailSender', () => ({
    sendAdminAlert: jest.fn(() => Promise.resolve()),
    // Último paso sin finishedAt, como el real.
    findLastOpenStep: (stepProgress) => {
        const abiertos = (Array.isArray(stepProgress) ? stepProgress : []).filter((s) => s.finishedAt === null);
        return abiertos.length > 0 ? abiertos[abiertos.length - 1] : null;
    },
}));

jest.mock('../../src/utils/LogGenerator', () => ({
    logGenerator: jest.fn(),
}));
jest.mock('../../src/utils/SQLServerConnection', () => ({
    runQuery: jest.fn().mockResolvedValue({ recordset: [] }),
}));
jest.mock('../../src/utils/TimezoneHelper', () => ({
    getCurrentDateCompact: jest.fn().mockReturnValue('20260323'),
    getCurrentDateString: jest.fn().mockReturnValue('2026-03-23'),
}));
jest.mock('express-rate-limit', () => ({
    rateLimit: () => (req, res, next) => next(),
}));

// Llave de prueba: compara x-api-key con 'test-api-key' (copia de tests/api/schedule-routes.test.js).
jest.mock('../../src/middleware/api-key', () => {
    const crypto = require('crypto');
    return {
        requireApiKey: (req, res, next) => {
            const configuredKey = 'test-api-key';
            const providedKey = req.headers['x-api-key'];

            if (!providedKey) {
                return res.status(401).json({
                    success: false,
                    data: null,
                    errors: ['Invalid or missing API key'],
                    summary: 'Unauthorized',
                    meta: { duration: 0, timestamp: new Date().toISOString(), tenant: null },
                });
            }

            const configuredBuf = Buffer.from(configuredKey, 'utf8');
            const providedBuf = Buffer.from(String(providedKey), 'utf8');

            if (configuredBuf.length !== providedBuf.length ||
                !crypto.timingSafeEqual(configuredBuf, providedBuf)) {
                return res.status(401).json({
                    success: false,
                    data: null,
                    errors: ['Invalid or missing API key'],
                    summary: 'Unauthorized',
                    meta: { duration: 0, timestamp: new Date().toISOString(), tenant: null },
                });
            }

            next();
        },
    };
});

const config = require('../../src/config');
const { logGenerator } = require('../../src/utils/LogGenerator');
const { errorResult } = require('../../src/utils/ResultEnvelope');
const operationManager = require('../../src/services/OperationManager');
const { HISTORY_FILE_NAME } = require('../../src/utils/HistoryStore');
const scheduleRoutes = require('../../src/routes/schedule-routes');
const operationsRoutes = require('../../src/routes/operations-routes');
const { AHORA_FIJO, RANGOS, ESPERADOS, crearRegistros } = require('../helpers/historial-fixture');

const TMP_DIR = config.paths.logs;
const HISTORY_PATH = path.join(TMP_DIR, HISTORY_FILE_NAME);
const TEST_API_KEY = 'test-api-key';
const TRIGGER_URL = '/api/schedule/background-cycle/trigger';
const HORA_MS = 60 * 60 * 1000;

function crearApp() {
    const app = express();
    app.use(express.json());
    app.use('/api/schedule', scheduleRoutes);
    app.use('/api/operations', operationsRoutes);
    app.use((err, req, res, _next) => {
        res.status(500).json(errorResult([err.message], 'Internal server error'));
    });
    return app;
}

/** Levanta la app solo en 127.0.0.1 (ver el comentario de cabecera). */
function escucharEnLoopback(app) {
    return new Promise((resolve, reject) => {
        const server = app.listen(0, '127.0.0.1');
        server.once('listening', () => resolve(server));
        server.once('error', reject);
    });
}

/** Los 25 registros del conjunto fijo, por addHistory y en orden cronológico. */
function cargarConjuntoFijo() {
    for (const registro of crearRegistros()) operationManager.addHistory(registro);
}

/** Reloj de las rutas fijo en AHORA_FIJO (27/10/2026 12:00 de México); afterEach lo restaura. */
function congelarReloj() {
    jest.spyOn(Date, 'now').mockReturnValue(AHORA_FIJO);
}

function registroSimple(operationId, inicioMs, extra = {}) {
    return {
        taskId: 'background-cycle',
        operationId,
        startedAt: new Date(inicioMs).toISOString(),
        finishedAt: new Date(inicioMs + 5000).toISOString(),
        success: true,
        errors: [],
        summary: 'Background cycle completed',
        ...extra,
    };
}

const ids = (executions) => executions.map((e) => e.operationId);
const conParametros = (ruta, params) => ruta + '?' + new URLSearchParams(params).toString();

/** Lee el cuerpo como bytes, sin que supertest lo convierta a texto. */
function comoBuffer(res, callback) {
    const partes = [];
    res.on('data', (c) => partes.push(c));
    res.on('end', () => callback(null, Buffer.concat(partes)));
}

/**
 * Espera acotada por una condición observable (como waitFor de
 * tests/api/schedule-trigger-import.test.js): la cadena del disparo corre después
 * de responder. No se usa con el reloj congelado.
 */
async function waitFor(condicion, { timeoutMs = 2000, label = 'la condición' } = {}) {
    const limite = Date.now() + timeoutMs;
    while (!condicion()) {
        if (Date.now() > limite) {
            throw new Error(`waitFor: ${label} no se cumplió en ${timeoutMs} ms`);
        }
        await new Promise((resolve) => setTimeout(resolve, 2));
    }
}

/** Unas vueltas del event loop después de que la condición se cumplió. */
async function drenar(vueltas = 5) {
    for (let i = 0; i < vueltas; i++) {
        await new Promise((resolve) => setImmediate(resolve));
    }
}

function lineasDeBitacora(archivo, nivel, texto) {
    return logGenerator.mock.calls.filter(
        ([a, n, msg]) => a === archivo && n === nivel && String(msg).includes(texto)
    );
}

let server;

beforeAll(async () => {
    server = await escucharEnLoopback(crearApp());
});

beforeEach(() => {
    jest.clearAllMocks();
    operationManager._reset();
    fs.rmSync(HISTORY_PATH, { force: true });
    fs.rmSync(HISTORY_PATH + '.tmp', { force: true });
    mockForResponse.mockResolvedValue(undefined);
    mockStartChildProcess.mockResolvedValue(0);
});

afterEach(() => {
    // _reset() cancela el watchdog de un candado que haya quedado tomado y quita listeners.
    operationManager._reset();
    jest.restoreAllMocks();
});

afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(TMP_DIR, { recursive: true, force: true });
});

describe('Rutas del historial (fase 25, plan 25-07)', () => {
    test('A-01 (compatibilidad): sin parámetros da las últimas 24 h con executions y count, y un parámetro desconocido no cambia el modo', async () => {
        congelarReloj();
        operationManager.addHistory(registroSimple('op-30h', AHORA_FIJO - 30 * HORA_MS));
        operationManager.addHistory(registroSimple('op-1h', AHORA_FIJO - HORA_MS));
        const getHistory = jest.spyOn(operationManager, 'getHistory');

        for (const url of ['/api/schedule/history', '/api/schedule/history?x=1']) {
            getHistory.mockClear();
            const res = await request(server).get(url);

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.summary).toBe('History retrieved');
            expect(Object.keys(res.body.data).sort()).toEqual(['count', 'executions']);
            expect(res.body.data.count).toBe(1);
            expect(res.body.data.executions).toHaveLength(1);
            expect(res.body.data.executions[0]).toMatchObject({
                taskId: 'background-cycle',
                operationId: 'op-1h',
                startedAt: new Date(AHORA_FIJO - HORA_MS).toISOString(),
                finishedAt: new Date(AHORA_FIJO - HORA_MS + 5000).toISOString(),
                success: true,
                errors: [],
                summary: 'Background cycle completed',
            });
            expect(getHistory).toHaveBeenCalledWith(24);
        }
    });

    test('A-02 (REQ-10): rango, origen, resultado y páginas sobre los 25 registros del conjunto fijo', async () => {
        cargarConjuntoFijo();
        congelarReloj();
        const pedir = async (params) => {
            const res = await request(server).get(conParametros('/api/schedule/history', params));
            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.summary).toBe('History retrieved');
            for (const e of res.body.data.executions) {
                expect(e).not.toHaveProperty('steps');
                expect(e).toHaveProperty('stepsOk');
                expect(e).toHaveProperty('stepsTotal');
            }
            expect(res.body.data.count).toBe(res.body.data.executions.length);
            return res.body.data;
        };

        const hoy1 = await pedir(RANGOS.hoy);
        expect(hoy1).toMatchObject({ total: 12, page: 1, pageSize: 10, count: 10 });
        expect(ids(hoy1.executions)).toEqual(ESPERADOS.hoy.todas.paginas[0]);
        expect(hoy1.executions[0]).toMatchObject({ source: 'manual', success: true, stepsOk: 8, stepsTotal: 8 });

        const hoy2 = await pedir({ ...RANGOS.hoy, page: 2 });
        expect(hoy2).toMatchObject({ total: 12, page: 2, count: 2 });
        expect(ids(hoy2.executions)).toEqual(ESPERADOS.hoy.todas.paginas[1]);

        const manual = await pedir({ ...RANGOS.hoy, origin: 'manual' });
        expect(manual.total).toBe(4);
        expect(ids(manual.executions)).toEqual(ESPERADOS.hoy.manual.paginas[0]);

        const cron = await pedir({ ...RANGOS.hoy, origin: 'cron' });
        expect(cron.total).toBe(8);
        expect(ids(cron.executions)).toEqual(ESPERADOS.hoy.cron.paginas[0]);

        const conError = await pedir({ ...RANGOS.hoy, result: 'error' });
        expect(conError.total).toBe(2);
        expect(ids(conError.executions)).toEqual(ESPERADOS.hoy.error.paginas[0]);
        expect(conError.executions[0]).toMatchObject({
            operationId: 'h10',
            success: false,
            stepsOk: 2,
            stepsTotal: 8,
            failedStep: 'downloadCFDI',
            failedCompany: 'COPDAT',
        });

        const tamanos = [];
        for (const page of [1, 2, 3]) {
            const semana = await pedir({ ...RANGOS.semana, page });
            expect(semana.total).toBe(24);
            expect(ids(semana.executions)).toEqual(ESPERADOS.semana.todas.paginas[page - 1]);
            tamanos.push(semana.executions.length);
        }
        expect(tamanos).toEqual([10, 10, 4]);

        const grande = await pedir({ ...RANGOS.semana, pageSize: 50 });
        expect(grande).toMatchObject({ total: 24, page: 1, pageSize: 50, count: 24 });
    });

    test.each([
        ['pageSize 51', { ...RANGOS.hoy, pageSize: 51 }],
        ['page 0', { ...RANGOS.hoy, page: 0 }],
        ['page 1001', { ...RANGOS.hoy, page: 1001 }],
        ['from que no es ISO', { from: 'ayer', to: RANGOS.hoy.to }],
        ['origin fuera de lista', { ...RANGOS.hoy, origin: 'x' }],
        ['result fuera de lista', { ...RANGOS.hoy, result: 'x' }],
        ['to anterior a from', { from: RANGOS.hoy.to, to: RANGOS.hoy.from }],
        ['to igual a from', { from: RANGOS.hoy.from, to: RANGOS.hoy.from }],
        // IN-03 (25-16): sin zona, el valor dependería de la zona del equipo.
        ['from sin zona', { from: '2026-10-27T00:00:00', to: RANGOS.hoy.to }],
        ['to sin zona', { from: RANGOS.hoy.from, to: '2026-10-28T00:00:00' }],
        ['fecha sola', { from: '2026-10-27', to: RANGOS.hoy.to }],
    ])('A-03 (validación): %s → 400', async (_caso, params) => {
        const res = await request(server).get(conParametros('/api/schedule/history', params));

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.summary).toBe('Validation failed');
        expect(res.body.errors.length).toBeGreaterThan(0);
    });

    test('A-04 (resumen): /history/summary de hoy da conteos, promedio y los últimos registros; sin to es 400', async () => {
        cargarConjuntoFijo();
        congelarReloj();

        const res = await request(server).get(conParametros('/api/schedule/history/summary', RANGOS.hoy));

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.summary).toBe('History summary');
        const d = res.body.data;
        expect(Object.keys(d).sort()).toEqual(['avgDurationMs', 'error', 'lastError', 'lastOk', 'latest', 'ok', 'total']);
        expect(d).toMatchObject({ total: 12, ok: 10, error: 2, avgDurationMs: 65000 });
        expect(d.lastOk.operationId).toBe('h12');
        expect(d.lastError.operationId).toBe('h10');
        expect(d.latest.operationId).toBe('h12');
        expect(d.latest).not.toHaveProperty('steps');

        const sinTo = await request(server).get(conParametros('/api/schedule/history/summary', { from: RANGOS.hoy.from }));
        expect(sinTo.status).toBe(400);
        expect(sinTo.body.success).toBe(false);
        expect(sinTo.body.summary).toBe('Validation failed');
    });

    test('A-05 (CSV): /history/export de hoy con error trae BOM, CRLF, el nombre del archivo y 2 filas', async () => {
        cargarConjuntoFijo();
        congelarReloj();

        const res = await request(server)
            .get(conParametros('/api/schedule/history/export', { ...RANGOS.hoy, result: 'error' }))
            .buffer(true)
            .parse(comoBuffer);

        expect(res.status).toBe(200);
        expect(res.headers['content-type']).toContain('text/csv');
        expect(res.headers['content-type']).toContain('charset=utf-8');
        expect(res.headers['content-disposition'])
            .toBe('attachment; filename="historial-ejecuciones_2026-10-27_con-error.csv"');
        expect(res.headers['cache-control']).toBe('no-store');

        expect(Buffer.isBuffer(res.body)).toBe(true);
        expect([...res.body.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
        const texto = res.body.toString('utf8');
        expect(texto.endsWith('\r\n')).toBe(true);
        expect(texto.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
        const lineas = texto.split('\r\n').filter((l) => l !== '');
        expect(lineas).toHaveLength(3);
        expect(lineas[0]).toContain('Inicio');
        expect(lineas[1].endsWith(',h10')).toBe(true);
        expect(lineas[2].endsWith(',h03')).toBe(true);
    });

    test('A-06 (detalle): /history/:operationId da los registros completos, el más reciente primero; 404 y 400', async () => {
        cargarConjuntoFijo();

        const h10 = await request(server).get('/api/schedule/history/h10');
        expect(h10.status).toBe(200);
        expect(h10.body.success).toBe(true);
        expect(h10.body.summary).toBe('History record retrieved');
        expect(h10.body.data.count).toBe(1);
        expect(h10.body.data.executions).toHaveLength(1);
        expect(h10.body.data.executions[0].operationId).toBe('h10');
        expect(h10.body.data.executions[0].steps).toHaveLength(3);

        // El mismo operationId dos veces (corte por tiempo y final real); se agrega primero el viejo.
        const inicio = Date.parse('2026-10-27T17:00:00.000Z');
        operationManager.addHistory(registroSimple('op-rep', inicio, {
            finishedAt: '2026-10-27T17:14:00.000Z',
            success: false,
            errors: ['Timeout'],
            summary: 'Lock auto-released',
        }));
        operationManager.addHistory(registroSimple('op-rep', inicio, {
            finishedAt: '2026-10-27T17:20:00.000Z',
        }));
        const repetido = await request(server).get('/api/schedule/history/op-rep');
        expect(repetido.status).toBe(200);
        expect(repetido.body.data.count).toBe(2);
        expect(repetido.body.data.executions.map((e) => e.finishedAt))
            .toEqual(['2026-10-27T17:20:00.000Z', '2026-10-27T17:14:00.000Z']);

        const noExiste = await request(server).get('/api/schedule/history/no-existe');
        expect(noExiste.status).toBe(404);
        expect(noExiste.body.success).toBe(false);
        expect(noExiste.body.errors).toEqual(['Execution not found']);
        expect(noExiste.body.summary).toBe('Not found');

        for (const invalido of ['a b', '..x', 'x'.repeat(65)]) {
            const res = await request(server).get('/api/schedule/history/' + encodeURIComponent(invalido));
            expect(res.status).toBe(400);
            expect(res.body.success).toBe(false);
            expect(res.body.summary).toBe('Validation failed');
        }
    });

    test('A-09 (H-8): /history/summary y /history/export no caen en /history/:operationId', async () => {
        cargarConjuntoFijo();
        congelarReloj();
        // Si la ruta con parámetro capturara las fijas, con estos registros respondería 200 con executions.
        operationManager.addHistory(registroSimple('summary', AHORA_FIJO - HORA_MS));
        operationManager.addHistory(registroSimple('export', AHORA_FIJO - HORA_MS));

        const resumen = await request(server).get(conParametros('/api/schedule/history/summary', RANGOS.hoy));
        expect(resumen.status).toBe(200);
        expect(resumen.body.summary).toBe('History summary');
        expect(resumen.body.data).not.toHaveProperty('executions');
        expect(resumen.body.data).toHaveProperty('total');

        const csv = await request(server)
            .get(conParametros('/api/schedule/history/export', RANGOS.hoy))
            .buffer(true)
            .parse(comoBuffer);
        expect(csv.status).toBe(200);
        expect(csv.headers['content-type']).toContain('text/csv');

        const rutas = scheduleRoutes.stack
            .filter((capa) => capa.route && capa.route.methods.get)
            .map((capa) => capa.route.path);
        const detalle = rutas.indexOf('/history/:operationId');
        expect(rutas.indexOf('/history/summary')).toBeGreaterThan(-1);
        expect(rutas.indexOf('/history/export')).toBeGreaterThan(-1);
        expect(detalle).toBeGreaterThan(-1);
        expect(rutas.indexOf('/history/summary')).toBeLessThan(detalle);
        expect(rutas.indexOf('/history/export')).toBeLessThan(detalle);
    });

    test('A-07 (REQ-3): el disparo declara su origen en /api/operations/status y en el registro del historial', async () => {
        let liberar;
        const detenido = new Promise((resolve) => { liberar = resolve; });
        mockForResponse.mockImplementation(() => detenido);
        let operationId = null;

        // El finally deja terminar la cadena aunque falle una aserción: nada queda para la prueba siguiente.
        try {
            // El cuerpo no decide el origen: lo pone el servidor (T-25-32).
            const disparo = await request(server)
                .post(TRIGGER_URL)
                .set('x-api-key', TEST_API_KEY)
                .send({ source: 'cron' });
            expect(disparo.status).toBe(200);
            operationId = disparo.body.data.operationId;

            const enCurso = await request(server).get('/api/operations/status');
            expect(enCurso.status).toBe(200);
            const slot = enCurso.body.data.operations['background-cycle'];
            expect(slot.operationId).toBe(operationId);
            expect(slot.source).toBe('manual');
        } finally {
            liberar();
            if (operationId) {
                await waitFor(
                    () => operationManager.getHistory().length === 1 && !operationManager.isLocked('background-cycle'),
                    { label: 'la cadena del disparo registró su historial y soltó el candado' }
                );
            }
        }

        const historial = await request(server).get('/api/schedule/history');
        expect(historial.status).toBe(200);
        expect(historial.body.data.executions).toHaveLength(1);
        expect(historial.body.data.executions[0]).toMatchObject({ operationId, success: true, source: 'manual' });
    });

    test('A-08 (REQ-5, H-2): con el archivo del historial fallando, el disparo deja un solo registro correcto y suelta el candado', async () => {
        operationManager.initHistory();
        const err = Object.assign(new Error('EPERM: operation not permitted, rename'), { code: 'EPERM' });
        jest.spyOn(fs, 'renameSync').mockImplementation(() => { throw err; });

        const disparo = await request(server).post(TRIGGER_URL).set('x-api-key', TEST_API_KEY);
        expect(disparo.status).toBe(200);
        await waitFor(
            () => operationManager.getHistory().length >= 1 && !operationManager.isLocked('background-cycle'),
            { label: 'la cadena del disparo terminó' }
        );
        // Unas vueltas más: un segundo registro 'failed' por el error de disco (H-2) ya habría llegado.
        await drenar();

        const history = operationManager.getHistory();
        expect(history).toHaveLength(1);
        expect(history[0]).toMatchObject({
            operationId: disparo.body.data.operationId,
            success: true,
            errors: [],
        });
        expect(operationManager.isLocked('background-cycle')).toBe(false);
        const warn = lineasDeBitacora('OperationManager', 'warn', '[HISTORY] write-failed');
        expect(warn).toHaveLength(1);
        expect(warn[0][2]).toContain('EPERM');
        // Tampoco se activó la red final de la cadena del disparo.
        expect(lineasDeBitacora('ScheduleRoutes', 'error', '[FATAL]')).toHaveLength(0);
    });

    test('A-10 (IN-03, D-17): un desfase explícito da lo mismo que Z, y sin zona el resumen y el CSV responden 400', async () => {
        cargarConjuntoFijo();
        congelarReloj();
        const listar = async (params) => {
            const res = await request(server).get(conParametros('/api/schedule/history', { ...params, pageSize: 50 }));
            expect(res.status).toBe(200);
            return res.body.data;
        };

        // (a) El mismo día de México, con -06:00 en lugar de Z: las mismas filas.
        const conZ = await listar(RANGOS.hoy);
        const conDesfase = await listar({ from: '2026-10-27T00:00:00-06:00', to: '2026-10-28T00:00:00-06:00' });
        expect(conZ.total).toBe(ESPERADOS.hoy.todas.total);
        expect(conDesfase.total).toBe(conZ.total);
        expect(ids(conDesfase.executions)).toEqual(ids(conZ.executions));

        // (b) el resumen sin zona en from y (c) el CSV sin zona en to: 400, y (d) el primer error lo dice.
        const casos = [
            ['/api/schedule/history/summary', { from: '2026-10-27T00:00:00', to: RANGOS.hoy.to }, '"from"'],
            ['/api/schedule/history/export', { from: RANGOS.hoy.from, to: '2026-10-28T00:00:00' }, '"to"'],
        ];
        for (const [ruta, params, campo] of casos) {
            const res = await request(server).get(conParametros(ruta, params));
            expect(res.status).toBe(400);
            expect(res.body.success).toBe(false);
            expect(res.body.summary).toBe('Validation failed');
            expect(res.body.errors[0]).toContain('timezone');
            expect(res.body.errors[0]).toContain(campo);
        }
    });
});
