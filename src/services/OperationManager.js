/**
 * OperationManager - Singleton concurrency controller
 *
 * Provides:
 * - Per-operation-type locks (prevents concurrent same-type execution)
 * - Global 'background-cycle' lock (blocks ALL manual triggers while cron runs)
 * - EventEmitter-based progress events (for SSE streaming)
 * - Execution history: 7 días después de initHistory(), tope de 2,000; persistido
 *   bajo LOG_PATH; addHistory nunca lanza (fase 25, D-12/D-13/D-14b)
 *
 * Usage: const operationManager = require('./services/OperationManager');
 */

const { EventEmitter } = require('events');
const path = require('path');
const config = require('../config');
const { logGenerator } = require('../utils/LogGenerator');
const {
    HISTORY_FILE_NAME,
    enrichHistoryRecord,
    pruneHistory,
    capHistory,
    loadHistoryFile,
    saveHistoryFile,
    setAsideHistoryFile,
} = require('../utils/HistoryStore');

const LOG_FILE = 'OperationManager';
// Fotos de pasos de operaciones ya soltadas (D-14c): cubren el orden releaseLock → addHistory.
const MAX_RELEASED_SNAPSHOTS = 4;

class OperationManager extends EventEmitter {
    constructor() {
        super();
        /** @type {Map<string, { operationId: string, startedAt: string, stepProgress: Array<{ step: string, tenant: string|null, startedAt: string, finishedAt: string|null, error: string|null }>, timeoutHandle?: NodeJS.Timeout }>} */
        this.locks = new Map();
        /** @type {Array<Object>} */
        this.history = [];
        /**
         * operationId → { stepProgress, source } de las últimas operaciones soltadas.
         * Tope MAX_RELEASED_SNAPSHOTS (las más viejas salen al agregar); _reset() la limpia.
         * @type {Map<string, { stepProgress: Array<Object>, source?: string }>}
         */
        this._releasedSteps = new Map();
        /** Ruta del archivo del historial; null hasta initHistory(). */
        this._historyFile = null;
        /** true después de initHistory(): activa la poda por 7 días. */
        this._historyActive = false;
        this.setMaxListeners(20);
    }

    /**
     * Acquire a per-operation-type lock.
     * Returns false if the same operationType is already locked,
     * or if 'background-cycle' lock is held (blocks all non-background-cycle ops).
     *
     * @param {string} operationType - e.g. 'payment-reconciliation', 'po-upload', 'background-cycle'
     * @param {string} operationId - unique ID for this operation run
     * @param {{ source?: 'manual'|'cron' }} [options] - origen (D-10); opcional y aditivo:
     *   con dos argumentos el slot queda idéntico al de siempre
     * @returns {boolean} true if lock acquired, false if blocked
     */
    acquireLock(operationType, operationId, options) {
        // Global lock: if background-cycle is held, block everything else
        if (this.locks.has('background-cycle') && operationType !== 'background-cycle') {
            return false;
        }

        // Per-type lock: if this type is already held, reject
        if (this.locks.has(operationType)) {
            return false;
        }

        const slot = {
            operationId,
            startedAt: new Date().toISOString(),
            stepProgress: [],
            timeoutHandle: setTimeout(() => this._fireTimeout(operationType), config.schedule.lockTimeoutMs),
        };
        if (options && (options.source === 'manual' || options.source === 'cron')) {
            slot.source = options.source;
        }
        this.locks.set(operationType, slot);

        return true;
    }

    /**
     * Release a per-operation-type lock.
     * Guarda una foto de stepProgress y source por operationId (fase 25, D-14c) para que
     * un addHistory posterior arme el registro con sus pasos; el slot se borra igual.
     * Cancels the auto-release timer (REC-01 / D-01) BEFORE deleting the slot to prevent fire-after-release.
     * @param {string} operationType
     */
    releaseLock(operationType) {
        const slot = this.locks.get(operationType);
        if (slot) {
            this._rememberSteps(slot);
        }
        if (slot && slot.timeoutHandle) {
            clearTimeout(slot.timeoutHandle);
        }
        this.locks.delete(operationType);
    }

    /**
     * Foto de los pasos de un slot que se suelta, por operationId. Tope MAX_RELEASED_SNAPSHOTS.
     * @private
     * @param {Object} slot
     */
    _rememberSteps(slot) {
        if (typeof slot.operationId !== 'string') return;
        this._releasedSteps.delete(slot.operationId);
        this._releasedSteps.set(slot.operationId, {
            stepProgress: slot.stepProgress.map((entry) => ({ ...entry })),
            source: slot.source,
        });
        while (this._releasedSteps.size > MAX_RELEASED_SNAPSHOTS) {
            this._releasedSteps.delete(this._releasedSteps.keys().next().value);
        }
    }

    /**
     * Pasos de una operación por operationId (nunca por tipo de candado, D-14c):
     * el slot vivo con ese operationId o la foto guardada al soltarlo.
     * Lo que sale de la foto lleva fromSnapshot: true (25-15, WR-01): después de soltar
     * el candado los pasos ya no se registran, y con esa marca enrichHistoryRecord no da
     * por correcta una foto con pasos abiertos. Es una copia nueva: la foto guardada no cambia.
     * @private
     * @param {string} operationId
     * @returns {{ stepProgress: Array<Object>, source?: string, fromSnapshot?: boolean }|null}
     */
    _findSteps(operationId) {
        if (typeof operationId !== 'string') return null;
        for (const slot of this.locks.values()) {
            if (slot.operationId === operationId) {
                return { stepProgress: slot.stepProgress, source: slot.source };
            }
        }
        const snapshot = this._releasedSteps.get(operationId);
        return snapshot ? { ...snapshot, fromSnapshot: true } : null;
    }

    /** @private */
    _tenants() {
        return config.portal && Array.isArray(config.portal.tenants) ? config.portal.tenants : [];
    }

    /**
     * logGenerator que nunca lanza: un fallo de bitácora tampoco puede romper un llamador.
     * @private
     */
    _log(level, message) {
        try {
            logGenerator(LOG_FILE, level, message);
        } catch (_err) {
            // sin bitácora no hay a dónde reportar
        }
    }

    /**
     * Internal: fired by setTimeout when a lock exceeds config.schedule.lockTimeoutMs.
     * Snapshots slot state, releases the lock, and emits 'lock:timeout' for downstream listeners.
     * No-op if the slot has already been released (handles race between schedule and fire).
     * @private
     * @param {string} operationType
     */
    _fireTimeout(operationType) {
        const slot = this.locks.get(operationType);
        if (!slot) return;
        const snapshot = {
            operationType,
            operationId: slot.operationId,
            startedAt: slot.startedAt,
            stepProgress: slot.stepProgress.slice(),
            durationMs: Date.now() - new Date(slot.startedAt).getTime(),
        };
        this.releaseLock(operationType);
        this.emit('lock:timeout', snapshot);
    }

    /**
     * Start tracking a step within an active operation lock.
     * Appends a new stepProgress entry { step, tenant, startedAt, finishedAt: null, error: null }
     * to the lock slot's stepProgress array. No-op if the lock does not exist
     * (defends against race conditions where releaseLock has already cleared the slot).
     *
     * @param {string} operationType - e.g. 'background-cycle'
     * @param {string} step          - e.g. 'downloadCFDI', 'startChildProcess'
     * @param {string|null} tenant   - tenant id, or null for global steps
     */
    startStep(operationType, step, tenant) {
        const slot = this.locks.get(operationType);
        if (!slot) return;
        slot.stepProgress.push({
            step,
            tenant: tenant ?? null,
            startedAt: new Date().toISOString(),
            finishedAt: null,
            error: null,
        });
    }

    /**
     * Mark the most recent open stepProgress entry (matching step+tenant with finishedAt === null)
     * as completed. Sets finishedAt to current ISO timestamp and stores optional error message.
     * No-op if lock missing or no matching open entry is found.
     *
     * @param {string} operationType - e.g. 'background-cycle'
     * @param {string} step          - step name passed to startStep
     * @param {string|null} tenant   - tenant id (must match the startStep call), or null for global
     * @param {{ error?: string|null }} [opts]
     */
    endStep(operationType, step, tenant, { error = null } = {}) {
        const slot = this.locks.get(operationType);
        if (!slot) return;
        const target = tenant ?? null;
        for (let i = slot.stepProgress.length - 1; i >= 0; i--) {
            const entry = slot.stepProgress[i];
            if (entry.step === step && entry.tenant === target && entry.finishedAt === null) {
                entry.finishedAt = new Date().toISOString();
                entry.error = error ?? null;
                return;
            }
        }
    }

    /**
     * Check if an operation type is locked (directly or via background-cycle).
     * @param {string} operationType
     * @returns {boolean}
     */
    isLocked(operationType) {
        if (this.locks.has(operationType)) return true;
        if (this.locks.has('background-cycle')) return true;
        return false;
    }

    /**
     * Emit a progress event for a specific operation ID.
     * SSE subscribers listen on 'progress:{operationId}'.
     *
     * @param {string} operationId
     * @param {Object} event - { type, operation, tenant, step, message, timestamp }
     */
    emitProgress(operationId, event) {
        this.emit(`progress:${operationId}`, event);
    }

    /**
     * Get all currently running (locked) operations, including stepProgress.
     *
     * `timeoutHandle` (the auto-release setTimeout returned by Plan 18-01) is
     * stripped from each slot — it is a Node Timer object with circular internal
     * references (`_idlePrev` ↔ `_idleNext`) that breaks `JSON.stringify`. The
     * timer is private to OperationManager and never part of the public shape.
     *
     * @returns {Object} key=operationType, value={ operationId, startedAt, stepProgress: Array<{step, tenant, startedAt, finishedAt, error}> }
     */
    getRunningOperations() {
        const result = {};
        for (const [operationType, slot] of this.locks) {
            const { timeoutHandle, ...serializableSlot } = slot;
            result[operationType] = serializableSlot;
        }
        return result;
    }

    /**
     * Add a record to execution history. Nunca lanza.
     * El registro se arma con los pasos de su operationId (D-08, D-09). Sin initHistory():
     * solo memoria con tope de 2,000. Después de initHistory(): 7 días y tope de 2,000,
     * persistido bajo LOG_PATH; si la escritura falla, warn y el registro queda en memoria.
     *
     * Si initHistory() dejó el historial solo en memoria con una ruta pendiente
     * (_pendingHistoryFile; 25-20, WR-101), cada registro vuelve a intentar con el archivo
     * antes de guardar, sin temporizadores: si ya se puede leer (o ya no existe), lo junta
     * con lo que hay en memoria y vuelve a guardar en él; si su contenido no sirve pero ya
     * se puede apartar, lo aparta a <archivo>.ilegible y sigue en un archivo nuevo; si
     * tampoco, sigue pendiente, sin tocar el archivo y sin línea. Al recuperarse deja una
     * sola línea [HISTORY] recuperado (info si cargó o no había archivo; warn si lo apartó).
     *
     * @param {Object} record - { taskId, operationId, startedAt, finishedAt, success, errors, summary }
     */
    addHistory(record) {
        try {
            let entry = record;
            try {
                entry = enrichHistoryRecord(record, this._findSteps(record && record.operationId), this._tenants());
            } catch (err) {
                entry = record;
                this._log('warn', `[HISTORY] enrich-failed operationId=${record && record.operationId} err=${err && err.message}`);
            }
            this.history.push(entry);
            this.history = this._historyActive ? pruneHistory(this.history, Date.now()) : capHistory(this.history);
            // WR-101 (25-20): solo-memoria se reintenta aquí, en cada registro, sin temporizadores.
            // Solo se vuelve a escribir después de leer el archivo (y mezclarlo) o de apartarlo.
            if (!this._historyFile && this._pendingHistoryFile) {
                const ruta = this._pendingHistoryFile;
                const loaded = loadHistoryFile(ruta, Date.now());
                if (loaded.status === 'loaded' || loaded.status === 'missing') {
                    // Lo leído es más viejo que lo de memoria: va primero.
                    this.history = pruneHistory([...loaded.records, ...this.history], Date.now());
                    this._historyFile = ruta;
                    if (loaded.status === 'loaded') {
                        this._log('info', `[HISTORY] recuperado path=${ruta} registros=${loaded.records.length} descartados=${loaded.dropped}`);
                    } else {
                        this._log('info', `[HISTORY] recuperado path=${ruta} sin archivo previo`);
                    }
                } else {
                    // Misma tabla de motivos que initHistory, repetida aquí a propósito (25-20).
                    let motivo = 'ilegible';
                    if (loaded.status === 'too-large') motivo = 'demasiado-grande';
                    else if (loaded.status === 'io-error') motivo = 'error-de-lectura';
                    const apartado = setAsideHistoryFile(ruta);
                    if (apartado.moved) {
                        this._historyFile = ruta;
                        this._log('warn', `[HISTORY] recuperado path=${ruta} motivo=${motivo} code=${loaded.code || '-'} apartado=${apartado.target}`);
                    }
                }
                if (this._historyFile) this._pendingHistoryFile = null;
            }
            if (this._historyFile) {
                try {
                    saveHistoryFile(this._historyFile, this.history);
                } catch (err) {
                    const reason = (err && (err.code || err.message)) || String(err);
                    this._log('warn', `[HISTORY] write-failed path=${this._historyFile} err=${reason}; el registro queda en memoria`);
                }
            }
        } catch (err) {
            this._log('warn', `[HISTORY] add-failed err=${err && err.message}`);
        }
    }

    /**
     * Activa el historial persistente: lo carga de <LOG_PATH>/historial-ejecuciones.json
     * (ruta fija en código), poda a 7 días y tope de 2,000. Idempotente; nunca lanza.
     * Lo llama el arranque del servicio (25-06); el módulo nunca lee disco al cargarse.
     *
     * Lo que no se pudo leer nunca se pisa (25-14, WR-02). Si el archivo está dañado
     * (motivo=ilegible), pasa de 32 MiB (demasiado-grande) o dio un error de E/S al
     * leerlo (error-de-lectura, con su code), se aparta a <archivo>.ilegible —una sola
     * copia; la siguiente la reemplaza— y el historial empieza vacío en un archivo nuevo.
     * Si tampoco se puede apartar, _historyFile queda en null: el historial vive solo en
     * memoria y el archivo no se toca mientras no se pueda leer ni apartar. En los dos
     * casos sale una sola línea warn [HISTORY] load-failed con el motivo, el code y el
     * destino (apartado=<ruta> o solo-memoria). El catch externo también deja solo memoria.
     *
     * Ruta pendiente (25-20, WR-101): en solo-memoria, y en el catch externo si la ruta ya
     * se había calculado, la ruta queda en _pendingHistoryFile y addHistory la reintenta en
     * cada registro, sin temporizadores. Se asigna aquí y no en el constructor, que queda
     * fuera del alcance de este cambio: hasta initHistory() vale undefined, que addHistory
     * trata igual que null. _reset() la limpia.
     */
    initHistory() {
        let ruta = null;
        try {
            if (this._historyActive) return;
            this._historyActive = true;
            if (!config.paths || !config.paths.logs) {
                this._log('warn', '[HISTORY] LOG_PATH sin configurar: historial solo en memoria');
                this.history = pruneHistory(this.history, Date.now());
                return;
            }
            ruta = path.join(config.paths.logs, HISTORY_FILE_NAME);
            this._historyFile = ruta;
            const loaded = loadHistoryFile(this._historyFile, Date.now());
            this.history = pruneHistory([...loaded.records, ...this.history], Date.now());
            if (loaded.status === 'loaded') {
                this._log('info', `[HISTORY] load path=${this._historyFile} registros=${loaded.records.length} descartados=${loaded.dropped}`);
                if (loaded.dropped > 0) {
                    try {
                        saveHistoryFile(this._historyFile, this.history);
                    } catch (err) {
                        const reason = (err && (err.code || err.message)) || String(err);
                        this._log('warn', `[HISTORY] write-failed path=${this._historyFile} err=${reason}; el registro queda en memoria`);
                    }
                }
            } else if (loaded.status === 'missing') {
                this._log('info', `[HISTORY] load path=${this._historyFile} sin archivo previo; historial vacío`);
            } else {
                let motivo = 'ilegible';
                if (loaded.status === 'too-large') motivo = 'demasiado-grande';
                else if (loaded.status === 'io-error') motivo = 'error-de-lectura';
                const code = loaded.code || '-';
                const apartado = setAsideHistoryFile(ruta);
                if (apartado.moved) {
                    this._log('warn', `[HISTORY] load-failed path=${ruta} motivo=${motivo} code=${code} apartado=${apartado.target}; historial vacío`);
                } else {
                    // Solo memoria: nunca se escribe encima de lo que no se leyó.
                    this._historyFile = null;
                    this._pendingHistoryFile = ruta;
                    this._log('warn', `[HISTORY] load-failed path=${ruta} motivo=${motivo} code=${code} solo-memoria code-apartar=${apartado.code || '-'}; el archivo no se toca; historial vacío`);
                }
            }
        } catch (err) {
            this._historyFile = null;
            this._pendingHistoryFile = ruta;
            this._log('warn', `[HISTORY] load-failed err=${err && err.message}; historial solo en memoria`);
        }
    }

    /**
     * Get execution history, optionally filtered by hours.
     * @param {number} [hours] - if provided, return only entries from last N hours
     * @returns {Array<Object>}
     */
    getHistory(hours) {
        if (hours !== undefined) {
            const cutoff = Date.now() - hours * 60 * 60 * 1000;
            return this.history.filter((entry) => new Date(entry.startedAt).getTime() >= cutoff);
        }
        return [...this.history];
    }

    /**
     * Reset internal state (for testing only).
     * Clears pending lock-timeout timers BEFORE clearing slots — without this,
     * Jest tests that exercise the timer path would leak setTimeout handles
     * across worker processes and hang the test runner.
     * @private
     */
    _reset() {
        for (const slot of this.locks.values()) {
            if (slot.timeoutHandle) clearTimeout(slot.timeoutHandle);
        }
        this.locks.clear();
        this.history = [];
        this._releasedSteps.clear();
        this._historyFile = null;
        this._pendingHistoryFile = null;
        this._historyActive = false;
        this.removeAllListeners();
    }
}

module.exports = new OperationManager();
