---
phase: 25-panel-de-ejecucion-con-historial-real-de-corridas
plan: 05
subsystem: ui
tags: [panel, intl, zona-horaria, historial, motivos, jest, es-modules]

requires: []
provides:
  - "public/js/panel/formatos.js: horas, fechas y duraciones en hora de México con formatToParts y hourCycle h23 (2,398 bytes)"
  - "public/js/panel/rangos.js: medianoche de México derivada y cortes hoy/ayer/7 días como from/to ISO (1,387 bytes)"
  - "public/js/panel/motivos.js: texto amigable de los 7 centinelas del servidor sin el id de empresa (1,852 bytes)"
  - "public/js/panel/historial.js: chips, parámetros, páginas, pie de tabla, fila en curso y vacíos (3,103 bytes)"
  - "tests/panel/formatos-rangos.test.js (15 casos) y tests/panel/motivos-historial.test.js (16 casos)"
affects: [25-08, 25-10, 25-11]

tech-stack:
  added: []
  patterns:
    - "Módulos puros del panel en public/js/panel/: ES modules con export con nombre, sin DOM, sin temporizadores, sin import.meta; Jest los carga con require gracias a babel"
    - "Medianoche de una zona sin desfase fijo: adivinar Date.UTC del día, medir la diferencia de partes de México tomadas como UTC, restarla y corregir una vez más"

key-files:
  created:
    - public/js/panel/formatos.js
    - public/js/panel/rangos.js
    - public/js/panel/motivos.js
    - public/js/panel/historial.js
    - tests/panel/formatos-rangos.test.js
    - tests/panel/motivos-historial.test.js
  modified: []

key-decisions:
  - "25-05: rangoDia(tipo, ahoraMs).clave es siempre la fecha de HOY en México (no la del rango), para que el tick detecte el cambio de día comparando claves"
  - "25-05: motivoLargo/motivoCorto quitan la cola ' — step=… tenant=…' de CUALQUIER mensaje, no solo del centinela Step timeout, para que un id de empresa nunca llegue a la pantalla (H-7)"
  - "25-05: los cuatro módulos puros pesan 8,740 bytes: dentro del tope de 9,000, por encima del objetivo de 8,000; quedan 260 bytes de holgura en el tope"

patterns-established:
  - "Textos que se repiten en un módulo puro van a una constante (GUARDA, USA, AGOTADO, SIN)"
  - "Datos que vienen del API se comparan contra listas cerradas (source === 'manual' || 'cron'; filtroDe con FILTROS) y nunca se usan como clave libre de un objeto"

requirements-completed: [REQ-25-09, REQ-25-10, REQ-25-12]

duration: 9min
completed: 2026-10-28
---

# Fase 25 Plan 05: Módulos puros de formatos, cortes de día, motivos e historial — Resumen

**Cuatro ES modules sin DOM que dan la hora de México por partes (`26/10 23:30:00`, medianoche `00`), los cortes hoy/ayer/7 días como `from`/`to` ISO derivados sin desfase fijo, el texto amigable de los 7 centinelas de error sin el id de empresa y toda la lógica de chips, páginas y vacíos del historial, probados con 31 casos que pasan igual en `TZ=Asia/Tokyo` y `TZ=UTC`.**

## Rendimiento

- **Duración:** ~9 min
- **Inicio:** 2026-10-28T15:59Z
- **Fin:** 2026-10-28T16:07Z
- **Tareas:** 2
- **Archivos creados:** 6

## Logros

- REQ-25-12: `2026-10-27T05:30:00Z` se ve `26/10 23:30:00` y cae en «Ayer» al consultar el 27/10 (R-03), sin depender de la zona del proceso.
- REQ-25-09: `rangoDia('hoy', ahoraMs)` da el corte de hoy de México para el resumen.
- REQ-25-10: chips → `origin`/`result`, ventana de páginas y texto del pie de tabla probados.
- H-7 / T-25-21: ningún motivo amigable contiene el id de empresa; `ocultarIdsEmpresa` lo cambia por la base en el mensaje original.

## API exportada (para 25-08, 25-10 y 25-11)

### `public/js/panel/formatos.js`

| Export | Firma | Devuelve |
|--------|-------|----------|
| `ZONA` | constante | `'America/Mexico_City'` |
| `partesMx` | `(valor: Date \| string ISO \| number ms)` | `{ anio, mes, dia, hora, minuto, segundo }` (cadenas con dos dígitos) o `null` si no es fecha válida |
| `horaMx` | `(valor)` | `'HH:mm:ss'` o `'—'` |
| `horaCortaMx` | `(valor)` | `'HH:mm'` o `'—'` |
| `fechaCortaMx` | `(valor)` | `'dd/mm'` o `'—'` |
| `fechaHoraMx` | `(valor)` | `'dd/mm HH:mm:ss'` o `'—'` |
| `fechaCompletaMx` | `(valor)` | `'dd/mm/aaaa HH:mm:ss'` o `'—'` |
| `claveDiaMx` | `(valor)` | `'AAAA-MM-DD'` o `null` |
| `duracion` | `(ms: number)` | `'3 s'`, `'1 min 02 s'`, `'1 h 05 min'`; `'—'` si es inválido o negativo |
| `duracionFutura` | `(ms: number)` | `'ahora'` (≤ 0), `'en menos de 1 min'`, `'en 6 min'` (redondeo hacia arriba), `'en 1 h 05 min'`; `'—'` si no es número |
| `limiteLegible` | `(texto: '5m' \| '42s' \| '14m 32s' \| '30000ms')` | `'5 min'`, `'42 s'`, `'14 min 32 s'`, `'30 s'` |
| `compensacionMx` | `(fecha: Date)` | `'UTC−06:00'` (signo menos U+2212) o `''` si el navegador no da `longOffset` |

### `public/js/panel/rangos.js`

| Export | Firma | Devuelve |
|--------|-------|----------|
| `inicioDiaMx` | `(clave: 'AAAA-MM-DD')` | `Date` del instante de las 00:00 de México de ese día |
| `sumarDias` | `(clave, n)` | clave `'AAAA-MM-DD'` desplazada `n` días |
| `rangoDia` | `(tipo: 'hoy' \| 'ayer' \| 'semana', ahoraMs = Date.now())` | `{ tipo, desde, hasta, clave }`: `desde`/`hasta` ISO, intervalo `[desde, hasta)`; `clave` = fecha de hoy en México |
| `etiquetasDia` | `(ahoraMs = Date.now())` | `{ hoy: 'Hoy, dd/mm', ayer: 'Ayer, dd/mm', semana: 'Últimos 7 días' }` |
| `enRango` | `(valor: ISO \| ms, rango)` | `true` si `desde ≤ t < hasta` |

### `public/js/panel/motivos.js`

| Export | Firma | Devuelve |
|--------|-------|----------|
| `motivoLargo` | `(mensaje)` | texto de la tabla de la UI-SPEC; otro mensaje tal cual (sin la cola step=/tenant=); vacío → `'sin detalle del error'` |
| `motivoCorto` | `(mensaje)` | texto corto; otro mensaje → 32 caracteres + `'…'`; vacío → `'sin detalle'` |
| `recortar` | `(texto, n)` | `texto` o sus primeros `n` caracteres + `'…'` (para el recorte de 200 en aviso y franja) |
| `ocultarIdsEmpresa` | `(texto, empresas: [{ id, base }])` | el texto con cada `id` no vacío cambiado por su `base` |

### `public/js/panel/historial.js`

| Export | Firma | Devuelve |
|--------|-------|----------|
| `FILTROS` | arreglo congelado | `[{ id: 'todas', etiqueta: 'Todas' }, { id: 'boton', etiqueta: 'Botón', origin: 'manual' }, { id: 'automaticas', etiqueta: 'Automáticas', origin: 'cron' }, { id: 'con-error', etiqueta: 'Con error', result: 'error' }]` |
| `ORIGEN` | objeto congelado | `{ manual: { columna, enCurso, terminada }, cron: { … } }` |
| `etiquetaOrigen` | `(source, forma = 'columna' \| 'enCurso' \| 'terminada')` | `'Botón'`, `'iniciada con el botón'`, `'con el botón'`, `'Automática'`, `'automática'`; sin source: `'—'` en columna y `null` en las otras |
| `paramsRango` | `({ filtro, rango })` | `URLSearchParams` con `from`, `to` y `origin` o `result` según el chip |
| `paramsHistorial` | `({ filtro, rango, page = 1, pageSize = 10 })` | lo anterior + `page` (≥ 1) y `pageSize` |
| `totalPaginas` | `(total, pageSize = 10)` | número de páginas; `0` sin filas |
| `ventanaPaginas` | `(actual, total)` | números y `'…'`; todas con 7 o menos |
| `textoRango` | `(page, pageSize, total)` | `'a–b de total · El historial guarda los últimos 7 días.'`; con total 0 solo la frase |
| `incluyeFilaEnCurso` | `({ filtro, rango, operacion: { startedAt, source } })` | `true` si el día contiene su inicio y el chip la incluye; nunca con «Con error» |
| `textoVacio` | `({ filtro, dia: 'hoy' \| 'ayer' \| 'semana', proximaHora? })` | `{ encabezado, cuerpo }` de la tabla «Estados vacíos» |

Un `filtro` desconocido se trata como «Todas»; un `dia` desconocido, como «hoy».

## Casos probados

| Caso | Qué prueba | Resultado |
|------|------------|-----------|
| F-01 / F-01b | `05:30Z` → `23:30:00`, `26/10 23:30:00`, `26/10/2026 23:30:00`, `26/10`, `23:30`, `2026-10-26`; acepta Date y ms | ✓ |
| F-02 | medianoche `00:00:00`, nunca `24` | ✓ |
| F-03 | null, undefined, `'x'`, NaN, `''` → `'—'` / `null` sin lanzar | ✓ |
| F-04 | `duracion` (3 s … 1 h 05 min, inválidos `'—'`) | ✓ |
| F-05 | `duracionFutura` | ✓ |
| F-06 | `limiteLegible` | ✓ |
| F-07 / F-07b | `UTC−06:00` con U+2212; sin `longOffset` → `''` y el resto sigue funcionando | ✓ |
| R-01 | `inicioDiaMx('2026-10-27')` → `06:00:00.000Z` | ✓ |
| R-02 | hoy, ayer y 7 días con ahora `2026-10-27T18:00Z` | ✓ |
| R-03 | REQ-12: `05:30Z` en «Ayer», no en «Hoy» | ✓ |
| R-04 | etiquetas `Hoy, 27/10` / `Ayer, 26/10` / `Últimos 7 días` | ✓ |
| R-05 | cambio de día a las 00:00 de México | ✓ |
| R-06 | `sumarDias` cruza meses | ✓ |
| M-01..M-06 | los 7 centinelas (incluye `14m 32s` y `42s`) | ✓ |
| M-07 / M-07b | otro mensaje, vacío, y la cola step=/tenant= quitada en un mensaje no reconocido | ✓ |
| M-08 | `recortar` y `ocultarIdsEmpresa` | ✓ |
| FILTROS, H-01..H-06 | chips, parámetros, páginas (incluye `(3, 12)` sin «…» entre contiguas), pie, origen (incluye `'constructor'` → `'—'`), fila en curso, vacíos sin espacios dobles | ✓ |

La suite de formatos y rangos pasa con la zona por omisión, `TZ=Asia/Tokyo` y `TZ=UTC` (también las dos suites juntas con esas dos zonas: 34 de 34, contando la suite de 25-04).

## Peso

| Archivo | Bytes |
|---------|-------|
| `public/js/panel/formatos.js` | 2,398 |
| `public/js/panel/rangos.js` | 1,387 |
| `public/js/panel/motivos.js` | 1,852 |
| `public/js/panel/historial.js` | 3,103 |
| **Total de los cuatro** | **8,740** (tope 9,000 → `DENTRO-DEL-TOPE`; objetivo 8,000 no alcanzado) |

Comando de peso (salida 0): `HTML 19174 CSS 0 JS-PROPIO 8740 LIBRERIA 16547 TOTAL 44461 (menos de 80000)`. El HTML que mide es la página vieja que 25-09 reemplaza.

## Commits de las tareas

1. **Tarea 1: formatos.js y rangos.js** — `67ab7d0` (test, RED), `5b264a3` (feat, GREEN)
2. **Tarea 2: motivos.js e historial.js** — `f7a76d8` (test, RED), `75588de` (refactor: compactar formatos y rangos para el tope), `b301d63` (feat, GREEN)

## Línea base de pruebas

- **Antes del primer cambio, 2026-10-28 10:01:37 CST:** el comando de comparación imprimió una línea de más: `api/operations-routes.test.js :: Operations Routes GET /api/operations/:operationId/stream returns Content-Type text/event-stream header`. No es la cláusula estrecha de la regla 4 (esa es la de `schedule-trigger-import`), pero todavía no había ningún cambio del plan. Se corrió la suite sola (`npx jest tests/api/operations-routes.test.js`, 10:01:42): 8 de 8 en verde. La comparación completa repetida (10:01:53) imprimió `MISMO-CONJUNTO`. Es una prueba que levanta un servidor HTTP real con el tiempo límite por omisión de Jest; falló una vez con toda la suite corriendo en paralelo. Se informa a Yahir como inestabilidad previa al plan.
- **Al cerrar, 2026-10-28 10:06:56 CST:** `MISMO-CONJUNTO` a la primera, sin re-corridas.

## Decisiones

- `rangoDia(...).clave` es la fecha de hoy en México sea cual sea el tipo, para que el componente compare claves entre ticks y detecte el cambio de día.
- La cola ` — step=… tenant=…` se quita de cualquier mensaje antes de compararlo, no solo del de tiempo agotado del paso: si otro mensaje la trae, el id de empresa tampoco llega a la pantalla.
- `compensacionMx` usa el formateador `en-US` con `timeZoneName: 'longOffset'` (da `GMT-06:00` en cualquier navegador moderno) y acepta los signos `+`, `-` y `−`. Se crea una vez en un `try`; si el navegador no lo soporta, la función devuelve `''` y el resto del módulo sigue funcionando (F-07b).
- `etiquetaOrigen` compara `source` contra `'manual'` y `'cron'` antes de leer `ORIGEN`, para que un valor como `'constructor'` que llegue del API no lea propiedades heredadas.
- Se usa `??` (ES2020) en lugar de `x == null ? '' : x` para ahorrar bytes; todos los navegadores que corren módulos con import map lo soportan.

## Desviaciones del plan

### Problemas corregidos sobre la marcha

**1. [Regla 3 - Bloqueante] Los cuatro módulos pasaban del tope de peso**
- **Encontrado en:** Tarea 2
- **Problema:** la primera versión sumaba 10,089 bytes contra el tope duro de 9,000.
- **Solución:** orden de recorte de la regla 8: se quitaron los comentarios (~720 bytes) y se compactó el código (sin `if` redundantes, `Date.parse` absorbe null y `''`, una sola fábrica `con(fn, no)` para los formatos, la ventana de páginas en un recorrido). Ninguna función, estado ni texto del SPEC o la UI-SPEC cambió. Resultado: 8,740 bytes.
- **Archivos:** los cuatro módulos.
- **Commit:** `75588de` (formatos y rangos, `refactor` porque su comportamiento ya estaba probado) y `b301d63`.

**2. [Regla 1 - Error] `motivoLargo` como `const` no cumplía el artefacto del plan**
- **Encontrado en:** Tarea 2, al revisar los criterios
- **Problema:** el artefacto pide `export function motivoLargo(`; la versión compacta la exportaba como flecha.
- **Solución:** `motivoLargo` y `motivoCorto` como declaraciones de función (63 bytes más).
- **Commit:** `b301d63`.

**Total:** 2 correcciones automáticas, las dos para cumplir criterios del propio plan. Sin cambio de alcance.

## Pruebas agregadas además de las del plan

F-01b (Date y ms), F-07b (sin `longOffset`), M-07b (cola step=/tenant= en un mensaje no reconocido), la congelación de `FILTROS`, `ventanaPaginas(3, 12)` y `(1, 0)`, `totalPaginas(50, 10)`, `etiquetaOrigen('constructor')` y los casos `cron` de la fila en curso.

## Chequeos manuales de la sesión

Con los hooks apagados en esta sesión, antes de cada commit se revisó el diff preparado y los nombres de archivo con el grep de HANDOFF §1, los cuatro patrones del hook de redacción y los términos de HANDOFF §2, leídos de los propios archivos en el momento (sin copiarlos): `REDACCION-OK` en los cinco commits de código. Sin `git stash`, `reset`, `push` ni dependencias nuevas; `jest.config.js` y `babel.config.js` sin cambios. Los dos archivos sin seguimiento que ya estaban (`.gitkeep` de la fase y `node_modules`) no se tocaron.

## Amenazas

T-25-20 (sin DOM ni `innerHTML`: el grep del criterio no da nada), T-25-21 (M-01, M-07b, M-08) y T-25-22 (`URLSearchParams` desde `FILTROS` cerrado y fechas calculadas) quedan mitigadas como dice el plan. No hay superficie nueva fuera del modelo de amenazas.

## Próximos pasos

- 25-08 (`pasos.js`, `estado.js`, `textos.js`) puede importar de `formatos.js` y `motivos.js`; el presupuesto de los 7 módulos puros (≤ 20,000) tiene 11,260 bytes libres.
- 25-10 y 25-11 llaman estas funciones; los textos ya salen listos para pintarse como nodos de texto.

---
*Fase: 25-panel-de-ejecucion-con-historial-real-de-corridas*
*Completado: 2026-10-28*

## Self-Check: PASSED

Los 7 archivos existen y los 5 commits (`67ab7d0`, `5b264a3`, `f7a76d8`, `75588de`, `b301d63`) están en la rama, ninguno con `Co-Authored-By`.
