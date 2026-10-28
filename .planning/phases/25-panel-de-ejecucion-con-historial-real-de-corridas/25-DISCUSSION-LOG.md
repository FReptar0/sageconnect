# Phase 25: Panel de ejecucion con historial real de corridas - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-10-27
**Phase:** 25-panel-de-ejecucion-con-historial-real-de-corridas
**Areas discussed:** Librería de la página, Detalle de cada ejecución, Avisos de las automáticas, Formato de hora

---

## Pendientes relacionados

| Option | Description | Selected |
|--------|-------------|----------|
| Ninguno | Se quedan como están; son de documentación, pagos y OCs | ✓ |
| Reconciliar REQUIREMENTS.md | Documentación de los reintentos | |
| Ventana de pagos | Ya resuelto por la ventana de 30 días | |
| OC canceladas/abiertas | Lógica de órdenes, no del panel | |

**User's choice:** Ninguno.

---

## Librería de la página

| Option | Description | Selected |
|--------|-------------|----------|
| Preact + htm | Funciona como React, unos 5 KB, copiada en el proyecto, sin compilar; sirve después para OC y pagos | ✓ |
| JavaScript simple | Como la página de hoy; el código crece y se repite en OC y pagos | |
| React 18 | Unos 45 KB; misma forma que Preact, solo más pesada | |

**User's choice:** Preact + htm.
**Notes:** El 2026-10-21 Yahir había pedido "React con una librería ligera"; esta elección lo confirma.

---

## Detalle de cada ejecución

| Option | Description | Selected |
|--------|-------------|----------|
| Se despliegan sus pasos | La fila se abre con los 8 pasos, su duración y su error | ✓ |
| Solo la columna Detalle | Texto del paso que falló y el motivo | |

**User's choice:** Se despliegan sus pasos.

---

## Avisos de las automáticas

| Option | Description | Selected |
|--------|-------------|----------|
| Botón y errores | Inicio y fin de las del botón, y cualquier ejecución con error | ✓ |
| Todas | Un aviso por cada ejecución que termina, también las automáticas correctas | |

**User's choice:** Botón y errores.

---

## Formato de hora

| Option | Description | Selected |
|--------|-------------|----------|
| 24 horas | 11:38:04, como en las bitácoras | ✓ |
| 12 horas | 11:38:04 a. m. | |

**User's choice:** 24 horas.

---

## Claude's Discretion

Yahir delega lo técnico ("tú toma las decisiones técnicas, siempre buscando que no falle"). Decididas por Claude: resumen de pasos centralizado en `OperationManager`, `success: false` cuando falla un paso, origen como parámetro opcional del candado, historial en archivo JSON atómico de 7 días con tope de 2,000, API del historial filtrada y paginada en el servidor con detalle por operación y CSV, cortes de día calculados en la página en hora de México, `GET /api/system/info` sin secretos, una sola consulta de estado cada 3.5 s pausada con la pestaña oculta, y el cambio intencional de la prueba del anillo de 100.

## Deferred Ideas

- Correo cuando una ejecución termina con error.
- Conteos por paso.
- Pantallas de OC y pagos, clave de soporte, ocultar las páginas anteriores y el 404 (fases siguientes).
