const { describe, test, expect, beforeEach, afterEach, afterAll } = require('@jest/globals');
const fs = require('fs');
const path = require('path');

/**
 * Historial de ejecuciones con el OperationManager REAL (fase 25, plan 25-02,
 * casos H-01..H-20): pasos buscados por operationId, origen en el candado,
 * archivo de 7 días bajo LOG_PATH después de initHistory() y addHistory que
 * nunca lanza.
 */

// Carpeta propia del proceso, creada dentro de la fábrica del mock; nunca el LOG_PATH real.
jest.mock('../../src/config', () => {
    const nodePath = require('path');
    const nodeOs = require('os');
    const nodeFs = require('fs');
    const dir = nodePath.join(nodeOs.tmpdir(), `sageconnect-historial-${process.pid}`);
    nodeFs.mkdirSync(dir, { recursive: true });
    return {
        database: { user: 'test', password: 'test', server: 'localhost', database: 'TEST' },
        portal: { tenants: [{ id: 'T1', key: 'k', secret: 's', database: 'COPDAT', externalId: 'e' }] },
        paths: { logs: dir },
        schedule: { lockTimeoutMs: 60000 },
    };
});

jest.mock('../../src/utils/LogGenerator', () => ({
    logGenerator: jest.fn(),
    getLogger: jest.fn(() => ({ info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() })),
}));

const config = require('../../src/config');
const { logGenerator } = require('../../src/utils/LogGenerator');
const operationManager = require('../../src/services/OperationManager');
const { saveHistoryFile, HISTORY_FILE_NAME, MAX_HISTORY_FILE_BYTES } = require('../../src/utils/HistoryStore');
const { CYCLE_STEPS, IMPORTER_STEP } = require('../../src/utils/HistoryQuery');

const TMP_DIR = config.paths.logs;
const HISTORY_PATH = path.join(TMP_DIR, HISTORY_FILE_NAME);
const DIA_MS = 24 * 60 * 60 * 1000;

function registro(operationId, extra) {
    return {
        taskId: 'background-cycle',
        operationId,
        startedAt: new Date(Date.now() - 60000).toISOString(),
        finishedAt: new Date().toISOString(),
        success: true,
        errors: [],
        summary: 'Completed',
        ...extra,
    };
}

function corrida(operationId, pasos) {
    for (const [step, tenant, error] of pasos) {
        operationManager.startStep('background-cycle', step, tenant);
        operationManager.endStep('background-cycle', step, tenant, { error: error ?? null });
    }
}

function leerArchivo() {
    return JSON.parse(fs.readFileSync(HISTORY_PATH, 'utf8'));
}

function lineas(nivel, texto) {
    return logGenerator.mock.calls.filter(
        ([archivo, n, msg]) => archivo === 'OperationManager' && n === nivel && String(msg).includes(texto)
    );
}

beforeEach(() => {
    jest.useRealTimers();
    jest.clearAllMocks();
    operationManager._reset();
    fs.rmSync(HISTORY_PATH, { force: true });
    fs.rmSync(HISTORY_PATH + '.tmp', { force: true });
    fs.rmSync(HISTORY_PATH + '.ilegible', { force: true });
});

afterEach(() => {
    operationManager._reset();
    jest.useRealTimers();
    jest.restoreAllMocks();
});

afterAll(() => {
    fs.rmSync(TMP_DIR, { recursive: true, force: true });
});

describe('Historial - armado por operationId (D-08, D-09, D-14c)', () => {
    test('H-01 (REQ-1): un paso con error deja success false, sus pasos, el motivo y el origen', () => {
        expect(operationManager.acquireLock('background-cycle', 'op-a', { source: 'cron' })).toBe(true);
        corrida('op-a', [
            ['buildProviders', 'T1'],
            ['downloadCFDI', 'T1', 'timeout of 30000ms exceeded'],
            ['startChildProcess', null],
        ]);
        operationManager.releaseLock('background-cycle');
        operationManager.addHistory(registro('op-a'));

        const [rec] = operationManager.getHistory();
        expect(rec.success).toBe(false);
        expect(rec.steps).toHaveLength(3);
        expect(rec.steps[1]).toMatchObject({ step: 'downloadCFDI', tenant: 'T1', error: 'timeout of 30000ms exceeded' });
        expect(rec.errors).toEqual(['downloadCFDI (COPDAT): timeout of 30000ms exceeded']);
        expect(rec.source).toBe('cron');
    });

    test('H-02 (REQ-1): un ciclo sin errores queda success true con 8 pasos terminados', () => {
        operationManager.acquireLock('background-cycle', 'op-ok', { source: 'cron' });
        corrida('op-ok', [...CYCLE_STEPS.map((s) => [s, 'T1']), [IMPORTER_STEP, null]]);
        operationManager.releaseLock('background-cycle');
        operationManager.addHistory(registro('op-ok'));

        const [rec] = operationManager.getHistory();
        expect(rec.success).toBe(true);
        expect(rec.steps).toHaveLength(8);
        for (const s of rec.steps) expect(s.finishedAt).not.toBeNull();
        expect(rec.errors).toEqual([]);
    });

    test('H-03: addHistory antes de releaseLock (disparo manual) arma igual y lleva source manual', () => {
        operationManager.acquireLock('background-cycle', 'op-m', { source: 'manual' });
        corrida('op-m', [['downloadCFDI', 'T1', 'timeout of 30000ms exceeded'], ['startChildProcess', null]]);
        operationManager.addHistory(registro('op-m'));
        operationManager.releaseLock('background-cycle');

        const [rec] = operationManager.getHistory();
        expect(rec.success).toBe(false);
        expect(rec.steps).toHaveLength(2);
        expect(rec.errors).toEqual(['downloadCFDI (COPDAT): timeout of 30000ms exceeded']);
        expect(rec.source).toBe('manual');
    });

    test('H-04 (slot reciclado): el registro de A lleva los pasos de A aunque B ya tenga el candado', () => {
        operationManager.acquireLock('background-cycle', 'op-A', { source: 'manual' });
        corrida('op-A', [['buildProviders', 'T1'], ['downloadCFDI', 'T1']]);
        operationManager.releaseLock('background-cycle');
        operationManager.acquireLock('background-cycle', 'op-B', { source: 'cron' });

        operationManager.addHistory(registro('op-A'));
        const [rec] = operationManager.getHistory();
        expect(rec.steps.map((s) => s.step)).toEqual(['buildProviders', 'downloadCFDI']);
        expect(rec.source).toBe('manual');
        expect(operationManager.getRunningOperations()['background-cycle'].stepProgress).toEqual([]);
    });

    test('H-05 (tiempo agotado): el listener registra los pasos de la foto y sin source', () => {
        jest.useFakeTimers();
        operationManager.on('lock:timeout', ({ operationType, operationId, startedAt }) => {
            operationManager.addHistory({
                taskId: operationType,
                operationId,
                startedAt,
                finishedAt: new Date().toISOString(),
                success: false,
                errors: ['Timeout'],
                summary: 'Timeout',
                stuckOnStep: 'downloadCFDI',
                stuckOnTenant: 'T1',
            });
        });
        operationManager.acquireLock('background-cycle', 'op-t', { source: 'cron' });
        corrida('op-t', [['buildProviders', 'T1']]);
        operationManager.startStep('background-cycle', 'downloadCFDI', 'T1');
        jest.advanceTimersByTime(config.schedule.lockTimeoutMs);

        expect(operationManager.isLocked('background-cycle')).toBe(false);
        const [rec] = operationManager.getHistory();
        expect(rec.steps).toHaveLength(2);
        expect(rec.steps[1]).toMatchObject({ step: 'downloadCFDI', finishedAt: null, error: null });
        expect(rec).not.toHaveProperty('source');
        expect(rec.success).toBe(false);
        expect(rec.errors).toEqual(['Timeout']);
        expect(rec.stuckOnStep).toBe('downloadCFDI');
    });

    test('H-06 (liberación forzada): pasos presentes y sin source', () => {
        operationManager.acquireLock('background-cycle', 'op-f', { source: 'manual' });
        corrida('op-f', [['buildProviders', 'T1']]);
        operationManager.releaseLock('background-cycle');
        operationManager.addHistory(registro('op-f', { success: false, errors: ['ManualForceRelease'] }));

        const [rec] = operationManager.getHistory();
        expect(rec.steps).toHaveLength(1);
        expect(rec).not.toHaveProperty('source');
        expect(rec.errors).toEqual(['ManualForceRelease']);
    });

    test('H-07 (licencia inactiva): sin pasos, con source cron', () => {
        operationManager.acquireLock('background-cycle', 'op-l', { source: 'cron' });
        operationManager.addHistory(registro('op-l', { success: false, errors: ['Licencia inactiva'] }));
        operationManager.releaseLock('background-cycle');

        const [rec] = operationManager.getHistory();
        expect(rec.steps).toEqual([]);
        expect(rec.source).toBe('cron');
        expect(rec.success).toBe(false);
        expect(rec.errors).toEqual(['Licencia inactiva']);
    });

    test('H-08: solo las 4 últimas operaciones soltadas conservan foto', () => {
        for (let i = 1; i <= 6; i++) {
            operationManager.acquireLock('background-cycle', `op-${i}`, { source: 'cron' });
            corrida(`op-${i}`, [['buildProviders', 'T1']]);
            operationManager.releaseLock('background-cycle');
        }
        expect(operationManager._releasedSteps.size).toBe(4);
        expect([...operationManager._releasedSteps.keys()]).toEqual(['op-3', 'op-4', 'op-5', 'op-6']);

        operationManager.addHistory(registro('op-1'));
        operationManager.addHistory(registro('op-6'));
        const [primero, sexto] = operationManager.getHistory();
        expect(primero).not.toHaveProperty('steps');
        expect(sexto.steps).toHaveLength(1);
    });
});

describe('Historial - archivo bajo LOG_PATH (REQ-4, D-12)', () => {
    test('H-09 (reinicio): una instancia nueva lee lo que escribió la anterior', () => {
        operationManager.initHistory();
        for (const id of ['op-x', 'op-y', 'op-z']) {
            operationManager.acquireLock('background-cycle', id, { source: 'manual' });
            corrida(id, [['buildProviders', 'T1']]);
            operationManager.releaseLock('background-cycle');
            operationManager.addHistory(registro(id));
        }
        expect(fs.existsSync(HISTORY_PATH)).toBe(true);

        let nuevos;
        jest.isolateModules(() => {
            const otra = require('../../src/services/OperationManager');
            expect(otra).not.toBe(operationManager);
            otra.initHistory();
            nuevos = otra.getHistory();
        });
        expect(nuevos.map((r) => r.operationId)).toEqual(['op-x', 'op-y', 'op-z']);
        expect(nuevos).toEqual(operationManager.getHistory());
        for (const r of nuevos) {
            expect(r.steps).toHaveLength(1);
            expect(r.source).toBe('manual');
        }
    });

    test('H-10 (8 días): el registro viejo no se devuelve y sale del archivo', () => {
        const now = Date.now();
        saveHistoryFile(HISTORY_PATH, [
            registro('op-viejo', { startedAt: new Date(now - 8 * DIA_MS).toISOString() }),
            registro('op-nuevo', { startedAt: new Date(now - DIA_MS).toISOString() }),
        ]);

        let ids;
        jest.isolateModules(() => {
            const otra = require('../../src/services/OperationManager');
            otra.initHistory();
            ids = otra.getHistory().map((r) => r.operationId);
        });
        expect(ids).toEqual(['op-nuevo']);
        expect(leerArchivo().records.map((r) => r.operationId)).toEqual(['op-nuevo']);
    });

    test('H-11 (ilegible): no lanza, historial vacío y warn load-failed', () => {
        fs.writeFileSync(HISTORY_PATH, 'esto no es json', 'utf8');
        expect(() => operationManager.initHistory()).not.toThrow();
        expect(operationManager.getHistory()).toEqual([]);
        expect(lineas('warn', '[HISTORY] load-failed')).toHaveLength(1);
    });

    test('H-12: sin archivo → vacío y una línea info; initHistory dos veces no duplica', () => {
        expect(() => operationManager.initHistory()).not.toThrow();
        expect(operationManager.getHistory()).toEqual([]);
        const info = lineas('info', '[HISTORY]');
        expect(info).toHaveLength(1);
        expect(info[0][2]).toContain(HISTORY_PATH);

        operationManager._reset();
        jest.clearAllMocks();
        saveHistoryFile(HISTORY_PATH, [registro('op-1'), registro('op-2')]);
        operationManager.initHistory();
        operationManager.initHistory();
        expect(operationManager.getHistory()).toHaveLength(2);
        expect(lineas('info', '[HISTORY] load')).toHaveLength(1);
    });

    test('H-13 (REQ-5): una escritura que falla no lanza, el registro queda en memoria y el candado se suelta', () => {
        operationManager.initHistory();
        const err = Object.assign(new Error('EPERM: operation not permitted, rename'), { code: 'EPERM' });
        jest.spyOn(fs, 'renameSync').mockImplementation(() => { throw err; });

        operationManager.acquireLock('background-cycle', 'op-w', { source: 'cron' });
        corrida('op-w', [['buildProviders', 'T1']]);
        expect(() => operationManager.addHistory(registro('op-w'))).not.toThrow();
        operationManager.releaseLock('background-cycle');

        expect(operationManager.getHistory().map((r) => r.operationId)).toEqual(['op-w']);
        expect(operationManager.isLocked('background-cycle')).toBe(false);
        const warn = lineas('warn', '[HISTORY] write-failed');
        expect(warn).toHaveLength(1);
        expect(warn[0][2]).toContain('EPERM');
    });

    test('H-14: con initHistory, 2,001 registros recientes → 2,000 en memoria y en el archivo', () => {
        for (let i = 0; i < 2000; i++) operationManager.addHistory(registro(`op-${i}`, { taskId: `t-${i}` }));
        operationManager.initHistory();
        operationManager.addHistory(registro('op-2000', { taskId: 't-2000' }));

        const history = operationManager.getHistory();
        expect(history).toHaveLength(2000);
        expect(history[0].taskId).toBe('t-1');
        expect(history[1999].taskId).toBe('t-2000');
        const enArchivo = leerArchivo().records;
        expect(enArchivo).toHaveLength(2000);
        expect(enArchivo[0].taskId).toBe('t-1');
    });

    test('H-15: sin initHistory, addHistory no crea el archivo', () => {
        operationManager.addHistory(registro('op-1'));
        expect(fs.existsSync(HISTORY_PATH)).toBe(false);
        expect(operationManager.getHistory()).toHaveLength(1);
    });

    test('H-18: _reset() limpia fotos, archivo y bandera; después no se escribe en disco', () => {
        operationManager.initHistory();
        operationManager.acquireLock('background-cycle', 'op-r', { source: 'cron' });
        operationManager.releaseLock('background-cycle');
        expect(operationManager._releasedSteps.size).toBe(1);

        const existsSpy = jest.spyOn(fs, 'existsSync');
        operationManager._reset();
        expect(existsSpy).not.toHaveBeenCalled();
        expect(operationManager._releasedSteps.size).toBe(0);
        expect(operationManager._historyFile).toBeNull();
        expect(operationManager._historyActive).toBe(false);

        operationManager.addHistory(registro('op-r'));
        expect(fs.existsSync(HISTORY_PATH)).toBe(false);
    });
});

describe('Historial - origen en el candado (D-10, REQ-3)', () => {
    test('H-16: con dos argumentos o con source desconocido el slot no tiene source', () => {
        operationManager.acquireLock('background-cycle', 'op-1');
        let slot = operationManager.getRunningOperations()['background-cycle'];
        expect(slot).not.toHaveProperty('source');
        expect(Object.keys(slot).sort()).toEqual(['operationId', 'startedAt', 'stepProgress']);
        operationManager.releaseLock('background-cycle');

        operationManager.acquireLock('background-cycle', 'op-2', { source: 'otro' });
        slot = operationManager.getRunningOperations()['background-cycle'];
        expect(slot).not.toHaveProperty('source');
    });

    test('H-17 (REQ-3): source manual visible en getRunningOperations y serializable', () => {
        operationManager.acquireLock('background-cycle', 'op-x', { source: 'manual' });
        const running = operationManager.getRunningOperations();
        expect(running['background-cycle'].source).toBe('manual');
        expect(() => JSON.stringify(running)).not.toThrow();
    });
});

describe('Historial - addHistory nunca lanza y la foto del tiempo agotado no cambia', () => {
    test('H-19: un armado que lanza deja el registro original y una línea warn', () => {
        let otra;
        let otroLog;
        jest.isolateModules(() => {
            const actual = jest.requireActual('../../src/utils/HistoryStore');
            jest.doMock('../../src/utils/HistoryStore', () => ({
                ...actual,
                enrichHistoryRecord: jest.fn(() => { throw new Error('armado roto'); }),
            }));
            otra = require('../../src/services/OperationManager');
            ({ logGenerator: otroLog } = require('../../src/utils/LogGenerator'));
        });
        jest.dontMock('../../src/utils/HistoryStore');

        const rec = registro('op-e');
        expect(() => otra.addHistory(rec)).not.toThrow();
        expect(otra.getHistory()).toEqual([rec]);
        const warn = otroLog.mock.calls.filter(([, n, msg]) => n === 'warn' && String(msg).includes('[HISTORY]'));
        expect(warn).toHaveLength(1);
        expect(warn[0][2]).toContain('op-e');
    });

    test('H-20: la foto que recibe el listener de lock:timeout conserva exactamente sus claves', () => {
        jest.useFakeTimers();
        const recibido = [];
        operationManager.on('lock:timeout', (snap) => recibido.push(snap));
        operationManager.acquireLock('background-cycle', 'op-s', { source: 'cron' });
        jest.advanceTimersByTime(config.schedule.lockTimeoutMs);

        expect(recibido).toHaveLength(1);
        expect(Object.keys(recibido[0]).sort()).toEqual(
            ['durationMs', 'operationId', 'operationType', 'startedAt', 'stepProgress']
        );
    });
});

describe('Historial - archivo que no se pudo leer (WR-02)', () => {
    const APARTADO = HISTORY_PATH + '.ilegible';

    function ebusy(syscall) {
        return Object.assign(new Error(`EBUSY: resource busy or locked, ${syscall}`), { code: 'EBUSY' });
    }

    test('H-21 (ilegible): el archivo dañado se aparta a .ilegible y el primer ciclo no lo pisa', () => {
        fs.writeFileSync(HISTORY_PATH, 'esto no es json', 'utf8');
        expect(() => operationManager.initHistory()).not.toThrow();
        expect(operationManager.getHistory()).toEqual([]);
        expect(fs.existsSync(HISTORY_PATH)).toBe(false);
        expect(fs.readFileSync(APARTADO, 'utf8')).toBe('esto no es json');
        const warn = lineas('warn', '[HISTORY] load-failed');
        expect(warn).toHaveLength(1);
        expect(warn[0][2]).toContain('motivo=ilegible');
        expect(warn[0][2]).toContain(`apartado=${APARTADO}`);

        operationManager.acquireLock('background-cycle', 'op-n', { source: 'cron' });
        corrida('op-n', [['buildProviders', 'T1']]);
        operationManager.releaseLock('background-cycle');
        operationManager.addHistory(registro('op-n'));

        expect(leerArchivo().records.map((r) => r.operationId)).toEqual(['op-n']);
        expect(fs.readFileSync(APARTADO, 'utf8')).toBe('esto no es json');
    });

    test('H-22 (E/S, no se puede apartar): historial solo en memoria y el archivo queda intacto', () => {
        saveHistoryFile(HISTORY_PATH, [registro('op-viejo')]);
        const antes = fs.readFileSync(HISTORY_PATH);
        const realRead = fs.readFileSync;
        const realRename = fs.renameSync;
        jest.spyOn(fs, 'readFileSync').mockImplementation((p, ...rest) => {
            if (p === HISTORY_PATH) throw ebusy('open');
            return realRead(p, ...rest);
        });
        jest.spyOn(fs, 'renameSync').mockImplementation((de, a, ...rest) => {
            if (String(a).endsWith('.ilegible')) throw ebusy('rename');
            return realRename(de, a, ...rest);
        });

        expect(() => operationManager.initHistory()).not.toThrow();
        expect(operationManager.getHistory()).toEqual([]);
        const warn = lineas('warn', '[HISTORY] load-failed');
        expect(warn).toHaveLength(1);
        expect(warn[0][2]).toContain('motivo=error-de-lectura');
        expect(warn[0][2]).toContain('code=EBUSY');
        expect(warn[0][2]).toContain('solo-memoria');

        operationManager.addHistory(registro('op-n'));
        expect(operationManager.getHistory().map((r) => r.operationId)).toEqual(['op-n']);
        expect(fs.existsSync(HISTORY_PATH + '.tmp')).toBe(false);
        jest.restoreAllMocks();
        expect(Buffer.compare(fs.readFileSync(HISTORY_PATH), antes)).toBe(0);
    });

    test('H-22b (E/S, apartado): el archivo que no se pudo leer queda en .ilegible con sus mismos bytes', () => {
        saveHistoryFile(HISTORY_PATH, [registro('op-viejo')]);
        const antes = fs.readFileSync(HISTORY_PATH);
        const realRead = fs.readFileSync;
        jest.spyOn(fs, 'readFileSync').mockImplementation((p, ...rest) => {
            if (p === HISTORY_PATH) throw ebusy('open');
            return realRead(p, ...rest);
        });

        expect(() => operationManager.initHistory()).not.toThrow();
        expect(operationManager.getHistory()).toEqual([]);
        const warn = lineas('warn', '[HISTORY] load-failed');
        expect(warn).toHaveLength(1);
        expect(warn[0][2]).toContain('motivo=error-de-lectura');
        expect(warn[0][2]).toContain('code=EBUSY');
        expect(warn[0][2]).toContain(`apartado=${APARTADO}`);
        jest.restoreAllMocks();
        expect(fs.existsSync(HISTORY_PATH)).toBe(false);
        expect(Buffer.compare(fs.readFileSync(APARTADO), antes)).toBe(0);
    });

    test('H-23 (demasiado grande): se aparta a .ilegible y la bitácora dice el motivo', () => {
        saveHistoryFile(HISTORY_PATH, [registro('op-viejo')]);
        const realStat = fs.statSync;
        jest.spyOn(fs, 'statSync').mockImplementation((p, ...rest) => {
            const st = realStat(p, ...rest);
            return p === HISTORY_PATH ? { ...st, size: MAX_HISTORY_FILE_BYTES + 1 } : st;
        });

        expect(() => operationManager.initHistory()).not.toThrow();
        expect(operationManager.getHistory()).toEqual([]);
        expect(fs.existsSync(APARTADO)).toBe(true);
        const warn = lineas('warn', '[HISTORY] load-failed');
        expect(warn).toHaveLength(1);
        expect(warn[0][2]).toContain('motivo=demasiado-grande');
        expect(warn[0][2]).toContain(`apartado=${APARTADO}`);
    });

    test('H-24 (una sola copia): un segundo arranque con archivo ilegible reemplaza la copia anterior', () => {
        fs.writeFileSync(HISTORY_PATH, 'malo-1', 'utf8');
        operationManager.initHistory();
        operationManager._reset();
        jest.clearAllMocks();
        fs.writeFileSync(HISTORY_PATH, 'malo-2', 'utf8');
        operationManager.initHistory();

        const copias = fs.readdirSync(TMP_DIR).filter((n) => n.endsWith('.ilegible'));
        expect(copias).toEqual([path.basename(APARTADO)]);
        expect(fs.readFileSync(APARTADO, 'utf8')).toBe('malo-2');
    });
});

describe('Historial - ejecución que siguió después de soltar el candado (WR-01, mitigación) y summary (IN-02)', () => {
    // 25-15. El texto va literal a propósito: es lo que ve el operador.
    const INCOMPLETA = 'Pasos incompletos: la ejecución siguió después de soltar el candado';

    // El listener de lock:timeout de H-05: CronScheduler agrega este registro de forma síncrona.
    function escucharCorte() {
        operationManager.on('lock:timeout', ({ operationType, operationId, startedAt }) => {
            operationManager.addHistory({
                taskId: operationType,
                operationId,
                startedAt,
                finishedAt: new Date().toISOString(),
                success: false,
                errors: ['Timeout'],
                summary: 'Timeout',
                stuckOnStep: 'downloadCFDI',
                stuckOnTenant: 'T1',
            });
        });
    }

    test('H-25 (auto-release, sin clic): el registro final de la ejecución cortada no queda correcto', () => {
        jest.useFakeTimers();
        escucharCorte();
        operationManager.acquireLock('background-cycle', 'op-A', { source: 'cron' });
        corrida('op-A', [['buildProviders', 'T1']]);
        operationManager.startStep('background-cycle', 'downloadCFDI', 'T1');
        jest.advanceTimersByTime(config.schedule.lockTimeoutMs);
        expect(operationManager.isLocked('background-cycle')).toBe(false);

        // Continuación fantasma: sin slot, startStep, endStep y releaseLock no hacen nada.
        operationManager.endStep('background-cycle', 'downloadCFDI', 'T1');
        operationManager.startStep('background-cycle', 'checkPayments', 'T1');
        operationManager.endStep('background-cycle', 'checkPayments', 'T1', { error: 'Request failed with status code 500' });
        operationManager.releaseLock('background-cycle');
        operationManager.addHistory(registro('op-A'));

        const recs = operationManager.getHistory().filter((r) => r.operationId === 'op-A');
        expect(recs).toHaveLength(2);
        const [corte, final] = recs;
        // El del corte, igual que hoy (H-05).
        expect(corte.success).toBe(false);
        expect(corte.errors).toEqual(['Timeout']);
        expect(corte).not.toHaveProperty('source');
        expect(corte.steps).toHaveLength(2);
        expect(corte.stuckOnStep).toBe('downloadCFDI');
        // El final ya no puede quedar correcto.
        expect(final.success).toBe(false);
        expect(final.errors).toEqual([INCOMPLETA]);
        expect(final.steps).toHaveLength(2);
        expect(final.steps[1]).toMatchObject({ step: 'downloadCFDI', finishedAt: null, error: null });
        expect(final.source).toBe('cron');
    });

    test('H-26 (liberación forzada, sin clic): el registro final de la ejecución liberada no queda correcto', () => {
        operationManager.acquireLock('background-cycle', 'op-F', { source: 'manual' });
        corrida('op-F', [['buildProviders', 'T1']]);
        operationManager.startStep('background-cycle', 'downloadCFDI', 'T1');
        // Como la ruta de liberación forzada: suelta el candado y registra ManualForceRelease.
        operationManager.releaseLock('background-cycle');
        operationManager.addHistory(registro('op-F', {
            success: false,
            errors: ['ManualForceRelease'],
            summary: 'Lock forzado manualmente por operador',
            stuckOnStep: 'downloadCFDI',
            stuckOnTenant: 'T1',
        }));
        // La ejecución sigue y termina; su paso ya no se registra.
        operationManager.endStep('background-cycle', 'downloadCFDI', 'T1');
        operationManager.addHistory(registro('op-F'));

        const recs = operationManager.getHistory().filter((r) => r.operationId === 'op-F');
        expect(recs).toHaveLength(2);
        expect(recs[0].errors).toEqual(['ManualForceRelease']);
        expect(recs[0]).not.toHaveProperty('source');
        expect(recs[1].success).toBe(false);
        expect(recs[1].errors).toEqual([INCOMPLETA]);
        expect(recs[1].steps).toHaveLength(2);
        expect(recs[1].source).toBe('manual');
    });

    test('H-27 (IN-02): el summary se guarda con la base y sin el id de empresa', () => {
        operationManager.acquireLock('background-cycle', 'op-s', { source: 'cron' });
        corrida('op-s', [['downloadCFDI', 'T1', 'x tenant=T1']]);
        operationManager.releaseLock('background-cycle');
        operationManager.addHistory(registro('op-s', {
            success: false,
            errors: ['x tenant=T1'],
            summary: 'Failed after 10ms: x tenant=T1',
        }));

        const [rec] = operationManager.getHistory();
        expect(rec.summary).toBe('Failed after 10ms: x tenant=COPDAT');
        expect(JSON.stringify(operationManager.getHistory())).not.toContain('tenant=T1');
    });
});

// 25-20 (WR-101): solo-memoria se reintenta en el siguiente registro, sin reinicio y sin escribir sobre lo que no se leyó.
describe('Historial - solo-memoria se recupera sin reinicio (WR-101)', () => {
    const APARTADO = HISTORY_PATH + '.ilegible';

    function ebusy(syscall) {
        return Object.assign(new Error(`EBUSY: resource busy or locked, ${syscall}`), { code: 'EBUSY' });
    }

    // Otro programa tiene el archivo abierto mientras bloqueado.v sea verdadero: niega la
    // lectura (si lectura) y el rename a .ilegible (mientras bloqueado.rename). Fuera de eso,
    // los dos espías delegan en las funciones reales; los restaura el afterEach.
    function candado({ lectura = true } = {}) {
        const bloqueado = { v: true, rename: true };
        const realRead = fs.readFileSync;
        const realRename = fs.renameSync;
        if (lectura) {
            jest.spyOn(fs, 'readFileSync').mockImplementation((p, ...rest) => {
                if (bloqueado.v && p === HISTORY_PATH) throw ebusy('open');
                return realRead(p, ...rest);
            });
        }
        jest.spyOn(fs, 'renameSync').mockImplementation((de, a, ...rest) => {
            if (bloqueado.v && bloqueado.rename && String(a).endsWith('.ilegible')) throw ebusy('rename');
            return realRename(de, a, ...rest);
        });
        return bloqueado;
    }

    test('H-28 (recuperación por carga): con el candado suelto, el siguiente registro junta el archivo con lo de memoria y lo guarda', () => {
        saveHistoryFile(HISTORY_PATH, [registro('op-viejo')]);
        const antes = fs.readFileSync(HISTORY_PATH);
        const bloqueado = candado();

        expect(() => operationManager.initHistory()).not.toThrow();
        expect(lineas('warn', 'solo-memoria')).toHaveLength(1);

        // Con el candado puesto: el intento falla, no deja línea y el archivo no se toca.
        operationManager.addHistory(registro('op-1'));
        expect(lineas('warn', '[HISTORY]')).toHaveLength(1);
        expect(fs.existsSync(HISTORY_PATH + '.tmp')).toBe(false);
        bloqueado.v = false;
        expect(Buffer.compare(fs.readFileSync(HISTORY_PATH), antes)).toBe(0);
        expect(lineas('info', '[HISTORY] recuperado')).toHaveLength(0);

        // Candado suelto: el siguiente registro carga, junta y vuelve a guardar.
        operationManager.addHistory(registro('op-2'));
        const ids = ['op-viejo', 'op-1', 'op-2'];
        expect(operationManager.getHistory().map((r) => r.operationId)).toEqual(ids);
        expect(leerArchivo().records.map((r) => r.operationId)).toEqual(ids);
        const recuperado = lineas('info', '[HISTORY] recuperado');
        expect(recuperado).toHaveLength(1);
        expect(recuperado[0][2]).toContain(`path=${HISTORY_PATH}`);
        expect(recuperado[0][2]).toContain('registros=1');
        expect(fs.existsSync(APARTADO)).toBe(false);

        // Ya recuperado: se guarda como siempre y no hay otra línea.
        operationManager.addHistory(registro('op-3'));
        expect(leerArchivo().records.map((r) => r.operationId)).toEqual([...ids, 'op-3']);
        expect(lineas('info', '[HISTORY] recuperado')).toHaveLength(1);
        expect(lineas('warn', '[HISTORY] recuperado')).toHaveLength(0);

        // Reinicio: la sesión sobrevive.
        let reinicio;
        jest.isolateModules(() => {
            const otra = require('../../src/services/OperationManager');
            otra.initHistory();
            reinicio = otra.getHistory().map((r) => r.operationId);
        });
        expect(reinicio).toEqual(['op-viejo', 'op-1', 'op-2', 'op-3']);
    });

    test('H-29 (recuperación por apartado): el archivo que sigue sin servir se aparta en cuanto el rename se permite', () => {
        fs.writeFileSync(HISTORY_PATH, 'esto no es json', 'utf8');
        const bloqueado = candado({ lectura: false });

        expect(() => operationManager.initHistory()).not.toThrow();
        expect(lineas('warn', 'solo-memoria')).toHaveLength(1);

        operationManager.addHistory(registro('op-1'));
        expect(fs.readFileSync(HISTORY_PATH, 'utf8')).toBe('esto no es json');
        expect(fs.existsSync(APARTADO)).toBe(false);

        bloqueado.v = false;
        operationManager.addHistory(registro('op-2'));
        expect(fs.readFileSync(APARTADO, 'utf8')).toBe('esto no es json');
        expect(leerArchivo().records.map((r) => r.operationId)).toEqual(['op-1', 'op-2']);
        const recuperado = lineas('warn', '[HISTORY] recuperado');
        expect(recuperado).toHaveLength(1);
        expect(recuperado[0][2]).toContain('motivo=ilegible');
        expect(recuperado[0][2]).toContain(`apartado=${APARTADO}`);
    });

    test('H-30 (carrera ENOENT al arrancar): un archivo que desaparece entre existsSync y la lectura es «sin archivo previo»', () => {
        const carrera = { v: true };
        const realExists = fs.existsSync;
        jest.spyOn(fs, 'existsSync').mockImplementation((p, ...rest) => (
            carrera.v && p === HISTORY_PATH ? true : realExists(p, ...rest)
        ));

        expect(() => operationManager.initHistory()).not.toThrow();
        carrera.v = false;
        expect(lineas('warn', '[HISTORY] load-failed')).toHaveLength(0);
        expect(lineas('info', 'sin archivo previo')).toHaveLength(1);

        operationManager.addHistory(registro('op-n'));
        expect(leerArchivo().records.map((r) => r.operationId)).toEqual(['op-n']);
    });

    test('H-31 (_reset): limpia el reintento pendiente y después el archivo no se toca', () => {
        saveHistoryFile(HISTORY_PATH, [registro('op-viejo')]);
        const antes = fs.readFileSync(HISTORY_PATH);
        const bloqueado = candado();

        operationManager.initHistory();
        expect(operationManager._pendingHistoryFile).toBe(HISTORY_PATH);
        operationManager._reset();
        expect(operationManager._pendingHistoryFile).toBeNull();

        bloqueado.v = false;
        operationManager.addHistory(registro('op-r'));
        expect(Buffer.compare(fs.readFileSync(HISTORY_PATH), antes)).toBe(0);
        expect(lineas('info', '[HISTORY] recuperado')).toHaveLength(0);
        expect(lineas('warn', '[HISTORY] recuperado')).toHaveLength(0);
    });

    test('H-32 (el archivo desaparece en solo-memoria): el siguiente registro crea un archivo nuevo, «sin archivo previo»', () => {
        saveHistoryFile(HISTORY_PATH, [registro('op-viejo')]);
        const bloqueado = candado();
        operationManager.initHistory();
        expect(lineas('warn', 'solo-memoria')).toHaveLength(1);

        fs.rmSync(HISTORY_PATH);
        bloqueado.v = false;

        operationManager.addHistory(registro('op-n'));
        expect(leerArchivo().records.map((r) => r.operationId)).toEqual(['op-n']);
        const recuperado = lineas('info', '[HISTORY] recuperado');
        expect(recuperado).toHaveLength(1);
        expect(recuperado[0][2]).toContain(`path=${HISTORY_PATH}`);
        expect(recuperado[0][2]).toContain('sin archivo previo');
        expect(lineas('warn', '[HISTORY] recuperado')).toHaveLength(0);
    });

    test('H-33 (la lectura sigue bloqueada y el rename ya se permite): se aparta con motivo error-de-lectura', () => {
        saveHistoryFile(HISTORY_PATH, [registro('op-viejo')]);
        const antes = fs.readFileSync(HISTORY_PATH);
        const bloqueado = candado();
        operationManager.initHistory();
        expect(lineas('warn', 'solo-memoria')).toHaveLength(1);

        bloqueado.rename = false;
        operationManager.addHistory(registro('op-1'));
        bloqueado.v = false;

        expect(Buffer.compare(fs.readFileSync(APARTADO), antes)).toBe(0);
        expect(leerArchivo().records.map((r) => r.operationId)).toEqual(['op-1']);
        const recuperado = lineas('warn', '[HISTORY] recuperado');
        expect(recuperado).toHaveLength(1);
        expect(recuperado[0][2]).toContain('motivo=error-de-lectura code=EBUSY apartado=');
        expect(recuperado[0][2]).toContain(`apartado=${APARTADO}`);
        expect(lineas('info', '[HISTORY] recuperado')).toHaveLength(0);
    });

    test('H-34 (catch externo de initHistory): con la ruta ya calculada, el siguiente registro recupera el archivo', () => {
        saveHistoryFile(HISTORY_PATH, [registro('op-viejo')]);
        let otra;
        let otroLog;
        try {
            jest.isolateModules(() => {
                const actual = jest.requireActual('../../src/utils/HistoryStore');
                let primera = true;
                jest.doMock('../../src/utils/HistoryStore', () => ({
                    ...actual,
                    loadHistoryFile: jest.fn((...args) => {
                        if (primera) {
                            primera = false;
                            throw new Error('falla inesperada');
                        }
                        return actual.loadHistoryFile(...args);
                    }),
                }));
                otra = require('../../src/services/OperationManager');
                ({ logGenerator: otroLog } = require('../../src/utils/LogGenerator'));
            });
        } finally {
            jest.dontMock('../../src/utils/HistoryStore');
        }
        // La fábrica de jest.mock vuelve a correr dentro de isolateModules: lineas() no ve estas llamadas.
        const suyas = (nivel, texto) => otroLog.mock.calls.filter(
            ([archivo, n, msg]) => archivo === 'OperationManager' && n === nivel && String(msg).includes(texto)
        );

        try {
            expect(() => otra.initHistory()).not.toThrow();
            expect(suyas('warn', 'historial solo en memoria')).toHaveLength(1);
            expect(otra._pendingHistoryFile).toBe(HISTORY_PATH);

            otra.addHistory(registro('op-1'));
            expect(otra.getHistory().map((r) => r.operationId)).toEqual(['op-viejo', 'op-1']);
            expect(leerArchivo().records.map((r) => r.operationId)).toEqual(['op-viejo', 'op-1']);
            const recuperado = suyas('info', '[HISTORY] recuperado');
            expect(recuperado).toHaveLength(1);
            expect(recuperado[0][2]).toContain('registros=1');
        } finally {
            otra._reset();
        }
    });
});
