---
phase: 26-facturas-de-proveedores-extranjeros-descarga-y-xml
plan: 02
subsystem: config
tags: [config, interruptor, fecha-de-corte, mssql, parametros, runParamQuery, archivos-criticos, mutaciones, guarda-estructural]

# Dependency graph
requires:
  - phase: 26-01
    provides: "Lista de referencia de la compuerta G-BASE (D-21): 12 renglones y TOTAL 6 suites rojas / 7 pruebas rojas / 1 saltada"
provides:
  - "config.foreignDocs = { enabled, startDate } con las guardas G9 y G10 (REQ-26-01, D-06)"
  - "runParamQuery(query, params, database) en src/utils/SQLServerConnection.js, la primera consulta con parámetros del repo (REQ-26-06, D-07, D-34)"
  - "Una sola aprobación para los tres archivos críticos de la fase; 26-06 la cita para editar src/background.js sin volver a preguntar"
  - "Guarda 5 de la 20.3 acotada al cuerpo de runQuery"
affects: [26-05 (consulta «ya está en Sage» con runParamQuery), 26-06 (cita la aprobación y el sha de partida de este plan), 26-07 (.env.example documenta las dos variables), 26-09 (compuerta G-BASE de cierre)]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Consulta con parámetros: runParamQuery con lista blanca de tipos de mssql (VarChar, NVarChar, Int), base obligatoria y todo validado antes de pedir el pool"
    - "Guarda estructural acotada al cuerpo de una función, que antes de afirmar ausencias prueba que su rebanada no está vacía"
    - "Mutaciones de archivos críticos en una copia del árbol fuera del repo, con restauración comprobada por blob"

key-files:
  created:
    - tests/config.foreign-docs.test.js
    - tests/SQLServerConnection.runParamQuery.test.js
  modified:
    - src/config.js
    - src/utils/SQLServerConnection.js
    - tests/controller/PortalOC_Creator.portal-check.test.js

key-decisions:
  - "Una sola aprobación para los tres archivos críticos de la fase: «Aprobar los tres (Recomendado)» = aprobar-ambos-26-02-26-06. Cubre src/config.js y src/utils/SQLServerConnection.js en este plan, y src/background.js (A1-A3, M1 y M2) en 26-06"
  - "La Guarda 5 de la 20.3 revisa solo el cuerpo de runQuery: «Acotarla a runQuery (Recomendado)» = acotar-guarda-5. Cubre input() y la plantilla etiquetada de mssql, y exige que runQuery mande el SQL desde su propio cuerpo"
  - "parseForeignDocsStartDate copia la ida y vuelta UTC de isIsoDate en vez de importarla: importar DailySummary.js haría un ciclo de require por EomNotification (D-06)"
  - "runParamQuery no tiene base por omisión. Rechaza antes de pedir el pool una base vacía, con ']' o que no sea texto, un tipo fuera de la lista y un nombre de parámetro inválido"

patterns-established:
  - "Una guarda que mira una rebanada del fuente prueba primero que esa rebanada no está vacía; así, si la función delega su trabajo en otra, la guarda cae en vez de pasar sin mirar nada"

requirements-completed: [REQ-26-01, REQ-26-06]

# Metrics
duration: 45min
completed: 2026-12-08
---

# Fase 26 Plan 02: Interruptor con fecha de corte y runParamQuery — Resumen

**Ya no se puede encender `FOREIGN_DOCS_ENABLED` sin una `FOREIGN_DOCS_START_DATE` real: G9 y G10 salen con exit 1 y `[CONFIG ERROR]`. `runParamQuery` manda el folio como parámetro tipado y exige la base. Los dos archivos críticos cambiaron solo dentro del alcance aprobado, y la Guarda 5 de la 20.3 se acotó a `runQuery` por decisión de Yahir.**

## La aprobación de los archivos críticos

BASE=c81eb24c39b3b114b0426d606017b51aafdaece0

Rama `feat/proveedores-extranjeros` y árbol limpio al empezar, el 2026-12-08 a las 15:24:18Z. Ningún archivo se editó antes de la respuesta.

**La pregunta**, hecha a Yahir el 2026-12-08 con AskUserQuestion:

> Fase 26: ¿autorizas editar los 3 archivos protegidos con este alcance exacto? (1) src/config.js: interruptor FOREIGN_DOCS_ENABLED, fecha FOREIGN_DOCS_START_DATE y dos guardas de arranque. (2) src/utils/SQLServerConnection.js: función nueva runParamQuery con parámetros; runQuery y quienes la usan no cambian. (3) src/background.js (en 26-06): el paso nuevo entre downloadCFDI y checkPayments, que no detiene a los demás si falla y lleva la misma espera entre pasos que ya tienen los otros siete. Se usa SAGECONNECT_HOOKS_BYPASS=1 solo en los comandos que aplican esos cambios. Las fallas a propósito para probar que las pruebas detectan errores se deshacen antes de cada commit. No se mueve ningún timeout.

**La respuesta literal de Yahir:** «Aprobar los tres (Recomendado)» = `aprobar-ambos-26-02-26-06`

La respuesta cubre `src/config.js` y `src/utils/SQLServerConnection.js` en este plan, y `src/background.js` en 26-06 con los renglones A1, A2, A3, M1 y M2 de la tabla. 26-06 la cita y solo vuelve a preguntar si su alcance cambia.

### Tabla de alcance

| Plan | Cambio | Archivo | Qué cambia |
|---|---|---|---|
| 26-02 | A | `src/config.js` | Ayudante nuevo `parseForeignDocsStartDate` después de `parseDailySummaryTime` (tras L189); llave `foreignDocs` después del bloque `eom` (tras L395); comentario L289-290 (de 7 a 8 pasos); bloque de G9 y G10 entre G8 (termina en L653) y el aviso de la llave de API (L655) |
| 26-02 | A | `tests/config.foreign-docs.test.js` | Archivo nuevo |
| 26-02 | B | `src/utils/SQLServerConnection.js` | `runParamQuery` con su JSDoc después de `runQuery` (tras L56) y su nombre en `module.exports` |
| 26-02 | B | `tests/SQLServerConnection.runParamQuery.test.js` | Archivo nuevo |
| 26-02 | M1 (temporal) | `src/config.js` | La condición de G10 se vuelve siempre falsa; se restaura con `git checkout -- src/config.js` |
| 26-02 | M2 (temporal) | `src/utils/SQLServerConnection.js` | `runParamQuery` pega el valor de `@folio` en el texto del SQL en vez de usar `request.input`; se restaura con `git checkout -- src/utils/SQLServerConnection.js` |
| 26-06 | A1 | `src/background.js` (L4, `require` de `CFDI_Downloader`) | `const { downloadForeignDocs } = require('./controller/ForeignDocs_Downloader');` en el renglón siguiente |
| 26-06 | A2 | `src/background.js` (antes de L108, `const tenantIds = …`) | Comentario corto (D-05) + `const foreignDocsEnabled = config.foreignDocs?.enabled === true;` + `if (!foreignDocsEnabled) logGenerator('ForeignDocs', 'info', '[EXTRANJEROS-SKIP] reason=enabled-false');` |
| 26-06 | A3 | `src/background.js` (antes del bloque de `checkPayments`, L188-189) | El bloque `if (foreignDocsEnabled) { … }` de la tarea 3 de 26-06: `catch` sin relanzar y la espera entre pasos adentro (D-31) |
| 26-06 | M1 (temporal) | `src/background.js` | `throw stepErr;` al final del `catch` del bloque nuevo; se restaura con `git checkout -- src/background.js` |
| 26-06 | M2 (temporal) | `src/background.js` | La compuerta de A2 sin `?.` (`config.foreignDocs.enabled`); se restaura igual |

### Los cinco puntos del hook para `src/config.js` y `src/utils/SQLServerConnection.js` (26-02)

Evidencia medida en HEAD contra la base de arriba:

| # | Punto | Evidencia |
|---|---|---|
| 1 | Justificado bajo fase activa | `26-SPEC.md` (REQ-26-01, REQ-26-06) y `26-CONTEXT.md` (D-06, D-07, D-30) nombran los dos archivos |
| 2 | Ningún temporizador ni listener nuevo | La regex del plan (`setInterval`, `setTimeout`, `addListener`, `EventEmitter`) da 0 antes y 0 después en `src/config.js`, y 0 en `SQLServerConnection.js`. El único listener de ese archivo es el `pool.on('error')` de `getPool()`, que ya existía (1 en la base, 1 en HEAD) |
| 3 | Firmas compartidas intactas | `async function runQuery(query, database = config.database.database)` aparece 1 vez y `SQLServerConnection.js` tiene 0 renglones borrados, así que `runQuery`, `getPool` y `closePool` siguen igual. De `src/config.js` solo salen los 2 renglones del comentario de los 7 pasos, así que `parseEnvSwitch` también. `runParamQuery` no tiene llamadores en `src/` (0) |
| 4 | Ningún tier de tiempo se mueve | `requestTimeout: 180000` y `connectionTimeout: 15000` aparecen 1 vez cada uno. Los cuatro bloques del diff de `src/config.js` caen fuera de las guardas de tiempos (ver «src/config.js») |
| 5 | Aprobación explícita | La respuesta de arriba |

### Los cinco puntos del hook para `src/background.js` (26-06)

Medido en la base. El archivo no cambia en 26-02: `git diff --name-only` desde la base da 0 renglones para él.

| # | Punto | Evidencia |
|---|---|---|
| 1 | Justificado bajo fase activa | REQ-26-02 y D-05/D-30 de `26-CONTEXT.md` nombran el archivo y el lugar exacto, entre `downloadCFDI` y `checkPayments` |
| 2 | Temporizadores y listeners | El único `setTimeout(` nuevo es la espera entre pasos dentro de la rama encendida, que D-31 permite: la misma que separa a los otros siete pasos, acotada, con `await` y sin nada que limpiar; con el interruptor apagado no corre. Hoy hay 9 `setTimeout(` y 7 esperas entre pasos (26-06 los deja en 10 y 8). Ningún listener, intervalo, `Map`/`Set` de módulo ni proceso hijo |
| 3 | Firmas compartidas | `forResponse(options)` no cambia; ningún ayudante compartido cambia de firma; el controlador es nuevo |
| 4 | Tiers de tiempo | El paso usa `config.schedule.stepTimeoutMs`, como los demás, y ningún tier ni guarda se mueve. Con el interruptor encendido, el peor caso crece un paso por empresa; el candado de 14 min sigue liberando una ejecución atorada |
| 5 | Aprobación explícita | La respuesta de arriba |

Las tres anclas de 26-06, medidas en la base, aparecen una vez cada una:
- **A1:** L4, el `require` de `CFDI_Downloader`.
- **A2:** L108, `const tenantIds = …`.
- **A3:** L187, el renglón en blanco entre la espera de L186 y el bloque de `checkPayments` (L188-189).

Conteos: `await withStepTimeout(` 10, `setTimeout(` 9, espera entre pasos 7, `__step = '` 10, `throw stepErr` 7 y `getCurrentDate(` 1. Se volvieron a medir al cerrar el plan y coinciden.

### Cómo se aplicaron los cambios críticos

- **El hook de Edit está vivo.** El primer intento con la herramienta Edit sobre un archivo crítico quedó bloqueado.
- **Un script `node` anclado aplicó los cambios aprobados.** Vive en un directorio de `mktemp -d` fuera del repo. No escribe nada si falta `SAGECONNECT_HOOKS_BYPASS=1` en ese mismo comando, si el blob del archivo no es el esperado o si un ancla no aparece exactamente una vez. Cuando todo cuadra, escribe una sola vez al final. Nunca se usó sed ni perl.
- **La variable nunca quedó en la sesión.** Solo se usó en los comandos que aplicaron A y B.
- **Las revisiones de los hooks se hicieron a mano.** Con ese procedimiento, los hooks de Edit/Write no corren. Las revisiones son las dos tablas de arriba y los conteos de las secciones siguientes.

## Rendimiento

- **Duración:** unos 45 min de reloj, de las 15:24:18Z a las 16:10Z, contando la espera por la decisión de la Guarda 5. La reanudación empezó a las 15:57:25Z.
- **Tareas:** 3 de 3. La tarea 1 no lleva commit, por diseño.
- **Archivos:** 2 creados y 3 modificados. De ellos, `tests/controller/PortalOC_Creator.portal-check.test.js` entra por la desviación decidida por Yahir.

## Logros

- **REQ-26-01.** Con el interruptor apagado o ausente, el arranque queda igual que hoy. Encendido, exige una fecha real con formato `AAAA-MM-DD`. Un error de dedo en el interruptor sale con exit 1 y no lo apaga en silencio.
- **REQ-26-06, en lo que toca a este plan.** Existe una sola vía para consultar Sage con parámetros. El folio `O'NEIL-"01"` viaja por `request.input` y no aparece en el texto del SQL. La consulta «ya está en Sage» y el «no se escribe» llegan en 26-05.
- **Cada desenlace está fijado por una prueba que una mutación demuestra útil:** M1 para G10, M2 para el folio y tres mutaciones para la Guarda 5 acotada.
- **La compuerta G-BASE quedó igual a la referencia.** Los 12 renglones no cambian, y solo crecen los verdes (+40) y el total.

## src/config.js (tarea 2)

Conteos de renglones con `command grep -cF`:

| Cadena | Base | HEAD |
|---|---|---|
| `process.exit(1)` | 23 | 25 |
| `[CONFIG ERROR]` | 23 | 25 |
| `parseEnvSwitch(process.env.` | 4 | 5 |
| `foreignDocs` | 0 | 4 |
| `FOREIGN_DOCS` | 0 | 6 |
| `los 7 steps` | 1 | 0 |
| `function parseForeignDocsStartDate(` | 0 | 1 |
| `config.foreignDocs.enabled === true && config.foreignDocs.startDate === null` | 0 | 1 |
| temporizadores y listeners (regex del plan) | 0 | 0 |

- **Bloques del diff (revisión manual del hook crítico).** Son cuatro, en las zonas de la tabla: `@@ -190,0 +191,34 @@` (tras L189), `@@ -289,2 +323,3 @@` (el comentario de L289-290), `@@ -395,0 +431,11 @@` (tras L395) y `@@ -654,0 +701,19 @@` (entre L653 y L655). Los únicos renglones que salen son los dos del comentario de los 7 pasos.
- **Orden.** Leído con `fs.readFileSync`, sin `require`: `eom: {` va antes de `foreignDocs: {` (`true`), y `// G8` va antes de `FOREIGN_DOCS_ENABLED must be`, que va antes del aviso de la llave de API (`true`).
- **Ninguna de las dos variables entra a `REQUIRED`.** Lo fija F-09.
- **Suites.** `config.foreign-docs` 24/24 (F-01 a F-09), `config.daily-summary` 57/57, `config.notifications` 24/24 y `config.probe-budget` 22/22, en total 127/127.
- **Mutación M1.** La condición de G10 pasó a `if (false && …)`. Cayeron exactamente F-03 (3 casos) y F-04 (7 casos). Se restauró con `git checkout -- src/config.js`: `git diff --exit-code` dio 0 y el archivo quedó idéntico a HEAD. Nunca entró al índice.

## src/utils/SQLServerConnection.js (tarea 3)

- **Revisión manual del hook crítico.**
  - 0 renglones borrados desde la base.
  - La firma de `runQuery` aparece 1 vez.
  - Hay un solo `request.input(` y 0 temporizadores o listeners nuevos.
  - `requestTimeout` y `connectionTimeout` siguen igual.
  - `runParamQuery` todavía no tiene llamadores; los tendrá 26-05.
- **Exportaciones:** `closePool`, `getPool`, `runParamQuery` y `runQuery` (R-08).
- **Suites.** `SQLServerConnection.runParamQuery` 16/16 (R-01 a R-08) y `SQLServerConnection` 7/7 sin cambios, en total 23/23. La verificación del plan (las cuatro suites de `<verification>`) da 104/104.
- **Mutación M2.** `runParamQuery` dejó de usar `input` y pegó cada valor entre comillas en el texto. Cayeron R-01, los dos casos de R-02 y R-07. Se restauró con `git checkout --`: `git diff --exit-code` dio 0. Nunca entró al índice.

## La Guarda 5 de la 20.3 (desviación decidida por Yahir)

**Qué pasó.** La primera compuerta G-BASE, tras el commit de `runParamQuery`, salió con un renglón de más respecto de la referencia:

```
tests/controller/PortalOC_Creator.portal-check.test.js :: PortalOC_Creator — guardas estructurales de la sonda de existencia (Fase 20.3) Guarda 5 (aceptación #13): la firma de runQuery sigue intacta y sigue sin parametrizar
TOTAL 7 suites rojas / 8 pruebas rojas / 1 saltadas / 1354 verdes / 1363
```

La guarda afirmaba que no hubiera ningún `request.input(` en todo `SQLServerConnection.js`, y este plan exige exactamente uno. Su comentario dice que esa ausencia es la premisa de RETRY-D8: el id del portal se valida con 24 hexadecimales antes del INSERT de reconciliación, que se arma como texto y va por `runQuery(sqlCheck, 'FESA')` en `src/controller/PortalOC_Creator.js`. La premisa seguía en pie, porque `runQuery` no cambió. Pero la regla 8 del plan dice que ninguna prueba existente cambia, así que el ejecutor se detuvo y preguntó.

**La decisión.** Yahir respondió con AskUserQuestion el 2026-12-08: «Acotarla a runQuery (Recomendado)» = `acotar-guarda-5`.

**El cambio** (`07c9dff`, solo el bloque de la Guarda 5, `@@ -263,4 +263,28 @@`):
- La aserción de la firma de `runQuery` queda exactamente igual.
- La aserción negativa revisa ahora la rebanada de `runQuery`, que va de su firma a la primera llave de cierre en la columna 0, y ya no el archivo entero. Cubre las dos formas en que mssql 11.0.1 enlaza parámetros:
  - `input()` sobre cualquier variable (`/\.input\(/`, más amplia que la `request\.input\(` original);
  - `query` o `batch` llamados como plantilla etiquetada. `Request#_template` llama a `input` por cada valor interpolado sin que el fuente lo diga.
- Antes de afirmar ausencias, comprueba que la rebanada no está vacía: tiene que contener el envío del SQL (`/\.query\b/`), igual que la guarda de `PortalOC_Creator.po-alert.test.js` de la 20.5-04.
- El comentario explica que la premisa es sobre `runQuery`, que el archivo tiene desde la fase 26 también `runParamQuery` para el código nuevo, y que migrar el SQL armado con template literals a `runParamQuery` (ese INSERT incluido) es una idea diferida con fase propia (`26-CONTEXT.md`, «Deferred Ideas»).
- Ningún otro caso del archivo cambió: `expect(` pasa de 119 a 123 (sale 1 y entran 5) y el título del caso es el mismo.

**La prueba.** Corrió en copias del árbol fuera del repo (`git archive` más `node_modules` enlazado). `SQLServerConnection.js` es crítico, así que se mutó solo en la copia, con un script anclado que se niega a escribir dentro del repo.
- La guarda original contra HEAD (`480e4ef`) cae en la Guarda 5 (`not /request\.input\(/`) y deja 44 casos en verde: es el rojo que detuvo el plan.
- La guarda acotada contra la base (`c81eb24`) da 45/45.
- La guarda acotada contra HEAD (`480e4ef`) da 45/45. La rebanada termina donde termina `runQuery`: el `request.input(` de `runParamQuery`, que va justo después, no la tumba.
- La mutación a, `request.input('db', sql.NVarChar, database)` dentro de `runQuery`, tumba solo la Guarda 5, en la aserción de `input`. Los otros 44 casos siguen en verde.
- La mutación b, `runQuery` mandando el SQL con `query` como plantilla etiquetada, tumba solo la Guarda 5, en la aserción de la plantilla. El control de rebanada no vacía sí pasó, porque el cuerpo sigue teniendo `.query`. Los otros 44 casos siguen en verde.
- La mutación c, `runQuery` delegando en `runParamQuery(query, {}, database)`, tumba solo la Guarda 5, en el control de rebanada no vacía (`/\.query\b/`). Por eso acotar la guarda no abre el camino indirecto: si `runQuery` deja de mandar el SQL desde su propio cuerpo, la guarda cae y obliga a releerla.
- La copia restaurada quedó idéntica a HEAD (`cmp`) y dio 45/45.
- El repo real no cambió: `git diff --exit-code -- src/utils/SQLServerConnection.js` dio 0, y el blob del árbol es igual al de HEAD (`5b7483b9a003a5a133622de058d660dfc6ee1e5a`).

**Límite que queda.** La guarda acotada no vería un ayudante del mismo archivo que enlazara parámetros sobre el `request` que `runQuery` le pasara. Con la firma fija `(query, database)`, que sigue vigilada por la primera aserción, `runQuery` no recibe valores que enlazar.

## Compuerta G-BASE

Se corrió el comando literal de `26-01-PLAN.md` `<verification>`; solo su JSON temporal se escribió en un directorio fuera del repo. La primera corrida tras `07c9dff` ya no trajo la Guarda 5, pero sí `tests/api/schedule-force-release.test.js :: … returns 200 + released:false when no lock is held`, una de las dos fallas intermitentes conocidas. Corrida aislada dio 20/20. La repetición, que el protocolo permite una vez, dio exactamente la referencia:

```
tests/PaymentReconciliation.test.js :: BTCH-01: Missing result detection should handle result.item being null/undefined
tests/TransformTime.test.js :: minutesToMilliseconds throws an error when input is 0
tests/TransformTime.test.js :: minutesToMilliseconds throws an error when input is negative
tests/config.test.js :: (suite no corrió)
tests/no-process-exit.test.js :: process.exit compliance all scripts in src/scripts/ have require.main === module guard
tests/no-process-exit.test.js :: process.exit compliance index.js has zero process.exit calls
tests/no-process-exit.test.js :: process.exit compliance no process.exit in src/ files except config.js and files with require.main guards
tests/services/enforcement-wiring.test.js :: CronScheduler license guard proceeds normally when isValid() returns true
tests/services/operation-manager.test.js :: (suite no corrió)
OFENSORES no process.exit in src/ files except config.js and files with require.main guards => index.js,scripts/mark-payment-invoices-paid.js,scripts/payment-status-check.js,scripts/pending-payments-diagnostic.js,scripts/upload-single-payment.js,services/LicenseValidator.js
OFENSORES all scripts in src/scripts/ have require.main === module guard => mark-payment-invoices-paid.js,payment-status-check.js,pending-payments-diagnostic.js,upload-single-payment.js
OFENSORES index.js has zero process.exit calls => 
TOTAL 6 suites rojas / 7 pruebas rojas / 1 saltadas / 1355 verdes / 1363
```

`diff` de los 12 primeros renglones contra `26-01-SUMMARY.md`: vacío. Respecto del cierre de 26-01 (1315 de 1323), solo crecen los verdes y el total: +40, que son los 24 casos de `config.foreign-docs` y los 16 de `runParamQuery`.

## Commits de las tareas

1. **Tarea 1, aprobación única de los tres archivos críticos:** sin commit, por diseño. La respuesta está arriba.
2. **Tarea 2, interruptor y fecha de corte:** `ed6089b` (test, RED) y `8b93dac` (feat, GREEN).
3. **Tarea 3, `runParamQuery`:** `5eadbe6` (test, RED) y `480e4ef` (feat, GREEN).
4. **Desviación, Guarda 5 acotada:** `07c9dff` (test).

Los cinco pasaron, antes del commit, la revisión de HANDOFF §1 (`OK`) y la de términos de §2 y rutas absolutas (0) sobre el índice y sobre el mensaje. Ninguno lleva `Co-Authored-By` ni trailer de Notion. `git log --format=%B c81eb24..HEAD` vuelve a pasar las dos revisiones.

## Decisiones

- **Una sola aprobación para los tres archivos críticos** (`aprobar-ambos-26-02-26-06`). 26-06 la cita; solo vuelve a preguntar si su alcance cambia.
- **La Guarda 5 de la 20.3 se acotó a `runQuery`** (`acotar-guarda-5`), con un control de rebanada no vacía y las dos formas de enlace de mssql.
- **La ida y vuelta UTC de `isIsoDate` se copió en `src/config.js`** en vez de importarse, para evitar un ciclo de `require` (D-06).
- **`runParamQuery` valida todo antes de pedir el pool y no tiene base por omisión** (CLAUDE.md §6.2).

## Desviaciones del plan

### Decidida por Yahir en un punto de control

**1. La Guarda 5 de `tests/controller/PortalOC_Creator.portal-check.test.js` se acotó al cuerpo de `runQuery`.**
- **Encontrado en:** la compuerta G-BASE de la tarea 3, después de `480e4ef`.
- **Problema:** la guarda de la 20.3 prohibía cualquier `request.input(` en todo el archivo, y la tarea 3 exige exactamente uno. La regla 8 del plan no permite cambiar pruebas existentes.
- **Decisión:** «Acotarla a runQuery (Recomendado)» = `acotar-guarda-5`, dada por Yahir el 2026-12-08.
- **Corrección:** la descrita en «La Guarda 5 de la 20.3», más estricta dentro de `runQuery` que la original.
- **Archivos:** `tests/controller/PortalOC_Creator.portal-check.test.js`.
- **Commit:** `07c9dff`.
- **Efecto en la verificación del plan:** `git diff --name-only` desde la base lista cinco archivos y no cuatro. Son los cuatro de `files_modified` más este.

---

**Total de desviaciones:** 1, decidida por Yahir.
**Impacto en el plan:** ninguno en el alcance de los archivos críticos. La desviación toca una prueba, no `src/`.

## Problemas encontrados

- **La falla intermitente de `schedule-force-release` salió en la primera corrida de la compuerta de cierre.** Se resolvió con el protocolo de 26-01: corrida aislada en verde (20/20) y una repetición igual a la referencia.

## Lo que necesitan los planes siguientes

- **26-05:**
  - La consulta «ya está en Sage» va con `runParamQuery(query, { folio: { type: 'VarChar', value }, … }, database)`, con la base de la empresa explícita (`DATABASES`), nunca la de omisión.
  - Lanza antes del pool si la base o un parámetro no son válidos, así que ese documento no se escribe en ese ciclo.
  - El `USE` dentro del lote de `sp_executesql` se confirma en zcl-sql-test con la primera corrida (26-09).
- **26-06:**
  - Cita la sección «La aprobación de los archivos críticos» y toma el primer sha de partida de este archivo.
  - Las anclas A1-A3 y los conteos de arriba deben coincidir antes de tocar `src/background.js`.
  - La compuerta del paso lee `config.foreignDocs?.enabled === true`.
- **26-07:** `.env.example` documenta `FOREIGN_DOCS_ENABLED` y `FOREIGN_DOCS_START_DATE`. Ninguna está en `REQUIRED`.
- **26-09:** la compuerta G-BASE de cierre parte de 1355 verdes de 1363, con los mismos 12 renglones.

## Known Stubs

Ninguno. `runParamQuery` todavía no tiene llamadores a propósito; es una función completa que 26-05 consume. `foreignDocs = { enabled: false, startDate: null }` es el valor de apagado que fija REQ-26-01, no un dato faltante.

## Self-Check: PASSED

- Los cinco archivos existen y git los sigue: `tests/config.foreign-docs.test.js`, `tests/SQLServerConnection.runParamQuery.test.js`, `src/config.js`, `src/utils/SQLServerConnection.js` y `tests/controller/PortalOC_Creator.portal-check.test.js`.
- Los commits `ed6089b`, `8b93dac`, `5eadbe6`, `480e4ef` y `07c9dff` están en `git log`.
- `npx jest tests/config.foreign-docs.test.js tests/SQLServerConnection.runParamQuery.test.js tests/SQLServerConnection.test.js tests/config.daily-summary.test.js tests/controller/PortalOC_Creator.portal-check.test.js` da 149/149.
- `git diff --name-only c81eb24 HEAD -- src/background.js src/controller/CFDI_Downloader.js` sale vacío.

---
*Fase: 26-facturas-de-proveedores-extranjeros-descarga-y-xml*
*Completado: 2026-12-08*
