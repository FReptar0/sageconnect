---
phase: 25-panel-de-ejecucion-con-historial-real-de-corridas
plan: 02
subsystem: services
tags: [historial, operation-manager, persistencia, always-on, jest]

requires:
  - phase: 25-01
    provides: "HistoryQuery.js (RETENTION_MS, MAX_HISTORY_RECORDS, replaceTenantIds, stepErrorText, historyToCsv) y el conjunto fijo de tests/helpers/historial-fixture.js"
provides:
  - "src/utils/HistoryStore.js: enrichHistoryRecord, pruneHistory, capHistory, loadHistoryFile (nunca lanza), saveHistoryFile (atómica, deja propagar)"
  - "OperationManager: acquireLock(operationType, operationId, options) con source, fotos de pasos por operationId (tope 4), addHistory que nunca lanza, initHistory()"
  - "Archivo <LOG_PATH>/historial-ejecuciones.json: { version: 1, savedAt, records }, 7 días, tope 2,000"
affects: [25-06, 25-07, 25-10, 25-11]

tech-stack:
  added: []
  patterns:
    - "Registro armado dentro de OperationManager por operationId (slot vivo o foto al soltar), sin tocar a los llamadores"
    - "Persistencia activada solo por initHistory() explícito: el módulo no lee disco al cargarse"
    - "Error de disco atrapado en addHistory: warn y el registro sigue en memoria; la siguiente escritura buena repara el archivo"

key-files:
  created:
    - src/utils/HistoryStore.js
    - tests/utils/HistoryStore.test.js
    - tests/services/operation-history.test.js
  modified:
    - src/services/OperationManager.js
    - tests/services/operation-manager.test.js

key-decisions:
  - "25-02: el origen solo se guarda si es 'manual' o 'cron'; los registros cuyo errors es exactamente ['Timeout'] o ['ManualForceRelease'] quedan sin source aunque el candado lo tuviera (D-10)"
  - "25-02: las fotos de pasos viven en un Map de instancia con tope 4 (la más vieja sale al agregar) y _reset() las limpia; no hay estructura de módulo nueva"
  - "25-02: initHistory() mezcla lo cargado con lo que ya había en memoria y reescribe el archivo solo si la poda descartó algo"

patterns-established:
  - "Saneo H-7 en la escritura: todo texto de error guardado pasa por replaceTenantIds antes de recortarse a 500 caracteres"

requirements-completed: [REQ-25-01, REQ-25-03, REQ-25-04, REQ-25-05]

duration: 9min
completed: 2026-10-28
---

# Fase 25 Plan 02: historial que dice la verdad y sobrevive reinicios — Resumen

**`OperationManager` arma cada registro con los pasos de su `operationId`, marca `success: false` si un paso falló, escribe «paso (base): motivo» sin ids de empresa, guarda el origen del candado y, después de `initHistory()`, persiste 7 días (tope de 2,000) en `<LOG_PATH>/historial-ejecuciones.json` con escritura atómica y sin lanzar nunca.**

## Rendimiento

- **Duración:** ~9 min (16:09:30Z a 16:18Z)
- **Tareas:** 3 de 3
- **Archivos:** 3 creados, 2 modificados

## Pre-vuelo de hooks (regla 3)

`[ "${SAGECONNECT_HOOKS_BYPASS:-0}" = "1" ] && echo BYPASS-ACTIVO || echo BYPASS-AUSENTE` imprimió **`BYPASS-ACTIVO`** (16:09:30Z). La variable la puso Yahir para la sesión; el agente no la tocó. Con los cinco hooks apagados, sus chequeos se hicieron a mano:

- **Redacción (en lugar de pre-commit-redaction), antes de CADA commit:** un script en el scratchpad de la sesión (fuera del repo) que lee los patrones de los propios archivos en lugar de escribirlos: el patrón del grep de HANDOFF.md §1, cada entrada del arreglo `PATTERNS` de `.claude/hooks/pre-commit-redaction.sh` y los 6 términos citados en la línea de la regla de HANDOFF.md §2, aplicados a `git diff --cached` y a los nombres preparados. El commit iba encadenado con `&&` al resultado. Los 5 commits de código y el de este resumen imprimieron `REDACCION-OK`.
- **Archivo crítico (en lugar de pre-edit-critical):** `src/services/OperationManager.js` se editó solo con el bypass activo y solo en lo que pide la acción. Firma de `acquireLock` con tercer parámetro opcional; llamadores auditados sin cambios (`src/routes/schedule-routes.js:142` y `src/services/CronScheduler.js:68`, ambos con dos argumentos). `releaseLock` sigue con un argumento. La foto de `_fireTimeout` y su `emit` no cambiaron (H-20).
- **Always-on (en lugar de pre-write-always-on):** `grep -v '^\s*\*\|^\s*//' src/services/OperationManager.js | grep -c "setTimeout(\|setInterval(\|addListener(\|new EventEmitter"` = **1**, igual que en `b0b40e7` (el `setTimeout` de siempre en `acquireLock`). Historia de limpieza de lo que crece: `this.history` (tope 2,000 por `capHistory`/`pruneHistory` en cada `addHistory`) y `this._releasedSteps` (Map de instancia, tope 4, la más vieja sale en `_rememberSteps`); las dos, más `_historyFile` y `_historyActive`, las limpia `_reset()` sin leer disco. `HistoryStore.js` no tiene estado de módulo, temporizadores ni listeners (grep = 0). No hay manejadores de archivo abiertos: la escritura es `writeFileSync` + `renameSync` síncronos dentro de `writeSentinelAtomically`.
- **Destructivos (en lugar de pre-bash-destructive):** sin `git stash`, `reset --hard`, `clean`, `rm -rf` ni push. La única eliminación fuera de los archivos de Jest fue un `rmdir` de una carpeta temporal vacía propia (ver Desviaciones).

## Línea base y comparación (regla 4)

| Momento | Hora (UTC) | Totales (suites / rojo / pruebas / rojo / verde / omitidas) | Salida |
|---|---|---|---|
| Antes del primer edit | 16:09:49Z | 59 / 6 / 902 / 7 / 894 / 1 | `MISMO-CONJUNTO` |
| Al cerrar (Tarea 3) | 16:14:31Z | 61 / 6 / 947 / 7 / 939 / 1 | `MISMO-CONJUNTO` |

947 − 902 = 45 pruebas nuevas (25 de `HistoryStore.test.js` y 20 de `operation-history.test.js`). No hubo re-corridas ni apareció la línea inestable de `operations-routes`/`schedule-trigger-import`. El CSV de `PaymentReconciliation` se borró después de cada corrida y `ls sageconnect` quedó vacío.

## Casos S (Tarea 1, `tests/utils/HistoryStore.test.js`)

| Caso | Qué prueba | Resultado |
|---|---|---|
| S-01 | Sin pasos: copia nueva idéntica, sin `steps` ni `source` (S-01b: lo que no es objeto vuelve igual) | ✓ |
| S-02 | Paso con error → `success` false, 3 pasos con sus 5 claves, `errors` `['downloadCFDI (COPDAT): timeout of 30000ms exceeded']`, `source` cron, copia independiente | ✓ |
| S-03 | Error original idéntico al del importador → una sola entrada `startChildProcess: …` | ✓ |
| S-04 | `['Timeout']` y `['ManualForceRelease']` → pasos, `success` false, sin `source` (S-04b: con otro error sí lleva origen; S-04c: origen desconocido no se copia) | ✓ |
| S-05 | Empresa desconocida → `downloadCFDI: …` sin paréntesis ni id | ✓ |
| S-06 | Recorte a 500 en `errors` y `steps[].error` | ✓ |
| S-07 | `source` propio del registro se conserva | ✓ |
| S-08 | `pruneHistory`: fuera inválidos, viejos y `null`; 2,000 más recientes por llegada (S-08b: `capHistory` solo tope) | ✓ |
| S-09 | Guardar y leer → `loaded`; `missing`; no JSON → `unreadable`; sin `records` o `null` → `unreadable`; > 32 MiB → `too-large` sin `readFileSync`; `statSync` que lanza → `unreadable`; nunca lanza | ✓ |
| S-10 | Poda de más de 7 días al leer, `dropped` 1 | ✓ |
| S-11 | `saveHistoryFile` deja propagar el `EPERM` de `renameSync` | ✓ |
| S-12 | Archivo `{ version: 1, savedAt, records }` y sin `.tmp` sobrante | ✓ |
| S-13 | Con el conjunto fijo: `steps[0].error`, `errors` y `failedReason` con `tenant=COPDAT`, sin el id; el CSV tampoco lo trae y contiene `tenant=COPDAT`; sin pasos, `errors` saneado; `steps[].tenant` conserva el id | ✓ |

## Casos H (Tarea 2, `tests/services/operation-history.test.js`)

| Caso | Qué prueba | Resultado |
|---|---|---|
| H-01 | REQ-1: `downloadCFDI` con error → `success` false, 3 pasos, motivo con COPDAT, `source` cron | ✓ |
| H-02 | REQ-1: 7 pasos + importador sin error → `success` true, 8 pasos terminados | ✓ |
| H-03 | `addHistory` antes de `releaseLock` → mismo armado, `source` manual | ✓ |
| H-04 | Slot reciclado: el registro de A lleva los pasos de A, no los de B | ✓ |
| H-05 | Tiempo agotado con temporizadores falsos: pasos de la foto, sin `source` | ✓ |
| H-06 | Liberación forzada: pasos, sin `source` | ✓ |
| H-07 | Licencia inactiva: `steps` [] y `source` cron | ✓ |
| H-08 | Seis operaciones → solo 4 fotos (`op-3`..`op-6`); la primera queda sin `steps` | ✓ |
| H-09 | REQ-4: instancia nueva (`isolateModules`) + `initHistory` lee los 3 con pasos y origen | ✓ |
| H-10 | REQ-4: el de 8 días no vuelve y sale del archivo | ✓ |
| H-11 | Archivo ilegible → no lanza, vacío, warn `[HISTORY] load-failed` | ✓ |
| H-12 | Sin archivo → una línea info con la ruta; `initHistory` dos veces no duplica | ✓ |
| H-13 | REQ-5: `renameSync` con `EPERM` → no lanza, registro en memoria, candado libre, warn `[HISTORY] write-failed` con el código | ✓ |
| H-14 | 2,001 registros → 2,000 en memoria y en el archivo; `t-0` se fue | ✓ |
| H-15 | Sin `initHistory` no se crea el archivo | ✓ |
| H-16 | Dos argumentos o `source` desconocido → sin `source`; slot de dos argumentos con las mismas 3 claves de hoy | ✓ |
| H-17 | REQ-3: `source` manual en `getRunningOperations`, serializable | ✓ |
| H-18 | `_reset()` limpia fotos, ruta y bandera sin `existsSync`; luego no escribe | ✓ |
| H-19 | Armado que lanza → registro original y warn `[HISTORY]` con el `operationId` | ✓ |
| H-20 | La foto de `lock:timeout` conserva exactamente sus 5 claves | ✓ |

En RED fallaron 17; H-15, H-16 y H-20 ya pasaban porque fijan comportamiento actual que no debía cambiar.

## Firmas finales

- `acquireLock(operationType, operationId, options)` → `boolean`; `options` opcional, `{ source: 'manual' | 'cron' }`. Cualquier otro valor no agrega la propiedad.
- `addHistory(record)` → `void`, nunca lanza. Líneas warn posibles: `[HISTORY] enrich-failed`, `[HISTORY] write-failed path=… err=…; el registro queda en memoria`, `[HISTORY] add-failed`.
- `initHistory()` → `void`, sin parámetros, idempotente, nunca lanza. Líneas: info `[HISTORY] load path=… registros=N descartados=M`, info `[HISTORY] load path=… sin archivo previo; historial vacío`, warn `[HISTORY] load-failed path=… motivo=ilegible|demasiado-grande; historial vacío`, warn `[HISTORY] LOG_PATH sin configurar: historial solo en memoria`.
- Archivo: `path.join(config.paths.logs, 'historial-ejecuciones.json')`, contenido `{ version: 1, savedAt, records }`.
- `getHistory(hours)` sin cambios (orden de llegada).

## Cambio deliberado 1 de 3 (D-14)

En `tests/services/operation-manager.test.js`:

- Antes: `'ring buffer evicts oldest entry after 101 pushes (max 100)'`, 101 `addHistory`, `toHaveLength(100)`, primero `'t-1'`, último `'t-100'`.
- Ahora: `'history keeps the newest 2000 entries after 2001 pushes (hard cap, D-12)'`, 2,001 `addHistory`, `toHaveLength(2000)`, primero `'t-1'`, último `'t-2000'`.
- Cabecera: «Bounded execution history (7 días después de initHistory(), tope de 2,000)».
- Preparación (no es aserción): `logGenerator: jest.fn()` en el mock de `LogGenerator`.

Verificación: `-t "^OperationManager - "` da 28 en verde y 4 omitidas; `max 100|101 pushes` = 0; `2001 pushes` = 1; `git diff --stat` = 1 archivo; comparación de aserciones contra `b0b40e7` = `MISMAS-ASERCIONES`. Declarado en el cuerpo del commit `a7bdda6`.

## Commits de las tareas

1. **Tarea 1: HistoryStore** - `6824591` (test, RED) y `bb01b4c` (feat, GREEN)
2. **Tarea 2: OperationManager** - `c0d7827` (test, RED) y `8516283` (feat, GREEN)
3. **Tarea 3: cambio deliberado 1 de 3** - `a7bdda6` (test)

## Desviaciones del plan

### Decisiones de detalle que el plan dejaba abiertas

- **H-14 sin 2,001 escrituras completas:** con `initHistory` activo cada `addHistory` reescribe el arreglo entero; 2,001 escrituras de un archivo creciente pasaban de 1 GB de E/S en la prueba. La prueba mete 2,000 registros antes de `initHistory()` (solo memoria), activa el historial y agrega el 2,001 con una sola escritura. Comprueba lo mismo: 2,000 en memoria y en el archivo, sin el primero.
- **H-19 con `jest.isolateModules` + `jest.doMock` en lugar de `spyOn`:** `OperationManager` desestructura las funciones de `HistoryStore` al cargarse, como pide la acción, así que un `spyOn` sobre el módulo no lo alcanzaría. La prueba carga una instancia aislada con un `enrichHistoryRecord` que lanza; el resto de `HistoryStore` es el real.
- **`companyOf` no se importa en `HistoryStore.js`:** `stepErrorText` ya resuelve la base; importarlo sin usarlo sería código muerto.
- **`loadHistoryFile` también trata como `unreadable` un JSON válido que no es objeto** (`null`), y `addHistory` tiene un `catch` externo con warn `[HISTORY] add-failed` para cumplir «nunca lanza» aunque falle la poda.
- **Pruebas adicionales:** S-01b, S-04b, S-04c, S-08b, S-09b..S-09f y una de constantes y `truncateText`.

### Problemas corregidos sobre la marcha

**1. [Regla 3 - Bloqueo] Carpeta temporal vacía de la corrida RED**
- **Encontrado en:** comparación final.
- **Problema:** en la corrida RED de la Tarea 1 la suite falló al cargarse (el módulo no existía), así que su `afterAll` no corrió y quedó `sageconnect-historystore-<pid>` vacía bajo `os.tmpdir()`. Las corridas en verde sí la borran.
- **Arreglo:** `rmdir` de esa carpeta vacía (fuera del repo); después no quedó ninguna.

**Impacto total:** ninguna desviación cambia la API pedida ni el alcance.

## Cumplimiento de las puertas TDD

Tareas 1 y 2: RED → GREEN (`6824591` → `bb01b4c`, `c0d7827` → `8516283`). No hizo falta refactorizar. La Tarea 3 no es TDD.

## Modelo de amenazas

T-25-05 (ruta fija, `initHistory` sin parámetros), T-25-06 (H-08, H-14, S-06), T-25-07 (H-13, H-19), T-25-08 (S-09, H-11), T-25-09 (H-16, H-17) y T-25-10 (S-05, S-13, H-01) están mitigadas y probadas. No hay superficie nueva fuera del modelo.

## Stubs

Ninguno.

## Siguiente

25-06 debe pasar `{ source }` en `schedule-routes.js:142` y `CronScheduler.js:68` y llamar `operationManager.initHistory()` al arrancar; 25-07 lee `getHistory()` y `getRunningOperations()` con los campos nuevos.

## Self-Check: PASSED

- FOUND: src/utils/HistoryStore.js, tests/utils/HistoryStore.test.js, tests/services/operation-history.test.js, src/services/OperationManager.js, tests/services/operation-manager.test.js
- FOUND: 6824591, bb01b4c, c0d7827, 8516283, a7bdda6
