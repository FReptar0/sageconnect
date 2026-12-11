/**
 * Pruebas de src/controller/ForeignDocs_Downloader.js (fase 26, plan 26-05): el paso que lleva las
 * facturas y notas de crédito de proveedores extranjeros del portal a la carpeta del importador.
 *
 * Qué fija, caso por caso:
 *   - REQ-26-03 / D-04: el corte por la fecha de creación en hora de México (C-02, C-18).
 *   - REQ-26-04: la nota de crédito aplicada sale con TipoDeComprobante="E" (C-15).
 *   - REQ-26-06 / D-08 / D-22 / D-34: «ya está en Sage» por proveedor + folio, con parámetros VarChar
 *     contra la base de la empresa; un error de SQL no escribe y el resto sigue (C-03 a C-05, C-20).
 *   - D-32: la revisión en Sage va antes del GET del proveedor y el lazo se corta al 80 % del paso
 *     (C-01, C-03, C-13, C-17).
 *   - REQ-26-07 / D-16: las revisiones antes de escribir y sus avisos, cada uno con folio y motivo
 *     (C-06 a C-14).
 *   - D-12: el Receptor es la empresa y el IdBase sale de FESAPARAM, una vez por llamada (C-14, C-18).
 *   - REQ-26-13 / D-16: la línea de resumen, sus contadores, su partición y su nivel (C-01, C-10,
 *     C-16, C-17), con los valores del portal escapados (C-19).
 *   - D-17 / D-31 / CLAUDE.md §3: sin estado entre llamadas ni temporizadores (C-09, C-12, C-18, C-20).
 * La escritura .tmp + renombrado tiene su propia suite: ForeignDocs_Downloader.escritura.test.js.
 *
 * Dobles: config (con la carpeta de descargas en os.tmpdir()), los dos listados de GetTypesCFDI,
 * PortalClient, SQLServerConnection y LogGenerator. runParamQuery y el GET del proveedor responden con
 * los modelos de tests/helpers/foreignDocsFakes.js, que imitan la base y el portal reales (D-22).
 * ForeignXmlBuilder va REAL: el XML que se escribe es el de 26-04. El reloj es un espía de Date.now
 * sobre la variable `ahora`.
 *
 * Prueba negativa (S-6 / D-24): contra origin/master DEBEN FALLAR todas: el controlador no existe.
 */

jest.mock('../../src/config', () => {
    const fs = require('fs');
    const os = require('os');
    const path = require('path');
    return {
        portal: {
            url: 'http://test',
            tenants: [{ id: 'T1', key: 'k1', secret: 's1', database: 'COPDAT', externalId: 'AAA010101AAB' }],
            httpTimeoutMs: 30000,
        },
        paths: { downloads: fs.mkdtempSync(path.join(os.tmpdir(), 'sc-ext-')) },
        app: { company: 'EMPRESA DE PRUEBA SA DE CV', timezone: 'America/Mexico_City' },
        schedule: { stepTimeoutMs: 300000 },
        foreignDocs: { enabled: true, startDate: '2026-12-01' },
    };
});

jest.mock('../../src/utils/GetTypesCFDI', () => ({
    getForeignInvoices: jest.fn(),
    getForeignCreditNotes: jest.fn(),
}));

jest.mock('../../src/utils/PortalClient', () => ({ get: jest.fn() }));

jest.mock('../../src/utils/SQLServerConnection', () => ({ runParamQuery: jest.fn(), runQuery: jest.fn() }));

jest.mock('../../src/utils/LogGenerator', () => ({ logGenerator: jest.fn() }));

const fs = require('fs');
const path = require('path');
const xml2js = require('xml2js');

const config = require('../../src/config');
const { getForeignInvoices, getForeignCreditNotes } = require('../../src/utils/GetTypesCFDI');
const portalClient = require('../../src/utils/PortalClient');
const { runParamQuery, runQuery } = require('../../src/utils/SQLServerConnection');
const { logGenerator } = require('../../src/utils/LogGenerator');
const { buildForeignXml } = require('../../src/utils/ForeignXmlBuilder');
const {
    PROVIDER_ID,
    EMPRESA_RFC,
    parseResumen,
    parseAviso,
    logLines,
    makeForeignItem,
    makeForeignProvider,
    additionalInfo,
    createSageParamDb,
    createProviderPortal,
} = require('../helpers/foreignDocsFakes');

const SRC_FILE = path.join(__dirname, '../../src/controller/ForeignDocs_Downloader.js');
const FIXTURES = path.join(__dirname, '../fixtures/foreign');
const TENANT = Object.freeze({ id: 'T1', key: 'k1', secret: 's1', database: 'COPDAT', externalId: EMPRESA_RFC });
const EMPRESA = Object.freeze({ rfc: EMPRESA_RFC, nombre: 'EMPRESA DE PRUEBA SA DE CV', idBase: 'COPDAT' });
const PROVIDER_ID_2 = '5f00000000000000000000b2';

// La carpeta que creó el doble de config; cada caso escribe en una subcarpeta propia.
const TMP_ROOT = config.paths.downloads;

let ahora;
let reloj;

/** El controlador, cargado en cada caso: contra origin/master cada caso falla por sí solo (S-6). */
function controlador() {
    return require('../../src/controller/ForeignDocs_Downloader');
}

function correr(index = 0) {
    return controlador().downloadForeignDocs(index);
}

/** Instala los listados, el modelo de Sage y el del portal; devuelve { db, portal }. */
function escenario({ facturas = [], notas = [], sage = {}, proveedores, fallasPortal = {} } = {}) {
    getForeignInvoices.mockResolvedValue(facturas);
    getForeignCreditNotes.mockResolvedValue(notas);
    const db = createSageParamDb(sage);
    runParamQuery.mockImplementation(db.runParamQuery);
    const portal = createProviderPortal({
        providers: proveedores || { [PROVIDER_ID]: makeForeignProvider() },
        failures: fallasPortal,
    });
    portalClient.get.mockImplementation(portal.get);
    return { db, portal };
}

const esExistencia = (call) => /@folio\b/.test(call.sql);
const esIdBase = (call) => /FESAPARAM/i.test(call.sql);
const folioConsultado = (call) => call.params.folio.value;

function archivos(dir = config.paths.downloads) {
    return fs.existsSync(dir) ? fs.readdirSync(dir).sort() : [];
}

function nombreDe(item) {
    return `EXT_${item.id}.xml`;
}

function leerXml(item, dir = config.paths.downloads) {
    return fs.readFileSync(path.join(dir, nombreDe(item)), 'utf8');
}

function lineas() {
    return logLines(logGenerator);
}

/** La única línea [EXTRANJEROS] de la llamada, leída: { level, tenant, corte, ms, cuenta }. */
function resumen() {
    const todas = lineas().filter((l) => l.msg.startsWith('[EXTRANJEROS] '));
    expect(todas).toHaveLength(1);
    const leido = parseResumen(todas[0].msg);
    if (leido === null) {
        throw new Error('la línea de resumen no tiene la forma de D-16: ' + todas[0].msg);
    }
    return { level: todas[0].level, ...leido };
}

/** Las líneas [EXTRANJEROS-AVISO], leídas; toda línea con esa marca tiene que tener la forma de D-16. */
function avisos() {
    return lineas()
        .filter((l) => l.msg.startsWith('[EXTRANJEROS-AVISO]'))
        .map((l) => {
            const leido = parseAviso(l.msg);
            if (leido === null) {
                throw new Error('línea de aviso sin la forma de D-16: ' + l.msg);
            }
            return { level: l.level, ...leido };
        });
}

/** Un atributo del XML escrito, leído con xml2js: así la prueba no depende del escapado. */
async function atributo(xml, elemento, nombre) {
    const raiz = await xml2js.parseStringPromise(xml);
    const comprobante = raiz['cfdi:Comprobante'];
    const nodo = elemento === 'cfdi:Comprobante' ? comprobante : comprobante[elemento][0];
    return nodo.$[nombre];
}

beforeEach(() => {
    jest.clearAllMocks();
    config.portal.tenants = [{ ...TENANT }];
    config.foreignDocs = { enabled: true, startDate: '2026-12-01' };
    config.schedule.stepTimeoutMs = 300000;
    config.app.company = 'EMPRESA DE PRUEBA SA DE CV';
    config.paths.downloads = fs.mkdtempSync(path.join(TMP_ROOT, 'caso-'));
    ahora = Date.parse('2026-12-08T10:00:00.000-06:00');
    reloj = jest.spyOn(Date, 'now').mockImplementation(() => ahora);
    runQuery.mockImplementation(() => {
        throw new Error('runQuery no se usa en el paso de extranjeras');
    });
    escenario();
});

afterEach(() => {
    reloj.mockRestore();
});

afterAll(() => {
    fs.rmSync(TMP_ROOT, { recursive: true, force: true });
});

describe('downloadForeignDocs: una factura nueva (C-01)', () => {
    test('C-01: con OC y cuenta llega como EXT_<id>.xml y solo deja la línea de resumen, en info', async () => {
        const item = makeForeignItem(1);
        const { db, portal } = escenario({ facturas: [item] });

        const r = await correr();

        expect(archivos()).toEqual([nombreDe(item)]);
        expect(lineas()).toEqual([{
            level: 'info',
            msg: '[EXTRANJEROS] tenant=T1 facturas=1 notas=0 antes_del_corte=0 ya_en_sage=0 escritos=1 sin_oc=0 avisos=0 error_sql=0 sin_procesar=0 corte=completo ms=0',
        }]);
        expect(r).toEqual({
            tenant: 'T1',
            corte: 'completo',
            cuenta: { facturas: 1, notas: 0, antes_del_corte: 0, ya_en_sage: 0, escritos: 1, sin_oc: 0, avisos: 0, error_sql: 0, sin_procesar: 0 },
            documentos: [{
                tipo: 'I',
                id: item.id,
                folio: 'EXT001',
                proveedor: '514-0114',
                moneda: 'USD',
                total: 1001,
                resultado: 'escrito',
                motivo: null,
                archivo: path.join(config.paths.downloads, nombreDe(item)),
            }],
        });

        // Los dos listados, con la fecha de corte.
        expect(getForeignInvoices).toHaveBeenCalledTimes(1);
        expect(getForeignInvoices).toHaveBeenCalledWith(0, { createdFrom: '2026-12-01' });
        expect(getForeignCreditNotes).toHaveBeenCalledTimes(1);
        expect(getForeignCreditNotes).toHaveBeenCalledWith(0, { createdFrom: '2026-12-01' });

        // El GET del proveedor, con las credenciales de la empresa, DESPUÉS de revisar Sage (D-32).
        expect(portal.calls.map((c) => c.url)).toEqual([`http://test/api/1.0/extern/tenants/T1/providers/${PROVIDER_ID}`]);
        expect(portal.calls[0].headers).toEqual({ PDPTenantKey: 'k1', PDPTenantSecret: 's1' });
        expect(db.calls.filter(esExistencia)).toHaveLength(1);
        expect(runParamQuery.mock.invocationCallOrder[0]).toBeLessThan(portalClient.get.mock.invocationCallOrder[0]);

        // El XML: factura, folio, OC, IdBase y la empresa como receptor (D-12).
        const xml = leerXml(item);
        expect(xml).toBe(buildForeignXml({ tipo: 'I', documento: item, proveedor: makeForeignProvider(), empresa: EMPRESA }));
        expect(await atributo(xml, 'cfdi:Comprobante', 'TipoDeComprobante')).toBe('I');
        expect(await atributo(xml, 'cfdi:Comprobante', 'Folio')).toBe('EXT001');
        expect(await atributo(xml, 'cfdi:Receptor', 'Rfc')).toBe('AAA010101AAB');
        expect(await atributo(xml, 'cfdi:Receptor', 'Nombre')).toBe('EMPRESA DE PRUEBA SA DE CV');
        expect(xml).toContain('OrdenCompra="PO1"');
        expect(xml).toContain('IdBase="COPDAT"');
        expect(runQuery).not.toHaveBeenCalled();
    });
});

describe('downloadForeignDocs: fecha de corte (REQ-26-03, D-04)', () => {
    test('C-02a: creado el 30-nov a las 23:59:59 de México queda antes-del-corte, sin SQL, sin GET y sin archivo', async () => {
        // En UTC ese instante ya es 1-dic: un corte en UTC lo dejaría pasar.
        const item = makeForeignItem(1, { metadata: { created_at: Date.parse('2026-11-30T23:59:59.000-06:00') } });
        const { db, portal } = escenario({ facturas: [item] });

        const r = await correr();

        expect(r.documentos).toEqual([expect.objectContaining({ folio: 'EXT001', resultado: 'antes-del-corte', motivo: null, archivo: null })]);
        expect(db.calls).toEqual([]);
        expect(portal.calls).toEqual([]);
        expect(archivos()).toEqual([]);
        expect(avisos()).toEqual([]);
        expect(resumen()).toMatchObject({ level: 'info', cuenta: { facturas: 1, antes_del_corte: 1, escritos: 0 } });
    });

    test('C-02b: creado el 1-dic a las 00:00:00 de México (el día de corte) sí se escribe', async () => {
        const item = makeForeignItem(2, { metadata: { created_at: Date.parse('2026-12-01T00:00:00.000-06:00') } });
        escenario({ facturas: [item] });

        const r = await correr();

        expect(r.documentos.map((d) => d.resultado)).toEqual(['escrito']);
        expect(archivos()).toEqual([nombreDe(item)]);
    });

    test('C-02c (M-2): created_at como texto de dígitos se corta igual, en hora de México', async () => {
        const antes = makeForeignItem(1, { metadata: { created_at: String(Date.parse('2026-11-30T23:59:59.000-06:00')) } });
        const mismoDia = makeForeignItem(2, { metadata: { created_at: String(Date.parse('2026-12-01T00:00:00.000-06:00')) } });
        escenario({ facturas: [antes, mismoDia] });

        const r = await correr();

        expect(r.documentos.map((d) => d.resultado)).toEqual(['antes-del-corte', 'escrito']);
        expect(archivos()).toEqual([nombreDe(mismoDia)]);
    });
});

describe('downloadForeignDocs: «ya está en Sage» por proveedor + folio (REQ-26-06, D-08, D-32, D-34)', () => {
    test('C-03: ya en Sage (guardado con espacios finales, como un char) queda ya-en-sage, sin GET del proveedor y sin archivo', async () => {
        const item = makeForeignItem(1);
        const { db, portal } = escenario({
            facturas: [item],
            sage: { docs: [{ vendor: '514-0114    ', folio: 'EXT001                ' }] },
        });

        const r = await correr();

        expect(r.documentos).toEqual([expect.objectContaining({ folio: 'EXT001', proveedor: '514-0114', resultado: 'ya-en-sage', motivo: null, archivo: null })]);
        expect(portal.calls).toEqual([]);
        expect(archivos()).toEqual([]);
        expect(avisos()).toEqual([]);
        expect(db.calls.filter(esExistencia)).toHaveLength(1);
        expect(db.calls.filter(esIdBase)).toEqual([]);
        expect(resumen()).toMatchObject({ level: 'info', cuenta: { ya_en_sage: 1, escritos: 0 } });
    });

    test('C-03b (D-08, consulta de Hortensia): solo cuenta APIBH, donde viven facturas y notas; una fila con error no cuenta, ni una que solo está en POINVH1 o POCRNH1', async () => {
        const facturaEnCxp = makeForeignItem(1);
        const facturaSoloEnOc = makeForeignItem(2);
        const conError = makeForeignItem(4);
        const notaEnCxp = makeForeignItem(3, { type: 'FOREIGN_CREDIT_NOTE' });
        const notaSoloEnOc = makeForeignItem(5, { type: 'FOREIGN_CREDIT_NOTE' });
        escenario({
            facturas: [facturaEnCxp, facturaSoloEnOc, conError],
            notas: [notaEnCxp, notaSoloEnOc],
            sage: {
                docs: [
                    { vendor: '514-0114', folio: 'EXT001' },
                    { vendor: '514-0114', folio: 'EXT002', tabla: 'POINVH1' },
                    { vendor: '514-0114', folio: 'EXT003' },
                    { vendor: '514-0114', folio: 'EXT004', errentry: 1 },
                    { vendor: '514-0114', folio: 'EXT005', tabla: 'POCRNH1' },
                ],
            },
        });

        const r = await correr();

        expect(r.documentos.map((d) => [d.tipo, d.folio, d.resultado])).toEqual([
            ['I', 'EXT001', 'ya-en-sage'],
            ['I', 'EXT002', 'escrito'],
            ['I', 'EXT004', 'escrito'],
            ['E', 'EXT003', 'ya-en-sage'],
            ['E', 'EXT005', 'escrito'],
        ]);
        expect(archivos()).toEqual([nombreDe(facturaSoloEnOc), nombreDe(conError), nombreDe(notaSoloEnOc)].sort());
    });

    test('C-03c (D-08): proveedor y folio viajan recortados y tal cual; la consulta no los pasa a mayúsculas', async () => {
        const item = makeForeignItem(1, { identifier: '  ext-min01 ', metadata: { provider_external_id: ' 514-0114 ' } });
        const { db } = escenario({ facturas: [item] });

        const r = await correr();

        expect(db.calls.filter(esExistencia).map((c) => [c.params.vendor.value, c.params.folio.value]))
            .toEqual([['514-0114', 'ext-min01']]);
        expect(r.documentos[0]).toMatchObject({ folio: 'ext-min01', proveedor: '514-0114', resultado: 'escrito' });
    });

    test('C-04: el folio O\'NEIL-"01" viaja como parámetro VarChar contra COPDAT y no aparece en el texto del SQL', async () => {
        const folio = 'O\'NEIL-"01"';
        const item = makeForeignItem(1, { identifier: folio });
        const { db } = escenario({ facturas: [item] });

        const r = await correr();

        const existencia = db.calls.filter(esExistencia);
        expect(existencia).toHaveLength(1);
        expect(existencia[0].db).toBe('COPDAT');
        expect(existencia[0].params).toEqual({
            vendor: { type: 'VarChar', value: '514-0114' },
            folio: { type: 'VarChar', value: folio },
        });
        expect(existencia[0].sql).toBe(controlador().EXISTENCIA.sql);
        expect(existencia[0].sql).not.toContain('O\'NEIL');
        expect(existencia[0].sql).not.toContain('514-0114');
        expect(runParamQuery).toHaveBeenCalledWith(controlador().EXISTENCIA.sql, existencia[0].params, 'COPDAT');

        expect(r.documentos[0]).toMatchObject({ folio, resultado: 'escrito' });
        expect(await atributo(leerXml(item), 'cfdi:Comprobante', 'Folio')).toBe(folio);
    });

    test('C-05: si la consulta de existencia falla, ese documento no se escribe, queda error-sql en error y el siguiente sí se escribe', async () => {
        const a = makeForeignItem(1);
        const b = makeForeignItem(2);
        const { portal } = escenario({
            facturas: [a, b],
            sage: { failOn: ({ kind, params }) => kind === 'existencia' && params.folio.value === 'EXT001' },
        });

        const r = await correr();

        expect(r.documentos.map((d) => [d.folio, d.resultado, d.motivo])).toEqual([
            ['EXT001', 'error-sql', 'error-sql'],
            ['EXT002', 'escrito', null],
        ]);
        expect(archivos()).toEqual([nombreDe(b)]);
        const lista = avisos();
        expect(lista).toEqual([{
            level: 'error',
            tenant: 'T1',
            tipo: 'I',
            folio: 'EXT001',
            proveedor: '514-0114',
            id: a.id,
            motivo: 'error-sql',
            detalle: expect.stringContaining('fallo simulado'),
        }]);
        // El documento que falló no llegó a pedir su proveedor: el único GET es el del segundo.
        expect(portal.calls).toHaveLength(1);
        expect(resumen()).toMatchObject({ level: 'warn', cuenta: { escritos: 1, error_sql: 1, avisos: 0 } });
    });
});

describe('downloadForeignDocs: revisiones antes de escribir (REQ-26-07, D-16)', () => {
    test.each([
        ['vacío', ''],
        ['ausente', undefined],
        ['que no son 24 hexadecimales', '../../providers/x'],
    ])('C-06: provider_id %s → sin-proveedor, sin SQL, sin GET y sin archivo', async (_caso, providerId) => {
        const item = makeForeignItem(1, { metadata: { provider_id: providerId } });
        const { db, portal } = escenario({ facturas: [item] });

        const r = await correr();

        expect(r.documentos[0]).toMatchObject({ resultado: 'aviso', motivo: 'sin-proveedor', archivo: null });
        expect(avisos()).toEqual([{
            level: 'warn', tenant: 'T1', tipo: 'I', folio: 'EXT001', proveedor: '514-0114', id: item.id, motivo: 'sin-proveedor', detalle: null,
        }]);
        expect(db.calls).toEqual([]);
        expect(portal.calls).toEqual([]);
        expect(archivos()).toEqual([]);
        expect(resumen()).toMatchObject({ level: 'warn', cuenta: { avisos: 1, escritos: 0 } });
    });

    test('C-06b: sin clave en el documento ni en el proveedor → sin-proveedor después del GET y sin consultar Sage', async () => {
        const item = makeForeignItem(1, { metadata: { provider_external_id: undefined } });
        const { db, portal } = escenario({
            facturas: [item],
            proveedores: { [PROVIDER_ID]: makeForeignProvider({ external_id: '' }) },
        });

        const r = await correr();

        expect(r.documentos[0]).toMatchObject({ resultado: 'aviso', motivo: 'sin-proveedor', proveedor: null });
        expect(portal.calls).toHaveLength(1);
        expect(db.calls).toEqual([]);
        expect(avisos()).toEqual([expect.objectContaining({ level: 'warn', folio: 'EXT001', proveedor: null, motivo: 'sin-proveedor' })]);
        expect(archivos()).toEqual([]);
    });

    test.each([
        ['vacío', ''],
        ['de puros espacios', '    '],
        ['ausente', undefined],
    ])('C-07: identifier %s → sin-folio, con folio="" en el aviso', async (_caso, identifier) => {
        const item = makeForeignItem(1, { identifier });
        const { db, portal } = escenario({ facturas: [item] });

        const r = await correr();

        expect(r.documentos[0]).toMatchObject({ resultado: 'aviso', motivo: 'sin-folio', folio: '' });
        expect(avisos()).toEqual([expect.objectContaining({ level: 'warn', folio: '', id: item.id, motivo: 'sin-folio' })]);
        expect(db.calls).toEqual([]);
        expect(portal.calls).toEqual([]);
        expect(archivos()).toEqual([]);
    });

    test('C-08: un folio de FOLIO_MAX_LENGTH + 1 caracteres → folio-largo; uno de exactamente FOLIO_MAX_LENGTH sí se escribe', async () => {
        const { FOLIO_MAX_LENGTH } = controlador();
        expect(FOLIO_MAX_LENGTH).toBe(22);
        const largo = makeForeignItem(1, { identifier: 'L'.repeat(FOLIO_MAX_LENGTH + 1) });
        // Con espacios alrededor: se recorta antes de medir, igual que antes de consultar Sage.
        const justo = makeForeignItem(2, { identifier: '  ' + 'J'.repeat(FOLIO_MAX_LENGTH) + ' ' });
        const { db } = escenario({ facturas: [largo, justo] });

        const r = await correr();

        expect(r.documentos.map((d) => [d.resultado, d.motivo])).toEqual([['aviso', 'folio-largo'], ['escrito', null]]);
        expect(db.calls.filter(esExistencia).map(folioConsultado)).toEqual(['J'.repeat(FOLIO_MAX_LENGTH)]);
        expect(avisos()).toEqual([expect.objectContaining({ level: 'warn', folio: 'L'.repeat(FOLIO_MAX_LENGTH + 1), motivo: 'folio-largo' })]);
        expect(archivos()).toEqual([nombreDe(justo)]);
    });

    test('C-09 (D-17): proveedor sin cuentas → sin-cuenta y sin archivo; la llamada siguiente deja el mismo aviso otra vez', async () => {
        const item = makeForeignItem(1);
        escenario({
            facturas: [item],
            proveedores: { [PROVIDER_ID]: makeForeignProvider({ expedient: { bank_accounts: {} } }) },
        });

        const r1 = await correr();
        const primera = avisos();
        logGenerator.mockClear();
        const r2 = await correr();
        const segunda = avisos();

        expect(primera).toEqual([{
            level: 'warn', tenant: 'T1', tipo: 'I', folio: 'EXT001', proveedor: '514-0114', id: item.id, motivo: 'sin-cuenta', detalle: null,
        }]);
        expect(segunda).toEqual(primera);
        expect(r1.documentos[0]).toMatchObject({ resultado: 'aviso', motivo: 'sin-cuenta' });
        expect(r2.documentos[0]).toMatchObject({ resultado: 'aviso', motivo: 'sin-cuenta' });
        expect(archivos()).toEqual([]);
    });

    test('C-09b: una cuenta que llega sin value tampoco es cuenta → sin-cuenta', async () => {
        const item = makeForeignItem(1);
        escenario({
            facturas: [item],
            proveedores: { [PROVIDER_ID]: makeForeignProvider({ expedient: { bank_accounts: { Ba0001: { status: 'ACCEPTED' } } } }) },
        });

        const r = await correr();

        expect(r.documentos[0]).toMatchObject({ resultado: 'aviso', motivo: 'sin-cuenta' });
        expect(archivos()).toEqual([]);
    });

    test('C-10 (D-13): sin OC se escribe con OrdenCompra="" y deja aviso sin-oc en warn; el resumen sale en warn', async () => {
        const item = makeForeignItem(1, { metadata: { additional_info: additionalInfo('') } });
        escenario({ facturas: [item] });

        const r = await correr();

        expect(r.documentos[0]).toMatchObject({ resultado: 'escrito', motivo: 'sin-oc', archivo: path.join(config.paths.downloads, nombreDe(item)) });
        expect(archivos()).toEqual([nombreDe(item)]);
        expect(leerXml(item)).toContain('OrdenCompra=""');
        expect(avisos()).toEqual([{
            level: 'warn', tenant: 'T1', tipo: 'I', folio: 'EXT001', proveedor: '514-0114', id: item.id, motivo: 'sin-oc', detalle: null,
        }]);
        expect(resumen()).toMatchObject({ level: 'warn', cuenta: { escritos: 1, sin_oc: 1, avisos: 0 } });
    });

    test.each([
        ['created_at ilegible', { metadata: { created_at: 'abc' } }, 'fecha-invalida', 'created_at'],
        ['date ilegible', { date: 'no es fecha' }, 'fecha-invalida', 'date'],
        ['total que no es número', { total: 'abc' }, 'total-invalido', 'abc'],
        ['moneda vacía', { currency: '' }, 'moneda-invalida', ''],
    ])('C-11 (M-2, M-3): %s → %s, sin SQL, sin GET y sin archivo (falla cerrado)', async (_caso, overrides, motivo, detalle) => {
        const item = makeForeignItem(1, overrides);
        const { db, portal } = escenario({ facturas: [item] });

        const r = await correr();

        expect(r.documentos[0]).toMatchObject({ resultado: 'aviso', motivo, archivo: null });
        expect(avisos()).toEqual([expect.objectContaining({ level: 'warn', folio: 'EXT001', motivo, detalle })]);
        expect(db.calls).toEqual([]);
        expect(portal.calls).toEqual([]);
        expect(archivos()).toEqual([]);
    });

    test('C-11b (D-15, T-26-03): un id que no son 24 hexadecimales → id-invalido sin tocar el disco', async () => {
        const item = makeForeignItem(1, { id: '../../x' });
        const { db, portal } = escenario({ facturas: [item] });
        const escrituras = jest.spyOn(fs.promises, 'writeFile');
        const carpetas = jest.spyOn(fs.promises, 'mkdir');
        const renombres = jest.spyOn(fs.promises, 'rename');

        try {
            const r = await correr();

            expect(r.documentos[0]).toMatchObject({ id: '../../x', resultado: 'aviso', motivo: 'id-invalido' });
            expect(avisos()).toEqual([expect.objectContaining({ level: 'warn', folio: 'EXT001', id: '../../x', motivo: 'id-invalido' })]);
            expect(escrituras).not.toHaveBeenCalled();
            expect(carpetas).not.toHaveBeenCalled();
            expect(renombres).not.toHaveBeenCalled();
            expect(db.calls).toEqual([]);
            expect(portal.calls).toEqual([]);
            expect(archivos()).toEqual([]);
        } finally {
            escrituras.mockRestore();
            carpetas.mockRestore();
            renombres.mockRestore();
        }
    });
});

describe('downloadForeignDocs: el proveedor del portal (REQ-26-07, D-13, D-32)', () => {
    test('C-12a: el GET del proveedor responde 500 → error-portal en error y sin archivo', async () => {
        const item = makeForeignItem(1);
        escenario({ facturas: [item], fallasPortal: { [PROVIDER_ID]: 500 } });

        const r = await correr();

        expect(r.documentos[0]).toMatchObject({ resultado: 'aviso', motivo: 'error-portal', archivo: null });
        expect(avisos()).toEqual([expect.objectContaining({
            level: 'error', folio: 'EXT001', id: item.id, motivo: 'error-portal', detalle: expect.stringContaining('500'),
        })]);
        expect(archivos()).toEqual([]);
        expect(resumen()).toMatchObject({ level: 'warn', cuenta: { avisos: 1, escritos: 0 } });
    });

    test('C-12b (D-17): dos documentos del mismo proveedor hacen un solo GET en la llamada; la llamada siguiente lo repite', async () => {
        const a = makeForeignItem(1);
        const b = makeForeignItem(2);
        const { portal } = escenario({ facturas: [a, b] });

        await correr();
        expect(portal.calls).toHaveLength(1);
        expect(archivos()).toEqual([nombreDe(a), nombreDe(b)].sort());

        await correr();
        expect(portal.calls).toHaveLength(2);
    });

    test('C-12c: el error del GET también se guarda en la llamada: dos documentos del mismo proveedor, un GET y dos error-portal', async () => {
        const a = makeForeignItem(1);
        const b = makeForeignItem(2);
        const { portal } = escenario({ facturas: [a, b], fallasPortal: { [PROVIDER_ID]: 'ECONNRESET' } });

        const r = await correr();

        expect(portal.calls).toHaveLength(1);
        expect(r.documentos.map((d) => d.motivo)).toEqual(['error-portal', 'error-portal']);
        expect(avisos().map((a) => [a.level, a.folio, a.motivo])).toEqual([['error', 'EXT001', 'error-portal'], ['error', 'EXT002', 'error-portal']]);
    });

    test('C-13a (T-26-13): la clave del documento no coincide con la del proveedor → proveedor-distinto y sin archivo', async () => {
        const item = makeForeignItem(1);
        const { db } = escenario({
            facturas: [item],
            proveedores: { [PROVIDER_ID]: makeForeignProvider({ external_id: '514-9999' }) },
        });

        const r = await correr();

        expect(r.documentos[0]).toMatchObject({ resultado: 'aviso', motivo: 'proveedor-distinto', proveedor: '514-0114' });
        expect(db.calls.filter(esExistencia).map((c) => c.params.vendor.value)).toEqual(['514-0114']);
        expect(avisos()).toEqual([expect.objectContaining({
            level: 'warn', folio: 'EXT001', proveedor: '514-0114', motivo: 'proveedor-distinto', detalle: '514-9999',
        })]);
        expect(archivos()).toEqual([]);
    });

    test('C-13b: sin provider_external_id en el documento, el GET va primero y Sage se revisa con el external_id del proveedor', async () => {
        const item = makeForeignItem(1, { metadata: { provider_external_id: undefined } });
        const { db, portal } = escenario({
            facturas: [item],
            proveedores: { [PROVIDER_ID]: makeForeignProvider({ external_id: '568-0010' }) },
        });

        const r = await correr();

        expect(portal.calls).toHaveLength(1);
        expect(db.calls.filter(esExistencia).map((c) => c.params.vendor)).toEqual([{ type: 'VarChar', value: '568-0010' }]);
        expect(portalClient.get.mock.invocationCallOrder[0]).toBeLessThan(runParamQuery.mock.invocationCallOrder[0]);
        expect(r.documentos[0]).toMatchObject({ proveedor: '568-0010', resultado: 'escrito' });
        expect(leerXml(item)).toContain('external_id="568-0010"');
    });

    test('C-13c: un proveedor sin external_id cuando el documento sí trae clave también es proveedor-distinto (falla cerrado)', async () => {
        const item = makeForeignItem(1);
        escenario({
            facturas: [item],
            proveedores: { [PROVIDER_ID]: makeForeignProvider({ external_id: '' }) },
        });

        const r = await correr();

        expect(r.documentos[0]).toMatchObject({ resultado: 'aviso', motivo: 'proveedor-distinto' });
        expect(avisos()).toEqual([expect.objectContaining({ motivo: 'proveedor-distinto', proveedor: '514-0114', detalle: '' })]);
        expect(archivos()).toEqual([]);
    });
});

describe('downloadForeignDocs: IdBase de la addenda (D-12)', () => {
    test('C-14a: con dos escritos hay una sola consulta a FESAPARAM, contra FESA y con el RFC de la empresa como parámetro', async () => {
        const a = makeForeignItem(1);
        const b = makeForeignItem(2);
        const { db } = escenario({ facturas: [a, b] });

        await correr();

        const consultas = db.calls.filter(esIdBase);
        expect(consultas).toHaveLength(1);
        expect(consultas[0].db).toBe('FESA');
        expect(consultas[0].params).toEqual({ rfc: 'AAA010101AAB' });
        expect(consultas[0].sql).not.toContain('AAA010101AAB');
        expect(archivos()).toEqual([nombreDe(a), nombreDe(b)].sort());
    });

    test.each([
        ['NOT_FOUND', { AAA010101AAB: 'NOT_FOUND' }],
        ['sin renglón', {}],
        ['con idCia nulo (el COALESCE responde NOT_FOUND)', { AAA010101AAB: null }],
    ])('C-14b: IdBase %s → sin-idbase en cada candidato, con una sola consulta y sin archivos', async (_caso, idBases) => {
        const a = makeForeignItem(1);
        const b = makeForeignItem(2);
        const { db } = escenario({ facturas: [a, b], sage: { idBases } });

        const r = await correr();

        expect(r.documentos.map((d) => [d.resultado, d.motivo])).toEqual([['aviso', 'sin-idbase'], ['aviso', 'sin-idbase']]);
        expect(db.calls.filter(esIdBase)).toHaveLength(1);
        expect(avisos().map((x) => [x.level, x.folio, x.motivo])).toEqual([['warn', 'EXT001', 'sin-idbase'], ['warn', 'EXT002', 'sin-idbase']]);
        expect(archivos()).toEqual([]);
    });

    test('C-14c: si la consulta de IdBase falla → error-sql en error para cada candidato, con una sola consulta y sin archivos', async () => {
        const a = makeForeignItem(1);
        const b = makeForeignItem(2);
        const { db } = escenario({ facturas: [a, b], sage: { failOn: ({ kind }) => kind === 'idbase' } });

        const r = await correr();

        expect(r.documentos.map((d) => [d.resultado, d.motivo])).toEqual([['error-sql', 'error-sql'], ['error-sql', 'error-sql']]);
        expect(db.calls.filter(esIdBase)).toHaveLength(1);
        expect(avisos().map((x) => [x.level, x.folio, x.motivo])).toEqual([['error', 'EXT001', 'error-sql'], ['error', 'EXT002', 'error-sql']]);
        expect(archivos()).toEqual([]);
        expect(resumen()).toMatchObject({ level: 'warn', cuenta: { error_sql: 2, escritos: 0 } });
    });

    test('C-14d: si nada llega a escribirse no se consulta FESAPARAM', async () => {
        const yaEnSage = makeForeignItem(1);
        const antes = makeForeignItem(2, { metadata: { created_at: Date.parse('2026-11-15T12:00:00.000-06:00') } });
        const sinCuenta = makeForeignItem(3, { metadata: { provider_id: PROVIDER_ID_2 } });
        const { db } = escenario({
            facturas: [yaEnSage, antes, sinCuenta],
            sage: { docs: [{ vendor: '514-0114', folio: 'EXT001' }] },
            proveedores: { [PROVIDER_ID_2]: makeForeignProvider({ id: PROVIDER_ID_2, expedient: { bank_accounts: {} } }) },
        });

        const r = await correr();

        expect(r.documentos.map((d) => d.resultado)).toEqual(['ya-en-sage', 'antes-del-corte', 'aviso']);
        expect(db.calls.filter(esIdBase)).toEqual([]);
    });

    test('C-14e: el IdBase que responde FESAPARAM es el que lleva la addenda', async () => {
        const item = makeForeignItem(1);
        escenario({ facturas: [item], sage: { idBases: { AAA010101AAB: 'OTRABASE  ' } } });

        await correr();

        expect(leerXml(item)).toContain('IdBase="OTRABASE"');
    });
});

describe('downloadForeignDocs: datos reales del sandbox (REQ-26-04)', () => {
    test('C-15: la nota NCEXT001 (Aplicada) se escribe con TipoDeComprobante="E" y la factura EXT004 con "I"', async () => {
        config.foreignDocs.startDate = '2026-01-01';
        const leer = (nombre) => JSON.parse(fs.readFileSync(path.join(FIXTURES, nombre), 'utf8'));
        const nota = leer('notas-foreign.json').items.find((d) => d.identifier === 'NCEXT001');
        const factura = leer('documentos-foreign.json').items.find((d) => d.identifier === 'EXT004');
        const proveedores = leer('proveedores-foreign.json').proveedores;
        expect(nota.metadata.status).toBe('APPLIED');
        escenario({ facturas: [factura], notas: [nota], proveedores });

        const r = await correr();

        // NCEXT001 trae additional_info vacío: se escribe y deja aviso sin-oc.
        expect(r.documentos.map((d) => [d.tipo, d.folio, d.resultado, d.motivo])).toEqual([
            ['I', 'EXT004', 'escrito', null],
            ['E', 'NCEXT001', 'escrito', 'sin-oc'],
        ]);
        const xmlNota = leerXml(nota);
        expect(await atributo(xmlNota, 'cfdi:Comprobante', 'TipoDeComprobante')).toBe('E');
        expect(xmlNota).toBe(buildForeignXml({ tipo: 'E', documento: nota, proveedor: proveedores[nota.metadata.provider_id], empresa: EMPRESA }));
        const xmlFactura = leerXml(factura);
        expect(await atributo(xmlFactura, 'cfdi:Comprobante', 'TipoDeComprobante')).toBe('I');
        expect(xmlFactura).toContain('OrdenCompra="PO9001"');
        expect(resumen()).toMatchObject({ cuenta: { facturas: 1, notas: 1, escritos: 2, sin_oc: 1 } });
    });
});

describe('downloadForeignDocs: resumen, tope y configuración por llamada (REQ-26-13, D-16, D-32, D-01)', () => {
    test('C-16: un lote con un caso de cada resultado da contadores exactos, la partición se cumple y el resumen sale en warn', async () => {
        const antes = makeForeignItem(1, { metadata: { created_at: Date.parse('2026-11-15T12:00:00.000-06:00') } });
        const yaEnSage = makeForeignItem(2);
        const escrito = makeForeignItem(3);
        const sinOc = makeForeignItem(4, { metadata: { additional_info: additionalInfo('') } });
        const sinFolio = makeForeignItem(5, { identifier: '' });
        const errorSql = makeForeignItem(6);
        const sinCuenta = makeForeignItem(7, { metadata: { provider_id: PROVIDER_ID_2 } });
        const nota = makeForeignItem(8, { type: 'FOREIGN_CREDIT_NOTE' });
        const sinProcesar = makeForeignItem(9, { type: 'FOREIGN_CREDIT_NOTE' });
        escenario({
            facturas: [antes, yaEnSage, escrito, sinOc, sinFolio, errorSql, sinCuenta],
            notas: [nota, sinProcesar],
            sage: {
                docs: [{ vendor: '514-0114', folio: 'EXT002' }],
                failOn: ({ kind, params }) => kind === 'existencia' && params.folio.value === 'EXT006',
                // La consulta de la nota EXT008 (la sexta) se come el presupuesto: 80 % de 300 s.
                onQuery: ({ n }) => {
                    if (n === 6) ahora += 240000;
                },
            },
            proveedores: {
                [PROVIDER_ID]: makeForeignProvider(),
                [PROVIDER_ID_2]: makeForeignProvider({ id: PROVIDER_ID_2, expedient: { bank_accounts: {} } }),
            },
        });

        const r = await correr();

        expect(r.documentos.map((d) => [d.tipo, d.folio, d.resultado, d.motivo])).toEqual([
            ['I', 'EXT001', 'antes-del-corte', null],
            ['I', 'EXT002', 'ya-en-sage', null],
            ['I', 'EXT003', 'escrito', null],
            ['I', 'EXT004', 'escrito', 'sin-oc'],
            ['I', '', 'aviso', 'sin-folio'],
            ['I', 'EXT006', 'error-sql', 'error-sql'],
            ['I', 'EXT007', 'aviso', 'sin-cuenta'],
            ['E', 'EXT008', 'escrito', null],
            ['E', 'EXT009', 'sin-procesar', null],
        ]);
        expect(lineas().filter((l) => l.msg.startsWith('[EXTRANJEROS] '))).toEqual([{
            level: 'warn',
            msg: '[EXTRANJEROS] tenant=T1 facturas=7 notas=2 antes_del_corte=1 ya_en_sage=1 escritos=3 sin_oc=1 avisos=2 error_sql=1 sin_procesar=1 corte=presupuesto ms=240000',
        }]);
        const { cuenta } = r;
        expect(cuenta.facturas + cuenta.notas).toBe(
            cuenta.antes_del_corte + cuenta.ya_en_sage + cuenta.escritos + cuenta.avisos + cuenta.error_sql + cuenta.sin_procesar
        );
        expect(r.corte).toBe('presupuesto');
        // Una línea por anomalía, con su nivel: sin-oc y los avisos en warn, error-sql en error.
        expect(avisos().map((x) => [x.level, x.tipo, x.folio, x.motivo])).toEqual([
            ['warn', 'I', 'EXT004', 'sin-oc'],
            ['warn', 'I', '', 'sin-folio'],
            ['error', 'I', 'EXT006', 'error-sql'],
            ['warn', 'I', 'EXT007', 'sin-cuenta'],
        ]);
        expect(archivos()).toEqual([nombreDe(escrito), nombreDe(sinOc), nombreDe(nota)].sort());
    });

    test('C-17 (D-32): con stepTimeoutMs de 1000 y 300 ms por consulta se procesan 3 documentos; el resto queda sin-procesar y corte=presupuesto, en warn', async () => {
        config.schedule.stepTimeoutMs = 1000;
        const items = [1, 2, 3, 4, 5].map((n) => makeForeignItem(n));
        const { db } = escenario({
            facturas: items,
            sage: {
                onQuery: () => {
                    ahora += 300;
                },
            },
        });

        const r = await correr();

        expect(r.corte).toBe('presupuesto');
        expect(r.documentos.map((d) => d.resultado)).toEqual(['escrito', 'escrito', 'escrito', 'sin-procesar', 'sin-procesar']);
        expect(db.calls.filter(esExistencia)).toHaveLength(3);
        expect(archivos()).toEqual(items.slice(0, 3).map(nombreDe).sort());
        expect(avisos()).toEqual([]);
        expect(lineas().filter((l) => l.msg.startsWith('[EXTRANJEROS] '))).toEqual([{
            level: 'warn',
            msg: '[EXTRANJEROS] tenant=T1 facturas=5 notas=0 antes_del_corte=0 ya_en_sage=0 escritos=3 sin_oc=0 avisos=0 error_sql=0 sin_procesar=2 corte=presupuesto ms=900',
        }]);
    });

    test('C-17b: el presupuesto se lee en cada llamada; con 300 s los mismos cinco se procesan todos', async () => {
        const items = [1, 2, 3, 4, 5].map((n) => makeForeignItem(n));
        escenario({
            facturas: items,
            sage: {
                onQuery: () => {
                    ahora += 300;
                },
            },
        });

        const r = await correr();

        expect(r.corte).toBe('completo');
        expect(r.cuenta).toMatchObject({ escritos: 5, sin_procesar: 0 });
        expect(resumen()).toMatchObject({ level: 'info', corte: 'completo', ms: 1500 });
    });

    test('C-18a: la fecha de corte se lee en cada llamada', async () => {
        const item = makeForeignItem(1, { metadata: { created_at: Date.parse('2026-11-15T12:00:00.000-06:00') } });
        escenario({ facturas: [item] });

        const r1 = await correr();
        config.foreignDocs.startDate = '2026-11-01';
        const r2 = await correr();

        expect(r1.documentos[0].resultado).toBe('antes-del-corte');
        expect(r2.documentos[0].resultado).toBe('escrito');
        expect(getForeignInvoices.mock.calls.map((c) => c[1])).toEqual([{ createdFrom: '2026-12-01' }, { createdFrom: '2026-11-01' }]);
    });

    test.each([
        ['nula', () => { config.foreignDocs.startDate = null; }],
        ['sin la llave foreignDocs', () => { delete config.foreignDocs; }],
        ['que no existe en el calendario', () => { config.foreignDocs.startDate = '2026-02-30'; }],
    ])('C-18b: sin fecha de corte real (%s) rechaza nombrando FOREIGN_DOCS_START_DATE y no pide nada al portal', async (_caso, preparar) => {
        escenario({ facturas: [makeForeignItem(1)] });
        preparar();

        await expect(correr()).rejects.toThrow(/FOREIGN_DOCS_START_DATE/);
        expect(getForeignInvoices).not.toHaveBeenCalled();
        expect(getForeignCreditNotes).not.toHaveBeenCalled();
        expect(archivos()).toEqual([]);
    });

    test('C-18c: una empresa que no existe y la falta de carpeta de descargas rechazan: son fallas de configuración', async () => {
        escenario({ facturas: [makeForeignItem(1)] });

        await expect(correr(3)).rejects.toThrow(/empresa/);
        config.paths.downloads = '';
        await expect(correr(0)).rejects.toThrow(/DOWNLOADS_PATH/);
        expect(getForeignInvoices).not.toHaveBeenCalled();
    });

    test('C-18d: la empresa, su base y su nombre se leen en cada llamada', async () => {
        const item = makeForeignItem(1);
        escenario({ facturas: [item] });
        await correr();

        config.portal.tenants = [{ id: 'T9', key: 'k9', secret: 's9', database: 'COPDAT2', externalId: 'BBB010101BBB' }];
        config.app.company = 'OTRA EMPRESA SA DE CV';
        const dirAnterior = config.paths.downloads;
        config.paths.downloads = fs.mkdtempSync(path.join(TMP_ROOT, 'caso-'));
        const { db, portal } = escenario({ facturas: [item], sage: { tenantDb: 'COPDAT2', idBases: { BBB010101BBB: 'COPDAT2' } } });

        const r = await correr();

        expect(r.tenant).toBe('T9');
        expect(db.calls.filter(esExistencia).map((c) => c.db)).toEqual(['COPDAT2']);
        expect(db.calls.filter(esIdBase).map((c) => c.params)).toEqual([{ rfc: 'BBB010101BBB' }]);
        expect(portal.calls.map((c) => [c.tenant, c.headers])).toEqual([['T9', { PDPTenantKey: 'k9', PDPTenantSecret: 's9' }]]);
        const xml = leerXml(item);
        expect(await atributo(xml, 'cfdi:Receptor', 'Rfc')).toBe('BBB010101BBB');
        expect(await atributo(xml, 'cfdi:Receptor', 'Nombre')).toBe('OTRA EMPRESA SA DE CV');
        expect(xml).toContain('IdBase="COPDAT2"');
        expect(archivos(dirAnterior)).toEqual([nombreDe(item)]);
    });

    test('C-19 (T-26-04): un folio con salto de línea deja una sola línea con el valor escapado; un valor largo se corta a 64', async () => {
        const conSalto = makeForeignItem(1, { identifier: 'A\nB' });
        const larguisimo = makeForeignItem(2, { identifier: 'X'.repeat(100) });
        escenario({
            facturas: [conSalto, larguisimo],
            proveedores: { [PROVIDER_ID]: makeForeignProvider({ expedient: { bank_accounts: {} } }) },
        });

        await correr();

        const todas = lineas();
        expect(todas).toHaveLength(3);
        for (const linea of todas) {
            expect(linea.msg).not.toMatch(/[\r\n]/);
        }
        const [primero, segundo] = todas.filter((l) => l.msg.startsWith('[EXTRANJEROS-AVISO]'));
        expect(primero.msg).toContain('folio="A\\nB"');
        expect(parseAviso(primero.msg)).toMatchObject({ folio: 'A\nB', motivo: 'sin-cuenta' });
        expect(parseAviso(segundo.msg)).toMatchObject({ folio: 'X'.repeat(64), motivo: 'folio-largo' });
    });
});

describe('C-20: fuente del controlador (D-31, S-3, S-4, D-09, D-34)', () => {
    function fuente() {
        return fs.readFileSync(SRC_FILE, 'utf8');
    }

    test('C-20a: sin temporizadores, listeners, procesos hijos, console.log, runQuery ni Map/Set de módulo', () => {
        const src = fuente();
        expect(src).not.toMatch(/setTimeout\(|setInterval\(|addListener|new EventEmitter|child_process|axios\.create|console\.log/);
        expect(src).not.toMatch(/\brunQuery\(/);
        expect(src).not.toMatch(/^(const|let|var)\s[^=]*=\s*new (Map|Set)\(/m);
    });

    test('C-20b: las constantes de SQL no interpolan nada: ningún valor entra al texto de la consulta', () => {
        const src = fuente();
        for (const marca of ['const EXISTENCIA', 'const IDBASE_SQL']) {
            const inicio = src.indexOf(marca);
            expect(inicio).toBeGreaterThanOrEqual(0);
            const rebanada = src.slice(inicio, src.indexOf(';\n', inicio));
            // La rebanada no está vacía: trae la consulta con sus marcadores.
            expect(rebanada).toMatch(/@(vendor|rfc)\b/);
            expect(rebanada).not.toContain('${');
            expect(rebanada).not.toContain('`');
        }
        const { EXISTENCIA } = controlador();
        expect(EXISTENCIA.sql).toMatch(/@vendor\b/);
        expect(EXISTENCIA.sql).toMatch(/@folio\b/);
        expect(EXISTENCIA.sql).not.toContain('${');
    });

    test('C-20c: EXISTENCIA es la consulta de Hortensia del 2026-12-10 (D-08), describe sus columnas, VarChar para las char, y FOLIO_MAX_LENGTH es el menor largo de folio', () => {
        const { EXISTENCIA, FOLIO_MAX_LENGTH } = controlador();
        expect(EXISTENCIA.provisional).toBe(false);
        expect(fuente()).not.toMatch(/PROVISIONAL/);
        // Su conteo, envuelto para devolver un solo renglón existe (NREG >= 1 es > 0), y solo lectura (T-26-32).
        expect(EXISTENCIA.sql).toBe('SELECT CASE WHEN (SELECT COUNT(*) AS NREG FROM APIBH' +
            ' WHERE IDVEND = @vendor AND IDINVC = @folio AND ERRENTRY = 0) > 0 THEN 1 ELSE 0 END AS existe');
        expect(EXISTENCIA.sql).not.toMatch(/\b(INSERT|UPDATE|DELETE|MERGE|EXEC|DROP|ALTER|TRUNCATE)\b|;/i);
        expect(EXISTENCIA.columnas).toEqual([
            { tabla: 'APIBH', columna: 'IDVEND', parametro: 'vendor', tipo: 'char', largo: 12 },
            { tabla: 'APIBH', columna: 'IDINVC', parametro: 'folio', tipo: 'char', largo: 22 },
        ]);
        expect(Object.isFrozen(EXISTENCIA)).toBe(true);
        expect(Object.isFrozen(EXISTENCIA.paramTipos)).toBe(true);
        expect(Object.isFrozen(EXISTENCIA.columnas)).toBe(true);
        expect(Object.keys(EXISTENCIA.paramTipos).sort()).toEqual(['folio', 'vendor']);
        expect(EXISTENCIA.columnas.length).toBeGreaterThan(0);
        for (const columna of EXISTENCIA.columnas) {
            expect(Object.isFrozen(columna)).toBe(true);
            expect(columna).toEqual({
                tabla: expect.any(String),
                columna: expect.any(String),
                parametro: expect.stringMatching(/^(vendor|folio)$/),
                tipo: expect.stringMatching(/^n?(var)?char$/),
                largo: expect.any(Number),
            });
            expect(EXISTENCIA.sql).toMatch(new RegExp('\\b' + columna.tabla + '\\b'));
            expect(EXISTENCIA.sql).toMatch(new RegExp('\\b' + columna.columna + ' = @' + columna.parametro + '\\b'));
            expect(EXISTENCIA.paramTipos[columna.parametro]).toBe(/^n/.test(columna.tipo) ? 'NVarChar' : 'VarChar');
        }
        const largosDeFolio = EXISTENCIA.columnas.filter((c) => c.parametro === 'folio').map((c) => c.largo);
        expect(FOLIO_MAX_LENGTH).toBe(Math.min(...largosDeFolio));
        expect(FOLIO_MAX_LENGTH).toBe(22);
    });

    test('C-20d: exporta solo downloadForeignDocs, EXISTENCIA y FOLIO_MAX_LENGTH', () => {
        expect(Object.keys(controlador()).sort()).toEqual(['EXISTENCIA', 'FOLIO_MAX_LENGTH', 'downloadForeignDocs']);
    });
});
