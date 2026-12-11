---
phase: 26-facturas-de-proveedores-extranjeros-descarga-y-xml
plan: 08
subsystem: controller
tags: [extranjeros, consulta-de-existencia, apibh, tipo-de-cambio, xml, sandbox, solo-lectura, tdd]

# Dependency graph
requires:
  - phase: 26-04
    provides: "ForeignXmlBuilder con TIPO_CAMBIO = '1', B-01 y B-11, y la regla de la OC de extractDatosAdicionales"
  - phase: 26-05
    provides: "EXISTENCIA con el supuesto de D-08, FOLIO_MAX_LENGTH y existsInSage en ForeignDocs_Downloader"
  - phase: 26-07
    provides: "el bloque de columnas del script de ensayo, que lee EXISTENCIA.columnas en cada corrida"
provides:
  - "EXISTENCIA = la consulta de Hortensia del 2026-12-10: conteo en APIBH por IDVEND + IDINVC con ERRENTRY = 0, envuelto en un solo renglón existe, con provisional: false"
  - "TIPO_CAMBIO = '10' en moneda extranjera y TIPO_CAMBIO_PESOS = '1' para un documento en MXN"
  - "IMPORTADOR_EXTRANJERAS_EN_TEST=si, por decisión de Yahir del 2026-12-08: la compuerta de escritura de 26-09 y 26-10"
  - "La forma de la OC en el sandbox el 2026-12-10: ningún documento extranjero tiene una OC asignada"
affects: [26-09 (el ensayo compara 2 columnas, APIBH.IDVEND y APIBH.IDINVC; la compuerta G-BASE parte de 1759 de 1767; la línea del importador abre la escritura), 26-10 (monedas, nota de crédito, folio con minúsculas, tipos de cambio en CSCRD y la OC por el campo de texto)]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "La consulta de un tercero entra como texto fijo con parámetros, y una prueba fija el texto exacto y que solo lee"
    - "Un atributo del XML que depende de la moneda se resuelve con constantes de módulo, sin estado"

key-files:
  created: []
  modified:
    - src/controller/ForeignDocs_Downloader.js
    - src/utils/ForeignXmlBuilder.js
    - tests/controller/ForeignDocs_Downloader.test.js
    - tests/utils/ForeignXmlBuilder.test.js

key-decisions:
  - "EXISTENCIA es la consulta de Hortensia del 2026-12-10 y sustituye por completo el supuesto de D-08: solo APIBH, donde viven facturas y notas; POINVH1 y POCRNH1 salen"
  - "El folio se compara tal cual, solo recortado (D-08): sin mayúsculas. El folio con minúsculas se prueba de punta a punta en 26-10"
  - "TipoCambio = '10' en moneda extranjera, porque su importador no deja omitirlo y con '1' lo toma como pesos; un documento en MXN lleva '1'"
  - "IMPORTADOR_EXTRANJERAS_EN_TEST=si es decisión de Yahir del 2026-12-08; Hortensia no lo confirmó"
  - "Sin OC asignada en el sandbox el 2026-12-10: extractDatosAdicionales no cambia y la revisión se repite en 26-10"

patterns-established:
  - "Las pruebas de existencia dicen en qué tabla está cada fila del modelo, y el modelo responde según las tablas que nombra el SQL: así una prueba demuestra que una tabla dejó de contar"

requirements-completed: [REQ-26-06, REQ-26-07, REQ-26-08, REQ-26-11]

# Metrics
duration: 15min
completed: 2026-12-10
---

# Fase 26 Plan 08: Consulta de existencia y TipoCambio de Hortensia, y la OC en el sandbox — Resumen

**La revisión «ya está en Sage» usa ahora la consulta que entregó Hortensia el 2026-12-10. Es un conteo en APIBH por proveedor + folio, solo de lotes sin error (`ERRENTRY = 0`), envuelto para devolver un solo renglón `existe`. Va con parámetros VarChar y ya sin la marca de provisional; POINVH1 y POCRNH1 salen. El XML lleva `TipoCambio="10"` en moneda extranjera, para que su importador busque el tipo de cambio del día anterior, y `"1"` en MXN. En el sandbox, ningún documento extranjero tiene todavía una OC asignada (2026-12-10), así que el builder no cambia. La compuerta G-BASE da la referencia con +7 verdes.**

## Rendimiento

- **Duración:** unos 15 min, de las 03:48:19Z a las 04:03Z del 11-dic (de las 21:48 a las 22:03 del 10-dic en hora de México).
- **Tareas:** 3 de 3. La tarea 1, el punto de control, llegó resuelta en el prompt.
- **Archivos:** 4 modificados, todos dentro de los 5 de `files_modified`. `tests/helpers/foreignDocsFakes.js` no hizo falta (desviación menor 7).

## Punto de partida

BASE=21683c049360de219c9035167d6fe257d70872b9

Rama `feat/proveedores-extranjeros` y árbol limpio (`git status --short` vacío) al empezar. `git diff --name-only BASE HEAD` lista los cuatro archivos de `key-files`.

## Tarea 1: lo que respondió Hortensia

**Opción elegida: `insumos-completos`**, con una desviación en el TipoCambio: no es ni `'1'` ni `null`, como preveía el plan, sino `'10'` (desviación 1).

**Su respuesta, literal.** Llegó por correo el 2026-12-10 a las 17:30, y Yahir la pegó en el prompt:

> Buenas tardes, te anexo la consulta para que valides la existencia de un documento de un proveedor extranjero:
>
> SELECT count(*) as NREG FROM APIBH WHERE IDVEND = '513-0011' AND IDINVC= '0029' AND ERRENTRY = 0
>
> IDVEND -> Clave del proveedor en Sage 300
>
> IDINVC -> Numero de Factura/Nota de Crédito
>
> Si NREG es >= 1 entonces el documento ya existe en Sage.
>
> Ambos tipos de documentos se guardan en la misma tabla APIBH, y no puede repetirse el número de documento para un mismo proveedor.
>
> Ya revisé y el tipo de cambio no se puede omitir, ni establecer en 1, porque el sistema lo toma como que el documento está en pesos.
>
> Por lo que puedes poner el campo Tipo de Cambio=10, sólo para que el sistema lo tome como moneda extranjera y busque el tipo de cambio del día anterior, utilizando la siguiente consulta:
>
> SELECT TOP 1 RATEDATE, RATE FROM CSCRD WHERE HOMECUR = 'MXP' AND RATETYPE = (SELECT TOP 1 DFLRATETYP FROM GL01) AND SOURCECUR = 'USD' AND RATEDATE < 20261210 ORDER BY RATEDATE DESC
>
> Nota: Debemos de hacer pruebas con las diferentes monedas que trabajan con proveedores, ingresar notas de crédito y facturas.

Los `>` vacíos solo separan sus renglones al mostrarse; el texto es el del correo. Sus valores de ejemplo (proveedor, folio y fecha) no entran al código (regla 6).

**Sus dos capturas del portal, de febrero:**
- **El alta de «Nuevo comprobante extranjero»** pide Proveedor, Fecha del comprobante, No. de factura, Moneda, Total, PDF y Comentarios.
- **La «Nota de crédito extranjera»** pide elegir una «Factura no pagada a aplicar» (por ejemplo `EXT004-5000-USD`) y toma la moneda de esa factura. Su XML de ejemplo `NCEXT001` no trae ninguna referencia a la factura, así que el builder no cambia por eso. En el sandbox, ninguna de las llaves de `metadata` de NCEXT001 nombra la factura aplicada; el contenido de `payment_info` no se revisó.

**Pregunta (3): el importador de extranjeras en zcl-rds-test.**

IMPORTADOR_EXTRANJERAS_EN_TEST=si

Es **decisión de Yahir del 2026-12-08** («el punto 3 hay que darlo por hecho de que ya funciona»). **Hortensia no lo confirmó** (desviación 2). Esa línea es la compuerta de escritura de 26-09 y 26-10: con ella, el ciclo de test puede dejar `EXT_<id>.xml` en `E:\XMLSFOCALTEC`.

**Pregunta (4): cómo cargar una OC de un proveedor extranjero en el sandbox.** Sin respuesta al 2026-12-10.
- **Hallazgo nuestro con los datos del 8-dic** (`data-sageconnect/fase_3/sandbox-2026-12-08/q1-foreign.json`), confirmado el 10-dic. EXT005 trae, además de «OC» (tipo catálogo `62db496ac087877b6920ee0e`), el campo de texto «Orden de Compra»: en el JSON, `field.external_id: Orden_de_compra` y `field.type: TEXT`. Es el mismo campo que EXT004 llenó con `PO9001`, y `extractDatosAdicionales` lo usa cuando «OC» viene vacía.
- **Propuesta para la prueba de 26-10:** escribir en ese campo una OC que Santiago dé de alta, con su recepción, en el Sage de test, sin subir nada al sandbox (que responde 412).

## Tarea 2: la consulta y el TipoCambio

### La consulta vigente (`EXISTENCIA`, `src/controller/ForeignDocs_Downloader.js`)

```js
const EXISTENCIA = congelar({
    sql: 'SELECT CASE WHEN (SELECT COUNT(*) AS NREG FROM APIBH' +
        ' WHERE IDVEND = @vendor AND IDINVC = @folio AND ERRENTRY = 0) > 0 THEN 1 ELSE 0 END AS existe',
    paramTipos: { vendor: 'VarChar', folio: 'VarChar' },
    columnas: [
        { tabla: 'APIBH', columna: 'IDVEND', parametro: 'vendor', tipo: 'char', largo: 12 },
        { tabla: 'APIBH', columna: 'IDINVC', parametro: 'folio', tipo: 'char', largo: 22 },
    ],
    provisional: false,
});
```

- **La forma.** Se revisó antes de elegir el envoltorio: su consulta devuelve siempre un renglón con el conteo `NREG`, no renglones solo cuando el documento existe. Por eso va la forma de conteo de la acción, `CASE WHEN (<su consulta>) > 0`. «`NREG >= 1`» equivale a «`> 0`». `existsInSage` sigue leyendo `recordset[0].existe` como 1 o 0.
- **Las columnas.** Solo `APIBH.IDVEND` (proveedor, `char(12)`) y `APIBH.IDINVC` (folio, `char(22)`). Ella no dio tipos ni largos, así que son los de Sage 300; el bloque de columnas del script de ensayo los compara en 26-09 con `INFORMATION_SCHEMA.COLUMNS` de la base de la empresa.
  | tabla | columna | parámetro | tipo | largo | tipo del parámetro (D-34) |
  |---|---|---|---|---|---|
  | APIBH | IDVEND | `@vendor` | char | 12 | VarChar |
  | APIBH | IDINVC | `@folio` | char | 22 | VarChar |
- **`FOLIO_MAX_LENGTH = 22`,** el largo de `IDINVC`, la única columna de folio. No cambió.
- **Sin mayúsculas.** Su consulta compara el folio tal cual, así que `existsInSage` conserva solo el `trim()` de D-08. Si un folio con minúsculas se encuentra o no depende de la intercalación de la base y de cómo guarde el importador `IDINVC`; se prueba en 26-10.
- **El comentario** dice «consulta de Hortensia del 2026-12-10 (D-08)». La palabra `PROVISIONAL` ya no aparece en el archivo.
- **Lo que no cambió (REQ-26-06).** El folio `O'NEIL-"01"` sigue sin aparecer en el texto del SQL (C-04). Una consulta que falla sigue dejando `error-sql` sin escribir (C-05). La base sigue siendo `tenant.database` como tercer argumento de `runParamQuery` (C-04).
- **Solo lectura (T-26-32).** Es un `SELECT` sin `;`, y C-20c lo fija junto con el texto exacto.

### El TipoCambio (`src/utils/ForeignXmlBuilder.js`)

- **`TIPO_CAMBIO = '10'`.** Solo marca el documento como moneda extranjera; el importador busca el tipo de cambio en CSCRD. El comentario explica por qué: no se puede omitir, y `1` lo toma como pesos.
- **Regla de pesos.** Si `Moneda` es `MXN` (recortada y sin distinguir mayúsculas), el XML lleva `TIPO_CAMBIO_PESOS = '1'`, que el importador toma como pesos. `MONEDA_PESOS = 'MXN'` es el código del portal.
- **Las exportaciones del módulo no cambian.** Siguen siendo las nueve piezas del contrato con 26-05 (B-12); las dos constantes nuevas son internas.

### Las suites

**Consulta (`tests/controller/ForeignDocs_Downloader.test.js`, de 52 a 53 casos).**
- **C-03b**, reescrita: con la consulta de Hortensia solo cuenta APIBH. Una factura y una nota que están en APIBH quedan `ya-en-sage`. Una fila de APIBH con error, o una que solo está en `POINVH1` o en `POCRNH1`, ya no cuenta, y el documento se escribe.
- **C-03c** (nueva): proveedor y folio viajan recortados y tal cual (`'  ext-min01 '` → `'ext-min01'`, `' 514-0114 '` → `'514-0114'`).
- **C-20c:** `provisional: false`, sin `PROVISIONAL` en el fuente, el texto exacto del SQL, solo lectura y las dos columnas exactas; `FOLIO_MAX_LENGTH` sigue siendo el menor largo de las columnas de folio.
- **RED (`c33cdc4`):** C-03b y C-20c en rojo, por las razones previstas: EXT002 y EXT005 salían `ya-en-sage` y `provisional` era `true`. C-03c pasó ya en rojo, porque fija una decisión que el código de 26-05 ya cumplía.
- **GREEN (`d5dfae7`):** las 7 suites del `<verify>` dieron 373/373.

**TipoCambio (`tests/utils/ForeignXmlBuilder.test.js`, de 152 a 158 casos).**
- **B-01 y B-02** comparan contra las muestras todos los campos menos `TipoCambio`, que sale de `VARIABLES_COMPARADAS` porque las muestras traen `"1"`. Un caso nuevo en cada una afirma que la muestra dice `"1"` y que el XML armado dice `"10"`, en la factura EXT004 y en la nota NCEXT001, las dos en USD.
- **B-11a:** `TIPO_CAMBIO === '10'`, y es el `TipoCambio` del XML en USD.
- **B-11c** (nueva): CAD, EUR y CLP también llevan `"10"`.
- **B-11d** (nueva): `'MXN'`, `'mxn'` y `' MXN '` llevan `"1"`, con la `Moneda` escrita recortada.
- **RED (`c009d16`):** 6 en rojo, B-01, B-02, B-11a y B-11c ×3. B-11d pasó ya en rojo, porque el builder anterior escribía `"1"` siempre.
- **GREEN (`f8e5e99`):** 379/379 en las 7 suites.

| Criterio de aceptación | Esperado | Medido |
|---|---|---|
| Suites de `<verify>` (`ForeignDocs_Downloader*`, `ForeignXmlBuilder*`, `foreign-docs-query.test.js`) | 0 en rojo | 7 suites, 379/379 |
| `provisional: false` en el controlador | 1 | 1 |
| `PROVISIONAL` en el controlador | 0 | 0 |
| `^const TIPO_CAMBIO = '10';` en el builder (criterio ajustado, desviación 1) | 1 | 1 |
| `^const TIPO_CAMBIO = ('1'\|null);` (criterio original) | — | 0 |
| `runQuery(` en el controlador | 0 | 0 |
| Revisión de redacción en cada commit | `OK` y `0` | `OK` y `0` en los cinco |

## Contexto: la consulta del tipo de cambio de Hortensia (CSCRD)

- **Qué hace el importador.** Con `TipoCambio=10` toma el tipo de cambio más reciente ANTES de la fecha del documento, del tipo de cambio por omisión de GL01 (`RATETYPE = (SELECT TOP 1 DFLRATETYP FROM GL01)`), con `HOMECUR = 'MXP'` y `SOURCECUR` = la moneda.
- **Por qué importa la hora de México (D-11).** Un documento capturado a las 19:00 del día D en México es la 01:00 del día D+1 en UTC. Con la fecha en UTC, el importador tomaría el tipo de cambio de D y no el de D-1. El builder convierte la Fecha a `America/Mexico_City` de forma explícita, así que eso no pasa.
- **Por confirmar en 26-10.** En su ejemplo, el límite es `RATEDATE < 20261210`, la fecha del día del correo. Falta ver si el importador usa la `Fecha` del XML o la fecha en que importa; si fuera la segunda, D-11 no cambiaría el tipo de cambio.

## OC en el sandbox el 2026-12-10

- **Cómo se consultó.** Un script en un directorio de `mktemp -d` del scratchpad de la sesión hizo dos GET (regla 7), desde la raíz del repo con `src/config.js` y `src/utils/PortalClient.js`:
  - `…/cfdis?documentTypes=FOREIGN&offset=0&pageSize=200&from=2026-01-01&hideValidations=true`, la de la acción;
  - la misma con `FOREIGN_CREDIT_NOTE`, para ver si la nota trae campos de OC (desviación menor 8).
- **Garantías del script.** Antes de cargar `PortalClient`, abortaba si `new URL(config.portal.url).hostname` no era exactamente `api-sandbox.portaldeproveedores.mx`. Las dos respuestas fueron 200 desde ese host. No imprimió cabeceras ni objetos de error de axios: ante un error solo guardaba el estado y el código.
- **Los crudos** quedaron en `data-sageconnect/fase_3/sandbox-2026-12-10/` (`q1-foreign.json`, `q3-foreign-credit-note.json` y `registro-peticiones.json`). Esa carpeta está en `.git/info/exclude`: `git status --short -- data-sageconnect` imprime 0 renglones.

| Documento | Estado | «OC» | «Orden_de_compra» | Lo que resuelve `extractDatosAdicionales` |
|---|---|---|---|---|
| EXT005 (FOREIGN, USD, creado el 2026-12-07) | `IN_RECEPTION` (`IN_PROCESS`) | sin la llave `value` | sin la llave `value` | vacía (`sin-oc`) |
| EXT004 (FOREIGN, USD, creado el 2026-02-06) | `PENDING_PAYMENT` (`RECEIVED`) | sin la llave `value` | `value: { raw: string(6) }` + `value_raw: string(6)` | `PO9001` |
| NCEXT001 (FOREIGN_CREDIT_NOTE, USD) | `APPLIED` (`ARCHIVED`) | no existe | no existe | vacía (no tiene campos adicionales) |

- **Lo mismo que el 8-dic:** 2 facturas y 1 nota. «OC» es el campo de catálogo (`field.type = 62db496ac087877b6920ee0e`) y «Orden_de_compra» es `TEXT`.
- **Veredicto:** sin OC asignada al 2026-12-10; se repite en 26-10. Ningún documento extranjero tiene todavía una OC elegida de la lista, así que no se sabe aún si llegaría en `value.raw` (como en el documento nacional de 26-01) o en `catalog_item`. La regla ya cubre las dos formas (B-09).
- **Decisión:** sin cambio. `extractDatosAdicionales` resuelve todo lo observado, así que no hay commit `fix(26-08)`.

## Compuerta G-BASE

Comando literal de `26-01-PLAN.md` `<verification>`; solo su JSON temporal se escribió en el scratchpad de la sesión. Se corrió sobre `f8e5e99` y se repitió sobre el HEAD final de las tareas (`56b2077`), con la misma salida:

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
TOTAL 6 suites rojas / 7 pruebas rojas / 1 saltadas / 1759 verdes / 1767
```

- **Referencia:** el `diff` de los 12 primeros renglones contra la lista de `26-01-SUMMARY.md` sale vacío (`IGUALES`).
- **TOTAL:** respecto del cierre de 26-07 (1752 de 1760), solo crecen los verdes y el total, +7 en cada uno. Son C-03c (+1) y, en el builder, +8 casos nuevos menos los 2 que salieron de B-01/B-02 al quitar `TipoCambio` de la lista compartida.
- **Intermitentes:** no salió ninguna.
- **Temporales:** las pruebas no dejaron carpetas `sc-ext-*` en `os.tmpdir()`.

## Commits de las tareas

| # | Tarea | SHA | Tipo | Archivos | `Co-Authored-By` |
|---|---|---|---|---|---|
| 1 | Consulta de existencia, en rojo | `c33cdc4` | test | `tests/controller/ForeignDocs_Downloader.test.js` | no |
| 2 | Consulta de existencia de Hortensia | `d5dfae7` | feat | `src/controller/ForeignDocs_Downloader.js` | no |
| 3 | TipoCambio, en rojo | `c009d16` | test | `tests/utils/ForeignXmlBuilder.test.js` | no |
| 4 | TipoCambio según Hortensia | `f8e5e99` | feat | `src/utils/ForeignXmlBuilder.js` | no |
| 5 | Línea larga del JSDoc | `56b2077` | refactor | `src/utils/ForeignXmlBuilder.js` | no |

- **Revisiones antes de cada commit.** Antes de cada uno de los cinco corrieron las dos revisiones, sobre el índice y sobre el mensaje. La de HANDOFF §1, con el patrón leído de ese archivo en cada corrida, dio `OK`. La de términos de la regla 5 dio `0`. El ayudante se probó antes con un texto de control que sí debía caer, y cayó.
- **Al cerrar,** sobre `git diff BASE HEAD` y `git log --format=%B BASE..HEAD`:
  - las dos revisiones vuelven a dar `OK` y `0`;
  - no hay `Co-Authored-By` ni trailer de Notion en los cinco commits de código; el commit `docs(26-08)` de este resumen sí lleva `Co-Authored-By` (D-29);
  - no hay archivos borrados;
  - en `src/` no entra ninguna primitiva de CLAUDE.md §3;
  - los valores de ejemplo de Hortensia no aparecen en lo agregado a `src/` y `tests/`; solo están en la transcripción de este resumen.

## TDD Gate Compliance

- **Consulta:** `test(26-08)` `c33cdc4` (RED, 2 en rojo) y después `feat(26-08)` `d5dfae7` (GREEN, 373/373).
- **TipoCambio:** `test(26-08)` `c009d16` (RED, 6 en rojo) y después `feat(26-08)` `f8e5e99` (GREEN, 379/379).
- **Refactor:** `refactor(26-08)` `56b2077`. Solo cambia el salto de línea de un comentario; las 7 suites siguen en 379/379.

## Hooks

- **`pre-edit-gsd-guard` y `pre-write-always-on`** dejaron pasar las Edit del controlador, del builder y de las suites: la fase 26 está activa y ningún texto nuevo trae una primitiva de su lista. Ninguno de los cuatro archivos es crítico.
- **Ningún hook bloqueó nada.** Nunca se usó `SAGECONNECT_HOOKS_BYPASS`.

## Decisiones

- **La consulta de Hortensia sustituye por completo el supuesto de D-08,** como se acordó en D-08. POINVH1 y POCRNH1 salen, porque ella dice que facturas y notas viven en APIBH.
- **Sin mayúsculas.** Solo el `trim()` de D-08; el folio con minúsculas va a la prueba de punta a punta.
- **`TipoCambio` depende de la moneda:** `'10'` para cualquier moneda que no sea MXN, y `'1'` para MXN. Las constantes son internas, así que el contrato del módulo no cambia.
- **Sin cambio en `extractDatosAdicionales`,** porque en el sandbox aún no hay una OC asignada.

## Desviaciones del plan

### Indicadas en el prompt (decisiones de Yahir)

**1. [Insumo de Hortensia] TipoCambio `'10'` y regla de pesos, no `'1'` ni `null`**
- **Encontrado en:** la tarea 1, en su respuesta.
- **Problema:** el plan (D-10) solo preveía `'1'` o `null`. Hortensia dice que no se puede omitir ni ir en 1.
- **Cambio:**
  - `TIPO_CAMBIO = '10'`, con su comentario, y la regla de pesos con su propia constante, `TIPO_CAMBIO_PESOS = '1'` para MXN.
  - El criterio de aceptación queda ajustado a `^const TIPO_CAMBIO = '10';` (medido: 1).
  - En las pruebas, B-01 y B-02 dejan de comparar `TipoCambio` contra las muestras, porque comparten `VARIABLES_COMPARADAS`, y cada una afirma `'10'`; B-11a afirma `'10'`; B-11c y B-11d son nuevas.
- **Archivos:** `src/utils/ForeignXmlBuilder.js` y `tests/utils/ForeignXmlBuilder.test.js`.
- **Commits:** `c009d16` y `f8e5e99`.

**2. [Compuerta] `IMPORTADOR_EXTRANJERAS_EN_TEST=si` sin la confirmación que pedía el criterio**
- **Problema:** el criterio de la tarea 1 pedía `=si` solo si Hortensia, o quien lo instaló, lo confirmaba. No lo confirmó.
- **Cambio:** la línea va en `=si` por decisión de Yahir del 2026-12-08, y así queda escrito arriba.
- **Riesgo para 26-10:** si el importador de extranjeras no estuviera instalado, el `EXT_<id>.xml` lo leería el importador que esté en test. Ese importador devuelve 0 aunque falle, así que la evidencia de 26-10 tiene que incluir la factura en el Sage de test (D-28).

### Corregidas automáticamente

**3. [Regla 1, formato] Una línea del JSDoc de `buildForeignXml` quedó en 169 columnas**
- **Encontrado en:** la búsqueda de marcadores, antes del resumen.
- **Problema:** el Edit de `f8e5e99` insertó la frase del TipoCambio sin partir la línea.
- **Corrección:** se partió el párrafo en renglones de menos de 100 columnas, sin cambiar el texto.
- **Commit:** `56b2077`. G-BASE se repitió sobre ese HEAD.

### Menores, dentro de los archivos del plan

4. **C-03b ya no afirma que se encuentre un folio guardado en minúsculas** (`'ext001'` contra `EXT001`). Eso dependía de la intercalación CI del modelo, no del código, y el folio con minúsculas se prueba en 26-10. En su lugar, C-03b afirma que la nota en APIBH cuenta y que POINVH1 y POCRNH1 ya no.
5. **C-03c y B-11d pasan ya en rojo.** Fijan dos decisiones que el código anterior ya cumplía: solo `trim()` y `'1'` en pesos.
6. **La regla de pesos** compara la moneda recortada y sin distinguir mayúsculas (B-11d cubre `'mxn'` y `' MXN '`). Un `'mxn'` en el XML queda como pesos y no como moneda extranjera.
7. **`tests/helpers/foreignDocsFakes.js` no cambió.** Su modelo ya sabe en qué tabla está cada fila y responde según las tablas que nombra el SQL; con eso C-03b demuestra que POINVH1 y POCRNH1 dejaron de contar.
8. **La tarea 3 también consultó `FOREIGN_CREDIT_NOTE`** (un GET más), para ver si la nota trae campos de OC. No los trae.
9. **La regla 3 para otras suites no hizo falta.** `tests/scripts/foreign-docs-query.test.js` siguió en verde (48/48): lee `EXISTENCIA.columnas` en cada corrida, así que su resumen dirá ahora «las 2 coinciden».

---

**Total de desviaciones:** 2 indicadas en el prompt, 1 corregida automáticamente (formato) y 6 menores.
**Impacto en el plan:** ningún archivo fuera de `files_modified`.

## Problemas encontrados

Ninguno en el código. Las suites salieron verdes en la primera corrida de cada implementación, y la compuerta G-BASE dio la referencia las dos veces.

**En el estado:**
- `requirements.mark-complete REQ-26-06 REQ-26-07 REQ-26-08 REQ-26-11` devolvió `not_found` para los cuatro, como en 26-07: la familia REQ-26 vive en `26-SPEC.md`, así que `.planning/REQUIREMENTS.md` no cambió.
- `state.update-progress` respondió «Progress field not found»; el progreso del frontmatter lo actualizó `state.advance-plan` (58 de 59, 98 %).
- `state.add-decision` necesitó `--phase` y `--summary`; con el texto posicional responde `summary required`.
- **El diff de STATE.md se revisó a mano antes del commit.** `status: executing` no cambió, y quedan el plan 9 de 10, 58 planes completados, la fila de la métrica, las cuatro decisiones y la sesión. La herramienta escribió la fecha UTC (2026-12-11) en `last_activity` y en «Last activity»; se cambiaron a mano a 2026-12-10, la fecha de México, como `completed` de este resumen. `last_updated` conserva su instante UTC.

## Lo que falta para la prueba de punta a punta (26-10)

**Según la nota de Hortensia:**
- **Monedas y tipos de documento:** probar factura y nota de crédito, en USD y en al menos otra moneda de proveedores (CAD, EUR o CLP).
- **Un folio con minúsculas,** para ver si la consulta lo encuentra en el segundo ciclo («ya en Sage»).
- **Tipos de cambio en CSCRD:** el Sage de test los necesita para esas monedas (`HOMECUR = 'MXP'`, el `RATETYPE` de GL01), con fecha anterior a la del documento.
- **Códigos de moneda:** confirmar que los de Sage coinciden con los del portal. Capstone usa `MXP` para pesos, y el XML lleva el código del portal (`USD`, `CAD`, `MXN`…). La regla de pesos del builder reconoce `MXN`; un documento en pesos que llegara del portal como `MXP` iría con `'10'`.
- **El tipo de cambio que toma el importador:** confirmar si usa la `Fecha` del XML o la fecha en que importa.

**Pendientes abiertos:**
- **La factura de prueba:** quién la da de alta en el sandbox del lado de Capstone.
- **La OC (pregunta 4):** sin respuesta. La propuesta es el campo de texto «Orden de Compra», con una OC que Santiago dé de alta, con su recepción, en el Sage de test.
- **La OC asignada desde la lista:** repetir la revisión de esta tarea en el sandbox, por si para entonces ya hay una.
- **El importador de extranjeras en test:** `=si` por decisión de Yahir. La evidencia de 26-10 revisa los dos lados (CLAUDE.md §0.3, D-28).
- **26-09:** el bloque de columnas del ensayo compara ahora `APIBH.IDVEND` y `APIBH.IDINVC` con la base de la empresa de test.

## Known Stubs

Ninguno. El único renglón agregado que casa con la búsqueda de marcadores (`TODO|FIXME|placeholder|coming soon|not available`, sin distinguir mayúsculas) es un falso positivo: «Todo texto pasa por xmlText», en el JSDoc del builder.

## Self-Check: PASSED

- Los cuatro archivos modificados existen y git los sigue.
- Los commits `c33cdc4`, `d5dfae7`, `c009d16`, `f8e5e99` y `56b2077` están en `git log`.
- `npx jest tests/controller/ForeignDocs_Downloader tests/utils/ForeignXmlBuilder tests/scripts/foreign-docs-query.test.js` da 379/379 sobre HEAD.
- `git status --short -- src tests` y `git status --short -- data-sageconnect` imprimen 0 renglones, y hay un solo renglón `IMPORTADOR_EXTRANJERAS_EN_TEST=`.

---
*Fase: 26-facturas-de-proveedores-extranjeros-descarga-y-xml*
*Completado: 2026-12-10*
