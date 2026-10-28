---
phase: 25-panel-de-ejecucion-con-historial-real-de-corridas
plan: 06
subsystem: services
tags: [historial, cron, operation-manager, arranque, always-on, jest, supertest]

requires:
  - phase: 25-02
    provides: "OperationManager.acquireLock(type, id, { source }), addHistory que arma el registro por operationId y nunca lanza, initHistory() idempotente que nunca lanza"
provides:
  - "El tick del cron toma el candado con { source: 'cron' }: el origen aparece en /api/operations/status y en cada registro del historial"
  - "src/index.js llama operationManager.initHistory() una vez, después de validar la licencia y antes de startServer(3030)"
  - "tests/services/history-cron.test.js: C-01..C-06 con el tick real y el OperationManager real"
  - "deferred-items.md: D-25-01, las pruebas de rutas con request(app) pueden recibir la respuesta de otro proceso en macOS"
affects: [25-07, 25-10, 25-11]

tech-stack:
  added: []
  patterns:
    - "Pruebas del tick real: el callback se captura del mock de node-cron y corre contra el OperationManager real; forResponse simulado registra sus pasos con la forma de src/background.js"
    - "App de prueba atada a 127.0.0.1 (app.listen(0, '127.0.0.1') + request(server) + close en finally) para que ningún proceso ajeno conteste la petición"

key-files:
  created:
    - tests/services/history-cron.test.js
    - .planning/phases/25-panel-de-ejecucion-con-historial-real-de-corridas/deferred-items.md
  modified:
    - src/services/CronScheduler.js
    - src/index.js
    - tests/services/cron-scheduler.test.js
    - tests/services/enforcement-wiring.test.js

key-decisions:
  - "25-06: C-03 levanta su app en 127.0.0.1 en lugar de request(app): con app.listen(0) sin host, macOS deja que otro proceso atado a 127.0.0.1 en el mismo puerto conteste (medido: así cayó la I-12 de system-info con un 501)"
  - "25-06: initHistory() va sin try/catch en src/index.js porque ya atrapa todo y nunca lanza; el orden startServer → initScheduler no cambia"

patterns-established:
  - "Al tocar un archivo crítico con el bypass activo: diff medido contra la base (líneas cambiadas y hunks) y grep always-on de las líneas agregadas que no son comentario"

requirements-completed: [REQ-25-01, REQ-25-03, REQ-25-04, REQ-25-05]

duration: 16min
completed: 2026-10-28
---

# Fase 25 Plan 06: el cron declara su origen y el historial se carga al arrancar — Resumen

**El tick del cron toma el candado con `{ source: 'cron' }` y `src/index.js` carga el historial persistido con `operationManager.initHistory()` antes de abrir el puerto; seis casos con el tick real y el `OperationManager` real prueban REQ-1, 3, 4 y 5 del lado automático, incluido que un disco que no deja escribir no cambia el resultado ni deja el candado tomado.**

## Rendimiento

- **Duración:** ~16 min (17:19:13Z a 17:35Z)
- **Tareas:** 2 de 2
- **Archivos:** 2 creados (la suite y `deferred-items.md`), 4 modificados

## Pre-vuelo de hooks (regla 3) y chequeos manuales

`[ "${SAGECONNECT_HOOKS_BYPASS:-0}" = "1" ] && echo BYPASS-ACTIVO || echo BYPASS-AUSENTE` imprimió **`BYPASS-ACTIVO`** (17:19:13Z), antes de cualquier edición. La variable la puso Yahir para la sesión; el agente no la tocó. Con los cinco hooks apagados, sus chequeos se hicieron a mano:

- **Redacción (en lugar de pre-commit-redaction), antes de CADA commit:** un script en el scratchpad de la sesión (fuera del repo) que lee los patrones de los propios archivos en lugar de escribirlos: el grep de HANDOFF.md §1 (convertido a ERE), cada entrada del arreglo `PATTERNS` de `.claude/hooks/pre-commit-redaction.sh` (4) y los términos citados en la línea de la regla de HANDOFF.md §2 (4, incluido el que al hook le falta). Se aplica a `git diff --cached`, a los nombres preparados **y al mensaje del commit**. Trae autopruebas (cada patrón leído debe detectar su propio texto) y un guardia de carpeta y rama. Cada commit iba encadenado con `&&` a su resultado; los 6 de código imprimieron `REDACCION-OK` (el de este resumen también, ver el commit de documentación).
- **Archivos críticos (en lugar de pre-edit-critical):** `src/services/CronScheduler.js` y `src/index.js` se editaron solo con el bypass activo y solo en lo que pide la acción. Medido contra la base `17cfe68`: `CronScheduler.js` tiene **1 hunk y 3 líneas cambiadas** (la quitada, la nueva y su comentario); el bloque replicado del importador, el `finally` y el listener de `lock:timeout` no aparecen en el diff (H-6). Firma auditada: `acquireLock` tiene dos llamadores, `src/services/CronScheduler.js:69` (este, ahora con tres argumentos) y `src/routes/schedule-routes.js:142` (sin cambios, dos argumentos, lo cambia 25-07).
- **Always-on (en lugar de pre-write-always-on):** `git diff 17cfe68 -- src/services/CronScheduler.js src/index.js | grep "^+" | grep -vE '^\+[[:space:]]*(//|/?\*)' | grep -c "setTimeout\|setInterval\|\.on(\|process.exit"` = **0**. No hay temporizadores, listeners, estructuras de módulo ni manejadores de archivo nuevos. `initHistory()` se llama una sola vez al arrancar, es idempotente y su lectura es síncrona. El orden de timeouts de CLAUDE.md §9 no se tocó. En la suite nueva, el listener de `lock:timeout` que registra `initScheduler()` lo quita el `_reset()` del `afterEach`, que también cancela el watchdog del candado; el servidor de C-03 se cierra en un `finally` (`--detectOpenHandles` limpio).
- **Destructivos (en lugar de pre-bash-destructive):** sin `git stash`, `reset --hard`, `clean`, `rm -rf`, `rebase` ni push. No se borró nada fuera del CSV de Jest (que no apareció en ninguna corrida).
- **Protocolo de commit:** la lista positiva `worktree-agent-*` del protocolo no aplica a esta copia (el orquestador fijó la rama `feat/panel-ejecucion`); en su lugar, antes de cada commit se comprobó que la carpeta coincidiera con el centinela `gsd-spawn-toplevel` y que la rama fuera exactamente `feat/panel-ejecucion`.

## Línea base y comparación (regla 4)

| Momento | Hora (UTC) | Comando | Salida |
|---|---|---|---|
| Antes del primer edit | 17:20:44Z | comparación completa | `MISMO-CONJUNTO` (64 suites / 6 rojas / 995 pruebas / 7 rojo / 987 verde / 1 omitida) |
| Cierre, primera corrida | 17:28:06Z | comparación completa | **una línea de más:** `api/system-info.test.js :: GET /api/system/info I-12: /tenants y /health conservan su forma` (65 / 7 / 1001 / 8 / 992 / 1) |
| Diagnóstico | 17:28:44Z | `npx jest tests/api/system-info.test.js --json` | 12 de 12 en verde |
| Diagnóstico 1 | 17:29:26Z | comparación completa con JSON guardado | `MISMO-CONJUNTO` (I-12 verde, 63 ms) |
| Diagnóstico 2 a 6 | 17:29:59Z, 17:30:05Z, 17:30:11Z, 17:30:17Z, 17:30:23Z | comparación completa, hasta la primera diferencia | `MISMO-CONJUNTO` las cinco |
| **Cierre final** (árbol definitivo, después de `ed8941a`) | **17:33:29Z** | comparación completa | **`MISMO-CONJUNTO`** (65 suites / 6 rojas / 1001 pruebas / 7 rojo / 993 verde / 1 omitida) |

1001 − 995 = 6 pruebas nuevas (C-01..C-06). El CSV de `PaymentReconciliation` no apareció en ninguna corrida; `ls sageconnect` sin carpeta y sin carpetas `sageconnect-historial-cron-*` sobrantes.

### Diferencia reportada a Yahir: I-12 respondió 501

La diferencia de 17:28:06Z **no es la cláusula estrecha** de la regla 4 ni ninguna de las dos inestabilidades que el orquestador listó, así que no se trató como inestabilidad sin pruebas: las re-corridas de la tabla fueron de **diagnóstico** y quedan anotadas todas. Lo encontrado:

- **El mensaje real** (leído del JSON de la corrida de 17:28:06Z, que seguía en `$TMPDIR`): `/api/system/tenants` respondió 200 y `/api/system/health` respondió **501** (línea 166). Esa ruta siempre contesta 200 con un objeto fijo; un 501 no puede salir de ella.
- **No la alcanza el plan:** `system-routes.js` solo carga `config`, `ResultEnvelope`, `LicenseValidator` y `BuildInfo`, ninguno de los cinco archivos del plan.
- **Mecanismo demostrado** (experimento en el scratchpad, solo loopback y solo sockets propios): supertest con `request(app)` escucha en `[::]` y pide a `127.0.0.1`; en macOS un `127.0.0.1:P` de otro proceso convive con `[::]:P` y se queda con la conexión. Con un servidor "ajeno" en `127.0.0.1:51734`, el "propio" se ató sin error a `[::]:51734` y `GET http://127.0.0.1:51734/api/system/health` devolvió `501 ajeno`. En esta Mac hay procesos ajenos escuchando en `127.0.0.1` dentro del rango efímero (tres puertos 49xxx según `lsof`).
- **Probablemente** es la misma causa de las inestabilidades que reportaron 25-05 (`operations-routes`) y 25-08 (`po-routes`); no está demostrado para esas dos.

Registrado como **D-25-01** en `deferred-items.md` con las 11 suites que tienen el patrón y el arreglo propuesto (tarea rápida aparte, decisión de Yahir). La única suite que este plan creó con ese patrón, la de C-03, se blindó aquí (ver Desviaciones).

## Casos C (Tarea 1, `tests/services/history-cron.test.js`)

| Caso | Qué prueba | RED (`bbd691b`) | Final |
|---|---|---|---|
| C-01 | REQ-1: `downloadCFDI` (T1) con `timeout of 30000ms exceeded` → `success` false, 3 pasos (`buildProviders`, `downloadCFDI` con su error, `startChildProcess`), `errors` `['downloadCFDI (COPDAT): timeout of 30000ms exceeded']`, `source` cron, `summary` `Completed in …ms` | ✕ (`source` undefined) | ✓ |
| C-02 | REQ-1: 7 pasos sin error → `success` true, 8 pasos todos con `finishedAt`, `errors` [] | ✓ | ✓ |
| C-03 | REQ-3: con `forResponse` detenido dentro del primer paso, `GET /api/operations/status` → `source` cron y `stepProgress` con `buildProviders` abierto; al terminar, `GET /api/schedule/history` → `executions[0].source` cron | ✕ (`source` undefined) | ✓ |
| C-04 | REQ-5: `initHistory` + `renameSync` con `EPERM` → el tick resuelve sin lanzar, candado libre, 1 registro en memoria con `success` true, una línea warn `[HISTORY] write-failed` con `EPERM` | ✓ | ✓ |
| C-05 | REQ-4: `initHistory` + escritura normal → `historial-ejecuciones.json` con `records[0].operationId` del tick y sus 8 pasos | ✓ | ✓ |
| C-06 | Licencia inactiva → `Licencia inactiva`, `success` false, `steps` [], `source` cron, sin `forResponse` ni importador, candado libre | ✕ (`source` undefined) | ✓ |

En RED fallaron exactamente los tres que dependen del origen, los tres en la aserción de `source` (`Expected: "cron"`, `Received: undefined`). C-02, C-04 y C-05 ya pasaban porque fijan comportamiento de 25-02 que este plan no debía cambiar.

## Diff exacto de los archivos críticos

`src/services/CronScheduler.js` (contra `17cfe68`):

```diff
@@ -65,7 +65,8 @@ function initScheduler() {
             let errors = [];
 
             // Safety net: acquire lock before running (noOverlap should prevent concurrent, but belt-and-suspenders)
-            const locked = operationManager.acquireLock('background-cycle', operationId);
+            // D-10 (fase 25): el origen viaja con el candado; OperationManager lo copia al registro.
+            const locked = operationManager.acquireLock('background-cycle', operationId, { source: 'cron' });
             if (!locked) {
                 logGenerator(LOG_FILE, 'warn', `[OVERLAP] background-cycle lock not acquired for ${operationId} -- skipping`);
                 return;
```

`src/index.js` (contra `17cfe68`):

```diff
@@ -1,6 +1,7 @@
 const { startServer } = require('./server');
 const { initScheduler } = require('./services/CronScheduler');
 const { validate } = require('./services/LicenseValidator');
+const operationManager = require('./services/OperationManager');
 
 /**
  * SageConnect Main Entry Point
@@ -20,6 +21,9 @@ const { validate } = require('./services/LicenseValidator');
     }
     console.log('[LICENSE] Valid -- expires ' + (license.expiresAt || 'never'));
 
+    // D-14 (fase 25): el historial se carga de forma explícita al arrancar, nunca al requerir el módulo; initHistory no lanza
+    operationManager.initHistory();
+
     // Start the web server
     startServer(3030);
 
```

## Cambio deliberado 2 de 3 (D-14)

En `tests/services/cron-scheduler.test.js`, prueba `'acquires background-cycle lock before calling forResponse'`:

- **Antes:** `toHaveBeenCalledWith('background-cycle', MOCK_UUID)`.
- **Después:** `toHaveBeenCalledWith('background-cycle', MOCK_UUID, { source: 'cron' })`, sin reformatear el bloque (`MOCK_UUID` pasa a `MOCK_UUID,` y debajo, con la misma sangría, `{ source: 'cron' }`).

Medido: con el cambio del tick y la aserción vieja, esa prueba caía sola (`Received: "background-cycle", "test-uuid-1234", {"source": "cron"}`; 1 de 17). Después del cambio, 17 de 17. Líneas del diff ajenas a la aserción declarada: **0**. Declarado en el cuerpo del commit `b6c755b`.

## Lista de fallas de la Tarea 2

Comando del verify (`enforcement-wiring` + `no-process-exit`):

- **Antes de editar:** las 4 de la línea base.
- **Con `initHistory()` en `src/index.js` y sin la preparación del mock (medido):** 5; se sumaba `index.js startup license validation calls validate({ startup: true }) before startServer and initScheduler`, como predijo el plan.
- **Final (exactamente 4, las de `25-BASELINE-ROJO.txt`):**
  - `CronScheduler license guard proceeds normally when isValid() returns true`
  - `process.exit compliance all scripts in src/scripts/ have require.main === module guard`
  - `process.exit compliance index.js has zero process.exit calls`
  - `process.exit compliance no process.exit in src/ files except config.js and files with require.main guards`

La de `enforcement-wiring` cae por el mismo motivo de siempre: `expect(mockStartChildProcess).toHaveBeenCalled()` con 0 llamadas, porque el mock de esa suite no trae `startStep` (la aserción quedó 2 líneas más abajo por las 2 líneas de la preparación). H-10 se cumple: ninguna prueba nueva en rojo y ninguna de la línea base pasó a verde.

## Criterios de aceptación medidos

| Criterio | Esperado | Medido |
|---|---|---|
| Verify de la Tarea 1 (4 suites) | todas en verde | 4 de 4, 56 de 56 |
| Líneas cambiadas en `CronScheduler.js` | 3 | 3 (1 hunk) |
| `grep -c` de la llamada con `{ source: 'cron' }` | 1 | 1 |
| Líneas ajenas en el diff de `cron-scheduler.test.js` | 0 | 0 |
| Verify de la Tarea 2 | 4 líneas de la línea base | 4, las mismas |
| `process.exit` fuera de comentarios en `src/index.js` / en `b0b40e7` | 1 / 1 | 1 / 1 |
| `initHistory()` antes de `startServer(3030)` | sí | línea 25 contra 28 (`initScheduler` en 31) |
| Líneas ajenas en el diff de `enforcement-wiring.test.js` | 0 | 0 |
| Comparación de la regla 4 | `MISMO-CONJUNTO` | `MISMO-CONJUNTO` (17:33:29Z, árbol definitivo) |
| Revisión always-on de la verificación | 0 | 0 |

## Commits de las tareas

1. **Tarea 1:** `bbd691b` (test, RED), `cf14bf4` (feat, GREEN), `b6c755b` (test, cambio deliberado 2 de 3) y `ed8941a` (test, C-03 atado a 127.0.0.1)
2. **Tarea 2:** `0ceed0d` (feat, `src/index.js`) y `3761028` (test, preparación del mock)

## Desviaciones del plan

### Problemas corregidos sobre la marcha

**1. [Regla 1 - Bug] C-03 podía recibir la respuesta de otro proceso**
- **Encontrado en:** la comparación de cierre (la I-12 de `system-info` cayó con un 501; ver «Diferencia reportada a Yahir»).
- **Problema:** C-03, como estaba escrita (`request(app)`), repetía el patrón que en macOS deja que un proceso ajeno atado a `127.0.0.1` conteste la petición. Era una prueba inestable nueva escrita por este plan.
- **Arreglo:** la app de prueba se levanta con `app.listen(0, '127.0.0.1')` y se pasa a `request(server)`; el servidor se cierra en un `finally` y el tick siempre termina, aunque falle una aserción. Las aserciones no cambiaron (son las que fallaron en RED); 6 de 6 y `--detectOpenHandles` limpio. Sigue siendo supertest sobre las dos rutas, como pide la acción.
- **Archivo:** `tests/services/history-cron.test.js`
- **Commit:** `ed8941a`

### Decisiones de detalle que el plan dejaba abiertas

- **C-03 detiene `forResponse` dentro del primer paso** (después de `startStep('buildProviders')`), no antes: así `/status` muestra un ciclo real en curso, con `source` y un paso abierto.
- **C-01, C-04, C-05 y C-06 llevan aserciones de más** que fijan lo que el plan describe en prosa: el `operationId` del tick (con `crypto.randomUUID` espiado), que el candado queda libre, que el importador corrió una vez (C-01), que un error de disco no cambia `success` (C-04, T-25-24) y los 8 pasos en el archivo (C-05).
- **Sin `config.database` en el mock:** nada de lo que carga la suite lo lee (`background` está simulado).

**Impacto total:** ninguna desviación cambia el alcance, las firmas ni los archivos de `src/`.

## Cumplimiento de las puertas TDD

Tarea 1: RED `bbd691b` (`test(25-06)`) → GREEN `cf14bf4` (`feat(25-06)`). No hizo falta refactorizar. La Tarea 2 no es TDD.

## Modelo de amenazas

- **T-25-23 (arranque):** `initHistory()` sin `try/catch` y sin `process.exit` nuevo (1 y 1 contra `b0b40e7`); su «nunca lanza» está probado en 25-02 (H-11).
- **T-25-24 (tick y disco):** C-04: el tick resuelve, el candado queda libre y `success` no cambia; el orden `releaseLock` → `addHistory` del `finally` no está en el diff.
- **T-25-25 (origen):** el origen lo pone el código del tick (`CronScheduler.js:69`); C-01, C-03 y C-06.
- **T-25-26 (bloque replicado):** fuera del diff; las suites de paridad (`timeout-logging`, `CronScheduler.timeout-listener`) pasan sin cambios.

No hay superficie nueva fuera del modelo: ni rutas, ni lecturas de archivo además de la de `initHistory()` ya modelada.

## Stubs

Ninguno.

## Siguiente

25-07 pasa `{ source: 'manual' }` en `src/routes/schedule-routes.js:142` (el otro llamador de `acquireLock`) y hace el cambio deliberado 3 de 3 de D-14. Para Yahir: decidir si D-25-01 (atar las apps de prueba a `127.0.0.1` en las 11 suites de rutas) va como tarea rápida aparte.

## Self-Check: PASSED

- FOUND: tests/services/history-cron.test.js, src/services/CronScheduler.js, src/index.js, tests/services/cron-scheduler.test.js, tests/services/enforcement-wiring.test.js, .planning/phases/25-panel-de-ejecucion-con-historial-real-de-corridas/deferred-items.md
- FOUND: bbd691b, cf14bf4, b6c755b, 0ceed0d, 3761028, ed8941a
