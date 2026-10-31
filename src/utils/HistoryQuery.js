/**
 * HistoryQuery — consultas puras sobre el historial de ejecuciones (fase 25).
 *
 * Convierte el arreglo de registros que guarda OperationManager en lo que piden
 * el panel y el CSV: registro compacto, filtros por rango/origen/resultado,
 * páginas, resumen del rango, búsqueda por operationId y textos de error sin el
 * id de empresa del portal.
 *
 * Módulo sin dependencias: no requiere config ni ningún otro módulo de src/, así
 * que lo usan las rutas, OperationManager y la vista previa local sin la
 * configuración real. Always-on (CLAUDE.md §3): solo constantes congeladas y
 * funciones; no crea temporizadores, listeners ni estado de módulo mutable.
 *
 * Forma de un registro: { taskId, operationId, startedAt, finishedAt, success,
 * errors, summary, stuckOnStep?, stuckOnTenant?, source?, steps? }, con
 * steps = [{ step, tenant, startedAt, finishedAt, error }] (tenant null para el
 * importador). `tenants` es config.portal.tenants; aquí solo se leen id y database.
 */

/** Ventana de retención del historial: 7 días. OperationManager toma el valor de aquí. */
const RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

/** Tope de registros que guarda OperationManager. */
const MAX_HISTORY_RECORDS = 2000;

const DEFAULT_PAGE_SIZE = 10;
const MAX_PAGE_SIZE = 50;

/** Pasos por empresa, en el orden de forResponse (src/background.js). */
const CYCLE_STEPS = Object.freeze([
    'buildProviders',
    'downloadCFDI',
    'checkPayments',
    'uploadPayments',
    'createPurchaseOrders',
    'processOrderChanges',
    'closePurchaseOrders',
]);

/** Paso global del importador (tenant null), al final del ciclo. */
const IMPORTER_STEP = 'startChildProcess';

/** Nombre visible de cada paso (25-UI-SPEC «Barra de pasos»). */
const STEP_LABELS = Object.freeze({
    buildProviders: 'Proveedores',
    downloadCFDI: 'Facturas',
    checkPayments: 'Complementos',
    uploadPayments: 'Pagos',
    createPurchaseOrders: 'OC nuevas',
    processOrderChanges: 'Cambios en OC',
    closePurchaseOrders: 'Cierre de OC',
    startChildProcess: 'Registro en Sage',
});

/** Encabezados del CSV, en orden (25-UI-SPEC «CSV»). */
const CSV_HEADERS = Object.freeze([
    'Inicio',
    'Fin',
    'Origen',
    'Duración',
    'Duración (s)',
    'Pasos correctos',
    'Pasos totales',
    'Resultado',
    'Paso con error',
    'Empresa',
    'Motivo',
    'Operación',
]);

/** Valores cerrados de los filtros; cualquier otro valor no filtra. */
const ORIGINS = Object.freeze(['manual', 'cron']);
const RESULTS = Object.freeze(['ok', 'error']);

/**
 * Convierte una fecha a milisegundos.
 * @param {Date|string|number} value
 * @returns {number|null} ms, o null si no es una fecha válida.
 */
function toMs(value) {
    let ms = null;
    if (value instanceof Date) {
        ms = value.getTime();
    } else if (typeof value === 'string') {
        ms = Date.parse(value);
    } else if (typeof value === 'number') {
        ms = value;
    }
    return typeof ms === 'number' && Number.isFinite(ms) ? ms : null;
}

/**
 * Etiqueta que sustituye el id de cada empresa configurada con id: su base o, si no
 * tiene base (database vacía o ausente), 'empresa N', con N = su posición en la
 * configuración (25-15, IN-02): el id del portal nunca queda en un texto. Si un id se
 * repite, gana la última base no vacía, como antes; la etiqueta neutra solo cuando
 * ninguna de sus entradas tiene base.
 * @param {Array<{id: string, database: string}>} tenants
 * @returns {Object} id → etiqueta, sin prototipo
 */
function tenantLabels(tenants) {
    const byId = Object.create(null);
    if (!Array.isArray(tenants)) return byId;
    tenants.forEach((t, i) => {
        if (!t || typeof t.id !== 'string' || t.id === '') return;
        if (typeof t.database === 'string' && t.database !== '') {
            byId[t.id] = t.database;
        } else if (!(t.id in byId)) {
            byId[t.id] = `empresa ${i + 1}`;
        }
    });
    return byId;
}

/**
 * Nombre de la base de Sage 300 de una empresa del portal.
 * @param {string|null} tenantId - id de empresa del portal.
 * @param {Array<{id: string, database: string}>} tenants
 * @returns {string|null}
 */
function companyOf(tenantId, tenants) {
    if (tenantId === null || tenantId === undefined || !Array.isArray(tenants)) return null;
    const found = tenants.find((t) => t && t.id === tenantId);
    return found && typeof found.database === 'string' && found.database !== '' ? found.database : null;
}

function escapeRegExp(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Sustituye cada id de empresa configurado por su base (o por 'empresa N' si la empresa
 * no tiene base, ver tenantLabels), solo como token completo (no precedido ni seguido
 * por letra, dígito, '_' o '-'). El resto del texto queda igual, incluido el centinela
 * 'Step timeout after …'. Lo que no es cadena vuelve igual.
 * @param {*} text
 * @param {Array<{id: string, database: string}>} tenants
 * @returns {*}
 */
function replaceTenantIds(text, tenants) {
    if (typeof text !== 'string') return text;
    const byId = tenantLabels(tenants);
    const ids = Object.keys(byId);
    if (ids.length === 0) return text;
    // Los ids más largos primero: una sola pasada, sin volver a sustituir lo ya sustituido.
    const alternatives = ids
        .sort((a, b) => b.length - a.length)
        .map(escapeRegExp)
        .join('|');
    const pattern = new RegExp(`(?<![\\p{L}\\p{N}_-])(?:${alternatives})(?![\\p{L}\\p{N}_-])`, 'gu');
    return text.replace(pattern, (match) => byId[match]);
}

/**
 * Texto de un error de paso, como lo guarda el historial:
 * «paso (base): mensaje» o «paso: mensaje» (paso global o empresa desconocida).
 * Nunca lleva el id de la empresa.
 * @param {string} step
 * @param {*} error
 * @param {string|null} tenantId
 * @param {Array<{id: string, database: string}>} tenants
 * @returns {string}
 */
function stepErrorText(step, error, tenantId, tenants) {
    const text = replaceTenantIds(String(error), tenants);
    const base = companyOf(tenantId, tenants);
    return base ? `${step} (${base}): ${text}` : `${step}: ${text}`;
}

/**
 * Duración del registro en ms (finishedAt − startedAt) o null.
 * @param {Object} record
 * @returns {number|null}
 */
function durationMsOf(record) {
    if (!record || typeof record !== 'object') return null;
    const start = toMs(record.startedAt);
    const end = toMs(record.finishedAt);
    if (start === null || end === null || end < start) return null;
    return end - start;
}

/**
 * Total de segmentos de la barra de pasos: 7 × empresas + 1 (el importador).
 * Empresas = las configuradas; sin ellas, las distintas que aparecen en los pasos;
 * sin ninguna, 1.
 * @param {Array} steps
 * @param {Array} tenants
 * @returns {number}
 */
function stepsTotalFor(steps, tenants) {
    let n = 0;
    if (Array.isArray(tenants) && tenants.length > 0) {
        n = tenants.length;
    } else if (Array.isArray(steps)) {
        const seen = [];
        for (const s of steps) {
            if (s && s.tenant !== null && s.tenant !== undefined && !seen.includes(s.tenant)) {
                seen.push(s.tenant);
            }
        }
        n = seen.length;
    }
    if (n === 0) n = 1;
    return CYCLE_STEPS.length * n + 1;
}

function firstError(record) {
    return Array.isArray(record.errors) && record.errors.length > 0 ? record.errors[0] : null;
}

/**
 * Último paso que empezó en un registro cortado (cierre de huecos 25-23; decisión de
 * Yahir del 2026-10-30, «Después del paso N… (Recomendado)»), para que la columna
 * Detalle diga lo mismo que la franja. Cortado, como en el panel: `errors` trae
 * exactamente Timeout o ManualForceRelease, o un texto que empieza con «Pasos
 * incompletos» (SOURCELESS_ERROR_CODES e INCOMPLETE_STEPS_TEXT de HistoryStore.js,
 * que requiere a este módulo: requerirlo aquí sería un ciclo).
 * La posición es la de la barra de pasos (25-UI-SPEC, reglas de derivación 1 y 2):
 * las empresas en el orden de `tenants` (sin configurar, las de los pasos de empresa
 * en orden de aparición; sin ninguna, una sola), 7 pasos cada una y el importador al
 * final. Un paso o una empresa fuera de esa lista no cuenta.
 * @param {Object} record
 * @param {Array} steps - los pasos del registro (solo objetos).
 * @param {Array} tenants
 * @returns {{step: string, company: string|null, position: number}|null} null si el
 * registro no es un corte o si ningún paso que cuenta empezó.
 */
function lastStepBeforeCut(record, steps, tenants) {
    const cut = /^(?:Timeout|ManualForceRelease)$|^Pasos incompletos/;
    if (!Array.isArray(record.errors) || !record.errors.some((e) => cut.test(e))) return null;
    let ids = Array.isArray(tenants)
        ? tenants.filter((t) => t && typeof t.id === 'string' && t.id !== '').map((t) => t.id)
        : [];
    if (ids.length === 0) {
        for (const s of steps) {
            if (CYCLE_STEPS.includes(s.step) && s.tenant !== null && s.tenant !== undefined && !ids.includes(s.tenant)) {
                ids.push(s.tenant);
            }
        }
    }
    if (ids.length === 0) ids = [null];
    let last = null;
    for (const s of steps) {
        if (!s.startedAt) continue;
        // Sin tenant es lo mismo que tenant null, como en el panel.
        const tenant = s.tenant === undefined ? null : s.tenant;
        let position = 0;
        if (s.step === IMPORTER_STEP && tenant === null) {
            position = CYCLE_STEPS.length * ids.length + 1;
        } else if (CYCLE_STEPS.includes(s.step) && ids.includes(tenant)) {
            position = ids.indexOf(tenant) * CYCLE_STEPS.length + CYCLE_STEPS.indexOf(s.step) + 1;
        }
        if (position > 0 && (last === null || position > last.position)) {
            last = { step: s.step, company: companyOf(tenant, tenants), position };
        }
    }
    return last;
}

/**
 * Registro compacto para la tabla (D-15): sin la lista de pasos ni ids de empresa.
 * Prioridad del paso con error: (1) el primer paso con error; (2) el paso atorado
 * de un tiempo agotado; (3) el último paso abierto de un registro fallido; (4) ninguno.
 * afterStep, afterCompany y afterPosition (cierre de huecos 25-23): el último paso que
 * empezó, su base y su posición en la barra de pasos. Solo se llenan en el caso (4) de
 * un registro cortado en el que empezó al menos un paso (lastStepBeforeCut); en
 * cualquier otro caso van en null. failedStep, failedCompany y failedReason no
 * cambian, y el CSV no usa los campos nuevos.
 * @param {Object} record
 * @param {Array} tenants
 * @returns {Object}
 */
function toCompactRecord(record, tenants) {
    const r = record && typeof record === 'object' ? record : {};
    const success = r.success === true;
    const hasSteps = Array.isArray(r.steps);
    const steps = hasSteps ? r.steps.filter((s) => s && typeof s === 'object') : [];
    const errors = Array.isArray(r.errors) ? r.errors.map((e) => replaceTenantIds(e, tenants)) : [];

    const compact = {
        taskId: r.taskId,
        operationId: r.operationId,
        startedAt: r.startedAt,
        finishedAt: r.finishedAt,
        durationMs: durationMsOf(r),
        success,
        // IN-02 (25-15): también lo que se guardó antes del saneo al guardar.
        summary: replaceTenantIds(r.summary, tenants),
        errors,
    };
    if (typeof r.source === 'string') compact.source = r.source;
    compact.hasSteps = hasSteps;
    compact.stepsOk = hasSteps
        ? steps.filter((s) => s.finishedAt !== null && s.finishedAt !== undefined && !s.error).length
        : null;
    compact.stepsTotal = hasSteps ? stepsTotalFor(steps, tenants) : null;

    let failedStep = null;
    let failedCompany = null;
    let failedReason = null;
    let after = null;
    const withError = steps.find((s) => s.error);
    const open = steps.filter((s) => s.finishedAt === null || s.finishedAt === undefined);
    if (withError) {
        failedStep = withError.step;
        failedCompany = companyOf(withError.tenant, tenants);
        failedReason = withError.error;
    } else if (!success && r.stuckOnStep) {
        failedStep = r.stuckOnStep;
        failedCompany = companyOf(r.stuckOnTenant, tenants);
        failedReason = firstError(r);
    } else if (!success && open.length > 0) {
        const last = open[open.length - 1];
        failedStep = last.step;
        failedCompany = companyOf(last.tenant, tenants);
        failedReason = firstError(r);
    } else if (!success) {
        failedReason = firstError(r);
        after = lastStepBeforeCut(r, steps, tenants);
    }
    compact.failedStep = failedStep;
    compact.failedCompany = failedCompany;
    compact.failedReason = replaceTenantIds(failedReason, tenants);
    compact.afterStep = after ? after.step : null;
    compact.afterCompany = after ? after.company : null;
    compact.afterPosition = after ? after.position : null;
    return compact;
}

function compareRecords(a, b) {
    const diff = toMs(b.startedAt) - toMs(a.startedAt);
    if (diff !== 0) return diff;
    const fa = toMs(a.finishedAt);
    const fb = toMs(b.finishedAt);
    return (fb === null ? -Infinity : fb) - (fa === null ? -Infinity : fa);
}

/**
 * Copia filtrada y ordenada (inicio descendente; a igual inicio, fin descendente).
 * Piso: nowMs − RETENTION_MS (gana sobre un `from` anterior). `to` es exclusivo.
 * origin ('manual' | 'cron') compara contra record.source; result 'ok' | 'error'.
 * Los cortes de día los manda el navegador (D-17): aquí solo se compara startedAt.
 * @param {Array} records
 * @param {{from?, to?, origin?, result?}} opts
 * @param {number} nowMs
 * @returns {Array}
 */
function filterHistory(records, opts, nowMs) {
    if (!Array.isArray(records)) return [];
    const o = opts && typeof opts === 'object' ? opts : {};
    const now = toMs(nowMs) === null ? Date.now() : toMs(nowMs);
    const from = toMs(o.from);
    const floor = from === null ? now - RETENTION_MS : Math.max(now - RETENTION_MS, from);
    const to = toMs(o.to);
    const origin = ORIGINS.includes(o.origin) ? o.origin : null;
    const result = RESULTS.includes(o.result) ? o.result : null;

    return records
        .filter((r) => {
            if (!r || typeof r !== 'object') return false;
            const start = toMs(r.startedAt);
            if (start === null || start < floor) return false;
            if (to !== null && start >= to) return false;
            if (origin !== null && r.source !== origin) return false;
            if (result === 'ok' && r.success !== true) return false;
            if (result === 'error' && r.success === true) return false;
            return true;
        })
        .sort(compareRecords);
}

function toPositiveInt(value) {
    const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
    if (typeof n !== 'number' || !Number.isFinite(n)) return null;
    const i = Math.floor(n);
    return i >= 1 ? i : null;
}

/**
 * Una página del historial filtrado, con registros compactos y el total.
 * @param {Array} records
 * @param {{from?, to?, origin?, result?, page?, pageSize?}} opts
 * @param {number} nowMs
 * @param {Array} tenants
 * @returns {{executions: Array, total: number, page: number, pageSize: number}}
 */
function queryHistory(records, opts, nowMs, tenants) {
    const o = opts && typeof opts === 'object' ? opts : {};
    const page = toPositiveInt(o.page) || 1;
    const pageSize = Math.min(toPositiveInt(o.pageSize) || DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE);
    const filtered = filterHistory(records, o, nowMs);
    const start = (page - 1) * pageSize;
    return {
        executions: filtered.slice(start, start + pageSize).map((r) => toCompactRecord(r, tenants)),
        total: filtered.length,
        page,
        pageSize,
    };
}

/**
 * Resumen del rango (conteos y duración promedio) y, dentro de los 7 días sin
 * importar el rango, la última correcta, el último error y el último registro.
 * @param {Array} records
 * @param {{from?, to?}} range
 * @param {number} nowMs
 * @param {Array} tenants
 * @returns {{total, ok, error, avgDurationMs, lastOk, lastError, latest}}
 */
function summarizeHistory(records, range, nowMs, tenants) {
    const r = range && typeof range === 'object' ? range : {};
    const inRange = filterHistory(records, { from: r.from, to: r.to }, nowMs);
    const ok = inRange.filter((x) => x.success === true).length;
    const durations = inRange.map(durationMsOf).filter((d) => d !== null);
    const avgDurationMs = durations.length > 0
        ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
        : null;

    const retained = filterHistory(records, {}, nowMs);
    const lastOk = retained.find((x) => x.success === true);
    const lastError = retained.find((x) => x.success !== true);
    const latest = retained[0];

    return {
        total: inRange.length,
        ok,
        error: inRange.length - ok,
        avgDurationMs,
        lastOk: lastOk ? toCompactRecord(lastOk, tenants) : null,
        lastError: lastError ? toCompactRecord(lastError, tenants) : null,
        latest: latest ? toCompactRecord(latest, tenants) : null,
    };
}

/**
 * Registros completos (con pasos) de un operationId, fin descendente. Puede haber
 * dos: el corte por tiempo y el final real de la misma ejecución. Devuelve copias.
 * @param {Array} records
 * @param {string} operationId
 * @returns {Array}
 */
function findHistoryRecords(records, operationId) {
    if (!Array.isArray(records)) return [];
    return records
        .filter((r) => r && typeof r === 'object' && r.operationId === operationId)
        .map((r) => {
            const copy = { ...r };
            if (Array.isArray(r.steps)) {
                copy.steps = r.steps.map((s) => (s && typeof s === 'object' ? { ...s } : s));
            }
            if (Array.isArray(r.errors)) copy.errors = r.errors.slice();
            return copy;
        })
        .sort((a, b) => {
            const fa = toMs(a.finishedAt);
            const fb = toMs(b.finishedAt);
            return (fb === null ? -Infinity : fb) - (fa === null ? -Infinity : fa);
        });
}

/**
 * Formateador único de hora de México (D-07). Constante de módulo: no crece.
 * Siempre se usa con formatToParts; la salida unida de es-MX mete una coma.
 */
const MEXICO_FORMATTER = new Intl.DateTimeFormat('es-MX', {
    timeZone: 'America/Mexico_City',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
});

function mexicoParts(value) {
    const ms = toMs(value);
    if (ms === null) return null;
    const parts = {};
    for (const p of MEXICO_FORMATTER.formatToParts(ms)) parts[p.type] = p.value;
    return parts;
}

/**
 * 'dd/mm/aaaa HH:mm:ss' en hora de México, o '' si no es una fecha válida.
 * @param {Date|string|number} value
 * @returns {string}
 */
function formatMexicoDateTime(value) {
    const p = mexicoParts(value);
    if (!p) return '';
    return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}:${p.second}`;
}

/**
 * 'AAAA-MM-DD' del día en México de ese instante, o null.
 * @param {Date|string|number} value
 * @returns {string|null}
 */
function mexicoDateKey(value) {
    const p = mexicoParts(value);
    return p ? `${p.year}-${p.month}-${p.day}` : null;
}

/**
 * Duración con la regla de la UI: '{s} s', '{m} min {ss} s' o '{h} h {mm} min';
 * '—' si es inválida o negativa. Redondea a segundos, igual que «Duración (s)».
 * @param {number} ms
 * @returns {string}
 */
function formatDuration(ms) {
    if (typeof ms !== 'number' || !Number.isFinite(ms) || ms < 0) return '—';
    const totalSeconds = Math.round(ms / 1000);
    if (totalSeconds < 60) return `${totalSeconds} s`;
    const totalMinutes = Math.floor(totalSeconds / 60);
    if (totalMinutes < 60) {
        return `${totalMinutes} min ${String(totalSeconds % 60).padStart(2, '0')} s`;
    }
    return `${Math.floor(totalMinutes / 60)} h ${String(totalMinutes % 60).padStart(2, '0')} min`;
}

/**
 * Celda CSV (RFC 4180, misma regla que escapeCsv de CsvWriter) con guarda contra
 * fórmulas: si empieza con = + - @ tabulador o retorno de carro, lleva un apóstrofo.
 * @param {*} value
 * @returns {string}
 */
function escapeCsvCell(value) {
    if (value === null || value === undefined) return '';
    let str = String(value);
    if (/^[=+\-@\t\r]/.test(str)) str = `'${str}`;
    if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
        return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
}

const ORIGIN_LABELS = Object.freeze({ manual: 'Botón', cron: 'Automática' });

function csvRow(record, tenants) {
    const c = toCompactRecord(record, tenants);
    const label = c.failedStep ? (STEP_LABELS[c.failedStep] || c.failedStep) : '';
    return [
        formatMexicoDateTime(c.startedAt),
        formatMexicoDateTime(c.finishedAt),
        ORIGIN_LABELS[c.source] || '—',
        formatDuration(c.durationMs),
        c.durationMs === null ? '' : Math.round(c.durationMs / 1000),
        c.stepsOk,
        c.stepsTotal,
        c.success ? 'Correcta' : 'Con error',
        label,
        c.failedCompany,
        c.errors.join(' | '),
        c.operationId,
    ].map(escapeCsvCell).join(',');
}

/**
 * CSV del historial: BOM + encabezado + una línea por registro filtrado (mismo
 * filtro y orden que la tabla, sin paginar), separadas y terminadas con CRLF.
 * Motivo = las entradas de errors tal como las guarda el historial
 * («paso (base): mensaje»), unidas con ' | ', sin traducir.
 * @param {Array} records
 * @param {{from?, to?, origin?, result?}} opts
 * @param {number} nowMs
 * @param {Array} tenants
 * @returns {string}
 */
function historyToCsv(records, opts, nowMs, tenants) {
    const lines = [CSV_HEADERS.map(escapeCsvCell).join(',')];
    for (const r of filterHistory(records, opts, nowMs)) lines.push(csvRow(r, tenants));
    return '\uFEFF' + lines.join('\r\n') + '\r\n';
}

/**
 * Nombre del archivo: 'historial-ejecuciones_{dia}[_a_{dia}]_{filtro}.csv'.
 * Solo con claves de fecha y listas cerradas: nunca con texto libre.
 * @param {{from?, to?, origin?, result?}} opts
 * @returns {string}
 */
function csvFileName(opts) {
    const o = opts && typeof opts === 'object' ? opts : {};
    const first = mexicoDateKey(o.from);
    const toValue = toMs(o.to);
    const last = toValue === null ? null : mexicoDateKey(toValue - 1);
    let days = first || last;
    if (first && last && first !== last) days = `${first}_a_${last}`;
    let filter = 'todas';
    if (o.result === 'error') {
        filter = 'con-error';
    } else if (o.origin === 'manual') {
        filter = 'boton';
    } else if (o.origin === 'cron') {
        filter = 'automaticas';
    }
    return days ? `historial-ejecuciones_${days}_${filter}.csv` : `historial-ejecuciones_${filter}.csv`;
}

module.exports = {
    RETENTION_MS,
    MAX_HISTORY_RECORDS,
    DEFAULT_PAGE_SIZE,
    MAX_PAGE_SIZE,
    CYCLE_STEPS,
    IMPORTER_STEP,
    STEP_LABELS,
    CSV_HEADERS,
    toMs,
    companyOf,
    replaceTenantIds,
    stepErrorText,
    durationMsOf,
    stepsTotalFor,
    toCompactRecord,
    filterHistory,
    queryHistory,
    summarizeHistory,
    findHistoryRecords,
    formatMexicoDateTime,
    mexicoDateKey,
    formatDuration,
    escapeCsvCell,
    historyToCsv,
    csvFileName,
};
