---
phase: 26-facturas-de-proveedores-extranjeros-descarga-y-xml
plan: 03
subsystem: api
tags: [portal, cfdis, paginacion, documentTypes, FOREIGN, FOREIGN_CREDIT_NOTE, createdFrom, getTypesCFDI, mutacion, tdd]

# Dependency graph
requires:
  - phase: 26-01
    provides: "Anclas de las seis URLs nacionales (U-01 a U-06), fixtures reales de documentos FOREIGN y FOREIGN_CREDIT_NOTE, veredicto CREATEDFROM=no-usar y la lista de referencia de la compuerta G-BASE"
  - phase: 26-02
    provides: "Línea base de la compuerta al cerrar 26-02: 1355 verdes de 1363 con los mismos 12 renglones"
  - phase: 24-paginar-descarga-cfdi
    provides: "fetchCfdiPages (paginación en serie, deduplicación por UUID o id, presupuesto, cortes, línea [PAGINACION]) y tests/helpers/getTypesCfdiFakes.js"
provides:
  - "getForeignInvoices(index, opts) y getForeignCreditNotes(index, opts) en src/utils/GetTypesCFDI.js: devuelven los items del portal, nunca lanzan"
  - "fetchCfdiPages con query.documentTypes ('CFDI' por omisión si falta, es null o es '') y createdFrom como último filtro"
  - "USAR_CREATED_FROM = false, con el veredicto de 26-01 en su comentario; createdFrom nunca viaja"
  - "tests/utils/GetTypesCFDI.extranjeros.test.js: 17 casos (X-01 a X-11)"
  - "createPortal con byDocumentType y PAGINACION_LINE con las dos consultas nuevas"
affects: [26-05 (el controlador consume los dos listados), 26-09 (compuerta G-BASE de cierre)]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Parámetro de consulta con valor por omisión que conserva las URLs de siempre, fijado por anclas literales y por una mutación que lo quita"
    - "Filtro opcional del servidor gobernado por una constante de un renglón que cita su verificación en el sandbox"
    - "Modelo del portal que responde según el documentTypes pedido, para probar que los tipos no se mezclan"

key-files:
  created:
    - tests/utils/GetTypesCFDI.extranjeros.test.js
  modified:
    - src/utils/GetTypesCFDI.js
    - tests/helpers/getTypesCfdiFakes.js
    - tests/utils/GetTypesCFDI.paginacion.test.js
    - tests/utils/GetTypesCFDI.filtro.test.js

key-decisions:
  - "USAR_CREATED_FROM = false por el veredicto CREATEDFROM=no-usar de 26-01 (DISCRIMINANTES=0): createdFrom queda conectado como último filtro de fetchCfdiPages, pero no viaja; el corte por created_at del controlador (26-05) es la garantía"
  - "Los listados extranjeros devuelven page.items tal cual: sin filterNotInSage (marcaría inválido todo lo que no trae UUID) y sin SQL; la revisión «ya está en Sage» va por folio en el controlador"
  - "getOneMonthAgoString() y createdFromFiltro(opts) se evalúan dentro del try, para que también caigan en «registra y devuelve []»; createdFromFiltro acepta opts null"

patterns-established:
  - "Un valor por omisión que protege URLs existentes se prueba con una mutación que lo quita y debe poner en rojo exactamente las anclas"

requirements-completed: [REQ-26-03, REQ-26-04, REQ-26-05]

# Metrics
duration: 12min
completed: 2026-12-08
---

# Fase 26 Plan 03: Listados de documentos extranjeros — Resumen

**`getForeignInvoices` y `getForeignCreditNotes` piden `FOREIGN` en «Pendiente de pago» y `FOREIGN_CREDIT_NOTE` sin etapa, desde el día 1 del mes anterior, con la paginación, el presupuesto y la deduplicación de la fase 24, sin SQL y sin lanzar. `fetchCfdiPages` gana `documentTypes` con `'CFDI'` por omisión: las seis URLs nacionales salen idénticas, y la mutación que quita ese valor por omisión pone en rojo justo las anclas que las fijan. `createdFrom` no viaja (`USAR_CREATED_FROM = false`).**

## Rendimiento

- **Duración:** 12 min
- **Inicio:** 2026-12-08T16:07:46Z
- **Fin:** 2026-12-08T16:20Z
- **Tareas:** 2 de 2
- **Archivos:** 1 creado y 4 modificados, exactamente los cinco de `files_modified`

## Punto de partida

BASE=3a3bfc871bd7bbd0bce143319a3fad43be6e0cda

Rama `feat/proveedores-extranjeros`, árbol limpio (`git status --short` vacío) al empezar.

## Logros

- **REQ-26-03 y REQ-26-04, la parte del listado.** Las URLs, la etapa, el `from`, la paginación página por página y el presupuesto están fijados por X-01, X-02, X-05 y X-09. Lo que falta de los dos requisitos llega en otros planes: el corte por fecha de creación y la escritura en 26-05, y el XML con `TipoDeComprobante="E"` en 26-04.
- **REQ-26-05 sigue en pie.** Las seis anclas de 26-01 están en verde sin cambios. La mutación M1 demuestra que el valor por omisión `'CFDI'` está cubierto.
- **Contrato para 26-05:** las dos funciones reciben `opts.createdFrom` (`'AAAA-MM-DD'` o `null`), devuelven los items del portal sin modificar y nunca lanzan. Ante un error lo registran y devuelven `[]`. Un listado cortado devuelve lo recibido, y el corte queda en la línea `[PAGINACION]`.
- **Siempre encendido (D-31):** el archivo sigue con un solo `setTimeout(`, el de `sleep`, y sin `Map`/`Set` de módulo. F-16 lo vigila ahora también en las dos funciones nuevas.

## `USAR_CREATED_FROM` y su porqué

`const USAR_CREATED_FROM = false;` (`src/utils/GetTypesCFDI.js:43`).

`26-01-SUMMARY.md` dice `CREATEDFROM=no-usar` y `DISCRIMINANTES=0`. El 2026-12-08 el sandbox devolvió exactamente lo creado desde cada uno de los 3 días probados. Pero ningún documento tenía su fecha y su creación en días distintos, así que la tabla no distingue si el servidor filtra por creación o por la fecha del comprobante. Usarlo podría dejar fuera, sin aviso, un documento con fecha anterior al corte y creado después.

Lo que quedó en el código:
- **`['createdFrom', query.createdFrom]`** es el último elemento de `filtros` (D-33). La comprobación con `node` del plan imprime `true`.
- **`createdFromFiltro(opts)`** devuelve `null` mientras la constante sea `false`. Si se enciende, solo deja pasar textos con la forma exacta `^\d{4}-\d{2}-\d{2}$`.
- **El comentario de la constante** cita D-33, la fecha y el resultado de la verificación y el número de discriminantes. Dice además que una verificación futura con otro resultado se aplica cambiando ese renglón (como D-28 de la fase 24) y que el corte por `created_at` del controlador es la garantía (D-04).

`26-01-SUMMARY.md` dice que «26-03 no agrega `createdFrom` a `fetchCfdiPages`». Este plan, escrito para cualquiera de los dos veredictos, pide el filtro conectado y gobernado por la constante. Se siguió el plan: el parámetro existe, pero no viaja nunca, que es lo que pide el veredicto.

## Las URLs extranjeras exactas

Con `portal.url = 'http://test'`, tenant `T1` y `getOneMonthAgoString() = '2026-09'`, que son los valores de las pruebas:

| Función | URL de la página en `offset` = o |
|---|---|
| `getForeignInvoices(0, { createdFrom: '2027-01-25' })` | `http://test/api/1.0/extern/tenants/T1/cfdis?documentTypes=FOREIGN&offset=<o>&pageSize=200&stage=PENDING_TO_PAY&from=2026-09-01&hideValidations=true` |
| `getForeignCreditNotes(0, { createdFrom: '2027-01-25' })` | `http://test/api/1.0/extern/tenants/T1/cfdis?documentTypes=FOREIGN_CREDIT_NOTE&offset=<o>&pageSize=200&from=2026-09-01&hideValidations=true` |

- Ninguna lleva `cfdiType` ni `createdFrom`, y la de notas no lleva `stage`.
- Las cabeceras son `PDPTenantKey` y `PDPTenantSecret` del tenant.
- X-01 pide 0, 200 y 400 en serie (`maxInFlight` = 1). X-02 pide 0 y 200.

Líneas de bitácora en `GetTypesCFDI`:
- Inicio: `[START] Iniciando listado de facturas extranjeras (FOREIGN) PENDING_TO_PAY para index=<i>` y `[START] Iniciando listado de notas de crédito extranjeras (FOREIGN_CREDIT_NOTE) para index=<i>`.
- Paginación: `[PAGINACION] consulta=getForeignInvoices …` o `consulta=getForeignCreditNotes …`, con el formato de D-17 de la fase 24.
- Error: `Error al obtener las facturas extranjeras (FOREIGN) para index=<i>: <mensaje>`, o el equivalente de las notas.

## La suite (tarea 1)

`tests/utils/GetTypesCFDI.extranjeros.test.js`, 378 renglones y 17 casos:

| Caso | Qué fija |
|---|---|
| X-01 | 450 facturas: tres páginas en serie, URL literal, credenciales, sin `cfdiType`; devuelve los 450 |
| X-02 | 250 notas: URL literal de `FOREIGN_CREDIT_NOTE`, sin `stage` ni `cfdiType` |
| X-03 | Con los fixtures reales (`uuid: ''`, sin `cfdi`): ningún `runQuery`, ninguna línea `[FILTRO-SAGE]`, mismos objetos y sin mutarlos |
| X-04 (4 casos) | Sin `opts`, `opts` null, `createdFrom: null` y `'2027-1-5'`: ninguna URL lleva `createdFrom` y el listado se pide igual |
| X-05 (2 casos) | Línea `[PAGINACION]` exacta en `info` con `corte=completo` y una línea `[START]` con el tipo y el índice |
| X-06 (2 casos) | 400 en la página 0: `resolves.toEqual([])`, sin reintento y la línea en `error` con `corte=pagina-fallida offset_fallido=0` |
| X-07 | Un `id` repetido en la segunda página se devuelve una vez y se conserva la primera aparición |
| X-08 | Con `byDocumentType`, `getTypeI` recibe solo lo de `CFDI` (con su URL de siempre) y cada listado extranjero solo lo suyo, sin consultas SQL nuevas |
| X-09 | Páginas de 80 s: corta con `corte=presupuesto` tras 1 página con `stepTimeoutMs` de 300 s, y tras 2 con 400 s (se lee en cada llamada) |
| X-10 | Fuente sin comentarios: las dos funciones contienen `fetchCfdiPages(` y `listingBudgetMs()`, y no contienen `filterNotInSage(`, `cfdiType`, `pageSize=0` ni `runQuery(` |
| X-11 (2 casos) | Si falla el registro de la línea `[PAGINACION]`, la función registra el error y resuelve `[]` |

El ayudante (`tests/helpers/getTypesCfdiFakes.js`) tiene los dos cambios del plan y una frase más en la cabecera:
- `PAGINACION_LINE` admite `getForeignInvoices|getForeignCreditNotes`.
- `createPortal` acepta `byDocumentType`. Sin esa llave se comporta igual que antes.

**RED (`9335fe1`):** 17 de 17 en rojo, todos por `is not a function` salvo X-10, que cae en `toBeDefined`. En X-03 y X-08 las aserciones previas a la llamada pasaron, incluida la parte de `getTypeI`: caen solo al llamar la función que falta. Con el ayudante ampliado, paginación, filtro y anclas dieron 62/62.

Conteos de aceptación de la tarea 1:
- En el ayudante, `getForeignInvoices` aparece en 2 renglones, `getForeignCreditNotes` en 2 y `byDocumentType` en 5.
- `git show --stat` lista solo los dos archivos.
- La suite tiene 0 renglones con `console.log`.

## La implementación (tarea 2)

**GREEN (`2d7aff2`):** las cuatro suites de `<verify>` dan 79/79 (17 + 62).

| Criterio | Esperado | Medido |
|---|---|---|
| `command grep -c "documentTypes=CFDI&offset"` | 0 | 0 |
| `command grep -cF 'documentTypes=${encodeURIComponent(documentTypes)}'` | 1 | 1 |
| `command grep -cF "documentTypes=CFDI"` | 2 | 2 (L62 `getTypeP` y L204 `getTypeIToSend`, sin tocar) |
| `command grep -o "setTimeout(" \| wc -l` | 1 | 1 |
| orden `providerId` < `createdFrom` (`node -e` del plan) | `true` | `true` |
| `command grep -cE "^const USAR_CREATED_FROM = (true\|false);"` | 1, con el valor del veredicto | 1, `false` = `no-usar` |
| bloques del diff de las dos suites existentes desde `BASE` | cabecera y P-01; L593 | `@@ -12,7 +12,9 @@` y `@@ -104,9 +106,11 @@` (paginación); `@@ -590,7 +590,7 @@` (filtro) |

- **El comentario del presupuesto (L24-34)** agrega la cuenta del paso `downloadForeignDocs`: `2 × (75 s + ~30 s) ≈ 210 s < 300 s` con su propio `stepTimeoutMs`, y el tope del 80 % de su lazo por documento (D-32).
- **P-01** pasa a la lista ordenada de 8. La cabecera de la suite de paginación dice ahora que, desde 26-03, P-01 falla contra `origin/master` y deja de ser ancla.
- **F-16** recorre también `getForeignInvoices` y `getForeignCreditNotes`.
- **Hooks.** `pre-write-always-on` revisó cada Edit de `src/utils/GetTypesCFDI.js` y ninguno quedó bloqueado. Ningún texto nuevo trae `setTimeout(`, `setInterval(`, `.addListener(`, `axios.create` ni `documentTypes=CFDI`. Nunca se usó `SAGECONNECT_HOOKS_BYPASS`.

## Mutación M1 (discrimina)

`fetchCfdiPages` con `const documentTypes = query.documentTypes;`, sin valor por omisión. Se aplicó después del commit GREEN, con un script anclado en el scratchpad de la sesión que no escribe si el ancla no aparece exactamente una vez.

- **Anclas:** U-01, U-02, U-03 y U-04 en rojo (`Tests: 4 failed, 2 passed, 6 total`), con la URL recibida `…/cfdis?documentTypes=undefined&offset=0&…`. U-05 y U-06 siguen verdes: arman su URL a mano y no pasan por `fetchCfdiPages`.
- **Las otras tres suites:** caen también F-01, F-02, P-02, P-19 y X-08, las cuatro URLs nacionales que ya fijaba la fase 24 más la separación por tipo (`5 failed, 68 passed`). Las 9 rojas son exactamente los casos que fijan una URL nacional que pasa por `fetchCfdiPages`.
- **Restauración:** `git checkout -- src/utils/GetTypesCFDI.js`. `git diff --exit-code` dio **0**, el blob del árbol quedó igual al de HEAD (`2e0b761297ab50cb78ac541e506210a9a822900d`), el índice vacío, y las cuatro suites volvieron a 79/79. La mutación nunca entró al índice.

## Compuerta G-BASE

Comando literal de `26-01-PLAN.md` `<verification>`; solo su JSON temporal se escribió en el scratchpad de la sesión. Se corrió antes del commit GREEN y otra vez sobre el HEAD final, después de restaurar M1. Las dos corridas dieron lo mismo:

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
TOTAL 6 suites rojas / 7 pruebas rojas / 1 saltadas / 1372 verdes / 1380
```

- **Referencia:** `diff` de los 12 primeros renglones contra la de `26-01-SUMMARY.md`: vacío.
- **TOTAL:** respecto del cierre de 26-02 (1355 de 1363) solo crecen los verdes y el total, +17 en cada uno: los 17 casos de la suite nueva.
- **Fallas intermitentes:** no apareció ninguna de las dos conocidas.

## Commits de las tareas

1. **Tarea 1, la suite en rojo y los modelos de prueba:** `9335fe1` (test), dos archivos.
2. **Tarea 2, `documentTypes` y `createdFrom` en `fetchCfdiPages`, las dos funciones y los ajustes de P-01 y F-16:** `2d7aff2` (feat), tres archivos.

Antes de cada commit se corrieron dos revisiones, sobre el índice y sobre el mensaje: la de HANDOFF §1, con el patrón leído de ese archivo en cada corrida, dio `OK`, y la de términos de §2 y rutas de la máquina dio `0`. Ninguno lleva `Co-Authored-By` ni trailer de Notion. `git log --format=%B -2` y `git diff BASE HEAD` vuelven a pasar las dos. `git diff --name-only BASE HEAD` lista exactamente los cinco archivos de `files_modified`.

## TDD Gate Compliance

El orden es el correcto: `test(26-03)` `9335fe1` (RED: 17 de 17 en rojo) y después `feat(26-03)` `2d7aff2` (GREEN: 79/79). No hizo falta un commit de refactor.

## Decisiones

- **`USAR_CREATED_FROM = false`** (ver su sección).
- **Sin `filterNotInSage` ni SQL en los listados extranjeros** (D-03). La revisión «ya está en Sage» de estos documentos va por proveedor y folio, con `runParamQuery`, en 26-05.
- **`getOneMonthAgoString()` y `createdFromFiltro(opts)` se evalúan dentro del `try`.** El molde de `getTypeE` calcula la fecha antes del `try`; aquí, una falla al calcularla también cae en «registra y devuelve `[]`». El `[START]` sigue fuera, como en el molde.

## Desviaciones del plan

Ninguna cambia el alcance ni toca un archivo fuera de `files_modified`. Todas son menores:

1. **La suite cubre más que X-01 a X-10.** El `<done>` de la tarea 1 pide «el contrato completo», y estos casos fijan partes de `<interfaces>` que 26-05 consume:
   - **X-11 (2 casos)** prueba la rama del `catch` («nunca lanzan»).
   - **X-04 agrega `opts` null.** Sin la guarda de `createdFromFiltro`, una llamada con `null` habría lanzado dentro del `try` y devuelto `[]` sin pedir nada al portal, en silencio.
   - **X-08 cubre también las notas de crédito.**
   - **X-09 cambia `stepTimeoutMs` a 400 s** para demostrar que el presupuesto se lee en cada llamada.
   - **X-10 exige además `listingBudgetMs()`** y la ausencia de `runQuery(`.

   La nota S-6 de la cabecera dice «DEBEN FALLAR X-01 a X-11».
2. **`createdFromFiltro` vive junto a `listingBudgetMs` y `providerListingBudgetMs`,** con los otros ayudantes privados de los listados. El plan no fijaba su lugar. Así `getForeignInvoices` queda inmediatamente después de `getTypeE`.
3. **`createPortal` usa `hasOwnProperty`** en lugar del literal `scenario.byDocumentType[params.documentTypes] || []`. Da lo mismo para cualquier tipo, pero no toma llaves del prototipo, como `toString`. Es el mismo estilo de `pages` y `bodies` en ese ayudante.

---

**Total de desviaciones:** 3 menores.
**Impacto en el plan:** ninguno. Los criterios de aceptación se cumplen como están escritos.

## Problemas encontrados

Ninguno. La mutación y las dos compuertas salieron a la primera.

## Lo que necesitan los planes siguientes

- **26-05:**
  - Llama `getForeignInvoices(index, { createdFrom: startDate })` y `getForeignCreditNotes(index, { createdFrom: startDate })`. El valor llega, pero no viaja al portal, así que el corte por `metadata.created_at` en hora de México es el único corte (D-04).
  - Los items llegan sin `cfdi` y con `uuid: ''`: el nombre de archivo sale del `id` de 24 hexadecimales.
  - Un `[]` no distingue «no hay» de «no se pudo ver». La causa está en la línea `[PAGINACION]` de `GetTypesCFDI.log` (`corte=` y el nivel).
  - Con el fake del portal, `stage` no se modela: X-03 devuelve también EXT005 (`IN_RECEPTION`). Las pruebas del controlador no deben esperar que el listado filtre por etapa.
- **26-09:** la compuerta G-BASE de cierre parte de 1372 verdes de 1380 con los mismos 12 renglones.

## Known Stubs

Ninguno. El filtro `createdFrom` está conectado pero apagado a propósito (`USAR_CREATED_FROM = false`): lo gobierna un veredicto del sandbox y no le falta ningún dato.

## Self-Check: PASSED

- Los cinco archivos existen y git los sigue (`git ls-files --error-unmatch`).
- Los commits `9335fe1` y `2d7aff2` están en `git log`.
- `npx jest tests/utils/GetTypesCFDI.extranjeros.test.js tests/utils/GetTypesCFDI.paginacion.test.js tests/utils/GetTypesCFDI.filtro.test.js tests/utils/GetTypesCFDI.urls-nacionales.test.js` da 79/79.
- `git diff --exit-code -- src/utils/GetTypesCFDI.js` sale con 0 y `git status --short -- src tests` está vacío.

---
*Fase: 26-facturas-de-proveedores-extranjeros-descarga-y-xml*
*Completado: 2026-12-08*
