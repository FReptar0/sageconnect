# Origen de los fixtures de la factura nacional (fase 26)

Generados el 2026-12-08 en el plan 26-01 (tarea 3), antes de tocar `src/`. Salen de respuestas reales del
**sandbox** del portal (solo `GET`, con el `.env` local). Los usa la prueba que congela la addenda nacional
(REQ-26-05). Todos pasan por la anonimización descrita abajo y por una revisión automática que terminó en `ANON OK`.

El JSON local de `data-sageconnect/fase_3/` (`response_1770424080404 Extranjero.json`) **no se usó**: se editó a mano
y no es JSON válido. Las respuestas crudas se guardaron solo en `data-sageconnect/fase_3/sandbox-2026-12-08/`, que
está fuera de git.

## Archivos

| Archivo | De dónde sale |
|---|---|
| `documento-nacional.json` | Primer item de `GET /api/1.0/extern/tenants/{tenantId}/cfdis?documentTypes=CFDI&cfdiType=INVOICE&stage=PENDING_TO_PAY&offset=0&pageSize=1&hideValidations=true`, reducido a lo que consume `CFDI_Downloader.js`: `id`, `metadata.provider_id`, `metadata.additional_info` y `cfdi.receptor.rfc`. `metadata.additional_amount` no venía en la respuesta y por eso no aparece. |
| `proveedor-nacional.json` | `GET /api/1.0/extern/tenants/{tenantId}/providers/{metadata.provider_id}` de ese item, completo. |
| `cfdi-nacional.xml` | El XML de la URL `xml` que devolvió `GET …/cfdis/{id}/files` (descargado sin credenciales), con sus finales de renglón CRLF tal como llegaron. |
| `cfdi-nacional-con-addenda.xml` | Lo agrega la tarea 4 del mismo plan: la salida congelada de `downloadCFDI(0)` con los tres archivos de arriba. Cómo se regenera: cabecera de `tests/controller/CFDI_Downloader.addenda.test.js`. |

## Qué se anonimizó

- **Ids:** el `id` del documento pasa a `aaaa00000000000000000001` y el del proveedor a `bbbb00000000000000000001`,
  los mismos en los dos JSON y también dentro de las llaves de almacenamiento de los adjuntos.
- **XML:** los atributos `Nombre` y `Rfc` de `cfdi:Emisor` pasan a `PROVEEDOR NACIONAL DE PRUEBA SA DE CV` y
  `AAA010101AAA`, y los de `cfdi:Receptor` a `EMPRESA DE PRUEBA SA DE CV` y `AAA010101AAB`. El UUID pasa a
  `ABCDEF00-0000-4000-8000-000000000001` en todo el archivo. `NoCertificado`, `Certificado`, `Sello`, `SelloCFD`,
  `SelloSAT`, `NoCertificadoSAT`, `RfcProvCertif`, `DomicilioFiscalReceptor` y la `Descripcion` de cada concepto
  reciben valores sintéticos. Además, como ampliación que no estaba en el plan, `LugarExpedicion` (el código postal del
  emisor, que es una persona) pasa a `00000`. Todo lo demás queda byte a byte, incluidos montos, impuestos y fechas.
- **JSON:** `cfdi.receptor.rfc` pasa a `AAA010101AAB`. En el proveedor, `name`, `rfc` y `efos.rfc` pasan a los del
  emisor sintético, y se aplican las mismas reglas que en `tests/fixtures/foreign/ORIGEN.md`: (a), (b), (c) y su
  ampliación, con `classifications_str`, `city`, `state` y la empresa receptora de `company_objects`. La forma no
  cambia: llaves, anidamiento y tipos quedan como en la respuesta cruda (comprobado nodo por nodo).
- **Llaves agregadas:** ninguna. La primera cuenta, la primera dirección y el primer contacto traen todas las llaves que
  lee `src/controller/CFDI_Downloader.js:226-251`, y el proveedor trae `external_id`, `credit_days` y `type`.

## Para quien use estos datos

El `.gitignore` del repo ignora todo `*.json` y `*.xml`. Estos archivos se agregaron con `git add -f` y desde ahí git
los sigue como cualquier otro; un fixture nuevo de esos tipos también necesita `git add -f`.
