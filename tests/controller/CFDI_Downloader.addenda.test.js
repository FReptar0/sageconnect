/**
 * Congelado de la addenda nacional (fase 26, plan 26-01, REQ-26-05).
 *
 * Congela, byte a byte, el XML nacional que escribe downloadCFDI con su addenda (DoctoDatosAdi,
 * Proveedor y DomicilioProv) a partir de un caso real del sandbox, anonimizado
 * (tests/fixtures/national/, ver ORIGEN.md). La fase 26 arma el XML de los documentos extranjeros
 * con la misma addenda; esta suite asegura que la nacional sale idéntica antes y después.
 *
 * Por qué de punta a punta: CFDI_Downloader.js solo exporta downloadCFDI y la fase no lo modifica
 * (D-13), así que la addenda solo se puede observar corriendo downloadCFDI(0) con dobles (GetTypesCFDI,
 * PortalClient, SQLServerConnection y LogGenerator) y leyendo el archivo que escribe en una carpeta
 * temporal. El arnés de tests/helpers/cfdiDownloaderHarness.js espera la escritura final sin dormir.
 *
 * Cómo se regenera el fixture congelado (solo si se decide cambiar la addenda nacional a propósito):
 * agregar temporalmente en C-01, antes de la comparación, una línea que guarde `salida` en FROZEN con
 * la escritura síncrona de fs; correr la suite una vez; quitar la línea; revisar el diff del fixture
 * y volver a correr la revisión de anonimización.
 *
 * Prueba negativa (S-6): contra origin/master esta suite DEBE PASAR: es ancla. Una mutación de
 * CFDI_Downloader.js que cambie el XML (por ejemplo, el orden de OrdenCompra y AFE) la pone en rojo.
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
        paths: { downloads: nodePath.join(nodeOs.tmpdir(), `sageconnect-cfdi-addenda-${process.pid}`) },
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
const { describe, test, expect, beforeEach, afterEach, afterAll } = require('@jest/globals');

const config = require('../../src/config');
const { downloadCFDI } = require('../../src/controller/CFDI_Downloader');
const {
    NATIONAL_DIR,
    loadNationalFixtures,
    createNationalPortal,
    waitForAddendaWrite,
    addendaNames
} = require('../helpers/cfdiDownloaderHarness');

const FROZEN = path.join(NATIONAL_DIR, 'cfdi-nacional-con-addenda.xml');

/** Corre downloadCFDI(0) con los fixtures nacionales y devuelve el texto del XML que escribió. */
async function correrDownload() {
    const fixtures = loadNationalFixtures();
    const portal = createNationalPortal(fixtures);
    mockGet.mockImplementation(portal.get);
    mockGetTypeE.mockResolvedValue([]);
    mockGetTypeI.mockResolvedValue([fixtures.documento]);
    mockRunQuery.mockResolvedValue({ recordset: [{ Resultado: 'COPDAT' }] });

    const destino = path.join(config.paths.downloads, fixtures.uuid + '.xml');
    const { done, spy } = waitForAddendaWrite(fs, destino);
    try {
        await downloadCFDI(0);
        await done;
    } finally {
        spy.mockRestore();
    }
    return { salida: fs.readFileSync(destino, 'utf8'), portal };
}

describe('CFDI_Downloader — addenda nacional congelada (fase 26, 26-01, REQ-26-05)', () => {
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

    test('C-01 downloadCFDI(0) escribe el XML nacional con su addenda, idéntico al congelado', async () => {
        const { salida, portal } = await correrDownload();

        expect(salida).toBe(fs.readFileSync(FROZEN, 'utf8'));
        // IdBase sale de una sola consulta a FESA (FESAPARAM por el RFC receptor).
        expect(mockRunQuery).toHaveBeenCalledTimes(1);
        expect(mockRunQuery.mock.calls[0][1]).toBe('FESA');
        // Archivos del documento, XML y proveedor: las tres peticiones del flujo nacional.
        expect(portal.calls).toHaveLength(3);
    });

    test('C-02 la addenda nacional trae DoctoDatosAdi, Proveedor y DomicilioProv con sus atributos en orden', async () => {
        const { salida } = await correrDownload();

        expect(addendaNames(salida)).toEqual([
            'cfdi:AddendaEmisor/cfdi:DoctoDatosAdi [OrdenCompra, AFE, DescriGastosAdi, MtoGastosAdi]',
            'cfdi:AddendaEmisor/cfdi:Proveedor [IdBase, provider_id, external_id, bank, clabe, account, grupo_prov, grupo_fiscal, contact, contact_email, contact_phone, Terminos, CuentaContable, TipoProveedor]',
            'cfdi:AddendaEmisor/cfdi:Proveedor/cfdi:DomicilioProv [Calle, NumeroExterior, NumeroInterior, Colonia, Localidad, Municipio, Estado, Pais, CodigoPostal]'
        ]);
    });
});
