# Phase 26: Facturas de proveedores extranjeros: descarga y XML - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-07
**Phase:** 26-facturas-de-proveedores-extranjeros-descarga-y-xml
**Areas discussed:** Script de ensayo

Se presentaron tres temas: prueba de punta a punta, script de ensayo y avisos que se repiten. Yahir eligió discutir solo
el script de ensayo; los otros dos los decidió Claude (D-17 y D-26 a D-28 del CONTEXT).

---

## Script de ensayo

| Option | Description | Selected |
|--------|-------------|----------|
| En tu carpeta de usuario | `~/ensayo-extranjeros/<fecha-hora>/`: siempre hay permiso de escritura y queda lejos de la carpeta del importador | ✓ |
| Junto al servicio | `E:\sageconnect-dist\ensayo-extranjeros\<fecha-hora>\`: en prod quizá no haya permiso de escritura | |
| Donde yo indique | `--salida <carpeta>` obligatoria en cada corrida | |

**User's choice:** En tu carpeta de usuario.

| Option | Description | Selected |
|--------|-------------|----------|
| Tabla por documento + resumen | Una línea por documento (folio, proveedor, moneda, total, resultado) y los conteos al final | ✓ |
| Solo el resumen | Solo los conteos y la carpeta de los XML | |

**User's choice:** Tabla por documento + resumen.

| Option | Description | Selected |
|--------|-------------|----------|
| La del .env, y --corte para probar otra | Por omisión hace lo mismo que el ciclo; `--corte` permite revisar otra fecha antes de encender en prod | ✓ |
| Siempre la del .env | Solo lo que haría el ciclo con la configuración actual | |

**User's choice:** La del .env, y `--corte` para probar otra.

---

## Claude's Discretion

- **Prueba de punta a punta:** calendario (build en test el 10-11 dic, de punta a punta el 14-15), datos de prueba (un
  proveedor extranjero que exista en el sandbox y en el Sage de test, con su OC en Sage de test que da de alta
  Santiago) y la pregunta a Hortensia el 8-dic sobre cómo cargar OCs de extranjeros en el sandbox (error 412).
- **Avisos que se repiten:** se registran en cada ciclo, sin memoria entre ciclos (CLAUDE.md §3).
- Toda la parte técnica: estructura del código, SQL con parámetros (`runParamQuery`), fecha en hora de México, addenda
  en un módulo propio sin tocar `CFDI_Downloader.js`, escritura `.tmp`, formato del log y pruebas.

## Deferred Ideas

- Avisos por correo o en el panel de ejecución.
- Diagnósticos integrados (fase 27, pendiente de aprobación).
- Migrar el SQL viejo a `runParamQuery`.
- Aplicar automáticamente las notas de crédito a su factura.
- Pagos, monedas y banco de proveedores (26.1).
