const { describe, test, expect, beforeAll, afterAll } = require('@jest/globals');
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

/**
 * REQ-26-01 / D-06 (fase 26) — el interruptor de documentos extranjeros y su fecha de corte.
 *
 * Qué fija este archivo, todo por código de salida:
 *   - sin FOREIGN_DOCS_ENABLED ni FOREIGN_DOCS_START_DATE el arranque sale con exit 0 y
 *     config.foreignDocs vale { enabled: false, startDate: null }: un servidor sin esas líneas
 *     del .env no descarga documentos extranjeros y arranca igual que hoy (F-01, F-02);
 *   - con el interruptor encendido la fecha de corte es obligatoria: sin ella, o con una que no
 *     es AAAA-MM-DD o que no existe en el calendario, el arranque sale con exit 1, [CONFIG ERROR]
 *     y el nombre FOREIGN_DOCS_START_DATE (F-03, F-04);
 *   - una fecha válida llega tal cual y sin espacios, y el 29 de febrero vale solo en año bisiesto
 *     (F-04, F-05);
 *   - el interruptor tiene el contrato de los otros cuatro: 'true' o 'false', con trim y sin
 *     distinguir mayúsculas; cualquier otro valor sale con exit 1 y nombra FOREIGN_DOCS_ENABLED,
 *     en vez de apagar la descarga en silencio (F-06);
 *   - con el interruptor apagado la fecha no se exige: una inválida no detiene el arranque y
 *     startDate queda en null (F-07);
 *   - un .env con comentario en línea detrás de los dos valores arranca y los lee (F-08);
 *   - ninguna de las dos variables entra al mapa REQUIRED ni a validate() (F-09).
 *
 * Por qué un proceso hijo real y no el harness de tests/config.test.js: ese suite stubea
 * process.exit, lo que convierte cada guarda en un pass-through y deja que config.js siga
 * ejecutándose después de ella. Un CÓDIGO DE SALIDA no se puede medir ahí, y REQ-26-01 está
 * escrito como códigos de salida. El arnés es el de tests/config.daily-summary.test.js, copiado y
 * no importado: cada suite de subproceso se lee sola.
 *
 * Esto ES la revisión que el operador corre antes de reiniciar el servicio, ejecutada
 * herméticamente: spawnSync recibe un ARRAY de argv y jamás se le activa la opción de shell, así
 * que ningún valor de fixture lo interpreta un shell. La opción se nombra aquí en prosa y no
 * literalmente a propósito, igual que en el suite del que se copió el arnés.
 *
 * Por qué el hijo corre en un directorio temporal: src/config.js llama dotenv.config() sin
 * argumentos, que resuelve `.env` relativo al CWD del proceso. Sin un CWD limpio, el .env real
 * del desarrollador se filtraría en todos los casos. Hay DOS temporales: uno vacío para casi
 * todos los casos y otro con un .env que escribe el propio suite, para el caso del comentario en
 * línea (F-08). Los dos se crean en beforeAll y se borran en afterAll — la disciplina always-on
 * de CLAUDE.md §3 aplicada a la huella del propio test.
 *
 * Por qué BASE_ENV se construye desde cero y NUNCA hace spread de process.env: es lo que
 * convierte la ausencia de las dos variables en una propiedad garantizada de cada caso, en vez
 * de un accidente de la máquina. Todos los placeholders son obviamente sintéticos: ningún tenant,
 * host, llave, secreto ni correo real (HANDOFF §1).
 */

const CONFIG_PATH = path.join(__dirname, '..', 'src', 'config.js');
const SOURCE = fs.readFileSync(CONFIG_PATH, 'utf8');

// Requiere el config por la ruta absoluta que llega en argv[1] (bajo `node -e`, argv[1] es el
// primer argumento de usuario) y escribe en stdout solo la llave de esta fase. Los [CONFIG ERROR]
// y [CONFIG WARN] del módulo van a stderr, así que stdout queda como JSON limpio.
const PROBE_SCRIPT = 'const c = require(process.argv[1]); process.stdout.write(JSON.stringify({ foreignDocs: c.foreignDocs }));';

// Todas las variables del mapa REQUIRED de src/config.js, con placeholders sintéticos.
// Falta cualquiera => validate() sale con exit 1 y el caso mediría la guarda equivocada.
const BASE_ENV = {
    // database
    DB_USER: 'test',
    DB_PASSWORD: 'test',
    SERVER: 'localhost',
    DATABASE: 'TEST',
    // portal
    URL: 'http://test',
    TENANT_ID: 'T1',
    API_KEY: 'k1',
    API_SECRET: 's1',
    DATABASES: 'COPDAT',
    EXTERNAL_IDS: 'ext1',
    // paths
    DOWNLOADS_PATH: '/downloads',
    PROVIDERS_PATH: '/providers',
    LOG_PATH: '/logs',
    // app
    IMPORT_CFDIS_ROUTE: '/bin/import',
    ARG: 'ARG1',
    NOMBRE: 'Test Company',
    RFC: 'ABC123456DEF',
    REGIMEN: '601',
    TIMEZONE: 'America/Mexico_City',
    DEFAULT_ADDRESS_CITY: 'Ciudad',
    DEFAULT_ADDRESS_COUNTRY: 'Mexico',
    DEFAULT_ADDRESS_IDENTIFIER: 'ID1',
    DEFAULT_ADDRESS_MUNICIPALITY: 'Municipio',
    DEFAULT_ADDRESS_STATE: 'Estado',
    DEFAULT_ADDRESS_STREET: 'Calle 1',
    DEFAULT_ADDRESS_ZIP: '00000',
    ADDRESS_IDENTIFIERS_SKIP: 'LOC1,LOC2',
    // license
    LICENSE_API_URL: 'http://test',
    HMAC_SECRET: 'h1',
    // validate() solo comprueba presencia, nunca formato, así que este placeholder NO tiene
    // forma de correo a propósito: el criterio de redacción de HANDOFF §1 para este archivo es
    // que un regex genérico de correo no encuentre nada.
    LICENSE_ADMIN_EMAIL: 'admin-placeholder',
    // PATH es necesario para que el hijo arranque.
    PATH: process.env.PATH,
};

// Windows necesita SystemRoot para que el proceso hijo arranque; en POSIX no existe.
if (process.env.SystemRoot !== undefined) {
    BASE_ENV.SystemRoot = process.env.SystemRoot;
}

// La fecha de corte de los casos que necesitan una válida.
const VALID_DATE = '2027-01-25';

// El .env del caso del comentario en línea. Las dos líneas son load-bearing: si dotenv no leyera
// el archivo, el interruptor faltaría y valdría false; si no quitara el comentario, el interruptor
// llegaría como 'true # comentario' y el arranque saldría con exit 1, y la fecha llegaría con el
// comentario pegado y tampoco pasaría.
const DOTENV_LINES = [
    'FOREIGN_DOCS_ENABLED=true # comentario',
    'FOREIGN_DOCS_START_DATE=2027-01-25 # comentario',
];

let TMP_CWD;
let DOTENV_CWD;

beforeAll(() => {
    TMP_CWD = fs.mkdtempSync(path.join(os.tmpdir(), 'sc-foreign-'));
    DOTENV_CWD = fs.mkdtempSync(path.join(os.tmpdir(), 'sc-foreign-env-'));
    fs.writeFileSync(path.join(DOTENV_CWD, '.env'), DOTENV_LINES.join('\n') + '\n');
});

afterAll(() => {
    for (const dir of [TMP_CWD, DOTENV_CWD]) {
        if (dir) {
            fs.rmSync(dir, { recursive: true, force: true });
        }
    }
});

/**
 * Carga src/config.js en un proceso hijo real con el CWD dado y devuelve su código de salida y
 * sus streams. Un override con valor `undefined` se BORRA del env combinado en vez de pasarse,
 * para que un caso pueda expresar "esta variable no está puesta".
 */
function runConfigIn(cwd, overrides) {
    const env = { ...BASE_ENV, ...overrides };
    for (const key of Object.keys(env)) {
        if (env[key] === undefined) {
            delete env[key];
        }
    }

    const result = spawnSync(process.execPath, ['-e', PROBE_SCRIPT, CONFIG_PATH], {
        cwd,
        env,
        encoding: 'utf8',
    });

    return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

/** El caso común: el CWD vacío, sin ningún .env. */
function runConfig(overrides) {
    return runConfigIn(TMP_CWD, overrides);
}

describe('REQ-26-01 / D-06 — interruptor de documentos extranjeros y fecha de corte', () => {
    // -----------------------------------------------------------------------
    // Apagado por omisión: sin las dos líneas, el arranque de hoy (F-01, F-02)
    // -----------------------------------------------------------------------

    test('F-01: sin FOREIGN_DOCS_ENABLED ni FOREIGN_DOCS_START_DATE arranca con exit 0, apagado y sin fecha', () => {
        const { status, stdout } = runConfig({});

        expect(status).toBe(0);
        // La llave entera y no solo enabled: el contrato que consumen 26-05 y 26-06 es exactamente
        // { enabled, startDate }, sin claves de más.
        expect(JSON.parse(stdout).foreignDocs).toEqual({ enabled: false, startDate: null });
    });

    test('F-02: FOREIGN_DOCS_ENABLED=false sin fecha arranca con exit 0', () => {
        const { status, stdout } = runConfig({ FOREIGN_DOCS_ENABLED: 'false' });

        expect(status).toBe(0);
        expect(JSON.parse(stdout).foreignDocs).toEqual({ enabled: false, startDate: null });
    });

    // -----------------------------------------------------------------------
    // Encendido sin fecha de corte: exit 1 (F-03)
    // -----------------------------------------------------------------------

    // '' y '   ' son "no puesta", igual que en el resto de las variables opcionales del archivo:
    // una línea `FOREIGN_DOCS_START_DATE=` en el .env no es una fecha.
    const MISSING_DATES = [
        ['ausente', undefined],
        ['vacía', ''],
        ['solo espacios', '   '],
    ];

    for (const [label, raw] of MISSING_DATES) {
        test(`F-03: encendido con la fecha de corte ${label} sale con exit 1 y nombra FOREIGN_DOCS_START_DATE`, () => {
            const { status, stderr } = runConfig({ FOREIGN_DOCS_ENABLED: 'true', FOREIGN_DOCS_START_DATE: raw });

            expect(status).toBe(1);
            expect(stderr).toContain('[CONFIG ERROR]');
            expect(stderr).toContain('FOREIGN_DOCS_START_DATE');
        });
    }

    // -----------------------------------------------------------------------
    // Encendido con una fecha inválida: exit 1, un caso por valor (F-04)
    // -----------------------------------------------------------------------

    // '2026-13-40' tiene la forma y no existe; '2026-02-30' y '2027-02-29' tienen la forma, mes y
    // día en rango, y tampoco existen (la ida y vuelta UTC los mueve a marzo); '2027-1-25' lleva el
    // mes de un dígito; '25/01/2027' es el orden de México; '2027-01-25T00:00' trae hora; 'abc' no
    // es fecha.
    const INVALID_DATES = ['2026-13-40', '2026-02-30', '2027-02-29', '2027-1-25', '25/01/2027', '2027-01-25T00:00', 'abc'];

    for (const raw of INVALID_DATES) {
        test(`F-04: encendido con FOREIGN_DOCS_START_DATE=${JSON.stringify(raw)} sale con exit 1 y nombra la variable`, () => {
            const { status, stderr } = runConfig({ FOREIGN_DOCS_ENABLED: 'true', FOREIGN_DOCS_START_DATE: raw });

            expect(status).toBe(1);
            expect(stderr).toContain('[CONFIG ERROR]');
            expect(stderr).toContain('FOREIGN_DOCS_START_DATE');
        });
    }

    // -----------------------------------------------------------------------
    // Encendido con una fecha válida: exit 0 y la fecha tal cual (F-05)
    // -----------------------------------------------------------------------

    test('F-05: encendido con 2027-01-25 arranca con exit 0 y expone { enabled: true, startDate: "2027-01-25" }', () => {
        const { status, stdout } = runConfig({ FOREIGN_DOCS_ENABLED: 'true', FOREIGN_DOCS_START_DATE: VALID_DATE });

        expect(status).toBe(0);
        expect(JSON.parse(stdout).foreignDocs).toEqual({ enabled: true, startDate: '2027-01-25' });
    });

    test('F-05: la fecha con espacios alrededor arranca y llega recortada', () => {
        const { status, stdout } = runConfig({ FOREIGN_DOCS_ENABLED: 'true', FOREIGN_DOCS_START_DATE: ' 2027-01-25 ' });

        expect(status).toBe(0);
        // El trim es parte del contrato: 26-05 compara este texto contra el día de creación de cada
        // documento, y un espacio de más haría que ninguna comparación coincidiera.
        expect(JSON.parse(stdout).foreignDocs).toEqual({ enabled: true, startDate: '2027-01-25' });
    });

    test('F-05: 2028-02-29, un 29 de febrero de año bisiesto, arranca con exit 0', () => {
        const { status, stdout } = runConfig({ FOREIGN_DOCS_ENABLED: 'true', FOREIGN_DOCS_START_DATE: '2028-02-29' });

        expect(status).toBe(0);
        expect(JSON.parse(stdout).foreignDocs).toEqual({ enabled: true, startDate: '2028-02-29' });
    });

    // -----------------------------------------------------------------------
    // El interruptor: el mismo contrato estricto de los otros cuatro (F-06)
    // -----------------------------------------------------------------------

    // Un error de dedo no puede apagar la descarga en silencio: el operador lo ve en la revisión
    // previa al reinicio, con el nombre de la variable que tiene que corregir.
    const INVALID_SWITCHES = ['ture', '1', 'yes'];

    for (const raw of INVALID_SWITCHES) {
        test(`F-06: FOREIGN_DOCS_ENABLED=${JSON.stringify(raw)} con fecha válida sale con exit 1 y nombra el interruptor`, () => {
            const { status, stderr } = runConfig({ FOREIGN_DOCS_ENABLED: raw, FOREIGN_DOCS_START_DATE: VALID_DATE });

            expect(status).toBe(1);
            expect(stderr).toContain('[CONFIG ERROR]');
            expect(stderr).toContain('FOREIGN_DOCS_ENABLED');
            // La fecha es válida, así que el error es el del interruptor y no el de la fecha: el
            // mensaje no manda al operador a corregir una variable que está bien.
            expect(stderr).not.toContain('FOREIGN_DOCS_START_DATE');
        });
    }

    const ACCEPTED_SWITCHES = ['TRUE', ' true '];

    for (const raw of ACCEPTED_SWITCHES) {
        test(`F-06: FOREIGN_DOCS_ENABLED=${JSON.stringify(raw)} con fecha válida arranca y vale true`, () => {
            const { status, stdout } = runConfig({ FOREIGN_DOCS_ENABLED: raw, FOREIGN_DOCS_START_DATE: VALID_DATE });

            expect(status).toBe(0);
            expect(JSON.parse(stdout).foreignDocs).toEqual({ enabled: true, startDate: '2027-01-25' });
        });
    }

    // -----------------------------------------------------------------------
    // Apagado: la fecha no se exige (F-07)
    // -----------------------------------------------------------------------

    // Apagado es tanto la variable ausente como 'false' explícito: en los dos, una fecha inválida
    // no detiene el arranque, y startDate queda en null porque la fecha no es válida.
    const OFF_SWITCHES = [
        ['ausente', undefined],
        ['"false"', 'false'],
    ];

    for (const [label, raw] of OFF_SWITCHES) {
        test(`F-07: apagado (${label}) con FOREIGN_DOCS_START_DATE=2026-13-40 arranca con exit 0 y startDate null`, () => {
            const { status, stdout } = runConfig({ FOREIGN_DOCS_ENABLED: raw, FOREIGN_DOCS_START_DATE: '2026-13-40' });

            expect(status).toBe(0);
            expect(JSON.parse(stdout).foreignDocs).toEqual({ enabled: false, startDate: null });
        });
    }

    // -----------------------------------------------------------------------
    // Un .env real con comentario en línea (F-08)
    // -----------------------------------------------------------------------

    test('F-08: un .env con comentario en línea detrás de los dos valores arranca con exit 0 y los lee', () => {
        const { status, stdout } = runConfigIn(DOTENV_CWD, {});

        // Es la forma de las líneas de un control de cambios: con la lectura estricta, un
        // comentario mal quitado detendría el arranque en producción.
        expect(status).toBe(0);
        expect(JSON.parse(stdout).foreignDocs).toEqual({ enabled: true, startDate: '2027-01-25' });
    });

    // -----------------------------------------------------------------------
    // Afirmación sobre la fuente: opcionales, fuera de REQUIRED (F-09)
    // -----------------------------------------------------------------------

    test('F-09: ni FOREIGN_DOCS_ENABLED ni FOREIGN_DOCS_START_DATE entran al mapa REQUIRED ni a validate()', () => {
        // El tramo empieza en el mapa REQUIRED, que se define ANTES de function validate, y termina
        // en la primera salida de validate(). Cortar desde function validate dejaría el mapa fuera
        // y la aserción negativa no protegería nada.
        const start = SOURCE.indexOf('const REQUIRED = {');
        const validateAt = SOURCE.indexOf('function validate', start);
        const end = SOURCE.indexOf('process.exit(1)', validateAt);

        expect(start).toBeGreaterThan(-1);
        expect(validateAt).toBeGreaterThan(start);
        expect(end).toBeGreaterThan(validateAt);

        const requiredSlice = SOURCE.slice(start, end);
        // Control positivo: el tramo contiene la primera y la última variable del mapa, así que de
        // verdad lo cubre entero.
        expect(requiredSlice).toContain('DB_USER');
        expect(requiredSlice).toContain('LICENSE_ADMIN_EMAIL');
        for (const name of ['FOREIGN_DOCS_ENABLED', 'FOREIGN_DOCS_START_DATE']) {
            expect(requiredSlice).not.toContain(name);
        }
    });
});
