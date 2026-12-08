---
phase: 26-facturas-de-proveedores-extranjeros-descarga-y-xml
plan: 06
subsystem: ciclo
tags: [background, forResponse, ciclo, extranjeros, interruptor, compuerta, siempre-encendido, archivos-criticos, mutaciones, tdd, visibilidad]

# Dependency graph
requires:
  - phase: 26-02
    provides: "config.foreignDocs = { enabled, startDate } con G9/G10, y la aprobación aprobar-ambos-26-02-26-06 para src/background.js (A1-A3, M1 y M2)"
  - phase: 26-05
    provides: "downloadForeignDocs(index): solo lanza por configuración, no lee config al cargarse ni llama a getCurrentDate, y escribe en ForeignDocs.log"
provides:
  - "El paso downloadForeignDocs en forResponse, entre downloadCFDI y checkPayments, envuelto en withStepTimeout y con un catch que NO relanza"
  - "La compuerta por ejecución config.foreignDocs?.enabled === true y una sola línea [EXTRANJEROS-SKIP] reason=enabled-false por ejecución en ForeignDocs"
  - "tests/services/background.forResponse.foreignDocs.test.js (8 casos, B-01 a B-08): paridad del ciclo apagado/encendido, error, tiempo agotado, un solo reloj y las esperas entre pasos"
  - "ForeignDocs en LOG_TYPES (/logs.html) y la etiqueta «Descargar documentos extranjeros» en STEP_LABELS (/schedule.html)"
affects: [26-07 (documentación de operación: líneas [EXTRANJEROS-SKIP], [ERROR] downloadForeignDocs y [TIMEOUT] step=downloadForeignDocs, y la etiqueta del panel), 26-09 (compuerta G-BASE de cierre desde 1682 de 1690 y prueba negativa de la suite nueva)]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Paso de empresa que no relanza: la estructura del bloque downloadCFDI con el catch sin relanzar de los bloques globales (EOM, reporte, resumen)"
    - "Compuerta por ejecución antes del recorrido de empresas, con encadenamiento opcional, y la espera entre pasos solo dentro de la rama encendida"
    - "Conteo de esperas entre pasos con jest.spyOn(global, 'setTimeout') sobre los temporizadores falsos y un retraso que ningún otro temporizador usa"

key-files:
  created:
    - tests/services/background.forResponse.foreignDocs.test.js
  modified:
    - src/background.js
    - src/services/LogDashboardService.js
    - public/schedule.html
    - tests/integration/timeout-logging.test.js
    - tests/integration/daily-summary-dispatch.test.js
    - tests/services/background.forResponse.stepTimeout.test.js
    - tests/services/background.startChildProcess.timeout.test.js

key-decisions:
  - "src/background.js se editó con la aprobación de 26-02 citada (aprobar-ambos-26-02-26-06), sin volver a preguntar: el archivo no cambió desde su BASE, las tres anclas aparecen una vez y el diff cae solo en A1-A3"
  - "La compuerta se evalúa una vez por ejecución, antes del recorrido de empresas: sin el ?., una config sin la llave lanzaría el TypeError fuera del try de empresa y abortaría la ejecución entera, no solo una empresa (lo confirma M2)"
  - "La espera entre pasos del bloque nuevo va dentro del if: apagado, el ciclo tiene las mismas siete esperas por empresa que hoy (B-08 lo fija con 14 contra 16)"
  - "B-07 exige que el bloque haya corrido en su mitad encendida, para que la cuenta del reloj no pase sin mirar nada; por eso falla en RED"

patterns-established:
  - "Una prueba que cuenta lecturas de una dependencia en un camino condicional prueba primero que ese camino corrió"

requirements-completed: [REQ-26-02, REQ-26-13]

# Metrics
duration: 13min
completed: 2026-12-08
---

# Fase 26 Plan 06: El paso de documentos extranjeros en el ciclo — Resumen

**`forResponse` corre `downloadForeignDocs(i)` en cada empresa entre `downloadCFDI` y `checkPayments` cuando `config.foreignDocs?.enabled === true`. Lo envuelve en `withStepTimeout` con `STEP_TIMEOUT_MS`, y su `catch` registra la falla sin relanzar, así que un error o un tiempo agotado del paso ya no se salta los pagos ni las OCs de esa empresa. Apagado, el paso no corre, queda una sola línea `[EXTRANJEROS-SKIP]` por ejecución y el ciclo nacional conserva sus siete pasos y sus siete esperas. `src/background.js` cambió solo en los tres bloques aprobados en 26-02, M1 y M2 cayeron donde se esperaba y la compuerta G-BASE quedó igual a la referencia, con +8 verdes.**

## Rendimiento

- **Duración:** unos 13 min, de las 17:23:21Z a las 17:36Z.
- **Tareas:** 3 de 3. La tarea 1 no lleva commit, por diseño.
- **Archivos:** 1 creado y 7 modificados, exactamente los ocho de `files_modified`.

## Punto de partida

BASE=4292b39ed8f2a4eb7d3b5a1f4d1d5f985553e185

Rama `feat/proveedores-extranjeros` y árbol limpio (`git status --short` vacío) al empezar.

## La aprobación de src/background.js (tarea 1)

**La cita.** La sección «La aprobación de los archivos críticos» de `26-02-SUMMARY.md` registra:

> **La respuesta literal de Yahir:** «Aprobar los tres (Recomendado)» = `aprobar-ambos-26-02-26-06`

Esa respuesta cubre `src/background.js` en 26-06 con los renglones A1, A2, A3, M1 y M2 de su tabla de alcance. Este plan la cita y no volvió a preguntar.

**El alcance no cambió:**
- **El archivo sigue igual desde la base de 26-02.** Esa base es `c81eb24c39b3b114b0426d606017b51aafdaece0`, el primer `BASE=` de ese resumen. `git diff --name-only c81eb24 HEAD -- src/background.js` dio 0 renglones, y el blob en HEAD es el mismo que en esa base (`b94ab326180c2c58b5a6c5bfb4afe9e046de5bb6`).
- **Las tres anclas aparecen exactamente una vez cada una:**
  - A1: `const { downloadCFDI } = require('./controller/CFDI_Downloader');`
  - A2: `    const tenantIds = config.portal.tenants.map(t => t.id);`
  - A3: el renglón en blanco, `            {` y `                const __step = 'checkPayments';`
- **La tarea 3 no necesitó nada fuera de A1-A3,** ni otra mutación que M1 y M2. El diff final lo confirma: tres bloques y 0 renglones borrados.

### Los cinco puntos del hook para este diff

| # | Punto | Evidencia |
|---|---|---|
| 1 | Justificado bajo fase activa | REQ-26-02 y D-05/D-30 de `26-CONTEXT.md` nombran el archivo y el lugar exacto, entre `downloadCFDI` y `checkPayments`. La fase 26 está activa |
| 2 | Temporizadores y listeners | El único `setTimeout(` nuevo es `await new Promise(resolve => setTimeout(resolve, delay));` dentro de la rama encendida. Es la espera entre pasos que D-31 permite de forma explícita desde la aclaración del 7-dic, la misma que separa a los otros siete pasos: acotada por `delay`, esperada con `await` y sin nada que limpiar después. Con el interruptor apagado no corre: B-08 cuenta 14 esperas apagado y 16 encendido. `setTimeout(` pasa de 9 a 10 y las esperas de 7 a 8. `setInterval\|addListener\|new EventEmitter` da 0 en la base y 0 en HEAD. No hay `Map`/`Set` de módulo ni proceso hijo nuevos |
| 3 | Firmas compartidas | `async function forResponse(options = {})` aparece 1 vez y el archivo tiene 0 renglones borrados, así que la firma no cambia. El controlador es nuevo (26-05) y ningún ayudante compartido cambió |
| 4 | Tiers de tiempo | El paso usa `config.schedule.stepTimeoutMs`, como los demás. Ningún tier ni guarda se mueve: `src/config.js` no se tocó. Encendido, el peor caso crece un paso y una espera por empresa, y el candado de 14 min sigue liberando una ejecución atorada |
| 5 | Aprobación explícita | `aprobar-ambos-26-02-26-06`, citada arriba |

## Cómo se aplicó el cambio crítico

- **El hook de Edit está vivo.** El intento de A1 con la herramienta Edit quedó bloqueado por `pre-edit-critical` («[pre-edit-critical] BLOCKED — about to edit a load-bearing file»), y el archivo no cambió (`git diff --exit-code` dio 0).
- **Un script `node` anclado aplicó A1-A3.** Vive en un directorio de `mktemp -d` del scratchpad de la sesión, fuera del repo, junto a los dos bloques de texto que inserta. Antes de escribir comprueba tres cosas: que `SAGECONNECT_HOOKS_BYPASS=1` venga en ese mismo comando, que el blob del archivo sea el esperado y que cada ancla aparezca exactamente una vez. Reemplaza sin interpretar `$` y escribe una sola vez al final. Nunca se usó sed ni perl.
- **Las negativas del script, probadas antes de usarlo:**
  - sin la variable, aborta con exit 2;
  - con un blob equivocado, también aborta con exit 2.

  En los dos casos el archivo quedó intacto.
- **La variable nunca quedó en la sesión.** Apareció solo en cuatro comandos individuales, todos sobre `src/background.js`: la negativa del blob equivocado, `aplicar`, `m1` y `m2`. Nunca se exportó, y `${SAGECONNECT_HOOKS_BYPASS:-no definida}` dio «no definida» después de cada uno.
- **Las revisiones de los hooks se hicieron a mano**, porque con este procedimiento los hooks de Edit/Write no corren sobre el archivo:
  - la tabla de los cinco puntos;
  - los conteos de abajo;
  - la revisión always-on del punto 2. `pre-write-always-on` habría bloqueado el `setTimeout(` nuevo, porque el bloque no trae ninguna palabra de su lista de limpieza (M-11 lo anticipaba). El comentario sobre la espera dice que es la misma de los otros siete, acotada y con `await`, y que va dentro del `if`.

## src/background.js antes y después

Todos con el archivo como último argumento:

| Cadena | BASE | HEAD |
|---|---|---|
| renglones | 959 | 1004 |
| `await withStepTimeout(` (renglones) | 10 | 11 |
| `setTimeout(` (ocurrencias) | 9 | 10 |
| `await new Promise(resolve => setTimeout(resolve, delay));` (renglones) | 7 | 8 |
| `__step = '` (renglones) | 10 | 11 |
| `throw stepErr` (renglones) | 7 | 7 |
| `getCurrentDate(` (ocurrencias) | 1 | 1 |
| `config.foreignDocs?.enabled === true` | 0 | 1 |
| `EXTRANJEROS-SKIP` | 0 | 1 |
| `foreign` (sin distinguir mayúsculas, renglones) | 0 | 11 |
| `setInterval\|addListener\|new EventEmitter` | 0 | 0 |

- **Los bloques del diff (revisión manual del hook crítico)** son tres, en las zonas aprobadas: `@@ -4,0 +5 @@` (tras L4), `@@ -107,0 +109,8 @@` (antes de L108) y `@@ -187,0 +197,36 @@` (antes de L188). Renglones borrados: 0.
- **Orden en el fuente:** `withStepTimeout(downloadCFDI(i)` < `withStepTimeout(downloadForeignDocs(i)` < `withStepTimeout(checkPayments(i)` imprime `true`.
- **Regla 7:** ningún comentario nuevo escribe `await withStepTimeout(`, `getCurrentDate(`, `throw stepErr`, `__step = '`, `setTimeout(` ni `EXTRANJEROS-SKIP`. Por eso los conteos suben exactamente por el código.
- **Blob:** `b94ab32…` → `8b8b995d3f57758e06eea1f49ce5b5c845e4f7c0`.
- **Fuera de alcance, intactos:** `git diff --name-only BASE HEAD -- src/config.js src/utils/SQLServerConnection.js src/controller/CFDI_Downloader.js src/controller/ForeignDocs_Downloader.js` sale vacío.

## Las suites

**RED (`f46f383`).**
- **Contra el `background.js` de ese momento caen los 8 casos de la suite nueva**, cada uno por la razón prevista:
  - B-01 a B-03, por la línea `[EXTRANJEROS-SKIP]` que falta. Su aserción «no se llama» sí pasó.
  - B-04 a B-07, porque `downloadForeignDocs` no se llama.
  - B-08, por 14 esperas encendido, donde se esperaban 16. Las dos mitades apagadas ya daban 14, lo que demuestra que el espía cuenta bien.
- **En `timeout-logging` solo cae la guarda de conteo** (9 en rojo y 15 en verde en las dos suites).
- **Las tres suites con el doble nuevo siguen verdes:** 21/21.
- **Diff:**
  - `timeout-logging` cambia solo en L240, L245 y tras L256 (`-U0`);
  - las otras tres suites dan `1	0` en `--numstat`;
  - ningún renglón agregado a `timeout-logging` contiene `await withStepTimeout(`.

**GREEN (`2bc22d8`).** Las siete suites del `<verify>` dan 74/74. `eom-dispatch` y `payment-report-dispatch` no simulan ningún controlador: tienen 0 `jest.mock` de `src/controller` y 0 menciones de `ForeignDocs`. Así que cargan el `ForeignDocs_Downloader` real dentro del ciclo, y que sigan verdes prueba que el controlador carga sin errores con dobles de config incompletos.

| Caso | Qué fija |
|---|---|
| B-01, B-02, B-03 | Sin la llave, con `enabled: false` y con `enabled: 'true'` (texto): no se llama, hay exactamente una llamada `['ForeignDocs', 'info', '[EXTRANJEROS-SKIP] reason=enabled-false']` con dos empresas, emitida antes del primer `buildProvidersXML`, y `startStep` recibe los 7 pasos por empresa en orden |
| B-04 | Encendido: `[[0], [1]]`; por empresa, `downloadCFDI(i)` < `downloadForeignDocs(i)` < `checkPayments(i)` por `invocationCallOrder`; `startStep` con 8 pasos y el nuevo en tercer lugar; `endStep` con `{ error: null }`; el evento de progreso, `[START]` y `[COMPLETE]`; ninguna línea de omitido |
| B-05 | El paso rechaza con `portal caído`: los siete pasos nacionales corren en las dos empresas; `[ERROR] downloadForeignDocs falló para el índice 0: portal caído` y la del índice 1, en `ForResponse` y en `error`; `endStep` con `{ error: 'portal caído' }`; ninguna línea `[ERROR] Error procesando el índice` ni evento `error`; `[TENANT-COMPLETE]` en las dos |
| B-06 | `stepTimeoutMs: 1000` y un paso que nunca resuelve, con la receta de avances de 1001 ms: dos líneas `[TIMEOUT] step=downloadForeignDocs tenant=T1/T2 url=n/a durationMs=1000 err=Step timeout after 1s — …`, sus dos `[ERROR]` y `checkPayments` en las dos empresas |
| B-07 | `getCurrentDate` una vez por ejecución, apagado y encendido, con la prueba de que el bloque corrió en la segunda |
| B-08 | Con `operationDelayMs: 7`, las llamadas a `setTimeout` con 7 ms son 14 sin la llave, 14 con `enabled: false` y 16 encendido |

## Mutaciones

Se aplicaron después del commit GREEN, con el árbol limpio y el índice vacío, con el mismo script anclado. Cada una verificó el blob de HEAD (`8b8b995…`) antes de escribir. Sobre cada una corrieron las siete suites del `<verify>` (74 casos).

| Mutación | Cambio | Previsto | En rojo |
|---|---|---|---|
| M1 | `throw stepErr;` al final del `catch` nuevo | B-05 | **B-05** y B-06 (2 de 74). En B-05, `checkPayments` quedó con `[]`: el `catch` de empresa se saltó el resto, que es exactamente lo que REQ-26-02 prohíbe |
| M2 | La compuerta sin `?.` (`config.foreignDocs.enabled === true`) | B-01 y `daily-summary-dispatch` | **B-01** y los **7** casos de `daily-summary-dispatch`, más B-07 y B-08 (su primera corrida no trae la llave) y 4 de `background.forResponse.stepTimeout` (su doble tampoco la trae): 14 de 74 |

- **Detalle de M2.** B-01 rechaza con `TypeError: Cannot read properties of undefined (reading 'enabled')`. B-02 y B-03 siguen verdes porque traen la llave. `eom-dispatch` y `payment-report-dispatch` siguen verdes porque no corren `forResponse`.
- **Restauración.** Después de cada una, `git checkout -- src/background.js` y `git diff --exit-code -- src/background.js` dieron **0**. El blob volvió a ser el de HEAD (`8b8b995d3f57758e06eea1f49ce5b5c845e4f7c0`) y el índice quedó vacío. Ninguna mutación entró al índice.

## Visibilidad (D-36)

- `src/services/LogDashboardService.js`: `'ForeignDocs',` en el renglón siguiente a `'CFDI_Downloader',`. El conteo da 1.
- `public/schedule.html`: `downloadForeignDocs: 'Descargar documentos extranjeros',` en el renglón siguiente a `downloadCFDI: 'Descargar CFDIs',`. El conteo da 1.
- Las dos ediciones fueron con Edit y pasaron los hooks: `pre-edit-gsd-guard` vio la fase activa y `pre-write-always-on` no encontró primitivas.
- Ninguna prueba nombra `LogDashboardService`, `LOG_TYPES` ni `STEP_LABELS`. La única que menciona `schedule.html`, `tests/api/operations-routes.test.js`, da 8/8.

## Compuerta G-BASE

Se corrió el comando literal de `26-01-PLAN.md` `<verification>` sobre el HEAD final (`ac12962`), con las mutaciones ya restauradas. Solo su JSON temporal se escribió en el scratchpad de la sesión. La primera corrida dio exactamente la referencia:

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
TOTAL 6 suites rojas / 7 pruebas rojas / 1 saltadas / 1682 verdes / 1690
```

- **Referencia:** `diff` de los 12 primeros renglones contra la lista de `26-01-SUMMARY.md`: vacío (`IGUALES`).
- **TOTAL:** respecto del cierre de 26-05 (1674 de 1682), solo crecen los verdes y el total: +8 en cada uno, los 8 casos de la suite nueva.
- **Intermitentes:** no salió ninguna.

## Commits de las tareas

1. **Tarea 1, la aprobación de 26-02 citada y el alcance confirmado:** sin commit, por diseño.
2. **Tarea 2, la paridad del ciclo en rojo y los dobles del controlador:** `f46f383` (test), con los cinco archivos de pruebas.
3. **Tarea 3, el paso en el ciclo:** `2bc22d8` (feat), solo `src/background.js`. El cuerpo explica:
   - el `catch` sin relanzar;
   - la compuerta con `?.`;
   - la línea única de omitido;
   - que la única espera nueva es la misma que hay entre los otros pasos, y cómo queda acotada.
4. **Tarea 3, la visibilidad:** `ac12962` (feat), `src/services/LogDashboardService.js` y `public/schedule.html`.

**Revisiones antes de cada commit.** Antes de cada uno de los tres corrieron las dos revisiones de redacción, sobre el índice y sobre el mensaje:
- la de HANDOFF §1, con el patrón leído de ese archivo en cada corrida, dio `OK`;
- la de términos de §2 y rutas de esta máquina dio `0`.

El ayudante se probó antes con un mensaje de control que sí debía caer, y cayó.

**Al cerrar:**
- Ninguno lleva `Co-Authored-By` ni trailer de Notion (0 y 0 en `git log --format=%B BASE..HEAD`), y ninguno borra archivos.
- `git log --format=%B BASE..HEAD` y el diff completo vuelven a pasar las dos revisiones.
- `git diff --name-only BASE HEAD` lista exactamente los ocho archivos de `files_modified`.

## TDD Gate Compliance

- **RED:** `test(26-06)` `f46f383`, con 8 de 8 casos nuevos en rojo y la guarda de conteo.
- **GREEN:** `feat(26-06)` `2bc22d8`, con 74/74 en las siete suites.
- **Visibilidad:** `ac12962` va después y no es parte del ciclo TDD.
- No hizo falta un commit de refactor.

## Hooks

- **`pre-edit-critical`** bloqueó el Edit sobre `src/background.js`, como prevé el procedimiento.
- **Ningún otro hook bloqueó nada.** `pre-edit-gsd-guard` y `pre-write-always-on` dejaron pasar las ediciones de `tests/`, `src/services/LogDashboardService.js` y `public/schedule.html`. `pre-bash-destructive` no se disparó: las restauraciones usaron `git checkout -- <archivo>`, que no está en su lista, y nunca se usó `rm -rf`.

## Decisiones

- **La aprobación de 26-02 se citó y no se volvió a preguntar.** El archivo seguía igual desde su base, cada ancla aparecía una vez y el diff quedó en A1-A3.
- **La compuerta se evalúa una vez, antes del recorrido de empresas (M-9), con `?.`.** M2 muestra qué protege: sin el `?.`, una config sin la llave hace que `forResponse` entero rechace con un `TypeError`, porque la compuerta está fuera del `try` de empresa, y no solo que se salten pasos. Es más grave que el caso que describe el Resumen 2 de `26-PATTERNS.md`, que suponía la compuerta dentro del bucle.
- **La espera nueva va dentro del `if`.** Apagado, el ciclo dura lo mismo que hoy (REQ-26-16), y B-08 lo fija.
- **B-07 exige que el bloque haya corrido en su mitad encendida.** Sin eso, la cuenta del reloj pasaría aunque el bloque no existiera.

## Desviaciones del plan

### Menores, dentro de los archivos del plan

- **Un caso más que los del plan, B-08.** Cuenta las esperas entre pasos: 14 apagado (sin la llave y con `enabled: false`) y 16 encendido. Fija la verdad «el ciclo nacional no cambia ni en pasos ni en esperas» de los must_haves, que B-01 a B-03 solo cubrían en pasos. Una mutación que sacara la espera del `if` lo pondría en rojo.
- **B-06 afirma las dos líneas `[TIMEOUT]`** (T1 y T2) y sus dos `[ERROR]`. El plan pedía solo la de T1.
- **B-07 también cae en RED.** La nota S-6 de la cabecera lo dice, junto con B-08. El plan listaba B-01 a B-06.
- **Un comentario de una línea sobre la espera nueva,** dentro del bloque A3 aprobado. Documenta por qué es segura en el régimen siempre encendido: la misma de los otros siete, acotada, con `await` y dentro del `if`. Respeta la regla 7, y los conteos lo confirman.
- **La compuerta de A2 va con llaves** (`if (!foreignDocsEnabled) { … }`), como pide la tarea 3 del plan. La tabla de 26-02 la escribió sin llaves. Mismo lugar, misma semántica y mismo alcance.
- **M2 tumbó más de lo previsto.** Además de B-01 y `daily-summary-dispatch`, cayeron B-07, B-08 y 4 casos de `background.forResponse.stepTimeout`. Es coherente con el `TypeError` fuera del `try` de empresa: toda suite que corre `forResponse` sin la llave cae.

---

**Total de desviaciones:** 0 de regla 1-4; 6 menores.
**Impacto en el plan:** ninguno. Ningún archivo fuera de `files_modified`, y en `src/background.js` ningún renglón fuera de A1-A3.

## Problemas encontrados

- **Un filtro mío no capturó la salida de una corrida de apoyo.** Fue la de `operations-routes`: en zsh, la variable sin comillas no se separa en palabras y Jest recibió una ruta con un espacio al final. No fue un hook. Corrida aparte, la suite da 8/8.

## Lo que necesitan los planes siguientes

- **26-07 (documentación de operación):**
  - **Apagado,** `ForeignDocs.log` recibe una sola línea `[EXTRANJEROS-SKIP] reason=enabled-false` por ejecución.
  - **Encendido,** en `ForResponse.log` quedan `[START] Iniciando downloadForeignDocs para el índice N` y `[COMPLETE] …`. Si falla, `[ERROR] downloadForeignDocs falló para el índice N: <mensaje>`. Si se le acaba el tiempo, también `[TIMEOUT] step=downloadForeignDocs tenant=<id> url=n/a durationMs=<ms> err=Step timeout…`.
  - **El panel** muestra el paso como «Descargar documentos extranjeros», tercero de ocho por empresa.
  - **`/logs.html`** lista `ForeignDocs`.
  - **Encendido, el ciclo crece** un paso y una espera por empresa.
- **26-09:**
  - **La compuerta G-BASE de cierre** parte de 1682 verdes de 1690, con los mismos 12 renglones.
  - **La prueba negativa de `tests/services/background.forResponse.foreignDocs.test.js`:** contra el `background.js` de origin/master deben caer sus 8 casos, como en el RED de `f46f383`.
  - **Encender el interruptor en zcl-rds-test** es parte de su prueba, no de este plan.

## Known Stubs

Ninguno. Los dos renglones agregados que casan con la búsqueda de marcadores (`TODO|FIXME|placeholder|coming soon|not available`, sin distinguir mayúsculas) son falsos positivos: «Todos los procesos completados», en las aserciones de B-05.

## Self-Check: PASSED

- Los ocho archivos existen y git los sigue: `tests/services/background.forResponse.foreignDocs.test.js`, `src/background.js`, `src/services/LogDashboardService.js`, `public/schedule.html`, `tests/integration/timeout-logging.test.js`, `tests/integration/daily-summary-dispatch.test.js`, `tests/services/background.forResponse.stepTimeout.test.js` y `tests/services/background.startChildProcess.timeout.test.js`.
- Los commits `f46f383`, `2bc22d8` y `ac12962` están en `git log`.
- Las siete suites del `<verify>` de la tarea 3 dan 74/74 sobre HEAD.
- `git diff --exit-code -- src/background.js` sale con 0, y `git status --short` estaba vacío antes de escribir este resumen.

---
*Fase: 26-facturas-de-proveedores-extranjeros-descarga-y-xml*
*Completado: 2026-12-08*
