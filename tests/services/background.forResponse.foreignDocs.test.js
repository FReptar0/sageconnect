// tests/services/background.forResponse.foreignDocs.test.js (NUEVO — Fase 26, plan 26-06)
//
// El paso de documentos extranjeros dentro del ciclo de forResponse (REQ-26-02, REQ-26-13, D-05).
// Corre el forResponse real con los ocho controladores simulados y fija:
// - apagado (llave ausente, enabled en false o cualquier valor que no sea exactamente true): el paso
//   no se llama, queda UNA sola línea [EXTRANJEROS-SKIP] por ejecución en ForeignDocs, no una por
//   empresa (M-9), y el ciclo nacional sigue con sus siete pasos y sus siete esperas por empresa;
// - encendido: el paso corre una vez por empresa, después de downloadCFDI y antes de checkPayments,
//   y el panel lo ve como el tercero de ocho pasos;
// - si el paso lanza o se le acaba el tiempo, deja su línea y checkPayments y los siguientes corren
//   igual en esa empresa: su catch no relanza, a diferencia de los otros siete pasos
//   (26-PATTERNS.md, Resumen 1);
// - el bloque no lee el reloj: getCurrentDate va una vez por ejecución, encendido o apagado (M-7).
//
// Dobles calcados de tests/integration/daily-summary-dispatch.test.js: la config se fija en cada
// carga con jest.resetModules() + isolateModules + doMock, los pasos de empresa resuelven de
// inmediato y el reloj de la ejecución es un doble contado. La config no trae dailySummary, así que
// el bloque del resumen no corre, y los dos avisos de correo van apagados.
//
// Prueba negativa (S-6), corriendo esta suite contra el background.js de origin/master:
//   DEBEN FALLAR B-04 a B-06: el paso no existe, así que no se llama, no aparece en el panel y no
//   deja sus líneas [ERROR] ni [TIMEOUT].
//   B-01 a B-03 fallan porque no existe la línea [EXTRANJEROS-SKIP].
//   B-07 y B-08 fallan en su mitad encendida: B-07 exige que el bloque haya corrido, para que su
//   cuenta del reloj no pase sin mirar nada, y B-08 espera la octava espera entre pasos.

const mockLogGenerator = jest.fn();
const mockRunQuery = jest.fn();
const mockSendOperatorReport = jest.fn();
const mockSendMail = jest.fn();
const mockSendAdminAlert = jest.fn();
const mockBuildProviders = jest.fn();
const mockDownloadCFDI = jest.fn();
const mockDownloadForeignDocs = jest.fn();
const mockCheckPayments = jest.fn();
const mockUploadPayments = jest.fn();
const mockCreatePOs = jest.fn();
const mockProcessChanges = jest.fn();
const mockClosePOs = jest.fn();
const mockGetCurrentDate = jest.fn(() => new Date(2026, 11, 8, 10, 15));

jest.mock('../../src/config', () => mockConfig);
jest.mock('../../src/utils/LogGenerator', () => ({ logGenerator: mockLogGenerator }));
jest.mock('../../src/utils/SQLServerConnection', () => ({ runQuery: mockRunQuery }));
jest.mock('../../src/utils/EmailSender', () => ({
    sendMail: mockSendMail,
    sendOperatorReport: mockSendOperatorReport,
}));
jest.mock('../../src/utils/AdminEmailSender', () => ({
    sendAdminAlert: mockSendAdminAlert,
    findLastOpenStep: jest.fn(),
}));
jest.mock('../../src/controller/Providers_Downloader', () => ({ buildProvidersXML: mockBuildProviders }));
jest.mock('../../src/controller/CFDI_Downloader', () => ({ downloadCFDI: mockDownloadCFDI }));
jest.mock('../../src/controller/ForeignDocs_Downloader', () => ({ downloadForeignDocs: mockDownloadForeignDocs }));
jest.mock('../../src/controller/SagePaymentController', () => ({ checkPayments: mockCheckPayments }));
jest.mock('../../src/controller/PortalPaymentController', () => ({ uploadPayments: mockUploadPayments }));
jest.mock('../../src/controller/PortalOC_Creator', () => ({ createPurchaseOrders: mockCreatePOs }));
jest.mock('../../src/controller/PortalOC_Closer', () => ({ closePurchaseOrders: mockClosePOs }));
jest.mock('../../src/controller/PortalOC_LifecycleManager', () => ({ processOrderChanges: mockProcessChanges }));
jest.mock('node-notifier', () => ({ notify: jest.fn() }));
jest.mock('child_process', () => ({ spawn: jest.fn(), exec: jest.fn() }));
jest.mock('../../src/utils/TimezoneHelper', () => ({ getCurrentDate: mockGetCurrentDate }));

const fs = require('fs');
const path = require('path');
const os = require('os');
const { describe, test, expect, beforeEach, afterEach, afterAll } = require('@jest/globals');

const TENANT_IDS = ['T1', 'T2'];
const TENANT_DBS = ['COPDAT', 'EMPRESA2'];
const FOREIGN_ON = { enabled: true, startDate: '2026-12-01' };
const OPERATION_ID = 'op-26-06';
const SKIP_LINE = ['ForeignDocs', 'info', '[EXTRANJEROS-SKIP] reason=enabled-false'];

// Ninguna ruta se crea: el ciclo no escribe nada con estos dobles. Se borra al final por si acaso.
const tmpRoot = path.join(os.tmpdir(), `sageconnect-foreign-docs-cycle-${process.pid}`);

// La config base no trae la llave foreignDocs (B-01). Ningún caso la modifica: los que necesitan
// otra cargan forResponse con una copia.
const mockConfig = {
    schedule: {
        cronExpression: '*/15 * * * *',
        operationDelayMs: 0,
        lockTimeoutMs: 14 * 60 * 1000,
        childProcessTimeoutMs: 600000,
        stepTimeoutMs: 60000,
    },
    portal: {
        url: 'http://test',
        tenants: [
            { id: TENANT_IDS[0], database: TENANT_DBS[0] },
            { id: TENANT_IDS[1], database: TENANT_DBS[1] },
        ],
        httpTimeoutMs: 30000,
    },
    app: { importRoute: 'fake', arg: 'arg', timezone: 'America/Mexico_City', company: 'TestCo', rfc: '', regimen: '' },
    database: { user: 'test', password: 'test', server: 'localhost', database: 'TEST' },
    paths: { logs: tmpRoot, downloads: path.join(tmpRoot, 'dl'), providers: path.join(tmpRoot, 'p') },
    security: { apiKey: 'test-key' },
    retry: { scope: 'last_n_days', lookbackDays: 30, interval: { payment: 30, po: 240 } },
    eom: { notificationHour: 18, notificationEnabled: false },
    notifications: {
        poAlert: { enabled: false },
        paymentReport: { enabled: false, hour: 18, lookbackDays: 365 },
        mailTimeoutMs: 30000,
    },
};

// Los siete pasos nacionales de empresa, en el orden en que forResponse los corre.
const STEPS = [
    ['buildProviders', mockBuildProviders],
    ['downloadCFDI', mockDownloadCFDI],
    ['checkPayments', mockCheckPayments],
    ['uploadPayments', mockUploadPayments],
    ['createPurchaseOrders', mockCreatePOs],
    ['processOrderChanges', mockProcessChanges],
    ['closePurchaseOrders', mockClosePOs],
];
const NATIONAL = STEPS.map(([name]) => name);
// Encendido, el paso nuevo va tercero: entre downloadCFDI y checkPayments.
const WITH_FOREIGN = [...NATIONAL.slice(0, 2), 'downloadForeignDocs', ...NATIONAL.slice(2)];

const CONFIG_MODULE = '../../src/config';

// La config con la llave foreignDocs del caso (con undefined la llave no existe) y, si hace falta,
// otros valores en schedule.
function withForeignDocs(foreignDocs, schedule = {}) {
    const config = { ...mockConfig, schedule: { ...mockConfig.schedule, ...schedule } };
    if (foreignDocs !== undefined) {
        config.foreignDocs = foreignDocs;
    }
    return config;
}

// Carga un forResponse nuevo con la config del caso. jest.resetModules() va antes del bloque
// aislado porque en Jest 29.7 isolateModules reutiliza los dobles ya instanciados afuera (hallazgo
// del plan 20.7-06), y cada carga vuelve a fijar la config porque jest.doMock deja su fábrica
// registrada para el resto del archivo.
function loadForResponse(config = mockConfig) {
    let forResponse;
    jest.resetModules();
    jest.isolateModules(() => {
        jest.doMock(CONFIG_MODULE, () => config);
        ({ forResponse } = require('../../src/background'));
    });
    return forResponse;
}

// Corre una ejecución sin dejar vencer ningún paso: avanza el reloj falso de 10 en 10 ms con
// advanceTimersByTimeAsync, que entre avance y avance deja correr las promesas, hasta que
// forResponse termine. El tope de 500 vueltas son 5 s simulados, muy por debajo de los 60 000 ms
// de stepTimeoutMs.
async function settle(promise) {
    let done = false;
    promise.then(() => { done = true; }, () => { done = true; });
    for (let turn = 0; turn < 500 && !done; turn++) {
        await jest.advanceTimersByTimeAsync(10);
    }
    if (!done) {
        throw new Error('forResponse no terminó en 500 vueltas de 10 ms');
    }
    return promise;
}

async function runWithEmitter(config) {
    const emitter = { startStep: jest.fn(), endStep: jest.fn(), emitProgress: jest.fn() };
    const forResponse = loadForResponse(config);
    await expect(settle(forResponse({ operationId: OPERATION_ID, emitter }))).resolves.toBeUndefined();
    return emitter;
}

const callsTo = (file) => mockLogGenerator.mock.calls.filter(([name]) => name === file);
const messagesOf = (file) => callsTo(file).map(([, , message]) => message);
const timeoutLines = () => mockLogGenerator.mock.calls
    .filter(([, , message]) => String(message).includes('[TIMEOUT]'));
const tenantErrorLines = () => mockLogGenerator.mock.calls
    .filter(([, , message]) => String(message).includes('[ERROR] Error procesando el índice'));
const foreignErrorLines = () => callsTo('ForResponse')
    .filter(([, , message]) => String(message).startsWith('[ERROR] downloadForeignDocs'));
const startsFor = (names) => TENANT_IDS.flatMap((tenant) => names.map((name) => ['background-cycle', name, tenant]));
const foreignEndSteps = (emitter) => emitter.endStep.mock.calls.filter(([, step]) => step === 'downloadForeignDocs');

// Cada paso nacional corrió una vez por empresa, con el índice de la empresa.
function expectStepsRanOncePerTenant() {
    for (const [, step] of STEPS) {
        expect(step.mock.calls).toEqual([[0], [1]]);
    }
}

describe('forResponse con el paso de documentos extranjeros (Fase 26: REQ-26-02, D-05, M-7, M-9)', () => {
    beforeEach(() => {
        jest.useFakeTimers();
        mockLogGenerator.mockReset();
        mockRunQuery.mockReset();
        mockSendOperatorReport.mockReset();
        mockSendMail.mockReset();
        mockSendAdminAlert.mockReset();
        mockGetCurrentDate.mockClear();
        for (const [, step] of STEPS) {
            step.mockReset();
            step.mockResolvedValue(undefined);
        }
        // Resuelve con un resumen, como el controlador real; el ciclo lo ignora.
        mockDownloadForeignDocs.mockReset();
        mockDownloadForeignDocs.mockImplementation(async (index) => ({
            tenant: TENANT_IDS[index], corte: 'completo', cuenta: {}, documentos: [],
        }));
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    afterAll(() => {
        fs.rmSync(tmpRoot, { recursive: true, force: true });
    });

    test.each([
        ['B-01', 'sin la llave foreignDocs', undefined],
        ['B-02', 'con enabled en false', { enabled: false, startDate: null }],
        ['B-03', "con enabled en 'true' (texto, no booleano)", { enabled: 'true', startDate: '2026-12-01' }],
    ])('%s apagado %s: no se llama, deja una sola línea [EXTRANJEROS-SKIP] por ejecución y el ciclo nacional sigue igual', async (_id, _caso, foreignDocs) => {
        const emitter = await runWithEmitter(withForeignDocs(foreignDocs));

        expect(mockDownloadForeignDocs).not.toHaveBeenCalled();
        // Una sola línea en ForeignDocs con dos empresas: se decide una vez por ejecución (M-9).
        expect(callsTo('ForeignDocs')).toEqual([SKIP_LINE]);
        // Y se decide antes del recorrido de empresas.
        const skipIndex = mockLogGenerator.mock.calls.findIndex(([file]) => file === 'ForeignDocs');
        expect(mockLogGenerator.mock.invocationCallOrder[skipIndex])
            .toBeLessThan(mockBuildProviders.mock.invocationCallOrder[0]);
        expectStepsRanOncePerTenant();
        expect(emitter.startStep.mock.calls).toEqual(startsFor(NATIONAL));
        expect(emitter.endStep).toHaveBeenCalledTimes(NATIONAL.length * TENANT_IDS.length);
        expect(JSON.stringify(emitter.emitProgress.mock.calls)).not.toContain('downloadForeignDocs');
        expect(messagesOf('ForResponse').join('\n')).not.toContain('downloadForeignDocs');
        expect(timeoutLines()).toEqual([]);
        expect(tenantErrorLines()).toEqual([]);
    });

    test('B-04 encendido: corre una vez por empresa, entre downloadCFDI y checkPayments, y es el tercero de ocho pasos en el panel', async () => {
        const emitter = await runWithEmitter(withForeignDocs(FOREIGN_ON));

        expect(mockDownloadForeignDocs.mock.calls).toEqual([[0], [1]]);
        expectStepsRanOncePerTenant();
        for (const i of [0, 1]) {
            const cfdi = mockDownloadCFDI.mock.invocationCallOrder[i];
            const foreign = mockDownloadForeignDocs.mock.invocationCallOrder[i];
            const payments = mockCheckPayments.mock.invocationCallOrder[i];
            expect(cfdi).toBeLessThan(foreign);
            expect(foreign).toBeLessThan(payments);
        }
        expect(emitter.startStep.mock.calls).toEqual(startsFor(WITH_FOREIGN));
        expect(emitter.endStep).toHaveBeenCalledTimes(WITH_FOREIGN.length * TENANT_IDS.length);
        expect(foreignEndSteps(emitter)).toEqual([
            ['background-cycle', 'downloadForeignDocs', 'T1', { error: null }],
            ['background-cycle', 'downloadForeignDocs', 'T2', { error: null }],
        ]);
        const progress = emitter.emitProgress.mock.calls.filter(([, event]) => event.step === 'downloadForeignDocs');
        expect(progress).toEqual(TENANT_IDS.map((tenant, i) => [OPERATION_ID, {
            type: 'progress',
            operation: 'background-cycle',
            tenant,
            step: 'downloadForeignDocs',
            message: `Iniciando downloadForeignDocs para tenant ${i}`,
            timestamp: expect.any(String),
        }]));
        expect(messagesOf('ForResponse')).toEqual(expect.arrayContaining([
            '[START] Iniciando downloadForeignDocs para el índice 0',
            '[COMPLETE] downloadForeignDocs completado para el índice 0',
            '[START] Iniciando downloadForeignDocs para el índice 1',
            '[COMPLETE] downloadForeignDocs completado para el índice 1',
        ]));
        // Encendido no hay línea de omitido, ni en ForeignDocs ni en ningún otro archivo.
        expect(callsTo('ForeignDocs')).toEqual([]);
        expect(JSON.stringify(mockLogGenerator.mock.calls)).not.toContain('EXTRANJEROS-SKIP');
        expect(foreignErrorLines()).toEqual([]);
        expect(timeoutLines()).toEqual([]);
        expect(tenantErrorLines()).toEqual([]);
    });

    test('B-05 encendido y el paso rechaza: deja su [ERROR] y su endStep, y checkPayments y los siguientes corren igual en las dos empresas', async () => {
        mockDownloadForeignDocs.mockRejectedValue(new Error('portal caído'));
        const emitter = await runWithEmitter(withForeignDocs(FOREIGN_ON));

        expect(mockDownloadForeignDocs.mock.calls).toEqual([[0], [1]]);
        // checkPayments, uploadPayments, createPurchaseOrders, processOrderChanges y
        // closePurchaseOrders corrieron en las dos empresas, igual que los dos de antes.
        expectStepsRanOncePerTenant();
        expect(foreignErrorLines()).toEqual([
            ['ForResponse', 'error', '[ERROR] downloadForeignDocs falló para el índice 0: portal caído'],
            ['ForResponse', 'error', '[ERROR] downloadForeignDocs falló para el índice 1: portal caído'],
        ]);
        expect(foreignEndSteps(emitter)).toEqual([
            ['background-cycle', 'downloadForeignDocs', 'T1', { error: 'portal caído' }],
            ['background-cycle', 'downloadForeignDocs', 'T2', { error: 'portal caído' }],
        ]);
        expect(emitter.startStep.mock.calls).toEqual(startsFor(WITH_FOREIGN));
        // El catch de empresa no vio nada: el paso no relanzó.
        expect(tenantErrorLines()).toEqual([]);
        expect(emitter.emitProgress.mock.calls.filter(([, event]) => event.type === 'error')).toEqual([]);
        expect(messagesOf('ForResponse')).toEqual(expect.arrayContaining([
            '[TENANT-COMPLETE] Todos los procesos completados para el tenant índice 0',
            '[TENANT-COMPLETE] Todos los procesos completados para el tenant índice 1',
        ]));
        // No es un tiempo agotado ni se confunde con el omitido.
        expect(timeoutLines()).toEqual([]);
        expect(callsTo('ForeignDocs')).toEqual([]);
    });

    test('B-06 encendido y el paso nunca resuelve: vence con su línea [TIMEOUT] y checkPayments corre en las dos empresas', async () => {
        mockDownloadForeignDocs.mockImplementation(() => new Promise(() => {}));
        const forResponse = loadForResponse(withForeignDocs(FOREIGN_ON, { stepTimeoutMs: 1000 }));

        let done = false;
        let failure = null;
        forResponse().then(() => { done = true; }, (err) => { done = true; failure = err; });
        // La receta de avances de 1001 ms de daily-summary-dispatch.test.js, con su tope de 100
        // vueltas: cada espera entre pasos consume una vuelta, y el temporizador del paso colgado
        // vence en la vuelta siguiente a la que lo arma. Los pasos nacionales no vencen aunque su
        // temporizador se dispare: su promesa ya está resuelta cuando empieza la carrera.
        for (let turn = 0; turn < 100 && !done; turn++) {
            jest.advanceTimersByTime(1001);
            for (let flush = 0; flush < 4; flush++) {
                await Promise.resolve();
            }
        }

        expect(done).toBe(true);
        expect(failure).toBeNull();
        expect(mockDownloadForeignDocs.mock.calls).toEqual([[0], [1]]);
        expect(mockCheckPayments.mock.calls).toEqual([[0], [1]]);
        expectStepsRanOncePerTenant();
        const timeouts = timeoutLines();
        expect(timeouts).toHaveLength(2);
        expect(timeouts[0][0]).toBe('ForResponse');
        expect(timeouts[0][1]).toBe('error');
        expect(timeouts[0][2]).toMatch(/^\[TIMEOUT\] step=downloadForeignDocs tenant=T1 url=n\/a durationMs=1000 err=Step timeout after 1s — step=downloadForeignDocs tenant=T1$/);
        expect(timeouts[1]).toEqual(['ForResponse', 'error',
            expect.stringMatching(/^\[TIMEOUT\] step=downloadForeignDocs tenant=T2 url=n\/a durationMs=1000 err=Step timeout after 1s — step=downloadForeignDocs tenant=T2$/)]);
        expect(foreignErrorLines()).toEqual([
            ['ForResponse', 'error', '[ERROR] downloadForeignDocs falló para el índice 0: Step timeout after 1s — step=downloadForeignDocs tenant=T1'],
            ['ForResponse', 'error', '[ERROR] downloadForeignDocs falló para el índice 1: Step timeout after 1s — step=downloadForeignDocs tenant=T2'],
        ]);
        expect(tenantErrorLines()).toEqual([]);
    });

    test('B-07 un solo reloj: getCurrentDate va una vez por ejecución, apagado y encendido (M-7)', async () => {
        await runWithEmitter(withForeignDocs(undefined));
        expect(mockGetCurrentDate).toHaveBeenCalledTimes(1);

        await runWithEmitter(withForeignDocs(FOREIGN_ON));
        // El bloque sí corrió en la segunda ejecución; si no, la cuenta no probaría nada.
        expect(mockDownloadForeignDocs.mock.calls).toEqual([[0], [1]]);
        expect(mockGetCurrentDate).toHaveBeenCalledTimes(2);
    });

    test('B-08 esperas entre pasos: siete por empresa apagado, como hoy, y ocho encendido; la nueva va solo en la rama que corre el paso', async () => {
        // Un retraso que ningún otro temporizador del ciclo usa, para contar solo las esperas.
        const DELAY = 7;
        const waitsIn = async (foreignDocs) => {
            const forResponse = loadForResponse(withForeignDocs(foreignDocs, { operationDelayMs: DELAY }));
            const spy = jest.spyOn(global, 'setTimeout');
            try {
                await expect(settle(forResponse())).resolves.toBeUndefined();
                return spy.mock.calls.filter(([, ms]) => ms === DELAY).length;
            } finally {
                spy.mockRestore();
            }
        };

        expect(await waitsIn(undefined)).toBe(NATIONAL.length * TENANT_IDS.length);
        expect(await waitsIn({ enabled: false, startDate: null })).toBe(NATIONAL.length * TENANT_IDS.length);
        expect(await waitsIn(FOREIGN_ON)).toBe(WITH_FOREIGN.length * TENANT_IDS.length);
    });
});
