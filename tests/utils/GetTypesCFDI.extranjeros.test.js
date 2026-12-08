/**
 * Tests de los listados de documentos extranjeros de src/utils/GetTypesCFDI.js (fase 26, plan 26-03).
 *
 * Cubre REQ-26-03 (facturas FOREIGN en «Pendiente de pago»), REQ-26-04 (notas de crédito
 * FOREIGN_CREDIT_NOTE sin etapa), D-03 (getForeignInvoices y getForeignCreditNotes pasan por
 * fetchCfdiPages con documentTypes, desde el día 1 del mes anterior, con hideValidations, sin cfdiType,
 * con el presupuesto y la deduplicación de la fase 24, sin el filtro «ya está en Sage» y sin ninguna
 * consulta SQL) y D-33 (createdFrom: con el veredicto CREATEDFROM=no-usar de 26-01-SUMMARY.md no viaja
 * nunca, y el corte por created_at del controlador, 26-05, es la garantía). También fija el contrato que
 * consume 26-05: las dos funciones nunca lanzan; ante un error registran y devuelven [].
 *
 * El modelo del portal vive en tests/helpers/getTypesCfdiFakes.js. Con byDocumentType responde según
 * el documentTypes que se pide, así que X-08 prueba que lo extranjero no se cuela en lo nacional ni al
 * revés. El modelo no aplica stage: ese filtro lo hace el servidor.
 *
 * Los items extranjeros son copias de los documentos reales del sandbox (tests/fixtures/foreign/
 * documentos-foreign.json y notas-foreign.json: id de 24 hexadecimales, uuid '' y sin cfdi) en las
 * que solo cambia el id.
 *
 * Ningún test duerme en tiempo real (D-11 de la fase 24): jest.useFakeTimers y settle(), que corre los
 * temporizadores; el modelo del portal adelanta el reloj con jest.setSystemTime.
 *
 * Prueba negativa (S-6), corriendo esta suite contra el GetTypesCFDI.js de origin/master:
 *   DEBEN FALLAR X-01 a X-11: las funciones no existen.
 */

const fs = require('fs');
const path = require('path');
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

const config = require('../../src/config');
const GetTypesCFDI = require('../../src/utils/GetTypesCFDI');
const {
    makeItems,
    createPortal,
    createSageDb,
    logLines,
    PAGINACION_LINE
} = require('../helpers/getTypesCfdiFakes');

const R1 = 'AAA010101AAA';

/** Items de un fixture del sandbox, leídos de nuevo en cada llamada (cada prueba tiene su copia). */
function leerItems(nombre) {
    return JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'foreign', nombre), 'utf8')).items;
}

/** EXT004, la factura extranjera del sandbox que está en «Pendiente de pago». */
const FACTURA_BASE = leerItems('documentos-foreign.json').find(d => d.metadata.status === 'PENDING_PAYMENT');

/** NCEXT001, la nota de crédito extranjera del sandbox. */
const NOTA_BASE = leerItems('notas-foreign.json')[0];

/** Copia del documento base con otro id de 24 hexadecimales, como los del portal. */
function extranjero(base, n) {
    const item = JSON.parse(JSON.stringify(base));
    item.id = 'fe' + n.toString(16).padStart(22, '0');
    return item;
}

/** Documentos start..start+count-1 (start = 1 por defecto) copiados del mismo base. */
function extranjeros(base, count, start = 1) {
    const out = [];
    for (let i = 0; i < count; i++) out.push(extranjero(base, start + i));
    return out;
}

// URLs escritas con el veredicto CREATEDFROM=no-usar de 26-01-SUMMARY.md: createdFrom no viaja aunque
// la llamada traiga una fecha de corte válida. Con CREATEDFROM=usar irían con &createdFrom=2027-01-25
// entre from y hideValidations (D-33: al final de los filtros).
const BASE_URL = 'http://test/api/1.0/extern/tenants/T1/cfdis';
const urlFacturas = (offset) => BASE_URL + '?documentTypes=FOREIGN&offset=' + offset +
    '&pageSize=200&stage=PENDING_TO_PAY&from=2026-09-01&hideValidations=true';
const urlNotas = (offset) => BASE_URL + '?documentTypes=FOREIGN_CREDIT_NOTE&offset=' + offset +
    '&pageSize=200&from=2026-09-01&hideValidations=true';

/** Corre los temporizadores falsos (esperas de reintento) hasta que la llamada termina. */
async function settle(p) {
    await jest.runAllTimersAsync();
    return p;
}

/** Líneas [PAGINACION] de GetTypesCFDI.log; cada una debe cumplir el formato fijo de D-17 (fase 24). */
function paginacion() {
    const lineas = logLines(mockLog).filter(l => l.msg.startsWith('[PAGINACION] '));
    for (const linea of lineas) {
        expect(linea.msg).toMatch(PAGINACION_LINE);
    }
    return lineas;
}

/** Las credenciales de la empresa viajan en las cabeceras de cada petición. */
function expectCredenciales(portal) {
    expect(portal.calls.length).toBeGreaterThan(0);
    for (const call of portal.calls) {
        expect(call.headers.PDPTenantKey).toBe('k1');
        expect(call.headers.PDPTenantSecret).toBe('s1');
    }
}

/** Copia de stripComments de tests/utils/GetTypesCFDI.filtro.test.js (y de timeout-logging). */
function stripComments(src) {
    return src
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .split('\n')
        .filter((line) => !/^\s*\/\//.test(line))
        .join('\n');
}

/** Copia de funciones de tests/utils/GetTypesCFDI.filtro.test.js: { nombre: cuerpo } de nivel superior. */
function funciones(src) {
    const encabezados = [...src.matchAll(/^(?:async\s+)?function\s+(\w+)\s*\(/gm)];
    const fin = src.indexOf('module.exports');
    const cuerpos = {};
    encabezados.forEach((m, i) => {
        const hasta = i + 1 < encabezados.length ? encabezados[i + 1].index : (fin === -1 ? src.length : fin);
        cuerpos[m[1]] = src.slice(m.index, hasta);
    });
    return cuerpos;
}

describe('GetTypesCFDI — listados de documentos extranjeros (fase 26, 26-03)', () => {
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
        config.schedule.stepTimeoutMs = 300000;
        config.portal.httpTimeoutMs = 30000;
    });

    test('X-01 getForeignInvoices pide en serie las 3 páginas de 450 FOREIGN en «Pendiente de pago» desde el día 1 del mes anterior (REQ-26-03, D-03)', async () => {
        const items = extranjeros(FACTURA_BASE, 450);
        const portal = createPortal({ byDocumentType: { FOREIGN: items } });
        mockGet.mockImplementation(portal.get);

        const result = await settle(GetTypesCFDI.getForeignInvoices(0, { createdFrom: '2027-01-25' }));

        expect(portal.calls.map(c => c.url)).toEqual([urlFacturas(0), urlFacturas(200), urlFacturas(400)]);
        expectCredenciales(portal);
        expect(portal.stats.maxInFlight).toBe(1);
        expect(portal.calls.some(c => c.url.includes('cfdiType'))).toBe(false);
        expect(result).toEqual(items);
    });

    test('X-02 getForeignCreditNotes pide FOREIGN_CREDIT_NOTE con el mismo from, sin stage y sin cfdiType (REQ-26-04, D-03)', async () => {
        const items = extranjeros(NOTA_BASE, 250);
        const portal = createPortal({ byDocumentType: { FOREIGN_CREDIT_NOTE: items } });
        mockGet.mockImplementation(portal.get);

        const result = await settle(GetTypesCFDI.getForeignCreditNotes(0, { createdFrom: '2027-01-25' }));

        expect(portal.calls.map(c => c.url)).toEqual([urlNotas(0), urlNotas(200)]);
        expect(portal.calls.some(c => c.url.includes('stage'))).toBe(false);
        expect(portal.calls.some(c => c.url.includes('cfdiType'))).toBe(false);
        expectCredenciales(portal);
        expect(portal.stats.maxInFlight).toBe(1);
        expect(result).toEqual(items);
    });

    test('X-03 ningún listado extranjero consulta Sage y los items vuelven tal cual, con uuid vacío y sin cfdi (D-03)', async () => {
        const facturas = leerItems('documentos-foreign.json');
        const notas = leerItems('notas-foreign.json');
        // La forma real: el filtro «ya está en Sage» marcaría todo esto como inválido (uuid-ausente).
        for (const item of [...facturas, ...notas]) {
            expect(item.uuid).toBe('');
            expect(item.cfdi).toBeUndefined();
        }
        const antes = JSON.parse(JSON.stringify({ facturas, notas }));
        const portal = createPortal({ byDocumentType: { FOREIGN: facturas, FOREIGN_CREDIT_NOTE: notas } });
        mockGet.mockImplementation(portal.get);

        const resultFacturas = await settle(GetTypesCFDI.getForeignInvoices(0));
        const resultNotas = await settle(GetTypesCFDI.getForeignCreditNotes(0));

        expect(mockRunQuery).not.toHaveBeenCalled();
        expect(resultFacturas).toHaveLength(facturas.length);
        resultFacturas.forEach((item, i) => expect(item).toBe(facturas[i]));
        expect(resultNotas).toHaveLength(notas.length);
        resultNotas.forEach((item, i) => expect(item).toBe(notas[i]));
        expect({ facturas: resultFacturas, notas: resultNotas }).toEqual(antes);
        expect(logLines(mockLog).some(l => l.msg.startsWith('[FILTRO-SAGE]'))).toBe(false);
    });

    test.each([
        ['sin opts', []],
        ['opts null', [null]],
        ['createdFrom null', [{ createdFrom: null }]],
        ['createdFrom sin ceros a la izquierda', [{ createdFrom: '2027-1-5' }]]
    ])('X-04 %s: ninguna URL lleva createdFrom y el listado se pide igual (D-33, T-26-22)', async (_caso, args) => {
        const portal = createPortal({
            byDocumentType: { FOREIGN: extranjeros(FACTURA_BASE, 3), FOREIGN_CREDIT_NOTE: extranjeros(NOTA_BASE, 2, 101) }
        });
        mockGet.mockImplementation(portal.get);

        const facturas = await settle(GetTypesCFDI.getForeignInvoices(0, ...args));
        const notas = await settle(GetTypesCFDI.getForeignCreditNotes(0, ...args));

        expect(portal.calls.map(c => c.url)).toEqual([urlFacturas(0), urlNotas(0)]);
        expect(portal.calls.some(c => c.url.includes('createdFrom'))).toBe(false);
        expect(facturas).toHaveLength(3);
        expect(notas).toHaveLength(2);
    });

    test.each([
        ['getForeignInvoices', 'FOREIGN', FACTURA_BASE],
        ['getForeignCreditNotes', 'FOREIGN_CREDIT_NOTE', NOTA_BASE]
    ])('X-05 %s deja su línea [PAGINACION] en info con corte=completo cuando llega todo (D-17 de la fase 24)', async (fn, tipo, base) => {
        mockGet.mockImplementation(createPortal({ byDocumentType: { [tipo]: extranjeros(base, 3) } }).get);

        await settle(GetTypesCFDI[fn](0));

        expect(paginacion()).toEqual([{
            level: 'info',
            msg: `[PAGINACION] consulta=${fn} tenant=T1 total=3 recibidas=3 paginas=1 ms=0 pagina_mas_lenta_ms=0 corte=completo`
        }]);
        const inicio = logLines(mockLog).filter(l => l.msg.startsWith('[START] '));
        expect(inicio).toHaveLength(1);
        expect(inicio[0].level).toBe('info');
        expect(inicio[0].msg).toContain(`(${tipo})`);
        expect(inicio[0].msg).toContain('index=0');
    });

    test.each(['getForeignInvoices', 'getForeignCreditNotes'])('X-06 %s resuelve [] sin lanzar si la página 0 falla con un 400, y la línea queda en error (D-32 de la fase 24)', async (fn) => {
        const portal = createPortal({
            byDocumentType: { FOREIGN: extranjeros(FACTURA_BASE, 3), FOREIGN_CREDIT_NOTE: extranjeros(NOTA_BASE, 3) },
            failures: { 0: [400] }
        });
        mockGet.mockImplementation(portal.get);

        await expect(settle(GetTypesCFDI[fn](0))).resolves.toEqual([]);

        // Un 400 no se reintenta.
        expect(portal.calls).toHaveLength(1);
        expect(paginacion()).toEqual([{
            level: 'error',
            msg: `[PAGINACION] consulta=${fn} tenant=T1 total=desconocido recibidas=0 paginas=0 ms=0 pagina_mas_lenta_ms=0 corte=pagina-fallida offset_fallido=0`
        }]);
    });

    test('X-07 un id repetido entre páginas se devuelve una sola vez y se conserva la primera aparición (D-07 de la fase 24)', async () => {
        const items = extranjeros(FACTURA_BASE, 251);
        // La segunda página repite el documento 5 antes de los nuevos, como si la lista se hubiera movido.
        const portal = createPortal({ items, pages: { 200: [extranjero(FACTURA_BASE, 5), ...items.slice(200)] } });
        mockGet.mockImplementation(portal.get);

        const result = await settle(GetTypesCFDI.getForeignInvoices(0));

        expect(portal.calls.map(c => c.params.offset)).toEqual(['0', '200']);
        expect(result).toHaveLength(251);
        expect(result).toEqual(items);
        expect(result[4]).toBe(items[4]);
        expect(result.filter(i => i.id === items[4].id)).toHaveLength(1);
        expect(new Set(result.map(i => i.id)).size).toBe(251);
        expect(paginacion()).toEqual([{
            level: 'info',
            msg: '[PAGINACION] consulta=getForeignInvoices tenant=T1 total=251 recibidas=251 paginas=2 ms=0 pagina_mas_lenta_ms=0 corte=completo'
        }]);
    });

    test('X-08 con un portal que separa por tipo, lo nacional y lo extranjero no se mezclan (REQ-26-05, D-03)', async () => {
        const nacionales = makeItems(3, { rfc: R1 });
        const facturas = extranjeros(FACTURA_BASE, 2);
        const notas = extranjeros(NOTA_BASE, 1, 101);
        const portal = createPortal({ byDocumentType: { CFDI: nacionales, FOREIGN: facturas, FOREIGN_CREDIT_NOTE: notas } });
        const db = createSageDb({ rfcs: [R1] });
        mockGet.mockImplementation(portal.get);
        mockRunQuery.mockImplementation(db.runQuery);

        const resultNacional = await settle(GetTypesCFDI.getTypeI(0));
        const consultasNacionales = db.calls.length;
        const resultFacturas = await settle(GetTypesCFDI.getForeignInvoices(0));
        const resultNotas = await settle(GetTypesCFDI.getForeignCreditNotes(0));

        expect(resultNacional).toEqual(nacionales);
        expect(resultFacturas).toEqual(facturas);
        expect(resultNotas).toEqual(notas);
        expect(portal.calls.map(c => c.params.documentTypes)).toEqual(['CFDI', 'FOREIGN', 'FOREIGN_CREDIT_NOTE']);
        expect(portal.calls[0].url).toBe('http://test/api/1.0/extern/tenants/T1/cfdis?documentTypes=CFDI&offset=0&pageSize=200&cfdiType=INVOICE&stage=PENDING_TO_PAY&from=2026-09-01&hideValidations=true');
        // Lo nacional sí pasó por el filtro «ya está en Sage»; lo extranjero no agregó ninguna consulta.
        expect(consultasNacionales).toBeGreaterThan(0);
        expect(db.calls).toHaveLength(consultasNacionales);
    });

    test('X-09 con páginas de 80 s getForeignInvoices corta por presupuesto: el 25 % de stepTimeoutMs, leído en cada llamada (D-10 de la fase 24, T-26-25)', async () => {
        const items = extranjeros(FACTURA_BASE, 450);
        const lento = createPortal({ byDocumentType: { FOREIGN: items }, delayMs: 80000 });
        mockGet.mockImplementation(lento.get);

        const result = await settle(GetTypesCFDI.getForeignInvoices(0));

        // 300 s de paso => 75 s de presupuesto: la primera página termina a los 80 s y ya no se pide otra.
        expect(lento.calls).toHaveLength(1);
        expect(result).toEqual(items.slice(0, 200));
        expect(paginacion()).toEqual([{
            level: 'warn',
            msg: '[PAGINACION] consulta=getForeignInvoices tenant=T1 total=450 recibidas=200 paginas=1 ms=80000 pagina_mas_lenta_ms=80000 corte=presupuesto'
        }]);

        // 400 s de paso => 100 s de presupuesto: cabe una segunda página, así que se leyó en la llamada.
        config.schedule.stepTimeoutMs = 400000;
        mockLog.mockClear();
        const otro = createPortal({ byDocumentType: { FOREIGN: items }, delayMs: 80000 });
        mockGet.mockImplementation(otro.get);

        const segundo = await settle(GetTypesCFDI.getForeignInvoices(0));

        expect(otro.calls).toHaveLength(2);
        expect(segundo).toEqual(items.slice(0, 400));
        expect(paginacion()).toEqual([{
            level: 'warn',
            msg: '[PAGINACION] consulta=getForeignInvoices tenant=T1 total=450 recibidas=400 paginas=2 ms=160000 pagina_mas_lenta_ms=80000 corte=presupuesto'
        }]);
    });

    test('X-10 el fuente: los dos listados pasan por fetchCfdiPages con su presupuesto, sin filtro de Sage, sin cfdiType y sin pageSize=0 (D-03)', () => {
        const src = stripComments(fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'utils', 'GetTypesCFDI.js'), 'utf8'));
        const fns = funciones(src);

        for (const n of ['getForeignInvoices', 'getForeignCreditNotes']) {
            expect(fns[n]).toBeDefined();
            expect(fns[n]).toContain('fetchCfdiPages(');
            expect(fns[n]).toContain('listingBudgetMs()');
            expect(fns[n]).not.toContain('filterNotInSage(');
            expect(fns[n]).not.toContain('cfdiType');
            expect(fns[n]).not.toContain('pageSize=0');
            expect(fns[n]).not.toContain('runQuery(');
        }
    });

    test.each(['getForeignInvoices', 'getForeignCreditNotes'])('X-11 %s nunca lanza: una excepción dentro del listado se registra en error y devuelve [] (contrato de 26-05)', async (fn) => {
        mockGet.mockImplementation(createPortal({
            byDocumentType: { FOREIGN: extranjeros(FACTURA_BASE, 3), FOREIGN_CREDIT_NOTE: extranjeros(NOTA_BASE, 3) }
        }).get);
        // Falla el registro de la línea [PAGINACION] (por ejemplo, un disco lleno): fetchCfdiPages lanza.
        mockLog.mockImplementation((_archivo, _nivel, msg) => {
            if (String(msg).startsWith('[PAGINACION] ')) throw new Error('registro fallido');
        });

        await expect(settle(GetTypesCFDI[fn](0))).resolves.toEqual([]);

        const errores = logLines(mockLog).filter(l => l.level === 'error');
        expect(errores).toHaveLength(1);
        expect(errores[0].msg).toContain('registro fallido');
        expect(errores[0].msg).toContain('index=0');
    });
});
