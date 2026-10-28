const { describe, test, expect, beforeEach, afterEach } = require('@jest/globals');

/**
 * Tests for src/services/OperationManager.js
 *
 * OperationManager is a singleton concurrency controller providing:
 * - Per-operation-type locks (prevents concurrent same-type execution)
 * - Global background-cycle lock (blocks ALL manual triggers)
 * - EventEmitter progress events (for SSE streaming)
 * - Bounded execution history (7 días después de initHistory(), tope de 2,000)
 */

// Mock config.js to avoid .env validation / process.exit
jest.mock('../../src/config', () => ({
    database: { user: 'test', password: 'test', server: 'localhost', database: 'TEST' },
    paths: { logs: '/tmp/logs' },
    schedule: { lockTimeoutMs: 1000 }, // Phase 18: required by acquireLock auto-release timer
}));

// Mock LogGenerator to prevent file I/O
jest.mock('../../src/utils/LogGenerator', () => ({
    logGenerator: jest.fn(),
    getLogger: jest.fn(() => ({
        info: jest.fn(),
        warn: jest.fn(),
        error: jest.fn(),
        debug: jest.fn(),
    })),
}));

const operationManager = require('../../src/services/OperationManager');

// ============================================================
// Reset singleton state between tests
// ============================================================
beforeEach(() => {
    operationManager._reset();
});

// ============================================================
// 1. Lock Acquisition
// ============================================================
describe('OperationManager - Lock Acquisition', () => {
    test('acquireLock returns true when no lock held for that operation type', () => {
        const result = operationManager.acquireLock('payment-reconciliation', 'op-1');
        expect(result).toBe(true);
    });

    test('acquireLock returns false when same operation type already locked', () => {
        operationManager.acquireLock('payment-reconciliation', 'op-1');
        const result = operationManager.acquireLock('payment-reconciliation', 'op-2');
        expect(result).toBe(false);
    });

    test('acquireLock returns true for different operation type even when another is locked', () => {
        operationManager.acquireLock('payment-reconciliation', 'op-1');
        const result = operationManager.acquireLock('po-upload', 'op-3');
        expect(result).toBe(true);
    });

    test('acquireLock returns false for any type when background-cycle lock is held', () => {
        operationManager.acquireLock('background-cycle', 'bg-1');
        const result = operationManager.acquireLock('po-upload', 'op-4');
        expect(result).toBe(false);
    });

    test('acquireLock allows background-cycle to be acquired when background-cycle is already locked', () => {
        // background-cycle should still fail if already held (same type)
        operationManager.acquireLock('background-cycle', 'bg-1');
        const result = operationManager.acquireLock('background-cycle', 'bg-2');
        expect(result).toBe(false);
    });
});

// ============================================================
// 2. Lock Release
// ============================================================
describe('OperationManager - Lock Release', () => {
    test('releaseLock frees the lock so subsequent acquireLock returns true', () => {
        operationManager.acquireLock('payment-reconciliation', 'op-1');
        operationManager.releaseLock('payment-reconciliation');
        const result = operationManager.acquireLock('payment-reconciliation', 'op-5');
        expect(result).toBe(true);
    });

    test('releaseLock for background-cycle unblocks other operation types', () => {
        operationManager.acquireLock('background-cycle', 'bg-1');
        operationManager.releaseLock('background-cycle');
        const result = operationManager.acquireLock('po-upload', 'op-6');
        expect(result).toBe(true);
    });
});

// ============================================================
// 3. isLocked
// ============================================================
describe('OperationManager - isLocked', () => {
    test('isLocked returns true when operation type is locked', () => {
        operationManager.acquireLock('payment-reconciliation', 'op-1');
        expect(operationManager.isLocked('payment-reconciliation')).toBe(true);
    });

    test('isLocked returns true for any type when background-cycle is locked', () => {
        operationManager.acquireLock('background-cycle', 'bg-1');
        expect(operationManager.isLocked('po-upload')).toBe(true);
    });

    test('isLocked returns false when no locks held', () => {
        expect(operationManager.isLocked('payment-reconciliation')).toBe(false);
    });
});

// ============================================================
// 4. getRunningOperations
// ============================================================
describe('OperationManager - getRunningOperations', () => {
    test('getRunningOperations returns object with currently locked operation types', () => {
        operationManager.acquireLock('payment-reconciliation', 'op-1');
        operationManager.acquireLock('po-upload', 'op-2');

        const running = operationManager.getRunningOperations();
        expect(running).toHaveProperty('payment-reconciliation');
        expect(running['payment-reconciliation']).toHaveProperty('operationId', 'op-1');
        expect(running['payment-reconciliation']).toHaveProperty('startedAt');
        expect(running).toHaveProperty('po-upload');
        expect(running['po-upload']).toHaveProperty('operationId', 'op-2');
    });

    test('getRunningOperations returns empty object when no locks', () => {
        const running = operationManager.getRunningOperations();
        expect(running).toEqual({});
    });

    test('getRunningOperations strips timeoutHandle from each slot (private to OperationManager)', () => {
        operationManager.acquireLock('background-cycle', 'op-1');
        const running = operationManager.getRunningOperations();
        expect(running['background-cycle']).not.toHaveProperty('timeoutHandle');
        expect(running['background-cycle']).toHaveProperty('operationId', 'op-1');
        expect(running['background-cycle']).toHaveProperty('startedAt');
        expect(running['background-cycle']).toHaveProperty('stepProgress');
    });

    test('getRunningOperations output is JSON-serializable (regression: timeoutHandle is a Timer with circular refs)', () => {
        // Repro for the Phase 18 bug where /api/operations/status returned 500
        // "Converting circular structure to JSON" once acquireLock started arming
        // a real setTimeout. The Timer object has internal _idlePrev / _idleNext
        // back-references through TimersList that break JSON.stringify.
        operationManager.acquireLock('background-cycle', 'op-circular');
        operationManager.startStep('background-cycle', 'downloadCFDI', 'capstone');
        const running = operationManager.getRunningOperations();
        expect(() => JSON.stringify(running)).not.toThrow();
        const parsed = JSON.parse(JSON.stringify(running));
        expect(parsed['background-cycle'].operationId).toBe('op-circular');
        expect(parsed['background-cycle'].stepProgress).toHaveLength(1);
        expect(parsed['background-cycle'].stepProgress[0].step).toBe('downloadCFDI');
    });
});

// ============================================================
// 5. Progress Events (EventEmitter)
// ============================================================
describe('OperationManager - Progress Events', () => {
    test('emitProgress emits event on progress:{operationId} channel', (done) => {
        const event = {
            type: 'progress',
            operation: 'bg',
            tenant: 'T1',
            step: 'buildProviders',
            message: 'test',
            timestamp: new Date().toISOString(),
        };

        operationManager.on('progress:op-1', (received) => {
            expect(received).toEqual(event);
            done();
        });

        operationManager.emitProgress('op-1', event);
    });

    test('subscriber receives emitted progress event with correct shape', (done) => {
        const event = {
            type: 'progress',
            operation: 'payment-reconciliation',
            tenant: 'T2',
            step: 'reconcile',
            message: 'Processing batch 1',
            timestamp: '2026-03-24T00:00:00Z',
        };

        operationManager.on('progress:op-99', (received) => {
            expect(received).toHaveProperty('type', 'progress');
            expect(received).toHaveProperty('operation', 'payment-reconciliation');
            expect(received).toHaveProperty('tenant', 'T2');
            expect(received).toHaveProperty('step', 'reconcile');
            expect(received).toHaveProperty('message');
            expect(received).toHaveProperty('timestamp');
            done();
        });

        operationManager.emitProgress('op-99', event);
    });
});

// ============================================================
// 6. Execution History (Ring Buffer)
// ============================================================
describe('OperationManager - Execution History', () => {
    test('addHistory pushes record to history', () => {
        operationManager.addHistory({
            taskId: 't-1',
            operationId: 'op-1',
            startedAt: '2026-03-24T00:00:00Z',
            finishedAt: '2026-03-24T00:01:00Z',
            success: true,
            errors: [],
            summary: 'OK',
        });

        const history = operationManager.getHistory();
        expect(history).toHaveLength(1);
        expect(history[0]).toHaveProperty('taskId', 't-1');
    });

    test('getHistory returns all entries', () => {
        for (let i = 0; i < 5; i++) {
            operationManager.addHistory({
                taskId: `t-${i}`,
                operationId: `op-${i}`,
                startedAt: new Date(Date.now() - (5 - i) * 60000).toISOString(),
                finishedAt: new Date(Date.now() - (5 - i) * 60000 + 30000).toISOString(),
                success: true,
                errors: [],
                summary: `Task ${i}`,
            });
        }

        const history = operationManager.getHistory();
        expect(history).toHaveLength(5);
    });

    test('history keeps the newest 2000 entries after 2001 pushes (hard cap, D-12)', () => {
        for (let i = 0; i < 2001; i++) {
            operationManager.addHistory({
                taskId: `t-${i}`,
                operationId: `op-${i}`,
                startedAt: new Date().toISOString(),
                finishedAt: new Date().toISOString(),
                success: true,
                errors: [],
                summary: `Task ${i}`,
            });
        }

        const history = operationManager.getHistory();
        expect(history).toHaveLength(2000);
        // Oldest entry (t-0) should be evicted
        expect(history[0].taskId).toBe('t-1');
        // Newest entry should be the last one
        expect(history[history.length - 1].taskId).toBe('t-2000');
    });

    test('getHistory(1) returns only entries from last 1 hour', () => {
        // Add one entry from 2 hours ago
        operationManager.addHistory({
            taskId: 't-old',
            operationId: 'op-old',
            startedAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
            finishedAt: new Date(Date.now() - 2 * 60 * 60 * 1000 + 30000).toISOString(),
            success: true,
            errors: [],
            summary: 'Old task',
        });

        // Add one entry from 30 minutes ago
        operationManager.addHistory({
            taskId: 't-recent',
            operationId: 'op-recent',
            startedAt: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
            finishedAt: new Date(Date.now() - 30 * 60 * 1000 + 30000).toISOString(),
            success: true,
            errors: [],
            summary: 'Recent task',
        });

        const history = operationManager.getHistory(1);
        expect(history).toHaveLength(1);
        expect(history[0].taskId).toBe('t-recent');
    });
});

// ============================================================
// 8. Step Progress Tracking (Phase 17)
// ============================================================
describe('OperationManager - Step Progress (Phase 17)', () => {
    test('acquireLock initializes stepProgress as an empty array on the slot', () => {
        operationManager.acquireLock('background-cycle', 'op-sp-1');
        const running = operationManager.getRunningOperations();
        expect(running['background-cycle']).toHaveProperty('stepProgress');
        expect(Array.isArray(running['background-cycle'].stepProgress)).toBe(true);
        expect(running['background-cycle'].stepProgress).toHaveLength(0);
    });

    test('startStep appends an entry with shape { step, tenant, startedAt, finishedAt: null, error: null }', () => {
        operationManager.acquireLock('background-cycle', 'op-sp-2');
        operationManager.startStep('background-cycle', 'downloadCFDI', 'capstone');

        const sp = operationManager.getRunningOperations()['background-cycle'].stepProgress;
        expect(sp).toHaveLength(1);
        expect(sp[0]).toEqual({
            step: 'downloadCFDI',
            tenant: 'capstone',
            startedAt: expect.any(String),
            finishedAt: null,
            error: null,
        });
        // ISO 8601 sanity check
        expect(new Date(sp[0].startedAt).toISOString()).toBe(sp[0].startedAt);
    });

    test('startStep with null tenant stores tenant: null (used for startChildProcess global step)', () => {
        operationManager.acquireLock('background-cycle', 'op-sp-3');
        operationManager.startStep('background-cycle', 'startChildProcess', null);

        const sp = operationManager.getRunningOperations()['background-cycle'].stepProgress;
        expect(sp[0].tenant).toBeNull();
    });

    test('endStep sets finishedAt + error on the last matching open entry', () => {
        operationManager.acquireLock('background-cycle', 'op-sp-4');
        operationManager.startStep('background-cycle', 'downloadCFDI', 'capstone');
        operationManager.endStep('background-cycle', 'downloadCFDI', 'capstone');

        const sp = operationManager.getRunningOperations()['background-cycle'].stepProgress;
        expect(sp[0].finishedAt).not.toBeNull();
        expect(typeof sp[0].finishedAt).toBe('string');
        expect(sp[0].error).toBeNull();
        // finishedAt must be >= startedAt
        expect(new Date(sp[0].finishedAt).getTime()).toBeGreaterThanOrEqual(new Date(sp[0].startedAt).getTime());
    });

    test('endStep records error message when provided', () => {
        operationManager.acquireLock('background-cycle', 'op-sp-5');
        operationManager.startStep('background-cycle', 'downloadCFDI', 'capstone');
        operationManager.endStep('background-cycle', 'downloadCFDI', 'capstone', { error: 'axios timeout after 30s' });

        const sp = operationManager.getRunningOperations()['background-cycle'].stepProgress;
        expect(sp[0].error).toBe('axios timeout after 30s');
        expect(sp[0].finishedAt).not.toBeNull();
    });

    test('endStep is a no-op when lock does not exist (race condition defense)', () => {
        // No acquireLock first — slot is absent
        expect(() => {
            operationManager.endStep('background-cycle', 'downloadCFDI', 'capstone', { error: 'test' });
        }).not.toThrow();
        expect(operationManager.getRunningOperations()).toEqual({});
    });

    test('startStep is a no-op when lock does not exist', () => {
        expect(() => {
            operationManager.startStep('background-cycle', 'downloadCFDI', 'capstone');
        }).not.toThrow();
        expect(operationManager.getRunningOperations()).toEqual({});
    });

    test('releaseLock discards stepProgress entirely (volatile per D-01)', () => {
        operationManager.acquireLock('background-cycle', 'op-sp-6');
        operationManager.startStep('background-cycle', 'downloadCFDI', 'capstone');
        operationManager.endStep('background-cycle', 'downloadCFDI', 'capstone');
        operationManager.releaseLock('background-cycle');

        // Re-acquire and verify stepProgress starts empty (no leak from previous run)
        operationManager.acquireLock('background-cycle', 'op-sp-7');
        const sp = operationManager.getRunningOperations()['background-cycle'].stepProgress;
        expect(sp).toHaveLength(0);
    });
});

// ============================================================
// 9. Config Schedule Section
// ============================================================
// These tests use a separate describe block with jest.resetModules
// to load the REAL config.js (not the mocked version above).
describe('Config - Schedule Section', () => {
    let originalEnv;

    beforeEach(() => {
        originalEnv = { ...process.env };
        setRequiredEnv();
    });

    afterEach(() => {
        process.env = originalEnv;
        jest.restoreAllMocks();
    });

    function setRequiredEnv() {
        Object.assign(process.env, {
            DB_USER: 'test', DB_PASSWORD: 'test', SERVER: 'localhost', DATABASE: 'TEST',
            URL: 'https://test.com', TENANT_ID: 't1', API_KEY: 'k1', API_SECRET: 's1',
            DATABASES: 'DB1', EXTERNAL_IDS: 'EXT1',
            DOWNLOADS_PATH: '/tmp', PROVIDERS_PATH: '/tmp', LOG_PATH: '/tmp',
            IMPORT_CFDIS_ROUTE: '/route', ARG: 'TEST', NOMBRE: 'Test', RFC: 'RFC123',
            REGIMEN: '601', TIMEZONE: 'America/Mexico_City',
            DEFAULT_ADDRESS_CITY: 'City', DEFAULT_ADDRESS_COUNTRY: 'MX',
            DEFAULT_ADDRESS_IDENTIFIER: 'ID', DEFAULT_ADDRESS_MUNICIPALITY: 'Mun',
            DEFAULT_ADDRESS_STATE: 'State', DEFAULT_ADDRESS_STREET: 'Street',
            DEFAULT_ADDRESS_ZIP: '12345', ADDRESS_IDENTIFIERS_SKIP: 'A,B',
        });
    }

    function loadRealConfig() {
        let config;
        jest.isolateModules(() => {
            // Override the top-level mock for this isolated load
            jest.mock('dotenv', () => ({ config: jest.fn() }));
            // Unmock config so we get the real module
            jest.unmock('../../src/config');
            config = require('../../src/config');
        });
        return config;
    }

    test('config.schedule.cronExpression defaults to "*/15 * * * *" when CRON_SCHEDULE not set', () => {
        delete process.env.CRON_SCHEDULE;
        const config = loadRealConfig();
        expect(config.schedule).toBeDefined();
        expect(config.schedule.cronExpression).toBe('*/15 * * * *');
    });

    test('config.schedule.operationDelayMs defaults to 5000 when OPERATION_DELAY_MS not set', () => {
        delete process.env.OPERATION_DELAY_MS;
        const config = loadRealConfig();
        expect(config.schedule.operationDelayMs).toBe(5000);
    });

    test('config.schedule.operationDelayMs parses string env var to integer', () => {
        process.env.OPERATION_DELAY_MS = '10000';
        const config = loadRealConfig();
        expect(config.schedule.operationDelayMs).toBe(10000);
        expect(typeof config.schedule.operationDelayMs).toBe('number');
    });

    test('config.schedule.cronExpression reads from CRON_SCHEDULE env var', () => {
        process.env.CRON_SCHEDULE = '0 * * * *';
        const config = loadRealConfig();
        expect(config.schedule.cronExpression).toBe('0 * * * *');
    });
});
