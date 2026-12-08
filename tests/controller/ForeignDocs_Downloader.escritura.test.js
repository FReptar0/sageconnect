/**
 * Pruebas de la escritura de src/controller/ForeignDocs_Downloader.js (fase 26, plan 26-05;
 * REQ-26-12, D-15, M-1), en una carpeta temporal real.
 *
 * El XML se escribe como EXT_<id>.xml.tmp y se renombra a EXT_<id>.xml. El importador lee los *.xml
 * de DOWNLOADS_PATH, así que nunca ve un archivo a medias, ni siquiera si el paso se pasa de tiempo y
 * sigue corriendo como continuación fantasma de withStepTimeout (M-1). Si algo falla, el .tmp se
 * borra (un ENOENT del borrado se ignora; otro error queda en warn), el documento no se escribe y
 * queda aviso error-escritura; el lazo sigue con el siguiente. Escribir otra vez el mismo documento
 * reemplaza el archivo: nunca hay copias.
 *
 * Las fallas se simulan con espías de fs.promises que solo interceptan dentro de la carpeta temporal
 * del caso, como tests/utils/EomNotification.test.js, y dejan pasar todo lo demás. Dobles: los de
 * ForeignDocs_Downloader.test.js (config, listados, PortalClient, SQLServerConnection y LogGenerator,
 * con los modelos de tests/helpers/foreignDocsFakes.js); ForeignXmlBuilder va REAL.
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

jest.mock('../../src/utils/SQLServerConnection', () => ({ runParamQuery: jest.fn() }));

jest.mock('../../src/utils/LogGenerator', () => ({ logGenerator: jest.fn() }));

const fs = require('fs');
const path = require('path');

const config = require('../../src/config');
const { getForeignInvoices, getForeignCreditNotes } = require('../../src/utils/GetTypesCFDI');
const portalClient = require('../../src/utils/PortalClient');
const { runParamQuery } = require('../../src/utils/SQLServerConnection');
const { logGenerator } = require('../../src/utils/LogGenerator');
const { buildForeignXml } = require('../../src/utils/ForeignXmlBuilder');
const {
    PROVIDER_ID,
    EMPRESA_RFC,
    parseAviso,
    logLines,
    makeForeignItem,
    makeForeignProvider,
    createSageParamDb,
    createProviderPortal,
} = require('../helpers/foreignDocsFakes');

const EMPRESA = Object.freeze({ rfc: EMPRESA_RFC, nombre: 'EMPRESA DE PRUEBA SA DE CV', idBase: 'COPDAT' });

// La carpeta que creó el doble de config; cada caso escribe en una subcarpeta propia.
const TMP_ROOT = config.paths.downloads;

// Las operaciones reales, para que los espías dejen pasar lo que no es del caso.
const realWriteFile = fs.promises.writeFile;
const realRename = fs.promises.rename;
const realUnlink = fs.promises.unlink;

let reloj;

function controlador() {
    return require('../../src/controller/ForeignDocs_Downloader');
}

function correr() {
    return controlador().downloadForeignDocs(0);
}

function escenario({ facturas = [], proveedor = makeForeignProvider() } = {}) {
    getForeignInvoices.mockResolvedValue(facturas);
    getForeignCreditNotes.mockResolvedValue([]);
    const db = createSageParamDb();
    runParamQuery.mockImplementation(db.runParamQuery);
    const portal = createProviderPortal({ providers: { [PROVIDER_ID]: proveedor } });
    portalClient.get.mockImplementation(portal.get);
    return { db, portal };
}

function archivos(dir = config.paths.downloads) {
    return fs.existsSync(dir) ? fs.readdirSync(dir).sort() : [];
}

function nombreDe(item) {
    return `EXT_${item.id}.xml`;
}

function avisos() {
    return logLines(logGenerator)
        .filter((l) => l.msg.startsWith('[EXTRANJEROS-AVISO]'))
        .map((l) => {
            const leido = parseAviso(l.msg);
            if (leido === null) {
                throw new Error('línea de aviso sin la forma de D-16: ' + l.msg);
            }
            return { level: l.level, ...leido };
        });
}

function lineasTmp() {
    return logLines(logGenerator).filter((l) => l.msg.startsWith('[EXTRANJEROS-TMP]'));
}

/** Error de E/S con la forma de Node (code y mensaje). */
function errorDeDisco(code, operacion) {
    const error = new Error(`${code}: falla simulada, ${operacion}`);
    error.code = code;
    return error;
}

/** ¿La ruta es de la carpeta del caso? Los espías solo intervienen ahí. */
function delCaso(ruta) {
    return typeof ruta === 'string' && ruta.startsWith(config.paths.downloads);
}

beforeEach(() => {
    jest.clearAllMocks();
    config.foreignDocs = { enabled: true, startDate: '2026-12-01' };
    config.paths.downloads = fs.mkdtempSync(path.join(TMP_ROOT, 'caso-'));
    reloj = jest.spyOn(Date, 'now').mockImplementation(() => Date.parse('2026-12-08T10:00:00.000-06:00'));
});

afterEach(() => {
    reloj.mockRestore();
});

afterAll(() => {
    fs.rmSync(TMP_ROOT, { recursive: true, force: true });
});

describe('downloadForeignDocs: escritura segura del archivo (REQ-26-12, D-15)', () => {
    test('E-01: queda EXT_<id>.xml, ningún .tmp, y el contenido es el de buildForeignXml con las mismas entradas', async () => {
        const item = makeForeignItem(1);
        const proveedor = makeForeignProvider();
        escenario({ facturas: [item], proveedor });

        const r = await correr();

        expect(archivos()).toEqual([nombreDe(item)]);
        expect(archivos().filter((nombre) => nombre.endsWith('.tmp'))).toEqual([]);
        const esperado = buildForeignXml({ tipo: 'I', documento: item, proveedor, empresa: EMPRESA });
        expect(fs.readFileSync(path.join(config.paths.downloads, nombreDe(item)), 'utf8')).toBe(esperado);
        expect(r.documentos[0]).toMatchObject({ resultado: 'escrito', archivo: path.join(config.paths.downloads, nombreDe(item)) });
    });

    test('E-02: dos llamadas con el mismo documento dejan un solo archivo, y la segunda lo reemplaza', async () => {
        const item = makeForeignItem(1);
        escenario({ facturas: [item] });

        await correr();
        const primero = fs.readFileSync(path.join(config.paths.downloads, nombreDe(item)), 'utf8');
        await correr();
        expect(archivos()).toEqual([nombreDe(item)]);
        expect(fs.readFileSync(path.join(config.paths.downloads, nombreDe(item)), 'utf8')).toBe(primero);

        // El portal cambió la descripción: el mismo nombre de archivo, con el contenido nuevo.
        const cambiado = { ...item, description: 'Descripcion corregida en el portal' };
        escenario({ facturas: [cambiado] });
        await correr();
        expect(archivos()).toEqual([nombreDe(item)]);
        const ultimo = fs.readFileSync(path.join(config.paths.downloads, nombreDe(item)), 'utf8');
        expect(ultimo).toContain('Descripcion="Descripcion corregida en el portal"');
        expect(ultimo).toBe(buildForeignXml({ tipo: 'I', documento: cambiado, proveedor: makeForeignProvider(), empresa: EMPRESA }));
    });

    test('E-03: si falla el renombrado no queda .tmp ni .xml de ese documento, hay aviso error-escritura en error y el siguiente sí se escribe', async () => {
        const a = makeForeignItem(1);
        const b = makeForeignItem(2);
        escenario({ facturas: [a, b] });
        const renombres = jest.spyOn(fs.promises, 'rename').mockImplementation(async (desde, hacia) => {
            if (delCaso(desde) && desde.includes(a.id)) {
                throw errorDeDisco('EPERM', 'rename');
            }
            return realRename.call(fs.promises, desde, hacia);
        });

        try {
            const r = await correr();

            expect(r.documentos.map((d) => [d.folio, d.resultado, d.motivo, d.archivo])).toEqual([
                ['EXT001', 'aviso', 'error-escritura', null],
                ['EXT002', 'escrito', null, path.join(config.paths.downloads, nombreDe(b))],
            ]);
            expect(archivos()).toEqual([nombreDe(b)]);
            expect(avisos()).toEqual([{
                level: 'error',
                tenant: 'T1',
                tipo: 'I',
                folio: 'EXT001',
                proveedor: '514-0114',
                id: a.id,
                motivo: 'error-escritura',
                detalle: expect.stringContaining('EPERM'),
            }]);
            expect(renombres).toHaveBeenCalledTimes(2);
            expect(lineasTmp()).toEqual([]);
        } finally {
            renombres.mockRestore();
        }
    });

    test('E-04: si la escritura falla a medias, no queda el .tmp y hay aviso error-escritura', async () => {
        const item = makeForeignItem(1);
        escenario({ facturas: [item] });
        const escrituras = jest.spyOn(fs.promises, 'writeFile').mockImplementation(async (destino, datos, opciones) => {
            if (delCaso(destino)) {
                // Escribe un pedazo y falla, como un disco que se llena a media escritura.
                await realWriteFile.call(fs.promises, destino, String(datos).slice(0, 20), opciones);
                throw errorDeDisco('ENOSPC', 'write');
            }
            return realWriteFile.call(fs.promises, destino, datos, opciones);
        });

        try {
            const r = await correr();

            expect(r.documentos[0]).toMatchObject({ resultado: 'aviso', motivo: 'error-escritura', archivo: null });
            expect(archivos()).toEqual([]);
            expect(avisos()).toEqual([expect.objectContaining({
                level: 'error', folio: 'EXT001', id: item.id, motivo: 'error-escritura', detalle: expect.stringContaining('ENOSPC'),
            })]);
            expect(lineasTmp()).toEqual([]);
        } finally {
            escrituras.mockRestore();
        }
    });

    test('E-05: si la carpeta de descargas no existe, se crea y se escribe', async () => {
        const item = makeForeignItem(1);
        escenario({ facturas: [item] });
        const nueva = path.join(config.paths.downloads, 'no', 'existe');
        config.paths.downloads = nueva;
        expect(fs.existsSync(nueva)).toBe(false);

        const r = await correr();

        expect(archivos(nueva)).toEqual([nombreDe(item)]);
        expect(r.documentos[0]).toMatchObject({ resultado: 'escrito', archivo: path.join(nueva, nombreDe(item)) });
    });

    test('E-06 (M-1): el temporal se llama EXT_<id>.xml.tmp, con el sufijo al final, y se renombra a EXT_<id>.xml', async () => {
        const item = makeForeignItem(1);
        escenario({ facturas: [item] });
        const escrituras = jest.spyOn(fs.promises, 'writeFile');
        const renombres = jest.spyOn(fs.promises, 'rename');

        try {
            await correr();

            const delDir = escrituras.mock.calls.filter(([destino]) => delCaso(destino));
            expect(delDir).toHaveLength(1);
            expect(path.dirname(delDir[0][0])).toBe(config.paths.downloads);
            expect(path.basename(delDir[0][0])).toBe(`EXT_${item.id}.xml.tmp`);
            expect(delDir[0][2]).toBe('utf8');
            const movidos = renombres.mock.calls.filter(([desde]) => delCaso(desde));
            expect(movidos.map((llamada) => llamada.map((ruta) => path.basename(ruta)))).toEqual([[`EXT_${item.id}.xml.tmp`, nombreDe(item)]]);
            expect(archivos()).toEqual([nombreDe(item)]);
        } finally {
            escrituras.mockRestore();
            renombres.mockRestore();
        }
    });

    test('E-07a: si la escritura falla antes de crear el .tmp, el ENOENT del borrado se ignora: solo queda el aviso', async () => {
        const item = makeForeignItem(1);
        escenario({ facturas: [item] });
        const escrituras = jest.spyOn(fs.promises, 'writeFile').mockImplementation(async (destino, datos, opciones) => {
            if (delCaso(destino)) {
                throw errorDeDisco('EACCES', 'open');
            }
            return realWriteFile.call(fs.promises, destino, datos, opciones);
        });
        const borrados = jest.spyOn(fs.promises, 'unlink');

        try {
            const r = await correr();

            expect(r.documentos[0]).toMatchObject({ resultado: 'aviso', motivo: 'error-escritura' });
            expect(borrados.mock.calls.filter(([ruta]) => delCaso(ruta)).map(([ruta]) => path.basename(ruta))).toEqual([`EXT_${item.id}.xml.tmp`]);
            expect(lineasTmp()).toEqual([]);
            expect(avisos()).toEqual([expect.objectContaining({ level: 'error', motivo: 'error-escritura', detalle: expect.stringContaining('EACCES') })]);
            expect(archivos()).toEqual([]);
        } finally {
            escrituras.mockRestore();
            borrados.mockRestore();
        }
    });

    test('E-07b: si el renombrado falla y el .tmp no se puede borrar, queda una línea en warn además del aviso con el error del renombrado', async () => {
        const item = makeForeignItem(1);
        escenario({ facturas: [item] });
        const renombres = jest.spyOn(fs.promises, 'rename').mockImplementation(async (desde, hacia) => {
            if (delCaso(desde)) {
                throw errorDeDisco('EBUSY', 'rename');
            }
            return realRename.call(fs.promises, desde, hacia);
        });
        const borrados = jest.spyOn(fs.promises, 'unlink').mockImplementation(async (ruta) => {
            if (delCaso(ruta)) {
                throw errorDeDisco('EPERM', 'unlink');
            }
            return realUnlink.call(fs.promises, ruta);
        });

        try {
            const r = await correr();

            expect(r.documentos[0]).toMatchObject({ resultado: 'aviso', motivo: 'error-escritura' });
            expect(avisos()).toEqual([expect.objectContaining({ level: 'error', motivo: 'error-escritura', detalle: expect.stringContaining('EBUSY') })]);
            const tmp = lineasTmp();
            expect(tmp).toHaveLength(1);
            expect(tmp[0].level).toBe('warn');
            expect(tmp[0].msg).toContain(`archivo="EXT_${item.id}.xml.tmp"`);
            expect(tmp[0].msg).toContain('EPERM');
            expect(tmp[0].msg).not.toMatch(/[\r\n]/);
            // El importador lee *.xml: el .tmp que quedó no lo ve.
            expect(archivos().filter((nombre) => nombre.endsWith('.xml'))).toEqual([]);
        } finally {
            renombres.mockRestore();
            borrados.mockRestore();
        }
    });
});
