/**
 * Pruebas de src/scripts/foreign-docs-query.js (fase 26, plan 26-07; REQ-26-14, D-18 a D-20, D-09,
 * D-34, D-35): el ensayo de solo lectura del paso de documentos extranjeros, como po-query.js para
 * las OCs.
 *
 * Qué fija:
 *   - S-01: los argumentos --index y --corte, con = o con espacio, y un renglón por cada problema.
 *   - S-02 / S-07 (D-18): los XML quedan en <home>/ensayo-extranjeros/<AAAA-MM-DD_HHMM>/, en hora de
 *     México y una carpeta nueva por corrida, y DOWNLOADS_PATH no cambia; con el interruptor apagado.
 *   - S-03 / S-04 (D-20): por omisión la fecha de corte del .env; --corte la sustituye solo en esa
 *     corrida; sin ninguna de las dos, el script lo dice y no corre.
 *   - S-05: un índice fuera de rango dice el rango válido.
 *   - S-06 (HANDOFF §6, T-26-29): solo SELECT y solo GET.
 *   - S-08 (D-09, D-34): el bloque de columnas, contra INFORMATION_SCHEMA.COLUMNS y con parámetros.
 *   - S-09 (D-35): la guarda require.main, process.exitCode y las dos exportaciones.
 *   - S-10 / S-11 (D-19, T-26-31): la tabla por documento, el sobre de error de una falla inesperada,
 *     y el pool que se cierra una vez en cada corrida.
 *
 * Dobles, calcados de tests/scripts/daily-summary-preview.test.js: config (con la carpeta temporal
 * de la suite creada en la fábrica y el interruptor apagado), LogGenerator, SQLServerConnection
 * (runParamQuery, closePool y un runQuery que no debe usarse), los dos listados de GetTypesCFDI y
 * PortalClient con SOLO get. runParamQuery delega en createSageParamDb de
 * tests/helpers/foreignDocsFakes.js y responde aparte las consultas a INFORMATION_SCHEMA.COLUMNS. El
 * controlador y ForeignXmlBuilder van REALES: el ensayo recorre el mismo camino que el ciclo (D-01).
 * Cada caso tiene dos carpetas reales, hermanas: A, la de descargas, y B, el home del usuario. El
 * reloj es un espía de Date.now: las 10:05:30 de México del 8 de diciembre de 2026.
 *
 * Prueba negativa (S-6 / D-24): contra origin/master DEBEN FALLAR todas: el script no existe. En
 * esta rama, antes del script, también: cada caso lo carga por su cuenta.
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
        paths: { downloads: fs.mkdtempSync(path.join(os.tmpdir(), 'sc-ext-query-')) },
        app: { company: 'EMPRESA DE PRUEBA SA DE CV', timezone: 'America/Mexico_City' },
        schedule: { stepTimeoutMs: 300000 },
        foreignDocs: { enabled: false, startDate: null },
    };
});

jest.mock('../../src/utils/LogGenerator', () => ({ logGenerator: jest.fn() }));

jest.mock('../../src/utils/SQLServerConnection', () => ({
    runParamQuery: jest.fn(),
    closePool: jest.fn(),
    runQuery: jest.fn(),
}));

jest.mock('../../src/utils/GetTypesCFDI', () => ({
    getForeignInvoices: jest.fn(),
    getForeignCreditNotes: jest.fn(),
}));

jest.mock('../../src/utils/PortalClient', () => ({ get: jest.fn() }));

const fs = require('fs');
const os = require('os');
const path = require('path');

const config = require('../../src/config');
const { logGenerator } = require('../../src/utils/LogGenerator');
const { runParamQuery, closePool, runQuery } = require('../../src/utils/SQLServerConnection');
const { getForeignInvoices, getForeignCreditNotes } = require('../../src/utils/GetTypesCFDI');
const portalClient = require('../../src/utils/PortalClient');
const { EXISTENCIA } = require('../../src/controller/ForeignDocs_Downloader');
const { buildForeignXml } = require('../../src/utils/ForeignXmlBuilder');
const {
    PROVIDER_ID,
    EMPRESA_RFC,
    logLines,
    makeForeignItem,
    makeForeignProvider,
    createSageParamDb,
    createProviderPortal,
} = require('../helpers/foreignDocsFakes');

const SCRIPT_FILE = path.join(__dirname, '../../src/scripts/foreign-docs-query.js');
const TENANT = Object.freeze({ id: 'T1', key: 'k1', secret: 's1', database: 'COPDAT', externalId: EMPRESA_RFC });
const EMPRESA = Object.freeze({ rfc: EMPRESA_RFC, nombre: 'EMPRESA DE PRUEBA SA DE CV', idBase: 'COPDAT' });

// La carpeta que creó el doble de config; las carpetas A y B de cada caso viven dentro de ella.
const TMP_ROOT = config.paths.downloads;

// 10:05:30 de México (UTC-6): el sello de la carpeta del ensayo es 2026-12-08_1005.
const AHORA = Date.parse('2026-12-08T16:05:30.000Z');
const SELLO = '2026-12-08_1005';

let A;
let B;
let ahora;
let reloj;
let salidaLog;
let salidaTabla;

/** El script, cargado en cada caso: sin él, cada caso falla por sí solo (S-6). */
function script() {
    return require('../../src/scripts/foreign-docs-query');
}

/** Una corrida con el home en B y --corte 2026-12-01, salvo lo que cambie el caso. */
function correr(opciones = {}) {
    return script().runForeignDocsQuery({ index: 0, corte: '2026-12-01', outRoot: B, ...opciones });
}

/** Tipo y largo de cada columna de EXISTENCIA como los daría INFORMATION_SCHEMA, con cambios. */
function columnasComoDice(cambios = {}) {
    const reales = {};
    for (const c of EXISTENCIA.columnas) {
        reales[`${c.tabla}.${c.columna}`] = { tipo: c.tipo, largo: c.largo };
    }
    return { ...reales, ...cambios };
}

/**
 * Instala los listados, el modelo de Sage, el de INFORMATION_SCHEMA.COLUMNS y el del portal.
 *
 * INFORMATION_SCHEMA modela SQL Server: cada base tiene el suyo y las tablas de Sage solo están en la
 * de la empresa (COPDAT), así que en otra base no hay renglones. Solo reconoce la consulta con los
 * alias tipo y largo y con CHARACTER_MAXIMUM_LENGTH (el largo en caracteres, D-34); cualquier otra
 * consulta a INFORMATION_SCHEMA lanza «SQL no modelado». reales[tabla.columna] = null quita la
 * columna. Devuelve { db, columnas, portal }: columnas guarda cada consulta { sql, params, base }.
 */
function escenario({ facturas = [], notas = [], sage = {}, reales = columnasComoDice(), fallaColumnas = null } = {}) {
    getForeignInvoices.mockResolvedValue(facturas);
    getForeignCreditNotes.mockResolvedValue(notas);
    const db = createSageParamDb(sage);
    const columnas = [];
    runParamQuery.mockImplementation(async (sql, params, base) => {
        if (/INFORMATION_SCHEMA\.COLUMNS/i.test(sql)) {
            await Promise.resolve();
            columnas.push({ sql, params, base });
            if (!/DATA_TYPE AS tipo/.test(sql) || !/CHARACTER_MAXIMUM_LENGTH AS largo/.test(sql)) {
                throw new Error('SQL no modelado');
            }
            if (fallaColumnas !== null) {
                throw new Error(fallaColumnas);
            }
            if (base !== 'COPDAT') {
                return { recordset: [] };
            }
            const fila = reales[`${params.tabla.value}.${params.columna.value}`];
            return { recordset: fila ? [{ tipo: fila.tipo, largo: fila.largo }] : [] };
        }
        return db.runParamQuery(sql, params, base);
    });
    const portal = createProviderPortal({ providers: { [PROVIDER_ID]: makeForeignProvider() } });
    portalClient.get.mockImplementation(portal.get);
    return { db, columnas, portal };
}

function archivos(dir) {
    return fs.existsSync(dir) ? fs.readdirSync(dir).sort() : [];
}

function nombreDe(item) {
    return `EXT_${item.id}.xml`;
}

/** Todos los archivos bajo una carpeta, con su ruta relativa. */
function todoBajo(dir) {
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir, { recursive: true })
        .filter((relativa) => fs.statSync(path.join(dir, relativa)).isFile())
        .sort();
}

/** No se pidió nada al portal ni a Sage. */
function nadaSeConsulto() {
    expect(getForeignInvoices).not.toHaveBeenCalled();
    expect(getForeignCreditNotes).not.toHaveBeenCalled();
    expect(runParamQuery).not.toHaveBeenCalled();
    expect(portalClient.get).not.toHaveBeenCalled();
}

/** Lo que el script escribió en la consola, en un solo texto. */
function consola() {
    return salidaLog.mock.calls.map((args) => args.map(String).join(' ')).join('\n');
}

beforeEach(() => {
    jest.clearAllMocks();
    config.portal.tenants = [{ ...TENANT }];
    config.foreignDocs = { enabled: false, startDate: null };
    config.schedule.stepTimeoutMs = 300000;
    config.app.company = 'EMPRESA DE PRUEBA SA DE CV';
    A = fs.mkdtempSync(path.join(TMP_ROOT, 'descargas-'));
    B = fs.mkdtempSync(path.join(TMP_ROOT, 'home-'));
    config.paths.downloads = A;
    ahora = AHORA;
    reloj = jest.spyOn(Date, 'now').mockImplementation(() => ahora);
    salidaLog = jest.spyOn(console, 'log').mockImplementation(() => {});
    salidaTabla = jest.spyOn(console, 'table').mockImplementation(() => {});
    closePool.mockResolvedValue(undefined);
    runQuery.mockImplementation(() => {
        throw new Error('runQuery no se usa en el ensayo');
    });
    escenario();
});

afterEach(() => {
    reloj.mockRestore();
    salidaLog.mockRestore();
    salidaTabla.mockRestore();
});

afterAll(() => {
    fs.rmSync(TMP_ROOT, { recursive: true, force: true });
});

describe('parseForeignQueryArgs (S-01)', () => {
    test.each([
        [['--index=0'], { index: 0, corte: null }],
        [['--index', '0'], { index: 0, corte: null }],
        [['--index=2'], { index: 2, corte: null }],
        [['--index=0', '--corte', '2026-12-01'], { index: 0, corte: '2026-12-01' }],
        [['--corte=2026-12-01', '--index', '0'], { index: 0, corte: '2026-12-01' }],
    ])('S-01a: %j se lee sin errores', (argv, esperado) => {
        expect(script().parseForeignQueryArgs(argv)).toEqual({ ...esperado, errors: [] });
    });

    test.each([
        [[], /falta --index/],
        [['--index=x'], /--index debe ser un número entero/],
        [['--index=-1'], /--index debe ser un número entero/],
        [['--index', '-1'], /--index debe ser un número entero/],
        [['--index=1.5'], /--index debe ser un número entero/],
        [['--index'], /--index necesita un valor/],
        [['--index='], /--index necesita un valor/],
        [['--index=0', '--apply'], /argumento no reconocido: --apply/],
        [['--index=0', 'COPDAT'], /argumento no reconocido: COPDAT/],
        [['--index=0', '--index=1'], /--index va una sola vez/],
        [['--index=0', '--corte', '2026-12-01', '--corte=2026-12-02'], /--corte va una sola vez/],
        [['--index=0', '--corte', '2026-02-30'], /--corte debe ser una fecha real AAAA-MM-DD/],
        [['--index=0', '--corte=01/12/2026'], /--corte debe ser una fecha real AAAA-MM-DD/],
        [['--index=0', '--corte'], /--corte necesita un valor/],
    ])('S-01b: %j deja un renglón que nombra el problema', (argv, problema) => {
        const r = script().parseForeignQueryArgs(argv);
        expect(r.errors.some((renglon) => problema.test(renglon))).toBe(true);
    });

    test('S-01c: un argumento que no es arreglo no truena: falta --index', () => {
        expect(script().parseForeignQueryArgs(undefined)).toEqual({
            index: null, corte: null, errors: [expect.stringMatching(/falta --index/)],
        });
    });
});

describe('runForeignDocsQuery: la carpeta del ensayo (S-02, S-07, D-18)', () => {
    test('S-02: con el interruptor apagado y --corte, los XML quedan en <home>/ensayo-extranjeros/<AAAA-MM-DD_HHMM>/ y DOWNLOADS_PATH no cambia', async () => {
        const factura = makeForeignItem(1);
        const nota = makeForeignItem(2, { type: 'FOREIGN_CREDIT_NOTE', metadata: { type: 'FOREIGN_CREDIT_NOTE', status: 'APPLIED' } });
        escenario({ facturas: [factura], notas: [nota] });
        const antes = archivos(A);

        const env = await correr();

        const carpeta = path.join(B, 'ensayo-extranjeros', SELLO);
        expect(env.success).toBe(true);
        expect(env.errors).toEqual([]);
        expect(env.meta.tenant).toBe('T1');
        expect(env.data).toMatchObject({
            tenant: 'T1',
            modo: 'ensayo',
            corte: '2026-12-01',
            fuenteCorte: '--corte',
            recorrido: 'completo',
            outDir: carpeta,
            cuenta: { facturas: 1, notas: 1, escritos: 2, ya_en_sage: 0, avisos: 0, error_sql: 0, sin_procesar: 0 },
        });
        expect(env.data.documentos.map((d) => [d.tipo, d.folio, d.resultado, d.archivo])).toEqual([
            ['I', 'EXT001', 'escrito', path.join(carpeta, nombreDe(factura))],
            ['E', 'EXT002', 'escrito', path.join(carpeta, nombreDe(nota))],
        ]);
        expect(archivos(carpeta)).toEqual([nombreDe(factura), nombreDe(nota)].sort());
        expect(fs.readFileSync(path.join(carpeta, nombreDe(factura)), 'utf8'))
            .toBe(buildForeignXml({ tipo: 'I', documento: factura, proveedor: makeForeignProvider(), empresa: EMPRESA }));

        // DOWNLOADS_PATH tiene lo mismo antes y después (nada), y en el home solo está la carpeta del ensayo.
        expect(antes).toEqual([]);
        expect(archivos(A)).toEqual(antes);
        expect(fs.readdirSync(B)).toEqual(['ensayo-extranjeros']);
        expect(closePool).toHaveBeenCalledTimes(1);
        expect(config.foreignDocs).toEqual({ enabled: false, startDate: null });

        // Las líneas del paso en ForeignDocs.log llevan la marca del ensayo.
        const lineas = logLines(logGenerator);
        expect(lineas.length).toBeGreaterThan(0);
        for (const linea of lineas) {
            expect(linea.msg.endsWith(' modo=ensayo')).toBe(true);
        }
    });

    test('S-02b: sin outRoot la carpeta va bajo os.homedir()', async () => {
        escenario({ facturas: [makeForeignItem(1)] });
        const home = jest.spyOn(os, 'homedir').mockReturnValue(B);
        try {
            const env = await script().runForeignDocsQuery({ index: 0, corte: '2026-12-01' });

            expect(env.success).toBe(true);
            expect(env.data.outDir).toBe(path.join(B, 'ensayo-extranjeros', SELLO));
            expect(home).toHaveBeenCalled();
        } finally {
            home.mockRestore();
        }
    });

    test('S-07: dos corridas en el mismo minuto crean dos carpetas, …_HHMM y …_HHMM-2, y una tercera …_HHMM-3', async () => {
        const item = makeForeignItem(1);
        escenario({ facturas: [item] });

        const primera = await correr();
        const segunda = await correr();
        const tercera = await correr();

        const base = path.join(B, 'ensayo-extranjeros');
        expect([primera, segunda, tercera].map((env) => env.data.outDir)).toEqual([
            path.join(base, SELLO),
            path.join(base, `${SELLO}-2`),
            path.join(base, `${SELLO}-3`),
        ]);
        expect(archivos(base)).toEqual([SELLO, `${SELLO}-2`, `${SELLO}-3`]);
        for (const env of [primera, segunda, tercera]) {
            expect(archivos(env.data.outDir)).toEqual([nombreDe(item)]);
        }
        expect(closePool).toHaveBeenCalledTimes(3);
    });

    test('S-07b: el sello está en hora de México: a las 03:30 UTC del 9-dic todavía es el 8-dic a las 21:30', async () => {
        ahora = Date.parse('2026-12-09T03:30:00.000Z');
        escenario({ facturas: [makeForeignItem(1)] });

        const env = await correr();

        expect(env.data.outDir).toBe(path.join(B, 'ensayo-extranjeros', '2026-12-08_2130'));
    });
});

describe('runForeignDocsQuery: la fecha de corte (S-03, S-04, D-20)', () => {
    test('S-03: sin --corte y sin FOREIGN_DOCS_START_DATE, errorResult que nombra las dos; no consulta, no crea nada y cierra el pool', async () => {
        escenario({ facturas: [makeForeignItem(1)] });

        const env = await correr({ corte: null });

        expect(env.success).toBe(false);
        expect(env.data).toBeNull();
        expect(env.errors.join(' ')).toMatch(/FOREIGN_DOCS_START_DATE/);
        expect(env.errors.join(' ')).toMatch(/--corte/);
        expect(env.summary).toMatch(/fecha de corte/);
        nadaSeConsulto();
        expect(fs.readdirSync(B)).toEqual([]);
        expect(archivos(A)).toEqual([]);
        expect(closePool).toHaveBeenCalledTimes(1);
    });

    test('S-04: sin --corte usa FOREIGN_DOCS_START_DATE del .env', async () => {
        config.foreignDocs = { enabled: false, startDate: '2026-12-01' };
        escenario({ facturas: [makeForeignItem(1)] });

        const env = await correr({ corte: undefined });

        expect(env.success).toBe(true);
        expect(env.data).toMatchObject({ corte: '2026-12-01', fuenteCorte: 'FOREIGN_DOCS_START_DATE' });
        expect(getForeignInvoices).toHaveBeenCalledWith(0, { createdFrom: '2026-12-01' });
        expect(getForeignCreditNotes).toHaveBeenCalledWith(0, { createdFrom: '2026-12-01' });
        expect(env.data.documentos[0].resultado).toBe('escrito');
    });

    test('S-04b: --corte sustituye la del .env solo en esa corrida; la config no cambia', async () => {
        config.foreignDocs = { enabled: true, startDate: '2026-12-01' };
        const item = makeForeignItem(1, { metadata: { created_at: Date.parse('2026-11-20T12:00:00.000-06:00') } });
        escenario({ facturas: [item] });

        const env = await correr({ corte: '2026-11-15' });

        expect(env.data).toMatchObject({ corte: '2026-11-15', fuenteCorte: '--corte' });
        expect(env.data.documentos[0]).toMatchObject({ resultado: 'escrito' });
        expect(getForeignInvoices).toHaveBeenCalledWith(0, { createdFrom: '2026-11-15' });
        expect(config.foreignDocs).toEqual({ enabled: true, startDate: '2026-12-01' });
    });

    test('S-04c: llamada directa con un --corte que no es fecha real: errorResult que la nombra, sin consultar ni crear nada', async () => {
        const env = await correr({ corte: '2026-02-30' });

        expect(env.success).toBe(false);
        expect(env.errors.join(' ')).toContain('2026-02-30');
        nadaSeConsulto();
        expect(fs.readdirSync(B)).toEqual([]);
        expect(closePool).toHaveBeenCalledTimes(1);
    });
});

describe('runForeignDocsQuery: el índice de la empresa (S-05)', () => {
    test.each([[1], [-1], [1.5], [null], [undefined], ['0']])('S-05: --index %p fuera de rango da errorResult con el rango válido', async (index) => {
        const env = await correr({ index });

        expect(env.success).toBe(false);
        expect(env.errors.join(' ')).toMatch(/el rango válido es 0 a 0/);
        nadaSeConsulto();
        expect(fs.readdirSync(B)).toEqual([]);
        expect(closePool).toHaveBeenCalledTimes(1);
    });

    test('S-05b: con dos empresas el rango es 0 a 1, y la segunda corre contra su base', async () => {
        config.portal.tenants = [{ ...TENANT }, { id: 'T2', key: 'k2', secret: 's2', database: 'COPDAT', externalId: EMPRESA_RFC }];

        const fuera = await correr({ index: 2 });
        const dentro = await correr({ index: 1 });

        expect(fuera.errors.join(' ')).toMatch(/el rango válido es 0 a 1/);
        expect(dentro.success).toBe(true);
        expect(dentro.data.tenant).toBe('T2');
        expect(dentro.meta.tenant).toBe('T2');
        expect(getForeignInvoices).toHaveBeenCalledWith(1, { createdFrom: '2026-12-01' });
    });
});

describe('runForeignDocsQuery: solo lectura (S-06, HANDOFF §6)', () => {
    test('S-06: solo SELECT a Sage y FESA, solo GET de proveedores al portal, nunca runQuery y nada en DOWNLOADS_PATH', async () => {
        const yaEnSage = makeForeignItem(1);
        const nueva = makeForeignItem(2);
        const { db, columnas } = escenario({ facturas: [yaEnSage, nueva], sage: { docs: [{ vendor: '514-0114', folio: 'EXT001' }] } });

        const env = await correr();

        expect(env.success).toBe(true);
        expect(env.data.documentos.map((d) => d.resultado)).toEqual(['ya-en-sage', 'escrito']);
        const sqls = runParamQuery.mock.calls.map(([sql]) => sql);
        expect(sqls).toHaveLength(db.calls.length + columnas.length);
        expect(sqls.length).toBeGreaterThan(EXISTENCIA.columnas.length);
        for (const sql of sqls) {
            expect(sql).toMatch(/^\s*SELECT\b/i);
            expect(sql).not.toMatch(/\b(INSERT|UPDATE|DELETE|MERGE)\b/i);
        }
        expect(Object.keys(portalClient)).toEqual(['get']);
        expect(portalClient.get).toHaveBeenCalled();
        for (const [url] of portalClient.get.mock.calls) {
            expect(url).toMatch(/^http:\/\/test\/api\/1\.0\/extern\/tenants\/T1\/providers\/[0-9a-f]{24}$/);
        }
        expect(runQuery).not.toHaveBeenCalled();
        expect(archivos(A)).toEqual([]);
    });
});

describe('runForeignDocsQuery: el bloque de columnas (S-08, D-09, D-34)', () => {
    test('S-08a: si INFORMATION_SCHEMA dice lo mismo que EXISTENCIA, todas coinciden; consulta con parámetros y contra la base de la empresa', async () => {
        const { columnas: consultas } = escenario();

        const env = await correr();

        expect(env.success).toBe(true);
        expect(env.data.columnasError).toBeNull();
        expect(env.data.columnas).toEqual(EXISTENCIA.columnas.map((c) => ({
            tabla: c.tabla,
            columna: c.columna,
            esperado: `${c.tipo}(${c.largo})`,
            real: `${c.tipo}(${c.largo})`,
            coincide: true,
        })));
        expect(env.summary).toContain(`las ${EXISTENCIA.columnas.length} coinciden`);
        expect(env.summary).not.toMatch(/NO coincide/);

        expect(consultas).toHaveLength(EXISTENCIA.columnas.length);
        consultas.forEach((consulta, i) => {
            const esperada = EXISTENCIA.columnas[i];
            expect(consulta.base).toBe('COPDAT');
            expect(consulta.params).toEqual({
                tabla: { type: 'VarChar', value: esperada.tabla },
                columna: { type: 'VarChar', value: esperada.columna },
            });
            // La tabla y la columna viajan como parámetros: el texto es siempre el mismo.
            expect(consulta.sql).toBe(consultas[0].sql);
            expect(consulta.sql).not.toContain(esperada.tabla);
            expect(consulta.sql).not.toContain(esperada.columna);
        });
        expect(consultas[0].sql).toMatch(/@tabla\b/);
        expect(consultas[0].sql).toMatch(/@columna\b/);
        expect(consultas[0].sql).not.toMatch(/COL_LENGTH/);
    });

    test('S-08b: con la primera columna de folio (hoy APIBH.IDINVC) como nvarchar(22), ese renglón no coincide y el resumen lo dice', async () => {
        const folio = EXISTENCIA.columnas.find((c) => c.parametro === 'folio');
        const nombre = `${folio.tabla}.${folio.columna}`;
        escenario({ reales: columnasComoDice({ [nombre]: { tipo: 'nvarchar', largo: 22 } }) });

        const env = await correr();

        expect(env.success).toBe(true);
        const filas = env.data.columnas;
        expect(filas.filter((f) => !f.coincide)).toEqual([{
            tabla: folio.tabla,
            columna: folio.columna,
            esperado: `${folio.tipo}(${folio.largo})`,
            real: 'nvarchar(22)',
            coincide: false,
        }]);
        expect(filas.filter((f) => f.coincide)).toHaveLength(EXISTENCIA.columnas.length - 1);
        expect(env.summary).toContain(`1 de ${EXISTENCIA.columnas.length} NO coinciden`);
        expect(env.summary).toContain(nombre);
    });

    test('S-08c: una columna que no existe sale real «no existe» y no coincide', async () => {
        const primera = EXISTENCIA.columnas[0];
        escenario({ reales: columnasComoDice({ [`${primera.tabla}.${primera.columna}`]: null }) });

        const env = await correr();

        expect(env.data.columnas[0]).toMatchObject({ tabla: primera.tabla, columna: primera.columna, real: 'no existe', coincide: false });
        expect(env.summary).toContain('NO coinciden');
    });

    test('S-08d: si las consultas de columnas fallan, el sobre sigue success con columnasError; los documentos sí se revisaron', async () => {
        const item = makeForeignItem(1);
        escenario({ facturas: [item], fallaColumnas: "Login failed for user 'lector'" });

        const env = await correr();

        expect(env.success).toBe(true);
        expect(env.data.columnas).toBeNull();
        expect(env.data.columnasError).toContain('Login failed');
        expect(env.summary).toMatch(/no se pudieron revisar/);
        expect(env.data.documentos[0].resultado).toBe('escrito');
        expect(closePool).toHaveBeenCalledTimes(1);
    });
});

describe('runForeignDocsQuery: lo que muestra (S-10, D-19)', () => {
    test('S-10: una tabla por documento con tipo, folio, proveedor, moneda, total, resultado y motivo; la de columnas; y una línea con los conteos y la carpeta', async () => {
        const buena = makeForeignItem(1);
        const conAviso = makeForeignItem(2, { currency: 'US' });
        escenario({ facturas: [buena, conAviso] });

        const env = await correr();

        const tablas = salidaTabla.mock.calls.map(([filas]) => filas);
        expect(tablas).toHaveLength(2);
        const [documentos, columnas] = tablas;
        expect(documentos).toEqual([
            { tipo: 'I', folio: 'EXT001', proveedor: '514-0114', moneda: 'USD', total: 1001, resultado: 'escrito', motivo: '' },
            { tipo: 'I', folio: 'EXT002', proveedor: '514-0114', moneda: 'US', total: 1002, resultado: 'aviso', motivo: 'moneda-invalida' },
        ]);
        expect(Object.keys(documentos[0])).toEqual(['tipo', 'folio', 'proveedor', 'moneda', 'total', 'resultado', 'motivo']);
        expect(columnas).toEqual(env.data.columnas);

        expect(env.summary).toMatch(/2 facturas y 0 notas/);
        expect(env.summary).toMatch(/se escribirían 1\b/);
        expect(env.summary).toMatch(/con aviso 1\b/);
        expect(env.summary).toContain(env.data.outDir);
        expect(consola()).toContain(env.summary);
    });

    test('S-10b: sin documentos lo dice en una línea y solo imprime la tabla de columnas', async () => {
        escenario();

        const env = await correr();

        expect(env.success).toBe(true);
        expect(env.data.documentos).toEqual([]);
        expect(salidaTabla).toHaveBeenCalledTimes(1);
        expect(consola()).toMatch(/no devolvió documentos extranjeros/);
    });
});

describe('runForeignDocsQuery: fallas (S-11, T-26-06, T-26-31)', () => {
    test('S-11: una falla inesperada da errorResult, queda en ForeignDocsQuery.log y el pool se cierra una vez', async () => {
        escenario();
        getForeignInvoices.mockRejectedValue(new Error('listado roto'));

        const env = await correr();

        expect(env.success).toBe(false);
        expect(env.errors).toEqual(['listado roto']);
        expect(env.meta.tenant).toBe('T1');
        expect(logGenerator).toHaveBeenCalledWith('ForeignDocsQuery', 'error', expect.stringContaining('listado roto'));
        expect(closePool).toHaveBeenCalledTimes(1);
    });

    test('S-11b: si cerrar el pool falla, queda en warn y el sobre no cambia', async () => {
        escenario({ facturas: [makeForeignItem(1)] });
        closePool.mockRejectedValue(new Error('pool ocupado'));

        const env = await correr();

        expect(env.success).toBe(true);
        expect(logGenerator).toHaveBeenCalledWith('ForeignDocsQuery', 'warn', expect.stringContaining('pool ocupado'));
    });

    test('S-11c: si el home quedara dentro de DOWNLOADS_PATH, el controlador se niega: errorResult y ningún XML en ninguna parte', async () => {
        escenario({ facturas: [makeForeignItem(1)] });
        config.paths.downloads = B;

        const env = await correr();

        expect(env.success).toBe(false);
        expect(env.errors.join(' ')).toMatch(/DOWNLOADS_PATH/);
        expect(getForeignInvoices).not.toHaveBeenCalled();
        expect(todoBajo(B)).toEqual([]);
        expect(todoBajo(A)).toEqual([]);
        expect(closePool).toHaveBeenCalledTimes(1);
    });
});

describe('S-09: fuente del script (D-35, D-31, HANDOFF §6)', () => {
    function fuente() {
        return fs.readFileSync(SCRIPT_FILE, 'utf8');
    }

    test('S-09a: la guarda require.main una vez, process.exitCode y nunca process.exit(', () => {
        const src = fuente();
        expect(src.match(/if \(require\.main === module\)/g)).toHaveLength(1);
        expect(src).toContain('process.exitCode = 1');
        expect(src).not.toMatch(/process\.exit\s*\(/);
    });

    test('S-09b: sin temporizadores ni listeners, sin runQuery ni escrituras SQL; cierra el pool y llama al controlador en modo ensayo', () => {
        const src = fuente();
        expect(src).not.toMatch(/setTimeout\(|setInterval\(|addListener|new EventEmitter|child_process|axios\.create/);
        expect(src).not.toMatch(/\brunQuery\b/);
        expect(src).not.toMatch(/\b(INSERT|UPDATE|DELETE|MERGE)\b/);
        expect(src).toMatch(/closePool\(\)/);
        expect(src).toMatch(/downloadForeignDocs\(index, \{ outDir, startDate \}\)/);
        expect(src).toMatch(/CHARACTER_MAXIMUM_LENGTH/);
        expect(src).not.toMatch(/COL_LENGTH\(/);
    });

    test('S-09c: exporta exactamente parseForeignQueryArgs y runForeignDocsQuery (sin main)', () => {
        expect(Object.keys(script()).sort()).toEqual(['parseForeignQueryArgs', 'runForeignDocsQuery']);
    });
});
