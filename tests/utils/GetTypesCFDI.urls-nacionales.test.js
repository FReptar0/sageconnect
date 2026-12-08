/**
 * Ancla de las URLs nacionales de src/utils/GetTypesCFDI.js (fase 26, plan 26-01, REQ-26-05).
 *
 * Fija, carácter por carácter, la primera URL que pide cada una de las seis consultas nacionales
 * del portal: getTypeI, getTypeE, getCfdisByProvider y getPendingToPayInvoices (las cuatro que
 * pasan por fetchCfdiPages) y getTypeP y getTypeIToSend (las dos que arman su URL a mano). La fase
 * 26 agrega a fetchCfdiPages las consultas de documentos extranjeros; estas seis cadenas tienen
 * que salir idénticas antes y después de ese cambio.
 *
 * F-01, F-02 (GetTypesCFDI.filtro.test.js), P-02 y P-19 (GetTypesCFDI.paginacion.test.js) ya fijan
 * cuatro de estas URLs. Esta suite las junta las seis en un solo lugar y agrega getTypeP y
 * getTypeIToSend, que ninguna otra suite fija y que no pasan por fetchCfdiPages.
 *
 * Las cadenas se midieron sobre el código de hoy (portal.url 'http://test', tenant T1 y
 * getOneMonthAgoString() = '2026-09') y se escribieron tal como salieron: si alguna cambia, la
 * consulta nacional cambió.
 *
 * Prueba negativa (S-6): contra el GetTypesCFDI.js de origin/master estas seis pruebas DEBEN
 * PASAR: son anclas.
 */

const { describe, test, expect, beforeEach, afterEach } = require('@jest/globals');

jest.mock('../../src/config', () => ({
    portal: {
        url: 'http://test',
        tenants: [{ id: 'T1', key: 'k1', secret: 's1', database: 'DB1' }],
        httpTimeoutMs: 30000,
    },
    paths: { logs: '/tmp/logs' },
    database: { user: 'test', password: 'test', server: 'localhost', database: 'TEST' },
    app: { timezone: 'America/Mexico_City' },
    schedule: { stepTimeoutMs: 300000, lockTimeoutMs: 840000, childProcessTimeoutMs: 600000, cronExpression: '*/15 * * * *', operationDelayMs: 5000 },
}));

const mockGet = jest.fn();
jest.mock('../../src/utils/PortalClient', () => ({ get: mockGet }));

const mockLog = jest.fn();
jest.mock('../../src/utils/LogGenerator', () => ({ logGenerator: mockLog }));

const mockRunQuery = jest.fn();
jest.mock('../../src/utils/SQLServerConnection', () => ({ runQuery: mockRunQuery }));

jest.mock('../../src/utils/TimezoneHelper', () => ({ getOneMonthAgoString: () => '2026-09' }));

const GetTypesCFDI = require('../../src/utils/GetTypesCFDI');
const { createPortal, createSageDb } = require('../helpers/getTypesCfdiFakes');

/** Corre los temporizadores falsos (esperas de reintento) hasta que la llamada termina. */
async function settle(p) {
    await jest.runAllTimersAsync();
    return p;
}

/** Las credenciales de la empresa viajan en las cabeceras de la primera petición. */
function expectCredenciales(portal) {
    expect(portal.calls[0].headers.PDPTenantKey).toBe('k1');
    expect(portal.calls[0].headers.PDPTenantSecret).toBe('s1');
}

describe('GetTypesCFDI — las seis URLs nacionales no cambian (fase 26, 26-01, REQ-26-05)', () => {
    beforeEach(() => {
        jest.resetAllMocks();
        jest.useFakeTimers({ now: new Date('2026-10-08T12:00:00Z'), doNotFake: ['nextTick', 'queueMicrotask'] });
        jest.spyOn(console, 'log').mockImplementation(() => {});
        jest.spyOn(console, 'warn').mockImplementation(() => {});
        jest.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => {
        // Primero restaurar los espías: si se restaurara uno de setTimeout después de
        // useRealTimers, reinstalaría el setTimeout falso en el global.
        jest.restoreAllMocks();
        jest.useRealTimers();
    });

    test('U-01 getTypeI conserva su URL', async () => {
        const portal = createPortal({ items: [] });
        const db = createSageDb({ rfcs: ['AAA010101AAA'] });
        mockGet.mockImplementation(portal.get);
        mockRunQuery.mockImplementation(db.runQuery);

        await settle(GetTypesCFDI.getTypeI(0));

        expect(portal.calls[0].url).toBe('http://test/api/1.0/extern/tenants/T1/cfdis?documentTypes=CFDI&offset=0&pageSize=200&cfdiType=INVOICE&stage=PENDING_TO_PAY&from=2026-09-01&hideValidations=true');
        expectCredenciales(portal);
    });

    test('U-02 getTypeE conserva su URL', async () => {
        const portal = createPortal({ items: [] });
        const db = createSageDb({ rfcs: ['AAA010101AAA'] });
        mockGet.mockImplementation(portal.get);
        mockRunQuery.mockImplementation(db.runQuery);

        await settle(GetTypesCFDI.getTypeE(0));

        expect(portal.calls[0].url).toBe('http://test/api/1.0/extern/tenants/T1/cfdis?documentTypes=CFDI&offset=0&pageSize=200&cfdiType=CREDIT_NOTE&from=2026-09-01&hideValidations=true');
        expectCredenciales(portal);
    });

    test('U-03 getCfdisByProvider conserva su URL', async () => {
        const portal = createPortal({ items: [] });
        mockGet.mockImplementation(portal.get);

        await settle(GetTypesCFDI.getCfdisByProvider(0, 'PROV1'));

        expect(portal.calls[0].url).toBe('http://test/api/1.0/extern/tenants/T1/cfdis?documentTypes=CFDI&offset=0&pageSize=200&cfdiType=INVOICE&stage=PENDING_TO_PAY&from=2026-09-01&providerId=PROV1&hideValidations=true');
        expectCredenciales(portal);
    });

    test('U-04 getPendingToPayInvoices conserva su URL', async () => {
        const portal = createPortal({ items: [] });
        mockGet.mockImplementation(portal.get);

        await settle(GetTypesCFDI.getPendingToPayInvoices(0, { from: '2026-08-01', to: '2026-08-31' }));

        expect(portal.calls[0].url).toBe('http://test/api/1.0/extern/tenants/T1/cfdis?documentTypes=CFDI&offset=0&pageSize=200&cfdiType=INVOICE&stage=PENDING_TO_PAY&from=2026-08-01&to=2026-08-31');
        expectCredenciales(portal);
    });

    test('U-05 getTypeP conserva su URL, armada a mano', async () => {
        const portal = createPortal({ items: [] });
        mockGet.mockImplementation(portal.get);

        await settle(GetTypesCFDI.getTypeP(0));

        expect(portal.calls[0].url).toBe('http://test/api/1.0/extern/tenants/T1/cfdis?from=2026-09-01&documentTypes=CFDI&offset=0&pageSize=0&cfdiType=PAYMENT_CFDI');
        expectCredenciales(portal);
    });

    test('U-06 getTypeIToSend conserva su URL, armada a mano', async () => {
        const portal = createPortal({ items: [] });
        mockGet.mockImplementation(portal.get);

        await settle(GetTypesCFDI.getTypeIToSend(0));

        expect(portal.calls[0].url).toBe('http://test/api/1.0/extern/tenants/T1/cfdis?from=2026-09-01&documentTypes=CFDI&offset=0&pageSize=0&cfdiType=INVOICE&status=TO_SEND');
        expectCredenciales(portal);
    });
});
