---
phase: 25-panel-de-ejecucion-con-historial-real-de-corridas
plan: 18
subsystem: ui
tags: [panel, tarjeta-de-estado, ultimo-registro, s1a, wr-51, wr-52, jest, humo]

requires:
  - phase: 25-17
    provides: "ciclo.js (conTope, crearVuelos, unaALaVez), pide con tope, r.s en el ref y el arnés de humo con SCRIPTS_ESCENARIO"
provides:
  - "ciclo.js: aceptaUltimo, lecturaDetalle y trasResumen, puras y sin estado de módulo"
  - "app.js: leerUltimo, único escritor de ultimo con versión (r.vu); 404 del detalle como ejecución sin registro; foto en vivo congelada en S1a (foto, fotoMs)"
  - "textos.js: avisoFin({ …, sinRegistro }) con el aviso de error «La ejecución no terminó»"
  - "prueba de humo: escenarios detalle-lento, reinicio, detalle-falla y resumen-falla (22 en total)"
affects: [25-19, 25-13]

tech-stack:
  added: []
  patterns:
    - "Un solo escritor por dato compartido entre lecturas que se cruzan: cada lectura toma un número del ref y solo la más nueva escribe o marca la falla"
    - "La decisión vive en una función pura de ciclo.js y app.js solo la aplica (trasResumen devuelve { parche, pedir })"

key-files:
  created: []
  modified:
    - public/js/panel/ciclo.js
    - public/js/panel/textos.js
    - public/js/panel/app.js
    - tests/panel/ciclo.test.js
    - tests/panel/estado-textos.test.js
    - tests/helpers/panel-preview.js
    - tests/helpers/panel-smoke.js
    - .planning/phases/25-panel-de-ejecucion-con-historial-real-de-corridas/25-UI-SPEC.md

key-decisions:
  - "25-18: leerUltimo es el único escritor de ultimo (r.vu = ++r.q): solo escribe la lectura más nueva y aceptaUltimo nunca acepta un registro que empezó antes del que se muestra; la falla de una lectura del resumen que ya no es la más nueva también se descarta"
  - "25-18: un 404 del detalle es «sin-registro»: la tarjeta vuelve al último registro y, si era del botón, el aviso es de error «La ejecución no terminó»; la red o un 5xx siguen siendo falla de lectura"
  - "25-18: la foto de S1a se guarda con su hora (foto, fotoMs): «Datos de las» y el paso en curso quedan a la hora de la foto, no avanzan con cada tick"
  - "25-18: JS propio 53,291 (tope 53,500; página 83,404): +447 sobre el objetivo de +1,200, solo con los comentarios nuevos acortados; sin más recorte porque ningún tope falló"

patterns-established:
  - "Escenario de humo que se apoya en el flujo de otro: FLUJO de panel-preview.js (detalle-lento → termina-error, detalle-falla → termina-ok)"

requirements-completed: [REQ-25-01, REQ-25-07, REQ-25-08, REQ-25-12]

duration: 2h11min
completed: 2026-10-30
---

# Fase 25 Plan 18: un solo escritor del último registro, 404 como ejecución sin registro y foto congelada en S1a (WR-51, WR-52) — Resumen

**La tarjeta de estado ya no contradice la verdad: una lectura vieja del detalle que llega tarde no pisa el registro más nuevo (WR-51), y tras un reinicio del servicio a mitad de una ejecución la tarjeta vuelve al último registro del historial con el aviso de error «La ejecución no terminó», en lugar de quedarse en «No se pudo leer…» con los pasos de la corrida anterior. Mientras no se lee el resultado (S1a), la barra muestra la última foto en vivo, congelada, con «Datos de las {HH:mm:ss}»; y si falla el resumen, la tarjeta dice «No se pudo leer…» en lugar de «Leyendo…» sin fin (WR-52).**

## Rendimiento

- **Duración:** 2 h 11 min de reloj (14:32:53Z a 16:43:44Z). De eso, unos 16 min fueron la Mac dormida (09:10:05 a 09:26:16 hora local) y casi una hora más en ciclos de reposo de 27 s con la tapa cerrada; desde las 16:25Z la máquina estuvo despierta y las corridas tardaron de 6 a 15 s.
- **Tareas:** 3 de 3
- **Archivos:** 8 modificados, ninguno creado
- **SHA de partida** (`git rev-parse HEAD` antes del primer edit, solo como registro): `2f7c6dca8b01e1f14697ab7028362027897540ce`

## Pre-vuelo de hooks (regla 3)

`[ "${SAGECONNECT_HOOKS_BYPASS:-0}" = "1" ] && echo BYPASS-ACTIVO || echo BYPASS-AUSENTE` imprimió **`BYPASS-ACTIVO`** (15:07Z). La variable la puso Yahir para la sesión: el agente no la puso ni la quitó, y no tocó `.claude/settings.json`. Con los cinco hooks apagados, sus chequeos se hicieron a mano:

- **Redacción (regla 6):** el script del scratchpad de la sesión, fuera del repo, lee los patrones de sus fuentes al correr: el patrón del comando de HANDOFF.md §1, las 4 entradas del arreglo `PATTERNS` de `.claude/hooks/pre-commit-redaction.sh` y los 6 términos citados en la línea de la regla de HANDOFF.md §2. Busca sin distinguir mayúsculas en el diff preparado completo, en `git diff --cached --name-only` y en el mensaje del commit, y solo sale con 0 si todo da 0. Antes del primer commit se comprobó que detecta: un mensaje de control armado en el momento con el primer término de la regla de §2 dio salida 1 (`REDACCION-BLOQUEADA`), y un texto limpio dio `REDACCION-OK`. Cada commit va encadenado con `&&` a la salida propia del chequeo, sin `tail` ni `head` de por medio. Los patrones no se copian aquí.
- **Siempre encendido (regla 7):** ver los conteos de la Tarea 2.
- **Sin archivos críticos (regla 8):** `git show --format= --name-only HEAD -- src/ | grep -c .` dio **0** después de cada uno de los tres commits.
- **Destructivos:** sin `git stash`, `reset --hard`, `rebase`, `clean`, `checkout -- .`, `rm -rf` ni push. Lo único que se borró fue el CSV de la regla 4 (`rm` de ese archivo y `rmdir` de sus dos carpetas vacías, después de cada corrida completa) y archivos propios del scratchpad. `git add` siempre con rutas explícitas; `.gitkeep` y `node_modules` sin preparar se dejaron como estaban. La vista previa del orquestador (puertos 4555–4574) no se tocó: la prueba de humo usa puertos efímeros en 127.0.0.1.

## Línea base y comparación (regla 4 y decisión 2 del orquestador)

El comando de comparación es el de la regla 4, literal: se extrajo del plan con `sed` y `diff` confirmó que es idéntico byte a byte al del script del scratchpad. Ese script además imprime los totales del JSON, guarda una copia y borra el CSV. Todas las corridas fueron con `caffeinate -i`.

| Momento | Hora (UTC) | Suites / rojas · pruebas / rojas / verdes / saltadas | Salida |
|---|---|---|---|
| Antes del primer edit | 15:26:20Z–15:26:51Z | 67 / 9 · 1046 / 10 / 1035 / 1 | **No válida:** 3 rojos de más, todos por tiempo, con un reposo encimado |
| Reintento (único) | 15:48:33Z–15:49:03Z | 67 / 6 · 1046 / 7 / 1038 / 1 | **`MISMO-CONJUNTO`** |
| Tarea 2, antes de su commit | 16:40:10Z–16:40:16Z | 67 / 6 · 1050 / 7 / 1042 / 1 | **`MISMO-CONJUNTO`** |
| Al cerrar, después de la Tarea 3 | 16:42:34Z–16:42:40Z | 67 / 6 · 1050 / 7 / 1042 / 1 | **`MISMO-CONJUNTO`** |

**La corrida no válida y su evidencia.** Los tres rojos de más fueron:

- `api/schedule-trigger-import.test.js :: … invoca startChildProcess exactamente 1 vez y DESPUÉS de forResponse`: «Exceeded timeout of 5000 ms», con una duración de 24,957 ms.
- `AdminEmailSender.timeout.test.js :: … (1) sendAdminAlert se resuelve en segundos, no en diez minutos`: `Expected: < 6000`, `Received: 26364`.
- `EmailSender.timeout.test.js :: … (1) SPEC casilla 14: sendOperatorReport se resuelve en segundos, no en diez minutos`: `Expected: < 6000`, `Received: 26357`.

`pmset -g log`, en hora local (−06:00), registra un DarkWake a las 09:26:16, «Entering Sleep state due to 'Sleep Service Back to Sleep'» a las 09:26:18 y el DarkWake siguiente a las 09:26:47. Es un reposo de ~27 s dentro de la corrida (09:26:20 a 09:26:51), y coincide con los ~26 s de más de las tres pruebas, que normalmente tardan ~1.5 s. Por la decisión 2, la corrida no vale y se repitió una vez, todavía sin ningún edit en el árbol.

El reintento también tuvo un reposo registrado dentro de su ventana (09:48:35 a 09:49:02 hora local) y aun así salió limpio: las pruebas sensibles al tiempo no estaban a medias cuando la máquina se durmió. Un reposo solo puede agregar rojos por tiempo, así que una corrida limpia es evidencia válida. Desde el FullWake de las 10:25:15 hora local (16:25:15Z) ya no hubo reposos, así que las dos comparaciones de las tareas no tuvieron ninguno encima.

1050 − 1046 = 4 pruebas nuevas: C-07, C-08, C-09 y E-14. No apareció ninguna de las dos inestabilidades conocidas (la línea (h) de `schedule-trigger-import` ni D-25-01). Tampoco la de `log-generator`.

## Tarea 1: pruebas en rojo (`8ea60f2`)

- **Jest:** C-07, C-08 y C-09 se agregaron al final de `tests/panel/ciclo.test.js`, y E-14 al final de `tests/panel/estado-textos.test.js`, después de E-13 y sin `guarda()`. Solo se agregaron líneas.
- **Vista previa** (`tests/helpers/panel-preview.js`): cuatro escenarios nuevos en `ESCENARIOS`.
  - `detalle-lento` usa los datos y el flujo de `termina-error` (mapa `FLUJO`) y un script propio de una línea que empieza con `<script>`. El script envuelve `window.fetch` y entrega la primera respuesta del detalle 8,000 ms después de que llega. Cuenta como detalle una URL con `/api/schedule/history/` y sin `summary`, `export` ni `?`. No escucha la cancelación: la petición termina enseguida y solo su entrega se demora.
  - `reinicio`: operación fija del botón `8c2d4e6f-1a3b-4c5d-9e7f-0a1b2c3d4e5f`, que empezó 60 s antes de `AHORA_FIJO` con 3 pasos terminados y el cuarto abierto (tramos de 15 s). La consulta 2 responde 500 en texto plano, igual que `sin-conexion`; desde la 3, ya no hay operación y nada entra al historial.
  - `detalle-falla`: el flujo de `termina-ok` (mapa `FLUJO`), con 500 y `errorResult` en el detalle de `5e7a9c1b-…`, y solo en ese.
  - `resumen-falla`: 500 con `errorResult` en `/api/schedule/history/summary`.
  - El servidor sigue sin temporizadores: los escenarios avanzan con el contador de consultas. Los ids de `termina-ok` y `reinicio` pasaron a constantes (`OP_TERMINA_OK`, `OP_REINICIO`). Se actualizó la cabecera.
- **Prueba de humo** (`tests/helpers/panel-smoke.js`): los esperados y ausentes de `<behavior>`. `detalle-lento` usa su script sin opción nueva y sin `PRESUPUESTO` propio, porque los 9 s alcanzan: la entrega tardía llega antes del volcado del DOM, y el rojo lo reprodujo. Se actualizó la cabecera.

Verificación automática del plan, literal (16:33:46Z–16:33:58Z, en `bash -c` y con `caffeinate -i`): imprimió **`HUMO-ROJO-ESPERADO`** y **`JEST-ROJO-ESPERADO`**.

Prueba de humo en rojo (16:32:57Z–16:33:12Z, 15 s reales):

```
PASA  listo · error · curso · importando · vacio · no-disponible · sin-conexion · clic · termina-ok
PASA  termina-error · historial-abierto · historial-semana · historial-falla · sin-info · colgado
PASA  oculta · antes-de-salir · disparo-colgado
FALLA detalle-lento: falta «La última ejecución terminó con error»; falta «Paso 2 de 8, Facturas: el portal no respondió en 30 s.»; todavía dice «correcta en 2 min 00 s»
FALLA reinicio: falta «Última ejecución 11:15:00»; falta «correcta en 2 min 00 s»; falta «La ejecución no terminó»; falta «no quedó en el historial»; todavía dice «No se pudo leer el resultado de la última ejecución.»; todavía dice «Revisa su resultado en el historial.»
FALLA detalle-falla: falta «Datos de las»; todavía dice «8 de 8 correctos»
FALLA resumen-falla: falta «No se pudo leer el resultado de la última ejecución.»; todavía dice «Leyendo el resultado de la última ejecución…»
18 de 22 escenarios pasan
```

(Cada PASA con todas sus peticiones al origen local de su corrida.) El DOM guardado de cada rojo coincide con lo medido al planear:

- (a) `detalle-lento`: «Listo para ejecutar · Última ejecución 11:15:00 · con el botón · correcta en 2 min 00 s», con el aviso «La ejecución terminó con error» a la vista.
- (b) `reinicio`: «No se pudo leer…», el aviso «La ejecución terminó · Operación 8c2d4e6f. Revisa su resultado en el historial.» y la barra con «8 de 8 correctos · 2 min 00 s», que son los pasos de `h12`.
- (c) `detalle-falla`: «No se pudo leer…» y «8 de 8 correctos», sin «Datos de las».
- (d) `resumen-falla`: «Leyendo el resultado de la última ejecución…».

Jest en rojo (16:33:34Z): `Tests: 4 failed, 86 passed, 90 total`. Fallan exactamente C-07, C-08 y C-09 (`c.aceptaUltimo is not a function` y sus pares) y E-14 (`toEqual`). Las otras cuatro suites de `tests/panel` quedaron en verde.

| Criterio | Salida |
|---|---|
| Temporizadores en líneas de código de `panel-preview.js` fuera de un `<script>` | **0** (los 9 temporizadores del archivo están en sus 9 constantes de una línea) |
| `innerhtml` en líneas de código de `panel-preview.js` | **0** |
| Líneas quitadas de `ciclo.test.js` y `estado-textos.test.js` en los commits del plan | **0** |
| `git show --format= --name-only HEAD -- public/ src/ \| grep -c .` | **0** |

## Tarea 2: implementación (`4af2989`)

- **`public/js/panel/ciclo.js`:** `aceptaUltimo(actual, nuevo)` (`Date.parse(nuevo?.startedAt) >= 0` y nunca un inicio anterior al del vigente), `lecturaDetalle(x)` (registro con lista no vacía, `sin-registro` con 404 y `fallo` en cualquier otro caso) y `trasResumen(ultimo, resumen)` → `{ parche, pedir }`, con exactamente el contrato de C-07 a C-09. Son puras: sin DOM, sin estado de módulo y sin temporizadores.
- **`public/js/panel/textos.js`:** `avisoFin` acepta `sinRegistro`. Sin registro, con `sinRegistro` y del botón, devuelve el aviso de error; lo demás no cambia. Reutiliza `op`, el armado de «Operación » que ya existía.
- **`public/js/panel/app.js`:**
  - `regs(id)` devuelve `lecturaDetalle(await pide(…))`. `verPasos` usa `registros` si el tipo es `registro`, y `fallo` en cualquier otro caso, como antes.
  - `leerUltimo(id)` es el único camino que escribe `ultimo`: toma `n = r.vu = ++r.q`. Al volver, marca `x.vigente = n == r.vu` y solo si es vigente y `aceptaUltimo(r.s.ultimo, v)` escribe `ultimo`, `lecturaFallo: false` y `foto: null`. Lo usan el resumen y `terminar`. Sustituye a `detalle`.
  - El callback del resumen aplica `trasResumen(r.s.ultimo, d)` (su `parche` junto con `resumen: d`). Si trae `pedir`, lee con `leerUltimo`; si esa lectura sigue vigente y no trae registro, pone `lecturaFallo: true` y hace `throw 0`, como antes.
  - `terminar` empieza con `act({ leyendo: true, lecturaFallo: false, foto: r.s.operacion, fotoMs: r.s.ultimoDatoMs })`. Arma el aviso con lo leído (`registro`, y `sinRegistro` si fue 404) aunque otra lectura haya ganado. Con `fallo` deja `leyendo: false, lecturaFallo: true` y la foto se queda. Con `sin-registro` o `registro`, `leyendo: false` y sin foto. Después recarga resumen, programa e historial, como antes.
  - Render: sin operación, con S1a activo (`leyendo` o `lecturaFallo`) y con foto, la barra sale de la foto como en vivo y se pinta congelada (`congelado`, `ahoraMs` y `congeladoMs` = `fotoMs`). En los demás casos se pinta como antes.

Auditoría de llamadores (en el cuerpo del commit): el único que llama a `avisoFin` en producción es `app.js`; las demás coincidencias son pruebas. Sin `sinRegistro` devuelve lo de siempre, y E-07 sigue en verde sin cambios. `aceptaUltimo`, `lecturaDetalle` y `trasResumen` solo las usa `app.js`.

Verificación automática de la tarea (16:37:46Z–16:37:58Z; repetida igual a las 16:39:22Z después de acortar los comentarios): el bucle de sintaxis no imprimió nada. `npx jest tests/panel tests/api/panel-assets.test.js` dio **7 suites en verde, 97 de 97**: 90 de `tests/panel` y 7 de `panel-assets`. La prueba de humo salió con 0:

```
PASA  listo (30)            PASA  clic (32)                PASA  oculta (28)
PASA  error (30)            PASA  termina-ok (34)          PASA  antes-de-salir (30)
PASA  curso (30)            PASA  termina-error (34)       PASA  disparo-colgado (30)
PASA  importando (30)       PASA  historial-abierto (31)   PASA  detalle-lento (34)
PASA  vacio (29)            PASA  historial-semana (31)    PASA  reinicio (40)
PASA  no-disponible (29)    PASA  historial-falla (30)     PASA  detalle-falla (35)
PASA  sin-conexion (30)     PASA  sin-info (30)            PASA  resumen-falla (29)
PASA  colgado (27)
22 de 22 escenarios pasan
```

La tarjeta en el DOM verde:

- `detalle-lento`: S4 «La última ejecución terminó con error · Operación 6f8b0d2c · automática · 11:58:20 · duró 1 min 40 s», con la franja.
- `reinicio`: S1 «Listo para ejecutar · Última ejecución 11:15:00 · con el botón · correcta en 2 min 00 s» y el aviso de error «La ejecución no terminó · Operación 8c2d4e6f. Se interrumpió antes de terminar, por ejemplo por un reinicio del servicio, y no quedó en el historial.».
- `detalle-falla`: S1a «No se pudo leer…», con la barra de la foto (6 correctos, el séptimo «En curso · 25 s» y el octavo pendiente), la clase `sc-congelado` y «Datos de las 12:00:00». Sin congelar, el paso en curso habría dicho unos 34 s al volcar el DOM.
- `resumen-falla`: «No se pudo leer…».
- `termina-ok` y `termina-error` quedaron igual que antes.

### Conteos de la regla 7 y demás criterios

| Criterio | Salida |
|---|---|
| `aceptaUltimo`, `lecturaDetalle`, `trasResumen` y `sinRegistro` en código de `app.js` | **los cuatro** (no imprimió ningún `FALTA-`) |
| `setInterval(` en código de `app.js` | **1** |
| Archivos de `public/js/panel/` con `setTimeout` o `localStorage.setItem` en código | **ninguno** |
| `innerhtml` en `public/ejecucion.html` y `public/js/panel/*` | **ninguno** |
| `AbortController` fuera de `ciclo.js` | **ninguno** |
| Comentarios nuevos al final de una línea de código | **0** |
| Topes de la regla 10 | **`DENTRO-DEL-TOPE`** |
| `git log --format= --name-only … --grep … -- src/ \| grep -c .` | **0** |
| Línea `CABLEADO-OK` de 25-17 (control extra) | **`CABLEADO-OK`** |
| Comparación | **`MISMO-CONJUNTO`** |

Siempre encendido: no hay temporizadores, oyentes ni peticiones nuevas. Las lecturas siguen pasando por `pide` y `conTope`. El número de versión (`r.vu`) y la foto viven en el ref y en el estado del componente, y se van con él al desmontar.

### Peso (regla 10)

Comando de peso, idéntico al de 25-11 y 25-12 (extraído del plan y comparado con `diff`), con salida 0:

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
4403 public/js/panel/textos.js
248 public/js/panel/vista.js
1689 public/js/panel/iconos.js
2043 public/js/panel/api.js
5496 public/js/panel/componentes.js
10409 public/js/panel/app.js
6409 public/js/panel/historial-ui.js
1827 public/js/panel/resumen-ui.js
2532 public/js/panel/ciclo.js
11693 public/js/vendor/preact.module.js
3647 public/js/vendor/hooks.module.js
1207 public/js/vendor/htm.module.js
HTML 634 CSS 12932 JS-PROPIO 53291 LIBRERIA 16547 TOTAL 83404 (menos de 90000)
```

| Medida | Al empezar (= cierre de 25-17) | Real | Tope duro |
|---|---|---|---|
| JS propio | 51,644 | **53,291** (+1,647; objetivo +1,200) | ≤ 53,500 (209 de margen) |
| `panel.css` | 12,932 | 12,932 (sin cambio) | ≤ 14,000 |
| `ejecucion.html` | 634 | 634 (sin cambio) | ≤ 1,500 |
| Página | 81,757 | **83,404** | < 90,000 |

Por archivo: `ciclo.js` 1,566 → 2,532 (+966), `textos.js` 4,205 → 4,403 (+198, casi todo el texto aprobado del aviso) y `app.js` 9,926 → 10,409 (+483).

## Tarea 3: UI-SPEC (`fb6ef8b`)

Cuatro enmiendas puntuales en `25-UI-SPEC.md`, cada una con «(cierre de huecos 25-18, WR-5x de 25-REVIEW.md)»:

- Fila S1a, columna «Barra de pasos»: la foto congelada lleva «Datos de las {HH:mm:ss}», con la hora de esa foto (WR-52).
- Viñeta «Al observar un fin…»: el registro de la última ejecución tiene un solo escritor con versión (WR-51); un 404 es una ejecución que no quedó registrada, no una falla de lectura, y la tarjeta vuelve al último registro; la falla de lectura se limpia cuando el resumen confirma el registro que ya se muestra; y un resumen caído sin último registro da «No se pudo leer…» (WR-52).
- «Reglas de aviso»: la fila de la falla de lectura precisa «(red o error del servidor)», y hay una fila nueva para el 404 con Error «La ejecución no terminó».
- Tabla «Avisos» del Copywriting Contract: fila nueva «Termina una del botón y el servicio dice que no existe (404)», de tipo Error, con el título y el cuerpo aprobados; se cierra al cerrarla.

| Criterio | Al planear | Salida |
|---|---|---|
| Verificación automática | — | **`UISPEC-OK`** |
| «La ejecución no terminó» (≥ 2) | 0 | **2** |
| Líneas con `WR-51` / `WR-52` (≥ 1 cada una) | 0 / 0 | **1 / 5** |
| Archivos de los commits del plan (`git log --format= --name-only … --grep` \| `sort -u`), antes del commit de este resumen | — | exactamente los ocho de `files_modified` |
| Redacción de la regla 6 en los tres commits | — | `REDACCION-OK` en los tres |

## El aviso nuevo, tal como quedó en `textos.js`

Es el texto que aprobó Yahir el 2026-10-29 («Este texto (Recomendado)»). Es de tipo `error` (se queda hasta cerrarlo) y solo sale para las ejecuciones del botón; una automática interrumpida no avisa.

- Título: «La ejecución no terminó»
- Cuerpo: `op + '. Se interrumpió antes de terminar, por ejemplo por un reinicio del servicio, y no quedó en el historial.'`, con `op = 'Operación ' + op8`. Por ejemplo: «Operación 8c2d4e6f. Se interrumpió antes de terminar, por ejemplo por un reinicio del servicio, y no quedó en el historial.»

La fila que ya existía («La ejecución terminó» · «Revisa su resultado en el historial.») se conserva para las fallas de lectura de verdad (red o 5xx).

## Commits de las tareas

| Tarea | Commit | Tipo | Archivos | Co-Authored-By |
|---|---|---|---|---|
| 1 | `8ea60f2` | `test(25-18)` | `tests/panel/ciclo.test.js`, `tests/panel/estado-textos.test.js`, `tests/helpers/panel-preview.js`, `tests/helpers/panel-smoke.js` | no |
| 2 | `4af2989` | `fix(25-18)` | `public/js/panel/ciclo.js`, `textos.js`, `app.js` | no |
| 3 | `fb6ef8b` | `docs(25-18)` | `25-UI-SPEC.md` | sí |

Sin trailer de Notion (regla 5). Ningún commit borró archivos.

## Desviaciones del plan

En el comportamiento, ninguna: los criterios de las tres tareas salieron como los pide el plan. Hay tres notas.

1. **El crecimiento quedó por encima del objetivo, pero dentro del tope duro.** El primer armado de la Tarea 2 midió 53,466 de JS propio: 34 bytes bajo el tope de 53,500 y +1,822 sobre el inicio. La regla 10 solo manda recortar cuando falla un tope o el comando de peso, y ninguno falló. Aun así, antes del commit se acortaron los comentarios que agrega este plan y se puso en una línea el bloque del `throw 0` (lo primero en el orden de recorte; no se tocó ninguna función, estado ni texto del SPEC o de la UI-SPEC). El resultado: 53,291, +1,647, 447 sobre el objetivo y 209 de margen. Después de ese recorte se repitió la verificación completa de la tarea: 97 de 97 y 22 de 22. A 25-19 le quedan 809 bytes hasta su tope de 54,100, contra su objetivo de +350.
2. **La comparación previa al primer edit no fue válida** por un reposo de la Mac encimado (ver «Línea base y comparación»). Se repitió una sola vez, como manda la decisión 2 del orquestador, y salió `MISMO-CONJUNTO`.
3. **La falla de una lectura del resumen también está sujeta a la versión.** Es un detalle que el plan no fijaba (ver la primera decisión de la lista siguiente).

### Decisiones de detalle que el plan dejaba abiertas

- **Solo la lectura más nueva marca la falla del resumen.** El plan dice «`sin-registro` o `fallo` → `lecturaFallo: true` y `throw 0`». Aquí eso pasa solo si la lectura sigue siendo la vigente (`x.vigente`). Sin esa condición hay una carrera que deja la tarjeta pegada. Una lectura del resumen R1 queda colgada; mientras tanto, `terminar` lee y acepta el registro nuevo, y el resumen siguiente R2 lo confirma y pone `r.mal.resumen = false`. Si después falla R1, pondría `lecturaFallo: true` encima del éxito, y su `throw 0` no reprograma nada, porque R2 ya dejó la lectura como buena. La tarjeta se quedaría en «No se pudo leer…» hasta el siguiente fin observado. Es la misma clase de defecto que WR-51.
- **La falla de `terminar` no está sujeta a la versión**, como dice el plan: `terminar` siempre llama a `L.resumen()` justo después, y `trasResumen` la reconcilia de inmediato.
- **La foto lleva su hora (`fotoMs`).** El plan dice «del último dato bueno». En S1a la consulta de estado sigue respondiendo bien, así que `ultimoDatoMs` avanza con cada tick: con él, «Datos de las» y el «En curso · …» del paso abierto avanzarían cada 3.5 s, y la barra no estaría congelada. `fotoMs` es `ultimoDatoMs` en el momento de la foto: `terminar` corre dentro del tick antes de su `act`, así que es la hora de la última consulta que vio la operación. Si la conexión cae con la foto todavía en pantalla (S5), la barra sigue mostrando la foto con su hora.
- **`sin-registro` en `terminar` no toca `lecturaFallo`.** `terminar` ya lo puso en `false` al empezar, y solo un resumen más nuevo pudo cambiarlo después; si lo hizo, su veredicto es el que vale.
- **`aceptaUltimo`** rechaza un registro sin inicio válido aunque no haya uno vigente, y acepta uno nuevo si el vigente no tiene inicio válido, para que un registro malformado nunca bloquee a los siguientes. **`lecturaDetalle`** exige `Array.isArray`.
- **Se usa `r.s.ultimo`, como dice el plan**, y no el estado dentro de un `setS` funcional. La versión ya impide que dos lecturas escriban, y las respuestas llegan después de que se pintó.
- **`resumen-falla`:** el resumen de la barra sigue diciendo «Cargando pasos…» mientras falla el resumen y no hay registro ni foto. El plan no lo pide y se dejó como estaba; queda como observación.

## Informativos de `25-REVIEW.md`

- **IN-53, sin cambio** (el 409 optimista sigue sin número de operación): fuera de alcance.
- **IN-54, sin cambio** (la fila «En curso» del historial sigue avanzando su Duración en S5 y S6): fuera de alcance.
- **IN-56, cerrado en otra parte más.** Las decisiones sobre el último registro viven en funciones puras de `ciclo.js` probadas por Jest (C-07 a C-09). Su cableado lo prueban cuatro escenarios de humo, que siguen fuera de `npm test`.

## Cumplimiento de las puertas TDD

Tarea 1 con `tdd="true"`. RED: `8ea60f2` (`test(25-18)`), con Jest en rojo exactamente en C-07, C-08, C-09 y E-14 y el humo en rojo exactamente en los cuatro escenarios nuevos. GREEN: `4af2989` (`fix(25-18)`), con Jest 97 de 97 y humo 22 de 22. Sin REFACTOR. El GREEN es un `fix` y no un `feat`, como manda la regla 5 para un cierre de huecos.

## Modelo de amenazas

| Amenaza | Mitigación | Prueba |
|---|---|---|
| T-25-76 (estado falso: `ultimo` pisado por una lectura vieja) | un solo escritor con versión (`r.vu`) y `aceptaUltimo` | C-07; `detalle-lento` |
| T-25-77 (aviso engañoso de una ejecución interrumpida) | 404 → «La ejecución no terminó» | E-14; `reinicio` |
| T-25-78 (S1a sin salida) | `trasResumen` limpia la falla al confirmar y marca la del resumen caído | C-09; `reinicio`, `resumen-falla` |
| T-25-79 (XSS en el texto nuevo) | nodos de texto (D-02), sin `innerHTML` | conteos de `innerhtml` en 0 |

No hay superficie nueva fuera del modelo: ni rutas, ni red, ni archivos. Las peticiones son las de siempre. Los escenarios nuevos viven solo en `tests/`, que no viaja al build.

## Stubs

Ninguno.

## Siguiente

- **25-19** (WR-53 y WR-57, ola 9): crecen `historial.js`, `historial-ui.js` y `app.js`. Tope de JS propio de 54,100, con 809 bytes disponibles desde aquí.
- **Arnés de humo:** un escenario que se apoya en los datos de otro va en `FLUJO` de `panel-preview.js`; su script, en `SCRIPTS_ESCENARIO`.
- **Nada en servidores:** este plan no se desplegó ni tocó el repo del build. 25-13 sigue en espera.

## Self-Check: PASSED

- FOUND: `public/js/panel/ciclo.js`, `public/js/panel/textos.js`, `public/js/panel/app.js`, `tests/panel/ciclo.test.js`, `tests/panel/estado-textos.test.js`, `tests/helpers/panel-preview.js`, `tests/helpers/panel-smoke.js`, `25-UI-SPEC.md`
- FOUND: `8ea60f2` (test), `4af2989` (fix) y `fb6ef8b` (docs). Los dos de código van sin `Co-Authored-By` y el de documentación con él; el `test` va antes del `fix` en la historia.
- `MISMO-CONJUNTO` en las tres comparaciones válidas; `DENTRO-DEL-TOPE`; comando de peso con salida 0; `UISPEC-OK`; `CABLEADO-OK`.
