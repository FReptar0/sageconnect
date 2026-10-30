---
phase: 25-panel-de-ejecucion-con-historial-real-de-corridas
plan: 15
subsystem: services
tags: [historial, operation-manager, wr-01, in-02, ids-de-empresa, always-on, jest]

requires:
  - phase: 25-02
    provides: "enrichHistoryRecord, replaceTenantIds, toCompactRecord y _findSteps con la foto de _releasedSteps"
  - phase: 25-14
    provides: "HistoryStore.js, OperationManager.js, las suites del historial y docs/OPERATIONS.md tal como los dejó WR-02"
provides:
  - "_findSteps marca con fromSnapshot: true lo que sale de la foto de _releasedSteps (objeto nuevo; la entrada del Map no cambia)"
  - "INCOMPLETE_STEPS_TEXT (exportada) y la regla de incompleta en enrichHistoryRecord"
  - "summary saneado y recortado a 500 al guardar, y sin ids en el registro compacto"
  - "tenantLabels / replaceTenantIds con «empresa N» para una empresa con id y sin base"
affects: [25-16, 25-13]

tech-stack:
  added: []
  patterns:
    - "Una foto de pasos tomada al soltar el candado no puede dar una ejecución correcta si trae pasos abiertos"
    - "Todo texto libre que se guarda o se devuelve pasa por el mismo saneo de ids y el mismo tope de 500"

key-files:
  created: []
  modified:
    - src/services/OperationManager.js
    - src/utils/HistoryStore.js
    - src/utils/HistoryQuery.js
    - tests/utils/HistoryStore.test.js
    - tests/utils/HistoryQuery.test.js
    - tests/services/operation-history.test.js
    - docs/OPERATIONS.md

key-decisions:
  - "25-15: _findSteps devuelve un objeto nuevo con fromSnapshot: true cuando los pasos salen de _releasedSteps; el camino del slot vivo y la foto guardada no cambian (sin estado nuevo y sin cambios de firma)"
  - "25-15: enrichHistoryRecord deja success false y agrega INCOMPLETE_STEPS_TEXT al final de errors si la foto trae un paso sin finishedAt, salvo errores exactamente ['Timeout'] o ['ManualForceRelease']; el caso con clic y el corte entre pasos siguen en D-25-03"
  - "25-15: summary se guarda con cleanErrorText (ids por su base, tope 500) y el compacto lo devuelve con replaceTenantIds; un registro sin summary no gana la llave"
  - "25-15: tenantLabels reemplaza a validTenants: una empresa con id y sin base aparece como «empresa N» (N = su posición en TENANT_ID); si un id se repite gana la última base no vacía; companyOf sigue en null para la base vacía"

patterns-established:
  - "Lo que se arma con datos de una operación ya soltada lo dice (fromSnapshot) y el consumidor decide; el productor no cambia de firma"

requirements-completed: [REQ-25-01, REQ-25-10]

duration: 9h26min
completed: 2026-10-30
---

# Fase 25 Plan 15: una ejecución que siguió tras soltar el candado ya no queda correcta y los textos guardados no llevan ids (mitigación de WR-01 e IN-02) — Resumen

**Un registro armado con la foto de pasos de una operación ya soltada (`fromSnapshot`) que trae un paso sin `finishedAt` ya no puede quedar correcto: sale fallido con «Pasos incompletos: la ejecución siguió después de soltar el candado» (auto-release de 14 min y liberación forzada, sin clic). `summary` se guarda saneado y recortado a 500 como los errores, el registro compacto lo devuelve sin ids, y una empresa configurada sin base aparece como «empresa N» en lugar de su id del portal.**

## Rendimiento

- **Duración:** 9 h 26 min de reloj, de las 04:27:40Z (primer artefacto del primer ejecutor) a las 13:53:54Z (commit de este resumen, `f2e1b10`), con la Mac dormida casi todo ese tiempo (ver «Línea base y comparación»). Tres ejecutores: el primero se detuvo en un punto de control antes del primer edit, sin cambios; una continuación (inicio 05:48:51Z) hizo las tres tareas; esta continuación (10:37:08Z) cerró el plan.
- **Tareas:** 3 de 3
- **Archivos:** 0 creados, 7 modificados
- **SHA de partida** (`git rev-parse HEAD` antes del primer edit, solo como registro): `bd35e4286a6ff2fb92f7b67310631c6daea2cc56`

## Pre-vuelo de hooks (regla 3)

`[ "${SAGECONNECT_HOOKS_BYPASS:-0}" = "1" ] && echo BYPASS-ACTIVO || echo BYPASS-AUSENTE` imprimió **`BYPASS-ACTIVO`** a las 06:10:18Z (continuación de las tareas) y otra vez a las 12:50:11Z (continuación de cierre). La variable la puso Yahir para la sesión; ningún agente la puso, la quitó ni tocó `.claude/settings.json`. Con los cinco hooks apagados, sus chequeos se hicieron a mano:

- **Redacción (regla 6, en lugar de `pre-commit-redaction`):** un script en el scratchpad de la sesión, fuera del repo, que lee los patrones de sus fuentes en el momento de correr: 1 del comando de HANDOFF.md §1, 4 del arreglo `PATTERNS` de `.claude/hooks/pre-commit-redaction.sh` y 6 términos de la regla de HANDOFF.md §2, sin distinguir mayúsculas, sobre el diff preparado completo, sobre `git diff --cached --name-only` y sobre el mensaje del commit. Su autoprueba detecta los tres términos de prueba y deja pasar texto limpio. Los tres commits del plan imprimieron `REDACCION-OK`, con el commit encadenado con `&&` a la salida del propio script (nunca a través de `tail` o `head`). Los patrones no se copian aquí.
- **Archivo crítico (regla 8, en lugar de `pre-edit-critical`):** ver «Rango tocado de `OperationManager.js`».
- **Siempre encendido (regla 7, en lugar de `pre-write-always-on`):** ver Tarea 2.
- **Destructivos (en lugar de `pre-bash-destructive`):** sin `git stash`, `reset --hard`, `rebase`, `clean`, `checkout -- .`, `rm -rf` ni push. Las únicas eliminaciones fueron las de la regla 4: el CSV de `PaymentReconciliation`, cuando apareció, con `rm` del archivo y `rmdir` de sus dos carpetas vacías. `git add` siempre con rutas explícitas; `.gitkeep` y `node_modules` sin preparar se dejaron como estaban.
- **Comando de comparación:** el script `comparar.sh` del scratchpad lleva en su línea 6 el comando de la regla 4, byte a byte: `cmp` contra el comando extraído en vivo de este plan y del de 25-01 dio idéntico (SHA-256 del comando `33cd55dd…`), y se volvió a comprobar al abrir la continuación de cierre. Alrededor del comando solo imprime la hora y los totales del JSON, y borra el CSV.

## Línea base y comparación (regla 4)

Todas las corridas, con las re-corridas bajo las decisiones del orquestador del 2026-10-30:

| Hora (UTC) | Qué | Resultado |
|---|---|---|
| 04:28:45Z | comparación completa (primer ejecutor, antes del primer edit) | rojo de más en `api/security.test.js` (un 501) → D-25-01 (b) |
| 04:47:34Z | `npx jest tests/api/security.test.js` | 20 de 20 |
| 04:48:05Z | comparación completa | rojo de más en `utils/log-generator.test.js` (la espera de 50 ms de winston) → punto de control; decisión del orquestador: tratarla como (b) |
| 06:11:52Z | `npx jest tests/utils/log-generator.test.js` | PASS, 5 de 5 |
| 06:29:03Z | comparación completa | `MISMO-CONJUNTO`: 67 suites (6 en rojo); 1037 pruebas (7 en rojo, 1029 en verde, 1 omitida) |
| 08:52:09Z | comparación completa, Tarea 2 (código completo) | `MISMO-CONJUNTO`: 67 suites (6 en rojo); 1046 pruebas (7 en rojo, 1038 en verde, 1 omitida) |
| 09:55:03Z | comparación de cierre | **INVÁLIDA** por un sueño del sistema (abajo) |
| 12:30:07Z | comparación de cierre, `caffeinate -i bash comparar.sh` | **`MISMO-CONJUNTO`**: 67 suites (6 en rojo); 1046 pruebas (7 en rojo, 1038 en verde, 1 omitida); `CSV-BORRADO` |

1046 − 1037 = 9 pruebas nuevas (S-18, S-19, S-20, S-21, Q-23, Q-24, H-25, H-26 y H-27); Q-21 se cambió, no se agregó. Ninguna suite nueva.

**La corrida inválida de las 09:55:03Z.** Seis rojos de más, todos por tiempo: `AdminEmailSender.timeout` (1) (26,351 ms contra `< 6000`), `EmailSender.timeout` (1) (26,355 ms), `api/operations-routes` «removes event listener on connection close» (`done()` a los 25,006 ms), `api/payment-routes` «returns 401 without API key» (24,954 ms), `utils/GetTypesCFDI.paginacion` P-13 (24,953 ms) y `utils/log-generator` (archivo vacío después de una espera «de 50 ms» que duró 24,986 ms). Totales: 67 suites (12 en rojo), 1046 pruebas (13 en rojo, 1032 en verde, 1 omitida). `pmset -g log` (hora local, −06:00): `03:55:03 Entering Sleep state due to 'Maintenance Sleep' … Using Batt … 27 secs` y DarkWake a las 03:55:30. Las nueve suites largas corrieron justo en esa ventana (09:55:03/05Z → 09:55:30/33Z); las otras 58 tardaron ≤ 1.1 s. El `src/` y las pruebas eran los mismos de la corrida de las 08:52:09Z; después solo cambió `docs/OPERATIONS.md`, que ninguna prueba lee.

**La corrida de cierre (12:30:07Z) y por qué vale.**

- **También cruzó un sueño.** `pmset -g log` (hora local): `06:30:10 Entering Sleep state due to 'Maintenance Sleep' … Using Batt (Charge:98%) 27 secs` y DarkWake a las 06:30:37. Jest arrancó a las 12:30:08.038Z y terminó a las 12:30:38.534Z: 30.5 s de reloj, contra 5.7-6.7 s de las corridas completas sin sueño. Tres pruebas estaban en vuelo y las tres pasaron: `OperationManager timer › emits lock:timeout with correct payload after lockTimeoutMs` (24,948 ms), `AdminEmailSender … (3) el envio cabe dentro de un presupuesto de paso real` (26,341 ms) y `EmailSender … (3) resuelve al objeto fail-closed y ningun rechazo se escapa` (26,341 ms). Las (3) se acotan con el `withStepTimeout` real; las (1) de las dos suites, las de `< 6000` que fallaron a las 09:55, corrieron antes del sueño (1,520 y 1,532 ms) y pasaron.
- **Vale porque** un sueño solo puede agregar rojos por tiempo: no quita un rojo determinista ni vuelve verde uno de la línea base, y el conjunto salió idéntico. Además, el código de `src/` y de las pruebas es el mismo de la corrida de las 08:52:09Z, que se aceptó con el mismo perfil: 30.1 s de reloj, un sueño de 27 s (02:52:11 → 02:52:38, hora local) y las dos suites SMTP estiradas a ≈ 29.9 s, sin rojos de más.
- **`caffeinate -i` no evita estos sueños.** La Mac tiene la tapa cerrada desde el 2026-10-29 a las 11:42:00 hora local (`Entering Sleep state due to 'Clamshell Sleep' … Using Batt`; `AppleClamshellState = Yes`), en batería, y desde entonces solo corre en ventanas de DarkWake de ≈ 5-8 s separadas por sueños de 27 s o de ≈ 15 min (`pmset -g systemstate`: «Current System Capabilities are: CPU Network»). Las aserciones `PreventUserIdleSystemSleep` de los `caffeinate -i -t 300` que lanza el entorno estaban vivas mientras el sistema volvía a dormirse: por ejemplo, la del PID 74707 se creó a las 04:52:32 y murió a las 05:10:50 (hora local), y en ese lapso el sistema se durmió a las 04:53:07, 04:53:40, 04:54:12, 04:54:44 y 04:55:17. Esa aserción solo evita el sueño por inactividad de una Mac despierta. Para una corrida sin sueños: la tapa abierta o la Mac conectada al cargador.
- **Las corridas completas del plan, por su JSON:** cruzaron un sueño (≈ 30 s de reloj, con las dos suites SMTP estiradas) las de 04:28:45Z, 08:52:09Z, 09:55:03Z y 12:30:07Z; las de 04:48:05Z (6.7 s) y 06:29:03Z (5.7 s), no.

Evidencias en el scratchpad de la sesión, fuera del repo: `25-15-cierre-0955.json`, `25-15-cierre-0955-mensajes.txt`, `25-15-cierre-0955-pmset.txt`, `25-15-cierre-final.txt`, `25-15-cierre-final.json` y `25-15-cierre-final-pmset.txt`.

## Tarea 1 — pruebas en rojo (`4d75385`)

`npx jest tests/utils/HistoryStore.test.js tests/utils/HistoryQuery.test.js tests/services/operation-history.test.js; test $? -ne 0 && echo ROJO-ESPERADO` imprimió **`ROJO-ESPERADO`** (07:51:12Z): 3 suites en rojo, **8 en rojo / 80 en verde / 88**. Los ocho nombres en rojo, exactamente los del criterio:

1. `HistoryStore - enrichHistoryRecord › S-18 (WR-01): una foto con un paso abierto deja success false y el texto de incompleta`
2. `HistoryStore - enrichHistoryRecord › S-21 (IN-02): summary se guarda sin ids y recortado a 500, con o sin pasos; sin summary no gana la llave`
3. `HistoryQuery — ids de empresa y textos de error › Q-21: replaceTenantIds sustituye el id como token completo y nada más`
4. `HistoryQuery — ids de empresa y textos de error › Q-23 (IN-02): una empresa sin base aparece como «empresa N» en textos, compacto y CSV`
5. `HistoryQuery — ids de empresa y textos de error › Q-24 (IN-02): el registro compacto devuelve summary sin ids`
6. `Historial - ejecución que siguió después de soltar el candado (WR-01, mitigación) y summary (IN-02) › H-25 (auto-release, sin clic): el registro final de la ejecución cortada no queda correcto`
7. `… › H-26 (liberación forzada, sin clic): el registro final de la ejecución liberada no queda correcto`
8. `… › H-27 (IN-02): el summary se guarda con la base y sin el id de empresa`

Cada uno falló por el comportamiento ausente, no por un error de la prueba. S-19 y S-20, que fijan lo que no debe cambiar, pasaron.

| Criterio | Salida |
|---|---|
| Líneas quitadas en `tests/utils/HistoryQuery.test.js` por los commits del plan (= 2) | **2**, las dos de Q-21 |
| Líneas quitadas en `tests/utils/HistoryStore.test.js` y `tests/services/operation-history.test.js` (= 0) | **0** |
| `git show --format= --name-only HEAD -- src/ \| grep -c .` en ese commit (= 0) | **0** |

**Cambio deliberado de Q-21**, declarado en el cuerpo del commit con su antes, su después y la razón: `replaceTenantIds('tenant=T1', [{ id: 'T1' }])` y `replaceTenantIds('tenant=T1', [{ id: 'T1', database: '' }])` esperaban `'tenant=T1'` y ahora esperan `'tenant=empresa 1'`, porque esas dos líneas fijaban justo la fuga de IN-02 (b). Ninguna otra aserción existente cambió; S-01, S-13, H-02, H-05 y H-06 siguen verdes sin tocarse.

## Tarea 2 — implementación (`f626d3d`)

- **`src/services/OperationManager.js`** (crítico; solo `_findSteps` y su JSDoc): cuando los pasos salen de `this._releasedSteps`, devuelve `{ ...snapshot, fromSnapshot: true }` (L141), un objeto nuevo; la entrada del `Map` no cambia y el camino del slot vivo devuelve lo mismo de antes. El JSDoc (L126-131) dice para qué sirve la marca y su `@returns` gana `fromSnapshot?: boolean`.
- **`src/utils/HistoryStore.js`**, `enrichHistoryRecord`: `INCOMPLETE_STEPS_TEXT` (L45, exportada); antes del `if (!found)`, `entry.summary = cleanErrorText(record.summary, tenants)` cuando `summary` es cadena (L99-100); con `found`, `incompleta = found.fromSnapshot === true && abiertos > 0 && !isSourcelessErrors(originalErrors)` (L131), el texto al final de `errors` antes del recorte (L132) y `entry.success = … && !incompleta` (L134). Un comentario dice el porqué (WR-01: después del corte los pasos ya no se registran) y que el arreglo completo es D-25-03.
- **`src/utils/HistoryQuery.js`**: `tenantLabels` (L101) reemplaza a `validTenants`: toda empresa con `id` cadena no vacía entra al mapa con su base o, si no la tiene, con `empresa N` (L109). `replaceTenantIds` (L142) la usa con los mismos límites de token y los ids largos primero. `companyOf` no cambia. `toCompactRecord` devuelve `summary: replaceTenantIds(r.summary, tenants)` (L235).

Ninguna firma cambia: `_findSteps`, `enrichHistoryRecord`, `startStep`, `endStep`, `acquireLock`, `releaseLock`, `addHistory` y `replaceTenantIds` conservan sus parámetros. `src/background.js`, `src/services/CronScheduler.js`, `src/routes/schedule-routes.js`, `src/config.js`, `package.json` y `package-lock.json` no cambian desde `cff36db`.

| Criterio | Al planear | Salida |
|---|---|---|
| Las seis suites + `git diff --quiet cff36db` de los seis archivos | — | **121 de 121** (08:50:29Z); **`ALCANCE-OK`** antes y después del commit, y otra vez al cerrar |
| `fromSnapshot` en código de `OperationManager.js` / `HistoryStore.js` (≥ 1 / ≥ 1) | 0 / 0 | **1 / 1** |
| Texto de incompleta en código de `HistoryStore.js` (= 1) | 0 | **1** |
| `record.summary` en código de `HistoryStore.js` (≥ 1) | 0 | **2** |
| Líneas de código del diff del plan en `OperationManager.js` que nombran otro método (= 0) | — | **0** |
| `setTimeout(\|setInterval(\|addListener(\|new EventEmitter` en código de `OperationManager.js` (= 1) | 1 | **1** (el temporizador de siempre en `acquireLock`) |
| Comparación | — | **`MISMO-CONJUNTO`** (08:52:09Z) |

### Rango tocado de `OperationManager.js` (regla 8)

Antes del commit, `git diff --cached -U0 -- src/services/OperationManager.js`; al cerrar, lo mismo sobre el commit con `git show -U0 f626d3d`:

| Hunk (antiguo → nuevo) | Qué |
|---|---|
| `@@ -125,0 +126,3 @@` | tres líneas nuevas del JSDoc: para qué sirve `fromSnapshot` |
| `@@ -128 +131 @@` | el `@returns` con `fromSnapshot?: boolean` |
| `@@ -137 +140,2 @@` | el `return` de la foto, ahora un objeto nuevo con `fromSnapshot: true` |

El JSDoc y el método ocupaban las líneas antiguas 123-138; los tres hunks caen dentro. Ningún otro método, firma ni `require` cambió.

### Conteo de la regla 7

Líneas agregadas de `src/` que no son comentario con `setTimeout(`, `setInterval(`, `.on(`, `.once(`, `addListener(`, `new EventEmitter`, `new Map`, `new Set`, `spawn(` u `openSync(`: **0**. `fromSnapshot` es una propiedad del objeto que `_findSteps` devuelve (una copia nueva), no estado guardado; `_rememberSteps` no se tocó, así que `_releasedSteps` conserva su tope y su contenido.

## Tarea 3 — guía (`b3099c7`)

`docs/OPERATIONS.md`, «What changed in the records», en inglés: la viñeta de `source` dice que el segundo registro de una ejecución cortada lleva los pasos como estaban al soltarse el candado y que, si alguno seguía corriendo, queda fallido con `Pasos incompletos: la ejecución siguió después de soltar el candado`, porque lo que el ciclo hizo después ya no quedó registrado; y que si en ese lapso alguien inicia otra ejecución con el botón, sus pasos todavía pueden mezclarse (limitación conocida, con arreglo pendiente). Viñeta nueva: `summary` y todos los textos de error se guardan con el nombre de la base de la empresa en lugar del id del portal, recortados a 500 caracteres; una empresa configurada sin base aparece como `empresa N`, con N = su posición en `TENANT_ID`. La guía también nombra «Forzar liberación» junto al auto-release.

| Criterio | Al planear | Salida |
|---|---|---|
| `D-25-03` / `CR-01` en `deferred-items.md` (≥ 1) | 1 / 1 | **1 / 1** |
| `Pasos incompletos` / `empresa N` en `docs/OPERATIONS.md` (≥ 1) | 0 / 0 | **1 / 1** |
| Archivos de los commits del plan (`git log --format= --name-only … --grep` \| `sort -u`) | — | exactamente los siete de `files_modified` |
| Commits del plan que tocan `deferred-items.md` | — | **0** |
| Redacción de la regla 6 en los tres commits | — | `REDACCION-OK` en los tres |

### D-25-03 (comprobación de la Tarea 3)

Sigue en `deferred-items.md`, sin cambios de este plan, con sus dos puntos abiertos (un clic durante la continuación fantasma y el auto-release entre dos pasos), la propuesta del revisor (`startStep`/`endStep` con `{ operationId }` aditivo, `src/background.js` pasándolo en los 7 pasos y la guarda de dueño en `src/services/CronScheduler.js`) y el antecedente de `23-REVIEW.md` CR-01.

**Nota para Yahir** (deducida del código, no medida): en el caso con clic, la mitigación además deja fallido, con el texto de incompleta, el registro final de A si el corte cayó a mitad de un paso; y el de M también puede llevarlo si el `finally` de A suelta el candado de M mientras uno de los pasos de M está abierto. Lo que D-25-03 dice que queda abierto sigue siendo cierto: M todavía puede quedar con una falla que no tuvo, A con los pasos congelados del minuto 14, y un corte entre dos pasos no se detecta. No se reescribe aquí; Yahir decide si D-25-03 lo anota.

## IN-04

Sigue fuera de la fase. El recorte de `summary` a 500 caracteres achica su peor caso, pero no lo cierra.

## Commits de las tareas

| Tarea | Commit | Tipo | Archivos | Co-Authored-By |
|---|---|---|---|---|
| 1 | `4d75385` | `test(25-15)` | `tests/utils/HistoryStore.test.js`, `tests/utils/HistoryQuery.test.js`, `tests/services/operation-history.test.js` | no |
| 2 | `f626d3d` | `fix(25-15)` | `src/services/OperationManager.js`, `src/utils/HistoryStore.js`, `src/utils/HistoryQuery.js` | no |
| 3 | `b3099c7` | `docs(25-15)` | `docs/OPERATIONS.md` | sí |

Sin trailer de Notion (regla 5). Ningún commit borró archivos.

## Desviaciones del plan

En el código, ninguna: las tres tareas se ejecutaron tal como están escritas.

En el proceso, re-corridas de la regla 4 fuera de sus dos casos previstos, todas por decisión del orquestador del 2026-10-30, comunicada a Yahir:

1. **`utils/log-generator.test.js`** (04:48:05Z) no es ninguna de las dos inestabilidades de la regla 4. Se trató como (b): la suite sola (06:11:52Z, 5 de 5) y otra comparación completa (06:29:03Z, `MISMO-CONJUNTO`).
2. **La comparación de cierre de las 09:55:03Z se declaró inválida** por un sueño del sistema, y se corrió una más envuelta en `caffeinate -i` (12:30:07Z, `MISMO-CONJUNTO`). Esa también cruzó un sueño de 27 s, sin rojos de más; vale por lo dicho en «Línea base y comparación», y queda registrado que `caffeinate -i` no evita estos sueños con la tapa cerrada y en batería.

### Decisiones de detalle que el plan dejaba abiertas

- **`tenantLabels`** reemplaza a `validTenants` (interno). Si un id se repite en la configuración, gana la última base no vacía, como antes; «empresa N» solo cuando ninguna entrada con ese id tiene base.
- **Aserciones de más dentro de los casos pedidos**, todas del mismo comportamiento: S-18 (un `finishedAt` ausente también cuenta como abierto; el texto va al final de `errors`), Q-23 (`companyOf` sigue en `null`; también revisa `failedReason`), Q-24 (un `summary` indefinido queda igual), H-25 (revisa además el registro del corte, como H-05) y H-26 (usa los campos que manda la ruta de liberación forzada).
- **Guía:** además de lo pedido, nombra «Forzar liberación» y aclara que N es la posición en `TENANT_ID`.

## Cumplimiento de las puertas TDD

Tarea 1 con `tdd="true"`: RED en `4d75385` (`test(25-15)`, 8 en rojo por comportamiento ausente) y GREEN en `f626d3d` (`fix(25-15)`, las seis suites en verde). Sin REFACTOR. El GREEN es un `fix` y no un `feat`, como manda la regla 5 del plan para un cierre de hueco.

## Modelo de amenazas

| Amenaza | Mitigación | Prueba |
|---|---|---|
| T-25-63 (integridad del registro) | foto con pasos abiertos → `success` false + texto de incompleta | S-18, H-25 y H-26 con el `OperationManager` real |
| T-25-64 (ids en `summary`) | `cleanErrorText` al guardar y `replaceTenantIds` en el compacto | S-21, Q-24, H-27 |
| T-25-65 (empresa sin base) | «empresa N» en `replaceTenantIds` | Q-23, incluido el CSV |
| T-25-66 (pasos cruzados con clic) | transferida: D-25-03 y la limitación escrita en `docs/OPERATIONS.md` | — |

Sin superficie nueva fuera del modelo: ni rutas, ni red, ni archivos, ni base de datos.

## Stubs

Ninguno (0 coincidencias de `TODO`, `FIXME`, `placeholder`, `coming soon` o `not available` en las líneas agregadas por los tres commits).

## Siguiente

- **25-16** (IN-03, IN-01 y la frase del aviso nuevo en `docs/OPERATIONS.md`) parte de `b3099c7`, que también editó esa guía.
- **25-18** y **25-19** (página) siguen pendientes; **25-13** sigue en espera.
- **Para las próximas comparaciones:** con la tapa cerrada y en batería, `caffeinate -i` no evita los sueños de mantenimiento y una corrida que cruza uno puede dar rojos por tiempo; para una corrida sin sueños hace falta la tapa abierta o el cargador.

## Self-Check: PASSED

- FOUND: `src/services/OperationManager.js`, `src/utils/HistoryStore.js`, `src/utils/HistoryQuery.js`, `tests/utils/HistoryStore.test.js`, `tests/utils/HistoryQuery.test.js`, `tests/services/operation-history.test.js`, `docs/OPERATIONS.md` y este resumen
- FOUND: `4d75385` (test), `f626d3d` (fix), `b3099c7` (docs) y `f2e1b10` (este resumen); los dos de código sin `Co-Authored-By` y los de documentación con él
- Comparación de cierre `MISMO-CONJUNTO` (12:30:07Z); `ALCANCE-OK` y los criterios de las tres tareas, vueltos a medir al cerrar, con los mismos valores
