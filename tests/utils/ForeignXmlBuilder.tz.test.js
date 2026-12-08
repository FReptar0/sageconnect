const { describe, test, expect, beforeAll } = require('@jest/globals');
const { spawnSync } = require('child_process');
const path = require('path');

/**
 * REQ-26-10, D-11, D-04 y D-25 (fase 26): la fecha de un documento extranjero sale en hora de
 * México, con cualquier zona horaria del proceso.
 *
 * Qué fija este archivo:
 *   - formatMexicoDateTime convierte de forma explícita a America/Mexico_City y arma
 *     AAAA-MM-DDTHH:MM:SS. Una captura de las 19:30 sigue en su día, la medianoche sale 00 y no 24,
 *     y una fecha de solo día conserva el día que se capturó (D-11). De esa fecha sale el tipo de
 *     cambio que aplica el importador, así que un día corrido es un importe mal registrado.
 *   - mexicoDayOf da el día en México a partir de created_at en milisegundos, como número o como
 *     texto de dígitos (D-04, M-2): 05:59:59Z del 8-dic es 7-dic y 06:00:00Z es 8-dic.
 *   - Lo que no es una fecha real (texto ilegible, 30 de febrero, hora 25, NaN) da null, para que
 *     el controlador falle cerrado con fecha-invalida (D-16). V8 no ayuda aquí: convierte
 *     '2026-02-30T10:00:00-06:00' en el 2 de marzo y acepta la hora 24 (medido con el Node del
 *     repo), así que también las fechas con zona se validan por partes.
 *   - isRealIsoDate acepta solo AAAA-MM-DD que existe en el calendario, con la misma tabla que
 *     tests/config.foreign-docs.test.js (26-02).
 *
 * Por qué procesos hijos (D-25): asignar la variable TZ dentro de un archivo de Jest no surte
 * efecto. Se midió con el Jest 29 del repo: después de asignarla, getTimezoneOffset() sigue en el
 * valor con que arrancó el proceso. La zona solo cambia si el proceso ARRANCA con ella. Por eso la
 * tabla corre en dos hijos, uno con TZ=UTC y otro con TZ=Asia/Tokyo, y cada hijo informa su
 * new Date(2026, 0, 1).getTimezoneOffset() (0 y -540): sin ese dato, un hijo que ignorara la zona
 * pasaría las pruebas sin probar nada. Tokio va quince horas adelante de México, así que con un
 * error de conversión hasta una captura de la tarde (las 16:37 de EXT004) cambiaría de día, cosa
 * que en UTC solo pasa después de las 18:00.
 *
 * El arnés es el de tests/config.daily-summary.test.js, copiado y no importado: spawnSync recibe
 * un ARRAY de argv y nunca se le activa la opción de shell. El env del hijo se arma desde cero
 * (TZ y PATH, más SystemRoot en Windows) y no hereda el del proceso de Jest. undefined y NaN no
 * viajan en JSON (salen como null), así que esos dos se prueban dentro del proceso de Jest, junto
 * con la tabla completa.
 *
 * Prueba negativa (S-6 / D-24), corriendo esta suite contra origin/master:
 *   DEBEN FALLAR todos los casos: el módulo src/utils/ForeignXmlBuilder.js no existe.
 */

const BUILDER_PATH = path.join(__dirname, '..', '..', 'src', 'utils', 'ForeignXmlBuilder.js');

// Bajo `node -e`, argv[1] es el primer argumento de usuario: la ruta del módulo. argv[2] es la
// tabla de entradas en JSON. stdout queda como un solo JSON: el desfase del hijo y, por cada
// entrada, lo que dieron las dos funciones.
const PROBE = [
    'const builder = require(process.argv[1]);',
    'const inputs = JSON.parse(process.argv[2]);',
    'process.stdout.write(JSON.stringify({',
    '    offset: new Date(2026, 0, 1).getTimezoneOffset(),',
    '    dt: inputs.map((value) => builder.formatMexicoDateTime(value)),',
    '    day: inputs.map((value) => builder.mexicoDayOf(value)),',
    '}));',
].join('\n');

/** Carga el builder dentro del proceso de Jest. Perezoso, para que en rojo falle cada caso. */
function loadBuilder() {
    return require(BUILDER_PATH);
}

/**
 * Corre la tabla en un proceso hijo que ARRANCA con la zona dada y devuelve su código de salida y
 * sus streams.
 */
function runInTz(tz, inputs) {
    const env = { TZ: tz, PATH: process.env.PATH };
    if (process.env.SystemRoot) {
        env.SystemRoot = process.env.SystemRoot;
    }
    const result = spawnSync(process.execPath, ['-e', PROBE, BUILDER_PATH, JSON.stringify(inputs)], {
        env,
        encoding: 'utf8',
    });
    return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

// [entrada, formatMexicoDateTime, mexicoDayOf, por qué]. Las entradas viajan en JSON al hijo.
const CASOS = [
    ['2026-02-06T16:37:30.737-06:00', '2026-02-06T16:37:30', '2026-02-06', 'date de EXT004: hora y desfase de México'],
    ['2026-02-06T19:30:00-06:00', '2026-02-06T19:30:00', '2026-02-06', 'después de las 18:00: en UTC ya es el día 07'],
    ['2026-12-07T00:00:00.000-06:00', '2026-12-07T00:00:00', '2026-12-07', 'solo día como lo guarda el portal (EXT005)'],
    ['2026-12-07', '2026-12-07T00:00:00', '2026-12-07', 'solo día sin hora ni zona: conserva el día'],
    ['2026-12-07T10:15', '2026-12-07T10:15:00', '2026-12-07', 'sin zona: hora de pared de México, segundos 00'],
    [1796674819964, '2026-12-07T14:20:19', '2026-12-07', 'created_at de EXT005 como número'],
    ['1796674819964', '2026-12-07T14:20:19', '2026-12-07', 'created_at como texto de dígitos (M-2)'],
    ['2026-12-08T05:59:59.000Z', '2026-12-07T23:59:59', '2026-12-07', 'un segundo antes de la medianoche de México'],
    ['2026-12-08T06:00:00.000Z', '2026-12-08T00:00:00', '2026-12-08', 'la medianoche de México sale 00, no 24'],
    [' 2026-12-07 ', '2026-12-07T00:00:00', '2026-12-07', 'texto con espacios: se recorta'],
    ['2026-02-06T16:37:30.737123-06:00', '2026-02-06T16:37:30', '2026-02-06', 'seis decimales: los segundos se truncan igual'],
    ['abc', null, null, 'texto ilegible'],
    ['', null, null, 'texto vacío'],
    [null, null, null, 'null'],
    ['2026-02-30', null, null, 'el 30 de febrero no existe'],
    ['2026-12-07T25:00', null, null, 'hora 25'],
    ['2026-12-07T10:60', null, null, 'minuto 60'],
    ['2026-02-30T10:00:00-06:00', null, null, 'con zona, 30 de febrero: V8 lo correría al 2 de marzo'],
    ['2026-12-07T24:00:00-06:00', null, null, 'con zona, hora 24: V8 la aceptaría'],
    ['07/12/2026', null, null, 'orden de México con diagonales'],
];

const TITLE = '%p → %p / %p (%s)';

describe.each([
    ['UTC', 0],
    ['Asia/Tokyo', -540],
])('proceso hijo con TZ=%s', (tz, expectedOffset) => {
    let run;
    let parsed;

    beforeAll(() => {
        run = runInTz(tz, CASOS.map((caso) => caso[0]));
        try {
            parsed = JSON.parse(run.stdout);
        } catch (error) {
            parsed = null;
        }
    });

    test(`el hijo arrancó con la zona pedida: getTimezoneOffset() = ${expectedOffset}`, () => {
        expect(run.stderr).toBe('');
        expect(run.status).toBe(0);
        expect(parsed).not.toBeNull();
        expect(parsed.offset).toBe(expectedOffset);
    });

    test.each(CASOS.map((caso, index) => [...caso, index]))(TITLE, (input, dt, day, why, index) => {
        expect(parsed).not.toBeNull();
        expect(parsed.dt[index]).toBe(dt);
        expect(parsed.day[index]).toBe(day);
    });
});

describe('dentro del proceso de Jest (la misma tabla, más lo que JSON no transporta)', () => {
    test.each(CASOS)(TITLE, (input, dt, day) => {
        const { formatMexicoDateTime, mexicoDayOf } = loadBuilder();
        expect(formatMexicoDateTime(input)).toBe(dt);
        expect(mexicoDayOf(input)).toBe(day);
    });

    test.each([
        [undefined, 'undefined'],
        [NaN, 'NaN'],
        [Infinity, 'Infinity'],
        [true, 'un booleano'],
        [{}, 'un objeto'],
        [new Date(Number.NaN), 'un Date inválido'],
    ])('%p da null en las dos funciones (%s)', (input) => {
        const { formatMexicoDateTime, mexicoDayOf } = loadBuilder();
        expect(formatMexicoDateTime(input)).toBeNull();
        expect(mexicoDayOf(input)).toBeNull();
    });

    test('un Date válido se formatea en hora de México', () => {
        const { formatMexicoDateTime, mexicoDayOf } = loadBuilder();
        expect(formatMexicoDateTime(new Date('2026-12-08T05:59:59.000Z'))).toBe('2026-12-07T23:59:59');
        expect(mexicoDayOf(new Date('2026-12-08T06:00:00.000Z'))).toBe('2026-12-08');
    });
});

describe('isRealIsoDate (la tabla de tests/config.foreign-docs.test.js)', () => {
    test.each([
        ['2027-01-25', 'fecha real'],
        [' 2027-01-25 ', 'con espacios: se recorta'],
        ['2028-02-29', '29 de febrero de año bisiesto'],
    ])('%p → true (%s)', (input) => {
        expect(loadBuilder().isRealIsoDate(input)).toBe(true);
    });

    test.each([
        ['2026-13-40', 'mes 13'],
        ['2026-02-30', 'el 30 de febrero no existe'],
        ['2027-02-29', '2027 no es bisiesto'],
        ['2027-1-25', 'mes de un dígito'],
        ['25/01/2027', 'orden de México'],
        ['2027-01-25T00:00', 'trae hora'],
        ['abc', 'texto ilegible'],
        ['', 'vacío'],
        [null, 'null'],
        [undefined, 'undefined'],
        [20270125, 'número'],
    ])('%p → false (%s)', (input) => {
        expect(loadBuilder().isRealIsoDate(input)).toBe(false);
    });
});
