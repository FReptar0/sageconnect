/**
 * Paridad de la regla de la OC extranjera con la nacional (fase 26, plan 26-04, D-13 y M-4).
 *
 * La regla nacional vive en getAfeAndOrden, dentro de src/controller/CFDI_Downloader.js. No se
 * exporta y la fase no modifica ese archivo (D-13), así que aquí se OBSERVA corriendo
 * downloadCFDI(0) de punta a punta, con los mismos dobles que
 * tests/controller/CFDI_Downloader.addenda.test.js: GetTypesCFDI, PortalClient,
 * SQLServerConnection y LogGenerator. Cada caso cambia el metadata.additional_info del documento
 * nacional, espera la escritura de la addenda con waitForAddendaWrite (sin dormir), lee OrdenCompra
 * y AFE del XML con parseString y los compara con extractDatosAdicionales de
 * src/utils/ForeignXmlBuilder.js.
 *
 * Las dos reglas no son idénticas a propósito (M-4). Lo nacional cae a Orden_de_compra solo si OC
 * no existe o no trae value; lo extranjero cae también cuando OC.value.raw viene vacío, y lee
 * OC.value.catalog_item. Por eso la igualdad solo se afirma donde las dos coinciden:
 *
 *   COINCIDEN (se afirma nacional = extranjero, y además el valor esperado):
 *     P-1  OC con raw PO100                                  → PO100
 *     P-2  sin OC; Orden_de_compra con raw PO200             → PO200
 *     P-3  OC, Orden_de_compra y AFE sin value (así llegan   → vacías
 *          vacíos del portal, como en EXT005)
 *     P-4  OC con value null; Orden_de_compra con raw PO300  → PO300
 *     P-5  OC con raw PO400 y AFE con raw "AFE 1-8"          → PO400 y AFE 1-8
 *
 *   DIFIEREN A PROPÓSITO (solo se afirma el lado extranjero):
 *     D-1  OC { raw: '' } + Orden_de_compra PO9001  → nacional vacía, extranjero PO9001
 *     D-2  OC { catalog_item: { external_id: 'PO777' } }  → extranjero PO777
 *
 * Con los datos del sandbox de hoy (26-01-SUMMARY.md) la OC vacía llega sin value y la asignada
 * llega en value.raw, así que los documentos reales caen en P-1 a P-4: ahí las dos reglas dan lo
 * mismo.
 *
 * Prueba negativa (S-6 / D-24), corriendo esta suite contra origin/master:
 *   DEBEN FALLAR los 7 casos: src/utils/ForeignXmlBuilder.js no existe.
 */

jest.mock('../../src/config', () => {
    const nodePath = require('path');
    const nodeOs = require('os');
    return {
        portal: {
            url: 'http://test',
            tenants: [{ id: 'T1', key: 'k1', secret: 's1', database: 'COPDAT', externalId: 'AAA010101AAB' }],
            httpTimeoutMs: 30000,
        },
        paths: { downloads: nodePath.join(nodeOs.tmpdir(), `sageconnect-paridad-oc-${process.pid}`) },
        app: { company: 'EMPRESA DE PRUEBA SA DE CV', timezone: 'America/Mexico_City' },
        database: { user: 'test', password: 'test', server: 'localhost', database: 'COPDAT' },
    };
});

const mockGetTypeE = jest.fn();
const mockGetTypeI = jest.fn();
jest.mock('../../src/utils/GetTypesCFDI', () => ({ getTypeE: mockGetTypeE, getTypeI: mockGetTypeI }));

const mockGet = jest.fn();
jest.mock('../../src/utils/PortalClient', () => ({ get: mockGet }));

const mockRunQuery = jest.fn();
jest.mock('../../src/utils/SQLServerConnection', () => ({ runQuery: mockRunQuery }));

const mockLog = jest.fn();
jest.mock('../../src/utils/LogGenerator', () => ({ logGenerator: mockLog }));

const fs = require('fs');
const path = require('path');
const { parseString } = require('xml2js');
const { describe, test, expect, beforeEach, afterEach, afterAll } = require('@jest/globals');

const config = require('../../src/config');
const { downloadCFDI } = require('../../src/controller/CFDI_Downloader');
const {
    loadNationalFixtures,
    createNationalPortal,
    waitForAddendaWrite,
} = require('../helpers/cfdiDownloaderHarness');

const BUILDER_PATH = path.join(__dirname, '..', '..', 'src', 'utils', 'ForeignXmlBuilder.js');

/** El builder, cargado en cada caso, para que en rojo falle cada uno. */
function extranjero(additionalInfo) {
    const { ordenCompra, afe } = require(BUILDER_PATH).extractDatosAdicionales(additionalInfo);
    return { ordenCompra, afe };
}

/** Entrada de additional_info; sin segundo argumento, sin la llave value (como llega vacía del portal). */
function campo(externalId, ...valor) {
    const entrada = { field: { external_id: externalId, name: externalId, type: 'TEXT' }, name: externalId, type: 'TEXT' };
    if (valor.length > 0) entrada.value = valor[0];
    return entrada;
}

/**
 * Corre downloadCFDI(0) con el documento nacional cuyo metadata.additional_info es el del caso, y
 * devuelve OrdenCompra y AFE del XML que escribe. El espía de la escritura se restaura siempre.
 */
async function nacional(additionalInfo) {
    const fixtures = loadNationalFixtures();
    const mockDocumento = fixtures.documento;
    mockDocumento.metadata.additional_info = additionalInfo;

    mockGet.mockImplementation(createNationalPortal(fixtures).get);
    mockGetTypeE.mockResolvedValue([]);
    mockGetTypeI.mockResolvedValue([mockDocumento]);
    mockRunQuery.mockResolvedValue({ recordset: [{ Resultado: 'COPDAT' }] });

    const destino = path.join(config.paths.downloads, fixtures.uuid + '.xml');
    const { done, spy } = waitForAddendaWrite(fs, destino);
    try {
        await downloadCFDI(0);
        await done;
    } finally {
        spy.mockRestore();
    }

    let resultado = null;
    parseString(fs.readFileSync(destino, 'utf8'), (err, res) => {
        if (err) throw err;
        resultado = res;
    });
    const docto = resultado['cfdi:Comprobante']['cfdi:Addenda'][0]['cfdi:AddendaEmisor'][0]['cfdi:DoctoDatosAdi'][0].$;
    return { ordenCompra: docto.OrdenCompra, afe: docto.AFE };
}

describe('regla de la OC: extranjera contra nacional (D-13, M-4)', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        jest.spyOn(console, 'log').mockImplementation(() => {});
        jest.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    afterAll(() => {
        fs.rmSync(config.paths.downloads, { recursive: true, force: true });
    });

    test.each([
        ['P-1 OC con raw', [campo('OC', { raw: 'PO100' })], { ordenCompra: 'PO100', afe: '' }],
        ['P-2 sin OC, Orden_de_compra con raw', [campo('Orden_de_compra', { raw: 'PO200' })], { ordenCompra: 'PO200', afe: '' }],
        ['P-3 OC, Orden_de_compra y AFE sin value, como llegan vacíos del portal', [campo('OC'), campo('Orden_de_compra'), campo('AFE')], { ordenCompra: '', afe: '' }],
        ['P-4 OC con value null y Orden_de_compra con raw', [campo('OC', null), campo('Orden_de_compra', { raw: 'PO300' })], { ordenCompra: 'PO300', afe: '' }],
        ['P-5 OC y AFE con raw', [campo('OC', { raw: 'PO400' }), campo('AFE', { raw: 'AFE 1-8' })], { ordenCompra: 'PO400', afe: 'AFE 1-8' }],
    ])('%s: nacional = extranjero', async (etiqueta, additionalInfo, esperado) => {
        const deNacional = await nacional(additionalInfo);
        expect(deNacional).toEqual(esperado);
        expect(extranjero(additionalInfo)).toEqual(deNacional);
    });

    test('D-1 OC { raw: "" } con Orden_de_compra PO9001: lo extranjero da PO9001', () => {
        // Difiere a propósito: lo nacional ve que OC trae value y se queda con su raw vacío. Lo
        // extranjero cae a Orden_de_compra para no perder la OC si el portal mandara así una OC
        // vacía (EXT004 trae PO9001 en Orden_de_compra).
        const additionalInfo = [campo('OC', { raw: '' }), campo('Orden_de_compra', { raw: 'PO9001' })];
        expect(extranjero(additionalInfo)).toEqual({ ordenCompra: 'PO9001', afe: '' });
    });

    test('D-2 OC elegida de una lista en catalog_item: lo extranjero da PO777', () => {
        // Difiere a propósito: lo nacional solo lee OC.value.raw. Una OC elegida de una lista podría
        // llegar en catalog_item (FieldValue del swagger); en el sandbox de hoy no llega así, pero
        // lo extranjero la lee para no escribir el XML sin OC.
        const additionalInfo = [campo('OC', { catalog_item: { external_id: 'PO777' } })];
        expect(extranjero(additionalInfo)).toEqual({ ordenCompra: 'PO777', afe: '' });
    });
});
