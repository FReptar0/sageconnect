---
phase: 25-panel-de-ejecucion-con-historial-real-de-corridas
plan: 07
subsystem: api
tags: [historial, rutas, joi, csv, origen, express, jest, supertest]

requires:
  - phase: 25-01
    provides: "HistoryQuery.js (queryHistory, summarizeHistory, findHistoryRecords, historyToCsv, csvFileName) y el conjunto fijo de tests/helpers/historial-fixture.js"
  - phase: 25-02
    provides: "OperationManager.acquireLock(tipo, id, { source }), addHistory que arma el registro por operationId y nunca lanza, initHistory()"
provides:
  - "GET /api/schedule/history en dos modos: sin parámetros, getHistory(24) con { executions, count }; con from/to/origin/result/page/pageSize, una página de registros compactos con total, page y pageSize"
  - "GET /api/schedule/history/summary?from&to: { total, ok, error, avgDurationMs, lastOk, lastError, latest }"
  - "GET /api/schedule/history/export?from&to[&origin|result]: CSV UTF-8 con BOM, CRLF, Content-Disposition con el nombre de csvFileName y Cache-Control no-store"
  - "GET /api/schedule/history/:operationId: registros completos con pasos, el más reciente primero; 404 si no hay"
  - "historyQuerySchema, historyRangeSchema e historyDetailParamsSchema en src/routes/schemas/schedule-schemas.js"
  - "El disparo manual toma el candado con { source: 'manual' }: el origen se ve en /api/operations/status y en el registro"
  - "tests/api/schedule-history.test.js: A-01..A-09 (16 pruebas) con el OperationManager y HistoryQuery reales"
affects: [25-10, 25-11, 25-12, 25-13]

tech-stack:
  added: []
  patterns:
    - "Ruta con dos modos detrás de un schema sin valores por omisión: la petición vacía sigue vacía y conserva la forma de siempre"
    - "Rutas fijas (/history/summary, /history/export) declaradas antes de la paramétrica (/history/:operationId), con prueba de comportamiento y de orden en router.stack"
    - "Suite de rutas nueva atada a 127.0.0.1 (app.listen(0, '127.0.0.1') + request(server) + close en afterAll)"

key-files:
  created:
    - tests/api/schedule-history.test.js
  modified:
    - src/routes/schedule-routes.js
    - src/routes/schemas/schedule-schemas.js
    - src/routes/operations-routes.js
    - tests/api/schedule-routes.test.js

key-decisions:
  - "25-07: las rutas del historial siguen el estilo multilínea del archivo (la ruta en la línea siguiente a router.get(); el orden de H-8 se mide con grep -n -A1 y lo fija A-09 por comportamiento y por router.stack"
  - "25-07: la suite nueva levanta su app en 127.0.0.1 (D-25-01, decisión del orquestador); las suites existentes, incluida schedule-routes.test.js, siguen con request(app) hasta la tarea rápida aparte"
  - "25-07: el detalle devuelve el registro tal como se guarda: steps[].tenant conserva el id del portal (los textos de error ya vienen limpios) y el panel lo traduce con /api/system/tenants"

patterns-established:
  - "Mutación en una copia temporal de la suite (fuera de git, borrada al terminar) para demostrar que una prueba que ya pasa en RED sí detecta la regresión que fija"

requirements-completed: [REQ-25-03, REQ-25-04, REQ-25-05, REQ-25-10]

duration: 16min
completed: 2026-10-28
---

# Fase 25 Plan 07: el historial por HTTP y el origen del botón — Resumen

**`GET /api/schedule/history` acepta rango, origen, resultado y páginas (registros compactos con total) sin cambiar su forma de siempre cuando no trae parámetros; nacen `/history/summary`, `/history/export` (CSV con BOM) y `/history/:operationId` (registros completos con pasos), validados con Joi y declarados en el orden que H-8 exige; y el disparo manual toma el candado con `{ source: 'manual' }`, de modo que `/api/operations/status` y el historial muestran el origen. Un disco que no deja escribir el historial no cambia el resultado del disparo ni duplica su registro.**

## Rendimiento

- **Duración:** ~16 min (17:38:34Z a ~17:55Z)
- **Tareas:** 2 de 2
- **Archivos:** 1 creado, 4 modificados (734 líneas agregadas, 14 quitadas)

## Pre-vuelo de hooks y chequeos manuales

`[ "${SAGECONNECT_HOOKS_BYPASS:-0}" = "1" ] && echo BYPASS-ACTIVO || echo BYPASS-AUSENTE` imprimió **`BYPASS-ACTIVO`** (17:38:20Z), antes de cualquier edición. La variable la puso Yahir para la sesión; el agente no la tocó. Este plan no edita archivos de la lista de `pre-edit-critical`, pero con la variable puesta los cinco hooks están apagados, así que sus chequeos se hicieron a mano:

- **Redacción (en lugar de pre-commit-redaction), antes de CADA commit:** un script en el scratchpad de la sesión (fuera del repo) que lee los patrones de sus fuentes en lugar de escribirlos: el grep de HANDOFF.md §1 (convertido a ERE), las 4 entradas del arreglo `PATTERNS` del hook y los 4 términos de la línea de la regla de HANDOFF.md §2. Se aplica, sin distinguir mayúsculas, al diff preparado completo (agregadas, quitadas y contexto, como el hook), a los nombres preparados y al mensaje del commit. Trae autopruebas (cada patrón debe detectar una muestra de su propia fuente), guardia de carpeta contra el centinela `gsd-spawn-toplevel` y guardia de rama (`feat/panel-ejecucion`). Antes de usarlo se probó en negativo en un repo desechable del scratchpad: bloqueó un término derivado de la propia regla, pasó con contenido limpio y rechazó otra rama. Cada commit fue encadenado con `&&` a su resultado: los 5 de código imprimieron `REDACCION-OK (9 patrones …)`.
- **Archivos críticos (en lugar de pre-edit-critical):** ninguno de los cuatro archivos de `src/` está en la lista; aun así el diff se midió. `schedule-routes.js` en la Tarea 2: **1 hunk, 1 línea quitada y 2 agregadas** (la llamada y su comentario). El `.then`/`.catch`/`.finally` del disparo, la guarda de propiedad, la liberación forzada y el bloque replicado del importador no aparecen en ningún diff del plan (en la Tarea 1, `git diff -- src/routes/schedule-routes.js | grep "^[-+]" | grep -c "acquireLock\|startChildProcess\|addHistory\|releaseLock"` = 0; en la Tarea 2 el único hunk es el de la llamada).
- **Always-on (en lugar de pre-write-always-on):** líneas agregadas en `src/` que no son comentario con `setTimeout`, `setInterval`, `.on(`, `.once(`, `process.exit`, `new Map`, `new Set` o `spawn(`: **0**. Las rutas nuevas son lecturas síncronas sobre la copia de `getHistory()` (≤ 2,000 registros) y no guardan nada entre peticiones. En la suite nueva, el servidor se cierra en `afterAll`, `_reset()` cancela en `afterEach` el watchdog de un candado que haya quedado tomado, y `--detectOpenHandles` sale limpio.
- **SQL (CLAUDE.md §6):** líneas agregadas en `src/` con `runQuery`, `SELECT`, `INSERT`, `UPDATE` o `DELETE`: **0**.
- **Destructivos (en lugar de pre-bash-destructive):** sin `git stash`, `reset --hard`, `clean`, `checkout -- .`, `rebase`, `rm -rf` ni push. Lo único borrado fue la copia temporal de la mutación de A-08 (un `rm` de un archivo propio, nunca preparado) y, después de cada corrida, el CSV de `PaymentReconciliation` si aparecía (no apareció).
- **Protocolo de commit:** la lista positiva `worktree-agent-*` no aplica a esta copia (el orquestador fijó la rama `feat/panel-ejecucion`); en su lugar el script de redacción comprobó en cada commit la carpeta contra el centinela y la rama exacta. Los commits de código van sin `Co-Authored-By` ni trailer de Notion (HANDOFF §8, regla 5 del plan).

## Línea base y comparación (regla 4)

| Momento | Hora (UTC) | Totales (suites / rojas / pruebas / rojo / verde / omitidas) | Salida |
|---|---|---|---|
| Antes del primer edit | 17:42:41Z | 65 / 6 / 1001 / 7 / 993 / 1 | `MISMO-CONJUNTO` |
| **Cierre** (árbol definitivo, después de `100bebb`) | **17:51:49Z** | 66 / 6 / 1017 / 7 / 1009 / 1 | **`MISMO-CONJUNTO`** |

1017 − 1001 = **16 pruebas nuevas**, todas de `tests/api/schedule-history.test.js` (A-01, A-02, ocho A-03, A-04, A-05, A-06, A-09, A-07 y A-08); 1009 − 993 = 16 en verde. **No hubo re-corridas:** no apareció ninguna diferencia, ni la de la cláusula estrecha ni la de D-25-01. El CSV de `PaymentReconciliation` no apareció en ninguna corrida (`ls sageconnect`: no existe) y no quedaron carpetas `sageconnect-historial-*` en `$TMPDIR`.

Corridas adicionales de la suite nueva sobre el árbol definitivo: `--detectOpenHandles` limpio; `TZ=Asia/Tokyo` y `TZ=UTC`, 16 de 16; cinco corridas seguidas, 16 de 16 cada una.

## Casos A (`tests/api/schedule-history.test.js`)

| Caso | Qué prueba | RED | Final |
|---|---|---|---|
| A-01 | Compatibilidad (D-15, H-5): sin parámetros y con `?x=1`, 200 con exactamente `{ executions, count }`, solo el registro de hace 1 h (no el de hace 30 h), sus 7 campos de siempre y `getHistory(24)` llamado | ✓ (fija la forma que el plan no debe cambiar) | ✓ |
| A-02 | REQ-10 por HTTP con los 25 registros por `addHistory` y `Date.now` en `AHORA_FIJO`: hoy 12 (página 1 = los 10 de `ESPERADOS` en orden, página 2 = los 2 restantes), manual 4, cron 8, con error 2 (h10 con `stepsOk` 2 de 8, `downloadCFDI`, `COPDAT`), 7 días en páginas de 10, 10 y 4, `pageSize` 50 → 24; ningún registro trae `steps` y todos traen `stepsOk` y `stepsTotal` | ✕ (registros completos con `steps`) | ✓ |
| A-03 | Validación (T-25-27), 8 casos: `pageSize` 51, `page` 0, `page` 1001, `from=ayer`, `origin=x`, `result=x`, `to` anterior a `from` y `to` igual a `from` → 400, `success` false, `Validation failed` | ✕ (200) | ✓ |
| A-04 | Resumen de hoy: exactamente las 7 claves, total 12, ok 10, error 2, `avgDurationMs` 65000, `lastOk` h12, `lastError` h10, `latest` h12 compacto; sin `to` → 400 | ✕ (404) | ✓ |
| A-05 | CSV de hoy con error: 200, `text/csv` con `charset=utf-8`, `attachment; filename="historial-ejecuciones_2026-10-27_con-error.csv"`, `no-store`, bytes `EF BB BF`, CRLF sin saltos sueltos, 3 líneas (encabezado, h10, h03) | ✕ (404) | ✓ |
| A-06 | Detalle: h10 con 3 pasos; `op-rep` repetido (se agrega primero el viejo) → 2, fin 17:20 antes que 17:14; `no-existe` → 404 `Execution not found`/`Not found`; `a b`, `..x` y 65 caracteres → 400 | ✕ (404) | ✓ |
| A-07 | REQ-3: con `forResponse` detenido, el POST (con `{ source: 'cron' }` en el cuerpo, T-25-32) → 200; `/api/operations/status` → `source` `'manual'`; al terminar, `/api/schedule/history` → el registro con `source` `'manual'` y `success` true | ✕ (`source` undefined) | ✓ |
| A-08 | REQ-5 / H-2: `initHistory()` y `fs.renameSync` con `EPERM` → un solo registro con `success` true y `errors` [], candado libre, una línea warn `[HISTORY] write-failed` con `EPERM` y ninguna `[FATAL]` de `ScheduleRoutes` | ✓ (fija lo que entregó 25-02; ver mutación) | ✓ |
| A-09 | H-8: con registros cuyos ids son `summary` y `export`, `/history/summary` responde el resumen y `/history/export` el CSV (no el detalle ni 404); en `router.stack` las dos fijas van antes de `/history/:operationId` | ✕ (404) | ✓ |

**Por qué A-01 y A-08 ya pasaban en RED:** A-01 fija el modo sin parámetros, que este plan debía conservar intacto; A-08 fija en el camino manual lo que 25-02 entregó (`addHistory` nunca lanza). Para demostrar que A-08 sí detecta H-2, se corrió una **mutación** en una copia temporal de la suite (`tests/api/zz-mutacion-25-07.test.js`, nunca preparada y borrada al terminar): con `jest.spyOn(operationManager, 'addHistory').mockImplementationOnce(() => { throw err; })`, el primer `addHistory` lanza como lo haría un error de disco sin atrapar, la cadena cae al `.catch` y el único registro sale con `success` false y el error de disco: **A-08 cae** (`Expected - 2 / Received + 4`). `git status` quedó solo con el cambio planeado.

## Forma exacta de las respuestas (para 25-10 y 25-11)

Todas usan el sobre de `successResult`/`errorResult`: `{ success, data, errors, summary, meta: { duration, timestamp, tenant } }`. Un 400 de validación es `{ success: false, data: null, errors: [mensajes de Joi], summary: 'Validation failed' }`. Ninguna pide llave; el montaje exige licencia (503 si no es válida).

**Registro compacto** (`toCompactRecord` de 25-01; lo devuelven la consulta con parámetros y `lastOk`/`lastError`/`latest` del resumen):

```
{ taskId, operationId, startedAt, finishedAt, durationMs, success, summary, errors,
  source?,            // 'manual' | 'cron'; falta en registros viejos, tiempo agotado y liberación forzada
  hasSteps,           // false en registros viejos sin pasos
  stepsOk, stepsTotal,      // null si hasSteps es false; stepsTotal = 7 × empresas + 1
  failedStep, failedCompany, failedReason }   // null si no hubo error; failedCompany es la base (COPDAT)
```

**Registro completo** (como lo guarda `OperationManager`; lo devuelven el modo sin parámetros y el detalle):

```
{ taskId, operationId, startedAt, finishedAt, success, errors, summary,
  stuckOnStep?, stuckOnTenant?, source?,
  steps?: [{ step, tenant, startedAt, finishedAt, error }] }
```

`steps[].tenant` es el id de empresa del portal (null para el importador): el panel lo traduce con `/api/system/tenants`. Los textos de `errors` y de `steps[].error` ya vienen con la base en lugar del id (H-7, 25-02).

| Petición | `data` (o cuerpo) | `summary` |
|---|---|---|
| `GET /api/schedule/history` (sin parámetros, o solo con desconocidos) | `{ executions: [completo…], count }`, últimas 24 h, en orden de llegada | `History retrieved` |
| `GET /api/schedule/history?from&to&origin&result&page&pageSize` (cualquiera de ellos) | `{ executions: [compacto…], count, total, page, pageSize }`; inicio descendente; `count` = filas de esta página, `total` = filas filtradas; por omisión `page` 1 y `pageSize` 10 | `History retrieved` |
| `GET /api/schedule/history/summary?from&to` (`origin`/`result` se aceptan y no cambian el resultado) | `{ total, ok, error, avgDurationMs, lastOk, lastError, latest }`; `avgDurationMs` null sin duraciones; `lastOk`/`lastError`/`latest` compactos o null, buscados en los 7 días sin importar el rango | `History summary` |
| `GET /api/schedule/history/export?from&to[&origin\|result]` | cuerpo CSV (no JSON): `Content-Type: text/csv; charset=utf-8`, `Content-Disposition: attachment; filename="historial-ejecuciones_{dia}[_a_{dia}]_{todas\|boton\|automaticas\|con-error}.csv"`, `Cache-Control: no-store`; BOM, encabezado de 12 columnas y una fila por registro filtrado, sin paginar, CRLF al final | — |
| `GET /api/schedule/history/:operationId` | `{ executions: [completo…], count }`, fin descendente (puede haber dos: corte por tiempo y final real) | `History record retrieved` |
| … sin registros | 404 `{ success: false, data: null, errors: ['Execution not found'], summary: 'Not found' }` | `Not found` |
| `GET /api/operations/status` | `data.operations['background-cycle']` = `{ operationId, startedAt, stepProgress, source? }`; `source` es `'manual'` para el botón y `'cron'` para el tick | `Running operations retrieved` |

Reglas de validación: `from` y `to` son ISO 8601 (el panel manda `toISOString()`); `to` debe ser **posterior** a `from` (igual es 400); `origin` ∈ {`manual`, `cron`}, `result` ∈ {`ok`, `error`}; `page` entero de 1 a 1000; `pageSize` entero de 1 a 50; `summary` y `export` exigen `from` y `to`; `operationId` cumple `^[A-Za-z0-9-]{1,64}$` (UUID, `op-1`, `cron-B`). Un parámetro repetido llega como arreglo y da 400.

Contrato con 25-09 verificado leyendo `public/js/panel/api.js` e `historial.js`: `pedirCsv` pide `/api/schedule/history/export?` con `paramsRango` (`from`, `to` y `origin` o `result`), y `paramsHistorial` agrega `page` y `pageSize`; los nombres coinciden con los schemas.

## Cambio deliberado 3 de 3 (D-14)

En `tests/api/schedule-routes.test.js`, prueba `'returns 200 with operationId when triggered with valid API key'`:

- **Antes:** `toHaveBeenCalledWith('background-cycle', expect.any(String))`.
- **Después:** `toHaveBeenCalledWith('background-cycle', expect.any(String), { source: 'manual' })`, sin reformatear el bloque (la línea `expect.any(String)` gana la coma y debajo, con la misma sangría, entra `{ source: 'manual' }`).

Medido: con el feat (`81dd93d`) y la aserción vieja caía **solo** esa prueba (6 de 7; `Received: "background-cycle", "<uuid>", {"source": "manual"}`). Después del cambio (`100bebb`), 7 de 7. Líneas del diff ajenas a la aserción declarada: **0**. Declarado en el cuerpo del commit. Con este, los tres cambios deliberados de D-14 están hechos (1 y 2 los hicieron 25-02 y 25-06).

## Criterios de aceptación medidos

| Criterio | Esperado | Medido |
|---|---|---|
| Verify de la Tarea 1 (`-t "A-0[1-6]\|A-09"` y las 3 suites de schedule) | todo en verde | 14 de 14; 3 suites, 38 de 38 |
| Orden de rutas (`grep -n "router.get("`) | `/history/summary` y `/history/export` antes de `/history/:operationId` | el grep literal imprime solo `router.get(` (líneas 114, 153, 190, 207, 226) porque el archivo pone la ruta en la línea siguiente; con `grep -n -A1`: `'/history/summary'` 191, `'/history/export'` 208, `'/history/:operationId'` 227 |
| `getHistory(24)` fuera de comentarios en `schedule-routes.js` | 1 | 1 |
| `default(` fuera de comentarios en `schedule-schemas.js` | 0 | 0 |
| Verify de la Tarea 2 (5 suites) | todo en verde | 5 de 5, 58 de 58 |
| `grep -c "acquireLock(taskId, operationId, { source: 'manual' })"` | 1 | 1 |
| Líneas ajenas en el diff de `schedule-routes.test.js` | 0 | 0 |
| Líneas que no son comentario en el diff de `operations-routes.js` | 0 | 0 |
| Comparación de la regla 4 | `MISMO-CONJUNTO` | `MISMO-CONJUNTO` (17:51:49Z) |
| Llamadores de `acquireLock` (auditoría de la firma) | los dos con origen | `src/services/CronScheduler.js:69` con `{ source: 'cron' }` y `src/routes/schedule-routes.js:251` con `{ source: 'manual' }` |

## Commits de las tareas

1. **Tarea 1:** `604da82` (test, RED: A-01..A-06 y A-09) y `e17d2e0` (feat, GREEN: schemas y rutas)
2. **Tarea 2:** `6e59536` (test, RED: A-07 y A-08), `81dd93d` (feat, GREEN: origen `'manual'`) y `100bebb` (test, cambio deliberado 3 de 3 de D-14)

## Desviaciones del plan

### Desviación deliberada pedida por el orquestador

**La suite nueva escucha solo en 127.0.0.1.** `tests/api/schedule-history.test.js` levanta la app con `app.listen(0, '127.0.0.1')` en `beforeAll`, pasa ese servidor a `request(server)` y lo cierra en `afterAll`, como C-03 de `tests/services/history-cron.test.js` (`ed8941a`). El plan describía el app de prueba de `schedule-routes.test.js:145-159`, que usa `request(app)`; con ese patrón, en macOS otro proceso atado a 127.0.0.1 en el mismo puerto puede contestar (D-25-01). Las 11 suites existentes, **incluida `tests/api/schedule-routes.test.js` aunque este plan la edita**, siguen con `request(app)`: su arreglo queda diferido a la tarea rápida aparte, por decisión del orquestador.

### Problemas corregidos sobre la marcha

Ninguno en el repo. El único error fue del script de redacción del scratchpad (un `replace` que volvía a tocar el espacio de `[- ]` al armar la expresión de los términos de §2); se corrigió armando la expresión por palabras y se volvió a probar en negativo antes del primer commit.

### Decisiones de detalle que el plan dejaba abiertas

- **Estilo de las rutas:** se conservó el estilo multilínea de `schedule-routes.js` (y de `payment-routes.js` y `po-routes.js`), con la ruta en la línea siguiente a `router.get(`. Por eso el grep literal del criterio de orden no muestra las rutas; el orden se midió con `-A1` y lo fija A-09 de dos formas (comportamiento y `router.stack`).
- **Import de los schemas:** la línea `:24` pasó a una desestructuración multilínea (como la de `AdminEmailSender` en el mismo archivo); `tenants()` vive junto al envoltorio de `sendAdminAlert`, con su JSDoc.
- **Modo sin parámetros:** el bloque es el de siempre dentro de un `if`, con `return res.json(result)` en lugar de `res.json(result)` para no caer al modo con parámetros.
- **Comentario de la llamada:** «D-10 (fase 25): el origen viaja con el candado; OperationManager lo copia al registro.», el mismo texto que 25-06 dejó en `CronScheduler.js`, para que los dos llamadores se lean en pareja.
- **Aserciones de más**, que fijan lo que el plan describe en prosa: A-01 exige exactamente las claves `count` y `executions` y que se llame `getHistory(24)`; A-02 verifica `pageSize` 50 y los campos compactos de h12 y h10; A-03 suma `page` 1001 y `to` igual a `from` (la cota de 1000 y el «≤» del must-have); A-05 verifica `Cache-Control` y que la última columna sea el `operationId`; A-06 suma un id de 65 caracteres; A-07 manda `{ source: 'cron' }` en el cuerpo para fijar T-25-32; A-08 verifica que no haya `[FATAL]`; A-09 agrega registros con ids `summary` y `export` para que una ruta capturada responda distinto aunque no dé 404.

**Impacto total:** ninguna desviación cambia el alcance, las firmas ni la forma de las respuestas que el plan pide.

## Cumplimiento de las puertas TDD

- Tarea 1: RED `604da82` (`test(25-07)`, 13 de 14 en rojo, todos por la falta de rutas y validación) → GREEN `e17d2e0` (`feat(25-07)`, 14 de 14).
- Tarea 2: RED `6e59536` (`test(25-07)`, A-07 en rojo en la aserción de `source`) → GREEN `81dd93d` (`feat(25-07)`, 16 de 16) → `100bebb` (`test(25-07)`, cambio deliberado 3 de 3).
- No hizo falta refactorizar. Las dos pruebas que pasaban en RED (A-01, A-08) fijan comportamiento que el plan no debía cambiar; A-08 se validó por mutación.

## Modelo de amenazas

- **T-25-27:** A-03 (8 casos) y `stripUnknown` (A-01 con `?x=1`).
- **T-25-28:** patrón del `operationId` (A-06: espacio, puntos, 65 caracteres); el id solo se compara contra los registros en memoria.
- **T-25-29:** `Content-Disposition` solo con `csvFileName` sobre fechas ya validadas y listas cerradas (A-05).
- **T-25-30:** la guarda contra fórmulas y el escape RFC 4180 son de `historyToCsv` (25-01, Q-18/Q-20); la ruta no arma celdas.
- **T-25-31 (accept):** los mismos datos que `GET /history` ya exponía, detrás de la licencia.
- **T-25-32:** el origen lo pone el servidor; A-07 manda `{ source: 'cron' }` en el cuerpo y el candado y el registro dicen `'manual'`.

No hay superficie fuera del modelo. Nota: un 400 de validación del detalle repite en `errors` el valor recibido (lo hace el mensaje de Joi en todas las rutas con `validate()`); va como JSON y no es una superficie nueva de esta fase.

## Stubs

Ninguno.

## Siguiente

25-10 y 25-11 pueden consumir las cinco formas de arriba tal cual. Pendiente de Yahir, sin cambios: decidir si D-25-01 (atar a 127.0.0.1 las 11 suites de rutas existentes) va como tarea rápida aparte.

## Self-Check: PASSED

- FOUND: tests/api/schedule-history.test.js, src/routes/schedule-routes.js, src/routes/schemas/schedule-schemas.js, src/routes/operations-routes.js, tests/api/schedule-routes.test.js, .planning/phases/25-panel-de-ejecucion-con-historial-real-de-corridas/25-07-SUMMARY.md
- FOUND: 604da82, e17d2e0, 6e59536, 81dd93d, 100bebb
