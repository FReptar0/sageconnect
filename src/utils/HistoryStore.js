/**
 * HistoryStore - armado y archivo del historial de ejecuciones (fase 25, planes 25-02 y 25-14).
 *
 * - enrichHistoryRecord: copia los pasos de la operación al registro, ajusta
 *   success y arma errors como «paso (base): motivo» sin ids de empresa (H-7).
 *   summary pasa por el mismo saneo que errors (25-15, IN-02), y una foto de una
 *   operación ya soltada con pasos abiertos nunca queda correcta (25-15, WR-01).
 * - pruneHistory / capHistory: 7 días y tope de 2,000.
 * - loadHistoryFile: nunca lanza. Separa la E/S del contenido (25-14, WR-02):
 *   'io-error', con el code del sistema, cuando el archivo existe pero no se
 *   pudo consultar ni leer (otro programa lo tiene abierto, permisos);
 *   'unreadable' y 'too-large' cuando el contenido no sirve. ENOENT por
 *   carrera → missing (25-20, WR-101): un archivo que se borra entre
 *   existsSync y el stat o la lectura es lo mismo que no tener archivo.
 * - saveHistoryFile: escribe con writeHistoryFileAtomically y deja propagar el
 *   error a quien la llama (OperationManager lo atrapa).
 * - writeHistoryFileAtomically: escritor propio del historial (temporal + fsync
 *   + rename). El fsync pasa a disco los datos del temporal antes del rename:
 *   sin él, un apagón puede dejar en NTFS el archivo ya renombrado pero sin
 *   contenido. Los centinelas de fin de mes siguen con su escritor, sin cambios.
 * - setAsideHistoryFile: aparta a <archivo>.ilegible lo que no se pudo leer al
 *   arrancar, para que ninguna escritura lo pise; una sola copia (la siguiente
 *   la reemplaza). Nunca lanza.
 *
 * Sin estado de módulo, sin temporizadores y sin disco al cargarse.
 */

const fs = require('fs');
const path = require('path');
const {
    RETENTION_MS,
    MAX_HISTORY_RECORDS,
    replaceTenantIds,
    stepErrorText,
} = require('./HistoryQuery');

const HISTORY_FILE_NAME = 'historial-ejecuciones.json';
const HISTORY_FILE_VERSION = 1;
const MAX_ERROR_CHARS = 500;
const MAX_HISTORY_FILE_BYTES = 32 * 1024 * 1024;
// Copia apartada de un archivo que no se pudo leer al arrancar (25-14, WR-02).
const UNREADABLE_SUFFIX = '.ilegible';
// Registros sin origen (D-10): tiempo agotado y liberación forzada.
const SOURCELESS_ERROR_CODES = Object.freeze(['Timeout', 'ManualForceRelease']);
const VALID_SOURCES = Object.freeze(['manual', 'cron']);
// Error que se agrega a una ejecución que siguió después de soltar el candado (25-15, WR-01).
const INCOMPLETE_STEPS_TEXT = 'Pasos incompletos: la ejecución siguió después de soltar el candado';

function truncateText(value, max = MAX_ERROR_CHARS) {
    if (value === null || value === undefined) return null;
    return String(value).slice(0, max);
}

/**
 * Texto de error que se guarda: primero sustituye cada id de empresa por su
 * base (token completo) y después recorta, para que el recorte nunca deje
 * medio id.
 */
function cleanErrorText(value, tenants) {
    return truncateText(replaceTenantIds(value, tenants));
}

function copySteps(stepProgress, tenants) {
    if (!Array.isArray(stepProgress)) return [];
    const out = [];
    for (const entry of stepProgress) {
        if (!entry || typeof entry !== 'object') continue;
        out.push({
            step: entry.step,
            tenant: entry.tenant ?? null,
            startedAt: entry.startedAt,
            finishedAt: entry.finishedAt ?? null,
            error: cleanErrorText(entry.error, tenants),
        });
    }
    return out;
}

function isSourcelessErrors(errors) {
    return Array.isArray(errors) && errors.length === 1 && SOURCELESS_ERROR_CODES.includes(errors[0]);
}

/**
 * Arma el registro que se guarda (D-08, D-09, D-10, D-14c, H-7).
 *
 * @param {Object} record - el que entregan los llamadores de addHistory
 * @param {{ stepProgress: Array, source?: string, fromSnapshot?: boolean }|null} found - pasos de
 *   su operación; fromSnapshot: true cuando salen de la foto de una operación ya soltada
 * @param {Array<{ id: string, database: string }>} tenants - config.portal.tenants
 * @returns {Object} registro nuevo (o record tal cual si no es objeto)
 */
function enrichHistoryRecord(record, found, tenants) {
    if (!record || typeof record !== 'object') return record;
    const entry = { ...record };
    const originalErrors = Array.isArray(record.errors) ? record.errors : null;

    if (typeof record.failedReason === 'string') {
        entry.failedReason = cleanErrorText(record.failedReason, tenants);
    }
    // IN-02 (25-15): summary con el mismo saneo y el mismo tope que los errores.
    if (typeof record.summary === 'string') {
        entry.summary = cleanErrorText(record.summary, tenants);
    }

    if (!found) {
        if (originalErrors) {
            entry.errors = originalErrors.map((e) => cleanErrorText(e, tenants));
        }
        return entry;
    }

    const rawSteps = Array.isArray(found.stepProgress)
        ? found.stepProgress.filter((s) => s && typeof s === 'object')
        : [];
    entry.steps = copySteps(rawSteps, tenants);

    const failedSteps = rawSteps.filter((s) => s.error !== null && s.error !== undefined);
    const errors = failedSteps.map((s) => stepErrorText(s.step, s.error, s.tenant ?? null, tenants));
    const stepErrors = new Set(failedSteps.map((s) => replaceTenantIds(String(s.error), tenants)));
    if (originalErrors) {
        for (const e of originalErrors) {
            const clean = replaceTenantIds(e, tenants);
            if (typeof clean === 'string' && stepErrors.has(clean)) continue;
            errors.push(clean);
        }
    }
    // WR-01 (25-15, mitigación): después de soltar el candado (auto-release o liberación
    // forzada) los pasos ya no se registran, así que una foto con pasos abiertos no puede
    // dar una ejecución correcta. Los registros del propio corte (['Timeout'],
    // ['ManualForceRelease']) ya son fallidos y no llevan el texto. El arreglo completo
    // (pasos con dueño y guarda de dueño en el tick) es D-25-03.
    const abiertos = rawSteps.filter((s) => s.finishedAt === null || s.finishedAt === undefined).length;
    const incompleta = found.fromSnapshot === true && abiertos > 0 && !isSourcelessErrors(originalErrors);
    if (incompleta) errors.push(INCOMPLETE_STEPS_TEXT);
    entry.errors = errors.map((e) => truncateText(e));
    entry.success = record.success === true && failedSteps.length === 0 && !incompleta;

    const ownSource = Object.prototype.hasOwnProperty.call(record, 'source');
    if (!ownSource && VALID_SOURCES.includes(found.source) && !isSourcelessErrors(originalErrors)) {
        entry.source = found.source;
    }
    return entry;
}

function startedAtMs(record) {
    if (!record || typeof record !== 'object') return NaN;
    return new Date(record.startedAt).getTime();
}

/** Tope de 2,000 por orden de llegada (los más recientes al final). */
function capHistory(records) {
    if (!Array.isArray(records)) return [];
    return records.length > MAX_HISTORY_RECORDS
        ? records.slice(records.length - MAX_HISTORY_RECORDS)
        : records.slice();
}

/** Descarta startedAt inválido o anterior a nowMs − 7 días y aplica el tope. */
function pruneHistory(records, nowMs) {
    if (!Array.isArray(records)) return [];
    const cutoff = nowMs - RETENTION_MS;
    const kept = records.filter((r) => {
        const ms = startedAtMs(r);
        return Number.isFinite(ms) && ms >= cutoff;
    });
    return capHistory(kept);
}

/**
 * Resultado de un error de E/S: el único que lleva code (25-14, WR-02).
 * ENOENT por carrera → missing (25-20, WR-101): el archivo se borró entre existsSync y
 * el stat o la lectura; no hay nada que proteger, así que sale como missing y sin code.
 */
function ioErrorResult(err) {
    if (err && err.code === 'ENOENT') {
        return { status: 'missing', records: [], dropped: 0 };
    }
    return { status: 'io-error', code: (err && err.code) || null, records: [], dropped: 0 };
}

/**
 * Lee el archivo del historial. Nunca lanza.
 * 'io-error' (con su code) si el archivo existe pero la consulta de su tamaño o la
 * lectura fallan: otro programa lo tiene abierto (EBUSY, EPERM) o faltan permisos
 * (EACCES). ENOENT por carrera → missing (25-20, WR-101): si el archivo desaparece
 * entre existsSync y el stat o la lectura, el resultado es el mismo que sin archivo.
 * 'too-large' (sin leer el contenido) y 'unreadable' (no es JSON o no
 * trae un arreglo records) no llevan code.
 * @returns {{ status: 'loaded'|'missing'|'unreadable'|'too-large'|'io-error', code?: string|null, records: Array, dropped: number }}
 */
function loadHistoryFile(filePath, nowMs) {
    try {
        if (typeof filePath !== 'string' || !fs.existsSync(filePath)) {
            return { status: 'missing', records: [], dropped: 0 };
        }
        let size;
        try {
            size = fs.statSync(filePath).size;
        } catch (err) {
            return ioErrorResult(err);
        }
        if (size > MAX_HISTORY_FILE_BYTES) {
            return { status: 'too-large', records: [], dropped: 0 };
        }
        let text;
        try {
            text = fs.readFileSync(filePath, 'utf8');
        } catch (err) {
            return ioErrorResult(err);
        }
        let payload;
        try {
            payload = JSON.parse(text);
        } catch (_err) {
            return { status: 'unreadable', records: [], dropped: 0 };
        }
        if (!payload || typeof payload !== 'object' || !Array.isArray(payload.records)) {
            return { status: 'unreadable', records: [], dropped: 0 };
        }
        const records = pruneHistory(payload.records, nowMs);
        return { status: 'loaded', records, dropped: payload.records.length - records.length };
    } catch (_err) {
        return { status: 'unreadable', records: [], dropped: 0 };
    }
}

/**
 * Escritura atómica del archivo del historial (25-14, WR-02): temporal, fsync y rename.
 * El descriptor del temporal se cierra siempre (finally), aunque la escritura o el
 * fsync fallen. Deja propagar cualquier error a quien la llama. Todas las llamadas
 * van por el objeto fs (las pruebas espían sus funciones). Mismo formato de siempre:
 * JSON con sangría de 2.
 */
function writeHistoryFileAtomically(filePath, payload) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    const tmp = filePath + '.tmp';
    const fd = fs.openSync(tmp, 'w');
    try {
        fs.writeFileSync(fd, JSON.stringify(payload, null, 2), 'utf8');
        fs.fsyncSync(fd);
    } finally {
        fs.closeSync(fd);
    }
    fs.renameSync(tmp, filePath);
}

/** Guarda { version, savedAt, records } con el escritor del historial. Deja propagar el error. */
function saveHistoryFile(filePath, records) {
    writeHistoryFileAtomically(filePath, {
        version: HISTORY_FILE_VERSION,
        savedAt: new Date().toISOString(),
        records,
    });
}

/**
 * Aparta a <archivo>.ilegible el archivo del historial que no se pudo leer al arrancar,
 * para que la siguiente escritura no lo pise (25-14, WR-02). Una sola copia: el rename
 * reemplaza una .ilegible previa (POSIX y Node en Windows reemplazan el destino), así
 * que lo apartado no crece. Nunca lanza: si no puede apartarlo, devuelve el code.
 * @param {string} filePath
 * @returns {{ moved: boolean, target: string|null, code: string|null }}
 */
function setAsideHistoryFile(filePath) {
    if (typeof filePath !== 'string') {
        return { moved: false, target: null, code: null };
    }
    const target = filePath + UNREADABLE_SUFFIX;
    try {
        fs.renameSync(filePath, target);
        return { moved: true, target, code: null };
    } catch (err) {
        return { moved: false, target: null, code: (err && err.code) || null };
    }
}

module.exports = {
    HISTORY_FILE_NAME,
    HISTORY_FILE_VERSION,
    MAX_ERROR_CHARS,
    MAX_HISTORY_FILE_BYTES,
    SOURCELESS_ERROR_CODES,
    UNREADABLE_SUFFIX,
    INCOMPLETE_STEPS_TEXT,
    truncateText,
    copySteps,
    enrichHistoryRecord,
    pruneHistory,
    capHistory,
    loadHistoryFile,
    saveHistoryFile,
    writeHistoryFileAtomically,
    setAsideHistoryFile,
};
