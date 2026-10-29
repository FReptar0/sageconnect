# Phase 25: Panel de ejecucion con historial real de corridas - Pattern Map

**Mapped:** 2026-10-27
**Files analyzed:** 30 (8 del servidor que se modifican, 3 opcionales nuevos del servidor, 10 de la página, 9 de pruebas)
**Analogs found:** 27 / 30 (3 sin análogo: librería copiada, componentes Preact, CSS propio)
**Base medida:** rama `feat/panel-ejecucion` sobre `origin/master` `b0b40e7`. Todas las líneas citadas son de esa base.

---

## Hallazgos que el plan debe resolver (leer primero)

| Id | Hallazgo | Dónde | Qué implica |
|----|----------|-------|-------------|
| H-1 | **Dos aserciones existentes fijan `acquireLock` con exactamente 2 argumentos.** `toHaveBeenCalledWith` compara la lista completa: con un 3.er argumento (`{ source }`, D-10) las dos fallan. Choca con D-14 («es la única aserción existente que se modifica»). | `tests/services/cron-scheduler.test.js:185-188` y `tests/api/schedule-routes.test.js:243-246` | El plan debe declararlas como cambios deliberados (se vuelven más estrictas: `('background-cycle', MOCK_UUID, { source: 'cron' })`) o pedir confirmación. No hay forma de pasar el origen por `acquireLock` sin tocarlas. |
| H-2 | **`addHistory` no puede lanzar nunca.** En el disparo manual, `addHistory` corre dentro de `.then()`; si lanza (p. ej. error de escritura del archivo), cae al `.catch()` de la línea 283, que registra un **segundo** registro con `success: false` y el mensaje del error de disco: el resultado de la ejecución cambiaría por culpa del historial (viola D-13 / REQ-5). | `src/routes/schedule-routes.js:272-293` | Todo el acceso a disco va dentro de `try/catch` en `OperationManager`, con `logGenerator(..., 'warn', ...)`. La prueba de REQ-5 debe cubrir este camino (manual) además del cron. |
| H-3 | **~15 archivos de prueba simulan `config.paths.logs` como `'/tmp'` o `'/tmp/logs'`**, compartido entre los workers de Jest. Si `OperationManager` lee el archivo al cargarse el módulo o escribe en cada `addHistory`, las suites con el `OperationManager` REAL se contaminan entre sí; p. ej. `tests/api/schedule-trigger-import.test.js:513`, `:548`, `:575` esperan `getHistory().length === 1`. | Lista: `grep -rn "logs:" tests` (p. ej. `tests/api/schedule-routes.test.js:26`, `tests/services/operation-manager.test.js:16`) | La persistencia no debe activarse sola al hacer `require`. Patrón recomendado: inicialización explícita desde `src/index.js` (como `initScheduler()`, ver S-4) y `_reset()` que no lea disco. Las pruebas de persistencia usan una carpeta temporal propia (D-14). |
| H-4 | **El mock de `LogGenerator` de `operation-manager.test.js` no tiene `logGenerator`** (solo `getLogger`). Si `OperationManager` hace `const { logGenerator } = require('../utils/LogGenerator')`, la llamada lanza `TypeError` en esas pruebas. | `tests/services/operation-manager.test.js:21-28` | Agregar `logGenerator: jest.fn()` al mock (cambio de preparación, no de aserción). |
| H-5 | **Siete archivos simulan `OperationManager` completo con objetos planos.** Cualquier método nuevo que llame una ruta o el cron (`queryHistory`, `getHistoryById`, etc.) no existe en esos mocks y la ruta responde 500. | `tests/api/schedule-routes.test.js:47-59`, `tests/api/schedule-trigger-import.test.js:100-114`, `tests/api/schedule-force-release.test.js:57-69`, `tests/api/operations-routes.test.js:50-58`, `tests/services/cron-scheduler.test.js:45-55`, `tests/services/enforcement-wiring.test.js:50-58`, `tests/services/CronScheduler.timeout-listener.test.js:49` | `GET /history` sin parámetros debe seguir llamando `getHistory(24)` (las 2 pruebas de `schedule-routes.test.js:202-227` lo usan). Lo nuevo va en ramas nuevas o se agregan los métodos a los mocks. |
| H-6 | **No tocar el bloque replicado del importador.** Cuatro aserciones leen el FUENTE de `CronScheduler.js` y comparan la paridad con `schedule-routes.js`. | Bloque: `src/services/CronScheduler.js:120-164` y `src/routes/schedule-routes.js:199-270`. Aserciones: `tests/integration/timeout-logging.test.js:84-99`, `tests/services/CronScheduler.timeout-listener.test.js:288-303` | Los cambios de esta fase (origen en `acquireLock`, resumen de pasos) quedan fuera de esas líneas. D-08: el contador de §S-6 sigue en 2 de 3. |
| H-7 | **El texto de `errors` llevaría el id de empresa del portal.** `stepProgress[].tenant` es `config.portal.tenants[i].id`, pero la UI nunca debe mostrar ese id (UI-SPEC, regla 8 de la barra de pasos) y la columna Detalle y la franja muestran `errors`. | `src/background.js:107` (`tenantIds = config.portal.tenants.map(t => t.id)`), `src/config.js:72-86` | Al armar «paso (empresa): motivo» (D-09), traducir `tenant` → `database` con `config.portal.tenants`. |
| H-8 | **Orden de rutas en Express.** Si se agrega un agregado del resumen como `GET /history/summary` (UI-SPEC, restricción 15), debe declararse ANTES de `GET /history/:operationId` o `:operationId` lo captura. | `src/routes/schedule-routes.js:114` | Declarar las rutas fijas antes de la paramétrica. |
| H-9 | **Jest sí puede importar módulos ES de la página**: `babel-jest` + `@babel/preset-env` transforman todo `*.js`. Condiciones: extensión `.js` (no `.mjs`, que no entra en el `transform`), los módulos puros no importan Preact ni nada de `vendor/` (el especificador desnudo `"preact"` solo lo resuelve el import map del navegador), sin `import.meta`, y las pruebas viven bajo `tests/` (por `testMatch`). | `jest.config.js`, `babel.config.js` | Resuelve la restricción 12 del UI-SPEC sin dependencias nuevas. |
| H-10 | `src/index.js` lo lee `tests/services/enforcement-wiring.test.js`, que es una de las fallas previas. Si el plan agrega la carga del historial en `src/index.js`, verificar que la suite falle igual que antes (mismas 7 fallas). No agregar `process.exit` (lo cuenta `tests/no-process-exit.test.js`). | `src/index.js:23-28` | Verificación del plan. |

---

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `src/services/OperationManager.js` (modificar) | service / store | event-driven + file-I/O | sí mismo (`_fireTimeout` `:78-90`, `addHistory` `:184-189`) + `src/utils/EomNotification.js:385-411` | exact |
| `src/services/CronScheduler.js` (modificar) | service | event-driven (tick del cron) | sí mismo `:62-72`, `:171-187` | exact |
| `src/routes/schedule-routes.js` (modificar) | route | request-response | sí mismo `:114-128` (GET /history), `:140-150` (disparo) | exact |
| `src/routes/schemas/schedule-schemas.js` (modificar) | config (Joi) | validación de query | `src/routes/schemas/payment-schemas.js:28-34` (schema de query) | exact |
| `src/routes/system-routes.js` (modificar) | route | request-response | sí mismo `:30-37` (`/tenants`), `:45-51` (`/license`) | exact |
| `src/server.js` (modificar `:155-156`) | config (montaje) | request-response | sí mismo | exact |
| `src/routes/operations-routes.js` (solo el comentario de forma `:8-21`) | route | request-response | sí mismo `:39-46` | exact |
| `src/index.js` (modificar, si la carga es explícita) | entry | arranque | sí mismo `:23-28` + `src/services/CronScheduler.js:215-219` | exact |
| `src/utils/HistoryFile.js` (opcional, nuevo) | utility | file-I/O | `src/utils/EomNotification.js:385-411` | role-match |
| `src/utils/HistoryQuery.js` (opcional, nuevo: filtros, páginas, agregado, CSV) | utility | transform | `src/utils/CsvWriter.js:17-24` + `src/utils/duration.js:18-32` (función pura y defensiva) | role-match |
| `src/utils/BuildInfo.js` (opcional, nuevo: versión, commit, equipo, entorno) | utility | file-I/O (una lectura al arrancar) | `src/utils/EomNotification.js:402-411` (lectura que nunca lanza) | partial |
| `public/ejecucion.html` (reescribir) | component (cascarón) | request-response | sí mismo `:15`, `:379-397` + `src/server.js:122-141` | exact |
| `public/js/vendor/preact.module.js`, `hooks.module.js`, `htm.module.js` + `LICENSE` de cada uno (nuevos, copiados) | vendor | — | ninguno (primera librería copiada) | none |
| `public/js/panel/api.js` | utility | request-response | `public/js/shared.js:58-95` + `public/ejecucion.html:232-259` | exact |
| `public/js/panel/app.js` | component / store | event-driven (consulta cada 3.5 s) | `public/ejecucion.html:106-108`, `:186-218`, `:232-312`, `:321-377`, `:379-397` | role-match |
| `public/js/panel/componentes.js` (o varios) | component | — | ninguno (primeros componentes Preact) | none |
| `public/js/panel/formatos.js` | utility | transform | `src/utils/TimezoneHelper.js:15-56` + `src/utils/duration.js:18-32` | role-match |
| `public/js/panel/rangos.js` | utility | transform | `src/utils/TimezoneHelper.js:62-78` | partial |
| `public/js/panel/pasos.js` | utility | transform | `public/ejecucion.html:278-291` + `src/utils/AdminEmailSender.js:123-129` | role-match |
| `public/js/panel/motivos.js` | utility | transform | centinelas: `src/utils/duration.js:60`, `src/services/CronScheduler.js:130`, `:232`, `src/routes/schedule-routes.js:408` | partial |
| `public/js/panel/panel.css` | config (estilo) | — | ninguno (las páginas actuales usan Bootstrap) | none |
| `tests/services/operation-manager.test.js` (modificar) | test | — | sí mismo `:14-28`, `:241-260` | exact |
| `tests/services/cron-scheduler.test.js` (modificar `:185-188`, ver H-1) | test | — | sí mismo `:173-238` | exact |
| `tests/api/schedule-routes.test.js` (modificar `:243-246`, ver H-1) | test | — | sí mismo | exact |
| `tests/services/operation-history.test.js` (nuevo: reinicio simulado, 7 días, tope, archivo ilegible, escritura fallida, REQ-1) | test | file-I/O | `tests/integration/eom-dispatch.test.js:22-35` + `tests/api/schedule-trigger-import.test.js:434-470` | role-match |
| `tests/api/schedule-history.test.js` (nuevo: rango, filtros, páginas, CSV, `/:operationId`) | test | request-response | `tests/api/schedule-routes.test.js:17-159`, `:202-227` | exact |
| `tests/api/system-info.test.js` (nuevo) | test | request-response | `tests/api/schedule-routes.test.js:17-42`, `:145-159` | role-match |
| `tests/api/panel-pages.test.js` (nuevo: `/` redirige, `/schedule.html` 200, MIME de `/js/panel/*` y `/js/vendor/*`) | test | request-response | `tests/api/html-key-injection.test.js:9-75` (carga `src/server` real con config simulada) | role-match |
| `tests/panel/*.test.js` (nuevo: formatos, cortes de día, derivación de pasos, motivos, resumen, filtros) | test | transform | `tests/services/operation-manager.test.js:1` (estilo `@jest/globals`) + H-9 | partial |

---

## Pattern Assignments

### `src/services/OperationManager.js` (service / store, event-driven + file-I/O)

**Analog:** el mismo archivo + `src/utils/EomNotification.js`.

**Imports actuales** (`:13-16`) — hoy no usa `fs`, `path` ni `LogGenerator`; agregarlos aquí obliga a H-4:
```js
const { EventEmitter } = require('events');
const config = require('../config');

const MAX_HISTORY = 100;
```

**Forma del slot** (`:48-53`) — el origen (D-10) entra aquí como campo aditivo; `getRunningOperations` lo expone solo:
```js
        this.locks.set(operationType, {
            operationId,
            startedAt: new Date().toISOString(),
            stepProgress: [],
            timeoutHandle: setTimeout(() => this._fireTimeout(operationType), config.schedule.lockTimeoutMs),
        });
```

**Foto antes de soltar el candado** (`:78-90`) — es el modelo para D-08 (conservar los pasos para el llamador que registra después de `releaseLock`):
```js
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
```

**Exposición del slot** (`:170-177`) — quita `timeoutHandle` y copia el resto, así que `source` aparece en `/api/operations/status` sin cambiar `operations-routes.js`. Cualquier campo nuevo del slot que no sea serializable debe quitarse aquí igual que `timeoutHandle`:
```js
    getRunningOperations() {
        const result = {};
        for (const [operationType, slot] of this.locks) {
            const { timeoutHandle, ...serializableSlot } = slot;
            result[operationType] = serializableSlot;
        }
        return result;
    }
```

**Registro y lectura de hoy** (`:184-202`) — `getHistory()` devuelve en orden de llegada (el más viejo primero); conservarlo para `schedule.html` y las pruebas, y hacer el orden descendente (UI-SPEC, restricción 13) en la consulta nueva:
```js
    addHistory(record) {
        this.history.push(record);
        if (this.history.length > MAX_HISTORY) {
            this.history.shift();
        }
    }
```
```js
    getHistory(hours) {
        if (hours !== undefined) {
            const cutoff = Date.now() - hours * 60 * 60 * 1000;
            return this.history.filter((entry) => new Date(entry.startedAt).getTime() >= cutoff);
        }
        return [...this.history];
    }
```

**Reinicio para pruebas** (`:211-218`) — todo estado nuevo (fotos de pasos conservadas, ruta del archivo, cola de escritura) se limpia aquí y `_reset()` no lee disco (H-3):
```js
    _reset() {
        for (const slot of this.locks.values()) {
            if (slot.timeoutHandle) clearTimeout(slot.timeoutHandle);
        }
        this.locks.clear();
        this.history = [];
        this.removeAllListeners();
    }
```

**Escritura atómica a copiar** (`src/utils/EomNotification.js:385-393`) — temporal + `rename`; síncrona, así que las escrituras quedan en serie por sí solas en el hilo de Node (D-12):
```js
function writeSentinelAtomically(sentinelPath, payload) {
    if (!payload || typeof payload !== 'object') {
        throw new Error('writeSentinelAtomically: payload must be an object');
    }
    fs.mkdirSync(path.dirname(sentinelPath), { recursive: true });
    const tmp = sentinelPath + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(payload, null, 2), 'utf8');
    fs.renameSync(tmp, sentinelPath);
}
```
Nota: ese helper valida `typeof payload !== 'object'`; un arreglo pasa la guarda. Para el historial, mejor envolver (`{ version, records: [...] }`) y no usar `JSON.stringify(..., null, 2)` si el tamaño importa (672 registros por semana a 15 min, con hasta 2,000 de tope).

**Lectura que nunca lanza** (`src/utils/EomNotification.js:402-411`) — modelo del arranque con archivo ilegible (REQ-4: «arranca vacío, registra un aviso y no lanza»):
```js
function readSentinelPayload(sentinelPath) {
    if (typeof sentinelPath !== 'string' || !fs.existsSync(sentinelPath)) {
        return null;
    }
    try {
        return JSON.parse(fs.readFileSync(sentinelPath, 'utf8'));
    } catch (_e) {
        return null;
    }
}
```

**Manejo del error de escritura** (`src/background.js:484-491`) — el `try/catch` lo pone el llamador y solo deja una línea en bitácora (D-13):
```js
        try {
            writeSentinelAtomically(sentinelPath, sentinelPayload);
            logGenerator('EomNotification', 'info',
                `[EOM-SENTINEL] path=${sentinelPath} payload=${JSON.stringify(sentinelPayload)}`);
        } catch (fsErr) {
            logGenerator('EomNotification', 'error',
                `[EOM-SENTINEL] path=${sentinelPath} write-failed err=${fsErr.message}`);
        }
```

**Ubicación del archivo:** en la raíz de `config.paths.logs`, igual que los centinelas (`src/background.js:431`, `:537`: `path.join(cfg.paths.logs, ...)`), no en la subcarpeta por día `sageconnect/<fecha>/` que usan `LogGenerator.js:42` y `CsvWriter.js:35`. El `.gitignore` del dist (`scripts/obfuscate.js:226-236`) ignora `logs/` y `*.log`, y `git reset --hard` no borra archivos ignorados ni sin rastrear: el archivo sobrevive a los despliegues.

**Los tres órdenes que debe soportar D-08** (medidos):

| Camino | Orden | Archivo |
|--------|-------|---------|
| Tick del cron | `releaseLock` → `addHistory` | `src/services/CronScheduler.js:172-185` |
| Licencia inactiva en el tick | `addHistory` → `releaseLock` (sin pasos: `forResponse` no corrió) | `src/services/CronScheduler.js:85-94` |
| Disparo manual | `addHistory` (en `.then`/`.catch`) → `releaseLock` (en `.finally`, solo si `ownsLock()`) | `src/routes/schedule-routes.js:272-296` |
| Liberación forzada | `releaseLock` → `addHistory` | `src/routes/schedule-routes.js:399-414` |
| Tiempo agotado | `_fireTimeout` (foto con pasos) → `releaseLock` → `emit` → el listener hace `addHistory` sin pasos | `src/services/OperationManager.js:78-90`, `src/services/CronScheduler.js:219-236` |

Consecuencia: los pasos se buscan **por `operationId`**, no por tipo de candado. En el disparo manual, si el slot ya se recicló (auto-release a los 14 min y un tick nuevo), el slot vivo es de OTRA operación (guarda de propiedad, ver S-5). Una sola foto «último liberado» se puede pisar antes de que llegue el `addHistory` tardío; un `Map` pequeño con tope fijo (por ejemplo, las últimas 4 fotos) cumple «acotado y sin estructuras que crezcan».

---

### `src/services/CronScheduler.js` (service, event-driven)

**Analog:** el mismo archivo.

**Toma del candado** (`:62-72`) — único cambio de esta fase en el tick: el origen `'cron'` (ver H-1):
```js
            const operationId = crypto.randomUUID();
            const startedAt = new Date();
            let success = true;
            let errors = [];

            // Safety net: acquire lock before running (noOverlap should prevent concurrent, but belt-and-suspenders)
            const locked = operationManager.acquireLock('background-cycle', operationId);
            if (!locked) {
                logGenerator(LOG_FILE, 'warn', `[OVERLAP] background-cycle lock not acquired for ${operationId} -- skipping`);
                return;
            }
```

**Cierre del tick** (`:171-187`) — no cambia (D-09: `OperationManager` recalcula `success` al registrar). `lastRun` lo sigue fijando este bloque:
```js
            } finally {
                operationManager.releaseLock('background-cycle');
                const finishedAt = new Date();
                const durationMs = finishedAt.getTime() - startedAt.getTime();
                operationManager.addHistory({
                    taskId: 'background-cycle',
                    operationId,
                    startedAt: startedAt.toISOString(),
                    finishedAt: finishedAt.toISOString(),
                    success,
                    errors,
                    summary: success
                        ? `Completed in ${durationMs}ms`
                        : `Failed after ${durationMs}ms: ${errors.join(', ')}`,
                });
                lastRun = finishedAt.toISOString();
            }
```

**Registro de tiempo agotado** (`:226-236`) — hoy no lleva pasos; si el plan quiere que la barra pinte el paso atorado (UI-SPEC, regla 3: «sin `finishedAt` en un registro terminado → Con error»), los pasos están en el `snapshot` que ya recibe el listener (`stepProgress`, `:219`):
```js
        operationManager.addHistory({
            taskId: operationType,
            operationId,
            startedAt,
            finishedAt: new Date().toISOString(),
            success: false,
            errors: ['Timeout'],
            summary: `Timeout — lock forzosamente liberado después de ${durationLabel}`,
            stuckOnStep,
            stuckOnTenant,
        });
```

---

### `src/routes/schedule-routes.js` (route, request-response)

**Analog:** el mismo archivo.

**Imports** (`:14-27`) — ya trae todo lo que necesitan las rutas nuevas (`validate`, `asyncHandler`, `successResult`, `errorResult`, `operationManager`, `logGenerator`); el schema nuevo se agrega a la línea `:24`:
```js
const { triggerSchema, forceReleaseParamsSchema, forceReleaseBodySchema } = require('./schemas/schedule-schemas');
```

**GET /history de hoy** (`:114-128`) — la rama sin parámetros conserva `executions` + `count` (lo lee `public/schedule.html:400-401`) y sigue llamando `getHistory(24)` (H-5):
```js
router.get(
    '/history',
    asyncHandler(async (_req, res) => {
        const history = operationManager.getHistory(24);
        const result = successResult(
            {
                executions: history,
                count: history.length,
            },
            'History retrieved'
        );

        res.json(result);
    })
);
```

**Validación por ruta** (`:133-138`) — mismo encadenado para las rutas nuevas; para query basta `validate(schema)` porque `'query'` es el valor por omisión (`src/middleware/validate.js:18`):
```js
router.post(
    '/:taskId/trigger',
    requireApiKey,
    validate(triggerSchema, 'params'),
    writeLimiter,
    asyncHandler(async (req, res) => {
```
Las lecturas del historial son GET sin `requireApiKey` ni `writeLimiter` (como `GET /history` hoy); el montaje ya exige licencia (`src/routes/routes.js:11`).

**Toma del candado del disparo** (`:140-150`) — aquí entra `'manual'` (H-1):
```js
        const operationId = crypto.randomUUID();

        const locked = operationManager.acquireLock(taskId, operationId);
        if (!locked) {
            return res.status(409).json(
                errorResult(
                    ['Background cycle is already running'],
                    'Conflict'
                )
            );
        }
```

**Registro del disparo** (`:272-293`) — no cambia; es el camino de H-2:
```js
            .then(() => {
                operationManager.addHistory({
                    taskId,
                    operationId,
                    startedAt,
                    finishedAt: new Date().toISOString(),
                    success: true,
                    errors: [],
                    summary: 'Background cycle completed',
                });
            })
            .catch((err) => {
                operationManager.addHistory({
                    taskId,
                    operationId,
                    startedAt,
                    finishedAt: new Date().toISOString(),
                    success: false,
                    errors: [err.message],
                    summary: 'Background cycle failed',
                });
            })
```

**CSV (D-16):** no hay ninguna ruta que devuelva un archivo. Lo reutilizable es `escapeCsv` de `src/utils/CsvWriter.js:17-24` (comas, comillas, `\n`, `\r`; ya exportado):
```js
function escapeCsv(value) {
    if (value === null || value === undefined) return '';
    const str = String(value);
    if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
        return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
}
```
Lo nuevo (sin análogo): BOM `'\uFEFF'`, filas unidas con `'\r\n'`, `res.setHeader('Content-Type', 'text/csv; charset=utf-8')` y `Content-Disposition: attachment; filename="..."`. Cargar `CsvWriter.js` arrastra `config` y `TimezoneHelper.getCurrentDateString`; el mock de `tests/api/schedule-routes.test.js:90-93` sí la trae. Las fechas del CSV en `dd/mm/aaaa HH:mm:ss` de México salen de `Intl.DateTimeFormat` con `timeZone: 'America/Mexico_City'` (D-07), no de `TimezoneHelper`, que lee `config.app.timezone`.

**Detalle por operación (UI-SPEC, restricción 14):** puede haber dos registros con el mismo `operationId` (tiempo agotado y, después, el final real; lo advierte el correo en `src/services/CronScheduler.js:258`). Devolver todos, del más reciente al más antiguo.

---

### `src/routes/schemas/schedule-schemas.js` (config Joi, validación de query)

**Analog:** el mismo archivo (`:9-16`) para el estilo y `src/routes/schemas/payment-schemas.js:28-34` para un schema de query.

**Estilo del archivo** (`:9-16`):
```js
const Joi = require('joi');

// ---------------------------------------------------------------------------
// POST /schedule/:taskId/trigger (params)
// ---------------------------------------------------------------------------
const triggerSchema = Joi.object({
    taskId: Joi.string().valid('background-cycle').required(),
});
```

**Schema de query con valores por omisión** (`src/routes/schemas/payment-schemas.js:28-34` y `:17-23`):
```js
const uuidDiagnosticSchema = Joi.object({
    docNbr: Joi.alternatives().try(
        Joi.string().pattern(/^PY\d+$/),
        Joi.array().items(Joi.string().pattern(/^PY\d+$/))
    ).required(),
    tenantIndex: Joi.number().integer().min(0).max(tenantMax).default(0),
});
```
```js
    batchLimit: Joi.number().integer().min(1).max(100).default(20),
```
Para D-15: `from`/`to` con `Joi.date().iso()` (o `Joi.string().isoDate()`), `origin: Joi.string().valid('manual', 'cron')`, `result: Joi.string().valid('ok', 'error')`, `page` y `pageSize` (`max(50)`), y `format: Joi.string().valid('csv')` si el CSV va como parámetro. Para el `:operationId`, ojo: las pruebas usan ids como `'op-1'` y `'cron-B'`; restringirlo a UUID obliga a cambiar esos datos de prueba.

**Middleware** (`src/middleware/validate.js:18-35`) — `stripUnknown` y `convert` ya convierten `page=2` a número y sustituyen `req.query`:
```js
function validate(schema, source = 'query') {
    return (req, res, next) => {
        const { error, value } = schema.validate(req[source], {
            abortEarly: false,
            stripUnknown: true,
            convert: true,
        });

        if (error) {
            const errors = error.details.map((d) => d.message);
            return res.status(400).json(
                errorResult(errors, 'Validation failed')
            );
        }

        req[source] = value;
        next();
    };
}
```

---

### `src/routes/system-routes.js` (route, request-response) — `GET /api/system/info` (D-18)

**Analog:** el mismo archivo.

**Imports** (`:1-5`):
```js
const express = require('express');
const router = express.Router();
const config = require('../config');
const { successResult } = require('../utils/ResultEnvelope');
const licenseValidator = require('../services/LicenseValidator');
```

**Mismo acceso que `/tenants`** (`:30-37`) — sin llave y sin licencia (`src/routes/routes.js:6-8`), así que la respuesta es pública: nada secreto:
```js
router.get('/tenants', (_req, res) => {
    const tenants = config.portal.tenants.map((t, i) => ({
        index: i,
        name: t.database || `Tenant ${i}`,
        id: t.id,
    }));
    res.json(successResult({ tenants }, 'Tenant list'));
});
```

**Presencia en vez de valor** (`:45-51`) — el patrón para derivar `portalEnv` de la URL sin exponerla:
```js
router.get('/license', (_req, res) => {
    const status = licenseValidator.getStatus();
    res.json(successResult({
        ...status,
        hmacConfigured: Boolean(config.license && config.license.hmacSecret),
    }, 'License status'));
});
```

**Fuentes de cada campo** (de `src/config.js`): `portalEnv` ← `config.portal.url` (`:171`); `companies` ← `config.portal.tenants[i].database` (`:76-83`, variable `DATABASES`); nombre de la empresa para A-09 ← `config.app.company` (`:198`, variable `NOMBRE`); `timezone` ← `config.app.timezone` (`:201`). Valores secretos que la prueba debe buscar en la respuesta: `config.portal.tenants[i].key` y `.secret`, `config.database.password`, `config.security.apiKey`, `config.license.hmacSecret`, la contraseña del correo y la URL completa del portal.

**Versión, build y equipo:** no hay análogo en `src/` (ningún archivo lee `package.json`, `.git/HEAD`, `packed-refs` ni `os.hostname()`). Leer una sola vez al cargar el módulo, con la forma de `readSentinelPayload` (nunca lanza; `null` si falta). `package.json` viaja al dist (`scripts/obfuscate.js:28`) y la carpeta del servicio en producción es un checkout de git del dist, de ahí el commit corto.

---

### `src/server.js` (montaje) — `/` al panel (REQ-11)

**Analog:** el mismo archivo.

**Redirección de hoy** (`:155-156`):
```js
// Root redirect -- schedule page is the new home
app.get('/', (_req, res) => res.redirect('/schedule.html'));
```

**Montajes estáticos** (`:94-104`) — `/public` fuerza `text/html` a todo (por eso la librería y el panel van en `public/js/`, D-01); `/js` resuelve el MIME por extensión. No se agregan montajes:
```js
app.use('/public', express.static(process.cwd() + '/public', {
    setHeaders: (res, path) => {
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
    }
}));

// ---------------------------------------------------------------------------
// Shared JS static mount (before routes so /js/shared.js resolves)
// ---------------------------------------------------------------------------

app.use('/js', express.static(process.cwd() + '/public/js'));
```

**Inyección de la llave** (`:132-135`) — depende del `</head>` literal del cascarón:
```js
        const key = config.security.apiKey || '';
        if (key && html.includes('</head>')) {
            const meta = `<meta name="x-app-key" content="${escapeAttr(key)}">`;
            html = html.replace('</head>', `    ${meta}\n</head>`);
        }
```
`helmet({ contentSecurityPolicy: false })` (`:22`) permite el `<script type="importmap">` en línea.

---

### `src/routes/operations-routes.js` (route) — sin cambio de código

`GET /status` (`:39-46`) devuelve `getRunningOperations()` tal cual; con `source` en el slot, REQ-3 queda cubierto. Solo actualizar la forma documentada en `:8-21` para agregar `source`. La prueba de REQ-3 conviene hacerla con el `OperationManager` real: el mock de `tests/api/operations-routes.test.js:50-58` devolvería lo que se le programe.

---

### `src/index.js` (entry) — solo si la carga del historial es explícita

**Analog:** el mismo archivo (`:23-28`) y el comentario de `src/services/CronScheduler.js:215-219`, que es la regla del repo para no registrar nada al cargar un módulo:
```js
    // Start the web server
    startServer(3030);

    // Initialize cron scheduler for recurring background jobs
    initScheduler();
```
```js
    // REC-01 / REC-02 (D-02, D-04, D-08): handle auto-released locks.
    // Registered ONCE inside initScheduler (which is called once from src/index.js) — never at module load.
    // Module-load registration would accumulate listeners under jest.isolateModules and any future
    // hot-reload path; placing it here scopes registration to the single boot-time call site.
    operationManager.on('lock:timeout', async ({ operationType, operationId, startedAt, stepProgress, durationMs }) => {
```
Ver H-3 y H-10.

---

### `public/ejecucion.html` (cascarón) y `public/js/panel/app.js` (estado y consulta)

**Analog:** la página actual (fase 23).

**Constantes y propiedad del botón** (`public/ejecucion.html:106-108`):
```js
        const POLL_INTERVAL_MS = 3500;
```
```js
        let triggerInFlight = false;
```

**Consulta con fail-safe** (`:243-264`) — se conserva la lógica (D-20); cambia lo que se pinta (S5/S6 del UI-SPEC distinguen 503 de las demás fallas, cosa que hoy no se hace):
```js
                const res = await fetch('/api/operations/status', { headers });

                if (!res.ok) {
                    console.warn('Poll de estado: respuesta no OK (' + res.status + ')');
                    lastKnownRunning = null;
                    applyButtonState(false, false);
                    return;
                }

                const json = await res.json();

                if (!json || !json.success || !json.data || !json.data.operations) {
                    console.warn('Poll de estado: shape inesperado en la respuesta');
                    lastKnownRunning = null;
                    applyButtonState(false, false);
                    return;
                }

                // Bug D-04 de la Fase 17: `operations` es un MAPA con clave
                // operationType, NO un array. Acceso directo; NUNCA .find(),
                // que sobre un objeto plano siempre devuelve undefined en silencio.
                const cycleOp = json.data.operations['background-cycle'];
```
```js
            } catch (err) {
                // D-03 fail-safe: sin toast y sin re-lanzar. Ante cualquier fallo
                // tratamos el ciclo como detenido y dejamos el botón habilitado.
                // Un click de más devuelve un 409 inofensivo; un botón trabado
                // para siempre deja al operador sin salida.
                console.warn('Poll de estado fallido:', err && err.message ? err.message : err);
                lastKnownRunning = null;
                applyButtonState(false, false);
            }
```

**Flanco «en curso → sin ejecución»** (`:297-301`) — es el disparador de «fin observado» (D-19, avisos de D-05):
```js
                if (lastKnownRunning === true && running === false) {
                    loadStatus();
                }

                lastKnownRunning = running;
```

**Escritura idempotente del botón** (`:202-204`) — se conserva; el UI-SPEC cambia `btn.disabled` por `aria-disabled` y quita todo `innerHTML`:
```js
            // D-06: escritura idempotente. Reescribir el innerHTML cada 3.5s
            // reiniciaría la animación del spinner y produciría un tironeo visible.
            if (btn.dataset.uiState === desired) return;
```

**Ciclo de vida del temporizador** (`:379-397`) — un solo `setInterval`, primera consulta inmediata, limpieza al salir. Falta (sin análogo en `public/`): la pausa con `visibilitychange` y `pagehide`:
```js
        document.addEventListener('DOMContentLoaded', () => {
            document.getElementById('btn-ejecutar').addEventListener('click', ejecutar);
            loadStatus();
            // Llamada inicial: cubre abrir la página con un ciclo ya corriendo.
            pollCycleState();
            pollHandle = setInterval(pollCycleState, POLL_INTERVAL_MS);
        });
```
```js
        window.addEventListener('beforeunload', function () {
            if (pollHandle) {
                clearInterval(pollHandle);
                pollHandle = null;
            }
        });
```

**Lo que el cascarón quita:** Bootstrap por CDN (`:12`) y `js/shared.js` (`:83`), por D-01/D-03. Conservar el `</head>` literal (`:15`).

**Hora del servidor:** el sobre de `successResult` trae `meta.timestamp` (`src/utils/ResultEnvelope.js:29-33`); `/api/system/health` responde `meta: {}` y su hora en `data.timestamp` (`src/routes/system-routes.js:12-22`). Los mensajes de límite de peticiones traen una hora fija del arranque (`src/server.js:44-54`); no usarlos para ajustar el reloj.

---

### `public/js/panel/api.js` (utility, request-response)

**Analog:** `public/js/shared.js:58-63` (copiar tal cual; la página no carga `shared.js`):
```js
function resolveApiKey() {
    const meta = document.querySelector('meta[name="x-app-key"]');
    const fromMeta = meta && meta.getAttribute('content');
    if (fromMeta) return fromMeta;
    return localStorage.getItem(API_KEY_STORAGE);
}
```
`API_KEY_STORAGE` vale `'sageconnect_api_key'` (`public/js/shared.js:14`). De `apiCall()` (`:72-95`) se toman los encabezados y la llave; **no** el `catch` que llama `showToast()` (`:92`), que usa Bootstrap. El panel debe devolver el código HTTP al llamador: la tabla de respuestas del clic del UI-SPEC distingue 200, 409, 429, 401 y 503.

---

### `public/js/panel/formatos.js` y `public/js/panel/rangos.js` (utility, transform)

**Analog:** `src/utils/TimezoneHelper.js` (mismo uso de `formatToParts`, que el UI-SPEC exige) y `src/utils/duration.js`.

**`formatToParts` por zona** (`src/utils/TimezoneHelper.js:20-37`):
```js
        const formatter = new Intl.DateTimeFormat('en-CA', {
            timeZone: TIMEZONE,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false
        });
        
        const parts = formatter.formatToParts(now);
        const year = parts.find(part => part.type === 'year').value;
        const month = parts.find(part => part.type === 'month').value;
        const day = parts.find(part => part.type === 'day').value;
        const hour = parts.find(part => part.type === 'hour').value;
        const minute = parts.find(part => part.type === 'minute').value;
        const second = parts.find(part => part.type === 'second').value;
```
El UI-SPEC fija `'es-MX'` con `hourCycle: 'h23'` y la zona fija `America/Mexico_City` (D-07), no `config.app.timezone`. Con `hour12: false` algunos motores devuelven `24` a medianoche; `hourCycle: 'h23'` lo evita.

**Fecha del día en la zona** (`src/utils/TimezoneHelper.js:62-73`) — base para «hoy» y «ayer»; el instante UTC de la medianoche de México no tiene análogo y debe derivarse con `formatToParts` (sin fijar `-06:00` a mano):
```js
function getCurrentDateString() {
    try {
        const now = new Date();
        const formatter = new Intl.DateTimeFormat('en-CA', {
            timeZone: TIMEZONE,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
        });
        
        // en-CA format is already YYYY-MM-DD
        return formatter.format(now);
```

**Función de duración defensiva** (`src/utils/duration.js:18-32`) — mismo estilo (valor inválido → texto fijo, nunca lanza); el formato visible del UI-SPEC es otro («1 min 02 s», «—»):
```js
function formatDurationMin(durationMs) {
    if (typeof durationMs !== 'number' || !Number.isFinite(durationMs) || durationMs < 0) {
        return '0s';
    }
    const totalSeconds = Math.floor(durationMs / 1000);
    if (totalSeconds < 60) {
        return totalSeconds + 's';
    }
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    if (seconds === 0) {
        return minutes + 'm';
    }
    return minutes + 'm ' + seconds + 's';
}
```

---

### `public/js/panel/pasos.js` (utility, transform)

**Analog:** `public/ejecucion.html:278-291` y `src/utils/AdminEmailSender.js:123-129`.

**Último paso abierto, comparado contra el literal** (D-21):
```js
                let importing = false;
                const steps = cycleOp && cycleOp.stepProgress;

                if (Array.isArray(steps)) {
                    for (let i = steps.length - 1; i >= 0; i--) {
                        if (steps[i] && !steps[i].finishedAt) {
                            // D-11 / T-LKI-01: el nombre del paso viene del API,
                            // así que se COMPARA contra el literal y nunca se
                            // interpola. El texto que se pinta es fijo.
                            importing = steps[i].step === 'startChildProcess';
                            break;
                        }
                    }
                }
```
```js
function findLastOpenStep(stepProgress) {
    if (!Array.isArray(stepProgress)) return null;
    for (let i = stepProgress.length - 1; i >= 0; i--) {
        if (!stepProgress[i].finishedAt) return stepProgress[i];
    }
    return null;
}
```

**Orden fijo de los 7 pasos** (D-22), tomado de las llamadas a `startStep` en `src/background.js`: `buildProviders` (`:117`), `downloadCFDI` (`:156`), `checkPayments` (`:192`), `uploadPayments` (`:228`), `createPurchaseOrders` (`:264`), `processOrderChanges` (`:300`), `closePurchaseOrders` (`:336`); el importador `startChildProcess` va con `tenant: null` (`src/services/CronScheduler.js:122`). Un fallo en una empresa salta el resto de sus pasos por el `catch` por empresa (`src/background.js:368-382`), que es de donde sale «No corrió».

---

### `public/js/panel/motivos.js` (utility, transform)

**Analog parcial:** los centinelas de texto que el servidor ya trata como fijos.

- `Step timeout after …` (`src/utils/duration.js:60`): `` new Error(`Step timeout after ${formatDurationMin(ms)} — ${label}`) ``. El límite llega como `5m`, `42s` o `14m 32s` (formato de `formatDurationMin`), seguido de ` — step=… tenant=…`, que el motivo amigable debe recortar (lleva el id de empresa, H-7).
- `Child process timeout` (`src/services/CronScheduler.js:130`): `const isChildTimeout = /Child process timeout/.test(__scpError);`.
- Códigos internos `'Timeout'` (`src/services/CronScheduler.js:232`) y `'ManualForceRelease'` (`src/routes/schedule-routes.js:408`): nunca se muestran crudos (UI-SPEC, «Motivos de error»).

---

### `public/js/vendor/*`, `public/js/panel/componentes.js`, `public/js/panel/panel.css` — sin análogo

No hay librería copiada, componentes Preact ni CSS propio en el repo. Usar el UI-SPEC: «Registry Safety» (SHA-256 y tamaños de los tres archivos, `LICENSE` junto a cada uno), restricciones técnicas 1 a 11 y el bloque de tokens `--sc-*`. `scripts/obfuscate.js:27-46` copia `public` sin ofuscar (`COPY_AS_IS`, entrada en `:40`) y solo ofusca `src` (`:49`), así que la librería llega igual al build.

---

### `tests/services/operation-manager.test.js` (modificar)

**Mocks** (`:14-28`) — agregar `logGenerator: jest.fn()` (H-4) y apuntar `paths.logs` a una carpeta temporal si el módulo llega a tocar disco (D-14):
```js
jest.mock('../../src/config', () => ({
    database: { user: 'test', password: 'test', server: 'localhost', database: 'TEST' },
    paths: { logs: '/tmp/logs' },
    schedule: { lockTimeoutMs: 1000 }, // Phase 18: required by acquireLock auto-release timer
}));

// Mock LogGenerator to prevent file I/O
jest.mock('../../src/utils/LogGenerator', () => ({
    getLogger: jest.fn(() => ({
        info: jest.fn(),
        warn: jest.fn(),
        error: jest.fn(),
        debug: jest.fn(),
    })),
}));
```

**La prueba que cambia a propósito** (D-14, `:241-260`); el nuevo límite es 7 días con tope de 2,000:
```js
    test('ring buffer evicts oldest entry after 101 pushes (max 100)', () => {
        for (let i = 0; i < 101; i++) {
            operationManager.addHistory({
                taskId: `t-${i}`,
                operationId: `op-${i}`,
                startedAt: new Date().toISOString(),
                finishedAt: new Date().toISOString(),
                success: true,
                errors: [],
                summary: `Task ${i}`,
            });
        }

        const history = operationManager.getHistory();
        expect(history).toHaveLength(100);
        // Oldest entry (t-0) should be evicted
        expect(history[0].taskId).toBe('t-1');
        // Newest entry should be the last one
        expect(history[history.length - 1].taskId).toBe('t-100');
    });
```
El comentario de cabecera (`:10`) y el del módulo (`src/services/OperationManager.js:8`) dicen «max 100 entries»; actualizarlos junto con la prueba.

---

### `tests/services/operation-history.test.js` (nuevo: REQ-1, REQ-4, REQ-5)

**Analog:** `tests/integration/eom-dispatch.test.js:22-35` (carpeta temporal dentro de la fábrica del mock de config) y `tests/api/schedule-trigger-import.test.js:434-470` (`OperationManager` REAL con `resetModules`).

**Carpeta temporal en el mock** (`tests/integration/eom-dispatch.test.js:22-35`, extracto):
```js
const tmpRoot = path.join(os.tmpdir(), `sageconnect-eom-integration-${process.pid}`);

// Shared mock for src/config — needed BEFORE requires so nested utility loads see it.
jest.mock('../../src/config', () => {
    const nodePath = require('path');
    const nodeOs = require('os');
    const tmpLogs = nodePath.join(nodeOs.tmpdir(), `sageconnect-eom-integration-${process.pid}`);
    return {
```
```js
        paths: { downloads: '/tmp/dl', providers: '/tmp/p', logs: tmpLogs },
```
Limpieza con `fs.rmSync(tmpRoot, { recursive: true, force: true })` (`:82`, `:96`).

**Reinicio simulado** (`tests/api/schedule-trigger-import.test.js:434-440`) — `resetModules` + `require` de nuevo da «una instancia nueva» que debe leer lo que escribió la anterior:
```js
    beforeAll(() => {
        jest.resetModules();
        jest.unmock('../../src/services/OperationManager');

        operationManager = require('../../src/services/OperationManager');
        appConfig = require('../../src/config');
        ({ logGenerator } = require('../../src/utils/LogGenerator'));
```

**Limpieza de temporizadores** (`:455-470`) — sin `_reset()` en `afterEach`, el watchdog de 14 min cuelga el runner:
```js
    beforeEach(() => {
        jest.clearAllMocks();
        mockBackground.forResponse.mockResolvedValue(undefined);
        mockBackground.startChildProcess.mockResolvedValue(0);
        mockAdminEmailSender.sendAdminAlert.mockResolvedValue(undefined);
        appConfig.schedule.lockTimeoutMs = DEFAULT_LOCK_TIMEOUT_MS;
        operationManager._reset();
    });

    afterEach(() => {
        // _reset() cancela los watchdog pendientes ANTES de borrar los slots: sin
        // esto los timers de este bloque sobrevivirían al test y colgarían el runner.
        operationManager._reset();
        appConfig.schedule.lockTimeoutMs = DEFAULT_LOCK_TIMEOUT_MS;
        jest.restoreAllMocks();
    });
```
Para REQ-1, la forma de simular un ciclo con pasos sin el `forResponse` real: llamar `startStep`/`endStep` sobre el `OperationManager` real con `{ error: '...' }` en `downloadCFDI`. Para forzar la falla de escritura (REQ-5): `jest.spyOn(fs, 'renameSync').mockImplementation(() => { throw new Error('EPERM'); })` y comprobar la línea `warn` en el mock de `logGenerator`, el candado libre y el registro en memoria.

---

### `tests/api/schedule-history.test.js` y `tests/api/system-info.test.js` (nuevos)

**Analog:** `tests/api/schedule-routes.test.js`.

**App de prueba con la ruta montada directo** (`:145-159`) — se salta `requireLicense`, como hoy:
```js
function createScheduleTestApp() {
    const app = express();
    app.use(express.json());

    // Mount schedule routes (schedule-routes applies requireApiKey internally on POST)
    const scheduleRoutes = require('../../src/routes/schedule-routes');
    app.use('/api/schedule', scheduleRoutes);

    // Error handler
    app.use((err, req, res, _next) => {
        res.status(500).json(errorResult([err.message], 'Internal server error'));
    });

    return app;
}
```
Para `system-info`, el mismo esqueleto con `app.use('/api/system', require('../../src/routes/system-routes'))` y un mock de config con valores secretos reconocibles; la aserción recorre esos valores contra `JSON.stringify(res.body)`. Con `url: 'https://api-sandbox...'` el entorno debe salir `pruebas`.

**Prueba de compatibilidad que debe seguir pasando** (`:203-212`):
```js
        test('returns 200 with empty executions array', async () => {
            const res = await request(app)
                .get('/api/schedule/history');

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.data.executions).toBeInstanceOf(Array);
            expect(res.body.data.executions).toHaveLength(0);
            expect(res.body.data.count).toBe(0);
        });
```
Para los 25 registros fijos (REQ-10), usar el `OperationManager` real con `addHistory` (patrón de H-5 / suite real), no el mock.

---

### `tests/api/panel-pages.test.js` (nuevo: REQ-11 y MIME)

**Analog:** `tests/api/html-key-injection.test.js:9-12` y su `require('../../src/server')` con config simulada (`src/server.js:205-211` exporta `app`). El montaje `/js` toma `process.cwd()` al cargar el módulo, así que hay que pedir el `require` con el directorio del repo (antes de cualquier `process.chdir`, como hace esa prueba en `:63-70`):
```js
const { describe, test, expect, beforeAll, afterAll, jest: jestObj } = require('@jest/globals');
const fs = require('fs');
const path = require('path');
const os = require('os');
```
Aserciones: `GET /` → 302 con `location: /ejecucion.html`; `GET /schedule.html` → 200; `GET /js/panel/<archivo>.js` y `GET /js/vendor/preact.module.js` → `content-type` con `javascript`; `.css` → `text/css`.

---

### `tests/panel/*.test.js` (nuevos: REQ-9, REQ-10, REQ-12)

**Analog parcial:** estilo de `tests/services/operation-manager.test.js:1` y la configuración de Jest (H-9):
```js
const { describe, test, expect, beforeEach, afterEach } = require('@jest/globals');
```
```js
module.exports = {
    transform: {
        '^.+\\.js$': 'babel-jest'
    },
    testMatch: ['<rootDir>/tests/**/*.test.js'],
```
Los módulos puros se importan con `require('../../public/js/panel/formatos.js')` (babel convierte sus `export`). Caso obligatorio: `2026-10-27T05:30:00Z` → «26/10 23:30» y cuenta en «Ayer» al consultar el 27/10.

---

## Shared Patterns

### S-1. Bitácora
**Fuente:** `src/routes/schedule-routes.js:33` y CLAUDE.md §5. **Aplica a:** `OperationManager.js`, utilidades nuevas del servidor.
```js
const LOG_FILE = 'ScheduleRoutes';
```
```js
                    logGenerator(LOG_FILE, 'warn',
                        `[LOCK] releaseLock(${taskId}) omitido: el slot ya no pertenece a ` +
                        `operationId=${operationId} (auto-release + reciclado). Evitado ` +
                        `liberar el candado de otra operación.`);
```
Etiqueta en corchetes al inicio (`[LOCK]`, `[TIMEOUT]`, `[EOM-SENTINEL]`); para el historial, algo como `[HISTORY]`, para poder hacer grep.

### S-2. Sobre de respuesta
**Fuente:** `src/utils/ResultEnvelope.js:47-63`. **Aplica a:** todas las rutas nuevas salvo el CSV. `meta.timestamp` es lo que la página usa como hora del servidor.
```js
function successResult(data, summary, { tenant = null, startTime = null } = {}) {
    return createResult(true, { data, errors: [], summary, tenant }, startTime);
}
```

### S-3. Nada de disco detiene el ciclo
**Fuente:** `src/background.js:484-491` (escritura) y `src/utils/EomNotification.js:402-411` (lectura). **Aplica a:** carga y escritura del historial (D-12, D-13, H-2). Envolver en `try/catch`, dejar `warn`, seguir con memoria.
**Corrección del 2026-10-28 (cierre de huecos, 25-14):** para el archivo del historial ya no se copian la lectura de `src/utils/EomNotification.js:402-411` ni la escritura de `:385-393` (los bloques «Lectura que nunca lanza» y «Escritura atómica a copiar» de la sección de `OperationManager.js`): la lectura se traga cualquier error y no deja distinguir E/S de contenido, y la escritura no hace fsync. `src/utils/HistoryStore.js` trae su propia lectura (separa `io-error` de `unreadable` y `too-large`) y su escritor atómico con fsync antes del `rename` (WR-02 de `25-REVIEW.md`; ver D-14b en `25-CONTEXT.md`). El patrón sigue igual —`try/catch`, `warn`, seguir con memoria— y suma una regla: lo que no se pudo leer al arrancar se aparta a `.ilegible` o se deja intacto, nunca se pisa.

### S-4. Siempre encendido
**Fuente:** CLAUDE.md §3 y `src/services/CronScheduler.js:215-219`. **Aplica a:** `OperationManager.js`, `app.js`. Sin `setInterval`/`setTimeout` nuevos en el servidor (D-13); estructuras de módulo con tope fijo (2,000 registros, fotos de pasos acotadas); inicialización en un solo lugar de arranque, no al cargar el módulo; `_reset()` limpia todo lo nuevo. En la página, un solo `setInterval` con su limpieza (D-19).

### S-5. Propiedad por `operationId`
**Fuente:** `src/routes/schedule-routes.js:174-177`. **Aplica a:** búsqueda de pasos al registrar (D-08).
```js
        const ownsLock = () => {
            const current = operationManager.getRunningOperations()[taskId];
            return Boolean(current) && current.operationId === operationId;
        };
```

### S-6. No cambiar firmas de utilidades compartidas sin auditar llamadores
**Fuente:** CLAUDE.md §6 pitfall 2 y el comentario de `src/routes/schedule-routes.js:170-172`. **Aplica a:** `acquireLock` (2 llamadores: `src/routes/schedule-routes.js:142`, `src/services/CronScheduler.js:68`), `addHistory` (5 llamadores: `src/services/CronScheduler.js:85`, `:175`, `:226`; `src/routes/schedule-routes.js:273`, `:284`, `:402`), `releaseLock` (firma de 1 argumento afirmada en `tests/api/schedule-trigger-import.test.js:597`). Todo parámetro nuevo es opcional y aditivo (H-1).

### S-7. Texto siempre como texto
**Fuente:** `public/ejecucion.html:284-287` (comparar el dato del API contra un literal, nunca interpolarlo) y D-02. **Aplica a:** todos los archivos de `public/js/panel/`. Prohibidos `innerHTML` y `dangerouslySetInnerHTML`; el grep correspondiente excluye `public/js/vendor/`.

### S-8. Redacción antes de cada commit
**Fuente:** `.claude/hooks/pre-commit-redaction.sh:65-70` (lista de patrones) y HANDOFF §1/§2. **Aplica a:** todo archivo nuevo o modificado, en especial `public/` (D-23) y los textos de `system-routes.js`. Los archivos de la librería copiada también pasan por el grep del diff.

### S-9. Aislamiento de pruebas
**Fuente:** `tests/integration/eom-dispatch.test.js:22-35`, `tests/api/html-key-injection.test.js:58-75`. **Aplica a:** toda prueba que escriba el historial (D-14, H-3). Carpeta propia por proceso (`os.tmpdir()` + `process.pid` o `fs.mkdtempSync`), borrada al final.

---

## No Analog Found

| File | Role | Data Flow | Reason |
|------|------|-----------|--------|
| `public/js/vendor/preact.module.js`, `hooks.module.js`, `htm.module.js` | vendor | — | Primera librería de interfaz copiada al repo; seguir «Registry Safety» del UI-SPEC |
| `public/js/panel/componentes.js` | component | — | No hay componentes Preact/htm; seguir «Componentes» y «Estados de la página» del UI-SPEC |
| `public/js/panel/panel.css` | config (estilo) | — | Las páginas actuales dependen de Bootstrap; seguir el bloque de tokens `--sc-*` del UI-SPEC |
| Pausa con `visibilitychange` / `pagehide` (dentro de `app.js`) | — | event-driven | Ninguna página de `public/` lo hace hoy |
| Lectura de `.git/HEAD`, `packed-refs`, `package.json` y `os.hostname()` (dentro de `BuildInfo.js` o `system-routes.js`) | — | file-I/O | Ningún archivo de `src/` lo hace hoy |
| Respuesta CSV por HTTP (BOM, CRLF, `Content-Disposition`) | — | request-response | Solo existe `escapeCsv`; el envío del archivo es nuevo |

## Metadata

**Analog search scope:** `src/services/`, `src/routes/`, `src/routes/schemas/`, `src/middleware/`, `src/utils/`, `src/background.js`, `src/server.js`, `src/index.js`, `src/config.js`, `public/ejecucion.html`, `public/js/shared.js`, `public/schedule.html`, `scripts/obfuscate.js`, `jest.config.js`, `babel.config.js`, `tests/api/`, `tests/services/`, `tests/integration/`, `.claude/hooks/pre-commit-redaction.sh`
**Files scanned:** 34
**Pattern extraction date:** 2026-10-27
