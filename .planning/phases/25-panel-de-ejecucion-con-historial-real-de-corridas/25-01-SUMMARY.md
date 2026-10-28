---
phase: 25-panel-de-ejecucion-con-historial-real-de-corridas
plan: 01
subsystem: api
tags: [historial, csv, intl, zona-horaria, jest, fixture]

requires: []
provides:
  - "src/utils/HistoryQuery.js: módulo puro (sin require) con registro compacto, filtros, páginas, resumen, búsqueda por operationId, sustitución de ids de empresa, formatos de México, CSV y nombre del archivo"
  - "tests/helpers/historial-fixture.js: conjunto fijo de 25 registros con AHORA_FIJO, TENANTS, RANGOS, FILTROS_CONSULTA, ESPERADOS y crearRegistros()"
  - "25-BASELINE-ROJO.txt: conjunto en rojo de la línea base de la fase (9 líneas)"
affects: [25-02, 25-07, 25-10, 25-11, 25-12]

tech-stack:
  added: []
  patterns:
    - "Módulo de consulta puro sin config: recibe tenants y nowMs como parámetros"
    - "Formateador Intl único como constante de módulo, siempre con formatToParts y hourCycle h23"
    - "Celdas CSV con guarda contra fórmulas antes del escape RFC 4180"

key-files:
  created:
    - src/utils/HistoryQuery.js
    - tests/utils/HistoryQuery.test.js
    - tests/helpers/historial-fixture.js
    - .planning/phases/25-panel-de-ejecucion-con-historial-real-de-corridas/25-BASELINE-ROJO.txt
  modified: []

key-decisions:
  - "25-01: toCompactRecord pasa errors y failedReason por replaceTenantIds además de lo que hace enrichHistoryRecord (25-02): defensa en profundidad de H-7 para registros guardados antes de 25-02; es idempotente con datos de producción"
  - "25-01: filterHistory solo filtra por origin 'manual'|'cron' y result 'ok'|'error'; cualquier otro valor no filtra (lista cerrada)"
  - "25-01: formatDuration redondea a segundos, igual que la columna «Duración (s)» del CSV"
  - "25-01: el Motivo del CSV usa las entradas de errors («paso (base): mensaje»), no el mensaje crudo del paso: desviación deliberada de 25-UI-SPEC decidida en la revisión del plan"

patterns-established:
  - "Fixture compartido en tests/helpers con esperados escritos a mano y una prueba (Q-10) que los verifica contra el módulo"

requirements-completed: [REQ-25-02, REQ-25-09, REQ-25-10]

duration: 8min
completed: 2026-10-28
---

# Fase 25 Plan 01: HistoryQuery, módulo puro del historial — Resumen

**Módulo sin dependencias que pagina, filtra, resume y exporta a CSV (BOM, CRLF, hora de México, guarda contra fórmulas) el historial de ejecuciones, con un conjunto fijo de 25 registros que prueba REQ-2, REQ-9 y REQ-10.**

## Rendimiento

- **Duración:** ~8 min (15:43Z a 15:51Z)
- **Tareas:** 3 de 3
- **Archivos creados:** 4

## Logros

- Línea base de la fase medida y comprometida antes del primer edit; coincidió a la primera con la del planner.
- `HistoryQuery.js` puro: 0 `require` y 0 temporizadores, `Map` o `Set` fuera de los comentarios; solo constantes congeladas y funciones.
- 25 pruebas (Q-01..Q-22 más Q-03b, Q-03c y Q-13b) en verde con `TZ` del proceso en la zona local, `Asia/Tokyo` y `UTC`.
- El conjunto en rojo de la suite completa no cambió (`MISMO-CONJUNTO`).

## Línea base (Tarea 1)

Bastó con una corrida (2026-10-28 15:45:07Z, `npx jest --silent --json`). Coincidió con lo medido por el planner, así que no hizo falta repetirla.

- Totales: 53 suites (6 en rojo), 828 pruebas (7 en rojo, 820 en verde, 1 omitida).
- `npx jest tests/services/operation-manager.test.js -t "^OperationManager - "`: **28 en verde**, 4 omitidas, 32 en total (igual que el planner).
- `ls sageconnect` en la raíz: vacío después de borrar el CSV de `PaymentReconciliation.test.js`.

Contenido de `25-BASELINE-ROJO.txt` (9 líneas, 2 `SUITE`):

```
PaymentReconciliation.test.js :: BTCH-01: Missing result detection should handle result.item being null/undefined
SUITE config.test.js
SUITE services/operation-manager.test.js
TransformTime.test.js :: minutesToMilliseconds throws an error when input is 0
TransformTime.test.js :: minutesToMilliseconds throws an error when input is negative
no-process-exit.test.js :: process.exit compliance all scripts in src/scripts/ have require.main === module guard
no-process-exit.test.js :: process.exit compliance index.js has zero process.exit calls
no-process-exit.test.js :: process.exit compliance no process.exit in src/ files except config.js and files with require.main guards
services/enforcement-wiring.test.js :: CronScheduler license guard proceeds normally when isValid() returns true
```

## Comparación final (regla 4)

Corrida de 2026-10-28 15:50:58Z, comando de comparación completo: **`MISMO-CONJUNTO`**. Totales: 54 suites (6 en rojo), 853 pruebas (7 en rojo, 845 en verde = 820 + 25 nuevas, 1 omitida). No hubo re-corridas. El CSV de `PaymentReconciliation` se borró y `ls sageconnect` quedó vacío.

## Casos Q

| Caso | Qué prueba | Resultado |
|------|------------|-----------|
| Q-01 | REQ-2: Facturas falla y el importador corre → 2 de 8, `downloadCFDI`, COPDAT, motivo, sin `steps` | ✓ |
| Q-02 | Registro viejo sin pasos ni origen → conteos null, motivo `errors[0]` | ✓ |
| Q-03 | Tiempo agotado → `stuckOnStep`, base de `stuckOnTenant`, `errors[0]`; sin `stuckOnTenant` en el compacto | ✓ |
| Q-03b | Sin error ni `stuckOnStep` → último paso abierto (prioridad 3) | ✓ |
| Q-03c | Correcto → 8 de 8 y sin paso, empresa ni motivo | ✓ |
| Q-04 | `stepsTotal` 15 con 2 empresas; sin empresas configuradas, las de los pasos; sin ninguna, 8 | ✓ |
| Q-05 | Hoy: todas (2 páginas), botón, automáticas, con error | ✓ |
| Q-06 | Ayer: todas, botón, automáticas (y04 sin origen no entra), con error | ✓ |
| Q-07 | 7 días · todas en páginas de 10, 10 y 4 | ✓ |
| Q-08 | 7 días: botón 8, automáticas 15 (2 páginas), con error 5; página fuera de rango vacía con total | ✓ |
| Q-09 | Orden por inicio y, a igual inicio, por fin; descarta basura; los compactos no traen `steps` | ✓ |
| Q-10 | `ESPERADOS` del fixture coincide con cada día × filtro × página | ✓ |
| Q-11 | `pageSize` 80 → 50; por omisión 10 y página 1; 0 → valores por omisión; cadenas numéricas aceptadas | ✓ |
| Q-12 | Piso de 7 días: o01 nunca aparece aunque `from` sea anterior | ✓ |
| Q-13 | REQ-9: hoy 12 (10/2), promedio 65000 ms, lastOk/latest h12, lastError h10; y08 no cuenta como de hoy | ✓ |
| Q-13b | Resumen vacío → ceros y null | ✓ |
| Q-14 | `findHistoryRecords`: 2 registros con pasos, fin descendente, copias independientes; id desconocido → [] | ✓ |
| Q-15 | `formatMexicoDateTime` (26/10/2026 23:30:00, 27/10/2026 00:00:00, nunca 24) y `mexicoDateKey` | ✓ |
| Q-16 | `formatDuration`: 3 s, 41 s, 1 min 02 s, 5 min 00 s, 1 h 05 min, «—» | ✓ |
| Q-17 | CSV de hoy · con error: BOM, CRLF, encabezado y las 2 líneas exactas (h10, h03) | ✓ |
| Q-18 | CSV de 7 días: 1 + 24 líneas; y04 con «—» y pasos vacíos; fórmula con apóstrofo y comillas; coma entre comillas | ✓ |
| Q-19 | `csvFileName`: todas, boton, automaticas, con-error (gana sobre origen), rango de 7 días, origen libre ignorado | ✓ |
| Q-20 | El CSV del fixture no contiene `tnt-portal-7f3a`; apóstrofo con = + - @ tabulador y retorno de carro | ✓ |
| Q-21 | `replaceTenantIds`: token completo, nunca subcadenas, centinela intacto, `$&` en la base no se interpreta | ✓ |
| Q-22 | `stepErrorText`: «paso (base): mensaje», «paso: mensaje» para global o empresa desconocida | ✓ |

## API exportada de `src/utils/HistoryQuery.js`

Para 25-02, 25-07, 25-10 y 25-11. `tenants` es `config.portal.tenants` (solo se leen `id` y `database`); `from`, `to` y `nowMs` aceptan `Date`, ISO o ms.

| Exportación | Firma / valor |
|-------------|---------------|
| `RETENTION_MS` | 604800000 (7 días). 25-02 lo toma de aquí |
| `MAX_HISTORY_RECORDS` | 2000. 25-02 lo toma de aquí |
| `DEFAULT_PAGE_SIZE` / `MAX_PAGE_SIZE` | 10 / 50 |
| `CYCLE_STEPS` | arreglo congelado de los 7 pasos por empresa, en el orden de `forResponse` |
| `IMPORTER_STEP` | `'startChildProcess'` |
| `STEP_LABELS` | clave → nombre visible (Proveedores … Registro en Sage) |
| `CSV_HEADERS` | los 12 encabezados del CSV, en orden |
| `toMs(value)` | ms o null |
| `companyOf(tenantId, tenants)` | `database` o null |
| `replaceTenantIds(text, tenants)` | texto con cada id sustituido por su base como token completo; lo que no es cadena vuelve igual |
| `stepErrorText(step, error, tenantId, tenants)` | `'paso (base): mensaje'` o `'paso: mensaje'`, sin ids |
| `durationMsOf(record)` | ms o null |
| `stepsTotalFor(steps, tenants)` | 7 × n + 1 |
| `toCompactRecord(record, tenants)` | `{ taskId, operationId, startedAt, finishedAt, durationMs, success, summary, errors, source?, hasSteps, stepsOk, stepsTotal, failedStep, failedCompany, failedReason }` |
| `filterHistory(records, { from, to, origin, result }, nowMs)` | copia filtrada (piso de 7 días, `to` exclusivo) y ordenada |
| `queryHistory(records, { from, to, origin, result, page, pageSize }, nowMs, tenants)` | `{ executions, total, page, pageSize }` |
| `summarizeHistory(records, { from, to }, nowMs, tenants)` | `{ total, ok, error, avgDurationMs, lastOk, lastError, latest }` |
| `findHistoryRecords(records, operationId)` | copias completas (con `steps`), fin descendente |
| `formatMexicoDateTime(value)` | `'dd/mm/aaaa HH:mm:ss'` de México o `''` |
| `mexicoDateKey(value)` | `'AAAA-MM-DD'` de México o null |
| `formatDuration(ms)` | `'3 s'`, `'1 min 02 s'`, `'1 h 05 min'` o `'—'` |
| `escapeCsvCell(value)` | celda RFC 4180 con guarda contra fórmulas |
| `historyToCsv(records, opts, nowMs, tenants)` | cadena con BOM, CRLF y CRLF final |
| `csvFileName({ from, to, origin, result })` | `historial-ejecuciones_{dia}[_a_{dia}]_{todas\|boton\|automaticas\|con-error}.csv` |

Fixture (`tests/helpers/historial-fixture.js`): `AHORA_FIJO` (2026-10-27T18:00:00Z = 12:00 de México), `TENANTS` (`[{ id: 'tnt-portal-7f3a', database: 'COPDAT' }]`, congelado), `RANGOS` (`hoy`, `ayer`, `semana`, cada uno `{ from, to }` ISO), `FILTROS_CONSULTA` (`todas`, `manual`, `cron`, `error` → opciones de consulta), `crearRegistros()` (arreglo nuevo de 25 registros en orden cronológico; `operationId` = `'h01'`…`'o01'`) y `ESPERADOS[dia][filtro] = { total, paginas: [[ids de la página 1], …] }`.

## Commits de las tareas

1. **Tarea 1: línea base** - `904401a` (docs)
2. **Tarea 2: catálogo, compacto, filtros, páginas, resumen, búsqueda y textos de error** - `f8404cb` (test, RED) y `8d64589` (feat, GREEN)
3. **Tarea 3: formatos, CSV y nombre del archivo** - `45d0bf5` (test, RED) y `a1ba877` (feat, GREEN)

## Desviaciones del plan

### Desviaciones planeadas que el plan pide anotar

**Motivo del CSV:** usa las entradas de `errors` tal como las guarda `enrichHistoryRecord` (25-02), «paso (base): mensaje original», unidas con ` | `, y no el «mensaje original» crudo que dice 25-UI-SPEC.md. Se decidió en la revisión del plan: el CSV conserva el texto exacto del servicio y además dice a qué paso y a qué empresa pertenece cada error.

### Problemas corregidos sobre la marcha

**1. [Regla 2 - Seguridad] El compacto vuelve a pasar los textos de error por `replaceTenantIds`**
- **Encontrado en:** Tarea 2
- **Problema:** el plan supone que todo texto guardado ya viene sin el id de empresa porque lo limpia `enrichHistoryRecord` (25-02). Los registros guardados antes de 25-02 (o por un camino que no pase por él) lo traerían al panel y al CSV.
- **Arreglo:** `toCompactRecord` aplica `replaceTenantIds` a `errors` y a `failedReason`; el CSV toma el Motivo de esos `errors` del compacto. Con datos de producción el resultado no cambia, porque la función es idempotente.
- **Archivos:** `src/utils/HistoryQuery.js`
- **Commit:** `8d64589`

**2. [Regla 1 - Bug] BOM literal en el código fuente**
- **Encontrado en:** Tarea 3
- **Problema:** la herramienta de edición convirtió el escape `\uFEFF` en el carácter invisible, lo que incumple el criterio de que el BOM se escriba como escape. El chequeo de Python del plan lo detectó (imprimió 1).
- **Arreglo:** se sustituyó el carácter por el texto del escape con un script de Python; el chequeo imprime 0 y las pruebas siguen en verde. También se verificó que no hubiera tabuladores ni retornos de carro literales en los tres archivos.
- **Archivos:** `src/utils/HistoryQuery.js`
- **Commit:** `a1ba877` (antes del commit)

### Decisiones de detalle que el plan dejaba abiertas

- `filterHistory` solo aplica `origin` si vale `'manual'` o `'cron'` y `result` si vale `'ok'` o `'error'`; con cualquier otro valor no filtra. Joi valida en 25-07; aquí la lista cerrada evita que un valor desconocido vacíe la tabla.
- `formatDuration` redondea a segundos (`Math.round`), igual que «Duración (s)», para que las dos columnas del CSV nunca discrepen.
- `csvFileName` sin `from` ni `to` devuelve `historial-ejecuciones_{filtro}.csv` (la ruta siempre los manda).
- `replaceTenantIds` usa una sola expresión con los ids ordenados del más largo al más corto y un reemplazo por función, para que una base con `$&` no se interprete y una sustitución no se vuelva a sustituir.
- El fixture exporta también `FILTROS_CONSULTA`; `ESPERADOS` tiene la forma `{ total, paginas }` por día y filtro.
- Se agregaron Q-03b, Q-03c y Q-13b (prioridad 3 del paso con error, registro correcto y resumen vacío).

**Impacto total:** ninguna desviación cambia la API pedida ni el alcance; las dos correcciones refuerzan H-7 y el criterio del BOM.

## Cumplimiento de las puertas TDD

Las dos tareas TDD siguieron RED → GREEN: `f8404cb` (test, falló por módulo inexistente) → `8d64589` (feat); `45d0bf5` (test, 6 en rojo) → `a1ba877` (feat). No hizo falta refactorizar.

## Modelo de amenazas

T-25-01 (Q-18, Q-20), T-25-02 (Q-11), T-25-03 (Q-01, Q-03, Q-20, Q-21) y T-25-04 (Q-19) están mitigadas y probadas. No hay superficie nueva fuera del modelo: el módulo no abre red, archivos ni rutas.

## Problemas encontrados

Ninguno fuera de las desviaciones de arriba. Cada commit pasó a mano el grep de HANDOFF §1 y los patrones del hook de redacción más los términos de HANDOFF §2 (los hooks están apagados en esta sesión).

## Siguiente

25-02 puede tomar de aquí `RETENTION_MS`, `MAX_HISTORY_RECORDS`, `companyOf`, `replaceTenantIds` y `stepErrorText`; 25-07, el resto de la API y el fixture.

## Self-Check: PASSED

- FOUND: src/utils/HistoryQuery.js, tests/utils/HistoryQuery.test.js, tests/helpers/historial-fixture.js, 25-BASELINE-ROJO.txt
- FOUND: 904401a, f8404cb, 8d64589, 45d0bf5, a1ba877
