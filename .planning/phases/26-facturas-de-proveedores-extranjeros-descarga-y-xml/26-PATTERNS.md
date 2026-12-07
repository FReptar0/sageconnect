# Fase 26: Facturas de proveedores extranjeros: descarga y XML — Mapa de patrones

**Mapeado:** 2026-12-07
**Árbol medido:** rama `feat/proveedores-extranjeros`, `9cc1ee0`
**Archivos analizados:** 29. Son 13 nuevos: 3 de `src/`, 9 de `tests/` y la carpeta `tests/fixtures/foreign/`. Los otros 16 son modificados: 6 que pide el CONTEXT, 2 pruebas que se ponen en rojo sin remedio, 4 recomendados y 4 opcionales.
**Analogs encontrados:** 26 / 29. Tres no tienen analog directo: el congelado de la addenda nacional, los parámetros de `runParamQuery` y la subcarpeta de fixtures.
**Fuente de la lista:** `26-CONTEXT.md` (D-01..D-31) y `26-SPEC.md` (REQ-26-01..17). No hay RESEARCH.md.

> Para el planificador. Los extractos son literales del árbol, en los renglones indicados. Los que dicen **molde** se armaron a partir de esos renglones y todavía no existen. Hoy se midieron, con el Node 23.10 y el xml2js 0.6.2 del repo, las salidas de xml2js, `Intl.DateTimeFormat` y Jest; cada medición se cita donde se usa. Lo que agranda el radio de impacto va en «Minas», no dentro de un patrón.

---

## Resumen para el planificador (lo que cambia el plan)

1. **El paso nuevo no puede copiar el `throw stepErr` de los siete pasos.** Cada bloque de empresa relanza (`src/background.js:143, 179, 215, 251, 287, 323, 359`), y el `catch` de empresa (`:369-383`) se salta los pasos que faltan. REQ-26-02 pide lo contrario. El molde es híbrido: toma la estructura del bloque `downloadCFDI` (`:152-186`) y el `catch` sin relanzar de los bloques globales (`:56-66`, `:95-105`, `:402-412`).
2. **La compuerta tiene que leer `config.foreignDocs?.enabled === true`, con encadenamiento opcional**, y no `config.foreignDocs.enabled` como escribe D-05. Ningún doble de config de las suites que corren `forResponse` trae esa llave. Sin el `?.`, el `TypeError` cae en el `catch` de empresa y `checkPayments` y los siguientes dejan de correr. Eso pone en rojo `tests/integration/daily-summary-dispatch.test.js:311, :332, :367, :383, :412` (`expectStepsRanOncePerTenant`) y `:434-437` (D-03). Precedente en el mismo archivo: `src/background.js:394`.
3. **`tests/integration/timeout-logging.test.js:243-245` fija en 10 las apariciones de `await withStepTimeout(` en `src/background.js`.** Las cuenta sobre el fuente crudo, comentarios incluidos. El paso nuevo las sube a 11: hay que cambiar el número y agregar las dos aserciones espejo que tienen los otros pasos (`:247-256`). Ningún comentario nuevo puede contener el texto `await withStepTimeout(`.
4. **`tests/utils/GetTypesCFDI.paginacion.test.js:107-116` (P-01) fija la API exportada en 6 funciones.** Las dos de D-03 la ponen en rojo y hay que ampliar la lista. Por la misma razón, `valorLog` e `idLog` no se exportan: se copian en el controlador.
5. **D-06 dice «en `validate()`», pero las guardas no viven ahí.** `validate()` (`src/config.js:36-57`) solo revisa `REQUIRED`. Las guardas de formato están en el bloque de módulo (`:398-653`): las nuevas van después de G8 (`:647-653`) y antes del aviso de la API key (`:655-658`). Falta también la guarda `typeof !== 'boolean'` del interruptor, como G7 (`:641-645`): `parseEnvSwitch` devuelve `null` ante un `'ture'`. Y `config.js` no puede importar `isIsoDate` de `src/utils/DailySummary.js`, porque DailySummary carga EomNotification y esta carga config: sería un ciclo. La fecha se valida con un ayudante propio, al estilo de `parseDailySummaryTime` (`:180-189`).
6. **`TimezoneHelper` no tiene nada reutilizable para D-11** (inventario en § ForeignXmlBuilder). Todas sus funciones formatean el instante actual, ninguna recibe una fecha, todas leen `config.app.timezone` y usan `hour12: false`, el riesgo W-05 de la 20.7 (que la medianoche salga como `24`). El formateador nuevo va en `ForeignXmlBuilder.js`, con `timeZone: 'America/Mexico_City'` fijo y `hourCycle: 'h23'`.
7. **D-25 no se cumple poniendo `process.env.TZ = 'UTC'` dentro de un archivo de Jest.** Medido hoy con el Jest 29 del repo: dentro de la prueba, después de asignar `TZ`, `getTimezoneOffset()` sigue en 360. Solo cambia si el proceso arranca con `TZ=UTC`. Las pruebas de zona horaria van en un proceso hijo con `env.TZ = 'UTC'`, con el arnés de `tests/config.daily-summary.test.js:140-161`.
8. **Ni `getAfeAndOrden` ni `agregarEtiquetaAddenda` se exportan**: `src/controller/CFDI_Downloader.js:320-322` solo exporta `downloadCFDI`. Sin tocar ese archivo, el congelado de la addenda nacional (REQ-26-05) y la prueba de D-13 («las dos reglas dan lo mismo») solo pueden pasar por `downloadCFDI(index)` de punta a punta, con dobles (§ Sin analog). Además, la regla real no es «si `OC` viene vacío». Es «si `OC` existe y tiene `value`» (`:33-43`, comentario en `:21`): con `OC.value = { raw: '' }` no cae a «Orden de compra» (Mina M-4).
9. **El `Builder()` por omisión de xml2js ya produce el encabezado de los XML de muestra**: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`, con LF. Además **omite los atributos `null` o `undefined`**, así que D-10 (`TipoCambio: null` → sin atributo) no necesita código aparte. Medido hoy.
10. **La addenda necesita `IdBase`, y el documento no trae receptor.** El nacional saca `IdBase` de `FESAPARAM` con el RFC receptor del CFDI (`CFDI_Downloader.js:166-173`, con literal). Para el extranjero va la misma consulta con `tenants[index].externalId`, por `runParamQuery` contra `'FESA'`, una vez por llamada.
11. **El script de ensayo tiene que cerrar el pool en su `finally`** (`daily-summary-preview.js:230-236`): si no, el proceso no termina. También debe usar `process.exitCode` en vez de `process.exit` y llevar la guarda `require.main === module`, que exige `tests/no-process-exit.test.js:173-192`.
12. **El documento ya trae la clave del proveedor** en `metadata.provider_external_id`. Está en el JSON local del sandbox, junto a `provider_id`; ese archivo se editó a mano, así que hay que confirmarlo en un fixture real. Con esa clave, la revisión «ya en Sage» puede ir antes del `GET /providers/{id}` y ahorrarlo en los que ya están. Aparte, el swagger documenta `createdFrom` (D-04), pero el sandbox no lo probó el 7-dic.

---

## Verificación de las afirmaciones del CONTEXT

| Decisión | Afirmación | Veredicto | Evidencia |
|---|---|---|---|
| D-03 | `fetchCfdiPages` ~L511, `documentTypes=CFDI` fijo en L553 | ✅ | `src/utils/GetTypesCFDI.js:511` y `:552-554`. `getTypeI` está en `:147` y `getTypeE` en `:291` (el CONTEXT dice ~146 y ~289). |
| D-03 | La deduplicación por `id` ya cubre a las extranjeras | ✅ | `:576-590`: si no hay `cfdi.timbre.uuid`, la clave es `'id:' + item.id`. El `uuid: ""` del nivel superior del documento no se lee. |
| D-03 | Las nuevas devuelven los items sin el filtro de la fase 24 | ✅ (necesario) | `filterNotInSage` (`:643-775`) marca `invalida/uuid-ausente` todo lo que no trae `cfdi.timbre.uuid` (`:654-656`): con las extranjeras devolvería `[]`. |
| D-03 | NC «sin `stage`» | ✅ + detalle | `getTypeE` manda también `hideValidations: true` (`:299`). D-03 no lo dice para las NC: se copia de `getTypeE`. |
| D-04 | «Si el portal acepta un parámetro de fecha de creación…» | ⚠️ existe en el swagger | `.planning/codebase/swagger-spec-raw.json`, `GET …/cfdis`, documenta `createdFrom` y `createdUntil` (`yyyy-MM-dd`, «desde las 00:00 hrs»). No aparece en la tabla del sandbox del 7-dic, así que está sin verificar. Si se usa, va al FINAL de `filtros` (`:518-524`) para no mover las URLs nacionales. |
| D-05 | El patrón de los pasos es un try/catch que registra y sigue | ❌ **Resumen 1 y 2** | Los siete pasos relanzan; solo los tres bloques globales siguen sin relanzar. |
| D-05 | `[EOM-SKIP]` en L45-50 | ✅ | `src/background.js:46-47`. |
| D-06 | El guard va «en `validate()`» | ❌ **Resumen 5** | `src/config.js:36-57` frente a `:398-653`. |
| D-06 | `parseEnvSwitch` ~L136-161; `externalId` L77-84 | ✅ | `:157-164` (su comentario empieza en `:135`); `:79-85`. |
| D-07 | `runQuery` L51-56 | ✅ | `src/utils/SQLServerConnection.js:51-56`. No hay ninguna consulta con parámetros en `src/`: `grep "\.input("` sale vacío. |
| D-08 | `IDVEND` + número de factura en `APIBH` con `ERRENTRY = 0` | ✅ las columnas existen | `src/controller/PortalPaymentController.js:393-395` ya cruza `APIBH` por `IDVEND` + `IDINVC` con `H.ERRENTRY = 0`, y `:374-377` lee `APOBL` por `IDINVC` + `IDVEND`. Esto respalda el supuesto; no lo sustituye. |
| D-11 | «Si TimezoneHelper ya tiene una función equivalente, se reutiliza» | ❌ **Resumen 6** | Inventario en § ForeignXmlBuilder. |
| D-13 | Addenda en L220-300, `bank_name` en L227, `GET /providers` en L159 | ✅ con matiz | La addenda está en `:257-301` y los datos que la alimentan en `:208-255`; `:227` y `:159`, exactos. Los dos XML de muestra traen exactamente los mismos elementos y atributos de addenda, en el mismo orden (medido hoy, solo nombres). |
| D-13 | «La misma regla que `getAfeAndOrden`: si OC viene vacío, Orden de compra» | ⚠️ **Mina M-4** | La regla mira `ocObj.value`, no `ocObj.value.raw`. |
| D-25 | «Fuerzan TZ=UTC en el proceso de prueba» | ⚠️ **Resumen 7** | Medido hoy. |
| D-30 | Tres archivos protegidos | ✅ + uno más | `.claude/hooks/pre-edit-critical.sh` lista `config.js`, `background.js` y `SQLServerConnection.js`. Además, `.claude/hooks/pre-write-always-on.sh` bloquea en `src/**/*.js` cualquier contenido con `setTimeout(` que no traiga cerca una palabra de limpieza. El bloque nuevo de `background.js` la trae, por la espera entre pasos. |
| HANDOFF §1 | Redacción | ✅ | Hoy ninguno de los 14 archivos existentes que se van a tocar contiene los términos del grep de HANDOFF §1 (0 en cada uno). El hook no va a bloquear por líneas de contexto. |

---

## Clasificación de archivos

| Archivo | Rol | Flujo de datos | Analog más cercano | Calidad |
|---|---|---|---|---|
| `src/controller/ForeignDocs_Downloader.js` (NUEVO) | controlador | request-response + file-I/O, lote por empresa | `src/controller/CFDI_Downloader.js` + `filterNotInSage` (`src/utils/GetTypesCFDI.js:643-775`) | de rol (exacto en forma) |
| `src/utils/ForeignXmlBuilder.js` (NUEVO) | utilidad pura | transform | addenda de `CFDI_Downloader.js:208-306` + contrato de módulo puro de `src/utils/DailySummary.js:7-15` | de rol |
| `src/scripts/foreign-docs-query.js` (NUEVO) | script de operador | lote de solo lectura + escritura en carpeta de ensayo | `src/scripts/daily-summary-preview.js` (+ `po-query.js` para el sobre) | exacto |
| `src/utils/GetTypesCFDI.js` (MOD) | utilidad | request-response paginado | `getTypeE` (`:291-316`) y `fetchCfdiPages` (`:511-622`) | exacto |
| `src/utils/SQLServerConnection.js` (MOD, protegido) | utilidad | CRUD (SELECT) | `runQuery` (`:51-56`) | exacto en forma; sin precedente de parámetros |
| `src/background.js` (MOD, protegido) | orquestador | event-driven (ciclo) | bloque `downloadCFDI` (`:152-186`) + bloque EOM (`:46-66`) | exacto (híbrido) |
| `src/config.js` (MOD, protegido) | config | transform | `notifications.dailySummary` (`:363-373`) + G7/G8 (`:641-653`) | exacto |
| `.env.example` (MOD) | documentación de config | — | bloque de la fase 20.7 (`:195-224`) | exacto |
| `docs/OPERATIONS.md` (MOD) | documentación | — | § Daily summary email (`:98-199`) | exacto |
| `tests/config.foreign-docs.test.js` (NUEVO) | prueba | proceso hijo | `tests/config.daily-summary.test.js` | exacto |
| `tests/SQLServerConnection.runParamQuery.test.js` (NUEVO; o ampliar `tests/SQLServerConnection.test.js`) | prueba | — | `tests/SQLServerConnection.test.js` | exacto |
| `tests/utils/GetTypesCFDI.extranjeros.test.js` (NUEVO) | prueba | — | F-01/F-02 de `tests/utils/GetTypesCFDI.filtro.test.js` | exacto |
| `tests/utils/ForeignXmlBuilder.test.js` (NUEVO) | prueba | — | fixture de `tests/utils/EomNotification.test.js:154-156` + proceso hijo para TZ | de rol |
| `tests/controller/ForeignDocs_Downloader.test.js` (NUEVO) | prueba | carpeta temporal real | `tests/controller/Providers_Downloader.xml-error.test.js` + `tests/helpers/getTypesCfdiFakes.js` | de rol |
| `tests/helpers/foreignDocsFakes.js` (NUEVO) | ayudante de prueba | — | `tests/helpers/getTypesCfdiFakes.js` | exacto |
| `tests/services/background.forResponse.foreignDocs.test.js` (NUEVO) | prueba | — | `tests/integration/daily-summary-dispatch.test.js` | exacto |
| `tests/scripts/foreign-docs-query.test.js` (NUEVO) | prueba | — | `tests/scripts/daily-summary-preview.test.js` | exacto |
| `tests/controller/CFDI_Downloader.addenda.test.js` (NUEVO, congelado nacional) | prueba | — | ninguno directo | **sin analog** |
| `tests/fixtures/foreign/` (NUEVO) | fixtures | — | `tests/fixtures/*.html` (planos) | solo la convención |
| `tests/integration/timeout-logging.test.js` (MOD, obligatorio) | prueba | — | — | Resumen 3 |
| `tests/utils/GetTypesCFDI.paginacion.test.js` (MOD, obligatorio) | prueba | — | — | Resumen 4 |
| `tests/helpers/getTypesCfdiFakes.js` (MOD, si se reutiliza) | ayudante | — | — | `PAGINACION_LINE` (`:19`) |
| `tests/services/background.forResponse.stepTimeout.test.js`, `tests/integration/daily-summary-dispatch.test.js`, `tests/services/background.startChildProcess.timeout.test.js` (MOD, recomendado) | prueba | — | — | agregar el `jest.mock` del controlador nuevo |
| `tests/envelope-contract.test.js`, `tests/utils/GetTypesCFDI.filtro.test.js` F-16, `public/schedule.html`, `src/services/LogDashboardService.js` (MOD, opcionales) | — | — | — | ver § Pruebas existentes y Mina M-10 |

---

## Asignación de patrones

### `src/controller/ForeignDocs_Downloader.js` (controlador, request-response + file-I/O) — NUEVO

**Analogs:** `src/controller/CFDI_Downloader.js` para la forma del controlador, los datos del proveedor y la addenda. `filterNotInSage` en `src/utils/GetTypesCFDI.js:643-775` para el registro por documento, los contadores y las líneas de log.

**Imports y credenciales por empresa** (`CFDI_Downloader.js:1-15`):
```js
const { getTypeE, getTypeI } = require('../utils/GetTypesCFDI');
const portalClient = require('../utils/PortalClient');
const config = require('../config');
const fs = require('fs');
const path = require('path');
const { runQuery } = require('../utils/SQLServerConnection');
const parser = require('xml2js').parseString;
const xmlBuilder = require('xml2js').Builder;
const { logGenerator } = require('../utils/LogGenerator');

const url = config.portal.url;

const tenantIds = config.portal.tenants.map(t => t.id);
const apiKeys = config.portal.tenants.map(t => t.key);
const apiSecrets = config.portal.tenants.map(t => t.secret);
```
Lo que cambia: importa `getForeignInvoices` y `getForeignCreditNotes`, `runParamQuery` y el armado de `ForeignXmlBuilder`, y define `const LOG_FILE = 'ForeignDocs'` (D-16). **`config.foreignDocs`, `config.paths.downloads` y `databases[index]` se leen dentro de la función, nunca al cargar el módulo.** Precedente: `GetTypesCFDI.js:366-369` («Se lee en cada llamada, nunca al cargar el módulo»). Hay una razón concreta: `tests/integration/eom-dispatch.test.js:25-51, :76` y `payment-report-dispatch.test.js:26, :78` cargan el `background.js` real, que con este cambio carga este controlador real, y sus dobles de config no traen `foreignDocs`. Lo único seguro a nivel de módulo son los `map` de arriba.

**`GET /providers/{id}`** (`CFDI_Downloader.js:63` y `:157-164`):
```js
const urlBase = (index) => `${url}/api/1.0/extern/tenants/${tenantIds[index]}`;
```
```js
        const apiKey = apiKeys[index];
        const apiSecret = apiSecrets[index];
        const response = await portalClient.get(`${urlBase(index)}/providers/${dataCfdi.providerId}`, {
            headers: {
                'PDPTenantKey': apiKey,
                'PDPTenantSecret': apiSecret
            }
        });
```
En el nacional, este `await` está dentro de un callback de `fs.readFile` y un rechazo se escapa sin atrapar. Aquí va en un `try/catch` por documento. Un GET que falla no tiene motivo en la lista de D-16: hay que decidirlo (por ejemplo `error-portal`). Si se quiere no repetir el GET de un mismo proveedor, se usa un `Map` **local a la llamada**, como `porRfc` (`GetTypesCFDI.js:689-695`, «Todo el estado es local a la llamada»).

**Primera cuenta, domicilio y contacto, y el caso sin cuenta** (`CFDI_Downloader.js:175-199`):
```js
        const bankAccounts = response.data.expedient.bank_accounts;
        const firstBankAccountKey = Object.keys(bankAccounts)[0];
        const firstBankAccountValue = bankAccounts[firstBankAccountKey];
        ...
        if (!firstBankAccountValue) {
            console.log(`[WARN] No se tienen los datos del banco. Eliminando archivo: ${xmlPath}`);
            logGenerator(logFileName, 'error', 'No se tienen los datos del banco. Eliminando archivo: ' + xmlPath);
```
En el extranjero no hay archivo previo que borrar: el caso queda como `motivo=sin-cuenta`, no se escribe y se reintenta en cada ciclo (REQ-26-07). `bank_accounts` podría no venir: hay que protegerlo con `?.` y `|| {}`.

**El registro por documento** (`GetTypesCFDI.js:650-675`), en el que se apoyan el resumen (D-16) y la tabla del script (D-19):
```js
        const registros = [];
        for (const item of items) {
            const rawUuid = item?.cfdi?.timbre?.uuid;
            const registro = { item, rawUuid, uuid: null, key: null, rfc: null, resultado: null, detalle: null };
            if (typeof rawUuid !== 'string' || rawUuid.trim() === '') {
                registro.resultado = 'invalida';
                registro.detalle = 'uuid-ausente';
            } else if (!UUID_REGEX.test(rawUuid.trim())) {
```
Molde del registro: `{ item, tipo: 'I'|'E', id, folio, proveedor, moneda, total, resultado: 'antes-del-corte'|'ya-en-sage'|'escrito'|'aviso', motivo }`. El controlador devuelve `{ tenant, cuenta, documentos }`; el ciclo lo ignora y el script lo imprime. Es el mismo contrato «el paso devuelve un resumen» que `processOrderChanges` (`tests/envelope-contract.test.js:97`).

**Orden de las revisiones (recomendación).** D-01 pone «revisar en Sage» antes de «validar», y se puede respetar si la clave del proveedor sale del documento (Resumen 12):
1. `created_at` contra la fecha de corte → `antes-del-corte` (solo cuenta).
2. `metadata.provider_external_id` vacío → `sin-proveedor`. Folio (`identifier`) vacío → `sin-folio`. Folio más largo que el máximo → `folio-largo`.
3. `existsInSage` → `ya-en-sage` (solo cuenta); si lanza, `error-sql` y no se escribe.
4. `GET /providers/{metadata.provider_id}` y la revisión de cuenta → `sin-cuenta`.
5. Sin OC → aviso `sin-oc`, y **sí** se escribe.
6. Armado y escritura → `escrito`, o `error-escritura`.

Los pasos 1 a 3 no tocan el portal fuera del listado.

**La consulta de existencia.** Las columnas del supuesto de D-08 ya se usan en el repo (`PortalPaymentController.js:393-395`):
```js
        JOIN APIBH H ON DP.IDVEND = H.IDVEND
                AND DP.IDINVC = H.IDINVC
                AND H.ERRENTRY = 0
```
Molde: `runParamQuery(EXISTS_SQL, { vendor: proveedor.trim(), folio: folio.trim() }, databases[index])`, con `EXISTS_SQL` en una constante del módulo y `@vendor` y `@folio` dentro del texto. La base va siempre explícita (S-4). Las tablas de OC (`POINVH1`/`POCRNH1`) y la columna del largo máximo (D-09, `COL_LENGTH`) las confirma la investigación; ver Mina M-6.

**`IdBase` de la addenda** (`CFDI_Downloader.js:166-173`; se copia la consulta con parámetros, no el literal):
```js
        const query = `SELECT COALESCE(idCia, 'NOT_FOUND') AS Resultado FROM FESAPARAM WHERE idCia IN (SELECT idCia FROM FESAPARAM WHERE Parametro = 'RFCReceptor' AND Valor = '${dataCfdi.rfcReceptor}') AND Parametro = 'DataBase';`
        const dbResponse = await runQuery(query, 'FESA').catch(() => {
```
Molde: `Valor = @rfc` con `{ rfc: config.portal.tenants[index].externalId }` y la base `'FESA'` explícita, una vez por llamada.

**Lista blanca del `id` antes del nombre de archivo** (D-15). El estilo es el de `GetTypesCFDI.js:34-38`:
```js
// Listas blancas antes de SQL (D-14, REQ-24-09): sólo estos caracteres llegan como literales, así
// que ninguna comilla, espacio ni punto y coma del portal entra a una consulta. Sin bandera g: con
// ella, .test() guarda lastIndex entre llamadas y alterna resultados.
const UUID_REGEX = /^[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}$/i;
```
Molde: `const PORTAL_ID_REGEX = /^[0-9a-f]{24}$/i;`, sin bandera `g`.

**Escritura atómica.** La versión síncrona que ya existe está en `src/utils/EomNotification.js:384-393`:
```js
function writeSentinelAtomically(sentinelPath, payload) {
    ...
    fs.mkdirSync(path.dirname(sentinelPath), { recursive: true });
    const tmp = sentinelPath + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(payload, null, 2), 'utf8');
    fs.renameSync(tmp, sentinelPath);
}
```
D-15 pide la variante asíncrona: `fs.promises.writeFile(tmp)`, luego `fs.promises.rename(tmp, final)`, y en el `catch` `fs.promises.unlink(tmp)`, ignorando solo `ENOENT`. La rama de `ENOENT` tiene el estilo de `src/utils/PaymentDayLedger.js:226` (`if (err && (err.code === 'ENOENT' || …))`). **El sufijo `.tmp` va al final** (`EXT_<id>.xml.tmp`), para que el importador, que busca `*.xml`, nunca lo vea (Mina M-1). Para crear la carpeta si falta, el nacional usa `fs.existsSync` + `fs.mkdirSync(downloadsDir, { recursive: true })` (`CFDI_Downloader.js:100-104`).

**Líneas de log.** Una por anomalía (`GetTypesCFDI.js:752-760`) y el resumen (`:763-768`):
```js
        const anomalias = cuenta['invalida'] + cuenta['error-sql'];
        logGenerator(LOG_FILE, anomalias > 0 ? 'warn' : 'info',
            `[FILTRO-SAGE] consulta=${consulta} tenant=${tenant} recibidas=${items.length} ya_en_sage=${cuenta['ya-en-sage']}` +
            ` sin_rfc=${cuenta['sin-rfc']} invalidas=${cuenta['invalida']} error_sql=${cuenta['error-sql']}` +
            ` a_descargar=${cuenta['a-descargar']} ms=${Date.now() - t0}`);
```
Se copia a `[EXTRANJEROS] tenant=… facturas=… notas=… antes_del_corte=… ya_en_sage=… escritos=… avisos=… error_sql=… ms=…`, en `warn` si `avisos + error_sql > 0` (D-16). Los valores del portal pasan por `valorLog` (S-2).

---

### `src/utils/ForeignXmlBuilder.js` (utilidad pura, transform) — NUEVO

**Contrato de módulo puro** (`src/utils/DailySummary.js:7-8`):
```js
// Módulo sin I/O: no lee ni escribe disco, no abre red y no guarda estado de módulo; lo único a
// nivel de módulo son constantes inmutables (CLAUDE.md §3).
```
A diferencia de DailySummary, que carga EomNotification y con ella la config, **este módulo solo requiere `xml2js`**. Así sus pruebas no necesitan un doble de config, y el proceso hijo de las pruebas de TZ lo puede cargar con un `require` limpio. Las constantes van con `Object.freeze`, como `DailySummary.js:31`.

**Campos fijos.** Se midieron hoy en `data-sageconnect/fase_3/Factura EXT004.xml` y `Nota de Credito NCEXT001.xml`, leyendo solo atributos que no son datos personales. Van en una sola constante (D-02), con el comentario que cita la captura de Hortensia:

| Nodo | Atributo = valor |
|---|---|
| `cfdi:Comprobante` | `Version="4.0"`, `xmlns:cfdi="http://www.sat.gob.mx/cfd/4"`, `Exportacion="01"`, `FormaPago="99"`, `MetodoPago="PPD"`, `Serie=""`, `TipoCambio="1"` (D-10) |
| `cfdi:Emisor` | `Rfc="XEXX010101000"`, `RegimenFiscal="616"` |
| `cfdi:Receptor` | `UsoCFDI="G03"` |
| `cfdi:Concepto` | `Cantidad="1"`, `ClaveProdServ="00000000"`, `ObjetoImp="02"` |
| `cfdi:Traslado` (concepto y global) | `Impuesto="002"`, `TipoFactor="Tasa"`, `TasaOCuota="0.000000"`, `Importe="0.00"`; `Base` = total |
| `cfdi:Impuestos` (global) | `TotalImpuestosTrasladados="0.00"` |
| `cfdi:Proveedor` (addenda) | `TipoProveedor="FOREIGN"` en las dos muestras. En el nacional sale de `response.data.type` (`CFDI_Downloader.js:282`): hay que confirmar que el proveedor extranjero trae `type = 'FOREIGN'`, o fijarlo. |

**Esqueleto de elementos** (de las muestras, solo nombres). Sirve para el objeto que recibe xml2js:
```
cfdi:Comprobante [Exportacion, Fecha, Serie, Folio, FormaPago, MetodoPago, Moneda, SubTotal, TipoCambio, TipoDeComprobante, Total, Version, xmlns:cfdi]
  cfdi:Emisor [Nombre, RegimenFiscal, Rfc]
  cfdi:Receptor [Nombre, Rfc, UsoCFDI]
  cfdi:Conceptos > cfdi:Concepto [Cantidad, ClaveProdServ, Descripcion, ObjetoImp, ValorUnitario, Importe]
      > cfdi:Impuestos > cfdi:Traslados > cfdi:Traslado [Base, Impuesto, TipoFactor, TasaOCuota, Importe]
  cfdi:Impuestos [TotalImpuestosTrasladados] > cfdi:Traslados > cfdi:Traslado [Base, Impuesto, TipoFactor, TasaOCuota, Importe]
  cfdi:Addenda > cfdi:AddendaEmisor > cfdi:DoctoDatosAdi [OrdenCompra, AFE, DescriGastosAdi, MtoGastosAdi]
                                    > cfdi:Proveedor [IdBase, provider_id, external_id, bank, clabe, account, grupo_prov, grupo_fiscal, contact, contact_email, contact_phone, Terminos, CuentaContable, TipoProveedor]
                                        > cfdi:DomicilioProv [Calle, NumeroExterior, NumeroInterior, Colonia, Localidad, Municipio, Estado, Pais, CodigoPostal]
```
Si los atributos se insertan en este orden, el texto queda casi igual al de la muestra. La prueba de REQ-26-08 de todos modos compara atributo por atributo, después de `parseString`.

**Addenda: el objeto literal que se copia** (`CFDI_Downloader.js:257-301`, recortado):
```js
            const addenda = {
                'cfdi:AddendaEmisor': {
                    'cfdi:DoctoDatosAdi': {
                        '$': {
                            'OrdenCompra': ordenCompra,
                            'AFE': afe,
                            'DescriGastosAdi': descriGastosAdi,
                            'MtoGastosAdi': mtoGastosAdi
                        }
                    },
                    'cfdi:Proveedor': {
                        '$': {
                            'IdBase': idCia,
                            'provider_id': dataCfdi.providerId,
                            'external_id': response.data.external_id || '',
                            'bank': bankData.bank,
                            ...
                            'TipoProveedor': response.data.type,
                        },
                        'cfdi:DomicilioProv': {
                            '$': {
                                'Calle': addressData.calle,
                                ...
```
De dónde sale cada valor: `bankData` (`:226-233`), `addressData` (`:235-245`), `contactData` (`:247-251`) y los `fields` del expediente (`:208-224`). En el XML extranjero, el banco es `value.bank_name || value.bank` (D-13); en el nacional es solo `bank_name` (`:227`). Dos rarezas del nacional que hay que decidir:
- `Municipio` sale de `value.city` (`:241`), no de `municipality`. Para que el importador reciba la misma addenda, se recomienda copiarlo igual.
- `contact` arma `` `${first_name} ${last_name}` `` sin respaldo (`:248`), y sin nombres produce `"undefined undefined"`. Se recomienda la forma de `Providers_Downloader.js:239`: `` `${c.first_name || ''} ${c.last_name || ''}`.trim() ``.

**Regla de la OC** (`CFDI_Downloader.js:25-61`, se copia dentro del módulo puro; ver Mina M-4 antes de copiarla tal cual):
```js
function getAfeAndOrden(additional_info, additional_amount = null) {
    let ordenCompra = '';
    // Buscar primero OC
    const ocObj = additional_info.find(item =>
        item.field &&
        item.field.external_id &&
        item.field.external_id.toLowerCase() === 'oc'
    );
    if (ocObj && ocObj.value) {
        ordenCompra = ocObj.value.raw;
    } else {
        // Si no hay OC, buscar orden_de_compra
```
La llamada protege `additional_info` ausente (`:253-255`).

**Fecha en hora de México (D-11).** Inventario de `src/utils/TimezoneHelper.js`; nada sirve tal cual:

| Exporta | Renglones | Qué hace | ¿Sirve para D-11? |
|---|---|---|---|
| `TIMEZONE` | `:8` | `config.app.timezone \|\| 'America/Mexico_City'` | No: depende de la config |
| `getCurrentDate()` | `:15-56` | Date del instante actual cuyos campos locales son la hora de pared de TIMEZONE | No: no recibe una fecha |
| `getCurrentDateString()` / `…Compact()` / `…Formatted()` | `:62-96` | hoy, en tres formatos | No |
| `getOneMonthAgoString()` | `:102-134` | `YYYY-MM` del mes anterior: el `from` del listado, vía GetTypesCFDI | Solo en el listado |
| `getOneMonthAgoCompact()` | `:140-180` | `YYYYMMDD` de hace un mes | No |
| `getCurrentISOString()` | `:187-215` | hora de pared con una `Z` falsa al final (`:210`) | No, y no copiar esa `Z` |

Lo que sí se copia es la técnica de `formatToParts` (`TimezoneHelper.js:20-37`), con dos cambios: zona fija y `hourCycle: 'h23'` en lugar de `hour12: false`.
```js
        const formatter = new Intl.DateTimeFormat('en-CA', {
            timeZone: TIMEZONE,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false
        });
        const parts = formatter.formatToParts(now);
        const year = parts.find(part => part.type === 'year').value;
```
Medido hoy con `TZ=UTC`, `timeZone: 'America/Mexico_City'` y `hourCycle: 'h23'`:

| Entrada | Salida |
|---|---|
| `2026-02-06T16:37:30.737-06:00` | `2026-02-06T16:37:30` |
| `2026-02-06T19:30:00-06:00` (después de las 18:00) | `2026-02-06T19:30:00` |
| `2026-12-07T00:00:00.000-06:00` (solo día) | `2026-12-07T00:00:00` |
| `created_at` `1796674819964` | `2026-12-07T14:20:19` → día `2026-12-07` (D-04) |

El mismo formateador sirve para el XML y para el día de `created_at` que se compara con la fecha de corte. Conviene exportar las dos funciones desde este módulo, para que haya un solo reloj y una sola prueba de TZ. Antes de formatear, `created_at` necesita `Number()` (Mina M-2).

**Montos (D-14).** `Number(total).toFixed(2)`. Medido hoy: `'5000'` da `5000.00`, `'1500'` da `1500.00` y `'abc'` da **`NaN`**. Antes de armar el XML se valida con `Number.isFinite(Number(total))` (Mina M-3).

**Builder.** Se usa sin opciones, igual que el nacional (`CFDI_Downloader.js:305-306`):
```js
            const xmlBuilderInstance = new xmlBuilder();
            const xml = xmlBuilderInstance.buildObject(result);
```
Medido hoy (xml2js 0.6.2):
- El encabezado es `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`, idéntico al de las dos muestras. `Providers_Downloader.js:306-309` usa `{ xmldec: { version: '1.0', encoding: 'UTF-8' }, renderOpts: { pretty: true } }`, que quita `standalone`: no se copia.
- Un atributo `null` o `undefined` **no se escribe**, y uno `''` se escribe como `Attr=""`.
- En los atributos, `&` se escapa como `&amp;`, `<` como `&lt;` y `"` como `&quot;`. `>`, `'` y los acentos van literales. `parseString` devuelve el texto original (REQ-26-09).
- Los atributos salen en el orden en que se insertan en `$`.

---

### `src/scripts/foreign-docs-query.js` (script de operador, lote de solo lectura) — NUEVO

**Analog:** `src/scripts/daily-summary-preview.js`. Es el script más reciente, exporta su lector de argumentos para probarlo, cierra el pool y no usa `process.exit`.

**Encabezado de uso** (`:1-26`) e **imports** (`:28-44`):
```js
const fs = require('fs');
const path = require('path');
const config = require('../config');
const { logGenerator } = require('../utils/LogGenerator');
const { successResult, errorResult } = require('../utils/ResultEnvelope');
const { getCurrentDate, TIMEZONE } = require('../utils/TimezoneHelper');
const { closePool } = require('../utils/SQLServerConnection');
...
const {
    ...
    isIsoDate,
    ...
} = require('../utils/DailySummary');
```
`isIsoDate` (`DailySummary.js:101-114`) valida `--corte`. Hace la misma ida y vuelta UTC que copiará el ayudante de `config.js` (D-20: «se valida igual que en la configuración»).

**Lector de argumentos con lista de errores** (`:58-98`, recortado):
```js
function parsePreviewArgs(argv) {
    const parsed = { date: null, out: null, errors: [] };
    const args = Array.isArray(argv) ? argv : [];
    ...
        if (arg !== '--date' && arg !== '--out') {
            parsed.errors.push(`argumento no reconocido: ${arg}`);
            continue;
        }
```
Para `--index=<n>`, el rango sale de `src/scripts/retry-month-pos.js:69-77`:
```js
        } else if (a.startsWith('--tenant=')) {
            const n = parseInt(a.split('=')[1], 10);
            if (Number.isInteger(n) && n >= 0 && n < tenantIds.length) {
                tenantIndex = n;
            } else {
                console.error(`[ERROR] --tenant=${a.split('=')[1]} fuera de rango (0..${tenantIds.length - 1})`);
                process.exit(1);
```
Del `retry-month-pos.js` se toma solo la condición de rango. El error va a `parsed.errors`, como en `daily-summary-preview.js`, no a `process.exit`.

**Corrida con `closePool` en el `finally`** (`:171-237`, recortado):
```js
async function runDailySummaryPreview({ date = null, out = null } = {}) {
    const startTime = Date.now();
    try {
        ...
        return successResult({ ... }, `Vista previa del resumen del ${dateISO} guardada en ${htmlPath}`, { startTime });
    } catch (err) {
        const message = errorMessage(err);
        logGenerator(LOG_FILE, 'error', `[FATAL] No se pudo armar la vista previa: ${message}`);
        return errorResult([message], 'No se pudo armar la vista previa', { startTime });
    } finally {
        try {
            await closePool();
        } catch (err) {
            logGenerator(LOG_FILE, 'warn', `[POOL] No se pudo cerrar el pool de SQL Server: ${errorMessage(err)}`);
        }
    }
}
```
Molde: `runForeignDocsQuery({ index, corte = null, outRoot = os.homedir() })`. El parámetro `outRoot` permite que la prueba no escriba en el home real. Llama a `downloadForeignDocs(index, { outDir, startDate })` y no duplica la lógica (D-01). El sobre lleva `{ tenant, cuenta, documentos, outDir }`, y la pantalla usa `console.table(documentos)` (precedente en `:208-209`).

**Carpeta de la corrida.** `<AAAA-MM-DD_HHMM>` en hora de pared de México, con `getCurrentDate()`, como `formatDateForFilename` (`Providers_Downloader.js:100-110`). Para `os.homedir()` está `Providers_Downloader.js:314-321`.

**`main`, exportaciones y guarda** (`:239-269`):
```js
async function main() {
    const args = parsePreviewArgs(process.argv.slice(2));

    if (args.errors.length > 0) {
        ...
        process.exitCode = 1;
        return;
    }

    const envelope = await runDailySummaryPreview({ date: args.date, out: args.out });
    console.log('\n[RESULT]', JSON.stringify(envelope, null, 2));
    if (!envelope.success) {
        process.exitCode = 1;
    }
}

module.exports = { parsePreviewArgs, runDailySummaryPreview };

if (require.main === module) {
    main().catch(err => {
        console.error('FATAL:', err);
        process.exitCode = 1;
    });
}
```
Se exportan el lector y la corrida, nunca `main`: `tests/envelope-contract.test.js` rechaza las exportaciones `main` y `default`. El sobre se arma con `successResult` y `errorResult` (`src/utils/ResultEnvelope.js:47-63`; en `po-query.js:237-241` y `:349-353` se ven las dos ramas). D-20: si no hay fecha ni en el `.env` ni en `--corte`, devuelve `errorResult` con el mensaje y `process.exitCode = 1`. No inventa una fecha.

---

### `src/utils/GetTypesCFDI.js` (utilidad, request-response paginado) — MODIFICAR

**El único cambio en la paginación** (`:552-554`, literal de hoy):
```js
        const pageUrl = urlBase(index) +
            `?documentTypes=CFDI&offset=${encodeURIComponent(offset)}&pageSize=${encodeURIComponent(pageSize)}` +
            filtrosUrl;
```
Molde: se cambia `CFDI` por `${encodeURIComponent(documentTypes)}`, con `documentTypes` resuelto antes del `while` como «`query.documentTypes` si no es `null`, `undefined` ni `''`; si no, `'CFDI'`». Para `CFDI`, `FOREIGN` y `FOREIGN_CREDIT_NOTE`, `encodeURIComponent` devuelve el mismo texto, así que las URLs nacionales quedan idénticas carácter por carácter. Se actualiza el JSDoc de `query` (`:507`). `filtros` (`:518-524`) no se toca, salvo que se agregue `createdFrom` al final (D-04).

**Las dos funciones nuevas**, copiadas de `getTypeE` (`:291-316`):
```js
async function getTypeE(index) {
    const logFileName = 'GetTypesCFDI';
    logGenerator(logFileName, 'info', `[START] Iniciando procesamiento de CFDI tipo E (CREDIT_NOTE) para index=${index}`);
    let dateFrom = getOneMonthAgoString();

    try {
        const page = await fetchCfdiPages(
            index,
            { cfdiType: 'CREDIT_NOTE', from: `${dateFrom}-01`, hideValidations: true },
            { consulta: 'getTypeE', maxPages: CYCLE_MAX_PAGES, budgetMs: listingBudgetMs() }
        );

        if (page.items.length === 0) {
            // Misma regla que getTypeI: "no hay" sólo con el 0 de 0 que reportó el portal (D-02, D-32).
            if (page.stopReason === 'completo') {
                console.log('[INFO] No hay CFDI de tipo E');
            }
            return [];
        }

        return await filterNotInSage(index, page.items, 'E', 'getTypeE');
    } catch (error) {
        logGenerator(logFileName, 'error', `Error al obtener el tipo de comprobante "E": \n${error}\n`);
        return [];
    }
}
```
Lo que cambia: `query` = `{ documentTypes: 'FOREIGN', stage: 'PENDING_TO_PAY', from, hideValidations: true }` para las facturas y `{ documentTypes: 'FOREIGN_CREDIT_NOTE', from, hideValidations: true }` para las NC, sin `cfdiType`; `consulta` = `'getForeignInvoices'` o `'getForeignCreditNotes'`; y `return page.items` en lugar de `filterNotInSage`. URL esperada de las facturas: `…/cfdis?documentTypes=FOREIGN&offset=0&pageSize=200&stage=PENDING_TO_PAY&from=2026-11-01&hideValidations=true`.

**Exportaciones** (`:840-847`): se agregan las dos al final y las 6 de hoy no cambian. **Comentario del presupuesto** (`:24-31`): hoy habla solo de `downloadCFDI`; se agrega la cuenta del paso extranjero (2 × 75 s más el trabajo por documento, Mina M-5).

**Restricciones que ya fija una prueba** (`tests/utils/GetTypesCFDI.filtro.test.js:588-603`, F-16, sobre el fuente sin comentarios):
```js
        expect(Object.keys(fns).filter(n => fns[n].includes('pageSize=0')).sort()).toEqual(['getTypeIToSend', 'getTypeP']);
        ...
        expect(src.split('setTimeout(').length - 1).toBe(1);
        expect(fns.sleep).toContain('setTimeout(');
        expect(src).not.toMatch(/^(const|let|var)\s[^=]*=\s*new (Map|Set)\(/m);
```
Las funciones nuevas pasan por `fetchCfdiPages(`, sin `pageSize=0`, sin `setTimeout` y sin `Map`/`Set` de módulo.

---

### `src/utils/SQLServerConnection.js` (utilidad, SELECT) — MODIFICAR (protegido)

**Analog, la función vecina** (`:51-56`) y las exportaciones (`:69-73`):
```js
async function runQuery(query, database = config.database.database) {
    const pool = await getPool();
    const request = pool.request();
    const fullQuery = `USE [${database}]; ${query}`;
    return request.query(fullQuery);
}
```
Molde de D-07 (se agrega; `runQuery` no cambia):
```js
async function runParamQuery(query, params, database) {
    if (typeof database !== 'string' || database.trim() === '') {
        throw new Error('runParamQuery: database es obligatorio');   // sin default (CLAUDE.md §6.2)
    }
    const pool = await getPool();
    const request = pool.request();
    for (const [name, value] of Object.entries(params || {})) {
        request.input(name, sql.NVarChar, value);                    // `sql` = require('mssql'), :1
    }
    return request.query(`USE [${database}]; ${query}`);
}
```
Con parámetros, mssql manda la consulta por `sp_executesql`. Ahí, `USE` vale solo dentro de ese lote: el SELECT que lo sigue corre en la base correcta y la conexión no se queda en ella. Hay que confirmarlo en zcl-sql-test con la primera corrida. Sobre el tipo `NVarChar` frente a columnas `char`, ver la Mina M-6. Para la exportación se agrega `runParamQuery` a `:69-73`.

---

### `src/background.js` (orquestador, ciclo) — MODIFICAR (protegido)

**Import:** después de `:4` (`const { downloadCFDI } = require('./controller/CFDI_Downloader');`).

**Dónde va:** entre la espera que cierra `downloadCFDI` (`:186`) y la apertura de `checkPayments` (`:188`).

**Las dos fuentes del molde.** El bloque de empresa (`:152-185`) relanza en `:179`:
```js
            {
                const __step = 'downloadCFDI';
                let __stepError = null;
                try {
                    if (emitter && operationId) {
                        emitter.startStep('background-cycle', __step, tenantIds[i]);
                        emitter.emitProgress(operationId, {
                            type: 'progress',
                            operation: 'background-cycle',
                            tenant: tenantIds[i],
                            step: __step,
                            message: `Iniciando downloadCFDI para tenant ${i}`,
                            timestamp: new Date().toISOString(),
                        });
                    }
                    logGenerator(logFileName, 'info', `[START] Iniciando downloadCFDI para el índice ${i}`);
                    // ROOT-03 (D-12): per-step timeout via Promise.race wrapping.
                    await withStepTimeout(downloadCFDI(i), config.schedule.stepTimeoutMs, `step=${__step} tenant=${tenantIds[i]}`);
                    logGenerator(logFileName, 'info', `[COMPLETE] downloadCFDI completado para el índice ${i}`);
                } catch (stepErr) {
                    __stepError = stepErr.message || String(stepErr);
                    // ROOT-04 (D-13/D-16): log [TIMEOUT] entry IF this was a step timeout.
                    if (/Step timeout/.test(__stepError)) {
                        logGenerator(logFileName, 'error',
                            `[TIMEOUT] step=${__step} tenant=${tenantIds[i]} url=n/a ` +
                            `durationMs=${config.schedule.stepTimeoutMs} err=${__stepError}`);
                    }
                    throw stepErr; // re-throw so the EXISTING tenant-level try/catch at background.js:145 still fires
                } finally {
                    if (emitter && operationId) {
                        emitter.endStep('background-cycle', __step, tenantIds[i], { error: __stepError });
                    }
                }
            }
            await new Promise(resolve => setTimeout(resolve, delay));
```
El interruptor y el `catch` sin relanzar salen del bloque EOM (`:46-66`):
```js
    if (!config.eom.notificationEnabled) {
        logGenerator('EomNotification', 'info', '[EOM-SKIP] reason=enabled-false');
    } else {
        ...
        } catch (stepErr) {
            ...
            // EOM failure must NOT block the cron tick — log and continue.
            logGenerator('EomNotification', 'error', `[EOM-DISPATCH] Failed: ${__stepError}`);
        }
    }
```
**Molde** (híbrido; no existe todavía):
```js
            if (config.foreignDocs?.enabled !== true) {
                logGenerator('ForeignDocs', 'info', '[EXTRANJEROS-SKIP] reason=enabled-false');
            } else {
                const __step = 'downloadForeignDocs';
                let __stepError = null;
                try {
                    // startStep + emitProgress: idénticos a :156-166, con downloadForeignDocs
                    logGenerator(logFileName, 'info', `[START] Iniciando downloadForeignDocs para el índice ${i}`);
                    await withStepTimeout(downloadForeignDocs(i), config.schedule.stepTimeoutMs, `step=${__step} tenant=${tenantIds[i]}`);
                    logGenerator(logFileName, 'info', `[COMPLETE] downloadForeignDocs completado para el índice ${i}`);
                } catch (stepErr) {
                    __stepError = stepErr.message || String(stepErr);
                    if (/Step timeout/.test(__stepError)) {
                        // misma línea [TIMEOUT] de :174-178 (la fija timeout-logging.test.js:228)
                    }
                    // SIN relanzar (REQ-26-02): el paso deja su error y checkPayments corre igual.
                    logGenerator(logFileName, 'error', `[ERROR] downloadForeignDocs falló para el índice ${i}: ${__stepError}`);
                } finally {
                    // endStep idéntico a :181-183
                }
                await new Promise(resolve => setTimeout(resolve, delay));
            }
```
Tres reglas para el bloque:
- La espera entre pasos va solo en la rama que corrió el paso. Así, con el interruptor apagado, el ciclo nacional no cambia ni en tiempo (REQ-26-16).
- Como el paso no relanza, el error lo registra el propio bloque: el `catch` de empresa (`:370-371`) ya no lo va a ver.
- No se llama a `getCurrentDate()`: si hace falta una hora, se usa `date` (`:39`). Ver Mina M-7.

Precedente del `?.`: `:394`, `if (config.notifications?.dailySummary?.enabled === true) {`.

---

### `src/config.js` (config, transform) — MODIFICAR (protegido)

**Llave nueva.** Es una llave hermana; el orden dentro del objeto no importa (`:319-320`). El molde copia `dailySummary` (`:363-373`):
```js
        dailySummary: {
            ...
            enabled: parseEnvSwitch(process.env.DAILY_SUMMARY_ENABLED),
            ...parseDailySummaryTime(process.env.DAILY_SUMMARY_TIME),
        },
```
Molde, después de `eom` (`:390-395`): `foreignDocs: { enabled: parseEnvSwitch(process.env.FOREIGN_DOCS_ENABLED), startDate: parseForeignDocsStartDate(process.env.FOREIGN_DOCS_START_DATE) }`. Ninguna de las dos variables entra a `REQUIRED` (`:20-31`); el precedente y su prueba están en `tests/config.daily-summary.test.js:314-332`.

**El ayudante**, al estilo de `parseDailySummaryTime` (`:180-189`):
```js
function parseDailySummaryTime(raw) {
    if (raw === undefined || raw === null || String(raw).trim() === '') return { hour: 23, minute: 45 };
    const match = /^(\d{2}):(\d{2})$/.exec(String(raw).trim());
    if (match) {
        const hour = Number(match[1]);
        const minute = Number(match[2]);
        if (hour <= 23 && minute <= 59) return { hour, minute };
    }
    return { hour: NaN, minute: NaN };
}
```
La ida y vuelta de fecha real se copia de `DailySummary.js:101-114` y no se importa (Resumen 5):
```js
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
    if (match === null) {
        return false;
    }
    const [year, month, day] = match.slice(1).map(Number);
    const probe = new Date(Date.UTC(year, month - 1, day));
    return probe.getUTCFullYear() === year
        && probe.getUTCMonth() === month - 1
        && probe.getUTCDate() === day;
```
Con eso se rechazan `2026-13-40` y `2026-02-30`. Ausente o vacía → `null`.

**Las dos guardas**, después de G8 (`:647-653`) y antes del aviso de la API key (`:655-658`). La forma es la de G7 (`:641-645`):
```js
// G7: el interruptor del resumen diario, con el mismo contrato que G1 y G2.
if (typeof config.notifications.dailySummary.enabled !== 'boolean') {
    console.error('[CONFIG ERROR] DAILY_SUMMARY_ENABLED must be "true" or "false". Got: ' + process.env.DAILY_SUMMARY_ENABLED);
    process.exit(1);
}
```
- G9: `typeof config.foreignDocs.enabled !== 'boolean'` → `[CONFIG ERROR] FOREIGN_DOCS_ENABLED …`.
- G10: `config.foreignDocs.enabled === true && config.foreignDocs.startDate === null` → `[CONFIG ERROR] FOREIGN_DOCS_START_DATE …`, nombrando la variable y el valor recibido.

Con el interruptor apagado, una fecha inválida no detiene el arranque (REQ-26-01).

**Comentario que queda viejo:** `:289-290` dice «los 7 steps de forResponse». Se cambia en el mismo commit, igual que `.env.example:98-100`.

---

### `.env.example` (documentación de config) — MODIFICAR

**Analog:** el bloque de la fase 20.7 (`:195-224`): encabezado `# ====== PHASE 20.7 — … ======`, un párrafo de qué hace, cada variable comentada con su valor por omisión y la «Configuración prevista al encender» (`:218-224`), que remite a `node src/config.js` antes de reiniciar. El bloque nuevo `# ====== PHASE 26 — Facturas de proveedores extranjeros ======` va al final, después de `EOM_NOTIFICATION_ENABLED` (`:236-237`), con `# FOREIGN_DOCS_ENABLED=false` y `# FOREIGN_DOCS_START_DATE=AAAA-MM-DD`. Además, `:97-101` («Wraps 7 step blocks» y su lista) pasa a 8 pasos, con `downloadForeignDocs` entre `downloadCFDI` y `checkPayments`.

### `docs/OPERATIONS.md` (documentación) — MODIFICAR

**Analog:** `## Daily summary email (off by default)` (`:98-199`), en inglés, como el resto del archivo. Sus subsecciones se calcan:
- `### Switches` (`:118-127`).
- `### How to turn it on` (`:129-143`): editar `.env`, correr `node src/config.js`, reiniciar según § Service control y buscar la línea en el log.
- `### Preview` (`:157-167`), que aquí es el script de ensayo y su `[RESULT]`.
- `### Log tags` (`:187-199`), con `[EXTRANJEROS]`, `[EXTRANJEROS-AVISO]` y `[EXTRANJEROS-SKIP]`, todas en `ForeignDocs.log`.

Opcional: agregar `ForeignDocs.log` a la lista de § Reading logs (`:60-66`).

---

### Pruebas nuevas (una sección por suite; los extractos de dobles están en S-5)

**`tests/config.foreign-docs.test.js`.** Copia el arnés de `tests/config.daily-summary.test.js`, «copiado y no importado» como dice su cabecera (`:21-26`): `CONFIG_PATH` y `PROBE_SCRIPT` (`:48-55`), un `BASE_ENV` hecho desde cero con los `REQUIRED` sintéticos (`:59-105`), las carpetas temporales (`:124-139`) y `runConfigIn` (`:140-161`):
```js
function runConfigIn(cwd, overrides) {
    const env = { ...BASE_ENV, ...overrides };
    for (const key of Object.keys(env)) {
        if (env[key] === undefined) {
            delete env[key];
        }
    }

    const result = spawnSync(process.execPath, ['-e', PROBE_SCRIPT, CONFIG_PATH], {
        cwd,
        env,
        encoding: 'utf8',
    });

    return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}
```
Casos de REQ-26-01: apagado y sin fecha → 0; encendido y sin fecha → 1 con `[CONFIG ERROR]`; `2026-13-40` → 1; `2026-02-30` → 1; `2027-01-25` → 0, con los dos valores en el `PROBE_SCRIPT`; `FOREIGN_DOCS_ENABLED=ture` → 1. Más la copia del caso «no entran a REQUIRED» (`:314-332`).

**`tests/SQLServerConnection.runParamQuery.test.js`.** Usa el doble de `mssql` de `tests/SQLServerConnection.test.js:6-21`, ampliado:
```js
const mockRequest = { query: jest.fn() };
...
jest.mock('mssql', () => ({
    ConnectionPool: mockConnectionPool,
}));
```
Se agregan `NVarChar` a la fábrica y `mockRequest.input = jest.fn(() => mockRequest)`. Cada caso vuelve a cargar el módulo con `jest.resetModules()`, como en `:39-66`. Se afirman tres cosas: `query` recibe `USE [COPDAT]; …`, como en `:78-84`; `input` recibe `('folio', NVarChar, "O'NEIL-\"01\"")`; y sin `database` la función lanza antes de pedir el pool.

**`tests/utils/GetTypesCFDI.extranjeros.test.js`.** Usa los dobles de `tests/utils/GetTypesCFDI.filtro.test.js:25-45` (S-5) y su receta de reloj falso (`paginacion.test.js:58-62` y `:89-105`). La aserción de URL se calca de F-01 (`filtro.test.js:238-240`):
```js
        const url = (offset) => 'http://test/api/1.0/extern/tenants/T1/cfdis?documentTypes=CFDI&offset=' + offset +
            '&pageSize=200&cfdiType=INVOICE&stage=PENDING_TO_PAY&from=2026-09-01&hideValidations=true';
        expect(portal.calls.map(c => c.url)).toEqual([url(0), url(200), url(400)]);
```
Para las NC se agrega la negativa de F-02 (`:269`): `expect(portal.calls.some(c => c.url.includes('stage'))).toBe(false)`. Para REQ-26-05 conviene una prueba que junte en un solo lugar las cuatro URLs nacionales que ya fijan F-01, F-02 (`:266-267`), P-02 (`paginacion.test.js:125-127`) y P-19 (`:428-429`), con las mismas cadenas. Ojo: el modelo `createPortal` (`tests/helpers/getTypesCfdiFakes.js:98-169`) devuelve los items sin mirar `documentTypes`; para probar que las extranjeras no se cuelan en lo nacional, el modelo nuevo tiene que filtrar por ese parámetro.

**`tests/utils/ForeignXmlBuilder.test.js`.** El fixture se carga como en `tests/utils/EomNotification.test.js:155`:
```js
        const fixture = fs.readFileSync(path.join(__dirname, '../fixtures/eom-email-sample.html'), 'utf8');
```
Los casos de zona horaria (D-25) corren en un **proceso hijo** con `spawnSync(process.execPath, ['-e', PROBE, BUILDER_PATH, …], { env: { TZ: 'UTC', PATH: process.env.PATH } })`. El proceso hijo informa además `new Date(2026, 0, 1).getTimezoneOffset()`, y la prueba afirma que vale `0`: así se demuestra que el TZ sí se aplicó (Resumen 7). Los campos fijos se comparan contra el XML anonimizado de EXT004 después de `parseString`, atributo por atributo.

**`tests/helpers/foreignDocsFakes.js`.** Calca `tests/helpers/getTypesCfdiFakes.js`: la cabecera (`:1-17`, «No termina en .test.js…»), `createSageDb` (`:202-267`, con `calls.push({ sql, db, table })`, una base esperada por tabla y `failOn`) y `logLines` (`:270-274`). Modelo de D-22: `createSageParamDb({ docs: [{ vendor, folio }], tenantDb })`, cuyo `runParamQuery(sql, params, db)` hace cuatro cosas:
- registra `{ sql, params, db }`;
- **lanza si el texto del SQL contiene `params.folio`**;
- lanza `Invalid object name` si la base no es la esperada, como en `:225-228`;
- responde por proveedor + folio, con la igualdad que ignora espacios finales (`sqlEquals`, `:172-176`).

Agrega también `makeForeignItem` (con `id` de 24 hex, `identifier`, `currency`, `total`, `date`, `uuid: ''`, `metadata.{provider_id, provider_external_id, created_at, additional_info}`) y un modelo de `GET /providers/{id}`. `createPortal` lanza «URL no modelada» con todo lo que no termina en `/cfdis` (`:111-114`), así que el doble de `portalClient.get` tiene que repartir las URLs.

**`tests/controller/ForeignDocs_Downloader.test.js`.**
- Dobles S-5. `GetTypesCFDI` se simula entero, con `getForeignInvoices` y `getForeignCreditNotes` devolviendo fixtures: las URLs ya las prueba su suite.
- `config.paths.downloads` apunta a `fs.mkdtempSync(path.join(os.tmpdir(), 'sc-ext-'))`, que se borra en `afterAll`, como `tests/utils/PaymentDayLedger.test.js:41`.
- La falla de renombrado se simula con un espía selectivo, como `tests/utils/EomNotification.test.js:130-149`, que intercepta solo lo que está dentro de la carpeta temporal:
```js
        const renameSpy = jest.spyOn(fs, 'renameSync').mockImplementation((from, to) => {
            if (typeof from === 'string' && from.startsWith(tmpRoot)) {
                throw new Error('EXDEV cross-device link');
            }
            return realRenameSync.call(fs, from, to);
        });
```
Aquí el espía va sobre `fs.promises.rename`. Después de la falla se afirma que no quedó el `.tmp` (REQ-26-12). Para el lote de REQ-26-13, un caso de cada tipo y la línea `[EXTRANJEROS]` exacta.

**`tests/services/background.forResponse.foreignDocs.test.js`.** Calca `tests/integration/daily-summary-dispatch.test.js`: la lista `STEPS` (`:107-115`), `loadForResponse` con `jest.resetModules()` + `isolateModules` + `doMock(CONFIG_MODULE)` (`:139-157`), `settle` con `advanceTimersByTimeAsync(10)` (`:163-173`), y para el caso de tiempo agotado la receta de 1001 ms con `stepTimeoutMs: 1000` (`:343-376`). El orden «después de `downloadCFDI` y antes de `checkPayments`» se afirma con `mock.invocationCallOrder`, como en `:275-285`. La igualdad de `startStep` (`:421-447`) se calca con 8 pasos por empresa cuando está encendido y 7 cuando está apagado. Casos de REQ-26-02: (a) apagado → no se llama y aparece `[EXTRANJEROS-SKIP]`; (b) encendido → una vez por empresa y en orden; (c1) lanza → `checkPayments` corre en las dos empresas; (c2) se cuelga → hay una `[TIMEOUT] step=downloadForeignDocs tenant=T1` y `checkPayments` corre.

**`tests/scripts/foreign-docs-query.test.js`.** Calca `tests/scripts/daily-summary-preview.test.js`: los dobles (`:20-54`), con `closePool` simulado y la afirmación de que se llama una vez, y `SCRIPT_FILE` (`:62`). Para REQ-26-14: `config.paths.downloads` es una carpeta temporal A, `outRoot` es otra B, y al terminar A está vacía y B tiene los XML. Además, ningún `runParamQuery` lleva `INSERT`, `UPDATE` ni `DELETE`, y el doble de `portalClient` solo tiene `get`.

---

## Patrones compartidos

### S-1 — Credenciales por empresa y `urlBase`
**Fuente:** `src/controller/CFDI_Downloader.js:11-15, :63`; `src/utils/GetTypesCFDI.js:7-13`. **Aplica a:** controlador y script.
```js
const tenantIds = config.portal.tenants.map(t => t.id);
const apiKeys = config.portal.tenants.map(t => t.key);
const apiSecrets = config.portal.tenants.map(t => t.secret);
const databases = config.portal.tenants.map(t => t.database);
```

### S-2 — Log con valores del portal escapados
**Fuente:** `src/utils/GetTypesCFDI.js:395-405`; se copia, no se exporta (Resumen 4). **Aplica a:** controlador (`[EXTRANJEROS-AVISO]`) y script.
```js
/** Valor externo para el log: entre comillas, máximo 64 caracteres y sin saltos de línea crudos. */
function valorLog(value) {
    return JSON.stringify(String(value).slice(0, 64));
}

/** Identificador para el log: tal cual si es simple; si no, escapado con valorLog. */
function idLog(value) {
    if (value === null || value === undefined) return '-';
    const text = String(value);
    return /^[A-Za-z0-9_-]{1,64}$/.test(text) ? text : valorLog(value);
}
```
Los niveles son los de winston: `'info'`, `'warn'` y `'error'` (`src/utils/LogGenerator.js:67-72`). Nada de `console.log` por documento: F-15 (`tests/utils/GetTypesCFDI.filtro.test.js:572-586`) es el precedente de la regla.

### S-3 — Siempre encendido: estado local a la llamada, sin temporizadores, config leída en cada llamada
**Fuente:** `src/utils/GetTypesCFDI.js:366-369` (config leída por llamada) y `:689-695` (`Map` local). F-16 lo hace cumplir (`filtro.test.js:598-600`) y `.claude/hooks/pre-write-always-on.sh` bloquea `setTimeout(` en `src/`. **Aplica a:** controlador, builder y script (D-31). En el controlador y en el builder no van `setTimeout`, `setInterval`, listeners, ni `Map`/`Set` de módulo.

### S-4 — SQL con base explícita y sin literales del portal
**Fuente:** CLAUDE.md §6.2. Llamadas con base explícita: `runQuery(…, 'FESA')` (`GetTypesCFDI.js:700`) y `runQuery(armarSql(literales), databases[index])` (`:721`). **Aplica a:** `existsInSage`, la consulta de `IdBase` y `COL_LENGTH`. Todas van por `runParamQuery`, con la base como tercer argumento y nunca por omisión.

### S-5 — Dobles de config, PortalClient, LogGenerator, SQLServerConnection y TimezoneHelper (S-9 del repo)
**Fuente:** `tests/utils/GetProviders.test.js:18-37` y, más completo, `tests/utils/GetTypesCFDI.paginacion.test.js:23-44`:
```js
jest.mock('../../src/config', () => ({
    portal: {
        url: 'http://test',
        tenants: [{ id: 'T1', key: 'k1', secret: 's1', database: 'DB1' }],
        httpTimeoutMs: 30000,
    },
    paths: { logs: '/tmp/logs' },
    database: { user: 'test', password: 'test', server: 'localhost', database: 'TEST' },
    app: { timezone: 'America/Mexico_City' },
    schedule: { stepTimeoutMs: 300000, lockTimeoutMs: 840000, childProcessTimeoutMs: 600000, cronExpression: '*/15 * * * *', operationDelayMs: 5000 },
}));

const mockGet = jest.fn();
jest.mock('../../src/utils/PortalClient', () => ({ get: mockGet }));

const mockLog = jest.fn();
jest.mock('../../src/utils/LogGenerator', () => ({ logGenerator: mockLog }));

const mockRunQuery = jest.fn();
jest.mock('../../src/utils/SQLServerConnection', () => ({ runQuery: mockRunQuery }));

jest.mock('../../src/utils/TimezoneHelper', () => ({ getOneMonthAgoString: () => '2026-09' }));
```
**Aplica a:** todas las suites nuevas que cargan módulos de `src/`. Ajustes por suite:
- en la config: `tenants[0].externalId`, `paths.downloads` (carpeta temporal) y `foreignDocs: { enabled, startDate }`;
- en SQL: `runParamQuery: mockRunParamQuery`;
- en `TimezoneHelper`: solo las funciones que el módulo usa. Un doble parcial deja `undefined` las demás, la trampa de la Corrección 1 de la 20.7.

### S-6 — Prueba negativa escrita en la cabecera de la suite
**Fuente:** `tests/utils/GetTypesCFDI.paginacion.test.js:12-18`:
```js
 * Prueba negativa (D-25), corriendo esta suite contra el GetTypesCFDI.js de origin/master:
 *   DEBEN FALLAR P-02 a P-18 y P-23 a P-31 (paginación, providerId, reintento, presupuesto,
 *   registro, respuestas sin items y tope de getCfdisByProvider).
 *   DEBEN PASAR P-01, P-19, P-20, P-21 y P-22: anclas del contrato de hoy (REQ-24-03).
```
**Aplica a:** cada suite nueva (D-24). Las anclas que deben pasar contra `origin/master` son las de URLs nacionales y la addenda congelada.

### S-7 — Interruptor estricto y su guarda
**Fuente:** `src/config.js:157-164` + `:641-645`. **Aplica a:** `FOREIGN_DOCS_ENABLED`. Ausente → `false`; `'true'`/`'false'` sin distinguir mayúsculas y con trim → booleano; cualquier otra cosa → `null`, y la guarda sale con `[CONFIG ERROR]` nombrando la variable.

---

## Pruebas existentes: qué se pone en rojo y qué conviene tocar

| Archivo:renglón | Qué fija hoy | Qué pasa con la fase | Acción |
|---|---|---|---|
| `tests/integration/timeout-logging.test.js:243-245` | `wrapMatches.length` = 10 (`await withStepTimeout(` en el fuente crudo) | Pasa a 11 | **Obligatorio:** subir a 11, actualizar el comentario `:238-242` y agregar `/withStepTimeout\(\s*downloadForeignDocs\(/` y `/__step = 'downloadForeignDocs'/`, espejo de `:247-256`. |
| `tests/utils/GetTypesCFDI.paginacion.test.js:107-116` (P-01) | La lista exacta de 6 exportaciones | Pasa a 8 | **Obligatorio:** agregar `getForeignCreditNotes` y `getForeignInvoices` (orden alfabético). Contra `origin/master` P-01 deja de ser ancla: hay que anotarlo en la cabecera (S-6). |
| `tests/integration/daily-summary-dispatch.test.js:311, :332, :367, :383, :412, :434-437` | Los 7 pasos corren una vez por empresa | Siguen verdes **solo si** la compuerta usa `config.foreignDocs?.enabled` | Ninguna, si se respeta el Resumen 2. Recomendado: `jest.mock` del controlador nuevo junto a `:48-54`. |
| `tests/integration/daily-summary-dispatch.test.js:292` | `getCurrentDate` se llama 3 veces en 3 ejecuciones | Se rompe si el bloque nuevo lee el reloj | No llamar a `getCurrentDate()` en el bloque (Mina M-7). |
| `tests/services/background.forResponse.stepTimeout.test.js:83-88` y `tests/services/background.startChildProcess.timeout.test.js:67-73` | Simulan los 7 controladores | El controlador nuevo cargaría el real: GetTypesCFDI, axios y mssql. Hoy no truena, porque los dobles traen `tenants` y `httpTimeoutMs`. | Recomendado: `jest.mock('../../src/controller/ForeignDocs_Downloader', () => ({ downloadForeignDocs: jest.fn() }))`. |
| `tests/integration/eom-dispatch.test.js:25-51` y `payment-report-dispatch.test.js:26-59` | Cargan el `background.js` real sin simular controladores | Cargan el controlador real | Ninguna, si el controlador no lee `config.foreignDocs` al cargar (§ controlador). |
| `tests/helpers/getTypesCfdiFakes.js:19` | `PAGINACION_LINE` admite solo 5 nombres de consulta | `getForeignInvoices` y `getForeignCreditNotes` no casan | Si la suite nueva usa `paginacion()`, agregar los dos nombres. |
| `tests/utils/GetTypesCFDI.filtro.test.js:588-603` (F-16) | Un solo `setTimeout`, sin `Map`/`Set` de módulo, `pageSize=0` solo en 2 funciones | Sigue verde si se respeta S-3 | Opcional: agregar las dos nuevas a la lista de «pasan por `fetchCfdiPages(`» (`:593`). |
| `tests/no-process-exit.test.js:173-192` | Todo script de `src/scripts/` lleva `require.main === module` | Aplica al script nuevo | Respetar el molde del script. |
| `tests/envelope-contract.test.js:133-147, :204-211` | La lista fija de 13 scripts + 1 controlador | No se rompe: la lista es fija | Opcional: agregar el script nuevo y subir 14→15 y 13→14. |
| `tests/regression-verification.test.js:199-228` (REGR-01) | Sin `dotenv` fuera de `config.js` | Aplica a los 3 archivos nuevos | Leer todo por `config`. |

---

## Minas

- **M-1 — Continuación fantasma.** `withStepTimeout` no cancela la promesa (`src/utils/duration.js:36-48`, D-10 de la fase 19). Si el paso vence, `downloadForeignDocs` sigue escribiendo mientras corren `checkPayments` y los siguientes, y al final del ciclo arranca el importador (`startChildProcess`). El `.tmp` + renombrado es lo que hace seguro ese caso, siempre que el sufijo `.tmp` quede al final del nombre.
- **M-2 — `created_at`.** En el JSON local viene como número (milisegundos epoch). Medido hoy: `new Date('1796674819964')` da `Invalid Date`. Hay que convertir con `Number()` si viene como texto de dígitos. Uno ilegible no tiene motivo en D-16: hay que decidir; lo recomendable es no escribir (fail-closed) y avisar.
- **M-3 — `total` no numérico.** Produce `"NaN"` en `SubTotal`, `Total`, `Base`… (medido hoy). Tampoco tiene motivo en D-16: decidirlo.
- **M-4 — Regla de la OC.** `getAfeAndOrden` cae a «Orden de compra» solo si `OC` no existe o su `value` es falso (`CFDI_Downloader.js:33-43`; el comentario `:21` dice «Si existe 'OC', se usa ese valor»). Si el portal manda el `OC` vacío como `{ raw: '' }`, la copia literal deja `OrdenCompra=""` en EXT004, que trae `PO9001` en «Orden de compra». El swagger define `FieldValue = { raw, catalog_item: { external_id, id, name } }`, y el «OC» elegido de una lista podría llegar en `catalog_item` y no en `raw`. Antes de copiar la regla hay que mirar en un JSON real del sandbox cómo llega un `OC` vacío y uno asignado. Si se cambia la semántica, la prueba de D-13 («dan lo mismo») solo vale en los casos donde las dos reglas coinciden, y eso se anota.
- **M-5 — Lazo por documento sin tope propio.** El presupuesto de D-03 acota solo los dos listados. Cada documento suma un GET (hasta 30 s) y una o dos consultas (hasta 180 s cada una por `requestTimeout`, `src/utils/SQLServerConnection.js:18`). `STEP_TIMEOUT_MS` sigue siendo la cota del paso. Si se quiere dejar de admitir documentos antes de vencer, el patrón es el `deadline` de `fetchCfdiPages` (`:514-515`, `:547-550`): una comparación con `Date.now()`, sin temporizador.
- **M-6 — Tipo del parámetro.** Si `IDVEND` o `IDINVC` son `char` en Sage, un parámetro `NVarChar` fuerza un `CONVERT_IMPLICIT` sobre la columna, y la búsqueda deja de usar el índice. Con `APIBH` grande, eso se acerca a los 180 s del `requestTimeout`. Hay que confirmar el plan de ejecución en zcl-sql-test o usar el tipo de la columna. Además, `COL_LENGTH` devuelve bytes: en `nchar`/`nvarchar` es el doble de caracteres (D-09).
- **M-7 — Un solo reloj por ciclo.** `tests/integration/daily-summary-dispatch.test.js:292` cuenta las lecturas de `getCurrentDate`. El bloque nuevo no lee el reloj, y el controlador no necesita «ahora»: compara `created_at` contra la fecha de corte, y el `from` lo calcula GetTypesCFDI.
- **M-8 — `Receptor/@Nombre`.** El documento no lo trae. `config.app.company` (`NOMBRE`, que está en `REQUIRED`; `src/config.js:254`) es la razón social que ya se usa como `Emisor/@Nombre` en el XML de proveedores (`Providers_Downloader.js:157-164`). Es un solo valor por instalación, y Capstone tiene una sola empresa. En `fesaParam` el código solo usa `'RFCReceptor'` y `'DataBase'`. La fuente la decide la investigación (D-12).
- **M-9 — `[EXTRANJEROS-SKIP]` por empresa.** Dentro del bucle sale una vez por empresa y por ciclo: 96 líneas al día por empresa en `ForeignDocs.log` con el interruptor apagado. `[EOM-SKIP]` sale una vez por ciclo. Se acepta así o se decide de otra forma, pero hay que saberlo.
- **M-10 — Visibilidad (opcional).** `ForeignDocs` no aparece en `/logs.html` mientras no esté en `LOG_TYPES` (`src/services/LogDashboardService.js:13-36`). Ninguna prueba fija esa lista. El paso sale con su nombre crudo en `/schedule.html` mientras no esté en `STEP_LABELS` (`public/schedule.html:263-272`).
- **M-11 — Hooks.** Además de `pre-edit-critical.sh` (D-30), `pre-write-always-on.sh` revisa todo `src/**/*.js`. Por la espera entre pasos, el bloque nuevo de `background.js` necesita el bypass, que D-30 ya pide. El controlador, el builder y el script no deben contener `setTimeout(`: si lo tuvieran, el hook los bloquearía.

---

## Sin analog

| Archivo | Rol | Por qué no hay analog | Qué usar |
|---|---|---|---|
| `tests/controller/CFDI_Downloader.addenda.test.js` (congelado nacional, REQ-26-05, y la igualdad de la regla de OC de D-13) | prueba | No existe ninguna prueba de `CFDI_Downloader.js`. Sus funciones internas no se exportan. El flujo va por callbacks: `downloadCFDI` resuelve **antes** de que se escriba la addenda (stream `finish` → `fs.readFile` → GET → `parser` → `fs.writeFile`; `:127-131` y `:149-316`). | Correr `downloadCFDI(0)` con estos dobles: `GetTypesCFDI` (`getTypeE` → `[]`, `getTypeI` → `[item]`); un `portalClient.get` que reparte las URLs (`/files` → `{ data: { xml } }`, el stream → `{ data: Readable.from([xml]) }`, `/providers/` → fixture anonimizado); y `runQuery` → `{ recordset: [{ Resultado: 'COPDAT' }] }`. `config.paths.downloads` va a una carpeta temporal. Para esperar sin dormir, un espía de `fs.writeFile` que envuelve al real y resuelve una promesa en su callback (espías selectivos de `tests/controller/Providers_Downloader.xml-error.test.js:53-110`). El fixture congelado se genera **antes** de tocar `src/`. |
| `runParamQuery` | utilidad | No hay ninguna consulta con parámetros en `src/`. | El molde de § SQLServerConnection y el doble de `mssql` con `NVarChar` e `input`. |
| `tests/fixtures/foreign/` | fixtures | Hoy los fixtures son dos `.html` planos (`tests/fixtures/`). | La misma forma de carga (S-5/§ ForeignXmlBuilder). Datos anonimizados (D-23): las muestras traen nombre, correo, teléfono y CLABE de una persona real. Jest solo corre `*.test.js` (`jest.config.js`), así que `.json` y `.xml` ahí no se ejecutan. |

---

## Metadata

**Alcance de la búsqueda de analogs:** `src/controller/`, `src/utils/`, `src/scripts/`, `src/services/`, `src/background.js`, `src/config.js`, `tests/**`, `.env.example`, `docs/OPERATIONS.md`, `public/schedule.html`, `.claude/hooks/`, `.planning/codebase/swagger-spec-raw.json` y, solo para nombres de elementos y valores fijos, los dos XML de muestra y el JSON del sandbox en `data-sageconnect/fase_3/` (local, fuera de git; no se copió ningún dato personal).
**Archivos leídos:** 24 de código y pruebas, más los hooks, el swagger y las muestras.
**Mediciones de hoy:** xml2js 0.6.2 (encabezado, escapado, atributos `null`, ida y vuelta); `Intl.DateTimeFormat` con `TZ=UTC` y `hourCycle: 'h23'`; `process.env.TZ` dentro de Jest 29 (no surte efecto); `new Date('<epoch en texto>')` y `Number('abc').toFixed(2)`.
**Fecha:** 2026-12-07.
