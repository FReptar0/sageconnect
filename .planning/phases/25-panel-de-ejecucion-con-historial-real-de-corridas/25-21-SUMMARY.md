---
phase: 25-panel-de-ejecucion-con-historial-real-de-corridas
plan: 21
subsystem: ui
tags: [panel, ciclo-de-consulta, pestana-oculta, in-101, always-on, humo]

requires:
  - phase: 25-17
    provides: "unaALaVez, parar/seguir con cancelar('estado') y r.h, y los escenarios de humo con script propio (SCRIPTS_ESCENARIO)"
  - phase: 25-19
    provides: "arnés de humo con 25 escenarios y el app.js sobre el que va la guarda"
provides:
  - "app.js: el tick no consulta con la pestaña oculta (if (document.hidden) return; como primera línea): la repetición pendiente de unaALaVez sale sin pedir nada"
  - "prueba de humo: escenario oculta-tras-clic (26 en total) con SCRIPT_OCULTA_TRAS_CLIC"
  - "UI-SPEC: con la pestaña oculta tampoco sale la repetición pendiente ni las lecturas que su respuesta habría pedido"
affects: [25-22, 25-23, 25-13]

tech-stack:
  added: []
  patterns:
    - "La guarda de visibilidad va dentro de la función que protege unaALaVez, no en sus llamadores: así cubre también la repetición pendiente, sin tocar ciclo.js"

key-files:
  created: []
  modified:
    - public/js/panel/app.js
    - tests/helpers/panel-preview.js
    - tests/helpers/panel-smoke.js
    - .planning/phases/25-panel-de-ejecucion-con-historial-real-de-corridas/25-UI-SPEC.md

key-decisions:
  - "25-21: con la pestaña oculta el tick no consulta: if (document.hidden) return; es su primera línea, así que la repetición pendiente de unaALaVez (la que dejan el final de ejecutar, el intervalo o seguir() con otra consulta en vuelo) sale sin pedir nada; ciclo.js, parar, seguir, los oyentes y el intervalo no cambian"
  - "25-21: el escenario de humo oculta-tras-clic (estado 1.5 s tarde, clic a 1 s y pestaña oculta de 1.1 s a 5 s) exige 0 peticiones al API con la pestaña oculta: ocultas-8 antes y ocultas-0 después, 3 de 3 corridas en cada lado; humo 26 de 26"
  - "25-21: fuera de alcance, las lecturas que terminar ya lanzó con la pestaña visible siguen su curso aunque la pestaña se oculte a medio camino: ese fin se observó y su aviso es legítimo"
  - "25-21: JS propio 54,112 (+148, igual que el prototipo; tope 54,300); página 84,225 de 90,000"

patterns-established:
  - "Escenario de humo que demora en la página la consulta de estado para abrir la ventana de una repetición pendiente y cuenta las peticiones al API hechas con la pestaña oculta"

requirements-completed: [REQ-25-07, REQ-25-12]

duration: 15min
completed: 2026-10-30
---

# Fase 25 Plan 21: con la pestaña oculta no sale ninguna consulta, tampoco la repetición pendiente de `unaALaVez` (IN-101) — Resumen

**Iniciar la ejecución y cambiar de pestaña ya no deja salir una consulta con la pestaña oculta. La guarda `if (document.hidden) return;`, primera línea del `tick`, hace que la repetición que `unaALaVez` corre después de que `parar()` cancela la consulta en vuelo salga sin pedir nada. Con eso tampoco hay recarga ni avisos con la pestaña oculta. El escenario de humo nuevo `oculta-tras-clic` pasó de `ocultas-8` a `ocultas-0`, y la prueba de humo, de 25 a 26 de 26.**

## Rendimiento

- **Duración:** unos 15 min de reloj, de las 22:02:06Z a las ~22:17Z, con la Mac despierta: ningún reposo en toda la sesión (ver «Energía de la Mac»).
- **Tareas:** 3 de 3
- **Archivos:** 0 creados, 4 modificados
- **SHA de partida** (`git rev-parse HEAD` antes del primer edit, solo como registro): `55facea42f241bff995e6d51863ee0c9a0ccc16d`

## Pre-vuelo de hooks (regla 3)

`[ "${SAGECONNECT_HOOKS_BYPASS:-0}" = "1" ] && echo BYPASS-ACTIVO || echo BYPASS-AUSENTE` imprimió **`BYPASS-ACTIVO`** (22:01:57Z). La variable la puso Yahir para la sesión: el agente no la puso, no la quitó y no tocó `.claude/settings.json`. Con los cinco hooks apagados, sus chequeos se hicieron a mano:

- **Redacción (regla 6, en lugar de `pre-commit-redaction`):** `25-21-redaccion.sh`, un script del scratchpad de la sesión, fuera del repo; es el de 25-20 con otro nombre en la cabecera. Lee los patrones de sus fuentes al correr: 1 del comando de HANDOFF.md §1, 4 del arreglo `PATTERNS` de `.claude/hooks/pre-commit-redaction.sh` y 6 términos de la regla de HANDOFF.md §2 («patrones: 1 + 4 + 6»). Los busca sin distinguir mayúsculas en el diff preparado completo, en `git diff --cached --name-only` y en el mensaje del commit.
  - Autoprueba antes del primer commit, con el índice vacío: un mensaje de control armado en vivo con los términos de las fuentes dio `REDACCION-BLOQUEADA` (13 coincidencias, salida 1), y un texto limpio, `REDACCION-OK` (salida 0).
  - Los tres commits de las tareas imprimieron `REDACCION-OK`, cada uno encadenado con `&&` a la salida del propio script (su salida va a un archivo; nunca pasa por `tail` ni `head` antes del `&&`).
  - Los patrones no se copian aquí.
- **Sin archivos críticos (regla 8, en lugar de `pre-edit-critical`):** `git show --format= --name-only HEAD -- src/ | grep -c .` dio **0** después de cada uno de los tres commits.
- **Siempre encendido (regla 7, en lugar de `pre-write-always-on`):** ver «Conteos de la regla 7».
- **Destructivos (en lugar de `pre-bash-destructive`):**
  - no hubo `git stash`, `reset --hard`, `rebase`, `clean`, `checkout -- .`, `rm -rf` ni push;
  - lo único que se borró fue el CSV de la regla 4: después de cada corrida completa de Jest, `rm` de ese archivo y `rmdir` de sus dos carpetas vacías;
  - `git add` siempre con rutas explícitas; `.gitkeep` y `node_modules` sin preparar se dejaron como estaban.
- **Guardas de cada commit:** `25-21-guardas.sh` revisa el centinela del worktree (`gsd-spawn-toplevel`, que ya existía) contra `git rev-parse --show-toplevel`, rechaza HEAD suelto o en una rama protegida y exige `feat/panel-ejecucion`. Imprimió `GUARDAS-OK` antes de los tres commits.
- **Vista previa del orquestador:** no se usó ni se tocó (127.0.0.1, puertos 4555 a 4582). La prueba de humo usó puertos efímeros de 127.0.0.1 (51288 a 54267 en esta sesión).

## Energía de la Mac

- Toda la sesión en corriente alterna (batería entre 94 % y 97 %, cargando).
- A las 22:04:42Z, antes de la primera corrida completa, el agente lanzó su propio `caffeinate -s -i -t 7200` (**PID 81362**, tope de 2 h, como permitió el orquestador). Se detiene ese PID, y solo ese, al cerrar el plan, después del último commit.
- Había otro `caffeinate -i -t 300` (PID 80209) que no es de este plan: no se tocó.
- `pmset -g log` no registró ningún `Sleep`, `Wake` ni `DarkWake` en toda la sesión (de las 16:02 locales, −06:00, en adelante; copia en `25-21-pmset-sesion.txt` del scratchpad) ni dentro de la ventana de cada corrida completa. El caso (c) de la regla 4 no hizo falta.
- Cada corrida completa fue con `caffeinate -i`: las de Jest, `caffeinate -i -s bash 25-21-comparar.sh <etiqueta>`; las de humo, `caffeinate -i node tests/helpers/panel-smoke.js …` o `caffeinate -i bash 25-21-humo.sh <etiqueta>`.

## Línea base y comparación (regla 4)

El comando es el de la regla 4, literal: `25-21-comparar.sh` (el de 25-20, apuntado a este plan) lo extrae del plan con `sed` y lo compara con `diff` contra la línea que ejecuta, en cada corrida. Su SHA-256 es `33cd55dd…`, el mismo de los planes anteriores. El script imprime la hora, los totales del JSON y los eventos de reposo de `pmset` en la ventana, y borra el CSV. Las copias de cada JSON y de cada conjunto en rojo quedaron en `corridas-25-21/<etiqueta>/` del scratchpad.

| Hora (UTC) | Qué | Totales (suites / rojas · pruebas / rojas / verdes / omitidas) | Reposos | Salida |
|---|---|---|---|---|
| 22:05:45Z–22:05:51Z | antes del primer edit (`inicio`) | 68 / 6 · 1067 / 7 / 1059 / 1 | 0 | **`MISMO-CONJUNTO`** |
| 22:10:26Z–22:10:31Z | Tarea 2, código completo, antes de su commit (`tarea2`) | 68 / 6 · 1067 / 7 / 1059 / 1 | 0 | **`MISMO-CONJUNTO`** |
| 22:11:58Z–22:12:04Z | cierre, después de la Tarea 3 (`cierre`) | 68 / 6 · 1067 / 7 / 1059 / 1 | 0 | **`MISMO-CONJUNTO`** |

**Sin re-corridas:** no apareció ninguno de los casos (a), (b) o (c). Los totales al cerrar son los que espera el plan en el orden normal de la ronda, después de 25-20: 68 suites y 1,067 pruebas, las mismas que al empezar, porque este plan no agrega pruebas de Jest.

## Tarea 1 — escenario de humo en rojo (`8f2568a`)

- **Vista previa** (`tests/helpers/panel-preview.js`):
  - `'oculta-tras-clic'` al final de `ESCENARIOS`, en una línea propia (ninguna línea existente cambió) y con los datos de `listo`: no tiene rama de datos propia ni entrada en `FLUJO`.
  - `SCRIPT_OCULTA_TRAS_CLIC`, una constante de una línea que empieza con `<script>`, con su comentario de una línea encima, registrada en `SCRIPTS_ESCENARIO`. Hace lo que pide el plan:
    - define en `document` los getters configurables `hidden` y `visibilityState`, respaldados por la variable `oculta`, falsa al cargar;
    - envuelve `window.fetch` y suma 1 a `k` en cada llamada cuya URL contiene `/api/` hecha con `oculta` verdadera;
    - las llamadas que no son a `/api/operations/status` pasan a la función real;
    - las de estado llaman a la real enseguida y entregan su respuesta con un `setTimeout` de 1,500 ms; si antes llega la cancelación de la señal, limpian ese `setTimeout` y rechazan con un error de nombre `AbortError`;
    - a 1,000 ms da clic en `.sc-boton`; a 1,100 ms pone `oculta` en verdadero y despacha `visibilitychange`; a 5,000 ms la pone en falso y lo despacha otra vez;
    - a 8,500 ms agrega `<pre id="__sonda">` con `'ocultas-' + k`.
  - Usa `textContent` y `dispatchEvent`, nunca HTML crudo, y no contiene `undefined`, `NaN`, `[object Object]` ni la marca esperada literal.
  - La cabecera incluye 25-21 en la lista de planes y suma la viñeta «25-21 (IN-101): …».
- **Prueba de humo** (`tests/helpers/panel-smoke.js`): `ESPERADOS['oculta-tras-clic'] = ['ocultas-0', 'Ejecución iniciada', 'Sincronizando…', 'En línea']`, con su comentario «25-21 (IN-101): …», y un párrafo de 25-21 en la cabecera, que también incluye 25-21 en la lista de planes. Sin `PRESUPUESTO` propio: la sonda escribe a los 8.5 s y alcanzan los 9 s.

Prueba de humo en rojo (22:07:05Z–22:07:21Z; `caffeinate -i bash 25-21-humo.sh t1-rojo`, que corre `node tests/helpers/panel-smoke.js --guardar-dom <scratchpad>/dom-25-21-t1-rojo`; salida 1):

```
PASA  listo · error · curso · importando · vacio · no-disponible · sin-conexion · clic · termina-ok
PASA  termina-error · historial-abierto · historial-semana · historial-falla · sin-info · colgado
PASA  oculta · antes-de-salir · disparo-colgado · detalle-lento · reinicio · detalle-falla
PASA  resumen-falla · medianoche · pagina-vacia · foco-fila
FALLA oculta-tras-clic: falta «ocultas-0»
25 de 26 escenarios pasan
```

(Cada PASA, con todas sus peticiones al origen local de su corrida.)

**El DOM guardado de `oculta-tras-clic` dice `<pre id="__sonda">ocultas-8</pre>`.** En el rojo sí están «Ejecución iniciada», «Sincronizando…» y «En línea». La lista de peticiones de la página a los 8 s tiene 11 al API, en este orden:

1. la consulta de estado del arranque, la que `parar()` cancela a 1.1 s;
2. el disparo del clic;
3. la consulta de estado que sale con la pestaña oculta;
4. a 10. siete lecturas de la recarga completa: `info`, `tenants`, `schedule`, `health`, la página del historial, el resumen de hoy y el detalle de `h12`;
11. la consulta de estado que sale al volver a verse.

De la 3 a la 10 son las 8 que cuenta la sonda, el mismo conteo de la revisión y del plan.

- **Verificación automática literal** (22:07:44Z–22:07:57Z, `caffeinate -i node tests/helpers/panel-smoke.js; test $? -eq 1 && echo HUMO-ROJO-ESPERADO`): `FALLA oculta-tras-clic: falta «ocultas-0»`, `25 de 26 escenarios pasan` y **`HUMO-ROJO-ESPERADO`**.
- **Estabilidad del rojo:** dos corridas más del escenario solo (`--escenario oculta-tras-clic --guardar-dom`, ~22:08Z) dieron `ocultas-8` las dos, o sea **3 de 3**, como al planear.

| Criterio | Salida |
|---|---|
| Temporizadores en líneas de código de `panel-preview.js` fuera de un `<script>` (= 0) | **0**; los cinco `setTimeout` del script nuevo están en su línea `<script>` |
| `innerhtml` en líneas de código de `panel-preview.js` (= 0) | **0** |
| Líneas quitadas de `panel-smoke.js` por los commits del plan (≤ 2) | **1**: la línea 2 de la cabecera, «… planes 25-10, 25-11, 25-17, 25-18 y 25-19).», que ahora dice «… 25-18, 25-19 y 25-21).» |
| `git show --format= --name-only HEAD -- public/ src/ \| grep -c .` en ese commit (= 0) | **0** |

En `panel-preview.js` también se quitó una sola línea, la equivalente de su cabecera; el resto son agregados (12 líneas más y 1 menos en total, contra 9 más y 1 menos en `panel-smoke.js`).

## Tarea 2 — la guarda en el tick (`52efeaa`)

`public/js/panel/app.js`, dos líneas agregadas y ninguna quitada:

```js
    // IN-101: con la pestaña oculta no sale ninguna consulta, tampoco la repetición pendiente de unaALaVez.
    const tick = async () => {
        if (document.hidden) return;
        const n = ++r.q, x = await pide('/api/operations/status', 'estado');
```

- La repetición que `unaALaVez` corre después de que `parar()` cancela la consulta en vuelo vuelve a llamar al `tick` con la pestaña ya oculta. Ahora ese `tick` sale sin pedir nada, y el bucle `do … while (otra)` termina.
- Al volver a verse, `seguir()` llama a `r.tk()` con la pestaña visible y la consulta sigue como siempre.
- No cambian `ciclo.js`, `parar`, `seguir`, los oyentes, el intervalo ni ningún texto.
- Los llamadores de `r.tk()` siguen siendo tres y no cambian: el final de `ejecutar`, `seguir()` y el intervalo. Nadie llama a `tick()` directo.

**Verificación automática literal** (22:09:06Z–22:09:20Z): no imprimió `SINTAXIS-MAL`. `npx jest tests/panel tests/api/panel-assets.test.js` dio **7 suites en verde, 98 de 98**, y la prueba de humo salió con 0:

```
PASA  listo · error · curso · importando · vacio · no-disponible · sin-conexion · clic · termina-ok
PASA  termina-error · historial-abierto · historial-semana · historial-falla · sin-info · colgado
PASA  oculta · antes-de-salir · disparo-colgado · detalle-lento · reinicio · detalle-falla
PASA  resumen-falla · medianoche · pagina-vacia · foco-fila · oculta-tras-clic
26 de 26 escenarios pasan
```

**El DOM verde de `oculta-tras-clic`** (22:09:34Z–22:09:46Z, `25-21-humo.sh t2-verde`, también 26 de 26) **dice `<pre id="__sonda">ocultas-0</pre>`**, con «Ejecución iniciada», «Sincronizando…», «Sincronizando · paso…» y «En línea».

La lista de peticiones a los 8 s tiene 10 al API, una menos que en el rojo:

1. la consulta del arranque, cancelada a 1.1 s;
2. el disparo del clic;
3. a 10. con la pestaña visible otra vez, la consulta de estado y las siete lecturas de la recarga.

Dos corridas más del escenario solo dieron `ocultas-0` las dos: **3 de 3**.

### Cableado (`CABLEADO-OK`)

La línea del criterio, extraída del plan con `sed` a `25-21-cableado-plan.sh`, es idéntica byte a byte a la copia que se guardó en 25-17 (`diff` vacío). Imprimió **`CABLEADO-OK`** antes del arreglo y después, en `bash` y en el shell de Claude (con su `grep` envuelto, vía `eval`). La repitió la verificación de cierre (22:12Z).

### Conteos de la regla 7 y demás criterios

| Criterio | Al planear | Salida |
|---|---|---|
| La guarda es la primera línea del tick (`grep -n -A1 'const tick = async () => {' … \| grep -c 'if (document.hidden) return;'`, = 1) | 0 | **1** |
| `document.hidden` en código de `app.js` (= 4) | 3 | **4** |
| `setInterval(` en código de `app.js` (= 1) | 1 | **1** |
| Archivos de `public/js/panel/` con `setTimeout` o `localStorage.setItem` en código | ninguno | **ninguno** |
| `innerhtml` en `public/ejecucion.html` y `public/js/panel/*` | ninguno | **ninguno** |
| `AbortController` fuera de `ciclo.js` (control de 25-17) | ninguno | **ninguno** |
| Textos nuevos entre `52efeaa^` y `52efeaa` (bucle `comm -13` del plan) | — | **ninguno** |
| Comentarios nuevos al final de una línea de código | — | **0** |
| `npx jest tests/panel/vendor-integridad.test.js` (~22:10Z) | — | **3 de 3**; `public/js/vendor/` y `ciclo.js` sin diferencias |
| `git log --format= --name-only … --grep … -- src/ public/js/panel/ciclo.js public/js/vendor/ \| grep -c .` (= 0) | — | **0** |
| Comparación | — | **`MISMO-CONJUNTO`** (22:10:26Z) |

**Siempre encendido:** sin temporizadores, oyentes, colecciones de módulo ni peticiones nuevas en la página. La guarda solo quita peticiones: con la pestaña oculta, un tick que antes pedía estado ahora no pide nada.

### Peso (regla 11)

Comando de peso, idéntico al de 25-11 a 25-19 (`25-21-peso.sh` lo extrae del plan y lo compara con `diff` en cada corrida; SHA-256 `52a5cacc…`, el mismo de 25-19), con salida 0:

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
10996 public/js/panel/app.js
6510 public/js/panel/historial-ui.js
1827 public/js/panel/resumen-ui.js
2532 public/js/panel/ciclo.js
11693 public/js/vendor/preact.module.js
3647 public/js/vendor/hooks.module.js
1207 public/js/vendor/htm.module.js
HTML 634 CSS 12932 JS-PROPIO 54112 LIBRERIA 16547 TOTAL 84225 (menos de 90000)
```

`EXTRA public/js/panel/ciclo.js` es lo esperado: el comando lo suma a JS-PROPIO. La línea de topes del plan, también extraída con `sed` y comparada con `diff`, imprimió **`DENTRO-DEL-TOPE`**.

| Medida | Al empezar (= cierre de 25-19 y 25-20) | Real | Objetivo | Tope duro |
|---|---|---|---|---|
| JS propio | 53,964 | **54,112** (+148, igual que el prototipo) | +150 | ≤ 54,300 (188 de margen) |
| `app.js` | 10,848 | 10,996 (+148: 111 del comentario y 37 de la guarda) | — | — |
| `panel.css` | 12,932 | 12,932 (sin cambio) | 0 | ≤ 14,000 |
| `ejecucion.html` | 634 | 634 (sin cambio) | 0 | ≤ 1,500 |
| Página | 84,077 | **84,225** | — | < 90,000 |

No hubo que recortar nada ni subir ningún tope.

## Tarea 3 — UI-SPEC (`9eef5e4`)

Enmienda puntual en «Ciclo de consulta (D-19, D-20)», al final de la viñeta que empieza con «**Nunca hay dos consultas de estado en vuelo:**» (hoy la línea 552; la sección se buscó por nombre). Se agregó, literal: «Con la pestaña oculta el tick no consulta: tampoco sale la repetición pendiente que dejó un clic o un tick con otra consulta en vuelo, ni las lecturas que su respuesta habría pedido (cierre de huecos 25-21, IN-101 de 25-REVIEW.md).» Una comparación línea por línea contra `HEAD` confirmó que la línea nueva empieza con la anterior completa y que el archivo tiene el mismo número de líneas: nada más cambió.

| Criterio | Al planear | Salida |
|---|---|---|
| Verificación automática | — | **`UISPEC-OK`** |
| `IN-101` / «repetición pendiente» en la UI-SPEC (≥ 1) | 0 / 0 | **1 / 1** |
| Archivos de los commits del plan (`git log --format= --name-only … --grep … \| sort -u`), antes del commit de este resumen | — | exactamente los cuatro de `files_modified` (`diff` contra el frontmatter del plan: vacío) |
| Redacción de la regla 6 en los tres commits | — | `REDACCION-OK` en los tres |

## Todas las corridas de humo y de Jest

| Hora (UTC) | Comando | Resultado |
|---|---|---|
| 22:05:45Z–22:05:51Z | comparación `inicio` | `MISMO-CONJUNTO`; 68 / 1067 |
| 22:07:05Z–22:07:21Z | `caffeinate -i bash 25-21-humo.sh t1-rojo` | salida 1; 25 de 26; `ocultas-8` |
| 22:07:44Z–22:07:57Z | verificación literal de la Tarea 1 | `HUMO-ROJO-ESPERADO` |
| ~22:08Z | `oculta-tras-clic` sola, dos veces, con `--guardar-dom` | salida 1 las dos; `ocultas-8` las dos |
| 22:09:06Z–22:09:20Z | verificación literal de la Tarea 2 | sintaxis limpia, 98 de 98, 26 de 26, salida 0 |
| 22:09:34Z–22:09:46Z | `caffeinate -i bash 25-21-humo.sh t2-verde` | salida 0; 26 de 26; `ocultas-0` |
| ~22:09:50Z | `oculta-tras-clic` sola, dos veces, con `--guardar-dom` | salida 0 las dos; `ocultas-0` las dos |
| ~22:10Z | `caffeinate -i npx jest tests/panel/vendor-integridad.test.js` | 3 de 3 |
| 22:10:26Z–22:10:31Z | comparación `tarea2` | `MISMO-CONJUNTO`; 68 / 1067 |
| 22:11:58Z–22:12:04Z | comparación `cierre` | `MISMO-CONJUNTO`; 68 / 1067 |
| 22:12:13Z–22:12:30Z | verificación de cierre del plan: Jest de `tests/panel` y `panel-assets`, humo, cableado y peso | 98 de 98; 26 de 26 con `ocultas-0`; `CABLEADO-OK`; peso con salida 0 y `DENTRO-DEL-TOPE` |

Ninguna corrida tuvo un rojo por tiempo ni un reposo encimado.

## Commits de las tareas

| Tarea | Commit | Tipo | Archivos | Co-Authored-By |
|---|---|---|---|---|
| 1 | `8f2568a` | `test(25-21)` | `tests/helpers/panel-preview.js`, `tests/helpers/panel-smoke.js` | no |
| 2 | `52efeaa` | `fix(25-21)` | `public/js/panel/app.js` | no |
| 3 | `9eef5e4` | `docs(25-21)` | `25-UI-SPEC.md` | sí |

Ningún commit lleva trailer de Notion (regla 5) ni borró archivos. El cuerpo del `fix` explica el porqué, nombra el escenario que lo reproduce (`ocultas-8` → `ocultas-0`) y dice que no hay temporizadores, oyentes ni peticiones nuevas en la página, ni cambios de firma (HANDOFF §8).

## Desviaciones del plan

En el código, ninguna: las tres tareas se ejecutaron tal como están escritas y cada criterio salió con el valor que pide el plan. Dos notas de proceso:

1. **`caffeinate -s` además de `-i`.** Como en 25-20 y con el permiso del orquestador, el agente lanzó su propio `caffeinate -s -i -t 7200` (PID 81362). Las corridas siguen envueltas en `caffeinate -i` y el texto de los comandos no cambió.
2. **Guarda de rama.** La lista permitida `worktree-agent-*` del protocolo de commits es para worktrees de agentes en paralelo. Este ejecutor corre en serie sobre la rama que designó el orquestador, así que la guarda revisó el centinela del worktree, la lista de ramas protegidas y la rama `feat/panel-ejecucion`, como en 25-20.

### Decisiones de detalle que el plan dejaba abiertas

- **La demora de 1.5 s cuenta desde la llamada:** el `setTimeout` arranca al llamar y entrega la promesa de la petición real, que llega del servidor local en milisegundos. Así la ventana es la de la revisión, la consulta en vuelo de 0 a 1.5 s, y el clic a 1 s cae dentro.
- **El script le pasa a la petición real las mismas opciones, con la señal.** Al cancelar, también se cancela la petición real, como en el navegador. La promesa real lleva un `catch` vacío, para que una cancelación no deje un rechazo sin atender en la consola.
- **El clic va dentro del script del escenario** (como pide el plan) y no por `OPCIONES`/`conClic`: así el orden clic → ocultar → mostrar vive en un solo script, con un solo reloj.
- **El clic a 1 s llega al botón aunque todavía no haya respuesta:** en S0 el botón está habilitado (`derivarEstadoPagina`, `estado.js:20`). Se comprobó antes de escribir el escenario: el rojo depende de que el clic deje la repetición pendiente.

## Fuera de alcance

- Las lecturas que `terminar` ya lanzó cuando el fin se observó con la pestaña visible siguen su curso aunque la pestaña se oculte a medio camino: ese fin se observó y su aviso es legítimo (lo fija el plan).
- La guarda no depende de `pagehide`. Si la pestaña ya está oculta cuando llega ese evento, también cubre la repetición que deja; si no, `pagehide` sigue llamando a `parar()` como hoy, y el resultado es el mismo de antes.

## Informativos de `25-REVIEW.md`

- **IN-101, cerrado** con la guarda y el escenario `oculta-tras-clic`. La fila de WR-56 de la revisión («Queda otro camino por el que sí se consulta con la pestaña oculta…») queda resuelta por lo mismo.
- **IN-51 a IN-56, sin cambio.** IN-56 sigue cerrado solo en parte: la guarda vive en `app.js`, cuya orquestación sigue sin pruebas de Jest, y la prueba es un escenario de humo, que sigue fuera de `npm test`.

## Cumplimiento de las puertas TDD

La Tarea 1 tiene `tdd="true"`. RED en `8f2568a` (`test(25-21)`): el humo en rojo exactamente en `oculta-tras-clic` (`ocultas-8`, 25 de 26). GREEN en `52efeaa` (`fix(25-21)`): humo 26 de 26 con `ocultas-0` y Jest del panel 98 de 98. No hubo REFACTOR. El GREEN es un `fix` y no un `feat`, como manda la regla 5 para un cierre de hueco.

## Modelo de amenazas

| Amenaza | Mitigación | Prueba |
|---|---|---|
| T-25-89 (carga oculta y límite de `/api`) | guarda `if (document.hidden) return;` al inicio del tick | `oculta-tras-clic`: `ocultas-8` → `ocultas-0` (3 de 3 en cada lado) |
| T-25-90 (avisos que nadie ve) | sin consulta oculta no hay fin observado ni recarga; al volver a verse, la consulta inmediata detecta el fin | `oculta` y `oculta-tras-clic` en verde; en el verde, las siete lecturas salen con la pestaña visible |
| T-25-91 (XSS en el script de la vista previa) | el script vive en `tests/` (no viaja al build) y usa `textContent` y `dispatchEvent` | conteos de `innerhtml` en 0 (Tareas 1 y 2) |

No hay superficie nueva fuera del modelo: ni rutas, ni red, ni archivos. La página pide lo mismo de siempre, y con la pestaña oculta pide menos.

## Stubs

Ninguno: 0 coincidencias de `TODO`, `FIXME`, `placeholder`, `coming soon` o `not available` en las líneas agregadas por los tres commits.

## Siguiente

- **25-22** (WR-102, página, ola 11) y **25-23** (columna Detalle de la fila cerrada en un corte entre pasos, ola 12). Sus topes de JS propio son 56,300 y 56,700; desde aquí (54,112) quedan 2,188 bytes para 25-22, contra su objetivo de +1,970.
- **25-13 sigue en espera:** faltan las condiciones del SPEC «Entrega». La fase no se cierra.
- **Nada en servidores:** este plan no se desplegó ni tocó el repo del build ni ningún servidor.
- **Arnés de humo:** 26 escenarios. Uno que necesita una consulta lenta en la página la demora dentro de su propio script, sin temporizadores en el servidor de la vista previa (`oculta-tras-clic`).

## Self-Check: PASSED

- FOUND: `public/js/panel/app.js`, `tests/helpers/panel-preview.js`, `tests/helpers/panel-smoke.js`, `25-UI-SPEC.md` y este resumen.
- FOUND: `8f2568a` (test), `52efeaa` (fix) y `9eef5e4` (docs). Los dos de código van sin `Co-Authored-By` y el de documentación con él; el `test` va antes del `fix` en la historia.
- `MISMO-CONJUNTO` en las tres comparaciones; `CABLEADO-OK`; `DENTRO-DEL-TOPE`; comando de peso con salida 0; `UISPEC-OK`; humo 26 de 26 con `ocultas-0`.
