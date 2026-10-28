/**
 * HistoryStore - armado y archivo del historial de ejecuciones (fase 25, plan 25-02).
 *
 * - enrichHistoryRecord: copia los pasos de la operación al registro, ajusta
 *   success y arma errors como «paso (base): motivo» sin ids de empresa (H-7).
 * - pruneHistory / capHistory: 7 días y tope de 2,000.
 * - loadHistoryFile: nunca lanza. saveHistoryFile: escritura atómica que deja
 *   propagar el error a quien la llama (OperationManager lo atrapa).
 *
 * Sin estado de módulo, sin temporizadores y sin disco al cargarse.
 */

const fs = require('fs');
const { writeSentinelAtomically, readSentinelPayload } = require('./EomNotification');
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
// Registros sin origen (D-10): tiempo agotado y liberación forzada.
const SOURCELESS_ERROR_CODES = Object.freeze(['Timeout', 'ManualForceRelease']);
const VALID_SOURCES = Object.freeze(['manual', 'cron']);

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
 * @param {{ stepProgress: Array, source?: string }|null} found - pasos de su operación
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
    entry.errors = errors.map((e) => truncateText(e));
    entry.success = record.success === true && failedSteps.length === 0;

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
 * Lee el archivo del historial. Nunca lanza.
 * @returns {{ status: 'loaded'|'missing'|'unreadable'|'too-large', records: Array, dropped: number }}
 */
function loadHistoryFile(filePath, nowMs) {
    try {
        if (typeof filePath !== 'string' || !fs.existsSync(filePath)) {
            return { status: 'missing', records: [], dropped: 0 };
        }
        if (fs.statSync(filePath).size > MAX_HISTORY_FILE_BYTES) {
            return { status: 'too-large', records: [], dropped: 0 };
        }
        const payload = readSentinelPayload(filePath);
        if (!payload || typeof payload !== 'object' || !Array.isArray(payload.records)) {
            return { status: 'unreadable', records: [], dropped: 0 };
        }
        const records = pruneHistory(payload.records, nowMs);
        return { status: 'loaded', records, dropped: payload.records.length - records.length };
    } catch (_err) {
        return { status: 'unreadable', records: [], dropped: 0 };
    }
}

/** Escritura atómica (archivo temporal + rename). Deja propagar el error. */
function saveHistoryFile(filePath, records) {
    writeSentinelAtomically(filePath, {
        version: HISTORY_FILE_VERSION,
        savedAt: new Date().toISOString(),
        records,
    });
}

module.exports = {
    HISTORY_FILE_NAME,
    HISTORY_FILE_VERSION,
    MAX_ERROR_CHARS,
    MAX_HISTORY_FILE_BYTES,
    SOURCELESS_ERROR_CODES,
    truncateText,
    copySteps,
    enrichHistoryRecord,
    pruneHistory,
    capHistory,
    loadHistoryFile,
    saveHistoryFile,
};
