---
phase: 25-panel-de-ejecucion-con-historial-real-de-corridas
plan: 12
subsystem: docs
tags: [panel, historial, guia-de-operacion, compuerta-final, linea-base, prueba-de-humo, redaccion, revision-visual]

requires:
  - phase: 25-06
    provides: "origen 'cron' en el tick, carga del historial al arrancar y pruebas del tick con el OperationManager real"
  - phase: 25-07
    provides: "API del historial (rango, resumen, CSV con BOM, detalle) y origen 'manual' en el disparo"
  - phase: 25-11
    provides: "panel completo: 14 escenarios de prueba de humo y página de 79,632 bytes"
provides:
  - "docs/OPERATIONS.md: sección «Execution panel and run history» para operadores (+60 líneas, commit c8d5be0)"
  - "Compuerta final local con evidencia por criterio del SPEC: 13 de 14 pasan en la Mac y el de zcl-rds-test queda para 25-13"
  - "Revisión visual de Yahir sobre 20 estados de la vista previa: aprobada, sin ajustes"
  - "Revisiones manuales que faltaban (teclado, pausa con la pestaña oculta, ventana angosta y movimiento reducido) agregadas como puntos 11 a 13 de la Tarea 4 de 25-13"
  - "D-25-01 con una instancia más (prueba SSE de operations-routes) y el alcance del arreglo precisado"
affects: [25-13]

tech-stack:
  added: []
  patterns:
    - "Falla de una prueba HTTP que levanta su servidor sin host: confirmación al estilo de D-25-01 (suite sola y comparación completa otra vez), cada corrida con hora y salida"

key-files:
  created:
    - .planning/phases/25-panel-de-ejecucion-con-historial-real-de-corridas/25-12-SUMMARY.md
  modified:
    - docs/OPERATIONS.md
    - .planning/phases/25-panel-de-ejecucion-con-historial-real-de-corridas/deferred-items.md
    - .planning/phases/25-panel-de-ejecucion-con-historial-real-de-corridas/25-13-PLAN.md

key-decisions:
  - "25-12: criterio 12 (npm test) cerrado con la confirmación al estilo de D-25-01, decisión técnica del orquestador (opción a): operations-routes sola 8 de 8 y la comparación completa otra vez MISMO-CONJUNTO; la prueba SSE que agotó sus 5 s queda en D-25-01 como evidencia, sin cambiar su recomendación"
  - "25-12: Yahir aprobó visualmente 20 estados de la vista previa («yo veo todo ok, al menos visualemnte como es que se ve»); sin ajustes ni huecos"
  - "25-12: teclado, pausa con la pestaña oculta (D-19) y ventana angosta con movimiento reducido (opcional) pasan a la Tarea 4 de 25-13 como puntos 11 a 13; abrir el CSV en Excel ya era su punto 9"

patterns-established:
  - "Revisión visual por galería: un lanzador fuera del repo levanta un estado por puerto con la vista previa de la fase y Chrome sin ventana captura cada uno; nada se commitea"

requirements-completed: [REQ-25-01, REQ-25-02, REQ-25-03, REQ-25-04, REQ-25-05, REQ-25-06, REQ-25-07, REQ-25-08, REQ-25-09, REQ-25-10, REQ-25-11, REQ-25-12]

duration: 50min
completed: 2026-10-28
---

# Fase 25 Plan 12: guía de operación, compuerta final local y revisión visual — Resumen

**Los operadores ya tienen en `docs/OPERATIONS.md` dónde vive el historial, cuánto guarda, qué pasa si se daña y el cambio de significado de `success`. La compuerta final en la Mac da evidencia de 13 de los 14 criterios del SPEC; el de zcl-rds-test queda para 25-13. El criterio 12 (`npm test`) pasó con una re-corrida documentada al estilo de D-25-01. Yahir revisó 20 estados de la vista previa y los aprobó visualmente. Lo que no se ve en una captura (teclado, pausa con la pestaña oculta, ventana angosta y movimiento reducido) pasa a la prueba en zcl-rds-test.**

`requirements-completed` copia los 12 requisitos del plan, como pide la plantilla: aquí tienen su evidencia local. Las partes que solo se ven con el servicio real (REQ-25-03, -04, -06, -07, -08, -10, -11 y -12, los de 25-13) siguen pendientes, y la fase no se cierra sin ellas. REQUIREMENTS.md no tiene entradas de la fase 25; no se marcó nada ahí.

## Rendimiento

- **Duración:** ~50 min (19:07:45Z a ~19:58Z), incluida la revisión visual de Yahir.
- **Tareas:** 3 de 3 (la 3 con la respuesta de Yahir).
- **Archivos:** 1 modificado en el repo (`docs/OPERATIONS.md`, +60, nada quitado). En planeación: este resumen y `deferred-items.md`, más `25-13-PLAN.md` en un commit aparte.

## Pre-vuelo y chequeos manuales

- `SAGECONNECT_HOOKS_BYPASS=1` estaba puesta para la sesión con el OK de Yahir; ningún agente la tocó. Con ella los cinco hooks están apagados y sus chequeos se hicieron a mano.
- **Redacción, antes de CADA commit:** el script del scratchpad de la sesión (fuera del repo), que lee en el momento sus patrones de las fuentes sin escribirlos: el grep de HANDOFF.md §1, las 4 entradas de `PATTERNS` de `.claude/hooks/pre-commit-redaction.sh` y los 6 elementos de la línea de la regla de HANDOFF.md §2 (11 patrones). Revisa el diff preparado completo (agregadas, quitadas y contexto), los nombres preparados y el mensaje, más caracteres invisibles en las líneas agregadas y en el mensaje. Tiene guardias de carpeta, centinela y rama, y autopruebas positiva y negativa en cada corrida. En la Tarea 1 se probó además en negativo en un repo desechable. Cada commit se encadenó con `&&` a `REDACCION-OK (11 patrones, …)`: `c8d5be0`, el de este resumen, el de 25-13 y el de estado.
- **Sin cambios de código:** `git diff --stat 1312ca3 HEAD` da solo `docs/OPERATIONS.md` (60 inserciones). Sobre `src`, `public`, `tests`, `scripts`, `package.json`, `package-lock.json`, `.github`, `.claude`, `CLAUDE.md` y `HANDOFF.md`: vacío.
- **Destructivos:** sin `git stash`, `reset --hard`, `clean`, `checkout -- .`, `rebase`, `rm -rf` ni push. Solo se borró el CSV de `PaymentReconciliation` después de las corridas completas de Jest (regla 4).
- **Puertos:** la prueba de humo usa servidores efímeros en 127.0.0.1 y los cierra. Las 20 vistas previas de la revisión (4555–4574) las levantó y las cerró el orquestador; `tests/helpers/panel-preview.js` escucha solo en `127.0.0.1` (línea 305). `lsof -nP -iTCP:4555-4580 -sTCP:LISTEN` a las 19:50:02Z: sin salida (salida 1).
- Sin red, sin repositorio dist, sin servidores y sin `.env`. Los dos archivos sin seguimiento que ya estaban (`.gitkeep` de la fase y `node_modules`) no se tocaron.

## Tarea 1: guía de operación (commit `c8d5be0`)

- Sección «Execution panel and run history» en `docs/OPERATIONS.md`, en inglés como el resto del archivo: +60 líneas, nada quitado.
- Trae:
  - el panel en `/ejecucion.html` (y `/` lo abre);
  - `<LOG_PATH>/historial-ejecuciones.json`: 7 días, tope de 2,000 registros y por qué sobrevive reinicios y despliegues;
  - las líneas `[HISTORY]` de `OperationManager.log` (archivo dañado o de más de 32 MiB, escritura fallida) y cómo empezar el historial de nuevo con el servicio detenido;
  - la nota de que un ciclo cortado por un reinicio no queda registrado;
  - el cambio de significado de `success` (también lo ve `/schedule.html`), y `source` y los pasos de cada registro;
  - los endpoints del historial y `GET /api/system/info`.
- Criterios de aceptación: `grep -c "historial-ejecuciones.json"` = 1, `grep -c "\[HISTORY\]"` = 6 y `grep -c "/api/system/info"` = 2 (los tres ≥ 1). Redacción del commit: `REDACCION-OK (11 patrones, 1 archivos, rama feat/panel-ejecucion)`. Sin rutas de servidores ni nombres de clientes; vocabulario neutral (HANDOFF §2).

## Tarea 2: compuerta final local

**Resultado: PASA.** Todos los chequeos dan lo que describe el plan. El único punto que quedó abierto en la primera pasada fue el criterio 12, y pasó con una re-corrida documentada (ver «La línea de más del cierre»). Árbol revisado: `HEAD` `c8d5be0` (rama `feat/panel-ejecucion`), base del diff de la fase `b0b40e7`. Horas en UTC del 2026-10-28.

### Criterio por criterio del SPEC (25-SPEC.md «Acceptance Criteria», 14)

| # | Criterio | Comando (ver lista abajo) | Resultado |
|---|---|---|---|
| 1 | `downloadCFDI` falla → `success: false`, paso, empresa y motivo; sin fallas → `success: true` con 8 pasos | C1 | 4 de 4 en verde: H-01, H-02 (OperationManager) y C-01, C-02 (tick real del cron) — **PASA** |
| 2 | El panel muestra 1 correcto, 1 con error y 5 «No corrió» | C2 + prueba de humo | 2 de 2 en verde (P-01: «1 correcto, 1 con error, 5 No corrió y el importador correcto»; Q-01: «2 de 8», paso, empresa y motivo); humo `error` PASA, con su mínimo de 5 «No corrió» y el texto «2 de 8 correctos · 1 con error · 5 no corrieron» — **PASA** |
| 3 | Origen `manual` por el endpoint y `cron` en el tick, visible en `/api/operations/status` y en `/api/schedule/history` | C3 | 3 de 3: A-07 (disparo por el endpoint), C-03 (tick), H-17 — **PASA** |
| 4 | Sobrevive un reinicio simulado, descarta más de 7 días, arranca sin lanzar con un archivo ilegible | C4 | 11 de 11: H-09, H-10, H-11, C-05, S-09 (6 casos), S-10 — **PASA** |
| 5 | Con la escritura fallando: el ciclo termina, el candado se libera y queda una línea de aviso | C5 | 3 de 3: H-13 (OperationManager), A-08 (disparo manual), C-04 (tick) — **PASA** |
| 6 | Datos del servicio con versión, build, servidor, entorno y empresas, sin secretos; sandbox → pruebas | C6 | 12 de 12 (I-01 los siete campos, I-03 sandbox → `pruebas`, I-05 sin valores secretos) — **PASA** |
| 7 | `GET /` redirige a `/ejecucion.html` y `GET /schedule.html` responde 200 | C7 | 3 de 3 (P-01, P-02, P-03) — **PASA** |
| 8 | Función de resumen: conteos y promedio, corte del día en hora de México | C8 | 3 de 3 (Q-13, Q-13b, A-04) — **PASA** |
| 9 | 25 registros: filtros, páginas y CSV con las filas esperadas | C9 | 9 de 9 (Q-05, Q-06, Q-07, Q-08, Q-10, Q-17, Q-18, A-02, A-05) — **PASA** |
| 10 | `2026-10-27T05:30:00Z` → 26/10 23:30 y cuenta en «Ayer» | C10 | 3 de 3 (F-01, F-01b, R-03) — **PASA** |
| 11 | Ninguna petición a otro dominio; archivos propios ≤ 90 KB | humo + comando de peso | 14 de 14 escenarios, todas las peticiones a `http://127.0.0.1:<puerto>`; TOTAL 79,632 bytes (salida 0) — **PASA** |
| 12 | `npm test`: las mismas 7 fallas previas y ninguna nueva | comparación de la regla 4 | Al empezar (19:07:53Z, árbol `1312ca3`): `MISMO-CONJUNTO`. Cierre (19:10:08Z, árbol `c8d5be0`): una línea de más, la prueba SSE de `operations-routes` con tiempo agotado. Confirmación al estilo de D-25-01 (decisión del orquestador): suite sola 8 de 8 (19:19:42Z) y comparación completa `MISMO-CONJUNTO` (19:19:50Z-19:19:56Z) — **PASA** |
| 13 | zcl-rds-test: botón ≤ 4 s, origen de una del botón y una automática, historial tras reiniciar el servicio, avisos al terminar | — | **pendiente de 25-13** (chequeo 7) |
| 14 | Grep de redacción de HANDOFF §1 y §2 limpio en todo lo nuevo o modificado | chequeo 6 | 11 patrones, 0 coincidencias en 16,297 líneas del diff y 90 nombres — **PASA** |

Comandos dirigidos (19:15:08Z a 19:15:14Z, todos con salida 0):

- C1: `npx jest tests/services/operation-history.test.js tests/services/history-cron.test.js -t "H-01 |H-02 |C-01 |C-02 "` → `Tests: 22 skipped, 4 passed, 26 total`
- C2: `npx jest tests/panel/pasos.test.js tests/utils/HistoryQuery.test.js -t "P-01 |Q-01:"` → `Tests: 36 skipped, 2 passed, 38 total`
- C3: `npx jest tests/api/schedule-history.test.js tests/services/history-cron.test.js tests/services/operation-history.test.js -t "A-07 |C-03 |H-17 "` → `Tests: 39 skipped, 3 passed, 42 total`
- C4: `npx jest tests/services/operation-history.test.js tests/services/history-cron.test.js tests/utils/HistoryStore.test.js -t "H-09 |H-10 |H-11 |C-05 |S-09|S-10"` → `Tests: 40 skipped, 11 passed, 51 total`
- C5: `npx jest tests/services/operation-history.test.js tests/api/schedule-history.test.js tests/services/history-cron.test.js -t "H-13 |A-08 |C-04 "` → `Tests: 39 skipped, 3 passed, 42 total`
- C6: `npx jest tests/api/system-info.test.js` → `Tests: 12 passed, 12 total`
- C7: `npx jest tests/api/panel-pages.test.js` → `Tests: 3 passed, 3 total`
- C8: `npx jest tests/utils/HistoryQuery.test.js tests/api/schedule-history.test.js -t "Q-13|A-04 "` → `Tests: 38 skipped, 3 passed, 41 total`
- C9: `npx jest tests/utils/HistoryQuery.test.js tests/api/schedule-history.test.js -t "Q-05|Q-06|Q-07|Q-08|Q-10|Q-17|Q-18|A-02 |A-05 "` → `Tests: 32 skipped, 9 passed, 41 total`
- C10: `npx jest tests/panel/formatos-rangos.test.js -t "F-01|R-03 "` → `Tests: 12 skipped, 3 passed, 15 total`

### Chequeo 1: pruebas

| Momento | Hora | Totales (suites / rojas / pruebas / rojo / verde / omitidas) | Salida |
|---|---|---|---|
| Antes del primer edit (árbol `1312ca3`) | 19:07:53Z-19:07:59Z | 66 / 6 / 1017 / 7 / 1009 / 1 | `MISMO-CONJUNTO` |
| Cierre (árbol `c8d5be0`; solo cambió `docs/OPERATIONS.md`) | 19:10:08Z-19:10:16Z | 66 / 7 / 1017 / 8 / 1008 / 1 | `diff` con una línea de más |
| Re-corrida 1, del orquestador: `npx jest tests/api/operations-routes.test.js` | 19:19:42Z | 1 suite, 8 pruebas | PASA, 8 de 8 (la prueba de progreso tardó 52 ms) |
| Re-corrida 2, del orquestador: comparación completa de la regla 4 (árbol `c8d5be0`) | 19:19:50Z-19:19:56Z | 66 / 6 / 1017 / 7 / 1009 / 1 | **`MISMO-CONJUNTO`** |

Salida del `diff` de cierre (19:10:08Z):

```
6d5
< api/operations-routes.test.js :: Operations Routes GET /api/operations/:operationId/stream delivers events when OperationManager emits progress
```

Después de cada corrida completa se aplicó el borrado del CSV de `PaymentReconciliation` (regla 4). En la de cierre el archivo apareció y se borró; después de las parciales no apareció, y después de la re-corrida 2 no quedó ninguno que borrar.

- `npx jest tests/utils/HistoryQuery.test.js tests/utils/HistoryStore.test.js tests/services/operation-history.test.js tests/services/history-cron.test.js tests/api/schedule-history.test.js tests/api/system-info.test.js tests/api/panel-pages.test.js tests/api/panel-assets.test.js tests/panel` (19:11:59Z): `Test Suites: 13 passed, 13 total`, `Tests: 189 passed, 189 total`, salida 0.
- `npx jest tests/services/operation-manager.test.js -t "^OperationManager - "` (19:12:04Z): `Tests: 4 skipped, 28 passed, 32 total`, salida 0.

### La línea de más del cierre y cómo se resolvió

- **Mensaje real** (del JSON de la corrida de cierre): `thrown: "Exceeded timeout of 5000 ms for a test while waiting for done() to be called."` en `tests/api/operations-routes.test.js:246`. Duración 5,002 ms. En la misma corrida pasaron sus vecinas del bloque SSE: «returns Content-Type text/event-stream header» (3 ms) y «removes event listener on connection close» (107 ms).
- **Por qué no se re-corrió en ese momento:** la cláusula estrecha de la regla 4 es solo para `schedule-trigger-import (h)`. La de D-25-01 pide que el mensaje muestre un estado o un contenido imposible para la ruta, y un tiempo agotado no muestra ninguno. Por las reglas 4 y 6 se anotó, no se re-corrió y se pidió la decisión: (a) la confirmación de D-25-01 o (b) el cierre de huecos.
- **Evidencia de solo lectura del primer reporte:**
  1. Mismo código, otro resultado: la corrida de las 19:07:53Z dio `MISMO-CONJUNTO`. Entre las dos solo cambió `docs/OPERATIONS.md`, y ninguna prueba lee `docs/` (`grep -rlE "OPERATIONS\.md|docs/" tests` → 0 archivos).
  2. La prueba monta solo `src/routes/operations-routes.js` con un `OperationManager` simulado (`jest.mock(..., () => mockOpManager)`, un `EventEmitter` propio de la prueba); el `OperationManager` de la fase no se carga.
  3. La prueba levanta su servidor con `app.listen(0, cb)` sin host y se conecta con `http.get('http://127.0.0.1:<puerto>/…')`: es el mecanismo de D-25-01. Justo después de la corrida había tres procesos ajenos escuchando en `127.0.0.1` dentro del rango efímero (`lsof -nP -iTCP -sTCP:LISTEN`: 49349, 49354 y 49378, el mismo servicio local de periféricos que anota D-25-01).
  4. Es la misma suite y el mismo bloque SSE de la inestabilidad que reportó 25-05 (cabecera `text/event-stream`), que D-25-01 ya listaba como probable.
- **Decisión del orquestador** (Yahir le delega las decisiones técnicas; verificación de solo lectura): opción (a), la confirmación de D-25-01. Lo que juntó:
  - el diff de toda la fase sobre `src/routes/operations-routes.js` es una línea de comentario JSDoc (`source?: 'manual' | 'cron' …`). Re-medido al cerrar: `git diff --stat b0b40e7..HEAD` da 1 inserción en la ruta y nada en la prueba, que no tiene commits de la fase;
  - si otro proceso local contesta en `127.0.0.1:<puerto>`, el evento `"type":"progress"` nunca llega y la prueba agota sus 5 s, que es lo que se vio. Lo mismo explica la inestabilidad de 25-05 en la prueba vecina de la cabecera: la respuesta ajena trae otro estado u otro `Content-Type`;
  - las dos re-corridas de la tabla de arriba.
- **Resultado:** criterio 12 **PASA**, con esta re-corrida documentada. La instancia quedó en D-25-01 (`deferred-items.md`) como evidencia, sin cambiar su recomendación: el arreglo de las suites de rutas sigue siendo una tarea rápida aparte, después de la fase. Se agregó allí una precisión: los únicos `listen(0` sin host de `tests/` son los tres de ese bloque SSE (líneas 228, 247 y 284; `grep -rnE "\.listen\(0" tests`), y el arreglo tiene que cubrirlos además de los `request(app)`.

### Chequeo 2: cambios deliberados de D-14

`git diff --stat b0b40e7..HEAD -- tests/`: 20 archivos, 4,052 líneas agregadas y 7 quitadas (16 nuevos, 4 modificados).
`git diff --name-only --diff-filter=M b0b40e7..HEAD -- tests/` da exactamente los cuatro de la sección de interfaces:

| Archivo | Líneas cambiadas | Qué es |
|---|---|---|
| `tests/api/schedule-routes.test.js` | −1 / +2 (243-246) | aserción de `acquireLock` con `{ source: 'manual' }` (D-14, cambio 3 de 3) |
| `tests/services/cron-scheduler.test.js` | −1 / +2 (185-188) | aserción de `acquireLock` con `{ source: 'cron' }` (D-14, cambio 2 de 3) |
| `tests/services/operation-manager.test.js` | −5 / +6 | prueba del tope de 2,000 (nombre, 2,001 vueltas, `toHaveLength(2000)`, último `t-2000`; D-14 cambio 1 de 3), comentario de cabecera y `logGenerator: jest.fn()` en el mock (preparación) |
| `tests/services/enforcement-wiring.test.js` | +2 | `initHistory: jest.fn()` en el mock y su comentario (preparación, sin aserción nueva) |

Ninguna otra línea de pruebas existentes cambió. **PASA.**

### Chequeo 3: restricciones del SPEC

- `git diff --stat b0b40e7..HEAD -- src/config.js package.json package-lock.json src/controller src/utils/SQLServerConnection.js` → vacío (sin SQL, sin cambios en la invariante de tiempos, sin dependencias npm nuevas).
- Conteos sin líneas de comentario (`git grep -h -F "<patrón>" <rev> -- src | grep -vE '^[[:space:]]*(//|/?\*)' | wc -l`), `b0b40e7` / `HEAD`: `runQuery(` 129 / 129 · `setTimeout(` 14 / 14 · `setInterval(` 1 / 1 · `new EventEmitter` 0 / 0 · `addListener(` 0 / 0 · `.on('` 15 / 15. Todos iguales, y los de la base coinciden con lo medido por el planner.
- `git diff b0b40e7..HEAD -- src/services/CronScheduler.js | grep -c "^[-+][^-+]"` → `3` (la llamada vieja, la nueva con `{ source: 'cron' }` y su comentario).
- `npx jest tests/integration/timeout-logging.test.js tests/services/CronScheduler.timeout-listener.test.js` (19:12:34Z): `Test Suites: 2 passed`, `Tests: 33 passed, 33 total`, salida 0 (bloque replicado del importador intacto, H-6; §S-6 en 2 de 3, D-08).
- Complemento: el `src/` del diff son exactamente los 11 archivos de la fase (`index.js`, `operations-routes.js`, `schedule-routes.js`, `schedule-schemas.js`, `system-routes.js`, `server.js`, `CronScheduler.js`, `OperationManager.js`, `BuildInfo.js`, `HistoryQuery.js`, `HistoryStore.js`; 1,186 agregadas y 26 quitadas). `src/background.js` no cambió, y hay 0 líneas cambiadas con `startChildProcess`, `sendAdminAlert` o `withStepTimeout`.

**PASA.**

### Chequeo 4: página

`node tests/helpers/panel-smoke.js` (19:12:43Z-19:12:51Z), salida 0:

```
PASA  listo (29 peticiones, todas a http://127.0.0.1:50248)
PASA  error (28 peticiones, todas a http://127.0.0.1:50265)
PASA  curso (29 peticiones, todas a http://127.0.0.1:50277)
PASA  importando (29 peticiones, todas a http://127.0.0.1:50291)
PASA  vacio (28 peticiones, todas a http://127.0.0.1:50303)
PASA  no-disponible (29 peticiones, todas a http://127.0.0.1:50315)
PASA  sin-conexion (29 peticiones, todas a http://127.0.0.1:50327)
PASA  clic (31 peticiones, todas a http://127.0.0.1:50341)
PASA  termina-ok (33 peticiones, todas a http://127.0.0.1:50353)
PASA  termina-error (33 peticiones, todas a http://127.0.0.1:50370)
PASA  historial-abierto (30 peticiones, todas a http://127.0.0.1:50382)
PASA  historial-semana (30 peticiones, todas a http://127.0.0.1:50394)
PASA  historial-falla (29 peticiones, todas a http://127.0.0.1:50406)
PASA  sin-info (29 peticiones, todas a http://127.0.0.1:50424)
14 de 14 escenarios pasan
```

Después, `lsof -nP -iTCP -sTCP:LISTEN` no mostró ningún `node`.

Comando de peso de la fase (19:13:00Z), salida 0, sin archivos `EXTRA`:

```
634 public/ejecucion.html
12932 public/js/panel/panel.css
2398 public/js/panel/formatos.js
1387 public/js/panel/rangos.js
1852 public/js/panel/motivos.js
3103 public/js/panel/historial.js
3766 public/js/panel/pasos.js
5729 public/js/panel/estado.js
4174 public/js/panel/textos.js
248 public/js/panel/vista.js
1689 public/js/panel/iconos.js
1976 public/js/panel/api.js
5496 public/js/panel/componentes.js
9465 public/js/panel/app.js
6409 public/js/panel/historial-ui.js
1827 public/js/panel/resumen-ui.js
11693 public/js/vendor/preact.module.js
3647 public/js/vendor/hooks.module.js
1207 public/js/vendor/htm.module.js
HTML 634 CSS 12932 JS-PROPIO 49519 LIBRERIA 16547 TOTAL 79632 (menos de 90000)
```

Igual que al cerrar 25-11: dentro de todos los topes (JS propio 49,519 ≤ 49,600; `panel.css` 12,932 ≤ 14,000; `ejecucion.html` 634 ≤ 1,500; librería 16,547 exactos; página 79,632 < 90,000).

- `for f in public/ejecucion.html public/js/panel/*; do grep -vE '^[[:space:]]*(//|/?\*)' "$f" | grep -qi "innerhtml" && echo "$f"; done` → nada.
- `grep -n "http://\|https://" public/ejecucion.html public/js/panel/*` → nada (salida 1).
- Complemento: `grep -rlI "dangerouslySetInnerHTML" public/ejecucion.html public/js/panel/` → nada.

**PASA.**

### Chequeo 5: librería

`shasum -a 256 public/js/vendor/*.module.js`:

```
a6ee626f2d01570592dd569a792e3f050154aa02890eead8c223fa3ed5aa3d5a  public/js/vendor/hooks.module.js
ab33dd3f38059b9be4d5f5350128eefb2356639c4e0bbe9d9e8b3ba75847e9e4  public/js/vendor/htm.module.js
c30e721ebfdc6e2ad4c18c14d2dfb82667829c8aec27de1207774e3fc16858a8  public/js/vendor/preact.module.js
```

Los tres iguales a los registrados (`SHA-IGUALES`). `npx jest tests/panel/vendor-integridad.test.js` (19:13:11Z): `Tests: 3 passed, 3 total`, salida 0. **PASA.**

### Chequeo 6: redacción (HANDOFF §1 y §2, D-23)

- Script del scratchpad que lee los patrones de sus fuentes en el momento, sin escribirlos: el grep de HANDOFF.md §1, las 4 entradas de `PATTERNS` de `.claude/hooks/pre-commit-redaction.sh` y los 6 elementos citados en la línea de la regla de HANDOFF.md §2 (11 patrones). Se aplicó a `git diff b0b40e7..HEAD` completo (agregadas, quitadas y contexto) y a `git diff --name-only b0b40e7..HEAD` (19:14:10Z): 16,297 líneas y 90 archivos, **0 coincidencias en los 11** (`REDACCION-RANGO-LIMPIA`, salida 0).
- El comando de HANDOFF.md §1 tal como está escrito (su patrón leído del archivo), sobre `git diff b0b40e7..HEAD` → `OK`.
- Las 4 entradas de `PATTERNS` con `grep -Eci`, como las aplica el hook: 0 / 0 en diff y nombres, las cuatro.
- La fase no tocó los archivos que el hook exime (`HANDOFF.md`, el propio hook, `docs/CLAUDE_CODE.md`) ni `CLAUDE.md`.
- Prueba en negativo del script en un repo desechable del scratchpad, con muestras derivadas de las propias fuentes: 4 coincidencias y salida 1.

**PASA.**

### Chequeo 7: pendientes de 25-13 (solo en zcl-rds-test)

1. El botón se deshabilita en 4 s o menos al iniciar y se habilita en 4 s o menos al terminar (también está deshabilitado durante una ejecución automática) — REQ-25-07.
2. Durante una ejecución real, el paso actual aparece en curso y los anteriores con su duración — REQ-25-08.
3. Una ejecución con el botón y una automática aparecen con su origen — REQ-25-03 en el servidor.
4. Después de reiniciar el servicio, el historial sigue ahí — REQ-25-04 en el servidor.
5. Aparecen los avisos al terminar una ejecución observada — REQ-25-12.

Los cinco ya están en la Tarea 4 de 25-13 (sus puntos 3 a 7). A esa lista se suman las revisiones manuales de la Tarea 3 (ver «Llevado a 25-13»).

## Tarea 3: revisión visual con Yahir

### Preparación

`node tests/helpers/panel-smoke.js` (19:17:50Z-19:17:56Z), salida 0, antes de pedir la revisión:

```
PASA  listo (29 peticiones, todas a http://127.0.0.1:51350)
PASA  error (29 peticiones, todas a http://127.0.0.1:51362)
PASA  curso (29 peticiones, todas a http://127.0.0.1:51374)
PASA  importando (29 peticiones, todas a http://127.0.0.1:51386)
PASA  vacio (28 peticiones, todas a http://127.0.0.1:51398)
PASA  no-disponible (29 peticiones, todas a http://127.0.0.1:51410)
PASA  sin-conexion (29 peticiones, todas a http://127.0.0.1:51422)
PASA  clic (31 peticiones, todas a http://127.0.0.1:51434)
PASA  termina-ok (33 peticiones, todas a http://127.0.0.1:51446)
PASA  termina-error (33 peticiones, todas a http://127.0.0.1:51458)
PASA  historial-abierto (30 peticiones, todas a http://127.0.0.1:51470)
PASA  historial-semana (30 peticiones, todas a http://127.0.0.1:51482)
PASA  historial-falla (29 peticiones, todas a http://127.0.0.1:51492)
PASA  sin-info (28 peticiones, todas a http://127.0.0.1:51504)
14 de 14 escenarios pasan
```

`lsof -nP -iTCP:4555 -sTCP:LISTEN` → sin salida (salida 1); ningún `node` escuchando. La vista previa la levantó el orquestador.

### Lo que pidió Yahir y lo que se le mostró

- Antes de responder, Yahir pidió, textual: «dame y mustrame todos los estados posibles».
- El orquestador armó, fuera del repo (en el scratchpad de la sesión; nada del repo cambió y nada se commiteó):
  - un lanzador con **20 vistas previas vivas**, una por estado, en los puertos 4555 a 4574, con `tests/helpers/panel-preview.js` más retrasos y fallas controlados;
  - una **galería de 22 capturas** con Chrome sin ventana: los 20 estados más «Listo» y «Con error» a 500 px.
- Los 20 estados:
  - **Estados de la tarjeta:** S0 Consultando; S1 Listo, con registros y sin ejecuciones; S1a Leyendo resultado y su falla de lectura; S2 Sincronizando; S3 Importando; S4 Con error (franja y 5 «No corrió»); S5 Sin conexión; S6 No disponible (503).
  - **Avisos:** clic («Iniciando…» → «Sincronizando…» y «Ejecución iniciada»); fin sin errores; fin con error; clic con 409 («Ya hay una ejecución en curso»); clic con 401; CSV sin respuesta («No se pudo exportar el CSV» / «No hubo respuesta del servidor…», sin cierre automático).
  - **Historial:** fila desplegada, últimos 7 días e historial que no carga.
  - **Pie:** sin datos del servicio.
- Observación que se le hizo a Yahir: en S0 el selector de día muestra la fecha de la Mac (28/10) porque todavía no se conoce la hora del servidor; la vista previa vive en el 27/10. Es lo esperado, no un defecto.

### Respuesta de Yahir (textual)

> yo veo todo ok, al menos visualemnte como es que se ve

**Lectura:** la Tarea 3 es la revisión visual y su criterio de hecho es «Yahir aprobó lo que ve». **Aprobada visualmente, sin ajustes pedidos y sin huecos** para `/gsd-plan-phase 25 --gaps`. Como él la acotó a lo visual, abajo va la cobertura de los 9 pasos del plan, con lo que no se revisó y a dónde pasó.

### Cobertura de los 9 pasos de «how-to-verify»

| Paso | Qué pide el plan | Cómo se cubrió | Resultado |
|---|---|---|---|
| 1-2 | Vista previa en 127.0.0.1:4555; acomodo, colores «Clara», tipografía e insignia «Pruebas» contra el diseño aprobado | Yahir, visual, sobre las 20 vistas previas (4555–4574) y la galería | **aprobado** |
| 3 | Clic: «Iniciando…» → «Sincronizando…» deshabilitado, «Ejecución iniciada», pasos que avanzan, «Ejecución terminada sin errores» que se cierra a los 6 s y se pausa con el puntero | Yahir, visual, en la galería (clic y fin sin errores), más los escenarios `clic` y `termina-ok` de la prueba de humo | **aprobado** visualmente. El cierre a los 6 s y la pausa con el puntero ya están en el punto 5 de la Tarea 4 de 25-13 |
| 4 | Historial: chips, día, páginas, fila desplegada y «Exportar CSV»; abrir el CSV en Excel o Numbers y revisar los acentos | Yahir, visual, en la galería (fila desplegada, últimos 7 días, historial que no carga), más los escenarios `historial-*` de la prueba de humo y las 15 interacciones sin ventana de 25-11. El orquestador revisó el CSV contra la vista previa viva (ver abajo) | **aprobado** visualmente. Abrir el CSV en Excel una persona no se hizo; ya está en el punto 9 de la Tarea 4 de 25-13 |
| 5 | Teclado: Tab en el orden visual, Enter y Espacio activan, Esc cierra el aviso con foco, el foco no se pierde al cambiar de estado | No lo hizo Yahir; 25-11 solo automatizó «el foco no se pierde» | **pasa a 25-13** (punto 11 nuevo) |
| 6 | Escenarios `error`, `curso`, `no-disponible` y `sin-conexion` (en `error`: franja y 5 «No corrió») | Yahir, visual, en la galería (S4, S2 y S3, S6, S5) | **aprobado** |
| 7 | Opcional: «Reducir movimiento» y ventana angosta (menos de 640 px) | 500 px en la galería («Listo» y «Con error»), visual → aprobado. Debajo de 500 px y «Reducir movimiento» no se hicieron: Chrome sin ventana no baja de 500 px (nota de 25-10) | **500 px aprobado**; lo demás **pasa a 25-13** (punto 13 nuevo, opcional) |
| 8 | Pausa con la pestaña oculta (D-19): Red con filtro `status`; al volver sube 1 o 2, no unas 17 | No se hizo como prueba funcional; el orquestador confirmó el código (ver abajo) | **pasa a 25-13** (punto 12 nuevo) |
| 9 | Exportar CSV con el servidor detenido: «No se pudo exportar el CSV» con «No hubo respuesta del servidor…», sin cierre automático | Yahir, visual, en la galería (estado de CSV sin respuesta) | **aprobado** |

### CSV, revisado por el orquestador contra la vista previa viva

- Empieza con los bytes `EF BB BF` (BOM), usa fin de línea CRLF y es UTF-8 válido con acentos (Automática, Botón, Duración).
- La respuesta trae `Content-Type: text/csv; charset=utf-8` y el nombre `historial-ejecuciones_2026-10-27_todas.csv`.
- Que una persona lo abra en Excel o Numbers no se hizo. Ya lo pide el punto 9 de la Tarea 4 de 25-13 («abre en Excel con los acentos bien»), así que no se agregó nada por esto.

### Pausa con la pestaña oculta (D-19): lo que dice el código

`public/js/panel/app.js:115-119` (el orquestador citó la línea 116; re-leído al cerrar):
- `visibilitychange` con `document.hidden` limpia el intervalo;
- al volver, hace una consulta (`tick()`) y arma otra vez `setInterval(tick, 3500)`;
- `pagehide` y `beforeunload` también lo paran, y al desmontar se quitan los tres oyentes.

La consulta solo pide una URL con `status` (`/api/operations/status`, línea 70), así que el filtro del punto 12 cuenta solo esa. La prueba funcional pasa a 25-13.

### Vista previa cerrada (tercer criterio de aceptación)

El orquestador detuvo las 20 vistas previas. Después, `lsof -nP -iTCP:4555 -sTCP:LISTEN` salió vacío y no había nada escuchando en 4555–4580. Re-medido por este ejecutor a las 19:50:02Z: `lsof -nP -iTCP:4555-4580 -sTCP:LISTEN`, sin salida (salida 1).

### Llevado a 25-13

En un commit aparte, `docs(25): llevar a la prueba en zcl-rds-test las revisiones manuales pendientes de 25-12`, se agregan a la Tarea 4 de `25-13-PLAN.md` (su «how-to-verify») solo las revisiones que faltaban, cada una citando este resumen:

1. **Teclado** → punto 11 nuevo: orden de Tab, Enter y Espacio, Esc sobre el aviso con foco y foco que no se pierde.
2. **Pausa con la pestaña oculta (D-19)** → punto 12 nuevo: Red con filtro `status`, un minuto en otra pestaña.
3. **Ventana angosta debajo de 500 px y movimiento reducido** → punto 13 nuevo, opcional. Se hace con las herramientas del navegador (barra de dispositivos a 320 px y emulación de `prefers-reduced-motion`), sin cambiar ajustes del servidor.

No se agregan, porque ya estaban:
- abrir el CSV en Excel (punto 9);
- el cierre del aviso de éxito a los 6 s con pausa bajo el puntero (punto 5).

Además, el criterio de aceptación de esa tarea pasa de «(10)» a «(13)» puntos: con los tres nuevos, el 10 dejaría de ser cierto. Es la única otra línea de 25-13 que cambia.

## Criterios de aceptación del plan (medidos)

| Criterio | Esperado | Medido |
|---|---|---|
| Tarea 1: `grep -c` de `historial-ejecuciones.json`, `\[HISTORY\]` y `/api/system/info` en `docs/OPERATIONS.md` | ≥ 1 cada uno | 1 / 6 / 2 |
| Tarea 1: redacción sobre el diff del commit | limpia | `REDACCION-OK` (`c8d5be0`) |
| Tarea 2: el verify imprime `MISMO-CONJUNTO` y la prueba de humo sale con 0 | ambos | `MISMO-CONJUNTO` a las 19:07:53Z y, tras la línea de más de las 19:10:08Z, otra vez a las 19:19:56Z (re-corrida documentada); humo 14 de 14, salida 0 (19:12:51Z y 19:17:56Z) |
| Tarea 2: una fila por criterio del SPEC (14) | 14 filas | 14 (13 PASA y 1 pendiente de 25-13) |
| Tarea 2: chequeos 2, 3, 5 y 6 exactos | lo descrito | exactos |
| Tarea 3: humo con salida 0 antes de pedir la revisión | 0 | 0 (19:17:50Z-19:17:56Z) |
| Tarea 3: respuesta de Yahir textual | textual | textual, con sus pasos sin revisar llevados a 25-13 |
| Tarea 3: nada escuchando al terminar (`lsof -i :4555` sin salida) | sin salida | sin salida en 4555–4580 (orquestador, y otra vez a las 19:50:02Z) |

## Commits

1. **Tarea 1, guía de operación:** `c8d5be0` `docs(25-12): guía del panel y del historial de ejecuciones` (`docs/OPERATIONS.md`, +60, con `Co-Authored-By`, sin trailer de Notion).
2. **Tarea 2:** sin commit; es de solo lectura por diseño y su evidencia va en este resumen.
3. **Tarea 3:** sin commit propio; su resultado va en este resumen.

Después: el commit de este resumen (con `deferred-items.md`), el de `25-13-PLAN.md` y el de estado y hoja de ruta. Todos `docs`, con `Co-Authored-By` y sin trailer de Notion.

## Desviaciones del plan

**1. [Decisión del orquestador — regla 4] Re-corrida fuera de la cláusula estrecha (criterio 12)**
- **Encontrado en:** Tarea 2, comparación de cierre (19:10:08Z).
- **Problema:** una línea de más que no es la de la cláusula estrecha. La regla 4 manda anotarla y pedir el cierre de huecos sin re-correr.
- **Qué se hizo:** el ejecutor anterior se detuvo y reportó dos opciones: (a) la confirmación de D-25-01 o (b) el cierre de huecos. El orquestador eligió (a) como decisión técnica (Yahir se las delega) y la corrió en solo lectura: la suite sola y la comparación completa (tabla del chequeo 1).
- **Resultado:** criterio 12 PASA y D-25-01 suma la instancia nueva. Sin cierre de huecos y sin cambios de código.
- **Archivos:** este resumen y `deferred-items.md`.

**2. [Pedido de Yahir — Tarea 3] Galería de 20 estados en lugar de una vista previa con cambio de escenario**
- El plan pedía una vista previa en 4555 con «listo» y cambiar de escenario cuando Yahir lo pidiera. Yahir pidió ver todos los estados, y el orquestador armó fuera del repo 20 vistas previas (4555–4574) y 22 capturas. Nada del repo cambió y todas se cerraron.

**3. [Orquestador — revisiones manuales pendientes] Pasos 5, 7 (debajo de 500 px y movimiento reducido) y 8 sin hacer en la Mac**
- Yahir acotó su aprobación a lo visual, y esos pasos no se ven en una captura. Pasan a la Tarea 4 de 25-13 como puntos 11 a 13, y su conteo de aceptación sube de 10 a 13 (commit aparte, ver «Llevado a 25-13»).

**Total:** 1 decisión técnica del orquestador, 1 pedido de Yahir sobre la forma de la revisión y 3 revisiones llevadas a 25-13. Sin cambios de código y sin decisiones de Yahir pendientes.

## Amenazas

- **T-25-49:** chequeo 6, 0 coincidencias de los 11 patrones en todo el diff de la fase y sus nombres. Cada commit de este plan pasó el mismo chequeo sobre su diff preparado, sus nombres y su mensaje.
- **T-25-50:** SHA-256 de la librería igual a lo registrado y `vendor-integridad` 3 de 3 (chequeo 5).
- **T-25-51:** sin `innerHTML` (fuera de comentarios), sin `dangerouslySetInnerHTML` y sin URL absolutas en el cascarón y en `public/js/panel/*` (chequeo 4).
- **T-25-52:** conjunto en rojo idéntico (con la re-corrida documentada), restricciones de `src/` y paridad del bloque replicado (chequeos 1 a 3).
- **T-25-53:** las vistas previas escucharon solo en `127.0.0.1` con datos inventados y se cerraron al terminar (nada en 4555–4580).

Sin superficie nueva fuera del modelo de amenazas: el plan solo agrega documentación.

## Stubs

Ninguno: el plan solo agrega documentación.

## Hallazgos fuera de alcance

- Ninguno nuevo. D-25-01 suma la instancia de 25-12 (sin cambiar su recomendación) y D-25-02 sigue igual.
- Observación: la sección «Siguiente» de 25-11 mencionaba también «lector de pantalla» para 25-12. El plan 25-12 no lo pide, la prueba de humo y el arnés de 25-11 revisan los atributos `aria-*`, y no estaba en la lista de pendientes para 25-13, así que no se llevó. Queda anotado por si Yahir lo quiere en la prueba del servidor.

## Siguiente

- **25-13 (ola 7):** prueba en zcl-rds-test cuando se cumplan las condiciones de su Tarea 1: los reintentos (CONT-26-18) instalados en producción y las evidencias de ese control cerradas. Su Tarea 4 trae ahora 13 puntos.
- **Después de la fase, tareas rápidas aparte:** D-25-01 (servidores de prueba atados a 127.0.0.1, incluidos los tres `app.listen(0, cb)` del bloque SSE) y D-25-02 (comentario de `scripts/obfuscate.js`).
- `master` sigue congelado y esta rama sigue sin publicar.

---
*Fase: 25-panel-de-ejecucion-con-historial-real-de-corridas*
*Completado: 2026-10-28*

## Self-Check: PASSED

- FOUND: docs/OPERATIONS.md, .planning/phases/25-panel-de-ejecucion-con-historial-real-de-corridas/deferred-items.md y este resumen
- FOUND: c8d5be0 (rama feat/panel-ejecucion)
- Sin cambios de código en el plan: `git diff --stat 1312ca3 HEAD` da solo `docs/OPERATIONS.md`
- Nada escuchando en 4555–4580 (19:50:02Z)
