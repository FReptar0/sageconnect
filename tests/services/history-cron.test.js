const { describe, test, expect, beforeEach, afterEach, afterAll } = require('@jest/globals');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const express = require('express');
const request = require('supertest');

/**
 * Historial con el tick REAL del cron y el OperationManager REAL (fase 25, plan 25-06,
 * casos C-01..C-06): el tick toma el candado con su origen, el registro se arma con los
 * pasos que forResponse dejó en el slot y, después de initHistory(), queda en el archivo;
 * si la escritura falla, el tick termina igual y suelta el candado.
 *
 * Solo se simulan las orillas: node-cron (para tener el callback del tick), la licencia,
 * forResponse y startChildProcess (que registran sus pasos sobre el OperationManager real
 * con la misma forma que src/background.js), la bitácora y el correo.
 */

// Carpeta propia del proceso, creada dentro de la fábrica del mock; nunca el LOG_PATH real.
jest.mock('../../src/config', () => {
    const nodePath = require('path');
    const nodeOs = require('os');
    const nodeFs = require('fs');
    const dir = nodePath.join(nodeOs.tmpdir(), `sageconnect-historial-cron-${process.pid}`);
    nodeFs.mkdirSync(dir, { recursive: true });
    return {
        portal: { tenants: [{ id: 'T1', key: 'k', secret: 's', database: 'COPDAT', externalId: 'e' }] },
        paths: { logs: dir },
        schedule: {
            cronExpression: '*/15 * * * *',
            lockTimeoutMs: 60000,
            childProcessTimeoutMs: 600000,
            stepTimeoutMs: 300000,
        },
        app: { timezone: 'America/Mexico_City', company: 'Empresa', importRoute: 'x' },
        security: { apiKey: 'k' },
    };
});

// node-cron: se guarda el callback del tick para invocarlo a mano (patrón de enforcement-wiring).
let mockTick = null;
const mockCronTask = {
    getStatus: jest.fn(() => 'scheduled'),
    getNextRun: jest.fn(() => null),
    on: jest.fn(),
};
jest.mock('node-cron', () => ({
    schedule: jest.fn((_expression, callback) => {
        mockTick = callback;
        return mockCronTask;
    }),
}));

const mockLicencia = {
    validate: jest.fn(),
    isValid: jest.fn(),
    getStatus: jest.fn(),
};
jest.mock('../../src/services/LicenseValidator', () => mockLicencia);

const mockForResponse = jest.fn();
const mockStartChildProcess = jest.fn();
jest.mock('../../src/background', () => ({
    forResponse: mockForResponse,
    startChildProcess: mockStartChildProcess,
}));

jest.mock('../../src/utils/LogGenerator', () => ({
    logGenerator: jest.fn(),
}));

jest.mock('../../src/utils/AdminEmailSender', () => ({
    sendAdminAlert: jest.fn(() => Promise.resolve()),
    // Último paso sin finishedAt, como el real; lo usa el listener de lock:timeout.
    findLastOpenStep: (stepProgress) => {
        const abiertos = (Array.isArray(stepProgress) ? stepProgress : []).filter((s) => s.finishedAt === null);
        return abiertos.length > 0 ? abiertos[abiertos.length - 1] : null;
    },
}));

const config = require('../../src/config');
const { logGenerator } = require('../../src/utils/LogGenerator');
const operationManager = require('../../src/services/OperationManager');
const { initScheduler } = require('../../src/services/CronScheduler');
const { HISTORY_FILE_NAME } = require('../../src/utils/HistoryStore');
const { CYCLE_STEPS, IMPORTER_STEP } = require('../../src/utils/HistoryQuery');
const operationsRoutes = require('../../src/routes/operations-routes');
const scheduleRoutes = require('../../src/routes/schedule-routes');

const TMP_DIR = config.paths.logs;
const HISTORY_PATH = path.join(TMP_DIR, HISTORY_FILE_NAME);
const OP_ID = 'op-cron-25-06';

/**
 * forResponse simulado con la forma del real (src/background.js): por empresa y por paso,
 * startStep → emitProgress → endStep con { error }; un paso con error salta los pasos
 * restantes de esa empresa y forResponse termina normal. Si se da `espera`, la corrida se
 * detiene dentro del primer paso (ya iniciado) hasta que esa promesa se cumpla.
 */
function forResponseSimulado({ fallas = {}, espera = null } = {}) {
    return async ({ operationId, emitter }) => {
        let pendiente = espera;
        for (const tenant of config.portal.tenants.map((t) => t.id)) {
            for (const step of CYCLE_STEPS) {
                emitter.startStep('background-cycle', step, tenant);
                emitter.emitProgress(operationId, {
                    type: 'progress',
                    operation: 'background-cycle',
                    tenant,
                    step,
                    message: `paso ${step}`,
                    timestamp: new Date().toISOString(),
                });
                if (pendiente) {
                    await pendiente;
                    pendiente = null;
                }
                const error = fallas[step] || null;
                emitter.endStep('background-cycle', step, tenant, { error });
                if (error) break;
            }
        }
    };
}

/** Cede el event loop (como mucho 50 vueltas, sin temporizadores) hasta que se cumpla la condición. */
async function cederHasta(condicion) {
    for (let i = 0; i < 50 && !condicion(); i++) {
        await new Promise((resolve) => setImmediate(resolve));
    }
    expect(condicion()).toBe(true);
}

function lineas(nivel, texto) {
    return logGenerator.mock.calls.filter(
        ([archivo, n, msg]) => archivo === 'OperationManager' && n === nivel && String(msg).includes(texto)
    );
}

function appDePrueba() {
    const app = express();
    app.use('/api/operations', operationsRoutes);
    app.use('/api/schedule', scheduleRoutes);
    return app;
}

/**
 * Levanta la app solo en 127.0.0.1. Con app.listen(0) sin host, supertest escucha en [::]
 * y pide a 127.0.0.1: en macOS, un proceso ajeno atado a 127.0.0.1 en ese mismo puerto se
 * queda con la petición (así respondió 501 la I-12 de system-info el 2026-10-28).
 * Atar a 127.0.0.1 hace que ese puerto choque y el kernel nunca lo entregue.
 */
function escucharEnLoopback(app) {
    return new Promise((resolve, reject) => {
        const server = app.listen(0, '127.0.0.1');
        server.once('listening', () => resolve(server));
        server.once('error', reject);
    });
}

beforeEach(() => {
    jest.clearAllMocks();
    operationManager._reset();
    fs.rmSync(HISTORY_PATH, { force: true });
    fs.rmSync(HISTORY_PATH + '.tmp', { force: true });
    jest.spyOn(crypto, 'randomUUID').mockReturnValue(OP_ID);
    mockLicencia.validate.mockResolvedValue({ valid: true });
    mockLicencia.isValid.mockReturnValue(true);
    mockLicencia.getStatus.mockReturnValue({ state: 'VALID' });
    mockForResponse.mockImplementation(forResponseSimulado());
    mockStartChildProcess.mockResolvedValue(0);
    mockTick = null;
    // _reset() quitó todos los listeners: initScheduler vuelve a registrar el de lock:timeout
    // y a entregar el callback del tick; el _reset() del afterEach lo quita otra vez.
    initScheduler();
});

afterEach(() => {
    // Cancela el watchdog de 14 min (aquí 60 s) de un candado que haya quedado tomado.
    operationManager._reset();
    jest.restoreAllMocks();
});

afterAll(() => {
    fs.rmSync(TMP_DIR, { recursive: true, force: true });
});

describe('Historial por el tick real del cron (fase 25, plan 25-06)', () => {
    test('C-01 (REQ-1): downloadCFDI con error deja success false, 3 pasos, el motivo con la base y origen cron', async () => {
        mockForResponse.mockImplementation(forResponseSimulado({
            fallas: { downloadCFDI: 'timeout of 30000ms exceeded' },
        }));

        await mockTick();

        expect(mockStartChildProcess).toHaveBeenCalledTimes(1);
        expect(operationManager.isLocked('background-cycle')).toBe(false);
        const history = operationManager.getHistory();
        expect(history).toHaveLength(1);
        const [rec] = history;
        expect(rec.operationId).toBe(OP_ID);
        expect(rec.success).toBe(false);
        expect(rec.steps.map((s) => s.step)).toEqual(['buildProviders', 'downloadCFDI', IMPORTER_STEP]);
        expect(rec.steps[0]).toMatchObject({ tenant: 'T1', error: null });
        expect(rec.steps[1]).toMatchObject({ tenant: 'T1', error: 'timeout of 30000ms exceeded' });
        expect(rec.steps[2]).toMatchObject({ tenant: null, error: null });
        expect(rec.errors).toEqual(['downloadCFDI (COPDAT): timeout of 30000ms exceeded']);
        expect(rec.source).toBe('cron');
        expect(rec.summary).toMatch(/^Completed in \d+ms$/);
    });

    test('C-02 (REQ-1): los 7 pasos sin error dejan success true y 8 pasos terminados', async () => {
        await mockTick();

        const [rec] = operationManager.getHistory();
        expect(rec.success).toBe(true);
        expect(rec.steps).toHaveLength(8);
        expect(rec.steps.map((s) => s.step)).toEqual([...CYCLE_STEPS, IMPORTER_STEP]);
        for (const s of rec.steps) expect(s.finishedAt).not.toBeNull();
        expect(rec.errors).toEqual([]);
    });

    test('C-03 (REQ-3): /api/operations/status muestra el origen cron durante el tick y /api/schedule/history al terminar', async () => {
        let liberar;
        const detenido = new Promise((resolve) => { liberar = resolve; });
        mockForResponse.mockImplementation(forResponseSimulado({ espera: detenido }));
        const server = await escucharEnLoopback(appDePrueba());

        // Los dos finally dejan terminar el tick y cierran el servidor aunque falle una
        // aserción: nada queda colgado para la prueba siguiente.
        try {
            const corrida = mockTick();
            try {
                await cederHasta(() => mockForResponse.mock.calls.length === 1);

                const enCurso = await request(server).get('/api/operations/status');
                expect(enCurso.status).toBe(200);
                const slot = enCurso.body.data.operations['background-cycle'];
                expect(slot.operationId).toBe(OP_ID);
                expect(slot.source).toBe('cron');
                expect(slot.stepProgress).toHaveLength(1);
                expect(slot.stepProgress[0]).toMatchObject({ step: 'buildProviders', tenant: 'T1', finishedAt: null });
            } finally {
                liberar();
                await corrida;
            }

            const historial = await request(server).get('/api/schedule/history');
            expect(historial.status).toBe(200);
            expect(historial.body.data.executions).toHaveLength(1);
            expect(historial.body.data.executions[0]).toMatchObject({ operationId: OP_ID, success: true, source: 'cron' });
        } finally {
            await new Promise((resolve) => server.close(resolve));
        }
    });

    test('C-04 (REQ-5): si el archivo no se puede escribir, el tick termina, suelta el candado y el registro queda en memoria', async () => {
        operationManager.initHistory();
        const err = Object.assign(new Error('EPERM: operation not permitted, rename'), { code: 'EPERM' });
        jest.spyOn(fs, 'renameSync').mockImplementation(() => { throw err; });

        await expect(mockTick()).resolves.toBeUndefined();

        expect(operationManager.isLocked('background-cycle')).toBe(false);
        const history = operationManager.getHistory();
        expect(history).toHaveLength(1);
        expect(history[0].operationId).toBe(OP_ID);
        expect(history[0].success).toBe(true);
        const warn = lineas('warn', '[HISTORY] write-failed');
        expect(warn).toHaveLength(1);
        expect(warn[0][2]).toContain('EPERM');
    });

    test('C-05 (REQ-4): con initHistory y escritura normal, el registro del tick queda en el archivo', async () => {
        operationManager.initHistory();

        await mockTick();

        const archivo = JSON.parse(fs.readFileSync(HISTORY_PATH, 'utf8'));
        expect(archivo.records).toHaveLength(1);
        expect(archivo.records[0].operationId).toBe(OP_ID);
        expect(archivo.records[0].steps).toHaveLength(8);
    });

    test('C-06: con la licencia inactiva sigue el registro «Licencia inactiva», sin pasos y con origen cron', async () => {
        mockLicencia.isValid.mockReturnValue(false);
        jest.spyOn(console, 'warn').mockImplementation(() => {});

        await mockTick();

        expect(mockForResponse).not.toHaveBeenCalled();
        expect(mockStartChildProcess).not.toHaveBeenCalled();
        expect(operationManager.isLocked('background-cycle')).toBe(false);
        const [rec] = operationManager.getHistory();
        expect(rec.operationId).toBe(OP_ID);
        expect(rec.success).toBe(false);
        expect(rec.errors).toEqual(['Licencia inactiva']);
        expect(rec.summary).toBe('Ciclo omitido: licencia inactiva');
        expect(rec.steps).toEqual([]);
        expect(rec.source).toBe('cron');
    });
});
