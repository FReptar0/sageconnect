---
phase: 25-panel-de-ejecucion-con-historial-real-de-corridas
plan: 14
subsystem: services
tags: [historial, operation-manager, persistencia, always-on, fsync, wr-02, jest]

requires:
  - phase: 25-02
    provides: "HistoryStore.js (loadHistoryFile, saveHistoryFile) y OperationManager.initHistory()"
  - phase: 25-12
    provides: "docs/OPERATIONS.md con la sección «Execution panel and run history»"
provides:
  - "loadHistoryFile con el estado 'io-error' (con su code), separado de 'unreadable' y 'too-large' (sin code)"
  - "writeHistoryFileAtomically: escritor propio del historial, temporal + fsync + rename, descriptor cerrado en un finally"
  - "setAsideHistoryFile y UNREADABLE_SUFFIX ('.ilegible'): una sola copia apartada; nunca lanza"
  - "initHistory que aparta lo que no leyó o deja el historial solo en memoria (_historyFile = null), con una sola línea warn [HISTORY] load-failed"
affects: [25-15, 25-16, 25-13]

tech-stack:
  added: []
  patterns:
    - "Lo que no se pudo leer al arrancar nunca se pisa: se aparta a una sola copia .ilegible o se deja intacto (solo memoria hasta el siguiente arranque)"
    - "El historial tiene su propio escritor atómico con fsync; los centinelas de fin de mes conservan el suyo sin cambios"

key-files:
  created: []
  modified:
    - src/utils/HistoryStore.js
    - src/services/OperationManager.js
    - tests/utils/HistoryStore.test.js
    - tests/services/operation-history.test.js
    - docs/OPERATIONS.md

key-decisions:
  - "25-14: el historial se escribe con writeHistoryFileAtomically (temporal, fsync y rename; descriptor cerrado en un finally); HistoryStore ya no usa el escritor ni el lector de los centinelas de fin de mes, que no cambian"
  - "25-14: initHistory aparta a <archivo>.ilegible lo que no pudo leer (una sola copia: el rename reemplaza la anterior) o, si no puede, pone _historyFile en null y el archivo no se toca hasta el siguiente arranque; el catch externo también deja solo memoria"
  - "25-14: S-09f cambió a propósito: un statSync que lanza es 'io-error' con su code, no 'unreadable'; solo 'io-error' lleva la llave code"

patterns-established:
  - "Archivo de estado leído al arrancar: un fallo de lectura (E/S o contenido) se aparta o se deja intacto, nunca lo pisa la primera escritura"

requirements-completed: [REQ-25-04, REQ-25-05]

duration: 15min
completed: 2026-10-29
---

# Fase 25 Plan 14: el historial que no se pudo leer se aparta y nunca se pisa (WR-02) — Resumen

**Si al arrancar el archivo del historial está dañado, pasa de 32 MiB o lo tiene bloqueado otro programa, `initHistory()` lo aparta a `historial-ejecuciones.json.ilegible` (una sola copia) o, si tampoco puede, deja el historial solo en memoria sin tocar el archivo; la bitácora distingue contenido de E/S con su `code`, y el historial se escribe con un escritor propio que hace fsync antes del rename.**

## Rendimiento

- **Duración:** ~15 min (17:25:02Z a ~17:40Z)
- **Tareas:** 3 de 3
- **Archivos:** 0 creados, 5 modificados
- **SHA de partida** (`git rev-parse HEAD` antes del primer edit, solo como registro): `26baab3148a2c90a908779245d7078074a38fa9d`

## Pre-vuelo de hooks (regla 3)

`[ "${SAGECONNECT_HOOKS_BYPASS:-0}" = "1" ] && echo BYPASS-ACTIVO || echo BYPASS-AUSENTE` imprimió **`BYPASS-ACTIVO`** (17:24Z). La variable la puso Yahir para la sesión; el agente no la puso, no la quitó y no tocó `.claude/settings.json`. Con los cinco hooks apagados, sus chequeos se hicieron a mano:

- **Redacción (regla 6, en lugar de `pre-commit-redaction`), antes de CADA commit:** un script en el scratchpad de la sesión, fuera del repo, que lee los patrones de sus fuentes en el momento de correr: el patrón del comando de HANDOFF.md §1, cada entrada del arreglo `PATTERNS` de `.claude/hooks/pre-commit-redaction.sh` (4) y los términos citados en la línea de la regla de HANDOFF.md §2 (6), sin distinguir mayúsculas, sobre el diff preparado completo, sobre `git diff --cached --name-only` y sobre el mensaje del commit. Antes del primer uso se comprobó que detecta (un mensaje de prueba con un término prohibido dio `REDACCION-BLOQUEADA`, salida 1). El commit iba encadenado con `&&` a su resultado. Los tres commits del plan y el de este resumen imprimieron `REDACCION-OK`. Los patrones no se copian aquí.
- **Archivo crítico (regla 8, en lugar de `pre-edit-critical`):** ver «Rangos tocados de `OperationManager.js`».
- **Siempre encendido (regla 7, en lugar de `pre-write-always-on`):** ver «Conteo de la regla 7».
- **Destructivos (en lugar de `pre-bash-destructive`):** sin `git stash`, `reset --hard`, `rebase`, `clean`, `checkout -- .`, `rm -rf` ni push. Las únicas eliminaciones fueron las de la regla 4 (el CSV de `PaymentReconciliation`, que no llegó a aparecer en ninguna corrida). `git add` siempre con rutas explícitas; `.gitkeep` y `node_modules` sin preparar se dejaron como estaban.

## Línea base y comparación (regla 4)

| Momento | Hora (UTC) | Totales (suites / rojo / pruebas / rojo / verde / omitidas) | Salida |
|---|---|---|---|
| Antes del primer edit | 17:25:27Z | 66 / 6 / 1017 / 7 / 1009 / 1 | `MISMO-CONJUNTO` |
| Tarea 2 (código completo, antes de su commit) | 17:32:51Z | 66 / 6 / 1026 / 7 / 1018 / 1 | `MISMO-CONJUNTO` |
| Al cerrar (después de la Tarea 3) | 17:35:02Z | 66 / 6 / 1026 / 7 / 1018 / 1 | `MISMO-CONJUNTO` |

1026 − 1017 = 9 pruebas nuevas (S-14, S-15, S-16, S-17, H-21, H-22, H-22b, H-23 y H-24); S-09f se cambió, no se agregó. Ninguna suite nueva. **Sin re-corridas:** no apareció ninguna de las dos inestabilidades conocidas (la línea (h) de `schedule-trigger-import` ni D-25-01). El comando es el de la regla 4, literal, dentro de un script del scratchpad que además imprime los totales del JSON y borra el CSV; se le pasó `TMPDIR` al `mktemp -d`, pero en macOS la carpeta temporal quedó igual en `/var/folders/…` (fuera del repo, sin efecto en el resultado). El CSV de `sageconnect/2026-03-12/` no apareció en ninguna corrida (`ls sageconnect` → no existe).

## Tarea 1 — pruebas en rojo (`cf82141`)

`npx jest tests/utils/HistoryStore.test.js tests/services/operation-history.test.js; test $? -ne 0 && echo ROJO-ESPERADO` imprimió **`ROJO-ESPERADO`**: 2 suites en rojo, **10 en rojo / 44 en verde / 54**. Los diez nombres en rojo, exactamente los del criterio:

1. `HistoryStore - archivo › S-09f: un statSync que lanza deja io-error con su código, sin lanzar`
2. `HistoryStore - archivo › S-14: un readFileSync que lanza EBUSY deja io-error con su código; un texto que no es JSON sigue unreadable sin code`
3. `HistoryStore - archivo › S-15: saveHistoryFile hace fsync del temporal y lo cierra antes del rename`
4. `HistoryStore - archivo › S-16: un fsync que falla deja propagar el error, cierra el descriptor y no toca el archivo previo`
5. `HistoryStore - archivo › S-17: setAsideHistoryFile aparta a una sola copia .ilegible, nunca lanza y devuelve el código si no puede`
6. `Historial - archivo que no se pudo leer (WR-02) › H-21 (ilegible): el archivo dañado se aparta a .ilegible y el primer ciclo no lo pisa`
7. `… › H-22 (E/S, no se puede apartar): historial solo en memoria y el archivo queda intacto`
8. `… › H-22b (E/S, apartado): el archivo que no se pudo leer queda en .ilegible con sus mismos bytes`
9. `… › H-23 (demasiado grande): se aparta a .ilegible y la bitácora dice el motivo`
10. `… › H-24 (una sola copia): un segundo arranque con archivo ilegible reemplaza la copia anterior`

Cada uno falló por el comportamiento ausente, no por un error de la prueba: S-09f y S-14 recibieron `unreadable`; S-15, `openSync` nunca abrió el `.tmp` (−1); S-16, «did not throw»; S-17, `UNREADABLE_SUFFIX` `undefined`; H-21 y H-23, el archivo seguía en su lugar / no había copia; H-22 y H-22b, la línea decía `motivo=ilegible`; H-24, ninguna copia. Siguieron verdes, entre las otras 44, S-09c, S-11, S-12, H-11 y H-13.

| Criterio | Salida |
|---|---|
| Líneas quitadas en `tests/utils/HistoryStore.test.js` (≤ 6) | **3**, las tres de S-09f: el título, el `jest.spyOn(fs, 'statSync')` con `new Error('EACCES')` y el `expect(...status).toBe('unreadable')`. Los dos nombres nuevos de la desestructuración del `require` entraron como líneas agregadas, sin quitar ninguna. |
| Líneas quitadas en `tests/services/operation-history.test.js` (≤ 1) | **1**: la línea del `require` de HistoryStore, reescrita para agregar `MAX_HISTORY_FILE_BYTES`. |
| `git show --format= --name-only HEAD -- src/ \| grep -c .` | **0** |

Cambio deliberado de S-09f, declarado en el cuerpo del commit con su antes, su después y la razón: un `stat` que falla es E/S, no contenido.

## Tarea 2 — implementación (`a72c9e6`)

- **`src/utils/HistoryStore.js`:** sin `require('./EomNotification')`; `const path = require('path')`. `UNREADABLE_SUFFIX = '.ilegible'` (L38). `loadHistoryFile` (L163) con `statSync`, `readFileSync` y `JSON.parse` en `try` separados: los dos primeros devuelven `{ status: 'io-error', code, records: [], dropped: 0 }` por el auxiliar interno `ioErrorResult` (L151); `JSON.parse` y la forma devuelven `unreadable` sin `code`; el `catch` externo sigue en `unreadable`. `writeHistoryFileAtomically` (L206): `mkdirSync` → `openSync(tmp, 'w')` (L209) → `writeFileSync(fd)` + `fsyncSync(fd)` (L212) en un `try` → `closeSync(fd)` en el `finally` (L214) → `renameSync(tmp, filePath)` (L216), todo por el objeto `fs`. `saveHistoryFile` (L220) la llama con el mismo `{ version, savedAt, records }`. `setAsideHistoryFile` (L236): `renameSync(filePath, filePath + '.ilegible')` en un `try`; nunca lanza. Cabecera del módulo al día.
- **`src/services/OperationManager.js`:** `setAsideHistoryFile` en la desestructuración (L25); `initHistory()` (L311) con el JSDoc nuevo; la rama final arma el motivo (`ilegible`, `demasiado-grande`, `error-de-lectura`), llama a `setAsideHistoryFile(ruta)` (L341) y escribe UNA línea warn: `… apartado=<target>; historial vacío` (L343) o, si no pudo, `_historyFile = null` (L346) y `… solo-memoria code-apartar=…; el archivo no se toca; historial vacío` (L347). El `catch` externo pone `_historyFile = null` (L351) antes de su warn.

Auditoría de llamadores (HANDOFF §8): `loadHistoryFile` solo lo llama `initHistory` (que maneja el estado nuevo en su rama final); `saveHistoryFile`, `addHistory` e `initHistory`, sin cambios de firma. Ninguna firma pública cambia.

| Criterio | Al planear | Salida |
|---|---|---|
| Verificación automática (3 suites + `git diff --quiet cff36db` de los seis archivos) | — | 3 suites en verde, **111 de 111**; **`ALCANCE-OK`** (antes y después del commit) |
| `readSentinelPayload\|writeSentinelAtomically` en código de `HistoryStore.js` | 3 | **0** |
| `fsyncSync(` / `openSync(` / `closeSync(` en código de `HistoryStore.js` | 0 / 0 / 0 | **1 / 1 / 1** |
| `setAsideHistoryFile` en código de `OperationManager.js` (≥ 2) | — | **2** |
| `setTimeout(\|setInterval(\|addListener(\|new EventEmitter` en código de `OperationManager.js` | 1 | **1** (el temporizador de siempre en `acquireLock`) |
| Líneas de código del diff del plan en `OperationManager.js` que nombran otro método | — | **0** (medido antes del commit sobre el diff y después con el `git log -p … --grep` literal) |
| Comparación | — | **`MISMO-CONJUNTO`** (17:32:51Z) |

### Rangos tocados de `OperationManager.js` (regla 8)

`git diff --cached -U0 -- src/services/OperationManager.js`, antes del commit:

| Hunk (antiguo → nuevo) | Qué | Rango permitido |
|---|---|---|
| `@@ -24,0 +25 @@` | `setAsideHistoryFile,` en la desestructuración | (a) L18-25 antiguas |
| `@@ -299,0 +301,9 @@` | 9 líneas del JSDoc de `initHistory()` | (b) L296-332 antiguas |
| `@@ -326,2 +336,13 @@` | rama final: motivo, apartar o solo memoria y las dos líneas warn | (b) |
| `@@ -329,0 +351 @@` | `this._historyFile = null;` en el `catch` externo | (b) |

Los cuatro hunks caen dentro de los dos rangos. Ningún otro método, firma ni `require` de otro módulo cambió.

### Conteo de la regla 7

Líneas agregadas de `src/` que no son comentario con `setTimeout(`, `setInterval(`, `.on(`, `.once(`, `addListener(`, `new EventEmitter`, `new Map`, `new Set`, `spawn(` u `openSync(`: **1**, el `const fd = fs.openSync(tmp, 'w');` del escritor nuevo. Se cierra en el `finally` con `fs.closeSync(fd)`, también cuando `writeFileSync` o `fsyncSync` lanzan (S-16 lo prueba con el fsync fallando). Lo que crece queda acotado: una sola copia `.ilegible` por archivo (el `rename` reemplaza la anterior; S-17 b y H-24) y, si el fsync o el rename fallan, a lo sumo un `.tmp`, que la siguiente escritura trunca al abrirlo con `'w'`. Ningún estado de módulo nuevo en `HistoryStore.js` (solo la constante `UNREADABLE_SUFFIX` y una función auxiliar).

## Tarea 3 — guía (`fc70bf1`)

`docs/OPERATIONS.md`, en inglés: la viñeta «Writes» dice que el temporal se pasa a disco (fsync) antes del rename; la fila de `load-failed` pasa a ser dos (`apartado=<LOG_PATH>\historial-ejecuciones.json.ilegible` y `solo-memoria`, copiadas del código), con los tres motivos explicados, qué significa `code=-` y qué es `code-apartar=`; «If something goes wrong with the file» se reescribe: nunca se escribe sobre lo que no se leyó, una sola copia (copiarla a otra carpeta antes del siguiente arranque con problemas), el servicio no lee la copia, cómo recuperar un archivo que solo estaba bloqueado y qué hacer con `solo-memoria`. Se quitó la frase que pedía copiar el archivo antes del siguiente ciclo. Sin rutas de servidores ni nombres de clientes.

| Criterio | Al planear | Salida |
|---|---|---|
| `historial-ejecuciones.json.ilegible` / `solo-memoria` / `error-de-lectura` | 0 / 0 / 0 | **3 / 4 / 2**, **`DOC-OK`** |
| «copy it somewhere else before that» | 1 | **0** |
| `fsync` (≥ 1) | 0 | **1** |
| Archivos de los commits del plan (`git log --format= --name-only … --grep` \| `sort -u`) | — | exactamente los cinco de `files_modified` |
| Redacción de la regla 6 en los tres commits | — | `REDACCION-OK` en los tres |

## Commits de las tareas

| Tarea | Commit | Tipo | Archivos | Co-Authored-By |
|---|---|---|---|---|
| 1 | `cf82141` | `test(25-14)` | `tests/utils/HistoryStore.test.js`, `tests/services/operation-history.test.js` | no |
| 2 | `a72c9e6` | `fix(25-14)` | `src/utils/HistoryStore.js`, `src/services/OperationManager.js` | no |
| 3 | `fc70bf1` | `docs(25-14)` | `docs/OPERATIONS.md` | sí |

Sin trailer de Notion (regla 5). Ningún commit borró archivos.

## Desviaciones del plan

Ninguna: el plan se ejecutó tal como está escrito.

### Decisiones de detalle que el plan dejaba abiertas

- **`ioErrorResult`**, auxiliar interno (no exportado) de `HistoryStore.js`, para no repetir el objeto `io-error` en los dos `catch`. Devuelve exactamente la forma del plan.
- **Aserciones de más dentro de los casos pedidos**, todas del mismo comportamiento: S-14 comprueba además `not.toHaveProperty('code')`, porque `toEqual` ignora una llave con valor `undefined`; H-22, H-22b, H-23 e H-21 piden exactamente una línea `load-failed`; S-15 valida también `savedAt`. Las líneas de bitácora se leen antes de cualquier `jest.restoreAllMocks()` (en Jest 29.7 ese llamado solo restaura espías, pero así la prueba no depende de eso).
- **Las cabeceras de los dos archivos de prueba** («casos S-01..S-13» y «H-01..H-20») no se tocaron: los criterios limitan las líneas quitadas a S-09f y al `require`. Los casos nuevos llevan su propio comentario o su propio `describe`.
- **Guía:** además de lo pedido, dos frases útiles para el operador: que el servicio nunca lee la copia `.ilegible` (se puede borrar cuando nadie la necesite) y que un archivo dañado o demasiado grande que se renombra de vuelta se aparta otra vez en el siguiente arranque.

## Cumplimiento de las puertas TDD

Tarea 1 con `tdd="true"`: RED en `cf82141` (`test(25-14)`, 10 en rojo por comportamiento ausente) y GREEN en `a72c9e6` (`fix(25-14)`, las tres suites en verde). Sin REFACTOR. El GREEN es un `fix` y no un `feat`, como manda la regla 5 del plan para un cierre de hueco.

## Modelo de amenazas

| Amenaza | Mitigación | Prueba |
|---|---|---|
| T-25-58 (pérdida de evidencia) | nunca se escribe sobre lo no leído: se aparta o `_historyFile = null` | H-21, H-22, H-22b, H-23 |
| T-25-59 (disco) | una sola copia `.ilegible` | S-17 (b), H-24 |
| T-25-60 (descriptores, EMFILE) | `closeSync` en un `finally` | S-16; regla 7 = 1 `openSync(` |
| T-25-61 (repudio) | la línea `load-failed` lleva motivo, `code` y destino | H-21, H-22, H-22b, H-23 |
| T-25-62 (apagón) | fsync del temporal antes del rename | S-15 |

Sin superficie nueva fuera del modelo: ni rutas, ni red, ni base de datos; el único acceso a archivos nuevo es el `rename` a `.ilegible` en la misma carpeta de `LOG_PATH`.

## Stubs

Ninguno.

## Siguiente

- **25-15** (mitigación de WR-01 e IN-02) toca los mismos archivos de servidor y de pruebas, y `docs/OPERATIONS.md`: parte de `fc70bf1`.
- **25-16** también edita `docs/OPERATIONS.md`: la tabla `[HISTORY]` ya tiene las dos filas nuevas de `load-failed`.
- **Nota para 25-13 (zcl-rds-test), sin bloquear nada:** S-17 (b) y H-24 corren en macOS, donde el `rename` reemplaza el destino por POSIX. En Windows, Node también reemplaza el destino; si la copia `.ilegible` está abierta en otro programa, el `rename` falla y el servicio cae del lado seguro (`solo-memoria`, el archivo no se toca). Revisarlo en el servidor de pruebas es opcional.

## Self-Check: PASSED

- FOUND: `src/utils/HistoryStore.js`, `src/services/OperationManager.js`, `tests/utils/HistoryStore.test.js`, `tests/services/operation-history.test.js`, `docs/OPERATIONS.md`
- FOUND: `cf82141` (test), `a72c9e6` (fix), `fc70bf1` (docs); los dos de código sin `Co-Authored-By` y el de documentación con él
- Las tres comparaciones `MISMO-CONJUNTO`; `ALCANCE-OK` después del commit de la Tarea 2
