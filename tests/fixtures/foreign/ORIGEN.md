# Origen de los fixtures de documentos extranjeros (fase 26)

Generados el 2026-12-08 en el plan 26-01 (tarea 3), antes de tocar `src/`. Salen de respuestas reales del
**sandbox** del portal (solo `GET`, con el `.env` local) y de los dos XML de ejemplo que entregó Hortensia. Todos
pasan por la anonimización descrita abajo y por una revisión automática que terminó en `ANON OK`.

El JSON local de `data-sageconnect/fase_3/` (`response_1770424080404 Extranjero.json`) **no se usó**: se editó a mano
y no es JSON válido. Las respuestas crudas se guardaron solo en `data-sageconnect/fase_3/sandbox-2026-12-08/`, que
está fuera de git.

## Archivos

| Archivo | De dónde sale |
|---|---|
| `documentos-foreign.json` | `GET /api/1.0/extern/tenants/{tenantId}/cfdis?documentTypes=FOREIGN&offset=0&pageSize=200&from=2026-01-01&hideValidations=true`: los 2 documentos que devolvió (EXT005, `IN_RECEPTION`, y EXT004, `PENDING_PAYMENT`), completos, en `items`. |
| `notas-foreign.json` | `GET …/cfdis?documentTypes=FOREIGN_CREDIT_NOTE&offset=0&pageSize=200&from=2026-01-01&hideValidations=true`: la única nota (NCEXT001, `APPLIED`), completa, en `items`. |
| `proveedores-foreign.json` | `GET /api/1.0/extern/tenants/{tenantId}/providers/{providerId}` por cada `metadata.provider_id` de los dos archivos anteriores (568-0010 y 514-0114), indexados por ese id en `proveedores`. |
| `ext004-hortensia.xml` | Copia de `Factura EXT004.xml` (muestra de Hortensia, carpeta local `data-sageconnect/fase_3/`). |
| `ncext001-hortensia.xml` | Copia de `Nota de Credito NCEXT001.xml` (misma carpeta). |

Cada JSON lleva en `_origen` la consulta y la fecha.

## Qué se anonimizó

Reglas recursivas y deterministas (el mismo valor original da siempre el mismo sintético), solo sobre textos no
vacíos. Booleanos, números y objetos no se tocan: llaves, anidamiento y tipos quedan como en la respuesta cruda
(comprobado nodo por nodo). En particular `expedient.bank_accounts` sigue siendo un objeto indexado por id, con
`value` en cada entrada.

- **(a)** Llaves exactas `first_name`, `last_name`, `full_name`, `email`, `phone`, `mobile`, `cellphone`, `owner`,
  `clabe`, `account`, `reference`, `aba_code`, `iban_code`, `swift_code`, `street`, `exterior_number`,
  `interior_number`, `suburb`, `zip_code`, `created_by`, `updated_by`, `user`, `username` y `user_name`.
- **(b)** Llaves que contienen `email` o `phone`.
- **(c)** El texto de cada contacto del expediente (`expedient.contacts.<id>.value`). El `status` del registro no
  se toca.
- **Ampliación** (no estaba en el plan; nombres de personas o ubicaciones que (a)-(c) no cubrían):
  `authorizer_name`, `sender_to_review_name`, `receptors_names`, `validator_name`, `classifications_str` (lista de
  nombres de personas), `city`, `state` y `municipality`, y en `company_objects` el nombre, el RFC y el código postal
  de la empresa receptora.
- Valores sintéticos: `Nombre<n>`, `Apellido<n>`, `Nombre<n> Apellido<n>`, `contacto<n>@example.com`,
  `555000000<n>`, CLABE de 18 dígitos y cuenta de 10 dígitos con ceros, `Titular<n>`, `REF-PRUEBA-<n>`,
  `Calle Prueba`, `100`, `1`, `Colonia Prueba`, `Ciudad Prueba`, `Estado Prueba`, `00000`, `Clasificacion<n>`,
  `EMPRESA DE PRUEBA SA DE CV` y `AAA010101AAB`.
- En los dos XML de Hortensia solo cambian: los atributos `Nombre` y `Rfc` de `cfdi:Receptor` (empresa receptora);
  en `cfdi:Proveedor`, `clabe`, `account`, `contact`, `contact_email` y `contact_phone`; y en `cfdi:DomicilioProv`
  todos los atributos salvo `Pais` (un valor vacío se queda vacío). Todo lo demás queda byte a byte.
- El nombre completo de quien autorizó EXT004 en el sandbox se sustituye como los demás. La revisión automática
  también busca cada palabra de los nombres de personas. Solo excluye dos palabras exactas: el nombre de pila con el
  que el plan nombra estos archivos y «Servicios», que es una categoría de `classifications_str`. Los apellidos y los
  nombres completos se siguen buscando.

## Qué se conserva a propósito

- Los campos fijos de REQ-26-08 (tabla de `26-PATTERNS.md`, § ForeignXmlBuilder) y `Folio`, `Moneda`,
  `SubTotal`, `Total`, `Fecha`, `OrdenCompra` y `AFE` de los XML.
- Los nombres de empresa de los proveedores extranjeros, los ids del portal, `provider_external_id`, montos, monedas,
  fechas, OC y AFE.
- Las llaves de almacenamiento de archivos adjuntos (`tenants/…/attachments/….pdf`), que no traen datos de personas.

## Para quien use estos datos

- La addenda de `ext004-hortensia.xml` (`provider_id`, `bank`, `grupo_prov`, `grupo_fiscal`) no coincide con el
  proveedor 514-0114 que hoy devuelve el sandbox. De esa muestra solo sirven los campos fijos y la estructura.
- El `.gitignore` del repo ignora todo `*.json` y `*.xml`. Estos archivos se agregaron con `git add -f` y desde ahí
  git los sigue como cualquier otro; un fixture nuevo de esos tipos también necesita `git add -f`.
