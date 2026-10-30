---
phase: 25-panel-de-ejecucion-con-historial-real-de-corridas
plan: 19
subsystem: ui
tags: [panel, historial, paginacion, cambio-de-dia, foco, accesibilidad, wr-53, wr-57, jest, humo]

requires:
  - phase: 25-18
    provides: "arnés de humo con FLUJO y SCRIPTS_ESCENARIO (22 escenarios) y app.js con leerUltimo"
  - phase: 25-17
    provides: "pide con conTope (tope por tipo) y el tick único de 3.5 s"
provides:
  - "historial.js: paginaValida(pagina, total, pageSize = 10), pura"
  - "app.js: el cambio de día de México vuelve a la página 1 y cierra la fila abierta; una página vacía con total > 0 pide la última página válida"
  - "historial-ui.js: filas y detalle en un solo arreglo plano con clave (flatMap) y paginación visible con la página actual mayor que 1"
  - "prueba de humo: escenarios medianoche, pagina-vacia y foco-fila (25 en total)"
affects: [25-13]

tech-stack:
  added: []
  patterns:
    - "Lista de Preact con una fila opcional de detalle: un solo arreglo plano con clave (flatMap que devuelve [fila] o [fila, detalle]), nunca un arreglo por fila"
    - "Re-pedir desde el callback de leer sin devolver la promesa nueva: la marca de falla la pone la lectura más nueva"

key-files:
  created: []
  modified:
    - public/js/panel/historial.js
    - public/js/panel/historial-ui.js
    - public/js/panel/app.js
    - tests/panel/motivos-historial.test.js
    - tests/helpers/panel-preview.js
    - tests/helpers/panel-smoke.js
    - .planning/phases/25-panel-de-ejecucion-con-historial-real-de-corridas/25-UI-SPEC.md

key-decisions:
  - "25-19: el cambio de día de México vuelve a la página 1 y cierra la fila abierta, como uno hecho por el usuario; al reconectar no se reinicia la página (con el tope de 3 s un S5 breve es posible) y la red de la página válida cubre ese caso"
  - "25-19: una página vacía con total > 0 pide la última página válida (paginaValida, pura, en historial.js); solo se re-pide una página estrictamente menor, y el callback no devuelve la promesa de la nueva petición para que leer no marque como buena una lectura que falló"
  - "25-19: filas y detalle del historial en un solo arreglo plano con clave y sin huecos (flatMap): Preact las empareja por clave y el foco sobrevive a la recarga con una ejecución nueva arriba"
  - "25-19: JS propio 53,964 (tope 54,100; página 84,077): +673 sobre el inicio contra un objetivo de +350, con los comentarios nuevos ya acortados; ningún tope falló"

patterns-established:
  - "Escenario de humo cuyo reloj cruza la medianoche por el contador de consultas de estado (medianoche), sin temporizadores en el servidor de la vista previa"

requirements-completed: [REQ-25-10, REQ-25-12]

duration: 17min
completed: 2026-10-30
---

# Fase 25 Plan 19: página 1 al cambiar el día, última página válida y filas del historial con clave estable (WR-53, WR-57) — Resumen

**El historial ya no afirma «No hay ejecuciones hoy» por una página que dejó de existir: a la medianoche vuelve a la página 1 y cierra la fila abierta, como un cambio de día hecho por el usuario, y si una página llega vacía con total mayor que 0 (por ejemplo, tras un reinicio que dejó el historial más corto) pide la última que sí existe (WR-53). Las filas y su detalle van en un solo arreglo plano con clave, así que al recargar con una ejecución nueva arriba el botón de despliegue enfocado conserva su nodo y el foco (WR-57).**

## Rendimiento

- **Duración:** 17 min 08 s de reloj (17:08:04Z a 17:25:12Z), con la Mac despierta: ninguna corrida completa tuvo un reposo encimado.
- **Tareas:** 3 de 3
- **Archivos:** 7 modificados, ninguno creado
- **SHA de partida** (`git rev-parse HEAD` antes del primer edit, solo como registro): `2fc9b2f02e384fb606f51713704b09ff947c3f64`

## Pre-vuelo de hooks (regla 3)

`[ "${SAGECONNECT_HOOKS_BYPASS:-0}" = "1" ] && echo BYPASS-ACTIVO || echo BYPASS-AUSENTE` imprimió **`BYPASS-ACTIVO`** (17:08:04Z y otra vez a las 17:10:41Z). La variable la puso Yahir para la sesión: el agente no la puso ni la quitó, y no tocó `.claude/settings.json`. Con los cinco hooks apagados, sus chequeos se hicieron a mano:

- **Redacción (regla 6):** un script del scratchpad de la sesión, fuera del repo, lee los patrones de sus fuentes al correr: el patrón del comando de HANDOFF.md §1, las 4 entradas del arreglo `PATTERNS` de `.claude/hooks/pre-commit-redaction.sh` y los 6 términos citados en la línea de la regla de HANDOFF.md §2 (imprime «patrones: 1 + 4 + 6»). Busca sin distinguir mayúsculas en el diff preparado completo, en `git diff --cached --name-only` y en el mensaje del commit, y solo sale con 0 si todo da 0. Antes del primer commit se comprobó que detecta: un mensaje de control armado en el momento con el primer término de la regla de §2 dio salida 1 (`REDACCION-BLOQUEADA`) y un texto limpio dio `REDACCION-OK`. Cada commit va encadenado con `&&` a la salida propia del chequeo, sin `tail` ni `head` de por medio. Los patrones no se copian aquí.
- **Siempre encendido (regla 7):** ver los conteos de la Tarea 2.
- **Sin archivos críticos (regla 8):** `git show --format= --name-only HEAD -- src/ | grep -c .` dio **0** después de cada uno de los tres commits.
- **Destructivos:** sin `git stash`, `reset --hard`, `rebase`, `clean`, `checkout -- .`, `rm -rf` ni push. Lo único que se borró fue el CSV de la regla 4 (`rm` de ese archivo y `rmdir` de sus dos carpetas vacías, después de cada corrida completa). `git add` siempre con rutas explícitas; `.gitkeep` y `node_modules` sin preparar se dejaron como estaban. La vista previa de Yahir (127.0.0.1:4555–4580) no se tocó: la prueba de humo usa puertos efímeros en 127.0.0.1.

## Línea base y comparaciones (regla 4 y decisiones 1 a 3 del orquestador)

El comando de comparación es el de la regla 4, literal: el script del scratchpad lo extrae del plan con `sed` en cada corrida y `diff` confirma que es idéntico byte a byte al que ejecuta («comando: idéntico al del plan»); es el mismo de 25-18. El script además imprime los totales del JSON, guarda una copia, registra los eventos de reposo de `pmset -g log` dentro de la ventana y borra el CSV. Todas las corridas completas fueron con `caffeinate -i`.

| Momento | Hora (UTC) | Suites / rojas · pruebas / rojas / verdes / saltadas | Reposos en la ventana | Salida |
|---|---|---|---|---|
| Antes del primer edit | 17:10:46Z–17:10:52Z | 68 / 6 · 1058 / 7 / 1050 / 1 | 0 | **`MISMO-CONJUNTO`** |
| Tarea 2, antes de su commit | 17:22:00Z–17:22:06Z | 68 / 6 · 1059 / 7 / 1051 / 1 | 0 | **`MISMO-CONJUNTO`** |
| Al cerrar, después de la Tarea 3 | 17:23:37Z–17:23:43Z | 68 / 7 · 1059 / 8 / 1050 / 1 | 0 | un rojo de más (D-25-01, inciso b) |
| `npx jest tests/api/panel-assets.test.js`, sola | 17:24:27Z–17:24:28Z | 1 / 0 · 7 / 0 / 7 / 0 | — | 7 de 7 |
| Al cerrar, reintento (único) | 17:24:32Z–17:24:38Z | 68 / 6 · 1059 / 7 / 1051 / 1 | 0 | **`MISMO-CONJUNTO`** |

**El rojo de más de la comparación de cierre y su evidencia.** El `diff` imprimió una sola línea de más: `api/panel-assets.test.js :: Archivos del panel y cascarón K-01: /js/vendor/hooks.module.js sale como JavaScript`. El mensaje real, leído del JSON de esa corrida: `expect(received).toBe(expected)`, `Expected: 200`, `Received: 501` (línea 46 de la prueba). Es el inciso (b) de la regla 4 y la decisión 1 del orquestador:

- `panel-assets.test.js` es una de las 11 suites que D-25-01 lista (levantan la app con `request(app)`, sin host).
- Un 501 es imposible para esa ruta: `/js/vendor/…` lo sirve `express.static`, que no produce ese estado. Las otras seis pruebas de la suite pasaron en esa misma corrida, K-02 incluida (la que pide los archivos de `public/js/panel/` que este plan sí cambió).
- La prueba falló al pedir un archivo de la librería, que este plan no tocó: `git diff --quiet -- public/js/vendor/` sin diferencias y `vendor-integridad` 3 de 3. Este plan tampoco modifica la suite: no está en `files_modified`.
- No fue por tiempo (4 ms) ni hubo reposo en la ventana: la decisión 2 no aplica.
- A las 17:24:19Z, `lsof -nP -iTCP -sTCP:LISTEN` mostraba el servicio local de periféricos que describe D-25-01 escuchando en tres puertos del rango efímero de 127.0.0.1 (49349, 49354 y 49378).

Como manda la regla, se corrió la suite sola (7 de 7) y después la comparación completa una sola vez más: `MISMO-CONJUNTO`. Así que se siguió.

1059 − 1058 = 1 prueba nueva: H-07. No apareció la otra inestabilidad conocida (la línea (h) de `schedule-trigger-import`) ni la de `log-generator`.

## Tarea 1: pruebas en rojo (`29cd60e`)

- **Jest:** H-07 se agregó al final del `describe('historial.js')` de `tests/panel/motivos-historial.test.js`, con los ocho casos de `<behavior>`. Solo se agregaron líneas.
- **Vista previa** (`tests/helpers/panel-preview.js`): tres escenarios nuevos en `ESCENARIOS`.
  - `medianoche`: el conjunto fijo más las 13 automáticas correctas de la tarde (`tardeDeHoy()`: una por hora de 12:15 a 23:15 de México y otra a las 23:45, de 60 s; ids con los 8 primeros caracteres distintos), o sea 25 de hoy y 3 páginas. El reloj es `MEDIANOCHE − 10 s` (27/10 23:59:50 de México) mientras el contador de consultas de estado es menor que 3, y `MEDIANOCHE + 10 s` (28/10 00:00:10) desde la tercera, más lo transcurrido en los dos casos. En la consulta 3 entra la automática de las 00:00:01 del 28/10 (8 s de duración, así que ya terminó cuando el reloj dice 00:00:10). Entra en ese momento y no desde el arranque, para que el último registro antes de la medianoche no sea uno del futuro.
  - `pagina-vacia`: los mismos 25 de hoy con el reloj normal. La consulta de estado 2 responde 500 en texto plano, igual que `reinicio`, y en la 3 el servidor quita las 13 de la tarde del arreglo (un reinicio que dejó el historial más corto).
  - `foco-fila`: los datos y el flujo de `termina-ok` (mapa `FLUJO`).
  - Dos scripts nuevos, cada uno una constante de una sola línea que empieza con `<script>`: `SCRIPT_PAGINA_3` (a 1,000 ms, `click()` en `.sc-pag[aria-label="Página 3"]`, para `medianoche` y `pagina-vacia`) y `SCRIPT_FOCO_FILA` (a 1,000 ms enfoca el segundo `.sc-despliegue` y lo guarda; a 8,500 ms agrega `<pre id="__sonda">` con `'foco-mismo-' + (document.activeElement === guardado)`, armado por concatenación).
  - El servidor sigue sin temporizadores: el reloj y los datos cambian por el contador `consultas`. Se actualizó la cabecera (incluida la nota del reloj, que en `medianoche` ya no vive siempre en el mismo día).
- **Prueba de humo** (`tests/helpers/panel-smoke.js`): los esperados y ausentes de `<behavior>`, sin opciones nuevas y sin `PRESUPUESTO` propio: los 9 s alcanzan, porque el cambio de día y la reconexión ocurren en el tercer tick, a los 7 s. Se actualizó la cabecera.

Prueba de humo en rojo (17:17:00Z–17:17:14Z; `caffeinate -i node tests/helpers/panel-smoke.js --guardar-dom <scratchpad>`; salida 1):

```
PASA  listo · error · curso · importando · vacio · no-disponible · sin-conexion · clic · termina-ok
PASA  termina-error · historial-abierto · historial-semana · historial-falla · sin-info · colgado
PASA  oculta · antes-de-salir · disparo-colgado · detalle-lento · reinicio · detalle-falla · resumen-falla
FALLA medianoche: todavía dice «21–1 de 1»; todavía dice «No hay ejecuciones hoy»
FALLA pagina-vacia: falta «11–12 de 12 · El historial guarda los últimos 7 días.»; todavía dice «21–12 de 12»; todavía dice «No hay ejecuciones hoy»
FALLA foco-fila: falta «foco-mismo-true»
22 de 25 escenarios pasan
```

(Cada PASA con todas sus peticiones al origen local de su corrida.) El DOM guardado de cada rojo es el defecto de la revisión:

- (a) `medianoche`: «Hoy, 28/10», el pie «21–1 de 1 · El historial guarda los últimos 7 días.», ninguna fila, la celda «No hay ejecuciones hoy — La primera automática de hoy corre a las 00:00. …» y sin paginación.
- (b) `pagina-vacia`: el pie «21–12 de 12 · …», ninguna fila, «No hay ejecuciones hoy» y la paginación de 2 páginas.
- (c) `foco-fila`: la sonda dice `foco-mismo-false`, con la ejecución nueva (`5e7a9c1b`) arriba y «1–10 de 13».

Jest en rojo (17:17:35Z–17:17:36Z; `caffeinate -i npx jest tests/panel`): `Tests: 1 failed, 90 passed, 91 total`. Falla exactamente H-07, con `TypeError: h.paginaValida is not a function`. Las otras cinco suites de `tests/panel` quedaron en verde.

Verificación automática del plan, literal (17:17:42Z–17:17:57Z, en `bash -c` y con `caffeinate -i`): imprimió **`HUMO-ROJO-ESPERADO`** y **`JEST-ROJO-ESPERADO`**.

| Criterio | Salida |
|---|---|
| Temporizadores en líneas de código de `panel-preview.js` fuera de un `<script>` | **0** (los 11 temporizadores del archivo están en sus 11 constantes de una línea) |
| `innerhtml` en líneas de código de `panel-preview.js` | **0** |
| Líneas quitadas de `motivos-historial.test.js` en los commits del plan | **0** |
| `git show --format= --name-only HEAD -- public/ src/ \| grep -c .` | **0** |

## Tarea 2: implementación (`4cf6fbb`)

- **`public/js/panel/historial.js`:** `export const paginaValida = (pagina, total, pageSize = 10)`, que acota `pagina | 0` entre 1 y `totalPaginas(total, pageSize) || 1`. Cumple exactamente el contrato de H-07. Es pura: sin DOM, sin estado de módulo y sin temporizadores. `totalPaginas` devuelve 0 o un entero positivo, así que `|| 1` es lo mismo que `Math.max(1, …)` con menos bytes.
- **`public/js/panel/app.js`:**
  - Cambio de día de México en el tick: `act({ pagina: 1, abierta: null })` y `L.datos({ ...r.s, pagina: 1 })`, además del resumen. Es el arreglo que propuso la revisión: lo mismo que hace un cambio de día del usuario.
  - Callback de `L.datos`: `g = d?.total > 0 && !d.executions?.length && paginaValida(p.pagina, d.total)`. Si `g && g < p.pagina`, pone `pagina: g` y `abierta: null` y pide `L.datos({ ...p, pagina: g })`, sin pintar la página vacía. Si no, `act({ datos: d || !1, hc: !1 })`, como antes. `p` es el argumento con que se llamó `L.datos`, no `r.s.pagina` al volver.
- **`public/js/panel/historial-ui.js`:**
  - `TablaHistorial`: `f.flatMap((c, i) => …)`, que devuelve `[fila]` o `[fila, detalle]`, sin entradas falsas. Mismas claves (`clave(c)` y `clave(c) + '+'`), mismos ids (`sc-det-i`) y el mismo contenido.
  - `Paginacion`: `(n > 1 || g > 1) && html…`, con los mismos botones y etiquetas.

Verificación automática de la tarea (17:21:17Z–17:21:32Z, literal, en `bash -c` y con `caffeinate -i`): el bucle de sintaxis no imprimió nada. `npx jest tests/panel tests/api/panel-assets.test.js` dio **7 suites en verde, 98 de 98**: 91 de `tests/panel` y 7 de `panel-assets`. La prueba de humo salió con 0:

```
PASA  listo (30)            PASA  historial-abierto (31)   PASA  reinicio (40)
PASA  error (30)            PASA  historial-semana (31)    PASA  detalle-falla (35)
PASA  curso (30)            PASA  historial-falla (30)     PASA  resumen-falla (29)
PASA  importando (30)       PASA  sin-info (30)            PASA  medianoche (34)
PASA  vacio (29)            PASA  colgado (28)             PASA  pagina-vacia (39)
PASA  no-disponible (29)    PASA  oculta (29)              PASA  foco-fila (34)
PASA  sin-conexion (30)     PASA  antes-de-salir (30)
PASA  clic (32)             PASA  disparo-colgado (30)
PASA  termina-ok (34)       PASA  detalle-lento (34)
PASA  termina-error (34)
25 de 25 escenarios pasan
```

(Corrida de 17:20:52Z–17:21:06Z con `--guardar-dom`; la de la verificación literal dio el mismo 25 de 25.) El DOM verde:

- `medianoche`: «Hoy, 28/10», el pie «1–1 de 1 · El historial guarda los últimos 7 días.» y una sola fila, la automática de las 00:00:01 (`0c2e4a6b`, 8 s, correcta). Sin paginación, que es lo correcto para una página de una.
- `pagina-vacia`: el pie «11–12 de 12 · …» con las filas h02 y h01 y la paginación de 2. Son 39 peticiones, una más que sin la red: la de la página válida.
- `foco-fila`: la sonda dice `foco-mismo-true`, con la misma tabla que en el rojo (la ejecución nueva arriba, «1–10 de 13»).
- Los otros 22 quedaron igual; entre ellos `historial-abierto`, que revisa la fila de detalle (ahora segundo elemento de `[fila, detalle]`) y que su `aria-controls` apunte a ella.

### Conteos de la regla 7 y demás criterios

| Criterio | Al planear | Salida |
|---|---|---|
| `flatMap` en código de `historial-ui.js` (≥ 1) | 0 | **1** |
| `f.map((c, i)` en código de `historial-ui.js` (= 0) | 1 | **0** |
| `paginaValida` en código de `app.js` (≥ 1) | — | **2** (la importación y el callback) |
| `setInterval(` en código de `app.js` | — | **1** |
| Archivos de `public/js/panel/` con `setTimeout` o `localStorage.setItem` en código | — | **ninguno** |
| `innerhtml` en `public/ejecucion.html` y `public/js/panel/*` | — | **ninguno** |
| `AbortController` fuera de `ciclo.js` (control extra de 25-17) | — | **ninguno** |
| Comentarios nuevos al final de una línea de código | — | **0** |
| Topes de la regla 10 | — | **`DENTRO-DEL-TOPE`** |
| `npx jest tests/panel/vendor-integridad.test.js` (entre 17:21:32Z y 17:22:00Z) | — | **3 de 3**; `public/js/vendor/` sin diferencias |
| `git log --format= --name-only … --grep … -- src/ \| grep -c .` | — | **0** |
| Línea `CABLEADO-OK` de 25-17 (control extra) | — | **`CABLEADO-OK`** |
| Comparación | — | **`MISMO-CONJUNTO`** |

Siempre encendido: no hay temporizadores, oyentes, colecciones de módulo ni peticiones fuera del camino de siempre. La petición de la página válida pasa por `L.datos`, `leer`, `pide` y `conTope` (tope de 10 s y cierre en el `finally`). Solo se re-pide una página estrictamente menor que la pedida, así que el ciclo termina; una respuesta con filas nunca re-pide.

### Peso (regla 10)

Comando de peso, idéntico al de 25-11, 25-12 y 25-18 (extraído del plan y comparado con `diff` en cada corrida), con salida 0:

```
EXTRA public/js/panel/ciclo.js
634 public/ejecucion.html
12932 public/js/panel/panel.css
2398 public/js/panel/formatos.js
1387 public/js/panel/rangos.js
1852 public/js/panel/motivos.js
3236 public/js/panel/historial.js
3766 public/js/panel/pasos.js
5729 public/js/panel/estado.js
4403 public/js/panel/textos.js
248 public/js/panel/vista.js
1689 public/js/panel/iconos.js
2043 public/js/panel/api.js
5496 public/js/panel/componentes.js
10848 public/js/panel/app.js
6510 public/js/panel/historial-ui.js
1827 public/js/panel/resumen-ui.js
2532 public/js/panel/ciclo.js
11693 public/js/vendor/preact.module.js
3647 public/js/vendor/hooks.module.js
1207 public/js/vendor/htm.module.js
HTML 634 CSS 12932 JS-PROPIO 53964 LIBRERIA 16547 TOTAL 84077 (menos de 90000)
```

| Medida | Al empezar (= cierre de 25-18) | Primer armado | Real | Tope duro |
|---|---|---|---|---|
| JS propio | 53,291 | 54,077 (+786) | **53,964** (+673; objetivo +350) | ≤ 54,100 (136 de margen) |
| `panel.css` | 12,932 | 12,932 | 12,932 (sin cambio) | ≤ 14,000 |
| `ejecucion.html` | 634 | 634 | 634 (sin cambio) | ≤ 1,500 |
| Página | 83,404 | 84,190 | **84,077** | < 90,000 |

Por archivo: `historial.js` 3,103 → 3,236 (+133, todo código), `app.js` 10,409 → 10,848 (+439: 279 de código y 160 de dos comentarios) y `historial-ui.js` 6,409 → 6,510 (+101: 24 de código y 77 de un comentario). En total, +436 de código y 237 de los tres comentarios nuevos, uno por línea y con la etiqueta de su hallazgo.

## Tarea 3: UI-SPEC (`ac709b2`)

Dos enmiendas puntuales en `25-UI-SPEC.md`, cada una con «(cierre de huecos 25-19, WR-5x de 25-REVIEW.md)»:

- «Historial, detalle y CSV», viñeta «Cambio de día»: el historial vuelve a la página 1 y cierra la fila abierta, como un cambio de día hecho por el usuario (WR-53). Viñeta nueva, «Página que dejó de existir»: si una página llega vacía con total mayor que 0 (el total bajó, por ejemplo tras un reinicio), no se pinta: se pide la última página que sí existe. Al reconectar no se reinicia la página, y la paginación se dibuja también cuando la página actual es mayor que 1, aunque el total quepa en una (WR-53).
- «Restricciones técnicas que condicionan la UI», punto 10: las filas del historial y su fila de detalle van en un solo arreglo plano con clave y sin huecos, no en un arreglo por fila (Preact empareja esos arreglos por posición y recrea las filas). Así las empareja por clave y el foco no se pierde al recargar (WR-57).

Las líneas que el plan citaba (593-601 y 861) se habían corrido dos lugares con las enmiendas de 25-18. El contenido era el mismo: las enmiendas se hicieron sobre las secciones por nombre.

| Criterio | Al planear | Salida |
|---|---|---|
| Verificación automática | — | **`UISPEC-OK`** |
| Líneas con `WR-53` / `WR-57` / «vuelve a la página 1» (≥ 1 cada una) | 0 / 0 / 0 | **2 / 1 / 1** |
| Archivos de los commits del plan (`git log --format= --name-only … --grep` \| `sort -u`), antes del commit de este resumen | — | exactamente los siete de `files_modified` (`diff` contra el frontmatter del plan: vacío) |
| Redacción de la regla 6 en los tres commits | — | `REDACCION-OK` en los tres |

## Todas las corridas de humo y de Jest

| Hora (UTC) | Comando | Resultado |
|---|---|---|
| 17:17:00Z–17:17:14Z | `caffeinate -i node tests/helpers/panel-smoke.js --guardar-dom <scratchpad>` | salida 1; 22 de 25 (rojo esperado en los 3 nuevos) |
| 17:17:35Z–17:17:36Z | `caffeinate -i npx jest tests/panel` | 1 rojo (H-07), 90 verdes, 91 |
| 17:17:42Z–17:17:57Z | verificación literal de la Tarea 1 | `HUMO-ROJO-ESPERADO`, `JEST-ROJO-ESPERADO` |
| 17:20:52Z–17:21:06Z | `caffeinate -i node tests/helpers/panel-smoke.js --guardar-dom <scratchpad>` | salida 0; 25 de 25 |
| 17:21:17Z–17:21:32Z | verificación literal de la Tarea 2 | sintaxis limpia, 98 de 98, 25 de 25, salida 0 |
| entre 17:21:32Z y 17:22:00Z | `caffeinate -i npx jest tests/panel/vendor-integridad.test.js` | 3 de 3 |
| 17:24:27Z–17:24:28Z | `caffeinate -i npx jest tests/api/panel-assets.test.js` (regla 4(b)) | 7 de 7 |

Ninguna corrida de humo tuvo un rojo por tiempo; la decisión 2 no se usó.

## Commits de las tareas

| Tarea | Commit | Tipo | Archivos | Co-Authored-By |
|---|---|---|---|---|
| 1 | `29cd60e` | `test(25-19)` | `tests/panel/motivos-historial.test.js`, `tests/helpers/panel-preview.js`, `tests/helpers/panel-smoke.js` | no |
| 2 | `4cf6fbb` | `fix(25-19)` | `public/js/panel/historial.js`, `historial-ui.js`, `app.js` | no |
| 3 | `ac709b2` | `docs(25-19)` | `25-UI-SPEC.md` | sí |

Sin trailer de Notion (regla 5). Ningún commit borró archivos. El cuerpo del `fix` explica el porqué, declara que no hay temporizadores ni oyentes nuevos y lista los llamadores revisados de `L.datos`, `paginaValida`, `Paginacion` y `TablaHistorial` (HANDOFF §8).

## Desviaciones del plan

En el comportamiento, ninguna: los criterios de las tres tareas salieron como los pide el plan. Hay tres notas.

1. **El crecimiento quedó por encima del objetivo, pero dentro del tope duro.** El primer armado de la Tarea 2 midió 54,077 de JS propio: 23 bytes bajo el tope de 54,100 y +786 sobre el inicio, con 342 bytes de comentarios. La regla 10 solo manda recortar cuando falla un tope o el comando de peso, y ninguno falló. Aun así, antes del commit se hizo lo primero del orden de recorte, solo sobre lo que agrega este plan: se acortaron sus tres comentarios (342 → 237 bytes) y `paginaValida` pasó de `Math.max(1, totalPaginas(…))` a `totalPaginas(…) || 1`, que da lo mismo. No se tocó ninguna función, estado ni texto del SPEC o de la UI-SPEC. El resultado: 53,964, +673, 323 sobre el objetivo y 136 de margen. Sin los tres comentarios el código crece +436; se conservan porque explican un porqué que no se ve en el código, sobre todo el de WR-57, para que nadie devuelva el `flatMap` a un arreglo por fila. Después del recorte se repitió la verificación completa de la tarea: 98 de 98 y 25 de 25.
2. **La comparación de cierre tuvo un rojo de D-25-01** (inciso b de la regla 4): se corrió la suite sola y una comparación completa más, que dio `MISMO-CONJUNTO`. La evidencia completa está en «Línea base y comparaciones».
3. **En `medianoche`, el esperado «1–1 de 1 · …» es subcadena del rojo «21–1 de 1 · …».** Por eso en el rojo ese escenario falla por sus ausentes («21–1 de 1» y «No hay ejecuciones hoy»), no por el esperado. Se vio antes de correrlo y el rojo lo confirmó. La lista se dejó literal, como la da el plan: la combinación de esperado y ausentes es la que discrimina, y el DOM verde muestra el pie exacto.

### Decisiones de detalle que el plan dejaba abiertas

- **El callback de `L.datos` tiene cuerpo de bloque y no devuelve la promesa de la nueva petición.** Si la devolviera, `leer` la esperaría (`await f(d)`) y después pondría `r.mal.datos = !d` con la `d` de la página vacía, que es verdadera. Eso borraría la marca de falla que la nueva petición dejó si falló, y el tick ya no la reintentaría a los 30 s. Sin devolverla, la marca final es la de la lectura más nueva. Mientras la nueva petición está en vuelo, la marca queda en `false`, así que el tick no lanza otra encima.
- **La página válida se pide con `{ ...p, pagina: g }`**, con el filtro y el día de la petición que se está contestando. `leer` ya descarta las respuestas viejas (`n == r.u[k]`), así que el callback solo corre para la petición más nueva.
- **Mientras llega la página válida, la tabla conserva las filas que tenía**, con `recargando` y `aria-busy`, en lugar de pintar la vacía, como pide el plan. Durante ese viaje, el pie muestra el número de página nuevo con el total anterior.
- **El cambio de día usa el arreglo explícito que propuso la revisión** (`act` más `L.datos({ ...r.s, pagina: 1 })`), no `ver('pagina')(1)`, que haría lo mismo con menos bytes. Así se lee igual que el arreglo citado en el plan y no depende de una función que se declara más abajo.
- **En la vista previa, la automática de las 00:00:01 entra en la consulta 3**, junto con el cambio de reloj, y no desde el arranque. Desde el arranque, el último registro antes de la medianoche habría sido uno del futuro, y la tarjeta habría dicho «Última ejecución 00:00:01» a las 23:59:50.

### Observación (fuera de alcance, sin cambio)

Con total 0 y la página actual mayor que 1, no se re-pide nada: la red es solo para total > 0 (T-25-81, «dentro del total»), como fija el plan. Ese caso solo puede darse al reconectar tras un reinicio que dejó vacío el historial del filtro y día elegidos. La tabla dice la verdad («No hay ejecuciones…») y ahora la paginación se dibuja, con «Página anterior» habilitada, sin botones numerados y con «Página siguiente» deshabilitada. Para volver a la 1, el operador tiene que dar un clic por página, o cambiar el filtro o el día. Se deja anotado por si se quiere pedir la página 1 también con total 0.

## Hallazgos de la página de `25-REVIEW.md`

Los ocho quedaron cerrados entre 25-17, 25-18 y este plan:

| Hallazgo | Plan | Prueba |
|---|---|---|
| WR-51 (lectura vieja del detalle pisa la nueva) | 25-18 | C-07; `detalle-lento` |
| WR-52 (S1a sin salida tras un reinicio) | 25-18 | C-08, C-09, E-14; `reinicio`, `detalle-falla`, `resumen-falla` |
| WR-53 (página que dejó de existir) | **25-19** | H-07; `medianoche`, `pagina-vacia` |
| WR-54 (`fetch` sin tope; consultas apiladas) | 25-17 | `colgado`, `disparo-colgado` |
| WR-55 (`beforeunload` detiene la consulta) | 25-17 | `antes-de-salir` |
| WR-56 (pestaña que carga oculta) | 25-17 | `oculta` |
| WR-57 (filas sin clave efectiva; foco a `body`) | **25-19** | `foco-fila` |
| WR-58 (servicio en verde en S5) | 25-17 | `sin-conexion`, `colgado` |

## Informativos de `25-REVIEW.md`

- **IN-52, sin cambio** (el foco se sigue perdiendo al usar «Volver a cargar el historial», «Volver a cargar los pasos» y al cerrar un aviso): fuera de alcance. WR-57 trata solo el foco en las filas al recargar.
- **IN-53 e IN-54, sin cambio:** fuera de alcance.
- **IN-56, cerrado en otra parte más.** La regla de la página válida vive en una función pura de `historial.js` probada por Jest (H-07). Su cableado lo prueban tres escenarios de humo, que siguen fuera de `npm test`.

## Cumplimiento de las puertas TDD

Tarea 1 con `tdd="true"`. RED: `29cd60e` (`test(25-19)`), con Jest en rojo exactamente en H-07 y el humo en rojo exactamente en los tres escenarios nuevos. GREEN: `4cf6fbb` (`fix(25-19)`), con Jest 98 de 98 y humo 25 de 25. Sin REFACTOR. El GREEN es un `fix` y no un `feat`, como manda la regla 5 para un cierre de huecos.

## Modelo de amenazas

| Amenaza | Mitigación | Prueba |
|---|---|---|
| T-25-80 (dato falso: «No hay ejecuciones hoy» con ejecuciones) | página 1 al cambiar el día y página válida si llega vacía | H-07; `medianoche`, `pagina-vacia` |
| T-25-81 (bucle de peticiones al re-pedir) | solo se re-pide una página estrictamente menor y dentro del total; una respuesta con filas no re-pide | H-07; `pagina-vacia` (una sola petición de más: 39 contra 38) |
| T-25-82 (XSS en las filas) | los mismos nodos de texto que antes; sin `innerHTML` | conteos de `innerhtml` en 0 |

No hay superficie nueva fuera del modelo: ni rutas, ni red, ni archivos. Las peticiones son las de siempre. Los escenarios nuevos viven solo en `tests/`, que no viaja al build.

## Stubs

Ninguno.

## Siguiente

- **25-13 sigue en espera** por decisión de Yahir: faltan las condiciones del SPEC «Entrega». La fase no se cierra.
- **Nada en servidores:** este plan no se desplegó ni tocó el repo del build ni ningún servidor.
- **Arnés de humo:** 25 escenarios. Un escenario que cruza la medianoche cambia el reloj por el contador de consultas (`medianoche`); un escenario que necesita un clic o un foco lleva su script en `SCRIPTS_ESCENARIO`.

## Self-Check: PASSED

- FOUND: `public/js/panel/historial.js`, `public/js/panel/historial-ui.js`, `public/js/panel/app.js`, `tests/panel/motivos-historial.test.js`, `tests/helpers/panel-preview.js`, `tests/helpers/panel-smoke.js`, `25-UI-SPEC.md`
- FOUND: `29cd60e` (test), `4cf6fbb` (fix) y `ac709b2` (docs). Los dos de código van sin `Co-Authored-By` y el de documentación con él; el `test` va antes del `fix` en la historia.
- `MISMO-CONJUNTO` en la comparación previa, en la de la Tarea 2 y en el reintento de cierre; `DENTRO-DEL-TOPE`; comando de peso con salida 0; `UISPEC-OK`; `CABLEADO-OK`.
