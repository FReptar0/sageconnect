const { describe, test, expect, afterEach, afterAll } = require('@jest/globals');
const fs = require('fs');
const path = require('path');
const os = require('os');

/**
 * Pruebas de src/utils/HistoryStore.js (fase 25, plan 25-02, casos S-01..S-13).
 *
 * Armado del registro con sus pasos, textos de error sin ids de empresa,
 * poda por 7 días con tope de 2,000, lectura que nunca lanza y escritura
 * atómica del archivo del historial.
 */

// Carpeta propia del proceso, creada dentro de la fábrica del mock (patrón de
// tests/integration/eom-dispatch.test.js); nunca el LOG_PATH real.
jest.mock('../../src/config', () => {
    const nodePath = require('path');
    const nodeOs = require('os');
    const nodeFs = require('fs');
    const dir = nodePath.join(nodeOs.tmpdir(), `sageconnect-historystore-${process.pid}`);
    nodeFs.mkdirSync(dir, { recursive: true });
    return {
        database: { user: 'test', password: 'test', server: 'localhost', database: 'TEST' },
        paths: { logs: dir },
        schedule: { lockTimeoutMs: 60000 },
    };
});

const config = require('../../src/config');
const {
    HISTORY_FILE_NAME,
    HISTORY_FILE_VERSION,
    MAX_ERROR_CHARS,
    MAX_HISTORY_FILE_BYTES,
    SOURCELESS_ERROR_CODES,
    truncateText,
    enrichHistoryRecord,
    pruneHistory,
    capHistory,
    loadHistoryFile,
    saveHistoryFile,
} = require('../../src/utils/HistoryStore');
const { RETENTION_MS, MAX_HISTORY_RECORDS, historyToCsv } = require('../../src/utils/HistoryQuery');
const { TENANTS: FIXTURE_TENANTS, AHORA_FIJO } = require('../helpers/historial-fixture');

const TMP_DIR = config.paths.logs;
const TENANTS = [{ id: 'T1', key: 'k', secret: 's', database: 'COPDAT', externalId: 'e' }];
const DIA_MS = 24 * 60 * 60 * 1000;

function paso(step, tenant, error) {
    return {
        step,
        tenant,
        startedAt: '2026-10-27T17:00:00.000Z',
        finishedAt: '2026-10-27T17:00:05.000Z',
        error: error ?? null,
    };
}

function registro(extra) {
    return {
        taskId: 'background-cycle',
        operationId: 'op-1',
        startedAt: '2026-10-27T17:00:00.000Z',
        finishedAt: '2026-10-27T17:05:00.000Z',
        success: true,
        errors: [],
        summary: 'Completed in 300000ms',
        ...extra,
    };
}

function rutaArchivo(nombre) {
    return path.join(TMP_DIR, nombre || HISTORY_FILE_NAME);
}

afterEach(() => {
    jest.restoreAllMocks();
    for (const nombre of fs.readdirSync(TMP_DIR)) {
        fs.rmSync(path.join(TMP_DIR, nombre), { recursive: true, force: true });
    }
});

afterAll(() => {
    fs.rmSync(TMP_DIR, { recursive: true, force: true });
});

describe('HistoryStore - constantes', () => {
    test('valores exportados', () => {
        expect(HISTORY_FILE_NAME).toBe('historial-ejecuciones.json');
        expect(HISTORY_FILE_VERSION).toBe(1);
        expect(MAX_ERROR_CHARS).toBe(500);
        expect(MAX_HISTORY_FILE_BYTES).toBe(32 * 1024 * 1024);
        expect(SOURCELESS_ERROR_CODES).toEqual(['Timeout', 'ManualForceRelease']);
        expect(Object.isFrozen(SOURCELESS_ERROR_CODES)).toBe(true);
    });

    test('truncateText: null/undefined → null; recorta a 500', () => {
        expect(truncateText(null)).toBeNull();
        expect(truncateText(undefined)).toBeNull();
        expect(truncateText(42)).toBe('42');
        expect(truncateText('x'.repeat(600))).toHaveLength(500);
        expect(truncateText('abcdef', 3)).toBe('abc');
    });
});

describe('HistoryStore - enrichHistoryRecord', () => {
    test('S-01: sin pasos encontrados devuelve una copia nueva idéntica', () => {
        const rec = registro({ errors: ['algo falló'] });
        const out = enrichHistoryRecord(rec, null, TENANTS);
        expect(out).not.toBe(rec);
        expect(out).toEqual(rec);
        expect(out).not.toHaveProperty('steps');
        expect(out).not.toHaveProperty('source');
    });

    test('S-01b: un registro que no es objeto vuelve tal cual', () => {
        expect(enrichHistoryRecord(null, null, TENANTS)).toBeNull();
        expect(enrichHistoryRecord('x', null, TENANTS)).toBe('x');
    });

    test('S-02: paso con error → success false, pasos copiados, errors «paso (base): motivo», source', () => {
        const found = {
            stepProgress: [
                paso('buildProviders', 'T1'),
                paso('downloadCFDI', 'T1', 'timeout of 30000ms exceeded'),
                paso('startChildProcess', null),
            ],
            source: 'cron',
        };
        const out = enrichHistoryRecord(registro(), found, TENANTS);
        expect(out.success).toBe(false);
        expect(out.steps).toHaveLength(3);
        for (const s of out.steps) {
            expect(Object.keys(s).sort()).toEqual(['error', 'finishedAt', 'startedAt', 'step', 'tenant']);
        }
        expect(out.steps[1]).toMatchObject({ step: 'downloadCFDI', tenant: 'T1', error: 'timeout of 30000ms exceeded' });
        expect(out.steps[2].tenant).toBeNull();
        expect(out.errors).toEqual(['downloadCFDI (COPDAT): timeout of 30000ms exceeded']);
        expect(out.source).toBe('cron');
        // Copia: mutar los pasos originales no cambia el registro.
        found.stepProgress[0].error = 'mutado';
        expect(out.steps[0].error).toBeNull();
    });

    test('S-03: el error original idéntico al de un paso no se duplica', () => {
        const found = {
            stepProgress: [paso('startChildProcess', null, 'Child process failed with code 1')],
            source: 'cron',
        };
        const out = enrichHistoryRecord(
            registro({ success: false, errors: ['Child process failed with code 1'] }),
            found,
            TENANTS
        );
        expect(out.errors).toEqual(['startChildProcess: Child process failed with code 1']);
        expect(out.success).toBe(false);
    });

    test.each([['Timeout'], ['ManualForceRelease']])('S-04: errors [%s] → pasos, success false y sin source', (code) => {
        const found = { stepProgress: [paso('buildProviders', 'T1')], source: 'manual' };
        const out = enrichHistoryRecord(registro({ success: false, errors: [code] }), found, TENANTS);
        expect(out.steps).toHaveLength(1);
        expect(out.success).toBe(false);
        expect(out).not.toHaveProperty('source');
        expect(out.errors).toEqual([code]);
    });

    test('S-04b: un código sin origen junto con otro error sí conserva el source', () => {
        const found = { stepProgress: [], source: 'manual' };
        const out = enrichHistoryRecord(registro({ errors: ['Timeout', 'otro'] }), found, TENANTS);
        expect(out.source).toBe('manual');
    });

    test('S-04c: un source que no es manual ni cron no se copia', () => {
        const out = enrichHistoryRecord(registro(), { stepProgress: [], source: 'otro' }, TENANTS);
        expect(out).not.toHaveProperty('source');
    });

    test('S-05: empresa desconocida → «paso: motivo», sin paréntesis ni id', () => {
        const found = { stepProgress: [paso('downloadCFDI', 'T9', 'falló la descarga')], source: 'cron' };
        const out = enrichHistoryRecord(registro(), found, TENANTS);
        expect(out.errors).toEqual(['downloadCFDI: falló la descarga']);
        expect(out.errors[0]).not.toContain('T9');
    });

    test('S-06: errores de más de 500 caracteres se recortan en errors y steps[].error', () => {
        const largo = 'e'.repeat(800);
        const found = { stepProgress: [paso('downloadCFDI', null, largo)], source: 'cron' };
        const out = enrichHistoryRecord(registro({ errors: ['o'.repeat(900)] }), found, TENANTS);
        expect(out.steps[0].error).toHaveLength(500);
        expect(out.errors).toHaveLength(2);
        for (const e of out.errors) expect(e.length).toBeLessThanOrEqual(500);
    });

    test('S-07: un registro con su propia propiedad source la conserva', () => {
        const found = { stepProgress: [], source: 'cron' };
        const out = enrichHistoryRecord(registro({ source: 'manual' }), found, TENANTS);
        expect(out.source).toBe('manual');
    });

    test('S-13: ningún texto guardado ni el CSV llevan el id de empresa', () => {
        const id = FIXTURE_TENANTS[0].id;
        const sentinel = `Step timeout after 5m — step=downloadCFDI tenant=${id}`;
        const found = {
            stepProgress: [{
                step: 'downloadCFDI',
                tenant: id,
                startedAt: new Date(AHORA_FIJO - 60 * 60 * 1000).toISOString(),
                finishedAt: new Date(AHORA_FIJO - 55 * 60 * 1000).toISOString(),
                error: sentinel,
            }],
            source: 'cron',
        };
        const rec = {
            taskId: 'background-cycle',
            operationId: 'op-s13',
            startedAt: new Date(AHORA_FIJO - 60 * 60 * 1000).toISOString(),
            finishedAt: new Date(AHORA_FIJO - 55 * 60 * 1000).toISOString(),
            success: true,
            errors: [],
            failedReason: `x tenant=${id}`,
        };
        const out = enrichHistoryRecord(rec, found, FIXTURE_TENANTS);
        expect(out.steps[0].error).toBe('Step timeout after 5m — step=downloadCFDI tenant=COPDAT');
        expect(out.errors).toEqual(['downloadCFDI (COPDAT): Step timeout after 5m — step=downloadCFDI tenant=COPDAT']);
        expect(out.failedReason).toBe('x tenant=COPDAT');
        // steps[].tenant conserva el id: lo necesita companyOf (la UI nunca lo pinta).
        expect(out.steps[0].tenant).toBe(id);
        const textos = JSON.stringify([out.steps.map((s) => s.error), out.errors, out.failedReason]);
        expect(textos).not.toContain(id);

        const csv = historyToCsv([out], {}, AHORA_FIJO, FIXTURE_TENANTS);
        expect(csv).not.toContain(id);
        expect(csv).toContain('tenant=COPDAT');

        const sinPasos = enrichHistoryRecord(
            { ...rec, errors: [`falló tenant=${id}`] },
            null,
            FIXTURE_TENANTS
        );
        expect(sinPasos.errors).toEqual(['falló tenant=COPDAT']);
        expect(sinPasos.failedReason).toBe('x tenant=COPDAT');
    });
});

describe('HistoryStore - poda y tope', () => {
    test('S-08: pruneHistory descarta inválidos y viejos, y deja los 2,000 más recientes por llegada', () => {
        const now = Date.parse('2026-10-28T12:00:00.000Z');
        const viejo = { taskId: 'viejo', startedAt: new Date(now - RETENTION_MS - 1000).toISOString() };
        const invalido = { taskId: 'invalido', startedAt: 'no-es-fecha' };
        const sinFecha = { taskId: 'sin-fecha' };
        const recientes = [];
        for (let i = 0; i < MAX_HISTORY_RECORDS + 1; i++) {
            recientes.push({ taskId: `t-${i}`, startedAt: new Date(now - 60000).toISOString() });
        }
        const entrada = [viejo, invalido, sinFecha, null, ...recientes];
        const out = pruneHistory(entrada, now);
        expect(out).not.toBe(entrada);
        expect(out).toHaveLength(MAX_HISTORY_RECORDS);
        expect(out[0].taskId).toBe('t-1');
        expect(out[out.length - 1].taskId).toBe(`t-${MAX_HISTORY_RECORDS}`);
        expect(entrada).toHaveLength(MAX_HISTORY_RECORDS + 5);
    });

    test('S-08b: capHistory solo aplica el tope (no mira la edad)', () => {
        const lista = [];
        for (let i = 0; i < MAX_HISTORY_RECORDS + 3; i++) lista.push({ taskId: `t-${i}`, startedAt: '2000-01-01T00:00:00Z' });
        const out = capHistory(lista);
        expect(out).not.toBe(lista);
        expect(out).toHaveLength(MAX_HISTORY_RECORDS);
        expect(out[0].taskId).toBe('t-3');
        expect(capHistory([{ startedAt: 'basura' }])).toHaveLength(1);
        expect(capHistory(null)).toEqual([]);
    });
});

describe('HistoryStore - archivo', () => {
    test('S-09: saveHistoryFile + loadHistoryFile devuelven los mismos registros', () => {
        const now = Date.now();
        const recs = [
            registro({ operationId: 'a', startedAt: new Date(now - 60000).toISOString() }),
            registro({ operationId: 'b', startedAt: new Date(now - 30000).toISOString() }),
        ];
        saveHistoryFile(rutaArchivo(), recs);
        const out = loadHistoryFile(rutaArchivo(), now);
        expect(out).toEqual({ status: 'loaded', records: recs, dropped: 0 });
    });

    test('S-09b: archivo inexistente o ruta que no es cadena → missing', () => {
        expect(loadHistoryFile(rutaArchivo('no-existe.json'), Date.now())).toEqual({ status: 'missing', records: [], dropped: 0 });
        expect(loadHistoryFile(undefined, Date.now())).toEqual({ status: 'missing', records: [], dropped: 0 });
    });

    test('S-09c: texto que no es JSON → unreadable, sin lanzar', () => {
        fs.writeFileSync(rutaArchivo(), 'esto no es json {', 'utf8');
        expect(loadHistoryFile(rutaArchivo(), Date.now())).toEqual({ status: 'unreadable', records: [], dropped: 0 });
    });

    test('S-09d: JSON sin arreglo records → unreadable', () => {
        fs.writeFileSync(rutaArchivo(), JSON.stringify({ version: 1, records: 'nope' }), 'utf8');
        expect(loadHistoryFile(rutaArchivo(), Date.now()).status).toBe('unreadable');
        fs.writeFileSync(rutaArchivo(), 'null', 'utf8');
        expect(loadHistoryFile(rutaArchivo(), Date.now()).status).toBe('unreadable');
    });

    test('S-09e: archivo de más de MAX_HISTORY_FILE_BYTES → too-large sin leer el contenido', () => {
        saveHistoryFile(rutaArchivo(), []);
        const realStat = fs.statSync;
        jest.spyOn(fs, 'statSync').mockImplementation((p, ...rest) => {
            const st = realStat(p, ...rest);
            return { ...st, size: MAX_HISTORY_FILE_BYTES + 1 };
        });
        const readSpy = jest.spyOn(fs, 'readFileSync');
        expect(loadHistoryFile(rutaArchivo(), Date.now())).toEqual({ status: 'too-large', records: [], dropped: 0 });
        expect(readSpy).not.toHaveBeenCalled();
    });

    test('S-09f: un statSync que lanza deja unreadable, sin lanzar', () => {
        saveHistoryFile(rutaArchivo(), []);
        jest.spyOn(fs, 'statSync').mockImplementation(() => { throw new Error('EACCES'); });
        expect(() => loadHistoryFile(rutaArchivo(), Date.now())).not.toThrow();
        expect(loadHistoryFile(rutaArchivo(), Date.now()).status).toBe('unreadable');
    });

    test('S-10: loadHistoryFile poda lo de más de 7 días e informa dropped', () => {
        const now = Date.now();
        const recs = [
            registro({ operationId: 'viejo', startedAt: new Date(now - 8 * DIA_MS).toISOString() }),
            registro({ operationId: 'nuevo', startedAt: new Date(now - DIA_MS).toISOString() }),
        ];
        saveHistoryFile(rutaArchivo(), recs);
        const out = loadHistoryFile(rutaArchivo(), now);
        expect(out.status).toBe('loaded');
        expect(out.dropped).toBe(1);
        expect(out.records.map((r) => r.operationId)).toEqual(['nuevo']);
    });

    test('S-11: saveHistoryFile deja propagar el error de renameSync', () => {
        const err = Object.assign(new Error('EPERM: operation not permitted'), { code: 'EPERM' });
        jest.spyOn(fs, 'renameSync').mockImplementation(() => { throw err; });
        expect(() => saveHistoryFile(rutaArchivo(), [])).toThrow('EPERM');
    });

    test('S-12: el archivo guardado es { version: 1, savedAt, records }', () => {
        const recs = [registro()];
        saveHistoryFile(rutaArchivo(), recs);
        const contenido = JSON.parse(fs.readFileSync(rutaArchivo(), 'utf8'));
        expect(Object.keys(contenido).sort()).toEqual(['records', 'savedAt', 'version']);
        expect(contenido.version).toBe(1);
        expect(Number.isNaN(Date.parse(contenido.savedAt))).toBe(false);
        expect(contenido.records).toEqual(recs);
        expect(fs.existsSync(rutaArchivo() + '.tmp')).toBe(false);
    });
});
