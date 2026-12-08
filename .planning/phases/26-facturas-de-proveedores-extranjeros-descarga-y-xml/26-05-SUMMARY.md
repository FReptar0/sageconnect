---
phase: 26-facturas-de-proveedores-extranjeros-descarga-y-xml
plan: 05
subsystem: controller
tags: [controlador, extranjeros, runParamQuery, parametros, escritura-atomica, tmp-rename, avisos, resumen, presupuesto, siempre-encendido, mutaciones, tdd]

# Dependency graph
requires:
  - phase: 26-02
    provides: "runParamQuery(query, params, database) y config.foreignDocs = { enabled, startDate }"
  - phase: 26-03
    provides: "getForeignInvoices y getForeignCreditNotes: devuelven los items del portal tal cual y nunca lanzan"
  - phase: 26-04
    provides: "ForeignXmlBuilder (buildForeignXml con sus code de dato, mexicoDayOf, formatMexicoDateTime, formatAmount, extractDatosAdicionales, firstBankAccount, isRealIsoDate) y la línea base de la compuerta: 1614 verdes de 1622"
provides:
  - "src/controller/ForeignDocs_Downloader.js: downloadForeignDocs(index) → { tenant, corte, cuenta, documentos }, EXISTENCIA (PROVISIONAL, congelada) y FOLIO_MAX_LENGTH = 22"
  - "Las líneas [EXTRANJEROS] y [EXTRANJEROS-AVISO] de ForeignDocs.log (D-16), más [EXTRANJEROS-TMP] cuando un temporal no se puede borrar"
  - "tests/helpers/foreignDocsFakes.js: createSageParamDb, createProviderPortal, makeForeignItem, makeForeignProvider, EXTRANJEROS_LINE, AVISO_LINE, parseResumen, parseAviso y logLines"
  - "tests/controller/ForeignDocs_Downloader.test.js (52 casos) y tests/controller/ForeignDocs_Downloader.escritura.test.js (8 casos)"
affects: [26-06 (el paso en background.js consume downloadForeignDocs, que solo lanza por configuración), 26-07 (el script de ensayo imprime documentos[] y necesita cambiar solo el destino de la escritura), 26-08 (sustituye EXISTENCIA y quizá FOLIO_MAX_LENGTH con la consulta de Hortensia), 26-09 (compuerta G-BASE de cierre y prueba negativa)]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Lazo por documento con un registro { resultado, motivo } y una línea por anomalía, al estilo de filterNotInSage"
    - "Escritura atómica asíncrona: .tmp al final del nombre y rename; en el catch, unlink del temporal ignorando solo ENOENT"
    - "Caché de proveedores e IdBase memorizados dentro de la llamada, sin estado de módulo"
    - "Tope de tiempo por comparación con Date.now() antes de cada documento, sin temporizador"
    - "Modelo de runParamQuery que exige la base de cada tabla y lanza si un valor aparece pegado en el texto del SQL"

key-files:
  created:
    - src/controller/ForeignDocs_Downloader.js
    - tests/helpers/foreignDocsFakes.js
    - tests/controller/ForeignDocs_Downloader.test.js
    - tests/controller/ForeignDocs_Downloader.escritura.test.js
  modified: []

key-decisions:
  - "La consulta de existencia es PROVISIONAL (D-08): IDVEND + IDINVC en APIBH con ERRENTRY = 0, y VDCODE + INVNUMBER / CRNNUMBER en POINVH1 / POCRNH1, con proveedor y folio como parámetros VarChar contra la base de la empresa. La sustituye la de Hortensia en 26-08"
  - "proveedor-distinto también cuando el proveedor del portal no trae external_id y el documento sí trae clave: la addenda saldría con external_id vacío y el importador no encontraría al proveedor. Falla cerrado; el plan solo pedía «no vacío y distinto»"
  - "Un error del builder sin code conocido se registra como error-escritura: el XML no se pudo producir, el documento no se escribe y el aviso va en error"
  - "Si el borrado del .tmp falla con algo distinto de ENOENT, queda una línea [EXTRANJEROS-TMP] archivo=<…> error=<…> en warn; el aviso del documento lleva el error original"
  - "documentos[] sigue el contrato de nueve campos; el detalle de cada aviso solo va en su línea de log"

patterns-established:
  - "Las suites del controlador cargan el módulo dentro de cada caso: contra origin/master cada caso falla por sí solo (S-6), en vez de que la suite truene al cargarse"

requirements-completed: [REQ-26-03, REQ-26-04, REQ-26-06, REQ-26-07, REQ-26-12, REQ-26-13]

# Metrics
duration: 25min
completed: 2026-12-08
---

# Fase 26 Plan 05: ForeignDocs_Downloader, el paso que lleva las extranjeras a la carpeta del importador — Resumen

**`downloadForeignDocs(index)` lista las facturas y notas de crédito extranjeras de una empresa. Descarta las creadas antes de la fecha de corte, en hora de México, y las que ya están en Sage. Para esto consulta proveedor + folio como parámetros VarChar contra la base de la empresa, antes del GET del proveedor. Aparta con su aviso lo que el importador no podría registrar y escribe cada XML como `EXT_<id>.xml.tmp` antes de renombrarlo, así que nunca queda un archivo a medias a la vista. Al final deja una línea `[EXTRANJEROS]` cuyos contadores parten el lote. No tiene temporizadores ni estado de módulo. Las tres mutaciones del plan ponen en rojo justo lo previsto, y la compuerta G-BASE queda igual a la referencia, con +60 verdes.**

## Rendimiento

- **Duración:** unos 25 min, de las 16:54:32Z a las 17:19Z.
- **Tareas:** 2 de 2.
- **Archivos:** 4 creados, exactamente los de `files_modified`; ninguno modificado.

## Punto de partida

BASE=043287585aa8d3232080f818469490fde5db33ec

Rama `feat/proveedores-extranjeros` y árbol limpio (`git status --short` vacío) al empezar. `git diff --name-only BASE HEAD` lista exactamente los cuatro archivos de `files_modified`.

## Logros

- **REQ-26-03 y REQ-26-04, la parte del paso.** El corte compara el día de creación (`metadata.created_at`) en hora de México con `FOREIGN_DOCS_START_DATE`. Un documento creado el 30-nov a las 23:59:59 de México queda fuera, aunque en UTC ya sea 1-dic, y uno creado el 1-dic a las 00:00 entra (C-02). La nota NCEXT001 del sandbox, en estado `APPLIED`, se escribe con `TipoDeComprobante="E"`, y su archivo es byte a byte el de `buildForeignXml` (C-15).
- **REQ-26-06, con la consulta provisional.**
  - Lo que ya está en Sage no se escribe ni gasta el GET del proveedor (C-03).
  - El folio `O'NEIL-"01"` viaja como `{ type: 'VarChar', value }` contra `COPDAT` y no aparece en el texto del SQL (C-04).
  - Una consulta que falla aparta solo a su documento, con `error-sql` en `error` (C-05).
  - Falta la consulta de Hortensia, que integra 26-08.
- **REQ-26-07.** Cada revisión tiene su caso y su aviso con el folio y el motivo (C-06 a C-14). Sin OC sí se escribe, con `OrdenCompra=""` y aviso `sin-oc` (C-10). El largo máximo del folio es provisional, como la consulta.
- **REQ-26-12.** En una carpeta temporal real queda `EXT_<id>.xml` sin ningún `.tmp`, y dos escrituras dejan un solo archivo. Si falla el renombrado o la escritura, el `.tmp` se borra y queda aviso `error-escritura` (E-01 a E-07).
- **REQ-26-13.** La línea `[EXTRANJEROS]` trae los contadores, y la partición se cumple en un lote con un caso de cada resultado (C-16). Los valores del portal van escapados y cortados a 64 caracteres (C-19).
- **D-32.** La revisión en Sage va antes del GET (C-01, C-03 y M2). El lazo deja de admitir documentos al 80 % de `stepTimeoutMs`, con `corte=presupuesto` (C-17).
- **D-17 y D-31.** El caché de proveedores y el IdBase viven en la llamada. Un aviso se repite en cada ciclo (C-09), y el GET se repite en la llamada siguiente (C-12b). La config y la empresa se leen en cada llamada (C-18). La fuente no tiene temporizadores, listeners, `console.log`, `runQuery` ni `Map`/`Set` de módulo (C-20a).

## El orden por documento

Facturas primero y luego notas, en serie. Cada documento termina en el primer paso que lo aparta:

| Paso | Revisión | Resultado si la falla | ¿Toca Sage o el portal? |
|---|---|---|---|
| 0 | `Date.now()` ≥ inicio + 80 % de `stepTimeoutMs` | `sin-procesar` (este y los siguientes), `corte=presupuesto` | no |
| 1 | `mexicoDayOf(created_at)` nulo / antes de la fecha de corte | `fecha-invalida` / `antes-del-corte` | no |
| 2 | `id` de 24 hexadecimales | `id-invalido` | no (ni el disco) |
| 3 | folio recortado vacío / más largo que `FOLIO_MAX_LENGTH` | `sin-folio` / `folio-largo` | no |
| 4 | `formatAmount(total)`, moneda de tres letras, `formatMexicoDateTime(date)` | `total-invalido`, `moneda-invalida`, `fecha-invalida` | no |
| 5 | `provider_id` de 24 hexadecimales; clave del documento o, si falta, la del proveedor | `sin-proveedor` (o `error-portal` si el GET falla) | GET solo si el documento no trae clave |
| 6 | `existsInSage` | `ya-en-sage`, o `error-sql` si lanza | SQL en la base de la empresa |
| 7 | GET del proveedor (si no se pidió en 5); su clave igual a la revisada; una cuenta con `value` | `error-portal`, `proveedor-distinto`, `sin-cuenta` | GET, uno por proveedor y llamada |
| 8 | IdBase, una vez por llamada | `error-sql` / `sin-idbase` | SQL en FESA |
| 9 | `buildForeignXml`, carpeta, `.tmp` y renombrado | el `code` del builder, o `error-escritura` | disco |

Si pasa todo, el resultado es `escrito`, con motivo `sin-oc` cuando `extractDatosAdicionales(...).ordenCompra` sale vacía.

## Las dos líneas de log (formato final)

En `ForeignDocs.log`, con `logGenerator('ForeignDocs', …)`:

```
[EXTRANJEROS] tenant=<id> facturas=<n> notas=<n> antes_del_corte=<n> ya_en_sage=<n> escritos=<n> sin_oc=<n> avisos=<n> error_sql=<n> sin_procesar=<n> corte=<completo|presupuesto> ms=<n>
[EXTRANJEROS-AVISO] tenant=<id> tipo=<I|E> folio=<valorLog> proveedor=<valorLog o -> id=<idLog> motivo=<motivo>[ detalle=<valorLog>]
```

- **La línea de resumen** va en `warn` si `avisos + error_sql + sin_oc > 0` o si `corte=presupuesto`; si no, en `info`. Los contadores parten el lote: `facturas + notas = antes_del_corte + ya_en_sage + escritos + avisos + error_sql + sin_procesar`, y `sin_oc` cuenta los escritos sin OC. Ejemplo exacto de C-16: `[EXTRANJEROS] tenant=T1 facturas=7 notas=2 antes_del_corte=1 ya_en_sage=1 escritos=3 sin_oc=1 avisos=2 error_sql=1 sin_procesar=1 corte=presupuesto ms=240000`, en `warn`.
- **Avisos.** Hay una línea por anomalía: los motivos de la tabla siguiente y `sin-oc`. Lo escrito, lo que ya está en Sage, lo anterior al corte y lo `sin-procesar` solo suman. Los valores del portal pasan por `valorLog` (`JSON.stringify(String(v).slice(0, 64))`) y el id por `idLog`. La línea trae tenant, tipo, folio, clave del proveedor, id y motivo; nunca cuenta, CLABE, correo ni teléfono (T-26-27).
- **Tercera línea, solo si falla el borrado de un temporal:** `[EXTRANJEROS-TMP] archivo=<valorLog> error=<valorLog>`, en `warn` (ver decisiones).

## Los motivos y su nivel

| Motivo | Resultado | Nivel | `detalle` |
|---|---|---|---|
| `fecha-invalida` | `aviso` | warn | `"created_at"` o `"date"` |
| `id-invalido` | `aviso` | warn | — (el id ya va escapado en `id=`) |
| `sin-folio` | `aviso` | warn | — |
| `folio-largo` | `aviso` | warn | `"largo=<n> maximo=22"` |
| `total-invalido` | `aviso` | warn | el total recibido |
| `moneda-invalida` | `aviso` | warn | la moneda recibida |
| `sin-proveedor` | `aviso` | warn | — |
| `error-portal` | `aviso` | **error** | mensaje del error del GET |
| `proveedor-distinto` | `aviso` | warn | el `external_id` del proveedor (puede ser `""`) |
| `sin-cuenta` | `aviso` | warn | — |
| `sin-idbase` | `aviso` | warn | `"rfc=<RFC de la empresa>"` |
| `error-escritura` | `aviso` | **error** | mensaje del error |
| `error-sql` | `error-sql` | **error** | mensaje del error |
| `sin-oc` | `escrito` | warn | — |

## La consulta provisional y sus columnas supuestas

`EXISTENCIA` está congelada en profundidad y lleva `provisional: true`. El comentario del código dice que la sustituye la consulta de Hortensia en 26-08 y que los tipos y largos se confirman en zcl-sql-test con `foreign-docs-query.js` (D-09, D-34). La consulta devuelve un solo renglón:

```sql
SELECT CASE WHEN EXISTS (SELECT 1 FROM APIBH WHERE IDVEND = @vendor AND IDINVC = @folio AND ERRENTRY = 0) OR EXISTS (SELECT 1 FROM POINVH1 WHERE VDCODE = @vendor AND INVNUMBER = @folio) OR EXISTS (SELECT 1 FROM POCRNH1 WHERE VDCODE = @vendor AND CRNNUMBER = @folio) THEN 1 ELSE 0 END AS existe
```

| Tabla | Columna | Parámetro | Tipo supuesto | Largo supuesto |
|---|---|---|---|---|
| `APIBH` | `IDVEND` | `vendor` | `char` | 12 |
| `APIBH` | `IDINVC` | `folio` | `char` | 22 |
| `POINVH1` | `VDCODE` | `vendor` | `char` | 12 |
| `POINVH1` | `INVNUMBER` | `folio` | `char` | 22 |
| `POCRNH1` | `VDCODE` | `vendor` | `char` | 12 |
| `POCRNH1` | `CRNNUMBER` | `folio` | `char` | 22 |

- **`paramTipos`:** `{ vendor: 'VarChar', folio: 'VarChar' }`. Son columnas `char` (D-34), así que SQL Server no tiene que convertir la columna.
- **`FOLIO_MAX_LENGTH = 22`:** el menor largo de las columnas de folio. C-20c fija esa relación, el VarChar de las columnas `char` y que cada tabla y cada `columna = @parametro` aparezcan en el SQL.
- **Proveedor y folio** se recortan antes de consultar. La comparación ignora los espacios finales de un `char`, y con intercalación CI también las mayúsculas; el modelo de pruebas compara igual.
- **El IdBase** usa `IDBASE_SQL`: la consulta nacional de `CFDI_Downloader.js` con `Valor = @rfc`, siempre contra `'FESA'`.
- Ninguna de las dos constantes interpola nada (C-20b), y `runParamQuery(` aparece en exactamente dos renglones del archivo.

## Las suites (tarea 1)

- **`tests/helpers/foreignDocsFakes.js`** calca `getTypesCfdiFakes.js`: no termina en `.test.js` y carga con node (`node -e` de aceptación: `true`).
  - `createSageParamDb` modela la base real (D-22):
    - la consulta de existencia solo existe en `tenantDb` y FESAPARAM solo en `FESA`; en otra base lanza `Invalid object name`;
    - compara con `sqlEquals` (sin espacios finales, CI);
    - una fila de APIBH con `ERRENTRY` distinto de 0 no cuenta si el SQL filtra por `ERRENTRY = 0`;
    - lanza si el folio, el proveedor o el RFC aparecen pegados en el SQL.
  - `createProviderPortal` modela el GET del proveedor: 404 para un id desconocido, el estado o el código de red de `failures`, y «URL no modelada» para todo lo demás.
- **`tests/controller/ForeignDocs_Downloader.test.js`**, 52 casos (C-01 a C-20):
  - la config simulada de `<behavior>`;
  - el reloj, un espía de `Date.now` sobre la variable `ahora`;
  - `ForeignXmlBuilder` real;
  - una subcarpeta de la carpeta temporal por caso, y la carpeta temporal se borra en `afterAll`.
- **`tests/controller/ForeignDocs_Downloader.escritura.test.js`**, 8 casos (E-01 a E-07). Los espías de `fs.promises` solo interceptan dentro de la carpeta del caso.
- **RED (`20ef300`):** 60 de 60 en rojo. 58 caen por `Cannot find module '../../src/controller/ForeignDocs_Downloader'`, y C-20a y C-20b por el `ENOENT` del fuente. `node --check` de los tres archivos sale con 0. El controlador se carga dentro de cada caso, así que cada uno falla por sí solo.

## El controlador (tarea 2)

**GREEN (`c450203`):** `npx jest tests/controller/ForeignDocs_Downloader tests/utils/ForeignXmlBuilder tests/utils/GetTypesCFDI` da `Test Suites: 9 passed` y `Tests: 381 passed, 381 total`. Las dos suites nuevas dan 60/60.

| Criterio | Esperado | Medido |
|---|---|---|
| regex del hook (`setTimeout\(\|setInterval\(\|addListener\|new EventEmitter\|child_process\|axios\.create\|console\.log`) | 0 | 0 |
| `Map`/`Set` de módulo (`^(const\|let\|var)\s[^=]*=\s*new (Map\|Set)\(`) | nada | nada; con un control positivo la búsqueda sí detecta la columna 0 |
| `runQuery(` | 0 | 0 |
| `runParamQuery(` | 2 | 2 |
| `PROVISIONAL` | ≥ 1 | 2 |
| `fs.promises.rename(` | 1 | 1 |
| renglones | ≥ 200 | 474 |
| `git diff --name-only fd2ffb8 HEAD -- src/controller/CFDI_Downloader.js src/background.js` | vacío | vacío |

## Mutaciones

Se aplicaron después del commit GREEN con un script anclado en el scratchpad de la sesión. El script no escribe si el ancla no aparece exactamente una vez, y cada mutación se corrió con el archivo igual a HEAD y el índice vacío. Después de cada una, `git checkout -- src/controller/ForeignDocs_Downloader.js` y `git diff --exit-code` dieron **0**, y el índice quedó vacío. Al final, el blob del archivo es el de HEAD (`f84b0b4e56287ba17ab89aed19a3868e769cd8e3`). Ninguna mutación entró al índice.

| Mutación | Cambio | Previsto | En rojo |
|---|---|---|---|
| M1 | `escribirXml` deja de borrar el `.tmp` en su `catch` | E-03 y E-04 | **E-03, E-04**, E-07a y E-07b (4 de 60). E-07a y E-07b esperan el intento de borrado |
| M2 | el GET del proveedor va antes de la revisión en Sage | C-03 | **C-03**, C-01 (el orden por `invocationCallOrder`) y C-14d (un documento que ya está en Sage y cuyo proveedor no responde sale `error-portal`); 3 de 60 |
| M3 | el folio sale de `params` y se pega en el texto del SQL | C-04 | **C-04** y 38 más (39 de 60). Sin `@folio`, el modelo no reconoce la consulta de existencia y todo cae en `error-sql` |
| M3b (extra, fuera del plan) | el folio se pega solo en `IDINVC` y el parámetro se conserva | C-04 | **C-04**, en la aserción del texto: `Received: "… IDINVC = 'O'NEIL-\"01\"' …"`. El modelo lanza «folio pegado en el SQL» en todos (39 de 60) |

M3b se agregó porque, con M3, C-04 cae ya en su primera aserción (no encuentra la consulta). M3b muestra que también detecta un pegado parcial que conserva el parámetro.

## Compuerta G-BASE

Comando literal de `26-01-PLAN.md` `<verification>`. Solo su JSON temporal se escribió en el scratchpad de la sesión, y se corrió sobre el HEAD final (`c450203`), con las mutaciones ya restauradas. La primera corrida dio exactamente la referencia:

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
TOTAL 6 suites rojas / 7 pruebas rojas / 1 saltadas / 1674 verdes / 1682
```

- **Referencia:** `diff` de los 12 primeros renglones contra la de `26-01-SUMMARY.md`: vacío (`IGUALES`).
- **TOTAL:** respecto del cierre de 26-04 (1614 de 1622), solo crecen los verdes y el total: +60 en cada uno, los 60 casos de las dos suites nuevas.
- **Intermitentes:** no salió ninguna (`schedule-force-release`, `log-generator`, ni las dos que anotó 26-04, `schedule-routes` y `security`).
- **Temporales:** las pruebas no dejaron carpetas `sc-ext-*` en `os.tmpdir()` (0 sobrantes).

## Commits de las tareas

1. **Tarea 1, el modelo de pruebas y las dos suites en rojo:** `20ef300` (test), exactamente los tres archivos.
2. **Tarea 2, el controlador:** `c450203` (feat), un archivo. El cuerpo dice que la consulta es provisional (D-08), que no agrega temporizadores, listeners ni estado de módulo, que ninguna firma compartida cambia, que no hay variables nuevas y que el paso entra al ciclo en 26-06.

Antes de cada commit corrieron las dos revisiones sobre el índice y sobre el mensaje. La de HANDOFF §1, con el patrón leído de ese archivo en cada corrida, dio `OK`, y la de términos de §2 y rutas de la máquina dio `0`. El ayudante se probó antes con un mensaje de control que sí debía caer, y cayó. Ninguno de los dos lleva `Co-Authored-By` ni trailer de Notion, y ninguno borra archivos.

## TDD Gate Compliance

`test(26-05)` `20ef300` (RED: 60 de 60 en rojo) y después `feat(26-05)` `c450203` (GREEN: 60/60 y 381/381 en las suites de la verificación). No hizo falta un commit de refactor.

## Hooks

- **`pre-write-always-on`** revisó el Write de `src/controller/ForeignDocs_Downloader.js` y no lo bloqueó. **`pre-edit-gsd-guard`** lo dejó pasar porque la fase 26 está activa. El archivo no es crítico, así que `pre-edit-critical` no aplica.
- **Las mutaciones** se aplicaron con un script de node, no con Edit, así que los hooks de Edit/Write no corrieron sobre ellas. Ninguna agrega una primitiva de las que vigila el hook, y todas se restauraron con `git checkout --`. La regex del hook da 0 en el archivo final.
- **Ningún hook bloqueó nada** en este plan. Nunca se usó `SAGECONNECT_HOOKS_BYPASS`.

## Decisiones

- **La consulta de existencia es PROVISIONAL (D-08),** con sus columnas supuestas en `EXISTENCIA.columnas`. 26-08 la sustituye por la de Hortensia.
- **`proveedor-distinto` con `external_id` vacío** (desviación 1).
- **Un error del builder sin `code` conocido es `error-escritura`.** El plan solo convierte los `code` del builder. `buildForeignXml` lanza `TypeError` sin `code` para un `tipo` inválido, que aquí no puede pasar, y xml2js podría lanzar algo inesperado. Sin esta regla, ese error saldría del paso y cortaría el lazo de toda la empresa.
- **`[EXTRANJEROS-TMP] archivo=<…> error=<…>`** es el formato de la línea en `warn` cuando el borrado del temporal falla. El plan pedía registrarlo en `warn` sin fijar el formato. La marca propia evita que se confunda con el resumen o con un aviso. El aviso del documento lleva el error original, el del renombrado o la escritura (E-07b).
- **`documentos[]` tiene exactamente los nueve campos del contrato.** El `detalle` va solo en la línea de log.
- **La moneda del registro va recortada** y la revisión usa la misma regla que el builder, `/^[A-Za-z]{3}$/`. Así las dos validaciones no pueden discrepar.

## Desviaciones del plan

### Corregidas automáticamente

**1. [Regla 2, corrección] `proveedor-distinto` también cuando el proveedor no trae `external_id`**
- **Encontrado en:** tarea 2, al revisar qué lleva la addenda.
- **Problema:** el plan pide `proveedor-distinto` solo si `external_id` del proveedor «no vacío y distinto» de la clave revisada en Sage. Si el documento trae `provider_external_id` y el proveedor del portal tiene `external_id` vacío, la revisión en Sage se hace con una clave, pero `buildForeignXml` escribe `external_id=""` en la addenda. El importador busca al proveedor por esa clave (REQ-26-11) y no lo encontraría. Es la amenaza T-26-13: revisar con una clave y escribir con otra.
- **Corrección:** la regla es «la clave del proveedor, recortada, tiene que ser igual a la revisada». Vacía cuenta como distinta, porque en ese punto la clave revisada nunca está vacía. El aviso lleva `detalle=""`. Lo fija C-13c.
- **Archivos:** `src/controller/ForeignDocs_Downloader.js` y `tests/controller/ForeignDocs_Downloader.test.js`.
- **Commits:** `20ef300` (la prueba) y `c450203` (el código).

### Menores

- **Más casos que los del plan:** 52 y 8, contra al menos 20 y 6. Los extras fijan partes del contrato que consumen 26-06 a 26-08:
  - C-02c: `created_at` en texto de dígitos;
  - C-03b: las tres tablas, CI y `ERRENTRY`;
  - C-06b: sin clave en ningún lado;
  - C-09b: una cuenta sin `value`;
  - C-11b: el id inválido, con espías de disco;
  - C-12c: el error del GET reusado en la llamada;
  - C-13c: la desviación 1;
  - C-14d y C-14e: sin escritos no se consulta, y el IdBase llega a la addenda;
  - C-17b: el presupuesto leído en cada llamada;
  - C-18c y C-18d: las fallas de configuración, y la empresa, su base y su nombre leídos en cada llamada;
  - E-07a y E-07b: ENOENT ignorado y la línea `[EXTRANJEROS-TMP]`.
- **`logLines` del modelo** delega en el de `getTypesCfdiFakes.js`, pero con `'ForeignDocs'` por omisión. Una suite que olvidara el nombre del log leería `GetTypesCFDI` y sus aserciones de «sin avisos» pasarían sin mirar nada.
- **El modelo es más estricto que el plan:**
  - revisa también el proveedor y el RFC pegados, no solo el folio;
  - `failOn` recibe además `kind` (`existencia` o `idbase`);
  - las filas de Sage pueden decir su tabla y su `ERRENTRY`;
  - el portal modela 404 y códigos de red.
- **El límite de tiempo** se calcula después de validar la config, con el mismo `t0` del inicio: da lo mismo que en el orden del plan.
- **M3b,** la mutación extra.

---

**Total de desviaciones:** 1 corregida automáticamente (de corrección, en una mitigación del modelo de amenazas) y 5 menores.
**Impacto en el plan:** ninguna cambia el alcance ni toca un archivo fuera de `files_modified`.

## Problemas encontrados

Ninguno. Las suites salieron verdes en la primera corrida del controlador, cada mutación cayó donde se esperaba y la compuerta G-BASE dio la referencia a la primera.

## Lo que necesitan los planes siguientes

- **26-06:**
  - **Cuándo lanza.** `downloadForeignDocs(index)` solo lanza por configuración: la empresa no existe, `config.foreignDocs?.startDate` no es una fecha real o falta `config.paths.downloads`. Con el interruptor encendido, G10 ya garantiza la fecha. Todo lo demás queda en avisos y en la línea de resumen, y el `catch` sin relanzar del bloque nuevo solo debería ver fallas de configuración o un listado que rompa su contrato.
  - **Carga del módulo.** No lee config al cargarse. Las suites que cargan el `background.js` real (`eom-dispatch`, `payment-report-dispatch`) no necesitan `foreignDocs` en sus dobles.
  - **Reloj.** No llama a `getCurrentDate`: solo usa `Date.now()`.
  - **Log.** Escribe en `ForeignDocs.log`, el mismo archivo de la línea `[EXTRANJEROS-SKIP]`.
- **26-07:**
  - **Modo de ensayo.** D-01 y D-18 piden un modo que cambie solo el destino de la escritura. Hoy el destino es siempre `config.paths.downloads`, así que 26-07 tiene que agregar ese parámetro al controlador, por ejemplo `downloadForeignDocs(index, { destino })`, sin tocar el resto de la lógica.
  - **Tabla de D-19.** `documentos[]` ya trae tipo, folio, proveedor, moneda, total, resultado y motivo, y `archivo` es la ruta escrita.
- **26-08:**
  - **Dónde va la consulta nueva.** Se sustituyen `EXISTENCIA.sql`, `paramTipos` y `columnas`, y `FOLIO_MAX_LENGTH` si cambia el largo. C-20c revisa que las cuatro piezas sigan siendo coherentes.
  - **Si cambian los parámetros.** Si la consulta de Hortensia no usa `@vendor` y `@folio`, hay que ajustar con ella C-04, el modelo (que reconoce la consulta por esos dos marcadores) y el aviso `folio-largo`.
- **26-09:** la compuerta G-BASE de cierre parte de 1674 verdes de 1682, con los mismos 12 renglones. La prueba negativa de estas dos suites tiene que dar 60 de 60 en rojo sin el controlador, como en el RED de `20ef300`.

## Known Stubs

Ninguno. `EXISTENCIA` es una consulta completa bajo el supuesto documentado de D-08. Lleva `provisional: true` y la marca PROVISIONAL en el comentario, y la sustituye 26-08, así que no es un dato faltante. Los tres renglones que casan con la búsqueda de marcadores (`TODO|FIXME|placeholder|coming soon|not available`, sin distinguir mayúsculas) son falsos positivos: «todo» y «todos» en español.

## Self-Check: PASSED

- Los cuatro archivos existen y git los sigue (`git ls-files --error-unmatch`).
- Los commits `20ef300` y `c450203` están en `git log`.
- `npx jest tests/controller/ForeignDocs_Downloader` da 60/60, y las suites de `<verify>` dan 381/381.
- `git diff --exit-code -- src/controller/ForeignDocs_Downloader.js` sale con 0, y `git status --short -- src tests` está vacío.

---
*Fase: 26-facturas-de-proveedores-extranjeros-descarga-y-xml*
*Completado: 2026-12-08*
