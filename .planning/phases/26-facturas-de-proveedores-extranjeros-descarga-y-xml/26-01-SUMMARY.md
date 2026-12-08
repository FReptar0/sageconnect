---
phase: 26-facturas-de-proveedores-extranjeros-descarga-y-xml
plan: 01
subsystem: testing
tags: [jest, fixtures, anonimizacion, sandbox, getTypesCFDI, cfdi-downloader, addenda, linea-base, createdFrom, prueba-negativa]

# Dependency graph
requires:
  - phase: 24-paginar-descarga-cfdi
    provides: "fetchCfdiPages y tests/helpers/getTypesCfdiFakes.js (createPortal, createSageDb), la base de las seis URLs que se fijan"
provides:
  - "Lista de referencia de la línea base (D-21), medida antes de tocar src/: 6 suites y 7 pruebas rojas, 1307 verdes de 1315"
  - "tests/utils/GetTypesCFDI.urls-nacionales.test.js: U-01 a U-06, las seis URLs nacionales carácter por carácter (ancla de REQ-26-05)"
  - "tests/helpers/cfdiDownloaderHarness.js: NATIONAL_DIR, loadNationalFixtures, xmlFileUrl, createNationalPortal, waitForAddendaWrite y addendaNames (lo reutiliza 26-04)"
  - "tests/controller/CFDI_Downloader.addenda.test.js: C-01 (XML nacional byte a byte) y C-02 (nombres y orden de la addenda); una mutación los pone en rojo"
  - "Fixtures reales y anonimizados (ANON OK): tests/fixtures/foreign/ (EXT005, EXT004, NCEXT001, dos proveedores y los dos XML de Hortensia) y tests/fixtures/national/ (factura, proveedor, XML y XML con addenda congelado)"
  - "Veredictos del sandbox para 26-03, 26-04 y 26-05: createdFrom no se usa, provider_external_id presente, created_at numérico, forma de la OC y de bank_accounts"
affects: [26-03 (listado y createdFrom), 26-04 (ForeignXmlBuilder, regla de la OC, firstBankAccount, addenda), 26-05 (controlador, corte por created_at, «ya en Sage» antes del GET), 26-09 (compuerta final G-BASE y prueba negativa)]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Ancla con cadenas literales medidas sobre el código de hoy: medir, comparar con lo esperado y escribir lo medido"
    - "Congelado de punta a punta de una función que resuelve antes de su efecto: espía de fs.writeFile que llama al real y resuelve una promesa en su callback"
    - "Fixtures de respuestas reales con anonimización determinista y una revisión que recalcula en memoria los valores sustituidos y los busca en los fixtures"
    - "Mutación sobre una copia del árbol fuera del repo cuando el archivo fuente no se puede tocar"

key-files:
  created:
    - tests/utils/GetTypesCFDI.urls-nacionales.test.js
    - tests/helpers/cfdiDownloaderHarness.js
    - tests/controller/CFDI_Downloader.addenda.test.js
    - tests/fixtures/national/cfdi-nacional.xml
    - tests/fixtures/national/documento-nacional.json
    - tests/fixtures/national/proveedor-nacional.json
    - tests/fixtures/national/cfdi-nacional-con-addenda.xml
    - tests/fixtures/national/ORIGEN.md
    - tests/fixtures/foreign/documentos-foreign.json
    - tests/fixtures/foreign/notas-foreign.json
    - tests/fixtures/foreign/proveedores-foreign.json
    - tests/fixtures/foreign/ext004-hortensia.xml
    - tests/fixtures/foreign/ncext001-hortensia.xml
    - tests/fixtures/foreign/ORIGEN.md
  modified: []

key-decisions:
  - "createdFrom no se usa: el portal devolvió exactamente C(D) en los 3 días probados, pero no hubo ningún documento discriminante (en EXT004 y EXT005 el día de date es el de created_at); el filtro local por created_at (D-04) es el corte"
  - "Anonimización ampliada más allá de las reglas (a)-(c): authorizer_name, sender_to_review_name, receptors_names, validator_name, classifications_str, city/state/municipality, la empresa receptora en company_objects y LugarExpedicion del XML nacional; la regla (c) se aplica a expedient.contacts.<id>.value"
  - "Los 9 fixtures .json/.xml van con git add -f: el .gitignore ignora todo *.json y *.xml a propósito y esa regla no se abrió"
  - "La mutación de CFDI_Downloader.js se corrió en una copia del árbol fuera del repo: el archivo real nunca se modificó (instrucción del orquestador y D-13)"

patterns-established:
  - "Revisión de anonimización recalculada: las mismas reglas del generador, en memoria; busca sin distinguir mayúsculas ni acentos, cada palabra de los nombres de personas, y los números como número completo"
  - "Script de consultas al sandbox que aborta antes de la primera petición si el host no es exactamente api-sandbox.portaldeproveedores.mx, y guarda solo response.data"

requirements-completed: [REQ-26-05, REQ-26-15]

# Metrics
duration: 29min
completed: 2026-12-08
---

# Fase 26 Plan 01: Línea base, anclas de lo nacional y datos reales del sandbox — Resumen

**Antes de tocar `src/`: línea base medida e idéntica a la esperada; las seis URLs nacionales y la addenda nacional fijadas con pruebas que pasan contra el código de hoy (la de la addenda, comprobada por mutación); fixtures reales del sandbox y de Hortensia anonimizados con `ANON OK`; y `createdFrom` descartado por falta de un documento discriminante.**

## Rendimiento

- **Duración:** 29 min
- **Inicio:** 2026-12-08T14:51:11Z
- **Fin:** 2026-12-08T15:20Z
- **Tareas:** 4 de 4 (la tarea 2 no lleva commit, por diseño)
- **Archivos creados:** 14 (ninguno modificado; `src/` intacto: `git diff --name-only fd2ffb8 HEAD -- src/` vacío)

## Logros

- La línea base salió idéntica, renglón por renglón, a la esperada del plan (`diff` vacío) y quedó transcrita abajo antes de cualquier cambio en `src/`. Al cerrar, la compuerta G-BASE reproduce los 12 renglones y solo crecen los verdes (+8) y el total.
- REQ-26-05 tiene sus dos anclas: las seis URLs nacionales, con cadenas literales medidas, y el XML nacional con su addenda, congelado byte a byte con un caso real anonimizado.
- 12 GET de solo lectura al sandbox dieron los fixtures y los veredictos que necesitan 26-03, 26-04 y 26-05.
- La revisión automática de anonimización termina en `ANON OK 80 valores revisados`, incluido el XML congelado.

## Lista de referencia de la línea base (D-21)

Medida el 2026-12-08 a las 14:51Z sobre `a82776f`, antes de cualquier cambio. Es idéntica renglón por renglón a la salida esperada del plan (`diff` vacío):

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
TOTAL 6 suites rojas / 7 pruebas rojas / 1 saltadas / 1307 verdes / 1315
```

Al cerrar el plan, con las dos suites nuevas, la compuerta repite los 12 primeros renglones sin cambios y el único que se mueve es `TOTAL`, con las 8 pruebas nuevas en verde:

```
TOTAL 6 suites rojas / 7 pruebas rojas / 1 saltadas / 1315 verdes / 1323
```

No apareció ninguna de las dos fallas intermitentes conocidas (`schedule-force-release`, `log-generator`).

## Las seis URLs nacionales (medidas)

Con `portal.url = 'http://test'`, tenant `T1` y `getOneMonthAgoString() = '2026-09'`. Las seis coinciden con `<interfaces>` del plan:

| Caso | Función | Primera URL |
|---|---|---|
| U-01 | `getTypeI(0)` | `http://test/api/1.0/extern/tenants/T1/cfdis?documentTypes=CFDI&offset=0&pageSize=200&cfdiType=INVOICE&stage=PENDING_TO_PAY&from=2026-09-01&hideValidations=true` |
| U-02 | `getTypeE(0)` | `http://test/api/1.0/extern/tenants/T1/cfdis?documentTypes=CFDI&offset=0&pageSize=200&cfdiType=CREDIT_NOTE&from=2026-09-01&hideValidations=true` |
| U-03 | `getCfdisByProvider(0, 'PROV1')` | `http://test/api/1.0/extern/tenants/T1/cfdis?documentTypes=CFDI&offset=0&pageSize=200&cfdiType=INVOICE&stage=PENDING_TO_PAY&from=2026-09-01&providerId=PROV1&hideValidations=true` |
| U-04 | `getPendingToPayInvoices(0, { from: '2026-08-01', to: '2026-08-31' })` | `http://test/api/1.0/extern/tenants/T1/cfdis?documentTypes=CFDI&offset=0&pageSize=200&cfdiType=INVOICE&stage=PENDING_TO_PAY&from=2026-08-01&to=2026-08-31` |
| U-05 | `getTypeP(0)` | `http://test/api/1.0/extern/tenants/T1/cfdis?from=2026-09-01&documentTypes=CFDI&offset=0&pageSize=0&cfdiType=PAYMENT_CFDI` |
| U-06 | `getTypeIToSend(0)` | `http://test/api/1.0/extern/tenants/T1/cfdis?from=2026-09-01&documentTypes=CFDI&offset=0&pageSize=0&cfdiType=INVOICE&status=TO_SEND` |

Cada caso afirma además las cabeceras `PDPTenantKey: 'k1'` y `PDPTenantSecret: 's1'`.

## Lo que respondió el sandbox el 2026-12-08

**Cómo se consultó.** Un script en un directorio de `mktemp -d`, fuera del repo, corrido desde la raíz. Carga `src/config.js` y `src/utils/PortalClient.js` y aborta antes de la primera petición si `new URL(config.portal.url).hostname` no es exactamente `api-sandbox.portaldeproveedores.mx`. El aborto se probó antes con un host `.invalid`: salió con código 1 y sin crear nada. El script solo hace `GET` y guarda solo `response.data`, nunca cabeceras ni el `config` de axios. Hizo 12 GET: 11 a `api-sandbox.portaldeproveedores.mx` y 1 a la URL `xml` que devolvió `GET …/files`, en el almacén de archivos del sandbox, sin credenciales. Las respuestas crudas están en `data-sageconnect/fase_3/sandbox-2026-12-08/`, que está excluido de git.

**Totales:**

| Consulta | Resultado |
|---|---|
| Q1 `documentTypes=FOREIGN&from=2026-01-01&hideValidations=true` | total=2: EXT005 (`IN_RECEPTION`, grupo `IN_PROCESS`) y EXT004 (`PENDING_PAYMENT`, grupo `RECEIVED`) |
| Q2 Q1 + `stage=PENDING_TO_PAY` | total=1: EXT004 |
| Q3 `documentTypes=FOREIGN_CREDIT_NOTE&from=2026-01-01&hideValidations=true` | total=1: NCEXT001 (`APPLIED`, grupo `ARCHIVED`, `additional_info` vacío) |
| Q5 `providers/{id}` | 2 proveedores: 568-0010 (`67f6a3b730e2120bb94c373d`) y 514-0114 (`67c8cc3d44c84041d85f9d3d`) |
| Q6 nacional `cfdiType=INVOICE&stage=PENDING_TO_PAY&pageSize=1` | total=43; se tomó el primero, con su `/files`, su XML y su proveedor |

**Q4: `createdFrom` (D-33).** Días en hora de México, con `Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' })`. EXT005 (`6b1715048017af774244631c`) se creó el 2026-12-07 a las 14:20:19 y su `date` es 2026-12-07. EXT004 (`69866d79103a318236416976`) se creó el 2026-02-06 a las 16:38:49 y su `date` es 2026-02-06. Se probaron los dos días distintos y el día siguiente al más reciente:

| D | S(D): lo que devolvió el portal | C(D): creados el día D o después | F(D): `date` el día D o después | S = C | S = F | Discriminantes |
|---|---|---|---|---|---|---|
| 2026-02-06 | EXT004, EXT005 | EXT004, EXT005 | EXT004, EXT005 | sí | sí | ninguno |
| 2026-12-07 | EXT005 | EXT005 | EXT005 | sí | sí | ninguno |
| 2026-12-08 | (vacío) | (vacío) | (vacío) | sí | sí | ninguno |

El portal devolvió exactamente C(D) en los tres días, pero C(D) = F(D) en todos. Ningún documento tiene el día de `date` distinto del de su creación, así que la tabla no distingue si el servidor filtra por creación o por la fecha del comprobante. Por la regla del plan, el veredicto es no usarlo. `createdFrom` solo ahorraría páginas, y el filtro local por `created_at` (D-04) se queda siempre. Además, los dos documentos se crearon por la tarde, y su día es el mismo en hora de México que en UTC: la prueba tampoco dice en qué zona corta el portal sus «00:00», que el swagger no especifica.

CREATEDFROM=no-usar

DISCRIMINANTES=0

PROVIDER_EXTERNAL_ID=presente

**Formas observadas (sin valores personales):**

- **`metadata.provider_external_id`:** existe y viene lleno en los 3 documentos de Q1 y Q3 (568-0010 en EXT005; 514-0114 en EXT004 y NCEXT001).
- **`metadata.created_at`:** número, milisegundos epoch, en los 3 extranjeros y en el nacional. Ejemplos: EXT005 `1796674819964`, EXT004 `1770417529474` y NCEXT001 `1770418107805`.
- **`date`:** texto ISO con el desfase de México.
  - Con hora: `"2026-02-06T16:37:30.737-06:00"` (EXT004).
  - Capturada solo como día, que llega a la medianoche local: `"2026-12-07T00:00:00.000-06:00"` (EXT005) y `"2026-02-06T00:00:00.000-06:00"` (NCEXT001).
  - Nacional: `"2026-10-05T12:15:28.000-06:00"`.
- **«OC» y «Orden_de_compra» (`metadata.additional_info`):**
  - Vacíos: la entrada **no trae la llave `value`**, ni `value_raw`. Sus llaves son solo `field`, `name` y `type`. No llegan como `null` ni como `{ raw: '' }`. Así vienen los cinco campos de EXT005 y el `OC` de EXT004.
  - `Orden_de_compra` lleno: `value: { raw: "PO9001" }`, más `value_raw` en texto (EXT004).
  - `OC` lleno, elegido de la lista. No hay un ejemplo extranjero; sale del documento nacional: `value: { raw: "PO0085228", lines: [ { external_id, external_id_line, item_code, line_num, quantity_in_cfdi } ] }`, más `value_raw`. **No trae `catalog_item`**. El `field.type` de `OC` es un id de catálogo (`62db496ac087877b6920ee0e`) y el de `Orden_de_compra` es `TEXT`.
  - En EXT004, los dos campos `FILE` no traen `field.external_id`.
- **`expedient.bank_accounts`:** **objeto indexado** por un id corto de 6 caracteres alfanuméricos, no un arreglo. Cada entrada trae `value`, además de `accepted_at`, `bank_account_type`, `status` y `updated_at`. Igual en los dos extranjeros y en el nacional. `addresses`, `contacts` y `fields` tienen la misma forma.
- **Proveedores** (lleno o vacío; en la primera cuenta, `foreign` y `currency` se escriben porque no son datos personales):

| Proveedor | `type` | `name` | `external_id` | `bank` | `bank_name` | `clabe` | `account` | `foreign` | `currency` | Direcciones |
|---|---|---|---|---|---|---|---|---|---|---|
| 568-0010 | `FOREIGN` | lleno | lleno | lleno | vacío | vacío | lleno | `true` | `CAD` | 1 |
| 514-0114 | `FOREIGN` | lleno | lleno | lleno | vacío | vacío | lleno | `true` | `USD` | **0** (`addresses` = `{}`; `country` = `MEX`) |
| 513-0017 (nacional) | `REGULAR` | lleno | lleno | lleno | lleno | lleno | lleno | `false` | `MXN` | 1 |

- **Monedas vistas:** USD en los 3 documentos extranjeros (EXT005 1500, EXT004 5000, NCEXT001 500; `total` llega como número). CAD y USD en las cuentas extranjeras. MXN en lo nacional.
- **Otros:** `issuer.rfc` = `XEXX010101000` y `uuid` = `""` en los 3 extranjeros. Ningún documento extranjero trae receptor.

## Revisión de anonimización

Salida final de la revisión. Corre desde un directorio de `mktemp -d`, fuera del repo, y recalcula en memoria, con las mismas reglas del generador, los valores sustituidos. Ya incluye el XML congelado de la tarea 4:

```
archivos revisados: tests/fixtures/foreign/ORIGEN.md, tests/fixtures/foreign/documentos-foreign.json, tests/fixtures/foreign/ext004-hortensia.xml, tests/fixtures/foreign/ncext001-hortensia.xml, tests/fixtures/foreign/notas-foreign.json, tests/fixtures/foreign/proveedores-foreign.json, tests/fixtures/national/ORIGEN.md, tests/fixtures/national/cfdi-nacional-con-addenda.xml, tests/fixtures/national/cfdi-nacional.xml, tests/fixtures/national/documento-nacional.json, tests/fixtures/national/proveedor-nacional.json
agujas: 80 (excluidas por ser parte de un nombre de empresa conservado: 2; por ser una palabra de la lista fija: 1)
ANON OK 80 valores revisados
```

Comprobaciones complementarias:

- **Forma de los JSON:** idéntica a la respuesta cruda en los cinco, comparada nodo por nodo (261, 55, 568, 70 y 282 nodos).
- **Cambios en los XML:** solo cambiaron los atributos previstos (14, 14 y 15). El texto fuera de los valores de atributo queda byte a byte, y los 48 campos fijos y variables de cada XML de Hortensia se conservan.
- **Correos:** todo `@` de los fixtures va seguido de `example.com` (`command grep … | command grep -vc "@example\.com$"` = 0).
- **Criterios de la tarea 3:** `XEXX010101000` aparece 1 vez en `ext004-hortensia.xml` y `TipoDeComprobante="E"` 1 vez en `ncext001-hortensia.xml`.

## Mutación (discrimina)

El plan pedía intercambiar `'OrdenCompra'` y `'AFE'` en el objeto `'$'` de `cfdi:DoctoDatosAdi` dentro de `src/controller/CFDI_Downloader.js`, y luego restaurar con `git checkout --`. Esta ejecución tenía la instrucción de no modificar ese archivo en ningún momento, así que la mutación se aplicó a una **copia del árbol fuera del repo**: `src/`, la suite, el arnés, los fixtures nacionales, `package.json`, `jest.config.js` y `babel.config.js`, con `node_modules` enlazado.

- **Control, copia sin mutar:** `C-01 ✓`, `C-02 ✓`, `Tests: 2 passed, 2 total`.
- **Copia mutada** (1 ocurrencia intercambiada): `C-01 ✕` y `C-02 ✕`, `Tests: 2 failed, 2 total`. El diff de Jest muestra exactamente el cambio:
  `- <cfdi:DoctoDatosAdi OrdenCompra="PO0085228" AFE="AFE90001" …/>` contra `+ <cfdi:DoctoDatosAdi AFE="AFE90001" OrdenCompra="PO0085228" …/>`.
- **Repo real:** `git diff --exit-code -- src/controller/CFDI_Downloader.js` sale con código **0**, y el blob del archivo es el mismo que en HEAD (`f7412468ad0cad03457e86b5143e3e3ec305dbcf`). La mutación nunca tocó el archivo ni el índice.

## Commits de las tareas

1. **Tarea 1: línea base y ancla de las seis URLs nacionales**: `9453c81` (test)
2. **Tarea 2: consultas de solo lectura al sandbox y veredictos**: sin commit, por diseño (las respuestas crudas quedan en `data-sageconnect/`, fuera de git)
3. **Tarea 3: fixtures anonimizados y revisión automática**: `3d9b8b8` (test, exactamente los diez archivos)
4. **Tarea 4: congelado de la addenda nacional**: `686052d` (test, los tres archivos)

Ninguno de los tres lleva `Co-Authored-By` ni trailer de Notion, y los tres pasaron, antes del commit, la revisión de HANDOFF §1, la de los términos de §2 y la de rutas absolutas de la máquina. `git log --format=%B -3` también pasa las dos.

**Nota sobre el commit de este SUMMARY (`6c01282`):** en él, la revisión de términos de §2 y rutas absolutas contó 1 renglón. Era el texto literal de la ruta raíz de usuarios de macOS, escrito en esta misma frase para nombrar la revisión. No era una ruta de la máquina ni traía ningún nombre, y la revisión de HANDOFF §1 dio `OK`. El ayudante de redacción solo mostraba el conteo y no detuvo el commit. El texto se corrigió en el commit siguiente, sin reescribir el historial, y desde entonces el ayudante sale con error si algún conteo no es 0.

## Archivos creados

- `tests/utils/GetTypesCFDI.urls-nacionales.test.js`: U-01 a U-06, ancla de las seis URLs nacionales.
- `tests/helpers/cfdiDownloaderHarness.js`: arnés de `downloadCFDI` con dobles; espera la escritura de la addenda sin dormir.
- `tests/controller/CFDI_Downloader.addenda.test.js`: C-01 (byte a byte contra el congelado) y C-02 (`addendaNames`).
- `tests/fixtures/national/`: `cfdi-nacional.xml`, `documento-nacional.json`, `proveedor-nacional.json`, `cfdi-nacional-con-addenda.xml` (el congelado) y `ORIGEN.md`.
- `tests/fixtures/foreign/`: `documentos-foreign.json`, `notas-foreign.json`, `proveedores-foreign.json`, `ext004-hortensia.xml`, `ncext001-hortensia.xml` y `ORIGEN.md`.

## Decisiones

- **`createdFrom` no se usa.** La regla del plan pide al menos un documento discriminante y no hubo ninguno. 26-03 no agrega `createdFrom` a `fetchCfdiPages`.
- **Más anonimización de la que pedía el plan** (ver desviación 1). D-23 exige que no quede el nombre, el correo, el teléfono, la CLABE ni la cuenta de ninguna persona, y las reglas (a)-(c) dejaban nombres de personas en otras llaves.
- **Fixtures con `git add -f`**, sin tocar el `.gitignore` (ver desviación 2).
- **Mutación en una copia** (ver desviación 3).

## Desviaciones del plan

### Corregidas automáticamente

**1. [Regla 2, privacidad] Las reglas (a)-(c) no cubrían todos los datos de personas**
- **Encontrado en:** tarea 3, al auditar todas las hojas de texto de las respuestas crudas con valores enmascarados.
- **Problema:** `metadata.authorizer_name` y `metadata.sender_to_review_name` (EXT004) traen el nombre de una persona, y `classifications_str` (en los dos proveedores con clasificaciones) es una lista de nombres de personas. Ninguna regla los tocaba. La primera corrida de la revisión encontró además tres casos:
  - la colonia de 568-0010 era igual a su `city` y a su `state`, que se conservaban;
  - el `reference` original vale literalmente «Referencia», y el sintético `Referencia1` lo contenía;
  - la palabra genérica «Servicios», que también es nombre de flujo.
  
  Al sustituir `Receptor/@Rfc` en los XML, la empresa receptora en `company_objects` habría sido otro hallazgo seguro.
- **Corrección:**
  - Se sustituyen también `authorizer_name`, `sender_to_review_name`, `receptors_names` y `validator_name` (`Nombre<n> Apellido<n>`), `classifications_str` (`Clasificacion<n>`), `city`, `state` y `municipality` (`Ciudad Prueba`, `Estado Prueba` y `Municipio Prueba`, como ya hacía el plan con `DomicilioProv` en los XML), y en `company_objects` el nombre, el RFC y el código postal de la empresa receptora (`EMPRESA DE PRUEBA SA DE CV` y `AAA010101AAB`).
  - En el XML nacional, `LugarExpedicion` pasa a `00000`: es el código postal del emisor, que es una persona.
  - La regla (c) se aplica a `expedient.contacts.<id>.value`. Se deja fuera el `status` del registro porque, aplicada a todo el contacto, habría metido `ACCEPTED` como dato «personal».
  - El sintético de `reference` pasa a `REF-PRUEBA-<n>`.
  - La revisión es más estricta que la del plan: no distingue mayúsculas ni acentos, busca cada palabra de los nombres de personas y busca los números como número completo. Exceptúa solo dos palabras exactas, «servicios» y el nombre de pila con el que el plan nombra los fixtures, que coincide con el de una persona de los datos del sandbox. De esa persona, el nombre completo, el correo y el teléfono se sustituyeron, y su apellido se sigue buscando.
- **Archivos:** los diez de la tarea 3 y el congelado de la tarea 4.
- **Verificación:** `ANON OK 80 valores revisados`; forma idéntica nodo por nodo; en los XML solo cambian los atributos previstos.
- **Commit:** `3d9b8b8` y `686052d`.

**2. [Regla 3, bloqueo] El `.gitignore` ignora todo `*.json` y `*.xml`**
- **Encontrado en:** tarea 3. `git status` no mostraba los fixtures y `git check-ignore -v` apuntó a `.gitignore:47-48`.
- **Problema:** la regla 4 del plan (`git add -- <rutas>`) no puede indexar archivos ignorados. Esa regla del `.gitignore` es deliberada («SAGE 300 and CFDI related files»): evita que se commitee un CFDI con datos del cliente.
- **Corrección:** `git add -f --` solo para los 8 `.json`/`.xml` de la tarea 3 y para el congelado de la tarea 4. El `.gitignore` no se tocó, así que la red de seguridad sigue igual para cualquier otro XML o JSON. Desde que se agregaron, git sigue estos archivos como a cualquier otro. Se revisó además que `tests` está en `EXCLUDED` de `scripts/obfuscate.js`: los fixtures nunca llegan al build del cliente.
- **Para los planes siguientes:** todo fixture `.json` o `.xml` nuevo, como los XML esperados de 26-04, necesita `git add -f`. Si se prefiere una excepción acotada en el `.gitignore` (por ejemplo `!tests/fixtures/**`), la decide Yahir. Ambos `ORIGEN.md` lo explican.
- **Commit:** `3d9b8b8` (exactamente diez archivos) y `686052d` (exactamente tres).

**3. [Instrucción del orquestador] La mutación de la tarea 4 se aplicó a una copia, no al archivo**
- **Problema:** el plan muta `src/controller/CFDI_Downloader.js` en el árbol y lo restaura con `git checkout --`. La instrucción de esta ejecución era no modificar ese archivo en ningún momento.
- **Corrección:** la misma mutación se aplicó en una copia del árbol fuera del repo, con un control verde antes. El resultado es el mismo, C-01 en rojo, y el archivo real nunca cambió: `git diff --exit-code` sale con 0 y el blob es igual al de HEAD.

**4. [Menores]**
- La medición de las URLs de la tarea 1 usó `process.stdout.write` temporal en vez de `console.log`, porque el arnés silencia `console.log` con un espía. Se quitó antes del commit: 0 renglones con `console.log` y 0 con la impresión temporal.
- C-01 afirma, además de la igualdad byte a byte, que `runQuery` se llama una vez contra `'FESA'` y que el flujo hace 3 peticiones al portal. Fijan el contrato del que depende `IdBase`.
- La compuerta G-BASE escribió su JSON temporal en el scratchpad de la sesión en vez del directorio por omisión de `mktemp`. La salida no cambia.

---

**Total de desviaciones:** 3 corregidas automáticamente (1 de privacidad, 1 de bloqueo y 1 por instrucción del orquestador), más 3 menores.
**Impacto en el plan:** ninguna cambia el alcance. Las tres hacen que el plan cumpla sus propios criterios: D-23, el commit de los diez archivos y D-13.

## Problemas encontrados

- **Hallazgos de la revisión de anonimización:** la primera corrida dio 4 (la desviación 1) y la segunda, 7. De esos 7, seis eran `@` de la notación de atributos (`Receptor/@Nombre`) en los `ORIGEN.md`, que se redactaron sin `@`; el séptimo era el nombre de pila de los fixtures. La tercera corrida dio 1, el mismo nombre como contacto. Todos se resolvieron corrigiendo reglas o redacción, nunca debilitando la búsqueda de apellidos ni de nombres completos.
- **La muestra de Hortensia no coincide con el proveedor de hoy:** la addenda de `ext004-hortensia.xml` (`provider_id`, `bank`, `grupo_prov`, `grupo_fiscal`) no corresponde al proveedor 514-0114 que hoy devuelve el sandbox. De esa muestra solo sirven los campos fijos y la estructura. Está anotado en `ORIGEN.md`.

## Lo que necesitan los planes siguientes

- **26-03:** no agregar `createdFrom`. Con `stage=PENDING_TO_PAY` y `from=2026-01-01`, el sandbox de hoy devuelve solo EXT004, y `FOREIGN_CREDIT_NOTE` devuelve NCEXT001, que está `APPLIED`.
- **26-04:**
  - **OC vacía:** llega sin la llave `value`. La regla nacional (`ocObj && ocObj.value`) cae a `Orden_de_compra` y da `PO9001` en EXT004, así que en los datos reales las dos reglas coinciden. Una OC asignada de la lista llega en `value.raw` y no en `catalog_item`.
  - **`firstBankAccount`:** recorre un objeto indexado y toma `.value`. En las cuentas extranjeras, `bank_name` viene vacío y `bank` lleno.
  - **`TipoProveedor`:** sale de `type`, que vale `FOREIGN`.
  - **Dirección:** 514-0114 no tiene direcciones, así que en EXT004 y NCEXT001 `DomicilioProv` sale con los atributos vacíos.
  - **Muestra de Hortensia:** la `Fecha` viene sin desfase y la cabecera con `standalone="yes"`.
  - **Arnés:** `tests/helpers/cfdiDownloaderHarness.js` (`addendaNames`) queda listo para REQ-26-11.
- **26-05:**
  - `provider_external_id` está presente, así que «ya en Sage» puede ir antes del `GET /providers` (D-32).
  - `created_at` es número: el corte D-04 se calcula con su día en hora de México.
  - Los nombres de archivo usan el `id` de 24 hexadecimales de cada documento.
- **26-09:** la compuerta G-BASE de cierre tiene que dar 1315 verdes de 1323 más lo que sumen los planes 02 a 08, con los mismos 12 renglones.

## Self-Check: PASSED

- Los 14 archivos de `files_modified` existen y git los sigue (`git ls-files --error-unmatch`).
- Los commits `9453c81`, `3d9b8b8` y `686052d` están en `git log --all`.
- `npx jest tests/utils/GetTypesCFDI.urls-nacionales.test.js tests/controller/CFDI_Downloader.addenda.test.js` da `Tests: 8 passed, 8 total`.
- `git diff --name-only fd2ffb8 HEAD -- src/` sale vacío, y `git status --short -- data-sageconnect` da 0 renglones.

---
*Fase: 26-facturas-de-proveedores-extranjeros-descarga-y-xml*
*Completado: 2026-12-08*
