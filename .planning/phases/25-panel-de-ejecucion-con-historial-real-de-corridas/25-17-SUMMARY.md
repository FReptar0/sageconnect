---
phase: 25-panel-de-ejecucion-con-historial-real-de-corridas
plan: 17
subsystem: ui
tags: [panel, ciclo-de-consulta, abortcontroller, always-on, wr-54, wr-55, wr-56, wr-58, jest, humo]

requires:
  - phase: 25-12
    provides: "panel completo (app.js, api.js, textos.js) y la prueba de humo con 14 escenarios"
  - phase: 25-11
    provides: "vista previa y prueba de humo (tests/helpers/panel-preview.js y panel-smoke.js)"
provides:
  - "public/js/panel/ciclo.js: TOPES (3 s estado, 10 s otro, 30 s csv), crearVuelos, conTope y unaALaVez; sin DOM ni temporizadores"
  - "api.js: pedir, disparar y pedirCsv reciben la señal y la pasan a fetch (cambio aditivo, parámetro opcional al final)"
  - "textoServicio(s, sinRespuesta): «Sin respuesta» en S5"
  - "app.js: una sola consulta de estado en vuelo, topes vencidos por el tick de 3.5 s, sin beforeunload, pageshow, arranque solo con la pestaña visible y mosaico del servicio en rojo en S5"
  - "prueba de humo: escenarios colgado, oculta, antes-de-salir y disparo-colgado; script propio por escenario (SCRIPTS_ESCENARIO), textos revisados sin los <script> y tiempo virtual por escenario (PRESUPUESTO)"
affects: [25-18, 25-19, 25-13]

tech-stack:
  added: []
  patterns:
    - "Toda petición del panel pasa por conTope(registro, tipo, Date.now(), f): abre la entrada, pasa la señal y la cierra en un finally; el tick de 3.5 s cancela las que pasaron su tope"
    - "Un solo reloj para los topes: Date.now(), nunca ahora() (ajustado al servidor)"
    - "Escenario de humo con script propio en SCRIPTS_ESCENARIO y tiempo virtual propio en PRESUPUESTO"

key-files:
  created:
    - public/js/panel/ciclo.js
    - tests/panel/ciclo.test.js
  modified:
    - public/js/panel/api.js
    - public/js/panel/textos.js
    - public/js/panel/app.js
    - tests/panel/estado-textos.test.js
    - tests/helpers/panel-preview.js
    - tests/helpers/panel-smoke.js
    - .planning/phases/25-panel-de-ejecucion-con-historial-real-de-corridas/25-UI-SPEC.md

key-decisions:
  - "25-17: el ciclo de cada petición vive en ciclo.js (conTope); app.js no abre entradas del registro y pide siempre con Date.now(), el mismo reloj de vencer"
  - "25-17: el registro y la consulta protegida se crean una sola vez y viven en el ref (r.v ||= crearVuelos(), r.tk ||= unaALaVez(tick)); nadie llama a tick() directo"
  - "25-17: al ocultar la pestaña y en pagehide se cancela la consulta de estado en vuelo y se descarta su respuesta con r.h; al desmontar se cancela todo el registro"
  - "25-17: tope() de ciclo.js busca con hasOwnProperty, como nombrePaso de pasos.js, para que un tipo con nombre del prototipo también caiga en el tope de otro"
  - "25-17: la prueba de humo revisa los textos sin los <script> del DOM y con tiempo virtual por escenario (16 s solo disparo-colgado)"

patterns-established:
  - "Petición del navegador con tope sin temporizador propio: entrada en un registro con su vencimiento; el único setInterval la cancela al pasar su tope"
  - "Consulta periódica protegida: si llega otra con una en vuelo, se repite una sola vez al terminar"

requirements-completed: [REQ-25-07, REQ-25-08, REQ-25-09, REQ-25-12]

duration: 7h10min
completed: 2026-10-29
---

# Fase 25 Plan 17: consulta de estado con tope y sin encimarse, pestaña oculta, sin `beforeunload` y servicio sin respuesta en S5 (WR-54, WR-55, WR-56, WR-58) — Resumen

**Con el servicio colgado, el panel ya llega a S5 («No hay conexión con el servicio», barra «Sin conexión» y mosaico del servicio en rojo con «Sin respuesta») sin apilar consultas: nunca hay más de una consulta de estado en vuelo, y cada petición tiene su tope (3 s la de estado, 10 s las demás, 30 s el CSV), que vence el mismo tick de 3.5 s sin temporizador propio. Además, una pestaña que carga oculta no consulta hasta mostrarse, y un `beforeunload` sin descarga ya no detiene la consulta.**

## Rendimiento

- **Duración:** ~7 h 10 min de reloj (17:41:01Z a ~00:50Z del 30 de octubre), con pausas largas de la sesión entre turnos; el trabajo medido por las corridas fue mucho menor (tres comparaciones de ~30 s, dos corridas completas de humo de 14 s y 21 s).
- **Tareas:** 3 de 3
- **Archivos:** 2 creados, 7 modificados
- **SHA de partida** (`git rev-parse HEAD` antes del primer edit, solo como registro): `eb70e64100ae3c317e12c429fa436fe765b1e0bd`

## Pre-vuelo de hooks (regla 3)

`[ "${SAGECONNECT_HOOKS_BYPASS:-0}" = "1" ] && echo BYPASS-ACTIVO || echo BYPASS-AUSENTE` imprimió **`BYPASS-ACTIVO`** (17:41Z). La variable la puso Yahir para la sesión; el agente no la puso, no la quitó y no tocó `.claude/settings.json`. Con los cinco hooks apagados, sus chequeos se hicieron a mano:

- **Redacción (regla 6, en lugar de `pre-commit-redaction`), antes de CADA commit:** un script en el scratchpad de la sesión, fuera del repo, que lee los patrones de sus fuentes en el momento de correr: el patrón del comando de HANDOFF.md §1, cada entrada del arreglo `PATTERNS` de `.claude/hooks/pre-commit-redaction.sh` (4) y los términos de la línea de la regla de HANDOFF.md §2 (5: las palabras entre comillas, el nombre de host y el correo de ejemplo; el nombre de archivo de la misma línea no cuenta como término), sin distinguir mayúsculas, sobre el diff preparado completo, sobre `git diff --cached --name-only` y sobre el mensaje del commit. Imprime solo conteos y sale con 0 y `REDACCION-LIMPIA` únicamente si todo da 0. Antes del commit de este resumen se comprobó que detecta: un mensaje de control armado en el momento con el primer término de la regla de HANDOFF §2 tiene que dar salida distinta de 0, y el commit va encadenado a ese control y al chequeo real. Los patrones no se copian aquí.
- **Siempre encendido (regla 7, en lugar de `pre-write-always-on`):** ver los conteos de la Tarea 2.
- **Sin archivos críticos (regla 8, en lugar de `pre-edit-critical`):** después de cada commit, `git show --format= --name-only HEAD -- src/ | grep -c .` dio **0** las cuatro veces.
- **Destructivos (en lugar de `pre-bash-destructive`):** sin `git stash`, `reset --hard`, `rebase`, `clean`, `checkout -- .`, `rm -rf` ni push. Las únicas eliminaciones fueron las de la regla 4 (el CSV de `PaymentReconciliation`, borrado después de cada corrida completa). `git add` siempre con rutas explícitas; `.gitkeep` y `node_modules` sin preparar se dejaron como estaban. La vista previa del orquestador (puertos 4555–4574) no se tocó: la prueba de humo usa puertos efímeros en 127.0.0.1.

## Línea base y comparación (regla 4)

| Momento | Hora (UTC) | Totales (suites / rojas / pruebas / rojas / verdes / saltadas) | Salida |
|---|---|---|---|
| Antes del primer edit | 17:41:16Z | 66 / 6 / 1026 / 7 / 1018 / 1 | `MISMO-CONJUNTO` |
| Tarea 2 (código completo, antes de su commit) | 00:03:50Z | 67 / 6 / 1037 / 7 / 1029 / 1 | `MISMO-CONJUNTO` |
| Al cerrar (después de la Tarea 3) | 00:43:39Z | 67 / 6 / 1037 / 7 / 1029 / 1 | `MISMO-CONJUNTO` |

1037 − 1026 = 11 pruebas nuevas: las 10 de `tests/panel/ciclo.test.js` (la suite nueva) y E-13. **Sin re-corridas:** no apareció ninguna de las dos inestabilidades conocidas (la línea (h) de `schedule-trigger-import` ni D-25-01). El comando es el de la regla 4, literal, dentro de un script del scratchpad que además imprime los totales del JSON y borra el CSV de `sageconnect/2026-03-12/` (apareció y se borró en las tres corridas).

## Tarea 1 — pruebas en rojo (`f8a3d83`)

`node tests/helpers/panel-smoke.js; test $? -eq 1 && echo HUMO-ROJO-ESPERADO; npx jest tests/panel; test $? -ne 0 && echo JEST-ROJO-ESPERADO` imprimió **`HUMO-ROJO-ESPERADO`** y **`JEST-ROJO-ESPERADO`**.

Prueba de humo en rojo (14 s reales):

```
PASA  listo (28 peticiones)          PASA  clic (31 peticiones)
PASA  error (29 peticiones)          PASA  termina-ok (33 peticiones)
PASA  curso (29 peticiones)          PASA  termina-error (33 peticiones)
PASA  importando (29 peticiones)     PASA  historial-abierto (30 peticiones)
PASA  vacio (28 peticiones)          PASA  historial-semana (30 peticiones)
PASA  no-disponible (29 peticiones)  PASA  historial-falla (29 peticiones)
PASA  sin-info (29 peticiones)
FALLA sin-conexion: falta «Sin respuesta»; todavía dice «En ejecución · desde»
FALLA colgado: falta «No hay conexión con el servicio»; falta «Sin conexión»; falta «Sin respuesta»; falta «vuelo-maximo-1»; todavía dice «En línea»; todavía dice «En ejecución · desde»
FALLA oculta: falta «oculta-consultas-0»
FALLA antes-de-salir: falta «consultas-despues-si»
FALLA disparo-colgado: falta «No se pudo iniciar la ejecución»; falta «No hubo respuesta del servidor. Revisa la conexión e inténtalo de nuevo.»; falta «Ejecutar proceso ahora»; todavía dice «Iniciando…»
13 de 18 escenarios pasan
```

(Todas las peticiones, al origen local de cada corrida; el orden real de la salida es el de `ESPERADOS`.) Sondas en rojo, leídas del DOM guardado: `vuelo-maximo-2` con la barra «En línea»; `oculta-consultas-2`; `consultas-despues-no`; `iniciando-si` con el botón todavía en «Iniciando…» a los 16 s; en `sin-conexion`, el mosaico con `sc-punto--verde` y «En ejecución · desde 27/10 11:00». Coincide con lo medido al planear.

Jest en rojo: `FAIL tests/panel/ciclo.test.js` (`Cannot find module '../../public/js/panel/ciclo.js'`) y `FAIL tests/panel/estado-textos.test.js` con una sola prueba en rojo, E-13; las otras cuatro suites en verde. `Tests: 1 failed, 75 passed, 76 total`.

| Criterio | Al planear | Salida |
|---|---|---|
| `grep -c "'disparo-colgado': 16000" tests/helpers/panel-smoke.js` | 0 | **1** |
| Temporizadores en líneas de código de `panel-preview.js` fuera de un `<script>` | 0 | **0** |
| `innerhtml` en líneas de código de `panel-preview.js` | 0 | **0** |
| Líneas quitadas de `tests/panel/estado-textos.test.js` en los commits del plan | — | **0** |
| `git show --format= --name-only HEAD -- public/ src/ \| grep -c .` | — | **0** |

Además: los cuatro scripts nuevos son constantes de una línea que empiezan con `<script>` (8 en total en el archivo) y ninguno contiene `undefined`, `NaN`, `[object Object]` ni una marca esperada literal (todas se arman concatenando).

## Tarea 2 — implementación (`db2ca65`)

- **`public/js/panel/ciclo.js`** (nuevo, 1,566 bytes): `TOPES` congelado; `crearVuelos()` con un `Set` de entradas `{ tipo, vence, c }` (una `AbortController` por entrada) y `abrir`, `vencer`, `cancelar` y `cuantos`; `conTope(v, tipo, ahoraMs, f)` con `e.cerrar()` en el `finally`; `unaALaVez(f)`, que nunca rechaza.
- **`public/js/panel/api.js`:** `llamar(url, method, senal)` pasa `signal: senal` a `fetch`; `pedir(url, { method = 'GET', senal } = {})`; `disparar(senal)`; `pedirCsv(params, senal)`. Una petición cancelada cae en el `catch` de siempre (`status: 0`).
- **`public/js/panel/textos.js`:** `textoServicio(s, sinRespuesta)`.
- **`public/js/panel/app.js`:** `r.v ||= crearVuelos()` y `r.tk ||= unaALaVez(tick)`; `pide(url, tipo = 'otro')` con `conTope(r.v, tipo, Date.now(), s => pedir(url, { senal: s }))`; la consulta de estado es `pide('/api/operations/status', 'estado')`; `ejecutar` con `conTope(r.v, 'otro', Date.now(), disparar)` y `r.tk()` al final; `exportar` con `conTope(r.v, 'csv', Date.now(), s => pedirCsv(…, s))`; el único `setInterval` llama a `r.v.vencer(Date.now())` y después a `r.tk()`; `parar()` hace `clearInterval`, `r.v.cancelar('estado')` y `r.h = ++r.q`; oyentes de `visibilitychange`, `pagehide` y `pageshow` (solo con `persisted` y la pestaña visible), sin `beforeunload`; `if (!document.hidden) seguir();` al montar; la limpieza del efecto hace `parar()`, `r.v.cancelar()` y quita los oyentes; render con `textoServicio(s.salud, s.fallo)`.

Auditoría de llamadores (HANDOFF §8, en el cuerpo del commit): la única consumidora de `pedir`, `disparar`, `pedirCsv` y `textoServicio` es `app.js`. Lo que encuentra `grep` fuera del panel es un comentario de `src/routes/schedule-routes.js` que nombra `api.js` y un `pedir` propio de `tests/api/schedule-history.test.js`, que no importa `api.js`. Sin el parámetro nuevo, las cuatro funciones se portan igual que antes (E-10 sigue en verde con un solo argumento).

Verificación automática de la tarea: el bucle de sintaxis no imprimió nada; `npx jest tests/panel tests/api/panel-assets.test.js` dio **7 suites en verde, 93 de 93** (86 de `tests/panel`: 75 de antes, 10 de `ciclo.test.js` y E-13; y 7 de `panel-assets`); la prueba de humo salió con 0 (21 s reales):

```
PASA  listo (30)            PASA  sin-conexion (30)       PASA  historial-semana (31)
PASA  error (30)            PASA  clic (32)               PASA  historial-falla (30)
PASA  curso (30)            PASA  termina-ok (34)         PASA  sin-info (30)
PASA  importando (30)       PASA  termina-error (34)      PASA  colgado (28)
PASA  vacio (29)            PASA  historial-abierto (31)  PASA  oculta (29)
PASA  no-disponible (30)    PASA  antes-de-salir (30)     PASA  disparo-colgado (30)
18 de 18 escenarios pasan
```

Sondas en verde: `colgado` → `vuelo-maximo-1`, «No hay conexión con el servicio», barra «Sin conexión» y mosaico `sc-punto--rojo` con «Sin respuesta»; `oculta` → `oculta-consultas-0` y después «Listo para ejecutar» y «En línea»; `antes-de-salir` → `consultas-despues-si`; `disparo-colgado` → `iniciando-si` a los 5 s y, al final, el botón «Ejecutar proceso ahora» con el aviso «No se pudo iniciar la ejecución»; `sin-conexion` → `sc-punto--rojo` con «Sin respuesta»; `no-disponible` (S6) → el mosaico sigue en verde con «En ejecución · desde 27/10 11:00».

Peticiones de más: con el código nuevo, `listo` hace 30 peticiones en tres corridas seguidas (3 consultas de estado, una de cada lectura secundaria y `favicon.ico`); con el código de antes, reconstruido en el scratchpad con `git archive f8a3d83`, hace 29 con las mismas 3 consultas de estado. La única petición nueva es el módulo `ciclo.js`; el 28 de la corrida roja fue variación entre corridas.

### Cableado (`CABLEADO-OK`)

La línea del criterio, copiada literal a un script del scratchpad, imprimió **`CABLEADO-OK`** en bash, en zsh y en el shell del Bash tool (con su `grep` envuelto). Control negativo: la misma línea contra los `app.js` y `api.js` de `HEAD` antes del commit de la tarea (extraídos con `git show` al scratchpad) no imprimió nada.

### Conteos de la regla 7 y demás criterios

| Criterio | Al planear | Salida |
|---|---|---|
| `setInterval(` en código de `app.js` | 1 | **1** |
| `beforeunload` en código de `app.js` | 1 | **0** |
| `pageshow` en código de `app.js` (≥ 1) | 0 | **1** |
| Archivos de `public/js/panel/` con `setTimeout` o `localStorage.setItem` en código | ninguno | **ninguno** |
| Archivos de `public/js/panel/` con `AbortController` en código, fuera de `ciclo.js` | ninguno | **ninguno** |
| `grep -c 'AbortController' public/js/panel/ciclo.js` (≥ 1) | — | **1** |
| `innerhtml` en `public/ejecucion.html` y `public/js/panel/*` | ninguno | **ninguno** |
| Topes de la regla 10 | — | **`DENTRO-DEL-TOPE`** |
| `git log --format= --name-only … --grep … -- src/ \| grep -c .` | — | **0** |
| Comparación | — | **`MISMO-CONJUNTO`** |

Cada entrada del registro se cierra por uno de cuatro caminos: el `finally` de `conTope` al terminar su petición (C-06b), `vencer(Date.now())` en el tick, `cancelar('estado')` al ocultar la pestaña y en `pagehide`, y `cancelar()` al desmontar.

### Peso (regla 10)

Comando de peso, idéntico al de 25-11 y 25-12, con salida 0:

```
EXTRA public/js/panel/ciclo.js
634 public/ejecucion.html
12932 public/js/panel/panel.css
2398 public/js/panel/formatos.js
1387 public/js/panel/rangos.js
1852 public/js/panel/motivos.js
3103 public/js/panel/historial.js
3766 public/js/panel/pasos.js
5729 public/js/panel/estado.js
4205 public/js/panel/textos.js
248 public/js/panel/vista.js
1689 public/js/panel/iconos.js
2043 public/js/panel/api.js
5496 public/js/panel/componentes.js
9926 public/js/panel/app.js
6409 public/js/panel/historial-ui.js
1827 public/js/panel/resumen-ui.js
1566 public/js/panel/ciclo.js
11693 public/js/vendor/preact.module.js
3647 public/js/vendor/hooks.module.js
1207 public/js/vendor/htm.module.js
HTML 634 CSS 12932 JS-PROPIO 51644 LIBRERIA 16547 TOTAL 81757 (menos de 90000)
```

| Medida | Tope duro | Prototipo del plan | Real |
|---|---|---|---|
| JS propio | ≤ 52,000 | 51,458 | **51,644** (356 de margen) |
| `panel.css` | ≤ 14,000 | — | 12,932 (sin cambio) |
| `ejecucion.html` | ≤ 1,500 | — | 634 (sin cambio) |
| Página | < 90,000 | 81,571 | **81,757** |

Por archivo contra el prototipo: `api.js` y `textos.js` iguales byte a byte en tamaño (2,043 y 4,205); `app.js` 9,926 (+36: la lista de oyentes en dos líneas y `if (!document.hidden)`); `ciclo.js` 1,566 (+150: la búsqueda con `hasOwnProperty` de `tope()`, la copia del conjunto en `quitar()` y la cabecera). Crecimiento sobre el inicio: **+2,125** bytes contra el objetivo de +1,950 (ver «Desviaciones»).

## Tarea 3 — UI-SPEC (`8a955db`)

`25-UI-SPEC.md`: la primera viñeta de «Ciclo de consulta (D-19, D-20)» dice que la primera consulta es inmediata si la pestaña está visible y que, si carga oculta, sale al mostrarse (WR-56), y que la consulta se detiene en `pagehide`, reanuda con `pageshow` si `persisted` y la pestaña está visible, y que no se usa `beforeunload` (WR-55); viñeta nueva justo después con la guarda de consulta en vuelo, los tres topes, qué pasa con cada petición cancelada y las cancelaciones al ocultar y al desmontar (WR-54); y la fila «Servicio de Windows» de los mosaicos, columna «Fuente caída», aplica también en S5 aunque la última lectura de `/api/system/health` haya sido buena, y no cambia en S6 (WR-58). Cada enmienda lleva «(cierre de huecos 25-17, WR-5x de 25-REVIEW.md)».

| Criterio | Al planear | Salida |
|---|---|---|
| Verificación automática | — | **`UISPEC-OK`** |
| «Se limpia en `pagehide` / `beforeunload`» | 1 | **0** |
| `pageshow` / `WR-54` / `WR-55` / `WR-56` / `WR-58` | 0 cada uno | **1 / 1 / 1 / 1 / 1** |
| Archivos de los commits del plan (`git log --format= --name-only … --grep` \| `sort -u`), antes del commit de este resumen | — | exactamente los nueve de `files_modified` |
| Redacción de la regla 6 en los tres commits | — | `REDACCION-LIMPIA` en los tres |

## Commits de las tareas

| Tarea | Commit | Tipo | Archivos | Co-Authored-By |
|---|---|---|---|---|
| 1 | `f8a3d83` | `test(25-17)` | `tests/panel/ciclo.test.js`, `tests/panel/estado-textos.test.js`, `tests/helpers/panel-preview.js`, `tests/helpers/panel-smoke.js` | no |
| 2 | `db2ca65` | `fix(25-17)` | `public/js/panel/ciclo.js`, `api.js`, `textos.js`, `app.js` | no |
| 3 | `8a955db` | `docs(25-17)` | `25-UI-SPEC.md` | sí |

Sin trailer de Notion (regla 5). Ningún commit borró archivos. El cuerpo del commit de código nombra los controladores de cancelación nuevos y sus cuatro caminos de cierre, el cambio aditivo de firma y la auditoría de llamadores.

## Desviaciones del plan

Ninguna en el comportamiento: los criterios de las tres tareas salieron como los pide el plan. Dos notas:

1. **Crecimiento por encima del objetivo, dentro del tope duro.** El JS propio creció 2,125 bytes contra el objetivo de 1,950 (+175), y quedó en 51,644, con 356 de margen sobre el tope de 52,000. La regla 10 solo manda recortar cuando falla un tope o el comando de peso, y ninguno falló, así que no se recortó nada. El exceso es de `ciclo.js`: la búsqueda con `hasOwnProperty` de `tope()`, que sigue la convención de `nombrePaso` en `pasos.js`, y la copia del conjunto en `quitar()`. Lo que queda para 25-18: de 51,644 a su tope de 53,500 hay 1,856 bytes, contra su objetivo de +1,200.
2. **Encadenado del chequeo de redacción en `db2ca65`.** En ese commit la salida del chequeo pasó por `tail -3`, así que el `&&` quedó atado a `tail` y no al chequeo. El chequeo dio su propio veredicto, `REDACCION-LIMPIA`, que solo imprime cuando todo da 0. En `8a955db` y en el commit de este resumen el commit va encadenado directo al resultado.

### Decisiones de detalle que el plan dejaba abiertas

- **`quitar()` de `crearVuelos`** recorre una copia del conjunto y saca cada entrada antes de cancelarla. Así, dentro de un oyente de `abort`, `cuantos()` ya da la cuenta correcta, y una entrada abierta durante la cancelación no se toca.
- **`unaALaVez`** conserva la guarda durante la repetición (un `do … while`): una llamada que llega mientras corre la repetición deja otra repetición pendiente, y nunca hay dos corridas a la vez.
- **Pestaña oculta:** como el intervalo no corre, una petición `otro` o `csv` colgada no se cancela mientras la pestaña siga oculta, sino en el primer tick después de mostrarla. Es lo que pide el diseño, porque con la pestaña oculta no corre ningún temporizador.
- **`ciclo.test.js` tiene 10 casos:** C-06 en dos (repetición única; falla con guarda liberada) y C-06b en tres (bien, mal y vencida, con 10 s y 30 s). Por eso `tests/panel` da 86 en lugar del «82 de 82» del prototipo. Ese conteo no es un criterio.
- **Scripts de humo:** el de `colgado` también cuenta en vuelo la primera consulta (la real), lo que no cambia el máximo ni en rojo ni en verde. Los oyentes de `abort` llevan `{ once: true }`. El de `oculta` redefine `hidden` y `visibilityState`.

## Informativos de `25-REVIEW.md`

- **IN-56, cerrado en parte.** La decisión de la consulta y el ciclo de cada petición viven en el módulo puro `ciclo.js` y los prueba Jest (C-01 a C-06b). El cableado lo prueban la línea `CABLEADO-OK` y cuatro escenarios nuevos de la prueba de humo, que sigue fuera de `npm test`. El resto de la orquestación de `app.js` (`tick`, `terminar`, cambio de día) sigue sin pruebas en Jest: `preact` y `htm` solo existen en `public/js/vendor/` y no hay entorno DOM sin dependencias nuevas.
- **IN-51, sin cambio.** Un 429 sigue contando como falla (S5) y, por WR-58, el mosaico dice «Sin respuesta».
- **IN-52, IN-53 e IN-54, sin cambio.**
- **IN-55, sin cambio.** E-13 va después de E-12 y sin `guarda()`, así que no cambia lo que revisa E-12.

## Cumplimiento de las puertas TDD

Tarea 1 con `tdd="true"`: el RED es `f8a3d83` (`test(25-17)`; Jest en rojo por el módulo inexistente y por E-13; humo en rojo en los cinco escenarios esperados) y el GREEN es `db2ca65` (`fix(25-17)`; Jest 93 de 93 y humo 18 de 18). Sin REFACTOR. El GREEN es un `fix` y no un `feat`, como manda la regla 5 para un cierre de hueco.

## Modelo de amenazas

| Amenaza | Mitigación | Prueba |
|---|---|---|
| T-25-72 (consultas apiladas contra el servicio y el límite global de `/api`) | una sola consulta de estado en vuelo; tope por petición | C-02 a C-06b; `colgado` (`vuelo-maximo-1`) y `disparo-colgado` |
| T-25-73 (estado falso: «En línea» o «En ejecución» sin datos frescos) | la consulta vencida cuenta como falla (S5); el mosaico dice «Sin respuesta» en S5 | `colgado`, `sin-conexion`, E-13 |
| T-25-74 (controladores que se acumulan) | `conTope` cierra en un `finally`; `vencer`, `cancelar('estado')` y `cancelar()`; `AbortController` solo en `ciclo.js` | C-06b; `CABLEADO-OK`; conteos de la regla 7 |
| T-25-75 (XSS) | sin `innerHTML`; scripts de prueba solo en `tests/` (no viajan al build) y con `textContent` | conteos de `innerhtml` en 0 |

Sin superficie nueva fuera del modelo: ni rutas, ni red nueva, ni archivos. Las mismas peticiones de siempre, ahora con señal de cancelación.

## Stubs

Ninguno.

## Siguiente

- **25-18** (WR-51 y WR-52, ola 8): crecen `ciclo.js`, `textos.js` y `app.js`. Tope de JS propio de 53,500, con 1,856 bytes disponibles desde aquí. Toda petición nueva tiene que pasar por `conTope(r.v, tipo, Date.now(), …)`, o la línea `CABLEADO-OK` deja de dar sus conteos.
- **25-19** (WR-53 y WR-57, ola 9): tope de 54,100.
- **Arnés de humo para 25-18 y 25-19:** un escenario nuevo con script propio va en `SCRIPTS_ESCENARIO` de `panel-preview.js` (una línea que empieza con `<script>`); si necesita más de 9 s de tiempo virtual, va en `PRESUPUESTO` de `panel-smoke.js`; los textos se revisan sin los `<script>` del DOM.
- **Nada en servidores:** este plan no se desplegó ni tocó el repo del build. 25-13 sigue en espera.

## Self-Check: PASSED

- FOUND: `public/js/panel/ciclo.js`, `tests/panel/ciclo.test.js`, `public/js/panel/api.js`, `public/js/panel/textos.js`, `public/js/panel/app.js`, `tests/panel/estado-textos.test.js`, `tests/helpers/panel-preview.js`, `tests/helpers/panel-smoke.js`, `25-UI-SPEC.md`
- FOUND: `f8a3d83` (test), `db2ca65` (fix), `8a955db` (docs); los dos de código sin `Co-Authored-By` y el de documentación con él; el `test` va antes del `fix` en la historia
- Las tres comparaciones `MISMO-CONJUNTO`; `CABLEADO-OK`; `DENTRO-DEL-TOPE`; comando de peso con salida 0
