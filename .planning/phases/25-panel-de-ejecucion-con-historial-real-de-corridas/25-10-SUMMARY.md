---
phase: 25-panel-de-ejecucion-con-historial-real-de-corridas
plan: 10
subsystem: ui
tags: [panel, preact, htm, consulta-de-estado, avisos, barra-de-pasos, vista-previa, prueba-de-humo, chrome-sin-ventana, presupuesto-de-peso]

requires:
  - phase: 25-03
    provides: "GET /api/system/info con version, build, host, portalEnv, companies, companyName y timezone"
  - phase: 25-07
    provides: "rutas del historial (resumen y detalle por operationId) y source en /api/operations/status"
  - phase: 25-08
    provides: "pasos.js, estado.js y textos.js: derivarPasos, derivarEstadoPagina, textoResumenPasos, subtitulo, textoEmpresa y los avisos"
  - phase: 25-09
    provides: "cascarón con import map, panel.css con el contrato de clases, vista.js, iconos.js y api.js"
provides:
  - "tests/helpers/panel-preview.js: crearVistaPrevia({ escenario, conRecursos, conClic }), diez escenarios y API simulada sobre HistoryQuery real; ejecutada directo escucha solo en 127.0.0.1"
  - "tests/helpers/panel-smoke.js: prueba de humo con Chrome sin ventana (textos por escenario, textos prohibidos y Resource Timing solo del origen local); sale con 0, 1 o 3"
  - "public/js/panel/componentes.js: BarraSuperior, EncabezadoPagina, BotonEjecutar, FranjaError, BarraPasos, TarjetaEstado y Avisos (5,496 bytes)"
  - "public/js/panel/app.js: App y start(); una sola consulta de 3.5 s, fin observado, clic, avisos y lecturas secundarias con reintento acotado (6,948 bytes)"
affects: [25-11, 25-12, 25-13]

tech-stack:
  added: []
  patterns:
    - "Estado de App en un solo useState con act(parche); lo que no se pinta (desfase, operación vista, números de consulta, marcas de reintento) vive en un ref"
    - "Lecturas secundarias con nombre: r.t[k] guarda el último intento y r.mal[k] la falla; el tick reintenta las marcadas como máximo cada 30 s, sin temporizador propio"
    - "Respuestas de estado fuera de orden se descartan por número de consulta; el clic lo sube al poner el estado optimista"
    - "Vista previa local + Chrome sin ventana con --dump-dom como prueba automática de lo que vive en el navegador"

key-files:
  created:
    - tests/helpers/panel-preview.js
    - tests/helpers/panel-smoke.js
    - public/js/panel/componentes.js
    - public/js/panel/app.js
  modified:
    - .planning/phases/25-panel-de-ejecucion-con-historial-real-de-corridas/deferred-items.md

key-decisions:
  - "25-10: las lecturas secundarias salen después de la primera respuesta de estado (buena o mala) y no en paralelo al montar, para que rangoDia('hoy') ya use el día del servidor"
  - "25-10: mientras no se conoce el último registro (carga inicial o lectura fallida) la página está en S1a, para no mostrar «Todavía no hay ejecuciones registradas» por error"
  - "25-10: un 200 del disparo deja esa operación como vista con origen manual: una ejecución del botón que termina antes de la siguiente consulta igual produce su aviso de fin"
  - "25-10: una respuesta de estado que llega fuera de orden se descarta por número de consulta, para no fabricar un fin observado"

patterns-established:
  - "Escenario de vista previa = datos inventados + reloj anclado en AHORA_FIJO + contador de consultas; nada de temporizadores en el servidor de pruebas"
  - "Chequeo de una regla de interacción en el navegador con un arnés desechable fuera del repo que reutiliza crearVistaPrevia"

requirements-completed: [REQ-25-02, REQ-25-03, REQ-25-07, REQ-25-08, REQ-25-12]

duration: 30min
completed: 2026-10-28
---

# Fase 25 Plan 10: la mitad superior del panel en vivo, con vista previa local y prueba de humo — Resumen

**La página ya monta: barra superior, encabezado, tarjeta de estado con el botón, franja de error, barra de pasos en vivo y avisos, movidos por un solo `setInterval` de 3.5 s con el fail-safe de la fase 23. Una vista previa local (diez escenarios, API simulada sobre `HistoryQuery` real, solo en 127.0.0.1) y una prueba de humo con Chrome sin ventana comprueban en el DOM ya pintado los textos de S0-S6, los avisos de inicio y fin y que la página solo pide al origen local: 10 de 10 en verde. `componentes.js` + `app.js` pesan 12,444 bytes (tope 12,500) y la página 68,841.**

## Rendimiento

- **Duración:** ~30 min (17:57:08Z a 18:27Z).
- **Tareas:** 3 de 3.
- **Archivos:** 4 creados en el repo; `deferred-items.md` modificado.

## Pre-vuelo y chequeos manuales

- `SAGECONNECT_HOOKS_BYPASS=1` estaba puesta para la sesión con el OK de Yahir (`BYPASS=1` al arrancar); el agente no la tocó. Con ella los cinco hooks están apagados, así que sus chequeos se hicieron a mano.
- **Redacción, antes de CADA commit:** un script del scratchpad (fuera del repo) lee al momento sus patrones de las fuentes, sin escribirlos: el grep de HANDOFF.md §1 (pasado a ERE), las 4 entradas del arreglo `PATTERNS` de `.claude/hooks/pre-commit-redaction.sh` y los 6 elementos de la línea de la regla de HANDOFF.md §2 (los términos entre comillas y los que van entre comillas invertidas): 11 patrones. Los aplica, sin distinguir mayúsculas, al diff preparado completo, a los nombres preparados y al mensaje del commit, y busca caracteres invisibles en las líneas agregadas. Trae autoprueba positiva por patrón y negativa con un texto limpio, y guardias de carpeta (centinela `gsd-spawn-toplevel`) y de rama (`feat/panel-ejecucion`). Antes de usarlo se probó en un repo desechable del scratchpad: bloqueó un término derivado de §2, el primer patrón del hook en minúsculas y un espacio duro; pasó con contenido limpio; rechazó otra rama. Cada commit se encadenó con `&&` a su resultado: `REDACCION-OK (11 patrones, …)` en `64ba00e`, `072ba94` y `77653c4` (y en los dos de documentación).
- **Always-on y temporizadores:** el servidor de la vista previa no tiene temporizadores (criterio de la Tarea 1: 0 líneas con `setTimeout`/`setInterval` fuera de las dos cadenas `<script>` inyectadas). En el panel hay un solo `setInterval`, y su alta y baja están documentadas en el código y en el cuerpo de `77653c4` (HANDOFF §8).
- **Destructivos:** sin `git stash`, `reset --hard`, `clean`, `checkout -- .`, `rebase`, `rm -rf` ni push. Las únicas cosas borradas: los perfiles temporales de Chrome con `fs.rmSync` dentro de `os.tmpdir()` (0 restos después de cada corrida) y el CSV de `PaymentReconciliation` después de cada Jest, como pide la regla 4.
- **Puertos:** la vista previa se abrió a mano una vez en `127.0.0.1:4555` (`lsof`: `TCP 127.0.0.1:4555 (LISTEN)`) y se cerró al terminar (`kill` del proceso; salida 143 esperada). La prueba de humo, el arnés y las capturas usan puertos libres en 127.0.0.1 que cierran al terminar cada escenario.
- No se tocaron `src/`, `public/js/vendor/`, `panel.css` ni los 7 módulos puros (`git diff --stat` vacío sobre todos ellos). Sin dependencias npm nuevas. Los dos archivos sin seguimiento que ya estaban (el `.gitkeep` de la fase y `node_modules`) no se tocaron.

## Línea base y comparación (regla 4)

| Momento | Hora (UTC) | Totales (suites / rojas / pruebas / rojo / verde / omitidas) | Salida |
|---|---|---|---|
| Antes del primer edit | 17:57:19Z-17:57:26Z | 66 / 6 / 1017 / 7 / 1009 / 1 | `MISMO-CONJUNTO` |
| **Cierre** (árbol definitivo, después de `77653c4`) | **18:20:50Z-18:20:56Z** | 66 / 6 / 1017 / 7 / 1009 / 1 | **`MISMO-CONJUNTO`** |

Sin re-corridas: no apareció ninguna diferencia, ni la de la cláusula estrecha ni la de D-25-01. La vista previa y la prueba de humo no son suites de Jest (no terminan en `.test.js`). K-02 de `tests/api/panel-assets.test.js` ya pide también `componentes.js` y `app.js`, porque lee la carpeta, y sigue en verde. El CSV de `PaymentReconciliation` apareció en las dos corridas y se borró.

## Prueba de humo

Rojo de la Tarea 1 (18:10:12Z, sin `app.js`): los 10 escenarios con `FALLA` («Cargando el panel…» seguía en `#app`), `0 de 10 escenarios pasan`, salida 1 → `ROJO-ESPERADO`.

Salida final (18:20:21Z-18:20:26Z, `node tests/helpers/panel-smoke.js --recursos`, salida 0):

```
PASA  listo (25 peticiones, todas a http://127.0.0.1:57294)
PASA  error (25 peticiones, todas a http://127.0.0.1:57317)
PASA  curso (25 peticiones, todas a http://127.0.0.1:57338)
PASA  importando (25 peticiones, todas a http://127.0.0.1:57353)
PASA  vacio (23 peticiones, todas a http://127.0.0.1:57367)
PASA  no-disponible (24 peticiones, todas a http://127.0.0.1:57383)
PASA  sin-conexion (25 peticiones, todas a http://127.0.0.1:57398)
PASA  clic (27 peticiones, todas a http://127.0.0.1:57421)
PASA  termina-ok (27 peticiones, todas a http://127.0.0.1:57433)
PASA  termina-error (28 peticiones, todas a http://127.0.0.1:57447)
10 de 10 escenarios pasan
```

Lista de peticiones del escenario `clic` (Resource Timing que la vista previa escribe en `<pre id="__recursos">`), todas al origen local:

```
/js/panel/panel.css, /js/panel/app.js, /js/panel/vista.js, /js/panel/api.js, /js/panel/formatos.js,
/js/panel/rangos.js, /js/panel/textos.js, /js/panel/componentes.js, /js/panel/estado.js, /js/panel/pasos.js,
/js/vendor/preact.module.js, /js/vendor/hooks.module.js, /js/vendor/htm.module.js, /js/panel/motivos.js,
/js/panel/historial.js, /js/panel/iconos.js, /api/operations/status, /api/system/info, /api/system/tenants,
/api/schedule, /api/schedule/history/summary?from=2026-10-27T06%3A00%3A00.000Z&to=2026-10-28T06%3A00%3A00.000Z,
/api/schedule/history/h12, /favicon.ico, /api/schedule/background-cycle/trigger,
/api/operations/status, /api/operations/status, /api/operations/status
```

(cada una con el prefijo `http://127.0.0.1:57421`). El resumen pide el 27/10, el día del servidor de la vista previa, porque las lecturas salen después de la primera respuesta (decisión 1).

Además de los textos de la tabla, la prueba revisa en todo el DOM que no aparezcan «Cargando el panel…», `undefined`, `NaN`, `[object Object]` ni el id de empresa del conjunto fijo. El DOM se revisó también a mano en los diez escenarios: S1 con «Última ejecución 11:15:00 · con el botón · correcta en 2 min 00 s», S4 con la franja completa y los 8 segmentos, S2 «Sincronizando · paso 4 de 8» con «Operación 2b8f4c1d · automática · 11:58:46 · lleva 1 min 14 s», S3, S1 vacío, S6 y S5 con la barra congelada (`sc-congelado`) y los avisos de inicio, éxito y error en su contenedor.

## Componentes y props (para 25-11)

`public/js/panel/componentes.js` importa `html` de `./vista.js`, los íconos, `duracion` de `formatos.js` y `motivoCorto` de `motivos.js`. Ninguno usa hooks.

| Componente | Props | Notas |
|---|---|---|
| `BarraSuperior` | `{ info, conexion, horaServidor }` | `conexion` ∈ `'espera' \| 'ok' \| 'mal'` → «Conectando…», «En línea», «Sin conexión». Insignia solo si `info.portalEnv` es `produccion` o `pruebas`; servidor solo con `info.host`; `<time class="sc-reloj">` solo con `horaServidor`. Nav desde la lista `SECCIONES` (hoy solo «Panel» con `aria-current="page"`, A-01) |
| `EncabezadoPagina` | `{ subtitulo, empresa }` | `empresa` = salida de `textoEmpresa(info)` (`{ etiqueta, valor, nombre }` o `null`) |
| `BotonEjecutar` | `{ etiqueta, deshabilitado, icono, onClick }` | `aria-disabled` "true"/"false", nunca `disabled`; `sc-boton--curso` si está deshabilitado; `icono` `'spinner'` o cualquier otro (play); con `deshabilitado` el clic no llama a `onClick` |
| `FranjaError` | `{ partes }` | `partes` = `[{ texto, fuerte }]` de `textoFranja`; las fuertes en `<b>`, separadas por un espacio, dentro de un `<div>` junto al ícono; sin `role="alert"` |
| `BarraPasos` | `{ derivado, ahoraMs, congelado }` (acepta `enCurso` sin usarlo) | `derivado` = salida de `derivarPasos`. Una empresa: `div.sc-pasos__lista[role=list][aria-label="Pasos de la ejecución"]`. Varias: un `div.sc-pasos__grupo[role=group][aria-label=base o «Empresa n»]` por empresa y «Al final» con el importador, cada uno con su lista (sin `aria-label`). El contenedor lleva `sc-congelado` con `congelado`. Sub-línea: duración, «En curso · {ahoraMs − inicio}», «Pendiente», «Error · {motivoCorto}», «No corrió» o «—». Clave de segmento: `clave + empresaId` |
| `TarjetaEstado` | `{ estado, metadatos, boton, onEjecutar, franjaPartes, derivado, resumenPasos, enCurso, ahoraMs, congelado, mosaicos }` | `estado` = salida de `derivarEstadoPagina` (usa `punto`, `pulso`, `titulo`, `ayuda`); `metadatos` texto (si empieza con «Operación », los 8 caracteres siguientes van en `span.sc-mono`); `boton` = `{ etiqueta, deshabilitado, icono }`; franja solo si `franjaPartes`; `mosaicos` se pinta al final de la tarjeta (25-11) |
| `Avisos` | `{ errores, info, onCerrar }` | Las dos listas `[{ id, tipo, titulo, cuerpo }]`. Los dos contenedores (`aria-live="assertive"` y `aria-live="polite"`, `aria-atomic="false"`) existen siempre. Cerrar: botón 44×44 «Cerrar aviso», Escape dentro del aviso o, en info y éxito, el `animationend` de `cuenta` sobre `sc-aviso__cuenta` |

## `app.js` (para 25-11)

- **Estado** (`useState`, se actualiza con `act(parche)`): `respondio`, `fallo`, `es503`, `mensaje503`, `operacion`, `ultimoDatoMs`, `info`, `empresas` (`[{ id, base }]` de `/api/system/tenants`), `programa` (`tasks[0]` de `/api/schedule`), `resumen` (`data` de `/history/summary` de hoy), `ultimo` (registro completo del último terminado), `leyendo`, `lecturaFallo`, `propio` (el «botonPropio» del plan), `errores` y `avisos` (las dos listas de avisos, máximo 3 cada una). Solo `errores` y `avisos` arrancan con valor (`[]`); los demás nacen `undefined` y el código los trata como falsos.
- **Ref `r`**: `desfase` (ms; `null`/`undefined` hasta la primera respuesta 2xx con `meta.timestamp`), `visto`/`fuente` (operación en curso de la última consulta buena y su origen), `q`/`h` (número de la última consulta pedida y de la última aplicada), `n` (contador de ids de avisos), `t`/`mal` (último intento y falla por lectura), `ya`/`caido` (primera respuesta y última consulta mala), `propio` y `s` (copia del estado del último render, para las funciones que crea el primer render).
- **Funciones internas:** `ahora()` (reloj del navegador + desfase), `pide(url)` (`pedir` + desfase), `detalle(id)` (`executions[0]` del detalle o `null`), `leer(k, url, f)`, `L` (`info`, `empresas`, `programa`, `resumen`; 25-11 agrega aquí sus lecturas: historial y salud), `todas()`, `agregar(aviso)`, `cerrar(id)`, `terminar(id, source)`, `tick()` y `ejecutar()`.
- **Ciclo:** el efecto crea el intervalo con la primera consulta inmediata; `visibilitychange` lo detiene o lo reanuda con una consulta inmediata; `pagehide` y `beforeunload` lo limpian; la limpieza del efecto quita intervalo y listeners desde la misma lista `oyentes`.
- **Recargas:** primera respuesta (buena o mala) y primera buena después de S5/S6 → `todas()`; fin observado → registro, aviso, `L.resumen()` y `L.programa()`; tick bueno → `programa` vencido se marca para releer, y cada lectura marcada se reintenta si su último intento tiene 30 s o más.
- **Render:** `BarraSuperior`, `main.sc-main` con `EncabezadoPagina` y `TarjetaEstado`, y `Avisos` al final. 25-11 pone el pie después de `main` y antes de `Avisos`, y el resumen y el historial dentro de `main`.

## Vista previa: escenarios

| Escenario | Datos |
|---|---|
| `listo` | `crearRegistros()` tal cual; el más reciente es h12 (botón, correcto, 2 min 00 s) |
| `error` | + registro automático a las 11:50 (10 min antes del reloj) con el patrón de REQ-2 y `errors` de `stepErrorText` |
| `curso` | operación automática que empezó 74 s antes, 3 pasos terminados (20 s cada uno) y el 4.º abierto |
| `importando` | operación del botón con los 7 pasos terminados y el importador abierto |
| `vacio` | sin registros |
| `no-disponible` | `/api/operations/status` → 503 con `errorResult(['Servicio en mantenimiento'], 'Service unavailable')` |
| `sin-conexion` | `/api/operations/status` → 500 con texto que no es JSON |
| `clic` | como `listo`, con el clic inyectado a 1 s |
| `termina-ok` / `termina-error` | las 2 primeras consultas ven una operación (del botón / automática) en curso; desde la 3.ª ya no está y su registro (correcto / con el error de REQ-2) aparece en el historial |

El disparo exige `x-api-key: clave-vista-previa` (401 sin ella), responde 409 con operación en curso y si no crea una operación del botón que avanza un paso cada 8 s de tiempo real (64 s en total, más que el tiempo máximo de Chrome en la prueba); al terminar agrega su registro correcto. Opciones de la prueba de humo además de las del plan: `--escenario nombre`, `--recursos` (imprime la lista de peticiones) y `--guardar-dom carpeta`.

## Peso

| Archivo | Bytes |
|---|---|
| `public/js/panel/componentes.js` | 5,496 |
| `public/js/panel/app.js` | 6,948 |
| **`componentes.js` + `app.js`** | **12,444** (objetivo 10,000, no alcanzado; tope 12,500) |
| JS propio (todos los `.js` de `public/js/panel/`) | 38,766 (tope 39,000) |
| `panel.css` | 12,894 sin cambios (tope 14,000) |

`test … && echo DENTRO-DEL-TOPE` → `DENTRO-DEL-TOPE`. Comando de peso de la fase (18:20Z, salida 0):

```
634 public/ejecucion.html
12894 public/js/panel/panel.css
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
6948 public/js/panel/app.js
11693 public/js/vendor/preact.module.js
3647 public/js/vendor/hooks.module.js
1207 public/js/vendor/htm.module.js
HTML 634 CSS 12894 JS-PROPIO 38766 LIBRERIA 16547 TOTAL 68841 (menos de 80000)
```

La página queda en 68,841, bajo el tope de 71,047 para este punto. Para 25-11 quedan 234 bytes bajo los 39,000 de este plan y, con su incremento, 9,134 hasta los 47,900.

## Reglas CSS agregadas

Ninguna. El DOM sigue el contrato de 25-09 tal cual y `panel.css` no cambió. Capturas a 1366 px (`error`, `curso`, `clic`) revisadas contra `25-DESIGN-panel.dc.html`: barra, encabezado, tarjeta, franja, barra de pasos, botón con spinner y aviso en su lugar. A 500, 640 y 1024 px de ventana ningún elemento desborda (`scrollWidth` = `clientWidth`, medido con un script en la página).

## Comprobaciones adicionales (arnés desechable fuera del repo)

Con `crearVistaPrevia` y Chrome sin ventana, solo contra 127.0.0.1:

| Caso | Resultado |
|---|---|
| (a) `curso`: dos `click()` sobre el botón con `aria-disabled="true"` | 0 POST al disparo y sin aviso de 409 |
| (b) página sin la llave: clic → 401 | aviso de error «No se pudo iniciar la ejecución» con «Recarga la página e inténtalo de nuevo.» en el contenedor `assertive`; botón de vuelta con `aria-disabled="false"` |
| (c) `BarraPasos` con dos empresas (una sin base) y `congelado` | 3 grupos (`COPDAT`, «Empresa 2», «Al final»), 15 segmentos, «Paso 9 de 15: », `sc-congelado` y «En curso · 15 s» con `ahoraMs` fijo |

Enter y Espacio sobre un `<button>` nativo llegan como el mismo evento de clic, así que pasan por la misma guarda que (a). El cierre a los 6 s no se puede ver con `--virtual-time-budget` (las animaciones no avanzan): se revisa a mano en 25-12 y en zcl-rds-test en 25-13, como dice el plan.

## Criterios de aceptación medidos

| Criterio | Esperado | Medido |
|---|---|---|
| Tarea 1: humo sin `app.js` | sale con 1 | 0 de 10, `ROJO-ESPERADO` |
| `127.0.0.1` en la vista previa / en la prueba | ≥ 1 cada uno | 4 / 3 |
| `0.0.0.0` fuera de comentarios | 0 | 0 |
| `src/config`, `src/server`, `OperationManager` | 0 | 0 |
| Temporizadores fuera de las líneas `<script>` | 0 | 0 |
| Tarea 2: sintaxis y sin `innerHTML`/`dangerouslySetInnerHTML`/`setTimeout`/`setInterval` | vacío | vacío |
| `aria-disabled` / `" disabled="` | ≥ 1 / 0 | 1 / 0 |
| `aria-live="assertive"` / `aria-live="polite"` | 1 / 1 | 1 / 1 |
| «Órdenes de compra» o «Soporte» fuera de comentarios | 0 | 0 |
| Tarea 3: prueba de humo | 10 PASA, salida 0 | 10 PASA, salida 0 |
| `setInterval(` fuera de comentarios / `clearInterval(` / `visibilitychange` | 1 / ≥ 1 / ≥ 1 | 1 / 1 / 1 |
| `setTimeout` en `public/js/panel/*.js` | ninguno | ninguno |
| `3500` / `.find(` fuera de comentarios | ≥ 1 / 0 | 1 / 0 |
| `innerhtml` en el cascarón y `public/js/panel/*` | ninguno | ninguno |
| Topes y comando de peso | `DENTRO-DEL-TOPE` y salida 0 | `DENTRO-DEL-TOPE` y salida 0 (68,841) |
| Comparación de la regla 4 | `MISMO-CONJUNTO` | `MISMO-CONJUNTO` |

## Commits de las tareas

1. **Tarea 1, vista previa y prueba de humo (en rojo):** `64ba00e` (`test(25-10)`)
2. **Tarea 2, componentes:** `072ba94` (`feat(25-10)`)
3. **Tarea 3, `app.js` y recorte de `componentes.js`:** `77653c4` (`feat(25-10)`)

Los tres commits de código no llevan `Co-Authored-By` ni trailer de Notion (`git log -3 --format=%B | grep -c` → 0).

## Desviaciones del plan

### Problemas corregidos sobre la marcha

**1. [Regla 8 - Orden de recorte] `componentes.js` + `app.js` pasaban de 12,500**
- **Encontrado en:** Tarea 3, con la prueba de humo ya en verde.
- **Problema:** la primera versión sumaba 13,785 bytes (5,663 + 8,122).
- **Solución:** paso 1, comentarios: se quitó el de cabecera de `componentes.js` (lo que decía está en el commit `072ba94` y aquí) y se acortaron los de A-01 y de las lecturas. Después, código más conciso sin quitar nada: el estado inicial deja de declarar los valores falsos (solo `errores` y `avisos` arrancan con `[]`), `?.` en las lecturas, alta y baja de listeners desde una sola lista, instrucciones cortas en una línea, `textoResumenPasos` dentro de la plantilla, `M` lo toma `derivarEstadoPagina` del derivado, y la sub-línea del segmento con un mapa. Paso intermedio: 12,598. Final: 12,444. Ninguna función, estado ni texto del SPEC o de la UI-SPEC cambió; la prueba de humo, el arnés y los greps se repitieron sobre la versión final. El paso 2 del orden de recorte (CSS) no aplicaba porque el plan no editó `panel.css`. **La autorización de 90 KB no se usó.**
- **Archivos:** `public/js/panel/componentes.js`, `public/js/panel/app.js`
- **Commit:** `77653c4`

### Decisiones de detalle que el plan dejaba abiertas

1. **Lecturas después de la primera respuesta.** El plan pide las lecturas «al cargar». Salen al recibir la primera respuesta de estado, buena o mala, en lugar de en paralelo al montar: así el desfase ya se conoce y `rangoDia('hoy')` usa el día del servidor (en la vista previa, el 27/10 aunque la Mac esté en el 28). Con un 503 o una red caída igual salen, porque `/api/system/info` y las demás no dependen del estado. Cuesta una consulta de espera (milisegundos).
2. **S1a también en la carga inicial.** Mientras no se conoce el último registro (el resumen no ha llegado, o su detalle falló), `leyendo` se calcula como verdadero y la página muestra S1a «Leyendo el resultado de la última ejecución…» (o «No se pudo leer…» si la lectura falló), en lugar de S1 con «Todavía no hay ejecuciones registradas.», que sería falso durante esos milisegundos. Sin registros (`resumen.latest` nulo) es S1 con ese texto.
3. **El 200 deja la operación como vista.** Con un 200 el panel recuerda la operación como vista con origen `manual`; si termina antes de la siguiente consulta, sale igual su aviso de fin (el usuario vio el inicio en el aviso del clic). La regla «una ejecución que empieza y termina entre dos consultas no produce aviso» sigue valiendo para las que el panel no vio empezar.
4. **Respuestas fuera de orden.** Cada consulta lleva un número; la respuesta de una consulta más vieja que la última aplicada se descarta, y el clic sube el número al poner el estado optimista. Sin esto, una consulta pedida antes del POST y contestada después borraría la operación recién vista y fabricaría un fin.
5. **La franja** sale de `estado.franja`: `derivarEstadoPagina` ya llama a `textoFranja` en S4, así que `app.js` no lo importa.
6. **409 optimista:** la operación optimista lleva `operationId` vacío, así que durante esa única consulta los metadatos dicen «Operación  · {hora} · lleva 0 s». La consulta inmediata la reemplaza por la real.
7. **Vista previa:** el plan no fijaba los ids ni los tiempos de las operaciones simuladas (tabla de escenarios); `/api/schedule` responde `status: 'idle'` y los registros llevan `taskId: 'background-cycle'`. La prueba de humo revisa los textos prohibidos en todo el DOM, no solo dentro de `#app` (más estricto), y suma tres opciones de diagnóstico.

**Total:** 1 recorte de la regla 8 y 7 decisiones de detalle. Sin cambio de alcance, sin decisiones de Yahir pendientes, sin cambios a los módulos puros y sin usar la autorización de 90 KB.

## Amenazas

- **T-25-40:** grep de `innerHTML` y `dangerouslySetInnerHTML` vacío en el cascarón y en `public/js/panel/*`; la prueba de humo pinta mensajes reales del servidor («Servicio en mantenimiento» en S6, el motivo en la franja y en los avisos) como nodos de texto.
- **T-25-41:** un solo intervalo de 3.5 s, detenido con la pestaña oculta; las lecturas secundarias que fallan se reintentan como máximo cada 30 s. En la vista previa, `clic` hizo 27 peticiones en 9 s de tiempo virtual: 16 de módulos y estilos, el favicon, 4 consultas de estado y 6 de otras rutas de la API.
- **T-25-42 (accept):** sin cambios; el disparo sigue detrás de `requireApiKey` y `writeLimiter`, y (b) del arnés muestra el 401 bien tratado.
- **T-25-43:** la vista previa escucha solo en 127.0.0.1, vive en `tests/helpers` (fuera del build: `scripts/obfuscate.js` solo copia `COPY_AS_IS` y `src`, y `tests` está en `EXCLUDED`) y no carga `src/config`, `src/server` ni `OperationManager`.
- **T-25-44:** V-04 en los diez escenarios: todas las entradas de Resource Timing empiezan con el origen local.

Sin superficie nueva fuera del modelo de amenazas.

## Stubs

Ninguno que impida el objetivo del plan. `TarjetaEstado` acepta `mosaicos`, que hoy no se pasa (nada se pinta): es el punto donde 25-11 cuelga los mosaicos de información clave, como dice el plan. El resumen de hoy, el historial y el pie son del alcance de 25-11.

## Hallazgos fuera de alcance

- **D-25-02** (anotado en `deferred-items.md`): la cabecera de `scripts/obfuscate.js` (línea 7) dice que `tests/` se copia al build; el código lo excluye (líneas 27, 49 y 59). No se tocó.
- **Para 25-12:** Chrome sin ventana no baja de 500 px de ancho de ventana (a 390 px la página se acomodó a 485 px útiles y la captura se recortó). La revisión a 320 px no se puede hacer así; necesita la emulación de dispositivo de las herramientas de desarrollo o el zoom de 400 % a mano.

## Siguiente

- 25-11: usar las props y los mecanismos de arriba; agregar sus lecturas a `L`, el cambio de día y la salud en el tick, el resumen y el historial dentro de `main`, y el pie entre `main` y `Avisos`. Quedan 234 bytes bajo el tope de JS de este plan y su incremento propio de 8,900.
- 25-12 y 25-13: cierre del aviso a los 6 s y pausa con el puntero, a mano.

---
*Fase: 25-panel-de-ejecucion-con-historial-real-de-corridas*
*Completado: 2026-10-28*

## Self-Check: PASSED

- FOUND: tests/helpers/panel-preview.js, tests/helpers/panel-smoke.js, public/js/panel/componentes.js, public/js/panel/app.js, este resumen y deferred-items.md
- FOUND: 64ba00e, 072ba94, 77653c4 (rama feat/panel-ejecucion)
- Pesos coinciden con la tabla: 5,496 + 6,948 = 12,444
