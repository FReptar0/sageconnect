---
phase: 25-panel-de-ejecucion-con-historial-real-de-corridas
plan: 11
subsystem: ui
tags: [panel, preact, htm, historial, paginacion, csv, resumen-de-hoy, mosaicos, pie, prueba-de-humo, presupuesto-de-peso]

requires:
  - phase: 25-07
    provides: "rutas del historial con página, resumen, CSV y detalle por operationId"
  - phase: 25-08
    provides: "textos.js (textoDetalleFila, lineaDetalle, etiquetaDespliegue, mosaicos) y pasos.js (deRegistro, nombreCon)"
  - phase: 25-09
    provides: "contrato de clases de panel.css, api.js (pedirCsv, descargar) e iconos.js (IconoDescarga, IconoChevron)"
  - phase: 25-10
    provides: "app.js (consulta de 3.5 s, lecturas secundarias con reintento, fin observado), BarraPasos, TarjetaEstado con mosaicos, vista previa y prueba de humo"
provides:
  - "public/js/panel/historial-ui.js: Historial, FiltrosHistorial, TablaHistorial, DetalleEjecucion, Paginacion y clave (6,409 bytes)"
  - "public/js/panel/resumen-ui.js: MosaicosClave, ResumenHoy y Pie (1,827 bytes)"
  - "public/js/panel/app.js conectado: historial con filtro, día y página en memoria, fila desplegada, CSV, salud, cambio de día y descarte de respuestas viejas por lectura (9,465 bytes)"
  - "Vista previa y prueba de humo con 14 escenarios (historial-abierto, historial-semana, historial-falla y sin-info nuevos)"
  - "Límite de peso de la página movido de 80 KB a 90 KB con la autorización de Yahir (JS propio de 25-11 ≤ 49,600; página con todos los topes ≤ 81,647)"
affects: [25-12, 25-13]

tech-stack:
  added: []
  patterns:
    - "Lectura secundaria con número de petición por clave: la respuesta de una petición más vieja de la misma clave se descarta"
    - "Lectura que falla deja su dato en un valor falso y cada lugar pinta su texto de dato faltante (UI-SPEC «Fallas parciales»)"
    - "Claves de estado con el nombre de las props del componente (datos, detalle, exportando) y paso por spread del estado"

key-files:
  created:
    - public/js/panel/historial-ui.js
    - public/js/panel/resumen-ui.js
  modified:
    - public/js/panel/app.js
    - public/js/panel/panel.css
    - tests/helpers/panel-preview.js
    - tests/helpers/panel-smoke.js
    - .planning/phases/25-panel-de-ejecucion-con-historial-real-de-corridas/25-SPEC.md
    - .planning/phases/25-panel-de-ejecucion-con-historial-real-de-corridas/25-UI-SPEC.md
    - .planning/phases/25-panel-de-ejecucion-con-historial-real-de-corridas/25-11-PLAN.md
    - .planning/phases/25-panel-de-ejecucion-con-historial-real-de-corridas/25-12-PLAN.md
    - .planning/phases/25-panel-de-ejecucion-con-historial-real-de-corridas/25-13-PLAN.md

key-decisions:
  - "25-11: autorización de 90 KB aplicada: JS propio 49,519 contra 47,900 ya aplicado el orden de recorte; tope de JS de 25-11 a 49,600, página con todos los topes 81,647 y límite del SPEC a 90 KB (commit 5ecbc2f). La página medida pesa 79,632"
  - "25-11: cada lectura secundaria lleva un número de petición por clave y descarta la respuesta de una petición más vieja; la hora no sirve porque dos peticiones pueden salir en el mismo milisegundo"
  - "25-11: una lectura secundaria que falla deja su dato en falso y su lugar muestra el texto de dato faltante; las empresas conservan el último valor bueno (hacen falta para ocultar el id del portal)"
  - "25-11: el formato de Inicio y la etiqueta del despliegue dependen del día elegido (Hoy: HH:mm:ss; Ayer y 7 días: dd/mm HH:mm:ss y «del dd/mm a las…»)"
  - "25-11: un registro fallido sin paso con error (con o sin pasos) muestra «No corrió ningún paso: …», como la columna Detalle"

patterns-established:
  - "Arnés desechable de interacciones con Chrome sin ventana: el clic de descarga se intercepta en la página para no escribir archivos en la máquina"

requirements-completed: [REQ-25-06, REQ-25-09, REQ-25-10, REQ-25-12]

duration: 31min
completed: 2026-10-28
---

# Fase 25 Plan 11: historial, resumen de hoy, mosaicos y pie del panel — Resumen

**El panel queda completo: historial con chips, día en hora de México, páginas del servidor, fila desplegable con la misma barra de pasos y CSV del servidor; resumen de hoy, los cuatro mosaicos y el pie con los datos del servicio, todo colgado de la consulta de 3.5 s de 25-10 sin otro temporizador. La prueba de humo pasa en sus 14 escenarios y un arnés desechable comprueba 15 interacciones más. El JS propio mide 49,519 bytes: no cupo en el tope de 47,900 sin quitar nada, así que se aplicó la autorización de Yahir y el límite pasó a 90 KB; la página completa pesa 79,632 bytes.**

## Rendimiento

- **Duración:** ~31 min (18:27:46Z a 18:59Z).
- **Tareas:** 3 de 3, más el commit de documentación de la autorización de peso.
- **Archivos:** 2 creados y 4 modificados en el repo; 5 documentos de planeación modificados al aplicar la autorización.

## Pre-vuelo y chequeos manuales

- `SAGECONNECT_HOOKS_BYPASS=1` estaba puesta para la sesión con el OK de Yahir (`BYPASS=1` al arrancar); el agente no la tocó. Con ella los cinco hooks están apagados y sus chequeos se hicieron a mano.
- **Redacción, antes de CADA commit:** el script del scratchpad de 25-10 (fuera del repo), que lee al momento sus patrones de las fuentes sin escribirlos: el grep de HANDOFF.md §1, las 4 entradas de `PATTERNS` de `.claude/hooks/pre-commit-redaction.sh` y los 6 elementos de la línea de la regla de HANDOFF.md §2 (11 patrones), sobre el diff preparado completo, los nombres preparados y el mensaje, más caracteres invisibles en las líneas agregadas; con guardias de carpeta (centinela `gsd-spawn-toplevel`) y de rama. Antes del primer commit se volvió a probar en un repo desechable del scratchpad: pasó con contenido limpio y bloqueó una muestra del primer patrón del hook derivada de su propia expresión, un término de §2 en mayúsculas, un espacio duro y otra rama. Cada commit se encadenó con `&&` a `REDACCION-OK (11 patrones, …)`: `bdba43f`, `ab660ea`, `96f30b9`, `5ecbc2f` y el de este resumen.
- **Always-on:** ningún temporizador ni listener global nuevo. En `public/js/panel/` sigue habiendo un solo `setInterval` (el de 25-10). Los scripts nuevos de la vista previa son de la página de prueba (un `setTimeout` de una vez cada uno, en una línea que empieza con `<script>`); el servidor de la vista previa sigue sin temporizadores.
- **Destructivos:** sin `git stash`, `reset --hard`, `clean`, `checkout -- .`, `rebase`, `rm -rf` ni push. Solo se borraron los perfiles temporales de Chrome (`fs.rmSync` dentro de `os.tmpdir()`, 0 restos) y el CSV de `PaymentReconciliation` después de cada Jest completo.
- **Puertos:** solo servidores efímeros en 127.0.0.1 (prueba de humo y arnés), cerrados al terminar; al final `lsof` no muestra ningún `node` escuchando. El arnés intercepta el clic del enlace de descarga: no se escribió ningún CSV en la máquina (`~/Downloads` sin `historial-ejecuciones*`).
- No se tocaron `src/`, `public/js/vendor/`, el cascarón, `package.json`, los 7 módulos puros, `componentes.js`, `vista.js`, `iconos.js` ni `api.js` (`git diff --stat 4b4bc64 HEAD` sobre ellos, vacío). Sin dependencias nuevas. Los dos archivos sin seguimiento que ya estaban (`.gitkeep` de la fase y `node_modules`) no se tocaron.

## Línea base y comparación (regla 4)

| Momento | Hora (UTC) | Totales (suites / rojas / pruebas / rojo / verde / omitidas) | Salida |
|---|---|---|---|
| Antes del primer edit | 18:27:56Z-18:28:02Z | 66 / 6 / 1017 / 7 / 1009 / 1 | `MISMO-CONJUNTO` |
| Con el código final, antes de `96f30b9` | 18:55:23Z-18:55:29Z | 66 / 6 / 1017 / 7 / 1009 / 1 | `MISMO-CONJUNTO` |
| **Cierre** (árbol definitivo, después de `5ecbc2f`) | **18:58:09Z-18:58:15Z** | 66 / 6 / 1017 / 7 / 1009 / 1 | **`MISMO-CONJUNTO`** |

Sin re-corridas: no apareció ninguna diferencia, ni la de la cláusula estrecha ni la de D-25-01. `npx jest tests/panel tests/api/panel-assets.test.js` (18:55:22Z): 6 suites, 82 de 82 en verde; K-02 ya pide también `historial-ui.js` y `resumen-ui.js` porque lee la carpeta. El CSV de `PaymentReconciliation` apareció en las corridas completas y se borró.

## Prueba de humo

Rojo de la Tarea 1 (18:31:21Z-18:31:28Z, sin la mitad inferior): `listo`, `error`, `vacio` y los cuatro escenarios nuevos con `FALLA`, `7 de 14 escenarios pasan`, salida 1 → `ROJO-ESPERADO`. En `error` solo faltaba el `title` de la celda Detalle: el texto suelto ya salía en la franja, por eso la prueba revisa también el atributo.

Salida final (18:58:15Z-18:58:22Z, `node tests/helpers/panel-smoke.js`, salida 0):

```
PASA  listo (29 peticiones, todas a http://127.0.0.1:63867)
PASA  error (29 peticiones, todas a http://127.0.0.1:63879)
PASA  curso (29 peticiones, todas a http://127.0.0.1:63894)
PASA  importando (29 peticiones, todas a http://127.0.0.1:63906)
PASA  vacio (28 peticiones, todas a http://127.0.0.1:63920)
PASA  no-disponible (29 peticiones, todas a http://127.0.0.1:63932)
PASA  sin-conexion (28 peticiones, todas a http://127.0.0.1:63946)
PASA  clic (31 peticiones, todas a http://127.0.0.1:63959)
PASA  termina-ok (33 peticiones, todas a http://127.0.0.1:63971)
PASA  termina-error (33 peticiones, todas a http://127.0.0.1:63983)
PASA  historial-abierto (30 peticiones, todas a http://127.0.0.1:64000)
PASA  historial-semana (30 peticiones, todas a http://127.0.0.1:64012)
PASA  historial-falla (29 peticiones, todas a http://127.0.0.1:64026)
PASA  sin-info (29 peticiones, todas a http://127.0.0.1:64038)
14 de 14 escenarios pasan
```

Peticiones de `historial-abierto` (Resource Timing, todas con el prefijo del origen local): los 17 módulos (14 propios y 3 de la librería) y la hoja, `/api/operations/status`, `/api/system/info`, `/api/system/tenants`, `/api/schedule`, `/api/system/health`, `/api/schedule/history?from=2026-10-27T06:00:00.000Z&to=2026-10-28T06:00:00.000Z&page=1&pageSize=10`, `/api/schedule/history/summary?…`, `/api/schedule/history/4d9e0b71-…` (último registro de la tarjeta), `/favicon.ico`, `/api/schedule/history/4d9e0b71-…` (la fila abierta) y dos consultas de estado más.

Qué revisa la prueba además de W-01..W-07: los 7 encabezados como `<th scope="col">…</th>` (el texto «Pasos» suelto ya estaba en «Pasos de la ejecución»), 10 botones `sc-despliegue` en `listo`, el `title` de la celda Detalle en `error`, `27/10 11:15:00` en `historial-semana` (formato de «Últimos 7 días»), textos que ya no deben estar al final (`AUSENTES`: «Cargando historial…», «Cargando pasos…», «Sin actualizar todavía», «Sin datos», «Sin respuesta», y en `sin-info` la versión y el servidor), y en `historial-abierto` los textos dentro de `<td class="sc-detalle">` (operación completa, «duró», los 8 pasos, «Paso 2 de 8, Facturas: el portal no respondió en 30 s.» y «Mensaje del servicio: timeout of 30000ms exceeded») y que el botón abierto apunte con `aria-controls` a esa fila. `historial-abierto` usa los datos del escenario de error para que el id completo (`4d9e0b71-2c6a-4f1e-9b3d-5a7c8e1f0a22`) se distinga de sus 8 caracteres.

## Componentes y props (para 25-12)

`public/js/panel/historial-ui.js` (sin hooks; importa `html`, íconos, `BarraPasos` y funciones puras):

| Export | Props / firma | Notas |
|---|---|---|
| `clave` | `(compacto)` | `operationId + '\|' + finishedAt`; la usan la tabla y `app.js` |
| `Historial` | todas las de abajo | `section.sc-historial[aria-labelledby=sc-historial-h]` > cabecera (`h2#sc-historial-h` + `FiltrosHistorial`), `TablaHistorial` y `div.sc-tabla-pie` (`textoRango` + `Paginacion`) |
| `FiltrosHistorial` | `{ filtro, dia, etiquetas, exportando, onFiltro, onDia, onExportar }` | chips de `FILTROS` con `aria-pressed` (el activo no vuelve a pedir); `label.sc-dia` «Día» > `select.sc-select` con `onChange` y valores `hoy`/`ayer`/`semana`; «Exportar CSV» / «Exportando…» con `aria-disabled` y guarda propia mientras exporta |
| `TablaHistorial` | `{ filtro, dia, pagina, datos, cargando, recargando, fallo, operacion, derivadoEnCurso, abierta, varias, ahoraMs, proximaHora, onAbrir, onRecargar, … }` | `table[aria-labelledby][aria-busy]`; `tbody.sc-recargando` al recargar; fila fija `tr.sc-fila.sc-fila--curso` en la página 1 si `incluyeFilaEnCurso`; filas `tr.sc-fila` (y `--abierta`) con un solo `onClick` en el `tr` y `button.sc-despliegue[aria-expanded][aria-controls=sc-det-i][aria-label]` sin manejador; Detalle es la última celda y lleva `title`; estados en `td.sc-vacio[colspan=7]` |
| `DetalleEjecucion` | `{ fin, detalle, empresas, varias, ahoraMs, onRecargarDetalle }` | `detalle = { estado: 'cargando' \| 'listo' \| 'fallo', registros }`; elige el registro con `finishedAt == fin` (si no, el primero); `p.sc-detalle__linea`, `BarraPasos` de `deRegistro` (o «Esta ejecución no tiene el detalle de sus pasos.»), un `div.sc-detalle__error` por error y `span.sc-detalle__original` con «Mensaje del servicio: …» pasado por `ocultarIdsEmpresa` |
| `Paginacion` | `{ pagina, total, onPagina }` | nada con una página; anterior y siguiente con `IconoChevron` y `aria-disabled` en los extremos; números con `aria-label="Página n"` y `aria-current="page"` en la actual; «…» con `aria-hidden`. Botones con `key` estable: el foco se queda al paginar |

`public/js/panel/resumen-ui.js`: `MosaicosClave({ proxima, ultimaCorrecta, ultimoError, servicio, servicioOk })` (cuatro `div.sc-mosaico`; el de servicio con `span.sc-punto--verde|--rojo` dentro del valor), `ResumenHoy({ resumen, cargando, fallo })` (`section.sc-resumen` con `h2#sc-resumen-h.sc-oculto`; «0», «0», «0», «—» sin ejecuciones; «—» en las cuatro sin dato; `sc-cifra--error` solo si es mayor que 0) y `Pie({ info, horaServidor, compensacion, actualizado })` (`footer.sc-pie`; sin `info`, «Sin datos del servicio» en lugar de sus cuatro primeros; cada elemento se omite si falta su dato; «Hora del servidor» solo con la hora del servidor conocida; «Sin actualizar todavía» antes de la primera consulta buena).

## `app.js` (para 25-12)

- **Estado nuevo:** `filtro` (`'todas'`), `dia` (`'hoy'`), `pagina` (1), `datos` (página del historial; `false` si la última lectura falló), `hc` (petición del historial en vuelo), `abierta` (clave de la fila abierta), `detalle`, `exportando`, `salud`. Todo en memoria. Se pasan a `Historial` con `...${s}`; `fallo` se sobrescribe después del spread porque el `fallo` del estado es el de la consulta.
- **Ref:** `u` (número de la última petición por clave), `c` (registro compacto de la fila abierta, para «Volver a cargar los pasos») y `dia` (último día de México visto en un tick).
- **`leer(k, url, f = d => act({ [k]: d }))`:** cada lectura toma un número de `++r.q`; si al volver ya hay otra más nueva de la misma clave, descarta la respuesta. `f` recibe el dato o un valor falso si falló; `r.mal[k] = !d` deja la clave marcada para el reintento de 30 s. `L` suma `salud` y `datos` (historial) a `info`, `empresas`, `programa` y `resumen`.
- **Recargas:** primera respuesta y reconexión → `todas()`; fin observado → resumen, programa e historial; cambio de día de México en un tick bueno → historial y resumen con el rango nuevo (las etiquetas salen de `etiquetasDia(ahora)` en cada render); filtro, día o página → `ver(k)`: página 1 (salvo la página misma), cierra la fila y recarga.
- **Fila desplegada:** `verPasos(c)` abre la fila, pide `/api/schedule/history/:operationId` y solo aplica la respuesta si esa fila sigue siendo la última pedida; abrir la abierta la cierra.
- **CSV:** `pedirCsv(paramsRango({ filtro, rango }))`; bien → `descargar` sin aviso; mal → aviso de error «No se pudo exportar el CSV» con el mensaje del servidor en 503 o «No hubo respuesta del servidor. Inténtalo de nuevo en unos segundos.».
- **Render:** `TarjetaEstado` con `mosaicos` («Sin datos» si su fuente no ha respondido o falló); `ResumenHoy` e `Historial` dentro de `main`; `Pie` entre `main` y `Avisos`.

## Peso

| Archivo | Bytes |
|---|---|
| `public/js/panel/historial-ui.js` | 6,409 |
| `public/js/panel/resumen-ui.js` | 1,827 |
| `public/js/panel/app.js` | 9,465 (era 6,948: +2,517) |
| **Lo de este plan** | **10,753** (objetivo 6,500, no alcanzado) |
| JS propio (todos los `.js` de `public/js/panel/`) | 49,519 (tope original 47,900; **tope con la autorización: 49,600**) |
| `panel.css` | 12,932 (+38; tope 14,000) |
| `ejecucion.html` | 634 (tope 1,500) |

Recorrido del recorte (regla 8): primera versión 50,844 de JS propio → compactación sin quitar nada (helpers compartidos, `deRegistro` en vez de repetir su llamada, una sola función para armar filas, lectura genérica en `leer`, `ver` curry, `clave` compartida) 49,791 → sin comentarios (los 3 nuevos y los 3 de 25-10 en `app.js`) 49,496 → +23 por el arreglo de respuestas fuera de orden: 49,519. Ninguna constante de texto ahorraba bytes («Página » y «Volver a cargar » saldrían más caras como constante). El paso 2 (CSS) no aplica al tope de JS: `panel.css` solo creció 38 bytes y no tiene reglas duplicadas nuevas.

`test … -le 49600 … && echo DENTRO-DEL-TOPE` → `DENTRO-DEL-TOPE`. Comando de peso de la fase, tal como quedó en 25-11 y 25-12 (18:57:37Z, salida 0; el mismo comando con el umbral viejo de 80000 también salió con 0 a las 18:55:37Z: `TOTAL 79632 (menos de 80000)`):

```
634 public/ejecucion.html
12932 public/js/panel/panel.css
2398 public/js/panel/formatos.js
1387 public/js/panel/rangos.js
1852 public/js/panel/motivos.js
3103 public/js/panel/historial.js
3766 public/js/panel/pasos.js
5729 public/js/panel/estado.js
4174 public/js/panel/textos.js
248 public/js/panel/vista.js
1689 public/js/panel/iconos.js
1976 public/js/panel/api.js
5496 public/js/panel/componentes.js
9465 public/js/panel/app.js
6409 public/js/panel/historial-ui.js
1827 public/js/panel/resumen-ui.js
11693 public/js/vendor/preact.module.js
3647 public/js/vendor/hooks.module.js
1207 public/js/vendor/htm.module.js
HTML 634 CSS 12932 JS-PROPIO 49519 LIBRERIA 16547 TOTAL 79632 (menos de 90000)
```

## Reglas CSS agregadas

Una sola, en `panel.css` (Tarea 2, `ab660ea`): `.sc-vacio .sc-boton2{margin-top:12px}`, para separar «Volver a cargar el historial» del texto de falla en la fila a lo ancho (en la fila desplegada ya lo separa `.sc-detalle>*+*`). Todo lo demás usa el contrato de clases de 25-09 tal cual.

## Comprobaciones adicionales (arnés desechable fuera del repo)

`arnes-25-11.js` en el scratchpad de la sesión, con `crearVistaPrevia`, Chrome sin ventana y servidores efímeros en 127.0.0.1; el clic del enlace de descarga se intercepta en la página. Corrida final de los 15 casos (18:53Z y 18:54Z), todos `OK`:

| Caso | Resultado |
|---|---|
| (d) chip «Con error» | petición con `result=error&page=1&pageSize=10`, «1–2 de 2 · …», 2 filas, foco en el chip con `aria-pressed="true"` |
| (e) fila abierta y «Página 2» | la fila se cierra, «11–12 de 12 · …», foco en «Página 2» con `aria-current="page"`, «Página siguiente» con `aria-disabled="true"` |
| (f) una sola fila abierta | abrir la 1.ª y luego la 2.ª deja solo `sc-det-1`; la 2.ª otra vez la cierra |
| (g) detalle que falla | «No se pudieron cargar los pasos de esta ejecución.» + botón; al pulsarlo, la línea «Operación h11 · Botón · 27/10/2026 10:15:00 a 10:16:50 · duró 1 min 50 s» (2 peticiones) |
| (h) CSV bien | «Exportando…» con `aria-disabled="true"`; un segundo clic en ese estado no pide otra vez (1 petición, `from`/`to` de hoy); descarga `historial-ejecuciones_2026-10-27_todas.csv` desde `blob:` y el URL se revoca; sin aviso |
| (i) CSV con 503 | aviso de error en la zona `assertive` con «Licencia no válida» (mensaje del servidor); la petición lleva `result=error` y no lleva `page` |
| (j) CSV con 500 sin JSON | «No hubo respuesta del servidor. Inténtalo de nuevo en unos segundos.» |
| (k) respuestas fuera de orden | «Botón» lenta y «Automáticas» rápida: queda Automáticas (1–8 de 8). **Falló en la primera corrida** (ver desviación 2) |
| (l) fin observado | el historial se vuelve a pedir y la corrida nueva (`5e7a9c1b`, Botón, 1 min 40 s, 8 de 8) queda arriba; ya no hay fila en curso |
| (m) fila en curso y filtros | aparece con Todas y Automáticas, no con Botón ni Con error (1, 0, 1, 0) |
| (n) cambio de día de México | con la hora del servidor pasando de 27/10 23:59:58 a 28/10 00:00:03: «Hoy, 28/10», «Ayer, 27/10» y nuevas peticiones de historial y resumen con `from=2026-10-28T06:00:00.000Z` |
| (o) reintento del historial | falla la primera vez (fila de falla) y se recupera solo en el reintento de 30 s (2 peticiones, presupuesto virtual de 40 s) |
| (p) id de empresa y registro sin pasos | «Mensaje del servicio: Request failed with status code 500 — step=downloadCFDI tenant=COPDAT» (sin el id del portal); un registro fallido sin pasos dice «Esta ejecución no tiene el detalle de sus pasos.» y «No corrió ningún paso: Licencia inactiva.» sin barra |
| (q) día «Ayer» | 8 filas en `dd/mm HH:mm:ss`, el registro viejo `y04` con Origen «—» y Pasos «—», su detalle sin pasos y la etiqueta «Pasos de la ejecución del 26/10 a las 06:30:00» |
| (r) fila abierta tras el fin observado | se queda abierta aunque bajó un lugar (`sc-det-1`) y sus pasos no se vuelven a pedir |

En la primera corrida, (f) e (i) marcaron falla por un error del arnés (el texto buscado aparecía dentro del propio script inyectado); el arnés revisa ahora el DOM sin los `<script>` y los dos pasan sin cambios en el panel.

## Criterios de aceptación medidos

| Criterio | Esperado | Medido |
|---|---|---|
| Tarea 1: humo sin la mitad inferior | sale con 1, lista 14 escenarios | 7 de 14, `ROJO-ESPERADO` |
| `grep -c "historial-abierto\|…\|sin-info"` en la prueba | ≥ 4 | 10 |
| `innerhtml` / temporizadores fuera de `<script>` en la vista previa | 0 / 0 | 0 / 0 |
| Tarea 2: sintaxis y grep de `innerHTML`, `dangerouslySetInnerHTML`, `setTimeout`, `setInterval`, `localStorage` | vacío | vacío (también sobre la versión final) |
| `aria-pressed` / `aria-expanded` / `aria-current` / `BarraPasos` en `historial-ui.js` | ≥ 1 cada uno | 1 / 1 / 1 / 2 |
| Artefactos `export function Historial(` / `export function ResumenHoy(` | presentes | 1 / 1 |
| Enlaces `paramsHistorial(` y `pedirCsv(` en `app.js` | presentes | 1 / 1 |
| Tarea 3: prueba de humo | 14 PASA, salida 0 | 14 PASA, salida 0 |
| `setInterval(` fuera de comentarios en `app.js` | 1 | 1 |
| `setTimeout` o `localStorage.setItem` en `public/js/panel/*.js` | ninguno | ninguno |
| `innerhtml` en el cascarón y `public/js/panel/*` | ninguno | ninguno |
| Topes duros y comando de peso | `DENTRO-DEL-TOPE` y salida 0 | `DENTRO-DEL-TOPE` con el tope de 49,600 de la autorización (con 47,900 no); comando de peso con salida 0 (79,632) |
| `npx jest tests/panel tests/api/panel-assets.test.js` | verde | 82 de 82 |
| Comparación de la regla 4 | `MISMO-CONJUNTO` | `MISMO-CONJUNTO` (tres veces) |

## Commits

1. **Tarea 1, escenarios y textos esperados (en rojo):** `bdba43f` (`test(25-11)`)
2. **Tarea 2, componentes:** `ab660ea` (`feat(25-11)`)
3. **Tarea 3, `app.js` conectado y recorte de los dos componentes:** `96f30b9` (`feat(25-11)`)
4. **Autorización de peso:** `5ecbc2f` (`docs(25-11)`)

Los tres commits de código van sin `Co-Authored-By` ni trailer de Notion; el de documentación lleva `Co-Authored-By` (verificado con `git log`).

## Desviaciones del plan

### Autorización de Yahir aplicada (regla 8)

**1. [Regla 8 - Autorización de 90 KB] El JS propio no cupo en 47,900**
- **Encontrado en:** Tarea 3, con la prueba de humo ya en verde.
- **Problema:** 50,844 bytes de JS propio en la primera versión; 49,519 después del orden de recorte (ver «Peso»). Lo que faltaba (1,619 bytes) no salía sin quitar funciones, estados o textos del SPEC o de la UI-SPEC.
- **Autorización citada:** Yahir, 2026-10-28, checkpoint de 25-08, respuesta textual «Reasignar y permitir 90 KB (Recomendado)».
- **Qué se hizo:** (a) tope de JS propio de 25-11 de 47,900 a 49,600 (lo medido, redondeado a la centena); página con todos los topes 16,547 + 1,500 + 14,000 + 49,600 = 81,647, debajo de 90,000. (b) Commit `docs(25-11)` aparte (`5ecbc2f`): 80 KB → 90 KB en 25-SPEC.md («Ligera» y su casilla) y en 25-UI-SPEC.md restricción 5 (encabezado, margen de 17,453 y una línea fechada nueva; la nota de 25-08 dice ahora «en ese checkpoint … no cambió»); umbral del comando de peso de 80000 a 90000 en sus cuatro apariciones y cada mención del límite en 25-11, 25-12 y 25-13, citando la autorización; tabla y cuentas de 25-11 y 25-12 con los topes nuevos. El texto de la autorización no se tocó. (c) Esta desviación, con la salida del comando de peso en «Peso».
- **Precisiones al aplicarla:** se actualizó también A-19 de la UI-SPEC («Presupuesto contado como 90,000 bytes…»), para no dejar 80,000 junto a un presupuesto de 90,000; en 25-12 la regla dice ahora que el límite «en este plan no se mueve» (25-12 no lleva la autorización). Quedan sin tocar, a propósito, la tabla de claridad del SPEC (registro de la entrevista) y las menciones en planes y resúmenes de 25-04 a 25-10 (historia).
- **Nota:** la página medida (79,632) sigue debajo de 80,000. El límite se movió porque el tope de JS tuvo que subir y, con él, la suma de topes pasa de 80,000; así lo manda el texto de la autorización. A 25-12 le quedan 368 bytes hasta 80,000 y 10,368 hasta 90,000 con la medida actual.
- **Archivos:** 25-SPEC.md, 25-UI-SPEC.md, 25-11-PLAN.md, 25-12-PLAN.md, 25-13-PLAN.md.
- **Commit:** `5ecbc2f`.

### Problemas corregidos sobre la marcha

**2. [Regla 1 - Bug] Respuestas fuera de orden en las lecturas secundarias**
- **Encontrado en:** Tarea 3, caso (k) del arnés.
- **Problema:** la primera versión descartaba las respuestas viejas comparando la hora de inicio de la lectura; dos peticiones de la misma clave que salen en el mismo milisegundo (dos chips seguidos en una misma tarea) tenían la misma marca y ganaba la que llegara al final: la tabla quedaba con los datos de «Botón» (4 filas) y el chip «Automáticas» marcado.
- **Solución:** número de petición por clave (`r.u[k] = ++r.q`); la marca de tiempo sigue solo para el reintento de 30 s. (k) pasa y los demás casos siguen igual.
- **Archivo:** `public/js/panel/app.js`. **Commit:** `96f30b9`.

**3. [Regla 1 - Bug] `title=""` en todas las celdas**
- **Encontrado en:** Tarea 3, revisión a mano del DOM de `listo`.
- **Problema:** con `title=${null}` Preact pone la propiedad del DOM en cadena vacía, y las 6 celdas sin título salían con `title=""`.
- **Solución:** solo la celda Detalle lleva `title`.
- **Archivo:** `public/js/panel/historial-ui.js`. **Commit:** `96f30b9`.

**4. [Regla 8 - Orden de recorte] Comentarios de 25-10 quitados y componentes compactados en la Tarea 3**
- La Tarea 3 también modificó `historial-ui.js` y `resumen-ui.js` (compactación, el arreglo 3 y el export `clave`), que el plan pone en la Tarea 2. Los tres comentarios de 25-10 en `app.js` (mapa de operaciones, reintento de 30 s y el intervalo único) se quitaron por el paso 1 del orden de recorte; lo que decían está en el cuerpo de `96f30b9` y en 25-10-SUMMARY.md.

### Decisiones de detalle que el plan dejaba abiertas

1. **Fallas parciales:** una lectura que falla deja su dato en falso y cada lugar pinta su texto de dato faltante (UI-SPEC «Fallas parciales»): pie «Sin datos del servicio» y barra sin insignia ni servidor; «Sin datos» en próxima, última correcta y último error; «—» en el resumen; «Sin respuesta» en rojo en el servicio. Antes, 25-10 conservaba el último valor. Las empresas sí conservan el último valor bueno, porque hacen falta para ocultar el id del portal. Con el programa caído, el subtítulo dice «según su programación».
2. **Carga inicial de los mosaicos:** mientras su fuente no responde por primera vez (milisegundos) dicen «Sin datos»; el del servicio, «Sin respuesta» en rojo, porque la UI-SPEC solo le da dos estados.
3. **Formato por día elegido:** Inicio en `HH:mm:ss` con «Hoy» y `dd/mm HH:mm:ss` con «Ayer» y «Últimos 7 días», también para las filas de hoy en la vista de 7 días; el `aria-label` del despliegue sigue la misma regla («del dd/mm a las …»).
4. **Fila en curso:** Pasos = «{correctos} de {total}» de la operación en curso; con la fila fija presente no se pinta el vacío.
5. **Registro fallido sin paso con error** (con pasos vacíos o sin pasos): «No corrió ningún paso: {motivo}.», como la columna Detalle. «Mensaje del servicio» solo si el original no está vacío y difiere del motivo largo.
6. **Pie:** cada elemento se omite si su dato falta (versión nula, sin servidor, entorno desconocido, sin bases) en lugar de pintar «undefined»; «Hora del servidor» solo con la hora del servidor conocida.
7. **CSV:** la guarda contra el doble clic es la del botón (como `BotonEjecutar`); (h) comprueba que un clic durante «Exportando…» no pide otra vez.
8. **Fila abierta tras recargar:** se queda abierta por clave y sus pasos no se vuelven a pedir (r).
9. **Petición de más:** al abrir la fila del último registro, sus pasos se piden otra vez aunque la tarjeta ya los tiene (una petición; sin caché, a propósito, para no acoplar la tabla con la tarjeta).

**Total:** 1 autorización aplicada, 2 errores corregidos, 1 nota de alcance y 9 decisiones de detalle. Sin cambios a los módulos puros ni a `componentes.js`, y sin decisiones de Yahir pendientes.

## Amenazas

- **T-25-45:** grep de `innerHTML` y `dangerouslySetInnerHTML` vacío en el cascarón y en `public/js/panel/*`; la prueba de humo y el arnés pintan mensajes reales del servidor (motivos, «Mensaje del servicio», «Licencia no válida») como nodos de texto.
- **T-25-46:** (p) del arnés: el id de empresa que trae el mensaje original sale como `COPDAT`; la prueba de humo revisa en todo el DOM que el id del conjunto fijo no aparezca, en los 14 escenarios.
- **T-25-47:** el historial solo se pide al cargar, al reconectar, al observar un fin, al cambiar filtro, día o página y al cambiar el día de México; una lectura que falla se reintenta como máximo cada 30 s (o) y una respuesta vieja se descarta (k). Páginas de 10.
- **T-25-48:** el nombre del CSV lo arma el servidor (`historial-ejecuciones_2026-10-27_todas.csv` en (h)) y el URL temporal se revoca al iniciar la descarga (`data-revocado="blob:"` en (h)).

Sin superficie nueva fuera del modelo de amenazas.

## Stubs

Ninguno. `TarjetaEstado` ya recibe `mosaicos`.

## Hallazgos fuera de alcance

Ninguno nuevo. Siguen D-25-01 y D-25-02 de `deferred-items.md` y la nota de 25-10 para 25-12: Chrome sin ventana no baja de 500 px, así que la revisión a 320 px es a mano.

## Siguiente

- 25-12: revisión del panel completo contra la UI-SPEC (320 px, foco, lector de pantalla, cierre de los avisos a los 6 s y que «No se pudo exportar el CSV» se quede hasta cerrarlo). Con la medida actual le quedan 81 bytes bajo el tope de JS de 49,600 y 10,368 bajo los 90,000 de la página; su regla 8 sigue con «detenerse y reportar».
- 25-13: prueba en zcl-rds-test.

---
*Fase: 25-panel-de-ejecucion-con-historial-real-de-corridas*
*Completado: 2026-10-28*

## Self-Check: PASSED

- FOUND: public/js/panel/historial-ui.js, public/js/panel/resumen-ui.js, public/js/panel/app.js, public/js/panel/panel.css, tests/helpers/panel-preview.js, tests/helpers/panel-smoke.js y este resumen
- FOUND: bdba43f, ab660ea, 96f30b9, 5ecbc2f (rama feat/panel-ejecucion)
- Pesos coinciden con la tabla: 6,409 + 1,827 + 9,465; JS propio 49,519
