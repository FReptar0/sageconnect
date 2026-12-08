/**
 * Pruebas del modo ensayo de src/controller/ForeignDocs_Downloader.js (fase 26, plan 26-07; D-01,
 * D-18, D-20).
 *
 * downloadForeignDocs(index, { outDir, startDate }) es el ensayo que usa el script
 * src/scripts/foreign-docs-query.js. Recorre el mismo camino que el ciclo (listados, revisiones,
 * Sage, portal, armado, tope y resumen: D-01) y solo cambia dos cosas (D-18):
 *   - el destino de la escritura es outDir, nunca DOWNLOADS_PATH. Una carpeta de ensayo que sea
 *     DOWNLOADS_PATH o esté dentro de ella se rechaza ANTES de listar (T-26-06);
 *   - startDate sustituye a FOREIGN_DOCS_START_DATE solo en esa llamada y se valida como en la
 *     configuración (D-20).
 * Toda línea que el ensayo deja en ForeignDocs.log termina en " modo=ensayo": el ciclo escribe en el
 * mismo archivo y las dos no se pueden confundir. Una llamada con opciones es siempre un ensayo, así
 * que sin outDir se rechaza: ninguna llamada escribe en DOWNLOADS_PATH con una fecha que no sea la
 * del .env. Una llamada sin opciones es el ciclo de 26-05, con su mismo resultado y sin la marca.
 *
 * Dobles: los de ForeignDocs_Downloader.test.js (config, listados, PortalClient, SQLServerConnection
 * y LogGenerator, con los modelos de tests/helpers/foreignDocsFakes.js); ForeignXmlBuilder va REAL.
 * Cada caso tiene dos carpetas reales, hermanas, dentro de la carpeta temporal de la suite: A, la de
 * descargas (config.paths.downloads), y B, la de ensayo.
 *
 * Prueba negativa (S-6 / D-24): contra origin/master DEBEN FALLAR todas: el controlador no existe.
 * Contra el controlador de 26-05 también caen todas: ignora las opciones, así que escribe en A, no
 * marca sus líneas, no cambia la fecha de corte y no rechaza nada.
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

const TENANT = Object.freeze({ id: 'T1', key: 'k1', secret: 's1', database: 'COPDAT', externalId: EMPRESA_RFC });
const EMPRESA = Object.freeze({ rfc: EMPRESA_RFC, nombre: 'EMPRESA DE PRUEBA SA DE CV', idBase: 'COPDAT' });

// La marca que cierra cada línea del ensayo; sin ella, la línea es del ciclo.
const MARCA = ' modo=ensayo';

// La carpeta que creó el doble de config; las carpetas A y B de cada caso viven dentro de ella.
const TMP_ROOT = config.paths.downloads;

// Las operaciones reales, para que los espías de T-08 dejen pasar lo que no es de B.
const realRename = fs.promises.rename;
const realUnlink = fs.promises.unlink;

let A;
let B;
let reloj;

/** El controlador, cargado en cada caso: contra origin/master cada caso falla por sí solo (S-6). */
function controlador() {
    return require('../../src/controller/ForeignDocs_Downloader');
}

function correr(...args) {
    return controlador().downloadForeignDocs(0, ...args);
}

/** Instala los listados, el modelo de Sage y el del portal; devuelve { db, portal }. */
function escenario({ facturas = [], notas = [], sage = {}, proveedores } = {}) {
    getForeignInvoices.mockResolvedValue(facturas);
    getForeignCreditNotes.mockResolvedValue(notas);
    const db = createSageParamDb(sage);
    runParamQuery.mockImplementation(db.runParamQuery);
    const portal = createProviderPortal({ providers: proveedores || { [PROVIDER_ID]: makeForeignProvider() } });
    portalClient.get.mockImplementation(portal.get);
    return { db, portal };
}

function archivos(dir) {
    return fs.existsSync(dir) ? fs.readdirSync(dir).sort() : [];
}

function nombreDe(item) {
    return `EXT_${item.id}.xml`;
}

function lineas() {
    return logLines(logGenerator);
}

/** El texto de una línea del ensayo sin su marca; lanza si no la trae. */
function quitarMarca(msg) {
    if (!msg.endsWith(MARCA)) {
        throw new Error(`línea del ensayo sin la marca "${MARCA.trim()}": ${msg}`);
    }
    return msg.slice(0, -MARCA.length);
}

/** La única línea [EXTRANJEROS] del ensayo, sin la marca y leída: { level, tenant, corte, ms, cuenta }. */
function resumenDeEnsayo() {
    const todas = lineas().filter((l) => l.msg.startsWith('[EXTRANJEROS] '));
    expect(todas).toHaveLength(1);
    const leido = parseResumen(quitarMarca(todas[0].msg));
    if (leido === null) {
        throw new Error('la línea de resumen no tiene la forma de D-16: ' + todas[0].msg);
    }
    return { level: todas[0].level, ...leido };
}

/** Las líneas [EXTRANJEROS-AVISO] del ensayo, sin la marca y leídas. */
function avisosDeEnsayo() {
    return lineas()
        .filter((l) => l.msg.startsWith('[EXTRANJEROS-AVISO]'))
        .map((l) => {
            const leido = parseAviso(quitarMarca(l.msg));
            if (leido === null) {
                throw new Error('línea de aviso sin la forma de D-16: ' + l.msg);
            }
            return { level: l.level, ...leido };
        });
}

/** Un rechazo de configuración no pidió nada a nadie, no escribió nada y no dejó líneas. */
function nadaPaso() {
    expect(getForeignInvoices).not.toHaveBeenCalled();
    expect(getForeignCreditNotes).not.toHaveBeenCalled();
    expect(runParamQuery).not.toHaveBeenCalled();
    expect(portalClient.get).not.toHaveBeenCalled();
    expect(logGenerator).not.toHaveBeenCalled();
    expect(archivos(A)).toEqual([]);
    expect(archivos(B)).toEqual([]);
}

/** Error de E/S con la forma de Node (code y mensaje). */
function errorDeDisco(code, operacion) {
    const error = new Error(`${code}: falla simulada, ${operacion}`);
    error.code = code;
    return error;
}

beforeEach(() => {
    jest.clearAllMocks();
    config.portal.tenants = [{ ...TENANT }];
    config.foreignDocs = { enabled: true, startDate: '2026-12-01' };
    config.schedule.stepTimeoutMs = 300000;
    config.app.company = 'EMPRESA DE PRUEBA SA DE CV';
    A = fs.mkdtempSync(path.join(TMP_ROOT, 'descargas-'));
    B = fs.mkdtempSync(path.join(TMP_ROOT, 'ensayo-'));
    config.paths.downloads = A;
    reloj = jest.spyOn(Date, 'now').mockImplementation(() => Date.parse('2026-12-08T10:00:00.000-06:00'));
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

describe('downloadForeignDocs en ensayo: el destino (D-18)', () => {
    test('T-01: escribe EXT_<id>.xml en la carpeta de ensayo y nada en DOWNLOADS_PATH; devuelve modo y outDir, y cada línea termina en modo=ensayo', async () => {
        const conOc = makeForeignItem(1);
        const sinOc = makeForeignItem(2, { metadata: { additional_info: additionalInfo('') } });
        escenario({ facturas: [conOc, sinOc] });

        const r = await correr({ outDir: B });

        expect(archivos(B)).toEqual([nombreDe(conOc), nombreDe(sinOc)].sort());
        expect(archivos(A)).toEqual([]);
        expect(r.modo).toBe('ensayo');
        expect(r.outDir).toBe(path.resolve(B));
        expect(r.tenant).toBe('T1');
        expect(r.corte).toBe('completo');
        expect(r.documentos.map((d) => [d.folio, d.resultado, d.motivo, d.archivo])).toEqual([
            ['EXT001', 'escrito', null, path.join(path.resolve(B), nombreDe(conOc))],
            ['EXT002', 'escrito', 'sin-oc', path.join(path.resolve(B), nombreDe(sinOc))],
        ]);

        // El XML es el que escribiría el ciclo con las mismas entradas (D-01).
        expect(fs.readFileSync(path.join(B, nombreDe(conOc)), 'utf8'))
            .toBe(buildForeignXml({ tipo: 'I', documento: conOc, proveedor: makeForeignProvider(), empresa: EMPRESA }));

        // Cada línea termina en la marca y, sin ella, tiene la forma de siempre (D-16).
        expect(lineas()).toHaveLength(2);
        for (const linea of lineas()) {
            expect(linea.msg.endsWith(MARCA)).toBe(true);
        }
        expect(resumenDeEnsayo()).toMatchObject({
            level: 'warn',
            tenant: 'T1',
            corte: 'completo',
            cuenta: { facturas: 2, notas: 0, escritos: 2, sin_oc: 1, avisos: 0 },
        });
        expect(avisosDeEnsayo()).toEqual([{
            level: 'warn', tenant: 'T1', tipo: 'I', folio: 'EXT002', proveedor: '514-0114', id: sinOc.id, motivo: 'sin-oc', detalle: null,
        }]);
    });

    test('T-01b: una carpeta de ensayo que no existe se crea al escribir el primer documento', async () => {
        const item = makeForeignItem(1);
        escenario({ facturas: [item] });
        const nueva = path.join(B, 'corrida', '2026-12-08_1000');

        const r = await correr({ outDir: nueva });

        expect(archivos(nueva)).toEqual([nombreDe(item)]);
        expect(archivos(A)).toEqual([]);
        expect(r.outDir).toBe(nueva);
    });
});

describe('downloadForeignDocs en ensayo: la fecha de corte (D-20)', () => {
    test('T-02: startDate sustituye la fecha de la config solo en esa llamada; los listados la reciben y la config no cambia', async () => {
        const item = makeForeignItem(1, { metadata: { created_at: Date.parse('2026-11-20T12:00:00.000-06:00') } });
        escenario({ facturas: [item] });

        const ensayo = await correr({ outDir: B, startDate: '2026-11-15' });
        const ciclo = await correr();

        expect(ensayo.documentos[0]).toMatchObject({ resultado: 'escrito', archivo: path.join(path.resolve(B), nombreDe(item)) });
        expect(ciclo.documentos[0]).toMatchObject({ resultado: 'antes-del-corte', archivo: null });
        expect(archivos(B)).toEqual([nombreDe(item)]);
        expect(archivos(A)).toEqual([]);
        expect(getForeignInvoices.mock.calls).toEqual([[0, { createdFrom: '2026-11-15' }], [0, { createdFrom: '2026-12-01' }]]);
        expect(getForeignCreditNotes.mock.calls).toEqual([[0, { createdFrom: '2026-11-15' }], [0, { createdFrom: '2026-12-01' }]]);
        expect(config.foreignDocs).toEqual({ enabled: true, startDate: '2026-12-01' });
    });

    test('T-02b: con el interruptor apagado y sin fecha en la config, el ensayo corre con la suya, recortada', async () => {
        config.foreignDocs = { enabled: false, startDate: null };
        const item = makeForeignItem(1);
        escenario({ facturas: [item] });

        const r = await correr({ outDir: B, startDate: ' 2026-12-01 ' });

        expect(r.documentos[0].resultado).toBe('escrito');
        expect(archivos(B)).toEqual([nombreDe(item)]);
        expect(getForeignInvoices).toHaveBeenCalledWith(0, { createdFrom: '2026-12-01' });
        expect(getForeignCreditNotes).toHaveBeenCalledWith(0, { createdFrom: '2026-12-01' });
    });

    test.each(['2026-02-30', '01/12/2026', '2026-12-1'])('T-04: startDate %p no es una fecha real AAAA-MM-DD: se rechaza nombrándola, antes de listar', async (fecha) => {
        escenario({ facturas: [makeForeignItem(1)] });

        await expect(correr({ outDir: B, startDate: fecha })).rejects.toThrow(fecha);
        nadaPaso();
    });
});

describe('downloadForeignDocs en ensayo: la carpeta del importador (T-26-06)', () => {
    test.each([
        ['es DOWNLOADS_PATH', () => A],
        ['es DOWNLOADS_PATH con separador al final', () => A + path.sep],
        ['es una subcarpeta de DOWNLOADS_PATH', () => path.join(A, 'sub')],
        ['llega a DOWNLOADS_PATH por ..', () => [A, '..', path.basename(A)].join(path.sep)],
        ['es relativa y llega a DOWNLOADS_PATH', () => path.relative(process.cwd(), A)],
    ])('T-03: una carpeta de ensayo que %s se rechaza nombrando DOWNLOADS_PATH, antes de listar', async (_caso, destino) => {
        escenario({ facturas: [makeForeignItem(1)] });

        await expect(correr({ outDir: destino(), startDate: '2026-12-01' })).rejects.toThrow(/DOWNLOADS_PATH/);
        nadaPaso();
        expect(fs.existsSync(path.join(A, 'sub'))).toBe(false);
    });

    test('T-03b: en Windows la comparación no distingue mayúsculas', async () => {
        escenario({ facturas: [makeForeignItem(1)] });
        const plataforma = Object.getOwnPropertyDescriptor(process, 'platform');
        Object.defineProperty(process, 'platform', { ...plataforma, value: 'win32' });
        try {
            await expect(correr({ outDir: A.toUpperCase() })).rejects.toThrow(/DOWNLOADS_PATH/);
            await expect(correr({ outDir: path.join(A.toUpperCase(), 'SUB') })).rejects.toThrow(/DOWNLOADS_PATH/);
        } finally {
            Object.defineProperty(process, 'platform', plataforma);
        }
        expect(process.platform).toBe(plataforma.value);
        nadaPaso();
    });

    test('T-03c: una hermana cuyo nombre empieza como DOWNLOADS_PATH no está dentro de ella y sí se usa', async () => {
        const item = makeForeignItem(1);
        escenario({ facturas: [item] });
        const hermana = A + '-ensayo';

        const r = await correr({ outDir: hermana });

        expect(archivos(hermana)).toEqual([nombreDe(item)]);
        expect(archivos(A)).toEqual([]);
        expect(r.outDir).toBe(hermana);
    });

    test('T-03d: sin DOWNLOADS_PATH en la config el ensayo corre, porque no hay carpeta que proteger; el ciclo sigue rechazando', async () => {
        const item = makeForeignItem(1);
        escenario({ facturas: [item] });
        config.paths.downloads = '';

        const r = await correr({ outDir: B });

        expect(r.documentos[0].resultado).toBe('escrito');
        expect(archivos(B)).toEqual([nombreDe(item)]);
        await expect(correr()).rejects.toThrow(/DOWNLOADS_PATH/);
    });

    test.each([
        ['solo trae startDate', () => ({ startDate: '2026-11-15' })],
        ['escribe mal outDir', () => ({ outdir: B })],
        ['trae outDir vacía', () => ({ outDir: '   ' })],
        ['trae outDir que no es texto', () => ({ outDir: 42 })],
    ])('T-07: una llamada con opciones es un ensayo; si %s se rechaza antes de listar y nunca escribe en DOWNLOADS_PATH', async (_caso, opciones) => {
        escenario({ facturas: [makeForeignItem(1, { metadata: { created_at: Date.parse('2026-11-20T12:00:00.000-06:00') } })] });

        await expect(correr(opciones())).rejects.toThrow(/carpeta de ensayo/);
        nadaPaso();
    });
});

describe('downloadForeignDocs en ensayo: el mismo camino que el ciclo (D-01)', () => {
    test('T-05: revisa Sage igual que el ciclo, solo con SELECT; mismos resultados, mismas líneas sin la marca y el mismo XML', async () => {
        const yaEnSage = makeForeignItem(1);
        const nueva = makeForeignItem(2);
        const nota = makeForeignItem(3, { type: 'FOREIGN_CREDIT_NOTE', metadata: { type: 'FOREIGN_CREDIT_NOTE', status: 'APPLIED' } });
        const sage = { docs: [{ vendor: '514-0114   ', folio: 'EXT001      ' }] };
        const { db } = escenario({ facturas: [yaEnSage, nueva], notas: [nota], sage });

        const ensayo = await correr({ outDir: B });
        const lineasDelEnsayo = lineas().map((l) => ({ level: l.level, msg: quitarMarca(l.msg) }));
        const sqlDelEnsayo = db.calls.map((c) => c.sql);

        logGenerator.mockClear();
        escenario({ facturas: [yaEnSage, nueva], notas: [nota], sage });
        const ciclo = await correr();

        // El documento que ya está en Sage no se escribe en ninguno de los dos.
        expect(ensayo.documentos.map((d) => [d.tipo, d.folio, d.resultado])).toEqual([
            ['I', 'EXT001', 'ya-en-sage'],
            ['I', 'EXT002', 'escrito'],
            ['E', 'EXT003', 'escrito'],
        ]);
        expect(archivos(B)).toEqual([nombreDe(nueva), nombreDe(nota)].sort());
        expect(archivos(A)).toEqual([nombreDe(nueva), nombreDe(nota)].sort());

        // Mismos resultados (salvo la carpeta), mismos contadores, mismas líneas y el mismo XML.
        const sinArchivo = (docs) => docs.map(({ archivo, ...resto }) => resto);
        expect(sinArchivo(ensayo.documentos)).toEqual(sinArchivo(ciclo.documentos));
        expect(ensayo.cuenta).toEqual(ciclo.cuenta);
        expect(lineasDelEnsayo).toEqual(lineas());
        for (const item of [nueva, nota]) {
            expect(fs.readFileSync(path.join(B, nombreDe(item)), 'utf8')).toBe(fs.readFileSync(path.join(A, nombreDe(item)), 'utf8'));
        }

        // Solo lectura: consultas sin INSERT, UPDATE, DELETE ni MERGE; la de existencia, contra la
        // base de la empresa; runQuery nunca; del portal, solo GET de proveedores.
        expect(sqlDelEnsayo.length).toBeGreaterThan(0);
        for (const sql of sqlDelEnsayo) {
            expect(sql).not.toMatch(/\b(INSERT|UPDATE|DELETE|MERGE)\b/i);
        }
        expect(db.calls.filter((c) => /@folio\b/.test(c.sql)).map((c) => c.db)).toEqual(['COPDAT', 'COPDAT', 'COPDAT']);
        expect(runQuery).not.toHaveBeenCalled();
        for (const [url] of portalClient.get.mock.calls) {
            expect(url).toMatch(/\/providers\//);
        }
    });

    test('T-06 (D-17): el modo no se queda pegado: después de un ensayo, sin opciones (o con {}) es el ciclo de 26-05, en DOWNLOADS_PATH y sin la marca', async () => {
        const item = makeForeignItem(1);
        escenario({ facturas: [item] });

        await correr({ outDir: B });
        logGenerator.mockClear();
        const r = await correr();
        const lineasSinOpciones = lineas();
        logGenerator.mockClear();
        const r2 = await correr({});

        expect(archivos(B)).toEqual([nombreDe(item)]);
        expect(archivos(A)).toEqual([nombreDe(item)]);
        for (const resultado of [r, r2]) {
            // El contrato del ciclo no cambia: los mismos cuatro campos de 26-05.
            expect(Object.keys(resultado).sort()).toEqual(['corte', 'cuenta', 'documentos', 'tenant']);
            expect(resultado.documentos[0].archivo).toBe(path.join(A, nombreDe(item)));
        }
        const esperada = [{
            level: 'info',
            msg: '[EXTRANJEROS] tenant=T1 facturas=1 notas=0 antes_del_corte=0 ya_en_sage=0 escritos=1 sin_oc=0 avisos=0 error_sql=0 sin_procesar=0 corte=completo ms=0',
        }];
        expect(lineasSinOpciones).toEqual(esperada);
        expect(lineas()).toEqual(esperada);
    });

    test('T-08: si la escritura falla en el ensayo, el aviso y la línea del temporal también llevan la marca, y DOWNLOADS_PATH sigue vacía', async () => {
        const item = makeForeignItem(1);
        escenario({ facturas: [item] });
        const renombres = jest.spyOn(fs.promises, 'rename').mockImplementation(async (desde, hacia) => {
            if (String(desde).startsWith(B)) {
                throw errorDeDisco('EPERM', 'rename');
            }
            return realRename.call(fs.promises, desde, hacia);
        });
        const borrados = jest.spyOn(fs.promises, 'unlink').mockImplementation(async (ruta) => {
            if (String(ruta).startsWith(B)) {
                throw errorDeDisco('EACCES', 'unlink');
            }
            return realUnlink.call(fs.promises, ruta);
        });

        try {
            const r = await correr({ outDir: B });

            expect(r.documentos[0]).toMatchObject({ resultado: 'aviso', motivo: 'error-escritura', archivo: null });
            for (const linea of lineas()) {
                expect(linea.msg.endsWith(MARCA)).toBe(true);
            }
            const temporales = lineas().filter((l) => l.msg.startsWith('[EXTRANJEROS-TMP]'));
            expect(temporales).toHaveLength(1);
            expect(temporales[0].level).toBe('warn');
            expect(quitarMarca(temporales[0].msg)).toMatch(/^\[EXTRANJEROS-TMP\] archivo="EXT_[0-9a-f]{24}\.xml\.tmp" error="EACCES: falla simulada, unlink"$/);
            expect(avisosDeEnsayo()).toEqual([expect.objectContaining({
                level: 'error', folio: 'EXT001', motivo: 'error-escritura', detalle: expect.stringContaining('EPERM'),
            })]);
            expect(archivos(A)).toEqual([]);
        } finally {
            renombres.mockRestore();
            borrados.mockRestore();
        }
    });
});
