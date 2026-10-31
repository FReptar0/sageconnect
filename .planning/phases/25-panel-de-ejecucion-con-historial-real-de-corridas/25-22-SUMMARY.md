---
phase: 25-panel-de-ejecucion-con-historial-real-de-corridas
plan: 22
subsystem: ui
tags: [panel, registro-cortado, wr-102, franja, barra-de-pasos, catalogo-de-motivos, jest, humo]

requires:
  - phase: 25-15
    provides: "INCOMPLETE_STEPS_TEXT en HistoryStore.js: el registro final de una ejecución que siguió después de soltar el candado"
  - phase: 25-21
    provides: "arnés de humo con 26 escenarios y el JS propio de 54,112 sobre el que crece este plan"
provides:
  - "pasos.js: esCorte, motivoCorte, motivoDelRegistro y despuesDe (puras); derivarPasos con el parámetro opcional cortado y el campo cortado del resultado; deRegistro con el corte y el motivo del corte"
  - "estado.js: en un registro cortado, una sola frase en lugar de B y C (también después de A'), A' «Después del paso N de T, …» y el resumen sin duración"
  - "textos.js y historial-ui.js: la misma A' en el aviso de fin y en la fila desplegada; sin «Mensaje del servicio» para los textos de corte"
  - "motivos.js: fila «pasos sin registrar» anclada al texto exacto de INCOMPLETE_STEPS_TEXT"
  - "prueba de humo: escenarios cortado y corte-entre (28 en total) y DETALLE_AUSENTES"
  - "UI-SPEC: regla 9 de derivación, A' y B' de la franja, la fila del catálogo y A-24..A-26; guía de operación del corte"
affects: [25-23, 25-13]

tech-stack:
  added: []
  patterns:
    - "La franja decide por el registro (motivoCorte(r)), no por el derivado: funciona igual si quien llama no pasó cortado"
    - "Un parámetro opcional y aditivo en una función compartida (derivarPasos) que solo pasa un llamador (deRegistro); la barra en vivo no cambia"

key-files:
  created: []
  modified:
    - public/js/panel/pasos.js
    - public/js/panel/estado.js
    - public/js/panel/textos.js
    - public/js/panel/historial-ui.js
    - public/js/panel/motivos.js
    - tests/panel/pasos.test.js
    - tests/panel/estado-textos.test.js
    - tests/panel/motivos-historial.test.js
    - tests/helpers/panel-preview.js
    - tests/helpers/panel-smoke.js
    - docs/OPERATIONS.md
    - .planning/phases/25-panel-de-ejecucion-con-historial-real-de-corridas/25-UI-SPEC.md

key-decisions:
  - "25-22: un registro es cortado si errors trae, en cualquier posición, Timeout, ManualForceRelease o un texto que empieza con «Pasos incompletos»; en él, lo que no tiene entrada después del último paso que empezó se ve «—» (sindatos) y lo que se saltó una falla antes del corte sigue «No corrió»"
  - "25-22: la franja de un registro cortado cambia B y C por «Lo que la ejecución hizo después del corte no quedó registrado.», que también va después de A' «Después del paso N de T, {Nombre}: …» (franja, aviso de fin y fila desplegada); «No corrió ningún paso» queda solo si no empezó ninguno"
  - "25-22: fila del catálogo anclada al texto exacto de INCOMPLETE_STEPS_TEXT (largo «la ejecución siguió después de soltar el candado», corto «pasos sin registrar»); sin «Mensaje del servicio» para los textos de corte; un registro cortado se resume sin la duración"
  - "25-22: JS propio 56,059 (+1,947; tope 56,300); página 86,172 de 90,000; la columna Detalle de la fila cerrada de un corte entre pasos sigue diciendo «No corrió ningún paso» hasta 25-23"

patterns-established:
  - "Escenario de humo con registros fijos del lado del servidor que reproducen un corte (cortado: dos registros del mismo operationId; corte-entre: uno sin paso abierto)"
  - "DETALLE_AUSENTES: textos prohibidos solo dentro de la fila desplegada, cuando otra parte de la página todavía puede decirlos"

requirements-completed: [REQ-25-02, REQ-25-07, REQ-25-08, REQ-25-10, REQ-25-12]

duration: 23min
completed: 2026-10-30
---

# Fase 25 Plan 22: el registro cortado muestra «—» después del corte, «Después del paso N de T, …» entre pasos y una sola frase en la franja (WR-102) — Resumen

**Un registro cortado ya no dice que lo de después del corte no corrió. Los pasos de después del corte se ven «—». La franja cambia «…no corrieron; el registro en Sage tampoco corrió.» por «Lo que la ejecución hizo después del corte no quedó registrado.». Un corte entre dos pasos nombra el último que empezó («Después del paso 4 de 8, Pagos: …») en la franja, el aviso y la fila desplegada. El texto de pasos incompletos se traduce («Error · pasos sin registrar»), la fila desplegada ya no muestra «Mensaje del servicio: Timeout», y el resumen de un corte no lleva duración. Jest: 9 pruebas en rojo y luego 101 de 101. Humo: 26 de 28 y luego 28 de 28.**

## Rendimiento

- **Duración:** unos 23 min de reloj, de las 03:03:15Z a las ~03:26Z (21:03 a 21:26 hora local, −06:00), sin reposos dentro de ninguna corrida (ver «Energía de la Mac»).
- **Tareas:** 3 de 3
- **Archivos:** 0 creados, 12 modificados (exactamente los de `files_modified`; `diff` contra el frontmatter del plan: vacío)
- **SHA de partida** (`git rev-parse HEAD` antes del primer edit, solo como registro): `cc94d204afb1290223c059e4bd66a197b18d5218`

## Pre-vuelo de hooks (regla 3)

`[ "${SAGECONNECT_HOOKS_BYPASS:-0}" = "1" ] && echo BYPASS-ACTIVO || echo BYPASS-AUSENTE` imprimió **`BYPASS-ACTIVO`** (~03:03Z). La variable la puso Yahir para la sesión: el agente no la puso, no la quitó y no tocó `.claude/settings.json`. Con los cinco hooks apagados, sus chequeos se hicieron a mano:

- **Redacción (regla 6, en lugar de `pre-commit-redaction`):** `25-22-redaccion.sh`, un script del scratchpad de la sesión (fuera del repo), igual al de 25-21 salvo la cabecera.
  - Lee los patrones de sus fuentes al correr: 1 del comando de HANDOFF.md §1, 4 del arreglo `PATTERNS` de `.claude/hooks/pre-commit-redaction.sh` y 6 términos de la regla de HANDOFF.md §2 («patrones: 1 + 4 + 6»).
  - Los busca sin distinguir mayúsculas en el diff preparado completo, en `git diff --cached --name-only` y en el mensaje del commit.
  - Autoprueba antes del primer commit, con el índice vacío: un mensaje de control armado en vivo con los términos de las fuentes dio `REDACCION-BLOQUEADA` (11 coincidencias, salida 1); un texto limpio dio `REDACCION-OK` (salida 0).
  - Los tres commits de las tareas imprimieron `REDACCION-OK`, cada uno encadenado con `&&` a la salida del propio script (su salida va a un archivo; nunca pasa por `tail` ni `head` antes del `&&`). Los patrones no se copian aquí.
- **Sin archivos críticos (regla 8, en lugar de `pre-edit-critical`):** `git show --format= --name-only HEAD -- src/ | grep -c .` dio **0** después de cada uno de los tres commits. Las pruebas y la vista previa solo LEEN `INCOMPLETE_STEPS_TEXT` y `SOURCELESS_ERROR_CODES` de `src/utils/HistoryStore.js`.
- **Siempre encendido (regla 7, en lugar de `pre-write-always-on`):** ver «Conteos y criterios de la Tarea 3».
- **Destructivos (en lugar de `pre-bash-destructive`):**
  - no hubo `git stash`, `reset --hard`, `rebase`, `clean`, `checkout -- .`, `rm -rf` ni push;
  - lo único que se borró fue el CSV de la regla 4 (después de cada corrida completa de Jest, `rm` de ese archivo y `rmdir` de sus dos carpetas vacías);
  - `git add` siempre con rutas explícitas; `.gitkeep` y `node_modules` sin preparar se dejaron como estaban.
- **Guardas de cada commit:** `25-22-guardas.sh` revisa el centinela del worktree (`gsd-spawn-toplevel`) contra `git rev-parse --show-toplevel`, rechaza HEAD suelto o en una rama protegida y exige `feat/panel-ejecucion`. Imprimió `GUARDAS-OK` antes de los tres commits.
- **Vista previa del orquestador:** no se usó ni se tocó (127.0.0.1, puertos 4555 a 4582). La prueba de humo usó puertos efímeros de 127.0.0.1 (55757 a 56154 en la corrida en rojo).

## Energía de la Mac

- **La Mac estaba en batería, no en corriente alterna** como decía la nota del orquestador: `pmset -g batt` dio «Battery Power, 100 %; discharging» al empezar y 90 % al cerrar. Con batería, `caffeinate -s` no tiene efecto (`PreventSystemSleep 0`); `-i` sí estaba activo (`PreventUserIdleSystemSleep 1`).
- A las 03:05:10Z el agente lanzó su propio `caffeinate -s -i -t 7200` (**PID 93638**, tope de 2 h, como permitió el orquestador). Se detiene ese PID, y solo ese, al cerrar el plan. Había otro `caffeinate -i -t 300` (PID 91660) que no es de este plan: no se tocó.
- `pmset -g log` registró un solo evento en la sesión: un «Wake from Deep Idle» a las 21:01:24 locales (03:01:24Z), antes del primer comando del plan. Ninguna corrida completa tuvo reposos ni despertares en su ventana (0 en las tres comparaciones y en las dos corridas de humo guardadas), así que el caso (c) de la regla 4 no hizo falta.
- Cada corrida completa fue con `caffeinate -i`: las de Jest, `caffeinate -i -s bash 25-22-comparar.sh <etiqueta>`; las de humo, `caffeinate -i node tests/helpers/panel-smoke.js` o `caffeinate -i bash 25-22-humo.sh <etiqueta>`.

## Línea base y comparación (regla 4)

El comando es el de la regla 4, literal: `25-22-comparar.sh` lo extrae del plan con `sed` y lo compara con `diff` contra la línea que ejecuta, en cada corrida (SHA-256 `33cd55dd…`, el mismo de los planes anteriores). El script imprime la hora, los totales del JSON y los eventos de reposo de `pmset` en la ventana, y borra el CSV. Copias de cada JSON y de cada conjunto en rojo en `corridas-25-22/<etiqueta>/` del scratchpad.

| Hora (UTC) | Qué | Totales (suites / rojas · pruebas / rojas / verdes / omitidas) | Reposos | Salida |
|---|---|---|---|---|
| 03:05:23Z–03:05:30Z | antes del primer edit (`inicio`) | 68 / 6 · 1067 / 7 / 1059 / 1 | 0 | **`MISMO-CONJUNTO`** |
| 03:20:17Z–03:20:23Z | Tarea 3, código completo, antes de su commit (`tarea3`) | 68 / 6 · 1077 / 7 / 1069 / 1 | 0 | **`MISMO-CONJUNTO`** |
| 03:22:14Z–03:22:20Z | cierre, después de los tres commits (`cierre`) | 68 / 6 · 1077 / 7 / 1069 / 1 | 0 | **`MISMO-CONJUNTO`** |

**Sin re-corridas:** no apareció ninguno de los casos (a), (b) o (c). 1,077 − 1,067 = **10 pruebas nuevas** (P-12, P-13, P-14, P-15, E-15, E-16, E-17, E-18, E-19 y M-09) y las mismas 68 suites: los totales que espera el plan (68 suites con 6 en rojo; 1,077 pruebas con 7 en rojo, 1,069 en verde y 1 omitida).

## Tarea 1 — UI-SPEC y guía (`b31ef68`)

Enmiendas puntuales en `25-UI-SPEC.md`, buscadas por nombre de sección; cada una con «(cierre de huecos 25-22, WR-102 de 25-REVIEW.md)» o, las de las decisiones nuevas, «(cierre de huecos 25-22, decisión de Yahir del 2026-10-30)»:

- **«Barra de pasos»:** la fila «Sin datos» pasa a «(cargando, sin ejecuciones o después del corte de un registro cortado, regla 9)».
- **«Reglas de derivación»:** al final de la regla 3, el motivo de un registro cortado es su motivo de corte; regla 9 nueva, «Registro cortado», con el texto del plan.
- **«Resumen de pasos»**, fila «Terminada con error»: los «Sin datos» de después del corte no cuentan, y un registro cortado siempre usa esa fila, sin duración («4 de 8 correctos», «0 de 8 correctos»).
- **«Franja de error (S4)»:** A' con sus dos formas («Después del paso {n} de {M}, {Nombre}: …» y «No corrió ningún paso: …»), B' nueva entre C y E, y el párrafo con la regla de B' y los dos ejemplos aprobados.
- **«Motivos de error»:** la fila de pasos incompletos después de la de `ManualForceRelease`, y en el párrafo, que la fila de detalle no lleva «Mensaje del servicio» para los códigos de corte ni para el texto de pasos incompletos.
- **«Detalle de una ejecución (fila desplegada)»:** fila «Registro cortado sin paso con error (regla 9)».
- **«Avisos»**, fila «Termina cualquiera con error»: la forma del registro cortado en el que empezó al menos un paso.
- **«Supuestos y decisiones»:** A-10 pasa a «8 patrones conocidos (el 8.º, pasos incompletos, …)»; filas A-24, A-25 y A-26 con el texto del plan.
- **«Trazabilidad»:** REQ-2 con «y regla 9 (registro cortado)».

`docs/OPERATIONS.md`, viñeta **Steps** (en inglés y citando la página tal cual): cómo se ve una ejecución cortada por el auto-release de 14 min o por «Forzar liberación» ("—" en lugar de "No corrió"; el paso abierto con "Error · tiempo máximo agotado", "Error · liberada a mano" o "Error · pasos sin registrar"; la frase de la franja); que un corte entre pasos empieza con "Después del paso N de T, …" en la franja, el aviso y la fila desplegada; y que antes de repetir a mano un paso de después del corte (por ejemplo, el registro en Sage) hay que revisar `ForResponse.log` y `ChildProcess.log` de esa ejecución. Nada sobre la columna Detalle de la fila cerrada (la suma 25-23).

| Criterio | Al planear | Salida |
|---|---|---|
| Verificación automática | — | **`DOC-OK`** |
| UI-SPEC: `WR-102` / la frase / «Registro cortado» / `\| A-24 \|` / `\| A-25 \|` / `\| A-26 \|` / «Después del paso {n} de {M}» / «pasos sin registrar» | 0 cada uno | **9 / 2 / 4 / 1 / 1 / 1 / 4 / 2** |
| UI-SPEC: «7 patrones conocidos» (= 0) | 1 | **0** |
| `docs/OPERATIONS.md`: la frase / «Después del paso» | 0 / 0 | **1 / 1** |
| `git show --format= --name-only HEAD -- public/ src/ tests/ \| grep -c .` (= 0) | — | **0** |
| Redacción | — | `REDACCION-OK` |

## Tarea 2 — pruebas en rojo (`be40da7`)

- **Jest**, solo líneas agregadas al final de cada archivo:
  - `tests/panel/pasos.test.js`: `describe('pasos.js — registro cortado (WR-102)')` con P-12..P-15. Dentro del `describe` se requieren `INCOMPLETE_STEPS_TEXT` y `SOURCELESS_ERROR_CODES` de `src/utils/HistoryStore` y `estado.js`.
  - `tests/panel/estado-textos.test.js`: después de E-14 y sin `guarda()`, `describe('estado.js — registro cortado (E-15, WR-102)')` con E-15..E-19, `corte(errors, steps)` y la frase como constantes, con el comentario de una línea del plan encima.
  - `tests/panel/motivos-historial.test.js`: `describe('motivos.js — pasos incompletos (25-22)')` con M-09, que requiere `INCOMPLETE_STEPS_TEXT` dentro del `describe`.
- **Vista previa** (`tests/helpers/panel-preview.js`): `require` de `INCOMPLETE_STEPS_TEXT` junto al de `HistoryQuery`; `OP_CORTADO` y `OP_CORTE_ENTRE` con su comentario; `'cortado', 'corte-entre'` al final de `ESCENARIOS`, en una línea propia; y las dos ramas de datos del plan junto a la de `reinicio`. Los datos son fijos y del lado del servidor, sin temporizadores. La cabecera suma 25-22 a la lista de planes y la viñeta «25-22 (WR-102): …».
- **Prueba de humo** (`tests/helpers/panel-smoke.js`): `ESPERADOS`, `MINIMOS`, `AUSENTES` y `DETALLE` de los dos escenarios, como dice `<behavior>`; las dos opciones `conAbrir: true` en `OPCIONES` (sin `PRESUPUESTO` propio); `DETALLE_AUSENTES = { 'corte-entre': ['No corrió ningún paso'] }`; `revisarDetalle(texto, textos, ausentes = [])`, a la que `revisar` le pasa `DETALLE_AUSENTES[escenario]`; y la cabecera.

**Jest en rojo** (03:13:52Z–03:13:53Z, `caffeinate -i npx jest tests/panel --json`): `Tests: 9 failed, 92 passed, 101 total`. Fallan exactamente las 9 del plan, y E-18 y todo lo demás pasan:

```
ROJA panel/estado-textos.test.js :: E-15 … :: expect(received).toEqual(expected)
ROJA panel/estado-textos.test.js :: E-16 … :: expect(received).toEqual(expected)
ROJA panel/estado-textos.test.js :: E-17 … :: expect(received).toContain(expected)
ROJA panel/estado-textos.test.js :: E-19 … :: expect(received).toEqual(expected)
ROJA panel/motivos-historial.test.js :: M-09 … :: expect(received).toBe(expected)
ROJA panel/pasos.test.js :: P-12 … :: TypeError: p.motivoCorte is not a function
ROJA panel/pasos.test.js :: P-13 … :: expect(received).toEqual(expected)
ROJA panel/pasos.test.js :: P-14 … :: expect(received).toMatchObject(expected)
ROJA panel/pasos.test.js :: P-15 … :: TypeError: p.despuesDe is not a function
```

**Prueba de humo en rojo** (03:14:00Z–03:14:30Z, `caffeinate -i bash 25-22-humo.sh t2-rojo`; salida 1): `PASA` en los 26 de antes (cada uno con todas sus peticiones al origen local), y:

```
FALLA cortado: falta «Paso 2 de 8, Facturas: la ejecución siguió después de soltar el candado.»; falta «Lo que la ejecución hizo después del corte no quedó registrado.»; falta «Error · pasos sin registrar»; «<span class="sc-seg__sub">—</span>» aparece 0 veces (mínimo 12); todavía dice «no corrieron»; todavía dice «tampoco corrió»; todavía dice «<span class="sc-seg__sub">No corrió</span>»; la fila desplegada no dice «Paso 2 de 8, Facturas: la ejecución siguió después de soltar el candado.»; la fila desplegada no dice «<span class="sc-seg__sub">—</span>»
FALLA corte-entre: falta «<b>Después del paso 4 de 8, Pagos: se agotó el tiempo máximo de la ejecución.</b>»; falta «Lo que la ejecución hizo después del corte no quedó registrado.»; «<span class="sc-seg__sub">—</span>» aparece 0 veces (mínimo 8); todavía dice «no corrieron»; todavía dice «<span class="sc-seg__sub">No corrió</span>»; todavía dice «Mensaje del servicio»; todavía dice «4 de 8 correctos · »; la fila desplegada no dice «Después del paso 4 de 8, Pagos: se agotó el tiempo máximo de la ejecución.»; la fila desplegada no dice «<span class="sc-seg__sub">—</span>»; la fila desplegada todavía dice «No corrió ningún paso»
26 de 28 escenarios pasan
```

Es exactamente el rojo medido al planear, en los dos escenarios.

**Verificación automática literal** (03:14:50Z–03:15:15Z, en `bash -c`): `26 de 28 escenarios pasan`, **`HUMO-ROJO-ESPERADO`**, `Tests: 9 failed, 92 passed, 101 total` y **`JEST-ROJO-ESPERADO`**.

| Criterio | Salida |
|---|---|
| Líneas quitadas de las tres suites de Jest por los commits del plan (`git log -p … --grep …`, = 0) | **0** |
| Temporizadores en líneas de código de `panel-preview.js` fuera de un `<script>` (= 0) | **0** |
| `innerhtml` en líneas de código de `panel-preview.js` (= 0) | **0** |
| `git show --format= --name-only HEAD -- public/ src/ \| grep -c .` en ese commit (= 0) | **0** |

En los dos ayudantes sí cambiaron líneas existentes, como pide el plan: en `panel-preview.js`, 1 (la línea de la lista de planes de la cabecera); en `panel-smoke.js`, 4 (la línea de la lista de planes, la llamada de `revisar` a `revisarDetalle` y la firma de `revisarDetalle` con su JSDoc).

## Tarea 3 — implementación (`bd6df9c`)

- **`public/js/panel/pasos.js`:**
  - `CORTE` (sin bandera `g`) reconoce exactamente `Timeout`, exactamente `ManualForceRelease` o un texto que empieza con `Pasos incompletos`; su comentario nombra `HistoryStore.js`.
  - `esCorte(e)` aplica la expresión regular sobre `e`. `motivoCorte(r)` devuelve el primer elemento de `r.errors` que es de corte, o `undefined` (también sin objeto o sin arreglo).
  - `motivoDelRegistro(r)` es `motivoCorte(r)` o, si no hay corte, el primer error. Su comentario cita la regla 3 de la UI-SPEC.
  - `derivarPasos` gana el parámetro opcional y aditivo `cortado`. Después del importador, `u` es la mayor `posicion` entre los segmentos con `inicio` (0 si ninguno), y cada `nocorrio` con `posicion > u` pasa a `sindatos`. Los conteos del `return` ya salen después, y el `return` lleva además `cortado: !!cortado`.
  - `despuesDe(r, d, varias)` va después de `nombreCon`: con corte y con `d`, «Después del paso » + la posición del último segmento con `inicio` + « de » + `d.total` + «, » + `nombreCon(u, varias)` + «: »; si no, `''`.
  - `deRegistro` pasa `cortado: !!motivoCorte(r)` y `motivoRegistro: motivoDelRegistro(r)`.
- **`public/js/panel/estado.js`:**
  - importa `motivoCorte`, `despuesDe` y `motivoDelRegistro`;
  - `textoResumenPasos` usa la forma con partes con `d.conError || n || d.cortado`;
  - `textoFranja` calcula `v` y `a = !s && despuesDe(r, d, v)`; sin paso con error, A es `a || 'No corrió ningún paso: '` con el motivo `motivoDelRegistro(r)`. Si `motivoCorte(r) && (g || a)`, va la frase; si no (`else if (g)`), el bloque de B y C de siempre, sin cambios.
- **`public/js/panel/textos.js`:** `avisoFin` con `v` junto a `d`, `s` y `k`, `despuesDe(r, d, v) || NINGUNO` y `motivoDelRegistro(r)`. `textoDetalleFila` no cambia.
- **`public/js/panel/historial-ui.js`** (solo el `import` de `./pasos.js` y `DetalleEjecucion`):
  - sin segmentos con error en un registro que falló, `l = [{ error: motivoDelRegistro(r) }]`;
  - la línea sin nombre empieza con `despuesDe(r, d, varias) || 'No corrió ningún paso: '`;
  - «Mensaje del servicio» solo con `e && m != e && !esCorte(e)`.
- **`public/js/panel/motivos.js`:** después de la fila de `ManualForceRelease`, la fila anclada al texto exacto (`^…$`) con el largo y el corto aprobados, y su comentario que nombra `INCOMPLETE_STEPS_TEXT` de `HistoryStore.js`.

**Verificación automática literal** (03:18:12Z–03:18:39Z, en `bash -c`): el bucle de sintaxis no imprimió nada; `npx jest tests/panel tests/api/panel-assets.test.js` dio **7 suites en verde, 108 de 108** (101 de `tests/panel` y 7 de `panel-assets`); y la prueba de humo salió con 0: **`28 de 28 escenarios pasan`**.

### La página, antes y después (DOM guardado de las corridas `t2-rojo` y `t3-verde`)

**`cortado`** (la ejecución de la revisión: empezó a las 11:30, la cortó el auto-release a los 14 min con Facturas abierto y terminó a los 25; la tarjeta y la primera fila son el registro final, con el texto de pasos incompletos):

| Lugar | Antes | Después |
|---|---|---|
| Franja | «**Paso 2 de 8, Facturas: Pasos incompletos: la ejecución siguió después de soltar el candado.** Los pasos 3 a 7 de COPDAT no corrieron; el registro en Sage tampoco corrió. La siguiente ejecución vuelve a correr todos los pasos.» | «**Paso 2 de 8, Facturas: la ejecución siguió después de soltar el candado.** Lo que la ejecución hizo después del corte no quedó registrado. La siguiente ejecución vuelve a correr todos los pasos.» |
| Resumen de pasos | «1 de 8 correctos · 1 con error · 6 no corrieron» | «1 de 8 correctos · 1 con error» |
| Sub-textos de la barra (tarjeta) | «18 s», «Error · Pasos incompletos: la ejecución …», 6 × «No corrió» | «18 s», «Error · pasos sin registrar», 6 × «—» |
| Sub-textos de la barra (fila abierta) | los mismos (12 «No corrió» entre las dos) | los mismos (12 «—» entre las dos) |
| Fila desplegada | «Paso 2 de 8, Facturas: Pasos incompletos: la ejecución siguió después de soltar el candado.» | «Paso 2 de 8, Facturas: la ejecución siguió después de soltar el candado.», sin «Mensaje del servicio» |
| Columna Detalle de la fila cerrada | «Facturas: Pasos incompletos: la ejecución siguió después de soltar el candado» | «Facturas: la ejecución siguió después de soltar el candado» (por la fila nueva del catálogo) |
| Mosaico «Último error» | «11:30:00 · Facturas: Pasos incompletos: la ejecución …» | «11:30:00 · Facturas: pasos sin registrar» |

**`corte-entre`** (empezó a las 11:40; Pagos terminó a los 12 min y el auto-release la cortó a los 14, sin paso abierto):

| Lugar | Antes | Después |
|---|---|---|
| Franja | «**No corrió ningún paso: se agotó el tiempo máximo de la ejecución.** La siguiente ejecución vuelve a correr todos los pasos.» | «**Después del paso 4 de 8, Pagos: se agotó el tiempo máximo de la ejecución.** Lo que la ejecución hizo después del corte no quedó registrado. La siguiente ejecución vuelve a correr todos los pasos.» |
| Resumen de pasos | «4 de 8 correctos · 4 no corrieron» | «4 de 8 correctos» (sin duración) |
| Sub-textos de la barra (tarjeta y fila abierta) | 4 × «3 min 00 s» y 4 × «No corrió», en cada una | 4 × «3 min 00 s» y 4 × «—», en cada una (8 «—») |
| Fila desplegada | «No corrió ningún paso: se agotó el tiempo máximo de la ejecución.» y «Mensaje del servicio: Timeout» | «Después del paso 4 de 8, Pagos: se agotó el tiempo máximo de la ejecución.», sin «Mensaje del servicio» |
| Columna Detalle de la fila cerrada | «No corrió ningún paso: se agotó el tiempo máximo de la ejecución» | **igual** (lo cierra 25-23; ver «Lo que queda para 25-23») |
| Mosaico «Último error» | «11:40:00 · tiempo máximo agotado» | igual |

**Control `error`** (un registro sin corte): la franja sigue diciendo «Los pasos 3 a 7 de COPDAT no corrieron; el registro en Sage sí.», el resumen «2 de 8 correctos · 1 con error · 5 no corrieron» y la barra sus 5 «No corrió», antes y después.

### Conteos y criterios de la Tarea 3

Conteos en las líneas que no son comentario (`grep -vE '^[[:space:]]*(//|/?\*)' … | grep -o -- … | wc -l`); al planear daban 0:

| Archivo | Texto | Mínimo | Salida |
|---|---|---|---|
| `pasos.js` | `motivoCorte` / `cortado` / `esCorte` / `motivoDelRegistro` / `despuesDe` | 4 / 5 / 2 / 2 / 1 | **4 / 5 / 2 / 2 / 1** |
| `estado.js` | `motivoCorte` / `despuesDe` / `motivoDelRegistro` / `d\.cortado` | 2 / 2 / 2 / 1 | **2 / 2 / 2 / 1** |
| `estado.js` | la frase (`grep -cF`, = 1) | 1 | **1** |
| `textos.js` | `despuesDe` / `motivoDelRegistro` | 2 / 2 | **2 / 2** |
| `historial-ui.js` | `esCorte` / `despuesDe` / `motivoDelRegistro` | 2 / 2 / 2 | **2 / 2 / 2** |
| `motivos.js` | `'pasos sin registrar'` / `'la ejecución siguió después de soltar el candado'` (`grep -cF`, = 1) | 1 / 1 | **1 / 1** |

| Criterio | Salida |
|---|---|
| Criterio de literales, extraído del plan con `sed` (B = `bd6df9c`, B^ = `be40da7`, E = `bd6df9c`) | **`LITERALES-OK`** en `bash` y en `zsh -f`; antes del commit, la simulación sobre el árbol de trabajo listó exactamente los cuatro literales aprobados |
| Archivos de `public/` en los commits del plan | exactamente `estado.js`, `historial-ui.js`, `motivos.js`, `pasos.js` y `textos.js`; los de `src/`: **0** |
| `setInterval(` en código de `app.js` (= 1) | **1** |
| Archivos de `public/js/panel/` con `setTimeout` o `localStorage.setItem` en código | **ninguno** |
| `innerhtml` en `public/ejecucion.html` y `public/js/panel/*` | **ninguno** |
| Expresiones regulares nuevas con bandera `g` | **0** |
| Comentarios nuevos al final de una línea de código | **0** |
| `npx jest tests/panel/vendor-integridad.test.js` (03:20:16Z) | **3 de 3**; `public/js/vendor/`, `ciclo.js`, `app.js` y `componentes.js` sin diferencias |
| Comparación | **`MISMO-CONJUNTO`**, con 10 pruebas más que la previa al primer edit |

**Siempre encendido:** `pasos.js`, `estado.js`, `textos.js` y `motivos.js` siguen puros, sin DOM, sin estado de módulo mutable y sin temporizadores; `derivarPasos` solo cambia el estado de los segmentos que acaba de crear. En `historial-ui.js` cambiaron dos expresiones de `DetalleEjecucion` y su `import`, sin estado, oyentes ni efectos. No hay peticiones nuevas.

### Peso (regla 11)

Comando de peso, idéntico al de 25-11 a 25-21 (`25-22-peso.sh` lo extrae del plan y lo compara con `diff`; SHA-256 `52a5cacc…`), con salida 0:

```
EXTRA public/js/panel/ciclo.js
634 public/ejecucion.html
12932 public/js/panel/panel.css
2398 public/js/panel/formatos.js
1387 public/js/panel/rangos.js
2091 public/js/panel/motivos.js
3236 public/js/panel/historial.js
4984 public/js/panel/pasos.js
6096 public/js/panel/estado.js
4438 public/js/panel/textos.js
248 public/js/panel/vista.js
1689 public/js/panel/iconos.js
2043 public/js/panel/api.js
5496 public/js/panel/componentes.js
10996 public/js/panel/app.js
6598 public/js/panel/historial-ui.js
1827 public/js/panel/resumen-ui.js
2532 public/js/panel/ciclo.js
11693 public/js/vendor/preact.module.js
3647 public/js/vendor/hooks.module.js
1207 public/js/vendor/htm.module.js
HTML 634 CSS 12932 JS-PROPIO 56059 LIBRERIA 16547 TOTAL 86172 (menos de 90000)
```

`EXTRA public/js/panel/ciclo.js` es lo esperado: el comando lo suma a JS-PROPIO. La línea de topes del plan imprimió **`DENTRO-DEL-TOPE`**.

| Medida | Al empezar (= cierre de 25-21) | Real | Prototipo del plan | Tope duro |
|---|---|---|---|---|
| JS propio | 54,112 | **56,059** (+1,947) | 56,080 (+1,968); objetivo +1,970 | ≤ 56,300 (241 de margen) |
| `pasos.js` | 3,766 | 4,984 (+1,218) | +1,224 | — |
| `estado.js` | 5,729 | 6,096 (+367) | +373 | — |
| `motivos.js` | 1,852 | 2,091 (+239) | +248 | — |
| `historial-ui.js` | 6,510 | 6,598 (+88) | +88 | — |
| `textos.js` | 4,403 | 4,438 (+35) | +35 | — |
| `panel.css` | 12,932 | 12,932 (sin cambio) | — | ≤ 14,000 |
| `ejecucion.html` | 634 | 634 (sin cambio) | — | ≤ 1,500 |
| Página | 84,225 | **86,172** | 86,193 | < 90,000 |

No hubo que recortar nada ni subir ningún tope. A 25-23 le quedan 641 bytes hasta su tope de JS propio (56,700).

## Todas las corridas de humo y de Jest

| Hora (UTC) | Comando | Resultado |
|---|---|---|
| 03:05:23Z–03:05:30Z | comparación `inicio` | `MISMO-CONJUNTO`; 68 / 1067 |
| 03:13:52Z–03:13:53Z | `caffeinate -i npx jest tests/panel --json` | 9 en rojo de 101, las del plan |
| 03:14:00Z–03:14:30Z | `caffeinate -i bash 25-22-humo.sh t2-rojo` | salida 1; 26 de 28 |
| 03:14:50Z–03:15:15Z | verificación literal de la Tarea 2 | `HUMO-ROJO-ESPERADO`, `JEST-ROJO-ESPERADO` |
| 03:18:12Z–03:18:39Z | verificación literal de la Tarea 3 | sintaxis limpia, 108 de 108, 28 de 28, salida 0 |
| 03:18:46Z–03:19:10Z | `caffeinate -i bash 25-22-humo.sh t3-verde` | salida 0; 28 de 28 |
| 03:20:16Z | `caffeinate -i npx jest tests/panel/vendor-integridad.test.js` | 3 de 3 |
| 03:20:17Z–03:20:23Z | comparación `tarea3` | `MISMO-CONJUNTO`; 68 / 1077 |
| 03:21:41Z–03:22:08Z | verificación de cierre: Jest de `tests/panel` y `panel-assets`, humo y peso | 108 de 108; 28 de 28; peso con salida 0 y `DENTRO-DEL-TOPE` |
| 03:22:14Z–03:22:20Z | comparación `cierre` | `MISMO-CONJUNTO`; 68 / 1077 |

Ninguna corrida tuvo un rojo por tiempo ni un reposo encimado.

## Commits de las tareas

| Tarea | Commit | Tipo | Archivos | Co-Authored-By |
|---|---|---|---|---|
| 1 | `b31ef68` | `docs(25-22)` | `25-UI-SPEC.md`, `docs/OPERATIONS.md` | sí |
| 2 | `be40da7` | `test(25-22)` | las tres suites de `tests/panel/`, `tests/helpers/panel-preview.js` y `tests/helpers/panel-smoke.js` | no |
| 3 | `bd6df9c` | `fix(25-22)` | `pasos.js`, `estado.js`, `textos.js`, `historial-ui.js` y `motivos.js` | no |

Ningún commit lleva trailer de Notion ni borró archivos. El cuerpo del `fix` explica el porqué, el cambio aditivo de `derivarPasos` (el parámetro opcional `cortado` y el campo `cortado` del resultado), las cuatro exportaciones nuevas de `pasos.js` y la auditoría de llamadores, y dice que no hay temporizadores, oyentes, estado de módulo ni peticiones nuevas (HANDOFF §8).

### Auditoría de llamadores (en el cuerpo del `fix`)

`command grep` sobre `public/js/panel/*.js`. Fuera de `public/js/panel/`, solo las pruebas los usan. Ninguna firma cambió:

- **`derivarPasos`:** `app.js:140`, la barra en vivo, con `enCurso: true` y sin `cortado`, así que no cambia; y `deRegistro` (`pasos.js:67`).
- **`deRegistro`:** `app.js:73` (aviso de fin), `app.js:140` (barra del último registro), `estado.js:50` y `textos.js:27` (`derivado || deRegistro(r)`) e `historial-ui.js:25` (fila desplegada).
- **`textoFranja`:** `estado.js:33` (S4, con el derivado de `app.js`).
- **`textoResumenPasos`:** `app.js:146`. **`avisoFin`:** `app.js:73`.
- **`DetalleEjecucion`:** `historial-ui.js:49` (`TablaHistorial`).
- **Consumidores del catálogo:**
  - `motivoLargo`: la franja (`estado.js:54`), el aviso (`textos.js:30`), la columna Detalle (`textos.js:36`) y la fila desplegada (`historial-ui.js:29`);
  - `motivoCorto`: el mosaico «Último error» (`textos.js:54`) y la sub-línea del segmento (`componentes.js:33`).
  - La fila nueva solo casa con el texto exacto. Por eso cambian solo los lugares que muestran el texto de pasos incompletos: la columna Detalle y el mosaico de `cortado`, en la tabla de arriba. Los demás mensajes se traducen igual que antes.

Las líneas de `app.js` que cita el plan (73, 138 y 144) hoy son 73, 140 y 146: 25-21 agregó dos líneas antes de la barra.

## Decisiones que implementa este plan

- **Yahir, 2026-10-30, WR-102, respuesta textual «Después del corte (Recomendado)»:** los pasos de después del corte se ven «—» (`sindatos`) en lugar de «No corrió», y la franja cambia «…no corrieron» y «el registro en Sage tampoco corrió» por una sola frase, exactamente «Lo que la ejecución hizo después del corte no quedó registrado.».
- **Yahir, 2026-10-30, corte entre pasos, respuesta textual «Después del paso N… (Recomendado)»:** en un registro cortado sin paso a medias en el que sí corrió al menos uno, la franja, el aviso y la fila desplegada dicen «Después del paso N de T, {Nombre}: {motivo}.», con «{Nombre} ({empresa})» si hay varias empresas. «No corrió ningún paso: …» queda solo para cuando no corrió ninguno.
- **Yahir, 2026-10-30, motivo corto, respuesta textual ««pasos sin registrar» (Recomendado)»:** fila nueva del catálogo para el texto de pasos incompletos de 25-15, con el largo «la ejecución siguió después de soltar el candado» y el corto «pasos sin registrar».
- **Orquestador, 2026-10-30, decisión técnica:** la fila desplegada no muestra «Mensaje del servicio» para `Timeout`, `ManualForceRelease` ni el texto de pasos incompletos. Antes de este plan salía «Mensaje del servicio: Timeout» en `corte-entre`. Hay prueba roja antes y verde después, en `AUSENTES` de `corte-entre`.
- **Revisor de planes, corrección:** un registro cortado se resume sin la duración, como la fila «Terminada con error» de la UI-SPEC: «7 de 8 correctos» y «0 de 8 correctos» en P-13, «4 de 8 correctos» en E-19 y en `corte-entre`.

**El número del ejemplo.** El ejemplo que vio Yahir decía «Después del paso 3 de 8, Pagos». En el orden real, Pagos es el paso **4** de 8. Las pruebas (P-15 y E-19) y la pantalla (`corte-entre`) usan el número real, «Después del paso 4 de 8, Pagos: …», sin cambiar la decisión: el ejemplo ilustraba la forma.

**Simplificación deliberada de «una sola frase».** En un corte con un paso fallido antes (E-17: Facturas falló y después el auto-release cortó el registro en Sage abierto), la franja ya no dice que los pasos que se saltó la falla no corrieron. La barra y el resumen sí lo dicen: «No corrió» en los pasos 3 a 7 y «5 no corrieron». La franja queda «Paso 2 de 8, Facturas: el portal no respondió en 30 s. Lo que la ejecución hizo después del corte no quedó registrado. Hay 1 error más en esta ejecución; ábrela en el historial para verlo. La siguiente ejecución vuelve a correr todos los pasos.».

## Desviaciones del plan

En el comportamiento, ninguna: las tres tareas se ejecutaron como están escritas y cada criterio salió con el valor que pide el plan. Hay cinco notas.

1. **La coma de la fila de `ManualForceRelease` en `motivos.js`.** La regla 9 prohíbe tocar en `motivos.js` cualquier cosa fuera de la fila nueva del catálogo. Esa fila era la última de `TABLA` y no tenía coma, y la fila nueva va después. La línea de `ManualForceRelease` ganó una coma final, que es parte de agregar la fila: no cambia ningún comportamiento ni ningún texto.
2. **Un caso más en P-15:** además de `d` en `null`, P-15 prueba `d` en `false`, que es lo que `DetalleEjecucion` pasa cuando el registro no trae pasos. Es aditivo.
3. **Energía:** la Mac estaba en batería y no en corriente alterna; con batería, el `-s` del `caffeinate` propio no tiene efecto (ver «Energía de la Mac»). No hubo reposos dentro de ninguna corrida.
4. **Guarda de rama:** la lista permitida `worktree-agent-*` del protocolo de commits es para agentes en paralelo. Este ejecutor corre en serie sobre la rama que designó el orquestador, así que la guarda revisó el centinela, las ramas protegidas y `feat/panel-ejecucion`, como en 25-20 y 25-21.
5. **Atribuciones de más en la UI-SPEC.** El párrafo de «Mensaje del servicio» lleva «(cierre de huecos 25-22, WR-102 de 25-REVIEW.md; decisión técnica del orquestador del 2026-10-30)», y la fila del resumen, «(corrección del revisor de planes; …)». Son las dos formas de etiqueta del plan más quién tomó la decisión.

### Decisiones de detalle que el plan dejaba abiertas

- **`despuesDe` toma el último segmento con `inicio` con `filter(…).at(-1)`**, no con `findLast`, que no se usa en ningún otro lugar del panel. `.at` ya lo usa `estado.js`.
- **`esCorte` aplica la expresión regular directamente** (`CORTE.test(e)`). `null`, `undefined` y `''` dan `false` (P-12). El servidor siempre guarda textos en `errors`.
- **En `cortado`, los dos registros llevan los mismos pasos en dos arreglos distintos** (`lista()` se llama dos veces), para que ningún registro comparta el objeto del otro.
- **En `panel-smoke.js`**, `MINIMOS` y `OPCIONES` (objetos de una sola línea) crecen con `Object.assign`, sin tocar su línea. `AUSENTES` y `DETALLE` crecen dentro del literal, como en 25-17 a 25-19.
- **En `docs/OPERATIONS.md`**, los tres puntos van como frases de la misma viñeta **Steps**: la guía no usa listas anidadas.

## Lo que queda para 25-23

En el DOM de `corte-entre` después de este plan, la columna Detalle de la fila cerrada sigue diciendo «No corrió ningún paso: se agotó el tiempo máximo de la ejecución», en el texto y en su `title`: son las 2 apariciones de «No corrió ningún paso» que quedan en la página. Al lado, la columna Pasos dice «4 de 8». La franja, el aviso y la fila desplegada ya dicen «Después del paso 4 de 8, Pagos: …».

Esa columna sale del registro compacto del servidor (`toCompactRecord`, en `src/utils/HistoryQuery.js`). En un corte entre pasos, `failedStep` es `null`, porque no hay paso con error, ni `stuckOnStep`, ni paso abierto, y ese registro no trae el último paso que empezó. 25-23 lo agrega y la columna Detalle lo usa. Por eso aquí «No corrió ningún paso» solo se prohíbe dentro de la fila desplegada (`DETALLE_AUSENTES`); 25-23 lo suma a `AUSENTES`. Es el riesgo aceptado T-25-96 del modelo de amenazas.

El mosaico «Último error» de `corte-entre` dice «11:40:00 · tiempo máximo agotado», sin nombre de paso, por la misma razón (`failedStep` en `null`). No afirma que no corrió nada; se anota por si 25-23 quiere tratarlo igual.

## Fuera de alcance (dicho en el SUMMARY)

- La columna Detalle de la fila cerrada de un corte entre pasos: la hace 25-23.
- D-25-03, el arreglo estructural de WR-01.
- IN-51 a IN-56 de `25-REVIEW.md`.

## Modelo de amenazas

| Amenaza | Mitigación | Prueba |
|---|---|---|
| T-25-92 (dato falso en la barra, el resumen, la franja, el aviso y la fila desplegada de un registro cortado) | «—» después del corte, una sola frase en lugar de B y C, «Después del paso…» entre pasos y el resumen sin duración | P-13, P-15, E-15..E-17, E-19; humo `cortado` y `corte-entre` |
| T-25-93 (acción manual duplicada por «el registro en Sage tampoco corrió») | la franja ya no lo afirma; la guía manda revisar `ForResponse.log` y `ChildProcess.log` antes de repetir a mano | E-15..E-17; `AUSENTES` de `cortado` («tampoco corrió»); `docs/OPERATIONS.md` |
| T-25-94 (motivo equivocado en el paso abierto y en A') | `motivoDelRegistro` da el motivo del corte | P-14 (el importador abierto sale con `Timeout` aunque `errors[0]` sea de Facturas), E-19 |
| T-25-95 (XSS) | los mismos nodos de texto de Preact; sin `innerHTML`; los cuatro literales son fijos | conteos de `innerhtml` en 0; `LITERALES-OK` |
| T-25-96 (residual en la columna Detalle de la fila cerrada) | aceptado hasta 25-23 | DOM de `corte-entre` (arriba) |

No hay superficie nueva fuera del modelo: ni rutas, ni red, ni archivos. La página pide lo mismo de siempre. Los escenarios nuevos viven solo en `tests/`, que no viaja al build.

## Stubs

Ninguno. El barrido de `TODO`, `FIXME`, `placeholder`, `coming soon` y `not available` sobre las líneas agregadas por los tres commits dio 3 coincidencias. Las tres son la palabra «todos» («…correr todos los pasos.»), que contiene «TODO» sin distinguir mayúsculas: ningún stub.

## Cumplimiento de las puertas TDD

La Tarea 2 tiene `tdd="true"`:

- **RED** en `be40da7` (`test(25-22)`): Jest en rojo exactamente en las 9 pruebas del plan (E-18 en verde) y humo en rojo exactamente en `cortado` y `corte-entre`, con 26 de 28.
- **GREEN** en `bd6df9c` (`fix(25-22)`): Jest del panel 101 de 101 (108 con `panel-assets`) y humo 28 de 28.
- Sin REFACTOR. El GREEN es un `fix` y no un `feat`, como manda la regla 5 para un cierre de hueco.

## Siguiente

- **25-23** (ola 12): el registro compacto del servidor trae el último paso que empezó, y la columna Detalle de la fila cerrada dice «Después del paso N de T, …». Su tope de JS propio es 56,700, con 641 bytes disponibles desde aquí.
- **25-13 sigue en espera** por decisión de Yahir: faltan las condiciones del SPEC «Entrega». La fase no se cierra.
- **Nada en servidores:** este plan no se desplegó ni tocó el repo del build ni ningún servidor.
- **Arnés de humo:** 28 escenarios. Los textos que la página todavía puede decir en otro lugar se prohíben solo dentro de la fila desplegada (`DETALLE_AUSENTES`).
- **Vista previa:** el orquestador reinicia su lanzador después de este plan, para que Yahir vea `cortado` y `corte-entre` en vivo.

## Self-Check: PASSED

- FOUND: los 12 archivos de `files_modified` (`25-UI-SPEC.md`, `docs/OPERATIONS.md`, las tres suites de `tests/panel/`, `panel-preview.js`, `panel-smoke.js` y los cinco módulos de `public/js/panel/`).
- FOUND: `b31ef68` (docs), `be40da7` (test) y `bd6df9c` (fix). Los dos de código van sin `Co-Authored-By` y el de documentación con él; el `test` va antes del `fix` en la historia.
- Artefactos del frontmatter del plan: `export function despuesDe`, la frase en `estado.js`, `despuesDe(r, d, v) || NINGUNO`, `!esCorte(e)`, `'pasos sin registrar'`, E-19, P-15, M-09, `corte-entre` y `WR-102`, todos presentes. También los cinco `key_links` (`cortado: !!motivoCorte(r)`, `motivoCorte(r) && (g || a)`, `despuesDe(r, d, ` en `textos.js` y en `historial-ui.js`, `d.cortado`, e `INCOMPLETE_STEPS_TEXT` en P-12 y M-09).
- `MISMO-CONJUNTO` en las tres comparaciones; `DOC-OK`; `HUMO-ROJO-ESPERADO` y `JEST-ROJO-ESPERADO`; `LITERALES-OK`; `DENTRO-DEL-TOPE`; comando de peso con salida 0; humo 28 de 28.
