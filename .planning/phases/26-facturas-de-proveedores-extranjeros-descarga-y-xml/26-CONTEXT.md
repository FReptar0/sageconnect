# Phase 26: Facturas de proveedores extranjeros: descarga y XML - Context

**Gathered:** 2026-12-07
**Status:** Ready for planning

<domain>
## Phase Boundary

Las facturas y notas de crédito de proveedores extranjeros que Capstone autoriza en el portal llegan solas, como XML
con el formato acordado, a la misma carpeta que lee el importador. Se descartan las que ya están en Sage (proveedor +
folio). La fase queda lista y probada de punta a punta en zcl-rds-test el 14-15 de diciembre de 2026, para la demo con
Memo del 17-18. Los pagos de extranjeras, las pruebas entre monedas y el banco en la sincronización de proveedores van
en la 26.1.

</domain>

<spec_lock>
## Requirements (locked via SPEC.md)

**17 requirements are locked.** See `26-SPEC.md` for full requirements, boundaries, and acceptance criteria.

Downstream agents MUST read `26-SPEC.md` before planning or implementing. Requirements are not duplicated here.

**In scope (from SPEC.md):**
- Interruptor `FOREIGN_DOCS_ENABLED` y fecha de corte obligatoria `FOREIGN_DOCS_START_DATE`.
- Paso `downloadForeignDocs` en el ciclo, para cada empresa, después de `downloadCFDI`.
- Consulta de facturas (`FOREIGN`, «Pendiente de pago») y de notas de crédito (`FOREIGN_CREDIT_NOTE`) con las reglas de
  fecha de las nacionales.
- Revisión «ya está en Sage» por proveedor + folio, con la consulta de Hortensia y con parámetros.
- Revisiones antes de escribir (clave de proveedor, folio, largo del folio, cuenta bancaria). Un documento sin OC sí se
  escribe y deja aviso.
- Armado del XML: campos fijos, campos variables, fecha en hora de México y la misma addenda, con el banco de cuentas
  extranjeras.
- Escritura `.tmp` y luego renombrado, con nombre `EXT_<id del portal>.xml`.
- Resumen en el log, script de ensayo, pruebas automáticas y documentación.
- Instalación en zcl-rds-test y prueba de punta a punta (14-15 dic).

**Out of scope (from SPEC.md):**
- Avisar al portal los pagos de extranjeras (26.1). Hasta entonces quedan como `missing-uuid` en `uploadPayments`.
- Pruebas de pagos entre monedas y el error 2318 de BANUSD35 (26.1).
- El banco de cuentas extranjeras en `Providers_Downloader.js:260` (26.1).
- Cambiar el comportamiento de las facturas nacionales.
- Botón «Facturas» (descartado), descarga masiva (Focaltec), «Entregado a ERP» (otra fase), descargar el PDF y los
  cambios al importador (de Hortensia, ya hechos).
- Diagnósticos integrados (fase 27 propuesta, pendiente de aprobación).
- Dar de alta OCs de extranjeros en el sandbox: es preparación de la prueba, no código.

</spec_lock>

<decisions>
## Implementation Decisions

Yahir decidió cómo funciona el script de ensayo (D-18 a D-20). Lo demás lo delegó: «lo técnico lo decides tú». Ninguna
decisión de abajo cambia el producto. Las que tocan archivos protegidos o acciones externas lo dicen.

### Estructura del código
- **D-01:** La orquestación va en un controlador nuevo, `src/controller/ForeignDocs_Downloader.js` (al estilo de
  `CFDI_Downloader.js` y `Providers_Downloader.js`). Exporta `downloadForeignDocs(index)`, que hace en orden: listar,
  filtrar por fecha de corte, revisar en Sage, validar, armar el XML, escribirlo y dejar el resumen. Recibe el índice de
  la empresa, igual que los demás pasos. Expone un modo de ensayo para el script (D-18) que comparte toda la lógica y
  solo cambia el destino de la escritura.
- **D-02:** El XML se arma en un módulo puro, `src/utils/ForeignXmlBuilder.js`: sin red, sin base y sin disco. Recibe
  el documento del portal, los datos del proveedor y los de la empresa, y devuelve el texto XML. Los campos fijos viven
  en una sola constante, con un comentario que cita la captura de Hortensia. Usa el mismo `xml2js` que lo nacional, que
  ya escapa `&`, `<` y comillas.
- **D-03:** Listado. `GetTypesCFDI.js` exporta dos funciones nuevas, `getForeignInvoices(index)` y
  `getForeignCreditNotes(index)`, que llaman a la `fetchCfdiPages` interna con un campo nuevo, `documentTypes`, en el
  objeto `query`. Su valor por omisión es `'CFDI'`, así que las llamadas nacionales no cambian (REQ-26-05).
  - Facturas: `documentTypes: 'FOREIGN'`, `stage: 'PENDING_TO_PAY'`, `from` = día 1 del mes anterior,
    `hideValidations: true`.
  - Notas de crédito: `documentTypes: 'FOREIGN_CREDIT_NOTE'`, mismo `from`, sin `stage`.
  - `cfdiType` no se manda: el sandbox lo acepta con `FOREIGN` y con `FOREIGN_CREDIT_NOTE`, pero no cambia el
    resultado (verificado el 7-dic, ver `<specifics>`).
  - Presupuesto: `listingBudgetMs()` en cada listado (2 × 75 s = 150 s, menos que los 300 s del paso). No se toca
    `LISTING_BUDGET_FRACTION`.
  - La deduplicación de la fase 24 (D-07 de esa fase: sin UUID, por `id` del portal) ya cubre a las extranjeras.
- **D-04:** La fecha de corte se compara contra la fecha de creación en el portal (`metadata.created_at`), en hora de
  México, y no contra la fecha del comprobante. Lo que importa es si el documento se subió antes de que CxP dejara de
  capturar a mano. La fecha `AAAA-MM-DD` vale desde las 00:00 de México de ese día. Si el portal acepta un parámetro de
  fecha de creación, se usa además del filtro local, y el filtro local se queda como garantía.
- **D-05 (ajustada con el mapeo de patrones, 26-PATTERNS.md, Resumen 1, 2, M-7 y M-9):** el paso va en
  `src/background.js` como un bloque nuevo entre `downloadCFDI` y `checkPayments`.
  - **Toma la estructura del bloque `downloadCFDI`** (`:152-186`: `__step`, `emitter.startStep`/`endStep` y
    `withStepTimeout(..., config.schedule.stepTimeoutMs, ...)`).
  - **Toma el `catch` SIN relanzar de los bloques globales** (`:56-66`). Los siete pasos de empresa relanzan, y eso
    haría que una falla del paso nuevo saltara `checkPayments` y los siguientes; REQ-26-02 pide lo contrario.
  - **El interruptor se evalúa una vez por ciclo, antes del bucle de empresas**, con `config.foreignDocs?.enabled ===
    true`. El encadenamiento opcional es obligatorio: los dobles de config de las pruebas no traen la llave. Si está
    apagado, se deja **una sola** línea `[EXTRANJEROS-SKIP] reason=enabled-false` por ciclo (igual que `[EOM-SKIP]`), no
    una por empresa.
  - El bloque no lee el reloj (`getCurrentDate`).
  - Se actualizan las pruebas de paridad del ciclo (D-35).
- **D-06 (ajustada, 26-PATTERNS.md Resumen 5):** configuración `config.foreignDocs = { enabled:
  parseEnvSwitch(process.env.FOREIGN_DOCS_ENABLED), startDate }`.
  - Las guardas **no** van en `validate()`, que solo revisa `REQUIRED`. Van en el bloque de guardas del módulo, después
    de G8 (`src/config.js:647-653`) y antes del aviso de la API key.
  - **Interruptor:** se exige que sea booleano, como G7. `parseEnvSwitch` devuelve `null` ante un error de dedo como
    `'ture'`, y eso termina con `[CONFIG ERROR]` y salida 1.
  - **Fecha:** con el interruptor encendido, `FOREIGN_DOCS_START_DATE` tiene que cumplir `^\d{4}-\d{2}-\d{2}$` y ser una
    fecha que existe (se rechazan `2026-13-40` y `2026-02-30`). Si no, `[CONFIG ERROR]` y salida 1. Con el interruptor
    apagado no se exige.
  - La fecha se valida con un ayudante propio de `config.js`, al estilo de `parseDailySummaryTime` (`:180-189`). No
    se importa `isIsoDate` de `DailySummary.js`, porque haría un ciclo de `require`.

### SQL con parámetros (REQ-26-06)
- **D-07:** `src/utils/SQLServerConnection.js` gana una función nueva, `runParamQuery(query, params, database)`. Usa el
  mismo pool singleton y el mismo prefijo `USE [database]`, y pasa los parámetros con `request.input(nombre, tipo,
  valor)` (`sql.NVarChar`). `database` es obligatorio: si falta, la función lanza un error. No tiene valor por omisión,
  por la trampa de CLAUDE.md §6.2. `runQuery` y sus más de 25 llamadores no cambian. Así se cumple, solo para el código
  nuevo, lo que la fase 24 dejó pendiente («parametrizar cuando runQuery acepte parámetros»). Migrar el SQL viejo sigue
  fuera de alcance.
- **D-08:** `existsInSage(index, vendorId, folio)` es una sola función interna del controlador, con la consulta en una
  constante. Devuelve `true` o `false`, y lanza si el SQL falla; el llamador convierte eso en aviso y no escribe.
  - Supuesto hasta recibir la consulta de Hortensia (8-dic): buscar `IDVEND` + número de factura en CxP (`APIBH`, con
    `ERRENTRY = 0`) y en las facturas y notas de crédito de OC. La investigación confirma los nombres de columna en
    Sage 300, y la consulta se sustituye por la de Hortensia en cuanto llegue.
  - Normalización: `trim()` del folio y del proveedor. Mayúsculas solo si la consulta de Hortensia lo requiere.
- **D-09:** El largo máximo del folio se toma de Sage, con `COL_LENGTH` de la columna que use la consulta de Hortensia.
  La investigación lo confirma y queda como constante del controlador, con su prueba.

### XML (REQ-26-08 a REQ-26-11)
- **D-10:** El `TipoCambio` es una sola constante (`'1'`). Si Hortensia decide omitirlo, la constante pasa a `null` y el
  armado no escribe el atributo: una línea y su prueba.
- **D-11 (ajustada, 26-PATTERNS.md Resumen 6):** la fecha se convierte explícitamente a `America/Mexico_City` (sin
  horario de verano desde 2022) con `Intl.DateTimeFormat`, sin depender del `TZ` del proceso. `TimezoneHelper` no tiene
  nada reutilizable: sus funciones formatean el instante actual. El formateador va en `ForeignXmlBuilder.js`, con
  `timeZone: 'America/Mexico_City'` fijo y `hourCycle: 'h23'`, para que la medianoche no salga como `24` (riesgo W-05 de
  la 20.7). Las fechas de solo día conservan el día que se capturó. Verificado el 7-dic: el portal las guarda como
  medianoche de México con su desfase (EXT005: `"2026-12-07T00:00:00.000-06:00"`), así que la conversión explícita a
  `America/Mexico_City` da `2026-12-07T00:00:00`. Una conversión a UTC daría las 06:00 del mismo día: el día no
  cambia, pero la hora sí, y por eso la conversión tiene que ser explícita.
- **D-12 (cerrada con el mapeo de patrones, M-8 y Resumen 10):**
  - **Receptor:** `Rfc` = `config.portal.tenants[index].externalId` (el RFC de la empresa, el mismo que se compara en
    `fesaParam`). `Nombre` = `config.app.company` (variable `NOMBRE`, obligatoria). Es la razón social que ya usa el XML
    de proveedores como `Emisor/@Nombre` (`Providers_Downloader.js:157-164`). El JSON del documento no trae receptor
    (verificado el 7-dic).
  - **`IdBase` de la addenda:** misma consulta que lo nacional (`CFDI_Downloader.js:166-173`, `FESAPARAM` por RFC
    receptor), pero con `tenants[index].externalId` y por `runParamQuery` contra `'FESA'`. Una vez por llamada al paso,
    no una por documento.
- **D-13:** Addenda. El módulo puro arma `DoctoDatosAdi`, `Proveedor` y `DomicilioProv` con los mismos nombres de
  elementos y atributos que `CFDI_Downloader.js` (líneas ~220-300), **sin modificar `CFDI_Downloader.js`**.
  - **La OC (ajustada, M-4 de 26-PATTERNS.md).** La regla nacional real es «si `OC` existe y su `value` no es falso, se
    usa `OC.value.raw`»; con `OC.value = { raw: '' }` no cae a «Orden de compra». En el XML extranjero la regla es:
    `OC.value.raw` (recortado) si no está vacío; si no, `OC.value.catalog_item.external_id` o
    `OC.value.catalog_item.name`, porque una OC elegida de una lista podría llegar ahí (swagger `FieldValue`); si no,
    `Orden_de_compra.value.raw` (recortado); si no, vacía (y deja aviso `sin-oc`, D-16).
    - La diferencia con lo nacional es intencional: evita perder el `PO9001` de EXT004 si «OC» llega vacío.
    - La prueba de paridad con `getAfeAndOrden` solo cubre los casos en que las dos reglas coinciden, y eso se anota en
      la prueba.
    - Antes de la prueba de punta a punta se consulta en el sandbox (solo lectura) cómo llega el «OC» de EXT005 una vez
      que Capstone le asigne una OC.
  - Banco en cuentas extranjeras: `bank_name || bank`, solo en el XML extranjero.
  - Datos del proveedor: `GET /providers/{metadata.provider_id}` con `portalClient`, igual que lo nacional.
- **D-14:** Los montos van con `Number(total).toFixed(2)`. La moneda es el código que trae el portal, sin una lista fija.
  El XML usa `total` (lo que facturó el proveedor), no el «Total autorizado» editable del portal.

### Escritura del archivo (REQ-26-12)
- **D-15:** Se escribe con `fs.promises.writeFile` a `EXT_<id>.xml.tmp` y se renombra con `fs.promises.rename` a
  `EXT_<id>.xml`, dentro de `config.paths.downloads`. Si algo falla, se borra el `.tmp` con `unlink` (ignorando
  `ENOENT`) y se deja aviso. Antes de usar el `id` del portal en el nombre del archivo se valida que sean 24
  hexadecimales, para que no pueda traer `..` ni separadores de ruta.

### Avisos y registro (REQ-26-07, REQ-26-13) — decidido por Claude
- **D-16:** Log propio: `logGenerator('ForeignDocs', …)`.
  - Línea de resumen por empresa: `[EXTRANJEROS] tenant=<id> facturas=<n> notas=<n> antes_del_corte=<n>
    ya_en_sage=<n> escritos=<n> avisos=<n> error_sql=<n> ms=<n>`. Nivel `info`, o `warn` si `avisos + error_sql > 0`.
  - Una línea por documento, solo para anomalías: `[EXTRANJEROS-AVISO] folio=<…> proveedor=<…> id=<…>
    motivo=<sin-proveedor|sin-folio|folio-largo|sin-cuenta|sin-oc|fecha-invalida|total-invalido|error-sql|error-escritura>`.
    `fecha-invalida` (por `created_at` o `date` ilegibles; `created_at` llega como número epoch y, si llega como texto
    de dígitos, se convierte con `Number()`) y `total-invalido` (si `total` no es un número finito, para que no salga
    `"NaN"` en el XML) **no se escriben**: se falla cerrado (M-2 y M-3). `sin-oc` sí se escribe (D-13).
  - Los valores que vienen del portal pasan por `JSON.stringify(String(v).slice(0, 64))`, para evitar inyección en el
    log (como D-19 de la fase 24).
  - Lo que se escribe y lo que ya está en Sage solo suma en el resumen.
- **D-17:** **Un aviso que se repite se registra en cada ciclo**, sin memoria entre ciclos. Razones: CLAUDE.md §3 no
  permite cachés ni estado de módulo nuevos; el volumen crece solo con los documentos atorados, que son anomalías (el
  mismo criterio de la fase 24); y el aviso desaparece en cuanto se corrige el dato. El script de ensayo los muestra
  cuando se le pide.

### Script de ensayo (REQ-26-14) — decidido por Yahir
- **D-18:** `node src/scripts/foreign-docs-query.js --index=<n> [--corte AAAA-MM-DD]`. Usa el controlador en modo
  ensayo: la misma lista, la misma revisión en Sage y el mismo armado, pero escribe en
  `~/ensayo-extranjeros/<AAAA-MM-DD_HHMM>/` (`os.homedir()`), una carpeta nueva por corrida. Nunca escribe en
  `config.paths.downloads`, ni en Sage, ni en el portal: solo hace GET y SELECT. Funciona con el interruptor apagado.
- **D-19:** Pantalla: una tabla con una línea por documento (tipo, folio, proveedor, moneda, total y resultado:
  escribir, ya en Sage, o aviso con su motivo) y, al final, el resumen con los conteos y la carpeta de los XML. Devuelve
  un `ResultEnvelope`, como `po-query.js`.
- **D-20:** Por omisión usa la fecha de corte del `.env`. `--corte AAAA-MM-DD` la sustituye solo en esa corrida y se
  valida igual que en la configuración. Si no hay fecha ni en el `.env` ni en `--corte`, el script lo dice y no corre:
  no inventa una fecha.

### Pruebas (REQ-26-15) — reglas que vienen de fases anteriores
- **D-21:** Se mide la línea base de `npm test` antes de tocar `src/`, y al final tiene que dar el mismo conjunto de
  fallas.
- **D-22:** Los mocks imitan la base de verdad (lección de la fase 23-04). El mock de `runParamQuery` usa un conjunto de
  documentos en Sage que responde por proveedor + folio, registra cada `(sql, params, db)` y permite comprobar que el
  folio no aparece en el texto del SQL.
- **D-23:** Fixtures en `tests/fixtures/foreign/`: el JSON del portal y los XML esperados de EXT004 y NCEXT001,
  **anonimizados** (sin el nombre, el correo, el teléfono ni la CLABE de la persona real). Los campos fijos se comparan
  contra el XML de Hortensia.
- **D-24:** Antes de cerrar es obligatoria la prueba negativa: las suites nuevas, corridas contra el código de
  `origin/master`, tienen que fallar.
- **D-25 (ajustada, 26-PATTERNS.md Resumen 7):** las pruebas de zona horaria corren en un **proceso hijo** con
  `env.TZ = 'UTC'`, con el arnés de `tests/config.daily-summary.test.js:140-161`. Asignar `process.env.TZ` dentro de un
  archivo de Jest no surte efecto: se midió con el Jest 29 del repo. Incluyen una captura después de las 18:00 y una
  fecha de solo día.

### Prueba de punta a punta en zcl-rds-test (REQ-26-16) — decidido por Claude
- **D-26:** Calendario: el build de la rama entra a zcl-rds-test el jueves 10 o el viernes 11 de diciembre, para la
  prueba interna con Santiago. La prueba de punta a punta con el importador de Hortensia es el 14-15.
  - El despliegue sigue D-29 de la fase 24: push de la rama, `gh workflow run obfuscate-deploy.yml --ref
    feat/proveedores-extranjeros`, fetch y checkout en el servidor, y `servy-cli restart`.
  - **Cada acción externa necesita el OK de Yahir en ese momento.** `master` no se toca.
- **D-27:** Datos de prueba.
  - Se usa un proveedor extranjero que ya exista en el sandbox y en el Sage de test, por ejemplo 568-0010 CAD SGS
    CANADA INC o 514-0114 3V GEOMATICS INC.
  - Santiago da de alta en el Sage de test una OC de ese proveedor, con su recepción si el importador la necesita.
  - El sandbox no recibe OCs por API (error 412). El 8-dic, junto con su consulta y el tipo de cambio, se le pregunta a
    Hortensia por WhatsApp cómo cargar una OC de extranjero en el sandbox y si su importador de extranjeras ya está en
    test.
  - Sin esa OC, la prueba sigue sin OC y el criterio de punta a punta queda incompleto: se reporta así, no se finge.
- **D-28:** Evidencia: las líneas `[EXTRANJEROS]` del ciclo, el XML en `E:\XMLSFOCALTEC`, la factura en el Sage de test
  (consulta o captura de Yahir), el segundo ciclo con «ya en Sage» y un ciclo con el interruptor apagado. Siempre se
  revisan los dos lados (CLAUDE.md §0.3).

### Commits, hooks y reglas del repo
- **D-29:** Commits atómicos. `feat(26)`, `test(26)` y `fix(26)` van **sin** `Co-Authored-By`; `docs(26)` va con él
  (HANDOFF §8). Antes de cada commit se corre el grep de redacción de HANDOFF §1; el patrón está en ese archivo y no se
  copia aquí. Sin trailer de Notion. El ejecutor recibe estas reglas por escrito en su prompt.
- **D-30:** Esta fase edita tres archivos que protege `pre-edit-critical.sh`: `src/config.js`, `src/background.js` y
  `src/utils/SQLServerConnection.js`. La ejecución necesita `SAGECONNECT_HOOKS_BYPASS=1` con el OK de Yahir. Con el
  bypass activo, las revisiones de los hooks se hacen a mano y se anotan en cada SUMMARY.
- **D-31:** Servicio siempre encendido (CLAUDE.md §3): no se agregan `setInterval`, listeners ni `Map`/`Set` de
  módulo, ni otros `setTimeout` aparte de las esperas de reintento que ya existen **y de la espera entre pasos del
  bloque nuevo de `background.js`**. Esa espera es la misma que ya tienen los otros siete pasos: acotada, esperada con
  `await` y sin nada que limpiar después. Aclarado el 7-dic por la revisión del plan. Además, `pre-write-always-on.sh`
  revisa todo `src/**/*.js`: el controlador, el builder y el script no deben contener `setTimeout(` (M-11). El bloque
  nuevo de `background.js` queda cubierto por el bypass de D-30.

### Decisiones agregadas con el mapeo de patrones (7-dic, `26-PATTERNS.md`)
- **D-32 — Orden y tope del lazo por documento.**
  - **Orden:** el documento ya trae la clave del proveedor (`metadata.provider_external_id`). Por eso la revisión «ya
    está en Sage» va **antes** del `GET /providers/{id}`, y ese GET se ahorra en los que ya están.
  - **Tope (M-5):** el lazo deja de admitir documentos cuando `Date.now()` pasa del 80 % de
    `config.schedule.stepTimeoutMs`, medido desde que empezó el paso. Es una comparación, sin temporizador (patrón del
    `deadline` de `fetchCfdiPages`). Lo que no se alcanzó entra en el siguiente ciclo, y el resumen lo reporta con
    `corte=presupuesto`.
  - El `.tmp` al final del nombre (`EXT_<id>.xml.tmp`) es lo que hace segura la continuación fantasma de
    `withStepTimeout` (M-1).
- **D-33 — `createdFrom`.** El swagger documenta `createdFrom` y `createdUntil` (`yyyy-MM-dd`) en `GET …/cfdis`, pero el
  sandbox no los probó el 7-dic. Una tarea los verifica con una consulta de solo lectura. Si funcionan, `createdFrom`
  con la fecha de corte va **al final** de los filtros de `fetchCfdiPages`, para no mover las URLs nacionales. El filtro
  local por `created_at` (D-04) se queda siempre.
- **D-34 — Tipos de los parámetros SQL (M-6).** Los parámetros de `runParamQuery` usan el tipo de la columna (`VarChar`
  si la columna es `char`/`varchar`), para que no haya un `CONVERT_IMPLICIT` que impida usar el índice en `APIBH`. El
  tipo y el largo se confirman en zcl-sql-test o con la consulta de Hortensia. `COL_LENGTH` devuelve bytes: en
  `nchar`/`nvarchar` son el doble de caracteres (D-09).
- **D-35 — Pruebas existentes que hay que ajustar** (tabla de `26-PATTERNS.md`):
  - **Obligatorio:**
    - `tests/integration/timeout-logging.test.js:243-245`: de 10 a 11 `await withStepTimeout(`, más las dos aserciones
      espejo del paso nuevo. Ningún comentario nuevo puede contener ese texto.
    - `tests/utils/GetTypesCFDI.paginacion.test.js:107-116` (P-01): de 6 a 8 exportaciones; se anota en la cabecera
      que contra `origin/master` deja de ser ancla.
  - **Recomendado:**
    - `jest.mock` del controlador nuevo en `tests/services/background.forResponse.stepTimeout.test.js`,
      `tests/services/background.startChildProcess.timeout.test.js` y `tests/integration/daily-summary-dispatch.test.js`.
    - Los dos nombres nuevos en `PAGINACION_LINE` (`tests/helpers/getTypesCfdiFakes.js:19`) si la suite los usa.
  - **Script de ensayo:** respeta `require.main === module` (`tests/no-process-exit.test.js:173-192`), usa
    `process.exitCode`, y cierra el pool en su `finally` (`daily-summary-preview.js:230-236`); si no, el proceso no
    termina.
  - **Congelado de la addenda nacional (REQ-26-05):** como `CFDI_Downloader.js` solo exporta `downloadCFDI`, la prueba
    corre `downloadCFDI(0)` de punta a punta con dobles, según § «Sin analog». El fixture congelado se genera antes de
    tocar `src/`.
- **D-36 — Visibilidad para el operador (M-10).** `ForeignDocs` se agrega a `LOG_TYPES`
  (`src/services/LogDashboardService.js:13-36`) para que aparezca en `/logs.html`, y el paso recibe su etiqueta en
  `STEP_LABELS` (`public/schedule.html:263-272`). Son dos cambios de una línea; ninguna prueba fija esas listas.

### Claude's Discretion
- Nombres exactos de funciones internas, constantes y del archivo de log.
- División en planes. Sugerencia de olas:
  1. Configuración, `runParamQuery` y listado con `documentTypes`, con sus pruebas, incluidas las de URLs nacionales
     idénticas.
  2. `ForeignXmlBuilder` (puro), los fixtures anonimizados y las pruebas de fecha y de montos; congelado de la addenda
     nacional.
  3. Controlador `ForeignDocs_Downloader` (filtro, validaciones, escritura y resumen), el paso en `background.js` y las
     pruebas de paridad del ciclo.
  4. Script de ensayo y documentación (`.env.example` y `docs/OPERATIONS.md`).
  5. Verificación: línea base, prueba negativa, despliegue a zcl-rds-test con puntos de control humanos y evidencia de
     punta a punta.
- La consulta de Hortensia y el `TipoCambio` se integran en cuanto lleguen (8-dic). Si llegan cuando las olas 1 y 2 ya
  están hechas, entran en la ola 3.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Requisitos y caso
- `.planning/phases/26-facturas-de-proveedores-extranjeros-descarga-y-xml/26-SPEC.md` — Locked requirements — MUST
  read before planning.
- `data-sageconnect/fase_3/analisis-fase-3.md` — §0 (reunión del 7-dic; manda sobre lo demás), §4.2 (el XML campo por
  campo) y §13 (demo en el sandbox). Archivo local, fuera de git.
- `data-sageconnect/reuniones/Sageconnect - Proveedores extranjeros - 2026_12_07 13_59 CST - Notas de Gemini.md` —
  transcripción de la reunión (local, fuera de git).
- `data-sageconnect/fase_3/Factura EXT004.xml` y `data-sageconnect/fase_3/Nota de Credito NCEXT001.xml` — XML de
  ejemplo de Hortensia. Traen datos personales: hay que anonimizarlos antes de copiarlos a `tests/`.
- `data-sageconnect/fase_3/response_1770424080404 Extranjero.json` — JSON del sandbox. Se editó a mano y no es JSON
  válido: los fixtures salen de respuestas reales del sandbox.
- `data-sageconnect/fase_3/campos-fijos-xml-extranjeros.png` — los campos fijos que marcó Hortensia.
- `data-sageconnect/fase_3/capturas/2026-12-07-sandbox-*.png` — alta de EXT005 en el sandbox: formulario, flujo de
  trabajo y detalle.

### API del portal
- `.planning/codebase/swagger-spec-raw.json` — `GET /api/1.0/extern/tenants/{tenantId}/cfdis` (`documentTypes`,
  `stage`, `from`, `cfdiType`, `offset`, `pageSize`, `hideValidations`) y `GET /providers/{id}`.

### Código que cambia o se consume
- `src/utils/GetTypesCFDI.js` — `fetchCfdiPages` (~L511; `documentTypes=CFDI` fijo en L553), `getTypeI` (~L146),
  `getTypeE` (~L289), `listingBudgetMs()` y el filtro en bloque (~L700).
- `src/controller/CFDI_Downloader.js` — `getAfeAndOrden` (L25), `GET /providers/{id}` (L159), la addenda (L220-300) y
  `bank_name` (L227). **No se modifica.**
- `src/background.js` — patrón de los pasos (`downloadCFDI`, L153-185) y `[EOM-SKIP]` (L45-50).
- `src/config.js` — `parseEnvSwitch` (~L136-161), los guards de arranque, `tenants[i].externalId` (L77-84) y
  `paths.downloads`.
- `src/utils/SQLServerConnection.js` — `runQuery` (L51-56).
- `src/utils/TimezoneHelper.js` — `getOneMonthAgoString` y las demás funciones de fecha.
- `src/utils/GetProviders.js` — `getProviderByExternalId`.
- `src/scripts/po-query.js` — patrón de script de ensayo con `ResultEnvelope`.
- `src/controller/PortalPaymentController.js` — L385 lee `FOLIOCFD` desde `APIBHO`; las extranjeras quedan como
  `missing-uuid` hasta la 26.1.

### Fases anteriores
- `.planning/phases/24-paginar-descarga-cfdi/24-CONTEXT.md` — D-10 (presupuesto), D-14 (`runQuery` sin parámetros),
  D-17 a D-19 (formato del log), D-22 a D-26 (pruebas), D-29 (despliegue a test) y D-30 (commits).

### Reglas del proyecto
- `CLAUDE.md` — §3 (siempre encendido), §5 (convenciones), §6 (trampas de SQL) y §9 (cadena de timeouts).
- `HANDOFF.md` — §1 (redacción) y §8 (higiene de commits).

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `fetchCfdiPages`: paginación, reintentos, presupuesto y deduplicación por `id` cuando no hay UUID.
- `listingBudgetMs()`: presupuesto de cada listado.
- La regla de `getAfeAndOrden` (OC, Orden de compra, AFE y gastos adicionales): se copia en el módulo puro.
- `portalClient`, `logGenerator`, `withStepTimeout`, `emitter.startStep`/`endStep`, `parseEnvSwitch`, `ResultEnvelope`,
  `TimezoneHelper` y el `Builder` de `xml2js`.

### Established Patterns
- Un paso del ciclo con try/catch y log, y una línea `[X-SKIP]` cuando su interruptor está apagado.
- Pruebas: `jest.mock` de `config`, `PortalClient`, `LogGenerator`, `SQLServerConnection` y `TimezoneHelper` (patrón S-9
  de `tests/utils/GetProviders.test.js`).
- Los scripts de `src/scripts/` reciben `--index=<n>` y devuelven `ResultEnvelope`.

### Integration Points
- `src/background.js` `forResponse`: el paso nuevo.
- `src/config.js`: las variables nuevas y su guard.
- `GetTypesCFDI.js`: dos exportaciones nuevas; las de hoy no cambian.
- `SQLServerConnection.js`: `runParamQuery`, que es aditiva.
- `DOWNLOADS_PATH` (`E:\XMLSFOCALTEC` en test): la misma carpeta que lee el importador.
- La fase 25 (panel) muestra los pasos a partir de `stepProgress`: el paso nuevo aparecerá cuando se mezclen las ramas.

</code_context>

<specifics>
## Specific Ideas

- **Datos reales del sandbox:**
  - EXT004: id `69866d79103a318236416976`, USD 5000, OC `PO9001`, AFE «AFE PRUEBA 1-8», fecha
    `2026-02-06T16:37:30.737-06:00`.
  - NCEXT001: 500 USD, aplicada a EXT004 (saldo de 5000 a 4500).
  - EXT005: CAD SGS CANADA INC (568-0010), 1500 USD, alta del 7-dic con el flujo «Servicios 2», «Por autorizar» y
    todavía sin OC.
- **La OC:** en el portal se asigna a la extranjera después del alta, eligiéndola de una lista (campo «OC»). EXT004
  la traía en «Orden de compra», que es texto libre.
- **Monedas reales:** USD, CLP (se paga en dólares) y posiblemente EUR. En el sandbox también hay CAD (EXT002).

### Lo que respondió el sandbox el 7-dic (solo lectura, con el `.env` local)

| Consulta | Resultado |
|---|---|
| `documentTypes=FOREIGN` | total=5: EXT005, EXT004, EXT002 (CAD), EXT001 y «111» (MXN, prueba vieja) |
| `+ stage=PENDING_TO_PAY` | total=2: solo las de estado `PENDING_PAYMENT` (EXT004 y EXT001) |
| `+ cfdiType=INVOICE` | total=5: se acepta y no cambia nada; no se manda |
| `+ stage + from=2026-11-01 + hideValidations=true` | total=0 (ninguna pendiente de pago desde esa fecha); los parámetros se aceptan |
| `+ from=2026-01-01` (sin stage) | total=2 (EXT005 y EXT004): `from` filtra |
| `documentTypes=FOREIGN_CREDIT_NOTE` | total=1: NCEXT001 (`APPLIED`, grupo `ARCHIVED`, sin datos adicionales) |
| `documentTypes=CFDI&cfdiType=INVOICE&stage=PENDING_TO_PAY` (control) | total=43: la consulta nacional sigue igual |

- **Estados:** «Por autorizar» = `IN_RECEPTION` (grupo `IN_PROCESS`), como EXT005. «Pendiente de pago» =
  `PENDING_PAYMENT` (grupo `RECEIVED`). También hay `IN_REVIEW` (grupo `VALIDATION`).
- **Fechas:** `date` llega con su desfase de México. Las capturadas solo como día llegan a medianoche
  (`"2026-12-07T00:00:00.000-06:00"`, `"2026-02-06T00:00:00.000-06:00"`). `metadata.created_at` está en milisegundos
  epoch (EXT005: `1796674819964` = `2026-12-07T20:20:19.964Z`).
- **`uuid` existe en el documento y viene `""`** en todas las extranjeras: no se usa para nada.
- **Llaves del documento:** `allow_link_po`, `currency`, `date`, `description`, `id`, `identifier`, `issuer` (`name`,
  `rfc` = `XEXX010101000`), `metadata`, `total`, `total_for_prorrate`, `type` y `uuid`, entre otras. **No trae
  receptor ni «total autorizado»**: hay `total`, `total_for_prorrate`, `metadata.balance` y `metadata.subtotal_base`.
- **Datos adicionales (`metadata.additional_info`):** en EXT005, `Orden_de_compra`, `OC_PDF`, `Soporte de evidencias`,
  `AFE` y `OC` existen y vienen vacíos. En EXT004 la OC está en `Orden_de_compra` (`PO9001`) y `OC` está vacío. La regla
  «primero `OC`, luego `Orden_de_compra`» cubre los dos casos.
- **Proveedor 568-0010 (CAD SGS CANADA INC):** una cuenta con `foreign=true`, `bank` lleno, `bank_name` vacío,
  `clabe` vacía y moneda **CAD**, aunque su factura EXT005 es en USD (dato para la 26.1 de pagos). El proveedor trae
  las llaves `tax_id`, `rfc`, `country` y `external_id`.
- `metadata.upload_from_tenant` vale `false` incluso en EXT005, que dio de alta Capstone en la demo: no sirve para
  saber quién la subió. `has_users_provider=false` en todas.
- **Fechas:** lista y probada el 14-15 dic; demo con Memo el 17-18; Hortensia no está del 7 al 11 dic; Yahir no está
  del 28 al 31 dic.
- **Prioridad de Yahir:** que funcione, que no tenga errores y que sea lo más óptimo y escalable.

</specifics>

<deferred>
## Deferred Ideas

- Avisos por correo o en el panel de ejecución, cuando una extranjera no se puede escribir.
- Diagnósticos integrados con carpeta de reportes (fase 27 propuesta, pendiente de aprobación).
- Migrar el SQL armado con template literals a `runParamQuery` (fase propia).
- Aplicar automáticamente las notas de crédito extranjeras a su factura.
- Pagos de extranjeras, pruebas entre monedas y el banco en la sincronización de proveedores (fase 26.1).

</deferred>

---

*Phase: 26-facturas-de-proveedores-extranjeros-descarga-y-xml*
*Context gathered: 2026-12-07*
