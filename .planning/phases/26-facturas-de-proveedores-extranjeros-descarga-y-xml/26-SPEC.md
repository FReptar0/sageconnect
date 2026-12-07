# Phase 26: Facturas de proveedores extranjeros: descarga y XML — Specification

**Created:** 2026-12-07
**Ambiguity score:** 0.16 (gate: ≤ 0.20)
**Requirements:** 17 locked

## Goal

Las facturas y notas de crédito de proveedores extranjeros que Capstone autoriza en el portal pasan de capturarse a
mano en Sage a llegar solas: SageConnect las descarga en cada ciclo, descarta las que ya están en Sage (proveedor +
folio), arma un XML con el formato acordado y lo deja en la carpeta del importador. El 14-15 de diciembre de 2026
funciona de punta a punta en zcl-rds-test, listo para la demo con Memo del 17-18.

## Background

**Qué es.** Es la fase 3 del plan de Capstone, punto 1. El punto 2 (botón «Facturas») se descartó el 2026-12-04 y el
punto 3 (descarga masiva) es de Focaltec. Hoy CxP captura a mano en Sage las facturas de los proveedores extranjeros:
no emiten CFDI, así que en el portal suben un PDF y llenan un formulario (proveedor, fecha, número de factura, moneda,
total, PDF y comentarios). Después se les asigna una OC de una lista.

**Lo que existe en el código:**
- `src/utils/GetTypesCFDI.js` solo pide `documentTypes=CFDI`. La cadena está fija dentro de `fetchCfdiPages`
  (línea 553) y en las consultas de `getTypeP` y `getTypeIToSend` (líneas 50 y 192).
- Las facturas nacionales se piden con `getTypeI`: `{ cfdiType: 'INVOICE', stage: 'PENDING_TO_PAY', from: día 1 del
  mes anterior }`. Las notas de crédito, con `getTypeE`: `{ cfdiType: 'CREDIT_NOTE', from: día 1 del mes anterior }`,
  sin etapa. Las dos van paginadas y con presupuesto de tiempo (fase 24).
- El filtro «ya está en Sage» (fase 24, cerca de la línea 700) busca el UUID en el campo opcional `FOLIOCFD` de
  `APIBHO`, `POCRNHO` y `POINVHO`. Arma la consulta con literales, cada uno validado antes con una expresión regular de
  UUID. Las extranjeras no tienen UUID.
- `src/controller/CFDI_Downloader.js` descarga el XML timbrado de cada factura nacional y le agrega la addenda.
  `getAfeAndOrden` (línea 25) lee la OC del campo «OC» y, si no, de «Orden de compra». El banco del proveedor sale solo
  de `bank_name` (línea 227); en las cuentas extranjeras ese dato viene vacío y el banco está en `bank`.
- `src/background.js` (`forResponse`) corre 7 pasos por empresa, cada uno dentro de `withStepTimeout`:
  `buildProviders`, `downloadCFDI`, `checkPayments`, `uploadPayments`, `createPurchaseOrders`, `processOrderChanges` y
  `closePurchaseOrders`. Al final del ciclo corre el importador (`startChildProcess`).
- `src/config.js` lee los interruptores con `parseEnvSwitch` (por ejemplo `PO_ALERT_ENABLED` y `DAILY_SUMMARY_ENABLED`).
- No hay nada para documentos extranjeros en ninguna parte del código.

**Lo que se acordó en la reunión del 2026-12-07** (Hortensia, Yadira, Santiago y Yahir; transcripción en
`data-sageconnect/reuniones/`, fuera de git):
- El flujo es el planeado, con el mismo importador y la misma carpeta, y se descargan con las mismas reglas que las
  nacionales: ya aprobadas y con las mismas fechas.
- **La llave contra duplicados es proveedor + folio.** No se guarda nada en `FOLIOCFD`. Hortensia entrega la consulta.
- **Hortensia ya desarrolló el importador para extranjeras.** Falta confirmar si está en pruebas o en producción.
- Una factura sin OC, o con una OC que no existe, la controla el importador.
- Hay proveedores en pesos chilenos y quizá en euros, no solo en dólares.

## Requirements

1. **REQ-26-01 — Interruptor y fecha de corte**: todo lo de esta fase se prende y se apaga con un interruptor, y para
   prenderlo hace falta una fecha de corte válida.
   - Current: no existen `FOREIGN_DOCS_ENABLED` ni `FOREIGN_DOCS_START_DATE`.
   - Target: `FOREIGN_DOCS_ENABLED` (se lee con `parseEnvSwitch`; por omisión, apagado) controla toda la fase. Con el
     interruptor encendido, `FOREIGN_DOCS_START_DATE` (`AAAA-MM-DD`) es obligatoria: si falta o no es una fecha
     válida, el arranque termina con `[CONFIG ERROR]` y código 1. Con el interruptor apagado no se exige.
   - Acceptance: pruebas de config. Apagado y sin fecha: arranca. Encendido y sin fecha: sale con código 1 y
     `[CONFIG ERROR]`. Encendido con `2026-13-40`: sale con código 1. Encendido con `2027-01-25`: arranca, y `config`
     expone los dos valores.

2. **REQ-26-02 — Paso nuevo `downloadForeignDocs`**: el ciclo tiene un paso para las extranjeras que nunca detiene a
   los demás.
   - Current: `forResponse` corre los 7 pasos de arriba; no hay paso para extranjeras.
   - Target: con el interruptor encendido, cada empresa corre `downloadForeignDocs` justo después de `downloadCFDI`.
     Va dentro de `withStepTimeout` con `STEP_TIMEOUT_MS` y se registra en el progreso del ciclo como los demás pasos.
     Si falla o se le acaba el tiempo, se deja en el log y los pasos siguientes de esa empresa corren igual. Con el
     interruptor apagado no se llama y se deja una línea de «omitido».
   - Acceptance: pruebas con dobles. (a) Apagado: la función no se llama. (b) Encendido: se llama una vez por empresa,
     después de `downloadCFDI` y antes de `checkPayments`. (c) Si lanza un error o se pasa de tiempo, `checkPayments`
     y los siguientes corren igual. Las pruebas de paridad del ciclo se actualizan y pasan.

3. **REQ-26-03 — Facturas extranjeras**: se piden con la misma regla que las facturas nacionales.
   - Current: no se pide nada con `documentTypes=FOREIGN`.
   - Target: el paso pide al portal los documentos `FOREIGN` en etapa «Pendiente de pago» (`PENDING_TO_PAY`) desde el
     día 1 del mes anterior, la misma regla que `getTypeI`, con la paginación y el presupuesto de la fase 24. No llega
     al XML ningún documento creado antes de `FOREIGN_DOCS_START_DATE`.
   - Acceptance: una prueba captura las URLs: llevan `documentTypes=FOREIGN`, la etapa `PENDING_TO_PAY` y `from` con el
     día 1 del mes anterior, y avanzan el `offset` página por página. Un documento creado un día antes de la fecha de
     corte no se escribe; uno creado ese mismo día sí.

4. **REQ-26-04 — Notas de crédito extranjeras**: se piden con la misma regla que las notas de crédito nacionales y
   entran sueltas.
   - Current: no se piden.
   - Target: el paso pide los documentos `FOREIGN_CREDIT_NOTE` desde el día 1 del mes anterior, sin filtrar por etapa
     (la misma regla que `getTypeE`), con la misma fecha de corte. Se escriben con `TipoDeComprobante="E"` y sin
     ligarse a su factura: CxP las aplica a mano.
   - Acceptance: la URL lleva `documentTypes=FOREIGN_CREDIT_NOTE` y no lleva `stage`. El XML de una nota de crédito
     sale con `TipoDeComprobante="E"`. Una nota en estado «Aplicada», como NCEXT001, también se escribe.

5. **REQ-26-05 — Lo nacional no cambia**: las consultas y el XML de las facturas nacionales quedan idénticos.
   - Current: `getTypeI`, `getTypeE`, `getTypeP`, `getTypeIToSend` y `getCfdisByProvider` piden `documentTypes=CFDI`.
   - Target: cualquier cambio a `fetchCfdiPages` conserva `CFDI` como valor por omisión. Las URLs nacionales quedan
     idénticas carácter por carácter y el XML nacional, addenda incluida, sale igual.
   - Acceptance: hay una prueba que compara las URLs nacionales contra las de antes (mismas cadenas). Otra prueba
     congela la addenda nacional con un caso real anonimizado, primero antes de tocar el código y luego después: sale
     idéntica.

6. **REQ-26-06 — «Ya está en Sage» por proveedor + folio**: un documento que ya está en Sage no se vuelve a escribir.
   - Current: el filtro de la fase 24 solo sabe buscar por UUID en `FOLIOCFD`.
   - Target: antes de escribir, el paso pregunta a Sage si ya existe un documento con esa clave de proveedor
     (`external_id` del portal, el `IDVEND` de Sage) y ese folio (número de factura). Usa la consulta que entrega
     Hortensia. Si existe, no se escribe. El folio es texto capturado a mano, así que va como parámetro y nunca pegado
     en el SQL. La consulta indica la base de la empresa de forma explícita. Si falla, ese documento no se escribe en
     ese ciclo y se vuelve a intentar en el siguiente.
   - Acceptance: si existe, no se escribe; si no existe, sí. Un folio con apóstrofo y comillas (`O'NEIL-"01"`) no rompe
     la consulta y no aparece pegado en el texto del SQL. Si la consulta da error, no se escribe y queda un aviso.

7. **REQ-26-07 — Revisiones antes de escribir**: lo que no se puede registrar no llega a la carpeta, y lo que decide el
   importador sí llega.
   - Current: en las nacionales, si el proveedor no tiene cuenta bancaria el XML se borra sin aviso. No se revisa el
     folio.
   - Target: no se escribe y se deja aviso en estos casos:
     - el documento no trae clave de proveedor;
     - no trae folio;
     - el folio es más largo que el máximo que acepta Sage (el largo de `IDINVC`, que se confirma en la investigación);
     - el proveedor no tiene cuenta bancaria; en este caso se reintenta cada ciclo.

     Un documento sin OC **sí** se escribe, con `OrdenCompra` vacía, y deja un aviso: la OC la controla el importador.
   - Acceptance: una prueba por caso. Sin clave de proveedor, sin folio, con folio demasiado largo o sin cuenta: no se
     escribe y el aviso trae el folio y el motivo. Sin OC: se escribe y deja aviso.

8. **REQ-26-08 — XML: campos fijos**: el XML lleva los campos fijos que definió Hortensia.
   - Current: no existe un armado de XML para extranjeras. Hortensia marcó los campos fijos en su captura del 9-feb
     (`data-sageconnect/fase_3/campos-fijos-xml-extranjeros.png`).
   - Target: el XML siempre lleva:
     - `Version="4.0"` con `xmlns:cfdi`, `Exportacion="01"`, `FormaPago="99"`, `MetodoPago="PPD"` y `Serie` vacía;
     - Emisor con `Rfc="XEXX010101000"` y `RegimenFiscal="616"`;
     - Receptor con `UsoCFDI="G03"`;
     - un solo Concepto con `Cantidad="1"`, `ClaveProdServ="00000000"` y `ObjetoImp="02"`, y un traslado IVA `002`,
       `Tasa`, `0.000000`, `Importe="0.00"`, con `Base` igual al total;
     - `Impuestos` con `TotalImpuestosTrasladados="0.00"` y el mismo traslado;
     - `TipoCambio` según lo que defina Hortensia (supuesto hasta el 2026-12-08: `"1"`).
   - Acceptance: el XML armado con los datos de EXT004 coincide atributo por atributo con
     `Factura EXT004.xml` en todos los campos fijos. Las pruebas usan los datos personales anonimizados.

9. **REQ-26-09 — XML: campos variables**: los demás datos salen del documento del portal.
   - Current: no existe.
   - Target:
     - `Folio` = número de factura (`identifier`).
     - `Moneda` = la del portal, cualquier código (USD, EUR, CLP…).
     - `SubTotal`, `Total`, `ValorUnitario` e `Importe` = `total`, con dos decimales.
     - `Emisor/@Nombre` = nombre del proveedor.
     - `Receptor/@Rfc` = RFC receptor de la empresa (`fesaParam`), y `Receptor/@Nombre` = su razón social.
     - `Concepto/@Descripcion` = comentarios del portal.
     - `TipoDeComprobante` = `I` para facturas y `E` para notas de crédito.

     `&`, `<`, comillas y acentos quedan escapados y el XML es válido.
   - Acceptance: EXT004 (USD, `5000`) da `"5000.00"`. Un caso EUR y uno CLP (`1500`) dan `"1500.00"` con su moneda. Una
     descripción con `&` y acentos produce un XML bien formado que, al leerse de nuevo, devuelve el mismo texto.

10. **REQ-26-10 — Fecha en hora de México**: la fecha del XML nunca cambia de día por la zona horaria del servidor.
    - Current: no hay conversión para extranjeras, y los servidores pueden estar en UTC (el nuevo ZCL-APP-SAGE parece
      estarlo). De esa fecha sale el tipo de cambio que aplica el importador.
    - Target: `Fecha` es la fecha del comprobante en hora del centro de México (`AAAA-MM-DDTHH:MM:SS`), sin cambiar de
      día. Una fecha capturada solo como día (por ejemplo 07/12/2026) conserva ese día aunque el servidor esté en UTC.
    - Acceptance: pruebas con `TZ=UTC`. `2026-02-06T16:37:30.737-06:00` da `2026-02-06T16:37:30`.
      `2026-02-06T19:30:00-06:00` sigue en el día 06. Una fecha de solo día, con el formato real que entregue el portal
      (se confirma con el JSON de EXT005), conserva su día.

11. **REQ-26-11 — Addenda igual a la nacional**: el importador recibe la addenda que ya conoce.
    - Current: `CFDI_Downloader.js` arma la addenda nacional: `DoctoDatosAdi` (OC, AFE y gastos), `Proveedor` y
      `DomicilioProv` con los datos de `GET /providers/{id}`. El banco solo sale de `bank_name`.
    - Target: el XML extranjero lleva la misma addenda, con los mismos elementos y atributos y
      `TipoProveedor="FOREIGN"`, de modo que el importador encuentre al proveedor por su clave. La OC se lee del campo
      «OC» y, si viene vacío, de «Orden de compra». En cuentas extranjeras, el banco sale de `bank_name` y, si viene
      vacío, de `bank`. La addenda nacional no cambia.
    - Acceptance: la addenda extranjera tiene los mismos nombres de elementos y atributos que la nacional. Con
      `bank_name` vacío y `bank="JPMorgan Chase"`, sale `bank="JPMorgan Chase"`. La prueba que congela la addenda
      nacional (REQ-26-05) sigue pasando.

12. **REQ-26-12 — Escritura segura del archivo**: el importador nunca lee un archivo a medias y nunca hay copias
    repetidas.
    - Current: no existe.
    - Target: el XML se escribe en `DOWNLOADS_PATH` como `EXT_<id del portal>.xml`: primero en un `.tmp` y luego se
      renombra. Escribir otra vez el mismo documento reemplaza el archivo. Si la escritura falla, no queda el `.tmp`.
    - Acceptance: en una carpeta temporal, después de escribir existe `EXT_<id>.xml` y no hay ningún `.tmp`. Dos
      escrituras del mismo documento dejan un solo archivo. Si se simula una falla al renombrar, no queda el `.tmp` y
      hay aviso.

13. **REQ-26-13 — Resumen en el log**: cada corrida deja ver qué pasó con cada documento.
    - Current: no existe.
    - Target: cada corrida por empresa deja una línea de resumen con:
      - documentos encontrados (facturas y notas de crédito);
      - cuántos ya estaban en Sage;
      - cuántos se escribieron;
      - cuántos se omitieron por la fecha de corte;
      - avisos, cada uno con su folio y su motivo.

      Con el interruptor apagado deja una línea de «omitido». Todo va por `logGenerator`, no por `console.log` solo.
    - Acceptance: una prueba con un lote que trae un caso de cada tipo revisa que la línea de resumen tenga los
      contadores correctos.

14. **REQ-26-14 — Script de ensayo**: se puede revisar qué haría el paso sin cambiar nada.
    - Current: no existe. El ensayo equivalente para las OCs es `po-query.js`.
    - Target: `node src/scripts/foreign-docs-query.js --index=<n>` lista las extranjeras del portal y lo que haría con
      cada una (escribir, ya en Sage, o aviso con su motivo) y escribe los XML en una carpeta de ensayo. Nunca escribe
      en `DOWNLOADS_PATH`, ni en Sage, ni en el portal. Funciona aunque el interruptor esté apagado.
    - Acceptance: vigilando `DOWNLOADS_PATH`, el script no crea nada ahí y sí crea los XML en la carpeta de ensayo. Solo
      hace GET al portal y SELECT a Sage.

15. **REQ-26-15 — Pruebas y línea base**: lo nuevo está probado y no se rompió nada de lo anterior.
    - Current: `npm test` tiene alrededor de 7 fallas previas conocidas (CLAUDE.md §6).
    - Target: las pruebas de REQ-26-01 a REQ-26-14 viven en `tests/`. `npm test` reporta las mismas fallas previas y
      ninguna nueva.
    - Acceptance: al comparar `npm test` antes y después, falla el mismo conjunto de suites y todas las pruebas nuevas
      pasan.

16. **REQ-26-16 — De punta a punta en zcl-rds-test (14-15 dic)**: una factura extranjera llega sola al Sage de test.
    - Current: zcl-rds-test corre el build de producción contra el sandbox del portal y zcl-sql-test.
    - Target: se instala el build de la rama en zcl-rds-test, con el interruptor encendido y una fecha de corte de
      prueba. Una factura extranjera autorizada en el sandbox y ligada a una OC se descarga, su XML queda en
      `E:\XMLSFOCALTEC` y el importador de Hortensia la registra en el Sage de test. El ciclo siguiente no la vuelve a
      escribir. Con el interruptor apagado, el ciclo nacional sigue igual.
    - Acceptance: hay evidencia de:
      - un ciclo con la línea de resumen del paso, el XML en la carpeta y la factura en el Sage de test, revisando los
        dos lados (portal y Sage);
      - un segundo ciclo donde aparece como «ya en Sage»;
      - un ciclo con el interruptor apagado, sin la línea del paso y con los mismos conteos nacionales.

17. **REQ-26-17 — Documentación de operación**: quien opera el servicio sabe cómo encenderlo.
    - Current: no hay documentación de extranjeras.
    - Target: `.env.example` documenta las dos variables. `docs/OPERATIONS.md` explica cómo encenderlo, qué fecha de
      corte poner y cómo usar el script de ensayo.
    - Acceptance: las dos variables aparecen en `.env.example` y la sección aparece en `docs/OPERATIONS.md`.

## Boundaries

**In scope:**
- Interruptor `FOREIGN_DOCS_ENABLED` y fecha de corte obligatoria `FOREIGN_DOCS_START_DATE`.
- Paso `downloadForeignDocs` en el ciclo, para cada empresa, después de `downloadCFDI`.
- Consulta de facturas (`FOREIGN`, «Pendiente de pago») y de notas de crédito (`FOREIGN_CREDIT_NOTE`) con las reglas de
  fecha de las nacionales.
- Revisión «ya está en Sage» por proveedor + folio, con la consulta de Hortensia y con parámetros.
- Revisiones antes de escribir: clave de proveedor, folio, largo del folio y cuenta bancaria. Un documento sin OC sí se
  escribe y deja aviso.
- Armado del XML: campos fijos, campos variables, fecha en hora de México y la misma addenda, con el banco de cuentas
  extranjeras.
- Escritura `.tmp` y luego renombrado, con nombre `EXT_<id del portal>.xml`.
- Resumen en el log, script de ensayo, pruebas automáticas y documentación.
- Instalación en zcl-rds-test y prueba de punta a punta (14-15 dic).

**Out of scope:**
- Avisar al portal los pagos de facturas extranjeras: va en la fase 26.1, después de la demo. Hasta entonces,
  `uploadPayments` las verá como facturas sin UUID (`missing-uuid`), igual que hoy pasa con cualquier factura sin UUID.
- Pruebas de pagos entre monedas (pesos, dólares, euros y pesos chilenos): fase 26.1. Hortensia pidió probarlas con
  cuidado, y los pagos desde BANUSD35 fallan hoy al subir (error 2318).
- El banco de cuentas extranjeras en la sincronización de proveedores (`Providers_Downloader.js:260`): fase 26.1. En
  esta fase solo se corrige dentro del XML extranjero.
- Cambiar el comportamiento de las facturas nacionales: solo se tocan piezas compartidas, protegidas con pruebas.
- Botón «Facturas»: descartado el 2026-12-04.
- Descarga masiva: es de Focaltec.
- Marcar «Entregado a ERP» en el portal: es otra fase.
- Descargar el PDF del comprobante: el importador no lo necesita.
- Cambios al importador `ImportaFacturasFocaltec.exe`: son de Hortensia, y la parte para extranjeras ya está hecha.
- Diagnósticos integrados con carpeta de reportes: fase 27 propuesta, pendiente de aprobación.
- Dar de alta OCs de proveedores extranjeros en el sandbox: es preparación de la prueba (con Santiago), no código de
  esta fase.

## Constraints

- **Fechas:** lista y probada de punta a punta en zcl-rds-test el 14-15 de diciembre de 2026; demo con Memo el 17-18.
  Hortensia no está del 7 al 11 de diciembre; Yahir no está la última semana de diciembre.
- **Servicio siempre encendido (CLAUDE.md §3):** sin timers, listeners ni cachés nuevos; todo con `await`.
- **Defensa en profundidad (CLAUDE.md §9):** el paso vive dentro de `STEP_TIMEOUT_MS` y no cambia ningún nivel
  (axios 30 s < paso 5 min < proceso hijo 10 min < candado 14 min).
- **SQL:** el folio es texto capturado a mano y va como parámetro; no se agregan consultas armadas con template
  literals. Toda consulta indica su base de forma explícita (`runQuery(query, db)`).
- **Lo nacional queda idéntico:** las URLs y el XML nacionales no cambian, y hay pruebas que lo comprueban.
- **Fechas en hora del centro de México**, sin depender de la zona horaria del servidor.
- **HANDOFF §1:** el nombre del integrador anterior no aparece en código, `.planning/` ni commits. Los fixtures llevan
  los datos personales anonimizados: los ejemplos traen nombre, correo, teléfono y CLABE de una persona real.
- **Convenciones:** CommonJS, 4 espacios, `logGenerator`, configuración solo vía `src/config.js`.
- **Supuestos hasta que Hortensia responda (8-dic):**
  1. La consulta de existencia busca por proveedor (`IDVEND`) + folio en el «campo documento». Se sustituye por la que
     ella mande.
  2. `TipoCambio="1"`. Si ella decide omitirlo, cambia una sola línea.
- **Dependencias de la prueba de punta a punta:**
  - El importador para extranjeras de Hortensia instalado en zcl-rds-test (ella regresa el 14).
  - OCs de un proveedor extranjero en el sandbox, que no recibe OCs por API (error 412), y en el Sage de test.
  - Instalar la rama en test: push de la rama, `workflow_dispatch`, checkout en el servidor y `servy-cli restart`.

## Acceptance Criteria

- [ ] Con `FOREIGN_DOCS_ENABLED` apagado, el ciclo no llama a `downloadForeignDocs` y los conteos nacionales del log no
      cambian.
- [ ] Con el interruptor encendido y sin `FOREIGN_DOCS_START_DATE` (o con una fecha inválida), el arranque termina con
      `[CONFIG ERROR]` y código 1.
- [ ] Las URLs nacionales son idénticas a las de antes (prueba de cadenas).
- [ ] La addenda nacional congelada sale idéntica antes y después.
- [ ] Las facturas `FOREIGN` se piden en «Pendiente de pago» desde el día 1 del mes anterior; las notas de crédito
      `FOREIGN_CREDIT_NOTE`, sin etapa.
- [ ] Ningún documento creado antes de la fecha de corte se escribe.
- [ ] Un documento que ya está en Sage (proveedor + folio) no se escribe; uno que no está, sí.
- [ ] Un folio con apóstrofo y comillas no rompe la consulta y no aparece pegado en el texto del SQL.
- [ ] Sin clave de proveedor, sin folio, con folio demasiado largo o sin cuenta bancaria: no se escribe y queda aviso
      con el folio y el motivo.
- [ ] Sin OC: se escribe con `OrdenCompra` vacía y queda aviso.
- [ ] El XML de EXT004 coincide con `Factura EXT004.xml` en todos los campos fijos; una nota de crédito sale con
      `TipoDeComprobante="E"`.
- [ ] Los montos salen con dos decimales en USD, EUR y CLP, y los caracteres especiales quedan escapados.
- [ ] Con `TZ=UTC`, la `Fecha` conserva el día del comprobante, incluida una captura después de las 18:00 y una fecha
      de solo día.
- [ ] En una cuenta extranjera con `bank_name` vacío, la addenda lleva el valor de `bank`.
- [ ] El archivo queda como `EXT_<id>.xml` sin `.tmp`, y escribirlo dos veces deja un solo archivo.
- [ ] El paso deja su línea de resumen con los contadores correctos.
- [ ] Un error o el fin del tiempo del paso no impide que corran `checkPayments` y los pasos siguientes.
- [ ] El script de ensayo no crea archivos en `DOWNLOADS_PATH` y sí en la carpeta de ensayo.
- [ ] `npm test` tiene las mismas fallas previas que la línea base y ninguna nueva.
- [ ] En zcl-rds-test, una factura extranjera del sandbox llega al Sage de test, y el ciclo siguiente la marca como «ya
      en Sage».
- [ ] `.env.example` y `docs/OPERATIONS.md` documentan las dos variables y el script de ensayo.

## Ambiguity Report

| Dimension          | Score | Min  | Status | Notes |
|--------------------|-------|------|--------|-------|
| Goal Clarity       | 0.88  | 0.75 | ✓      | Resultado medible: de punta a punta en zcl-rds-test el 14-15 dic |
| Boundary Clarity   | 0.88  | 0.70 | ✓      | Pagos, monedas y banco de proveedores en la 26.1; botón descartado |
| Constraint Clarity | 0.75  | 0.65 | ✓      | Supuestos explícitos: consulta proveedor + folio y `TipoCambio` (Hortensia, 8-dic); dependencias de la prueba |
| Acceptance Criteria| 0.82  | 0.70 | ✓      | 21 criterios de pasa/no pasa |
| **Ambiguity**      | 0.16  | ≤0.20| ✓      | |

Status: ✓ = met minimum, ⚠ = below minimum (planner treats as assumption)

## Interview Log

| Round | Perspective     | Question summary | Decision locked |
|-------|-----------------|------------------|-----------------|
| 0     | Researcher      | Insumos: reunión del 2026-12-07, análisis v4 (`data-sageconnect/fase_3/`), capturas del sandbox | Flujo confirmado; llave proveedor + folio (no FOLIOCFD); importador de extranjeras ya hecho; sin OC lo controla el importador; mismas reglas de fecha que las nacionales; demo con Memo el 17-18 dic |
| 0     | Boundary Keeper | ¿Cómo se parte la fase 3? | 26 = descarga y XML para la demo; 26.1 = pagos, monedas y banco de proveedores; botón descartado (2026-12-04); diagnósticos en la 27 (pendiente) |
| 1     | Simplifier      | ¿Las notas de crédito entran en la 26? | Sí: mismo camino, tipo E, entran sueltas y CxP las aplica a mano |
| 1     | Boundary Keeper | ¿La fecha de corte es obligatoria? | Sí: sin ella no se puede encender el interruptor |
| 1     | Failure Analyst | ¿Qué es «lista y probada» el 14-15 dic? | De punta a punta en zcl-rds-test: sandbox → XML → importador → Sage de test |

---

*Phase: 26-facturas-de-proveedores-extranjeros-descarga-y-xml*
*Spec created: 2026-12-07*
*Next step: /gsd-discuss-phase 26 — implementation decisions (how to build what's specified above)*
