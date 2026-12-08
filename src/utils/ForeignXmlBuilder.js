// Fase 26 (REQ-26-08 a REQ-26-11, D-02): XML de los documentos de proveedores extranjeros
// (FOREIGN y FOREIGN_CREDIT_NOTE) que lee el importador, y los ayudantes de fecha, monto, OC y
// banco que lo alimentan.
//
// Módulo sin I/O: no lee ni escribe disco, no abre red y no guarda estado de módulo; lo único a
// nivel de módulo son constantes inmutables (CLAUDE.md §3, el mismo contrato que DailySummary.js).
// Tampoco lee la config ni el reloj: el documento, el proveedor y la empresa entran como
// argumentos. Su única dependencia es xml2js, la biblioteca con que lo nacional arma su XML. Así
// las pruebas lo cargan sin dobles, y un proceso hijo lo carga limpio para probar la zona (D-25).
//
// Por qué la zona va fija (D-11): la Fecha del XML es la del comprobante en hora de México, y de
// esa fecha sale el tipo de cambio que aplica el importador. Los servidores pueden estar en UTC,
// así que la conversión no depende de la zona del proceso: va explícita a America/Mexico_City,
// que no tiene horario de verano desde 2022. El mismo formateador da el día de creación que el
// controlador compara con la fecha de corte (D-04): un solo reloj y una sola prueba de zona.

// D-11: zona fija y ciclo de 00 a 23, para que la medianoche salga 00 y no 24 (riesgo W-05 de la
// 20.7). Congelado: es una constante de módulo y no guarda nada entre llamadas.
const MEXICO_FORMATTER = Object.freeze(new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Mexico_City',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
}));

/**
 * `true` si año, mes y día forman una fecha que existe. Ida y vuelta con aritmética UTC sobre la
 * fecha sin hora, como `isIsoDate` de DailySummary.js: el 30 de febrero vuelve como 2 de marzo y
 * no pasa.
 */
function isRealDay(year, month, day) {
    const probe = new Date(Date.UTC(year, month - 1, day));
    return probe.getUTCFullYear() === year
        && probe.getUTCMonth() === month - 1
        && probe.getUTCDate() === day;
}

/**
 * `true` solo para un texto `AAAA-MM-DD` (recortado) que además es una fecha real del calendario.
 * Copia de `isIsoDate` de DailySummary.js, con `trim`; la misma tabla que la guarda de
 * FOREIGN_DOCS_START_DATE en src/config.js.
 *
 * @param {*} text
 * @returns {boolean}
 */
function isRealIsoDate(text) {
    if (typeof text !== 'string') {
        return false;
    }
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text.trim());
    if (match === null) {
        return false;
    }
    const [year, month, day] = match.slice(1).map(Number);
    return isRealDay(year, month, day);
}

/**
 * Un instante, formateado en hora de México como `AAAA-MM-DDTHH:MM:SS`. Un Date inválido, o un
 * año que no sale con cuatro dígitos, da `null`.
 */
function formatInstant(date) {
    if (Number.isNaN(date.getTime())) {
        return null;
    }
    const parts = {};
    for (const part of MEXICO_FORMATTER.formatToParts(date)) {
        parts[part.type] = part.value;
    }
    const text = `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}`;
    return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(text) ? text : null;
}

/**
 * Fecha y hora en hora de México, `AAAA-MM-DDTHH:MM:SS`, sin depender de la zona del proceso.
 *
 * - Un Date válido o un número finito (milisegundos epoch, como `created_at`) se formatean.
 * - Un texto (recortado) de solo dígitos es un epoch en milisegundos: `created_at` puede llegar
 *   como texto, y un epoch en texto no lo entiende el constructor de Date (M-2).
 * - `AAAA-MM-DD` real sale `AAAA-MM-DDT00:00:00` sin conversión: conserva el día capturado.
 * - `AAAA-MM-DDTHH:MM[:SS[.fff]]` sin zona es hora de pared de México: sale tal cual, con
 *   segundos `00` si faltan.
 * - Con `Z` o con desfase `±HH:MM` se convierte el instante a hora de México.
 *
 * En las dos formas con hora, las partes se validan antes de usarlas (día real, hora hasta 23,
 * minutos y segundos hasta 59, desfase hasta 23:59): el constructor de Date de V8 convierte un 30
 * de febrero en 2 de marzo y acepta la hora 24. Cualquier otra entrada da `null`, y el
 * controlador falla cerrado con `fecha-invalida` (D-16).
 *
 * @param {*} value
 * @returns {string|null}
 */
function formatMexicoDateTime(value) {
    if (value instanceof Date) {
        return formatInstant(value);
    }
    if (typeof value === 'number') {
        return Number.isFinite(value) ? formatInstant(new Date(value)) : null;
    }
    if (typeof value !== 'string') {
        return null;
    }
    const text = value.trim();
    if (/^\d+$/.test(text)) {
        return formatInstant(new Date(Number(text)));
    }
    const dayOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
    if (dayOnly !== null) {
        return isRealIsoDate(text) ? `${text}T00:00:00` : null;
    }
    const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(Z|[+-](\d{2}):(\d{2}))?$/.exec(text);
    if (match === null) {
        return null;
    }
    const [, year, month, day, hour, minute, second = '00', zone, zoneHour, zoneMinute] = match;
    const partsValid = isRealDay(Number(year), Number(month), Number(day))
        && Number(hour) <= 23
        && Number(minute) <= 59
        && Number(second) <= 59;
    if (!partsValid) {
        return null;
    }
    if (zone === undefined) {
        return `${year}-${month}-${day}T${hour}:${minute}:${second}`;
    }
    if (zone !== 'Z' && (Number(zoneHour) > 23 || Number(zoneMinute) > 59)) {
        return null;
    }
    return formatInstant(new Date(text));
}

/**
 * Día en hora de México, `AAAA-MM-DD`, con las mismas reglas que `formatMexicoDateTime`. Es el
 * día de creación (`created_at`) que el controlador compara con la fecha de corte (D-04).
 *
 * @param {*} value
 * @returns {string|null}
 */
function mexicoDayOf(value) {
    const text = formatMexicoDateTime(value);
    return text === null ? null : text.slice(0, 10);
}

module.exports = {
    formatMexicoDateTime,
    mexicoDayOf,
    isRealIsoDate,
};
