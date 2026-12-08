---
phase: 26-facturas-de-proveedores-extranjeros-descarga-y-xml
plan: 07
subsystem: scripts
tags: [ensayo, script, solo-lectura, extranjeros, information-schema, columnas, fecha-de-corte, carpeta-del-importador, documentacion, siempre-encendido, mutaciones, tdd]

# Dependency graph
requires:
  - phase: 26-02
    provides: "runParamQuery(query, params, database) y closePool(); config.foreignDocs = { enabled, startDate }"
  - phase: 26-04
    provides: "formatMexicoDateTime e isRealIsoDate en ForeignXmlBuilder"
  - phase: 26-05
    provides: "downloadForeignDocs(index), EXISTENCIA con sus columnas supuestas y FOLIO_MAX_LENGTH"
  - phase: 26-06
    provides: "el paso en el ciclo, sus líneas de ForResponse.log, [EXTRANJEROS-SKIP] y la etiqueta del panel"
provides:
  - "downloadForeignDocs(index, { outDir, startDate }): modo ensayo que recorre el camino del ciclo, rechaza DOWNLOADS_PATH o una subcarpeta antes de listar y marca cada línea con modo=ensayo"
  - "src/scripts/foreign-docs-query.js: parseForeignQueryArgs y runForeignDocsQuery, ensayo de solo lectura con tabla por documento, bloque de columnas contra INFORMATION_SCHEMA.COLUMNS y ResultEnvelope"
  - "tests/controller/ForeignDocs_Downloader.ensayo.test.js (22 casos) y tests/scripts/foreign-docs-query.test.js (48 casos)"
  - ".env.example con el bloque PHASE 26 y docs/OPERATIONS.md con la sección «Foreign supplier invoices (off by default)»"
affects: [26-08 (sustituye EXISTENCIA; el bloque de columnas y S-08 leen EXISTENCIA.columnas y no necesitan cambios), 26-09 (el script de servidor corre el ensayo y lee cuenta.escritos y columnas del [RESULT]; compuerta G-BASE desde 1752 de 1760), 26-10 (ensayo con la fecha de corte de la prueba)]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Modo ensayo por opciones: una llamada con opciones siempre es un ensayo y exige su carpeta; sin opciones, el contrato del ciclo no cambia"
    - "Guarda de carpeta por ruta resuelta más separador, sin distinguir mayúsculas en Windows y con la raíz ya terminada en separador"
    - "Carpeta por corrida reservada con mkdirSync sin recursive en el último nivel, con un lazo acotado (-2, -3… hasta 99)"
    - "Comparación de columnas con INFORMATION_SCHEMA.COLUMNS y CHARACTER_MAXIMUM_LENGTH (caracteres, no bytes), con tabla y columna como parámetros"

key-files:
  created:
    - src/scripts/foreign-docs-query.js
    - tests/scripts/foreign-docs-query.test.js
    - tests/controller/ForeignDocs_Downloader.ensayo.test.js
  modified:
    - src/controller/ForeignDocs_Downloader.js
    - .env.example
    - docs/OPERATIONS.md

key-decisions:
  - "El ciclo conserva los cuatro campos de 26-05 y solo el ensayo agrega modo: 'ensayo' y outDir. T-06 pedía modo: 'ciclo', pero C-01 fija el resultado del ciclo con toEqual y el plan prohíbe cambiar pruebas existentes"
  - "Una llamada con opciones siempre es un ensayo y exige outDir: ni startDate sola ni una opción mal escrita pueden escribir en DOWNLOADS_PATH con otra fecha"
  - "En el ensayo también la línea [EXTRANJEROS-TMP] termina en modo=ensayo, así que ninguna línea del ensayo se confunde con las del ciclo"
  - "El sobre del script trae corte (la fecha usada), fuenteCorte ('--corte' o 'FOREIGN_DOCS_START_DATE') y recorrido (el completo|presupuesto del controlador)"
  - "El bloque de columnas no lanza: si sus consultas fallan, el ensayo sigue con success y columnasError, y la documentación pide no encender en ese caso"

patterns-established:
  - "Las suites que dependen de la consulta provisional leen EXISTENCIA.columnas en vez de fijar nombres de columnas, para que 26-08 no tenga que tocarlas"

requirements-completed: [REQ-26-14, REQ-26-17]

# Metrics
duration: 30min
completed: 2026-12-08
---

# Fase 26 Plan 07: Ensayo de documentos extranjeros y documentación de operación — Resumen

**`node src/scripts/foreign-docs-query.js --index=0 [--corte AAAA-MM-DD]` corre el paso de extranjeras en modo ensayo: recorre el mismo camino que el ciclo, deja los XML en `<home>\ensayo-extranjeros\<AAAA-MM-DD_HHMM>\` y nunca en `DOWNLOADS_PATH`, porque el controlador rechaza esa carpeta antes de listar. Solo hace GET al portal y SELECT con parámetros, y funciona con el interruptor apagado. Muestra una tabla por documento y un bloque que compara contra `INFORMATION_SCHEMA.COLUMNS` los tipos y largos que supone la consulta de existencia. `.env.example` y `docs/OPERATIONS.md` explican cómo ensayar, elegir la fecha de corte, encender y leer el log. La mutación de la guarda puso en rojo exactamente T-03, y la compuerta G-BASE quedó igual a la referencia con +70 verdes.**

## Rendimiento

- **Duración:** unos 30 min, de las 17:40:09Z a las 18:10Z.
- **Tareas:** 3 de 3.
- **Archivos:** 3 creados y 3 modificados, exactamente los seis de `files_modified`.

## Punto de partida

BASE=03693b57a4175ca32d1fd053bf150faefafe7663

Rama `feat/proveedores-extranjeros` y árbol limpio (`git status --short` vacío) al empezar. `git diff --name-only BASE HEAD` lista exactamente los seis archivos de `files_modified`.

## Logros

- **REQ-26-14 / D-18.** El ensayo deja sus XML en una carpeta nueva por corrida bajo el home de quien lo corre, con la fecha y la hora de México. `DOWNLOADS_PATH` no cambia (S-02), y la guarda del controlador rechaza esa carpeta, una subcarpeta, una ruta con `..`, una relativa y, en Windows, otra escritura en mayúsculas (T-03, T-03b). En el ensayo de prueba, `DOWNLOADS_PATH` sigue vacía.
- **D-01.** El ensayo y el ciclo dan los mismos resultados, contadores y líneas (sin la marca) y el mismo XML byte a byte, con la misma revisión en Sage (T-05).
- **D-19.** El script imprime una tabla por documento (tipo, folio, proveedor, moneda, total, resultado y motivo), la tabla de columnas y una línea con los conteos y la carpeta, y devuelve un `ResultEnvelope` (S-10).
- **D-20.** La fecha de corte sale del `.env` por omisión, y `--corte` la sustituye solo en esa corrida, con la misma validación que la configuración. Sin ninguna de las dos, el script devuelve `errorResult`, no consulta nada y no crea ninguna carpeta (S-03, S-04, T-02, T-04).
- **D-09 / D-34.** El bloque de columnas consulta `INFORMATION_SCHEMA.COLUMNS` con `CHARACTER_MAXIMUM_LENGTH`, que da el largo en caracteres, y no con `COL_LENGTH`, que da bytes. La tabla y la columna viajan como parámetros `VarChar`, contra la base de la empresa (S-08a). Con eso, 26-09 confirma en zcl-sql-test `FOLIO_MAX_LENGTH` y los tipos de los parámetros.
- **D-35.** El script tiene la guarda `require.main === module`, usa `process.exitCode`, cierra el pool en su `finally` (una vez por corrida, con cualquier desenlace) y exporta solo `parseForeignQueryArgs` y `runForeignDocsQuery`. La lista de ofensores de `no-process-exit` no cambia.
- **REQ-26-17.** `.env.example` documenta las dos variables y los pasos antes de encender, y la lista de pasos de `STEP_TIMEOUT_MS` pasa a 8. `docs/OPERATIONS.md` tiene la sección del operador.
- **D-31.** Ni el script ni el modo ensayo agregan temporizadores, listeners ni estado de módulo: el modo y la marca viven en la llamada.

## El uso final del script

```powershell
node src/scripts/foreign-docs-query.js --index=0
node src/scripts/foreign-docs-query.js --index=0 --corte 2026-12-01
node src/scripts/foreign-docs-query.js --index 0 --corte=2026-12-01
```

- **`--index`** es obligatorio: un entero de 0 en adelante dentro del rango de `TENANT_ID`.
- **`--corte AAAA-MM-DD`** es opcional y debe ser una fecha real. Sustituye a `FOREIGN_DOCS_START_DATE` solo en esa corrida.
- **Argumentos inválidos.** Cualquier otro argumento (también `--apply`), uno repetido o uno sin valor imprime `ERROR: …` y el uso, y sale con código 1 sin abrir SQL.
- **Desenlace.** Un sobre con `success: false` también sale con código 1. Una falla inesperada deja `[FATAL]` en `ForeignDocsQuery.log`.
- **El sobre.** `data = { tenant, modo: 'ensayo', corte, fuenteCorte, recorrido, cuenta, documentos, outDir, columnas, columnasError }`:
  - `corte` es la fecha usada y `fuenteCorte` dice de dónde salió (`'--corte'` o `'FOREIGN_DOCS_START_DATE'`);
  - `recorrido` es el `completo|presupuesto` del controlador;
  - `cuenta` es la del paso, con `escritos` = lo que se escribiría;
  - `columnas` trae un renglón `{ tabla, columna, esperado, real, coincide }` por columna, o `null` con `columnasError`.

## El modo ensayo del controlador

`downloadForeignDocs(index, opts = {})`:

| Llamada | Modo | Destino | Fecha de corte | Resultado |
|---|---|---|---|---|
| `(i)` o `(i, {})` | ciclo | `DOWNLOADS_PATH` (obligatoria) | `FOREIGN_DOCS_START_DATE` | `{ tenant, corte, cuenta, documentos }`, igual que en 26-05 |
| `(i, { outDir })` | ensayo | `path.resolve(outDir)` | `FOREIGN_DOCS_START_DATE` | lo mismo más `modo: 'ensayo'` y `outDir` |
| `(i, { outDir, startDate })` | ensayo | `path.resolve(outDir)` | `startDate`, validada con `isRealIsoDate` | lo mismo más `modo: 'ensayo'` y `outDir` |

- **Validaciones, todas antes de listar.** La empresa existe. En el ensayo, `outDir` es un texto no vacío y no es `DOWNLOADS_PATH` ni está dentro de ella; si la config no trae `DOWNLOADS_PATH`, no hay carpeta que proteger y el ensayo corre (T-03d). `startDate` es una fecha real. En el ciclo, `DOWNLOADS_PATH` existe.
- **Mensajes de rechazo:**
  - `la carpeta de ensayo no puede ser DOWNLOADS_PATH ni estar dentro de ella`;
  - `la fecha de corte "<valor>" no es una fecha real AAAA-MM-DD`;
  - `una llamada con opciones es un ensayo y necesita outDir, la carpeta de ensayo`.
- **La guarda** compara las rutas resueltas, con `path.resolve`, y en minúsculas cuando `process.platform === 'win32'`. Rechaza la igualdad y el prefijo con `path.sep`, y una raíz como `E:\` ya trae su separador. Una hermana con el mismo prefijo, `A-ensayo`, sí se usa (T-03c).
- **La marca** ` modo=ensayo` cierra las líneas `[EXTRANJEROS]`, `[EXTRANJEROS-AVISO]` y `[EXTRANJEROS-TMP]` del ensayo. Va después del `detalle`, que sale escapado entre comillas, así que un valor del portal no puede fingirla.

## Ejemplo de la salida

Lo produjo un arnés en el scratchpad de la sesión, que corre el script y el controlador reales con los mismos dobles de las suites: el modelo de Sage, el del portal y los documentos de `foreignDocsFakes.js`. El bloque de columnas usa el caso S-08b, la primera columna de folio como `nvarchar(22)`. El reloj marca las 10:05:30 de México del 8 de diciembre. Las rutas van recortadas a `<home>`.

```
[ENSAYO] Documentos extranjeros de T1 creados en el portal desde el 2026-12-01 (00:00 de México; fecha de --corte). Solo lectura: nada en DOWNLOADS_PATH, Sage ni el portal.
┌─────────┬──────┬──────────┬────────────┬────────┬───────┬───────────────────┬───────────────────┐
│ (index) │ tipo │ folio    │ proveedor  │ moneda │ total │ resultado         │ motivo            │
├─────────┼──────┼──────────┼────────────┼────────┼───────┼───────────────────┼───────────────────┤
│ 0       │ 'I'  │ 'EXT001' │ '514-0114' │ 'USD'  │ 1001  │ 'escrito'         │ ''                │
│ 1       │ 'I'  │ 'EXT002' │ '514-0114' │ 'USD'  │ 1002  │ 'ya-en-sage'      │ ''                │
│ 2       │ 'I'  │ 'EXT003' │ '514-0114' │ 'US'   │ 1003  │ 'aviso'           │ 'moneda-invalida' │
│ 3       │ 'I'  │ 'EXT004' │ '514-0114' │ 'USD'  │ 1004  │ 'antes-del-corte' │ ''                │
│ 4       │ 'E'  │ 'EXT005' │ '514-0114' │ 'USD'  │ 1005  │ 'escrito'         │ 'sin-oc'          │
└─────────┴──────┴──────────┴────────────┴────────┴───────┴───────────────────┴───────────────────┘

[COLUMNAS] Lo que supone la consulta de existencia contra INFORMATION_SCHEMA de COPDAT:
┌─────────┬───────────┬─────────────┬────────────┬────────────────┬──────────┐
│ (index) │ tabla     │ columna     │ esperado   │ real           │ coincide │
├─────────┼───────────┼─────────────┼────────────┼────────────────┼──────────┤
│ 0       │ 'APIBH'   │ 'IDVEND'    │ 'char(12)' │ 'char(12)'     │ true     │
│ 1       │ 'APIBH'   │ 'IDINVC'    │ 'char(22)' │ 'nvarchar(22)' │ false    │
│ 2       │ 'POINVH1' │ 'VDCODE'    │ 'char(12)' │ 'char(12)'     │ true     │
│ 3       │ 'POINVH1' │ 'INVNUMBER' │ 'char(22)' │ 'char(22)'     │ true     │
│ 4       │ 'POCRNH1' │ 'VDCODE'    │ 'char(12)' │ 'char(12)'     │ true     │
│ 5       │ 'POCRNH1' │ 'CRNNUMBER' │ 'char(22)' │ 'char(22)'     │ true     │
└─────────┴───────────┴─────────────┴────────────┴────────────────┴──────────┘

[ENSAYO] Ensayo de T1 con fecha de corte 2026-12-01 (--corte): 4 facturas y 1 notas; se escribirían 2 (sin OC 1), ya en Sage 1, antes del corte 1, con aviso 1, con error de SQL 0, sin procesar 0. XML del ensayo en <home>/ensayo-extranjeros/2026-12-08_1005. Columnas: 1 de 6 NO coinciden (APIBH.IDINVC); no encender el paso y avisar al desarrollador.
```

- **Cuando todas coinciden** (S-08a), la línea termina en `Columnas: las 6 coinciden.` Si esas consultas fallan (S-08d), termina en `Columnas: no se pudieron revisar (<mensaje>).`
- **En `ForeignDocs.log`** quedaron, en `warn`:

  ```
  [EXTRANJEROS-AVISO] tenant=T1 tipo=I folio="EXT003" proveedor="514-0114" id=e00000000000000000000003 motivo=moneda-invalida detalle="US" modo=ensayo
  [EXTRANJEROS-AVISO] tenant=T1 tipo=E folio="EXT005" proveedor="514-0114" id=e00000000000000000000005 motivo=sin-oc modo=ensayo
  [EXTRANJEROS] tenant=T1 facturas=4 notas=1 antes_del_corte=1 ya_en_sage=1 escritos=2 sin_oc=1 avisos=1 error_sql=0 sin_procesar=0 corte=completo ms=0 modo=ensayo
  ```

- **Las carpetas.** `DOWNLOADS_PATH` quedó vacía (`[]`). La carpeta del ensayo tiene `EXT_…01.xml` y `EXT_…05.xml`.

## Las suites

**Tarea 1, `tests/controller/ForeignDocs_Downloader.ensayo.test.js` (22 casos, 465 renglones).**
- **Cobertura:** T-01, T-01b, T-02, T-02b, T-04 (×3), T-03 (×5), T-03b, T-03c, T-03d, T-07 (×4), T-05, T-06 y T-08.
- **Dobles:** los de la suite principal, con dos carpetas reales hermanas por caso: A, la de descargas, y B, la de ensayo. Las líneas se leen con `parseResumen`/`parseAviso` del ayudante después de quitar la marca, y `quitarMarca` lanza si una línea del ensayo no la trae. El ayudante no se modificó.
- **RED (`7a6f7b1`):** 22 de 22 en rojo, cada uno por la razón prevista. El controlador de 26-05 ignora las opciones: escribe en A, resuelve en vez de rechazar y no marca sus líneas.
- **GREEN (`9709fb5`):** las tres suites `tests/controller/ForeignDocs_Downloader*` dan 82/82 (60 + 22). Ninguna prueba existente cambió.

**Tarea 2, `tests/scripts/foreign-docs-query.test.js` (48 casos, 636 renglones).**
- **Cobertura:**
  - S-01a (×5), S-01b (×14) y S-01c;
  - S-02, S-02b (con `os.homedir()` espiado), S-07 (tres corridas en el mismo minuto) y S-07b (03:30 UTC del 9-dic = 21:30 del 8-dic en México);
  - S-03, S-04, S-04b, S-04c, S-05 (×6) y S-05b;
  - S-06, S-08a a S-08d, S-10, S-10b, S-11 a S-11c y S-09a a S-09c.
- **Dobles:** calcados de `daily-summary-preview.test.js`, con un portal que solo tiene `get`. `runParamQuery` delega en `createSageParamDb` y contesta aparte `INFORMATION_SCHEMA.COLUMNS`. Ese modelo solo reconoce la consulta con los alias `tipo`/`largo` y con `CHARACTER_MAXIMUM_LENGTH`, y fuera de `COPDAT` no tiene renglones. El controlador y `ForeignXmlBuilder` van reales.
- **RED (`07ffc25`):** 48 de 48 en rojo, 46 por `Cannot find module '../../src/scripts/foreign-docs-query'` y S-09a/S-09b por el `ENOENT` del fuente. Cada caso carga el script por su cuenta.
- **GREEN (`4eb4960`):** 48/48. Junto con `tests/no-process-exit.test.js` dan 52 verdes y 3 rojos, las tres fallas de línea base, con los mismos cuatro scripts sin guarda en el mensaje.

| Criterio de aceptación | Esperado | Medido |
|---|---|---|
| `modo=ensayo` en el controlador | ≥ 1 | 3 |
| `DOWNLOADS_PATH` en el controlador | ≥ 1 | 10 |
| `setTimeout\(\|setInterval\(\|addListener\|console\.log` en el controlador | 0 | 0 |
| `process.exit(`, `runQuery(`, `INSERT`, `UPDATE`, `DELETE` en el controlador (BASE → HEAD) | sin cambio | 0 → 0 en todos |
| `runParamQuery(` en el controlador (BASE → HEAD) | sin cambio | 2 → 2 |
| `require.main === module` en el script | 1 | 1 |
| `process.exit(` en el script | 0 | 0 |
| `process.exitCode` en el script | ≥ 1 | 3 |
| `INSERT \|UPDATE \|DELETE FROM\|MERGE ` (sin distinguir mayúsculas) en el script | 0 | 0 |
| `setTimeout\(\|setInterval\(` en el script, y la regex del hook | 0 | 0 y 0 |
| `downloadForeignDocs\(index, \{` y `closePool\(\)` en el script (key_links) | 1 y 1 | 1 y 1 |
| casos de la suite de ensayo / del script | ≥ 6 / ≥ 15 | 22 / 48 |
| renglones de la suite de ensayo / del script | ≥ 80 / ≥ 150 | 465 / 636 |

**Invariante de solo lectura de HANDOFF §6:** `grep -nE 'INSERT |UPDATE |DELETE FROM' src/scripts/foreign-docs-query.js` da 0 coincidencias.

## Mutación de la guarda (regla 8)

- **Cómo se aplicó.** Después del commit GREEN, con un script `node` anclado en el scratchpad de la sesión. El script aborta si el blob no es el de HEAD o si el ancla no aparece exactamente una vez. Quitó las tres líneas del `if (candidata === protegida || candidata.startsWith(prefijo)) { throw … }`.
- **Resultado:** 6 en rojo de 82, exactamente **T-03** en sus cinco variantes (es `DOWNLOADS_PATH`, con separador al final, una subcarpeta, por `..` y relativa) y **T-03b** (Windows sin distinguir mayúsculas). Los otros 76 siguieron verdes, incluidas las suites de 26-05.
- **Restauración.** `git checkout -- src/controller/ForeignDocs_Downloader.js` y `git diff --exit-code -- src/controller/ForeignDocs_Downloader.js` dieron **0**. El blob volvió a ser el de HEAD (`3a3b891bdcc6210313ac2816971768160d02b4b2`) y el índice quedó vacío. La mutación se aplicó dos veces: la primera con las tres suites y la segunda con la de ensayo sola, para ver los nombres. Las dos veces se restauró igual.

## Compuerta G-BASE

Comando literal de `26-01-PLAN.md` `<verification>`, sobre el HEAD final de las tareas (`a78bb18`). Solo su JSON temporal se escribió en el scratchpad de la sesión. La primera corrida dio la referencia:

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
TOTAL 6 suites rojas / 7 pruebas rojas / 1 saltadas / 1752 verdes / 1760
```

- **Referencia:** `diff` de los 12 primeros renglones contra la lista de `26-01-SUMMARY.md`: vacío (`IGUALES`). `foreign-docs-query.js` no aparece en ninguna lista de ofensores.
- **TOTAL:** respecto del cierre de 26-06 (1682 de 1690), solo crecen los verdes y el total, +70 en cada uno: los 22 casos de ensayo y los 48 del script.
- **Intermitentes:** no salió ninguna (`schedule-force-release`, `log-generator`, `schedule-routes`, `security`).
- **Temporales:** las pruebas no dejaron carpetas `sc-ext-*` en `os.tmpdir()` (0 sobrantes).

## Commits de las tareas

| # | Tarea | SHA | Tipo | Archivos | `Co-Authored-By` |
|---|---|---|---|---|---|
| 1 | Modo ensayo, en rojo | `7a6f7b1` | test | `tests/controller/ForeignDocs_Downloader.ensayo.test.js` | no |
| 2 | Modo ensayo | `9709fb5` | feat | `src/controller/ForeignDocs_Downloader.js` | no |
| 3 | Script de ensayo, en rojo | `07ffc25` | test | `tests/scripts/foreign-docs-query.test.js` | no |
| 4 | Script de ensayo | `4eb4960` | feat | `src/scripts/foreign-docs-query.js` | no |
| 5 | Documentación | `a78bb18` | docs | `.env.example`, `docs/OPERATIONS.md` | sí |

- **Revisiones antes de cada commit.** Antes de cada uno de los cinco corrieron las dos revisiones, sobre el índice y sobre el mensaje. La de HANDOFF §1, con el patrón leído de ese archivo en cada corrida, dio `OK`. La de términos de §2 y rutas de la máquina dio `0`. El ayudante se probó antes con un mensaje de control que sí debía caer, y cayó (`CAE` y `1`).
- **Al cerrar:**
  - sobre `git diff BASE HEAD` y `git log --format=%B BASE..HEAD` las dos revisiones vuelven a dar 0;
  - ningún commit lleva trailer de Notion ni borra archivos;
  - en lo agregado a `.env.example` y `docs/OPERATIONS.md` no hay `@`, ni nombres de personas, ni hosts o rutas reales de clientes (búsqueda de `hortensia|santiago|memo|XMLSFOCALTEC|zcl-|capstone`: 0).
- **Fuera de alcance, intactos:** `git diff --name-only BASE HEAD -- src/config.js src/background.js src/utils/SQLServerConnection.js src/controller/CFDI_Downloader.js` sale vacío.

## TDD Gate Compliance

- **Tarea 1:** `test(26-07)` `7a6f7b1` (RED, 22 de 22) y después `feat(26-07)` `9709fb5` (GREEN, 82/82).
- **Tarea 2:** `test(26-07)` `07ffc25` (RED, 48 de 48) y después `feat(26-07)` `4eb4960` (GREEN, 48/48).
- **Sin refactor:** no hizo falta.

## Hooks

- **`pre-edit-gsd-guard` y `pre-write-always-on`** dejaron pasar el Write del script, las Edit del controlador y los Write de las suites: la fase 26 está activa y ningún texto nuevo trae una primitiva de su lista. Ninguno de los seis archivos es crítico, así que `pre-edit-critical` no aplica.
- **La mutación** se aplicó con un script `node`, así que los hooks no corrieron sobre ella. Se restauró con `git checkout --`.
- **Ningún hook bloqueó nada,** ni siquiera un comando de apoyo. Nunca se usó `SAGECONNECT_HOOKS_BYPASS`.

## Decisiones

- **El ciclo conserva su contrato de 26-05** (desviación 1).
- **Una llamada con opciones es siempre un ensayo** (desviación 2).
- **La línea `[EXTRANJEROS-TMP]` del ensayo también lleva la marca** (desviación 3).
- **Las llaves del sobre:**
  - `corte` es la fecha de corte usada. El plan listaba `corte` sin decir si era la fecha o el `completo|presupuesto` del controlador; en el script se llama `--corte` a la fecha, así que `corte` es la fecha;
  - `recorrido` trae el `completo|presupuesto` del controlador;
  - `fuenteCorte` dice de dónde salió la fecha.
- **El bloque de columnas nunca lanza** y va después del ensayo. Si falla, el sobre sigue con `success: true` y `columnasError` (S-08d), y deja una línea `[COLUMNAS]` en `warn` en `ForeignDocsQuery.log`. La documentación dice que en ese caso no se enciende.
- **Formato de `real`:**
  - una columna sin renglón sale `'no existe'`;
  - un largo nulo deja solo el tipo y `-1` sale `max`;
  - si la misma tabla aparece en dos esquemas, los tipos distintos se juntan con coma, y `coincide` exige exactamente uno igual al esperado.
- **La fecha del `.env` se revalida en el script** con `isRealIsoDate`. Un valor inválido cuenta como ausente y da el mensaje de S-03, no un error del controlador.
- **El tope de carpetas por minuto es 99** (`…_HHMM-99`). Acota el lazo de nombres, y después lanza con un mensaje claro.

## Desviaciones del plan

### Corregidas automáticamente

**1. [Regla 3, bloqueante] Contradicción interna del plan: T-06 pedía `modo: 'ciclo'` en el resultado del ciclo**
- **Encontrado en:** tarea 1, antes de escribir la suite.
- **Problema:** C-01, en `tests/controller/ForeignDocs_Downloader.test.js:202`, fija el resultado del ciclo con `expect(r).toEqual({ tenant, corte, cuenta, documentos })`. Agregar `modo: 'ciclo'` y `outDir` al ciclo lo pone en rojo. Para corregirlo habría que editar un archivo fuera de `files_modified`, y eso choca con la regla 7 («Pruebas existentes. Ninguna cambia en este plan»), con el criterio «las tres suites con 0 pruebas en rojo» y con la revisión «`git diff --name-only` lista exactamente los seis archivos».
- **Corrección:** el ciclo devuelve los mismos cuatro campos de 26-05, y solo el ensayo agrega `modo: 'ensayo'` y `outDir`. T-06 fija ese contrato con `Object.keys(r)` = los cuatro, sin opciones y con `{}`, después de un ensayo. Ninguna verdad de `must_haves` pide `modo: 'ciclo'`, y nadie consume ese campo: `background.js` ignora el resultado y el script solo usa el ensayo.
- **Archivos:** `src/controller/ForeignDocs_Downloader.js` y `tests/controller/ForeignDocs_Downloader.ensayo.test.js`.
- **Commits:** `7a6f7b1` y `9709fb5`.

**2. [Regla 2, crítica] Una llamada con opciones siempre es un ensayo y exige `outDir`**
- **Encontrado en:** tarea 1, al diseñar las opciones.
- **Problema:** tal como estaba redactada la acción, `downloadForeignDocs(i, { startDate })` sin `outDir` habría escrito en `DOWNLOADS_PATH` con una fecha de corte que no es la del `.env`. Además, una opción mal escrita (`{ outdir }`) habría corrido el ciclo real en silencio. Es la amenaza T-26-06/T-26-30 vista desde el controlador.
- **Corrección:** con cualquier opción, `outDir` tiene que ser un texto no vacío; si no, se lanza antes de listar. T-07 lo fija en cuatro variantes: solo `startDate`, `outdir` mal escrita, vacía y no texto.
- **Archivos y commits:** los mismos de la desviación 1.

**3. [Regla 2, corrección] La línea `[EXTRANJEROS-TMP]` del ensayo también lleva `modo=ensayo`**
- **Encontrado en:** tarea 1.
- **Problema:** la acción nombra solo `[EXTRANJEROS]` y `[EXTRANJEROS-AVISO]`, pero la verdad de `must_haves` dice «en modo ensayo sus líneas de log terminan en modo=ensayo». Sin la marca, un temporal que no se pudo borrar en la carpeta de ensayo dejaría en `ForeignDocs.log` una línea idéntica a la del ciclo.
- **Corrección:** `escribirXml` recibe la marca de la llamada (`''` en el ciclo). T-08 lo fija.
- **Archivos y commits:** los mismos de la desviación 1.

### Menores, dentro de los archivos del plan

- **Más casos que los pedidos:** 22 y 48, contra al menos 6 y 15. Entre los extras:
  - T-01b, la carpeta de ensayo que no existe;
  - T-02b, el ensayo con el interruptor apagado y sin fecha en la config;
  - T-03c, la hermana con el mismo prefijo, y T-03d, el ensayo sin `DOWNLOADS_PATH`;
  - S-02b, el home por omisión;
  - S-07b, el sello en hora de México cerca de la medianoche UTC;
  - S-08c, la columna que no existe;
  - S-10b, el ensayo sin documentos;
  - S-11b, el cierre del pool que falla;
  - S-11c, la guarda vista desde el script.
- **S-08b no fija `APIBH.IDINVC` por nombre:** toma la primera columna de folio de `EXISTENCIA.columnas`, que hoy es esa. Así 26-08 puede sustituir la consulta sin tocar la suite.
- **La guarda también cubre una raíz** (`E:\` o `/`): el prefijo ya trae su separador.
- **Caso límite documentado por S-11c.** Si el home quedara dentro de `DOWNLOADS_PATH`, el script crea la carpeta vacía de la corrida antes de que el controlador se niegue. No queda ningún XML: el importador lee `*.xml` y una carpeta vacía no le afecta.
- **`.env.example`:** el bloque cierra con los tres pasos «Antes de encender» y remite a la sección de `docs/OPERATIONS.md`.

---

**Total de desviaciones:** 3 corregidas automáticamente (1 bloqueante por una contradicción del plan, 2 de corrección o crítica sobre el modelo de amenazas) y 5 menores.
**Impacto en el plan:** ninguna toca un archivo fuera de `files_modified` ni cambia una prueba existente.

## Problemas encontrados

Ninguno en el código. Las suites salieron verdes en la primera corrida de cada implementación, la mutación cayó exactamente en T-03 y la compuerta G-BASE dio la referencia a la primera.

En el estado: `requirements.mark-complete REQ-26-14 REQ-26-17` devolvió `not_found` para los dos. La familia REQ-26 vive en `26-SPEC.md` y no en `.planning/REQUIREMENTS.md` (0 coincidencias), así que ese archivo no cambió. `state.record-metric` necesitó los argumentos con nombre (`--phase --plan --duration --tasks --files`); con argumentos posicionales responde `phase, plan, and duration required`. El diff de STATE.md se revisó a mano antes del commit: plan 8 de 10, 57 planes completados, la fila de la métrica, las dos decisiones y la sesión.

## Lo que necesitan los planes siguientes

- **26-08:**
  - **Sustituir `EXISTENCIA`** (`sql`, `paramTipos` y `columnas`) basta para que el bloque de columnas del ensayo compare las columnas nuevas: el script lee `EXISTENCIA.columnas` en cada corrida.
  - **Las suites del script** toman sus columnas de `EXISTENCIA`, así que siguen verdes sin cambios si el descriptor dice la verdad.
  - **Si las columnas nuevas no son de texto,** `real` sale solo con el tipo (por ejemplo `int`) y `esperado` debe escribirse igual (`largo: null`).
- **26-09:**
  - **El script de servidor** puede leer del `[RESULT]` `data.cuenta.escritos` (lo que se escribiría), `data.columnas[].coincide` y `data.columnasError`, sin parsear la tabla.
  - **El ensayo corre con el usuario que lo lanza.** Los XML quedan en su perfil (`%USERPROFILE%\ensayo-extranjeros\…`) y no se borran solos.
  - **Compuerta G-BASE de cierre:** parte de 1752 verdes de 1760, con los mismos 12 renglones.
  - **Prueba negativa:** contra `origin/master` deben caer `tests/scripts/foreign-docs-query.test.js` (48) y `tests/controller/ForeignDocs_Downloader.ensayo.test.js` (22). Las dos cargan módulos que no existen allí.
- **26-10:** el ensayo con la fecha de corte de la prueba debe mostrar la factura de prueba con `resultado = escrito` y sin motivo.

## Known Stubs

Ninguno. Los renglones agregados que casan con la búsqueda de marcadores (`TODO|FIXME|placeholder|coming soon|not available`, sin distinguir mayúsculas) son falsos positivos: «Todo lo demás» en el JSDoc del controlador y la función de prueba `todoBajo`.

## Threat Flags

| Flag | File | Description |
|------|------|-------------|
| threat_flag: datos-en-reposo | src/scripts/foreign-docs-query.js | El XML del ensayo lleva en la addenda el banco, la CLABE y la cuenta del proveedor (`ForeignXmlBuilder`, D-13), y queda en el perfil del usuario que corre el script (`<home>\ensayo-extranjeros\…`), fuera de la carpeta del importador. No se borra solo. `docs/OPERATIONS.md` pide borrar a mano las carpetas viejas. El modelo de amenazas cubre que no llegue al importador (T-26-06), no su permanencia en el perfil. |

## Self-Check: PASSED

- Los seis archivos existen y git los sigue (`git ls-files --error-unmatch`).
- Los commits `7a6f7b1`, `9709fb5`, `07ffc25`, `4eb4960` y `a78bb18` están en `git log`.
- `npx jest tests/controller/ForeignDocs_Downloader tests/scripts/foreign-docs-query.test.js` da 130/130 sobre HEAD.
- `git diff --exit-code -- src/controller/ForeignDocs_Downloader.js` sale con 0, y `git status --short` estaba vacío antes de escribir este resumen.

---
*Fase: 26-facturas-de-proveedores-extranjeros-descarga-y-xml*
*Completado: 2026-12-08*
