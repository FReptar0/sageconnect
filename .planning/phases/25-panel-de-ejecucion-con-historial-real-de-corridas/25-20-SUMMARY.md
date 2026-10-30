---
phase: 25-panel-de-ejecucion-con-historial-real-de-corridas
plan: 20
subsystem: services
tags: [historial, operation-manager, solo-memoria, wr-101, in-102, always-on, jest]

requires:
  - phase: 25-14
    provides: "loadHistoryFile con io-error, setAsideHistoryFile y la rama solo-memoria de initHistory"
  - phase: 25-16
    provides: "CORS cerrado (origin: false) y su entrada en CONCERNS.md"
provides:
  - "Reintento de solo-memoria dentro de addHistory, sin temporizadores: carga y mezcla (loaded/missing) o aparta a .ilegible antes de volver a escribir; si no puede, queda pendiente y sin línea"
  - "_pendingHistoryFile: ruta pendiente que asignan la rama solo-memoria y el catch externo de initHistory, y que limpia _reset"
  - "ioErrorResult: un ENOENT por carrera es missing, sin code"
  - "Línea [HISTORY] recuperado en tres formas, documentada en docs/OPERATIONS.md junto con la tercera forma de load-failed"
  - "Residual de DNS rebinding (IN-102) en la entrada de CORS de CONCERNS.md, con el arreglo futuro como trabajo aparte"
affects: [25-21, 25-22, 25-23, 25-13]

tech-stack:
  added: []
  patterns:
    - "Un estado degradado detectado al arrancar se reintenta en un evento que ya ocurre (cada addHistory), nunca con un temporizador nuevo"
    - "Un archivo de estado solo se vuelve a escribir después de leerlo y mezclarlo, o de apartarlo"

key-files:
  created: []
  modified:
    - src/utils/HistoryStore.js
    - src/services/OperationManager.js
    - tests/utils/HistoryStore.test.js
    - tests/services/operation-history.test.js
    - docs/OPERATIONS.md
    - .planning/codebase/CONCERNS.md

key-decisions:
  - "25-20: solo-memoria se reintenta dentro de addHistory, en cada registro y sin temporizadores. La ruta queda en _pendingHistoryFile, una propiedad de instancia que asignan initHistory (rama solo-memoria y catch externo, si la ruta ya se había calculado) y limpia _reset; no se declara en el constructor por el alcance del archivo crítico"
  - "25-20: el reintento solo vuelve a escribir después de cargar y mezclar (loaded o missing; lo leído va primero) o de apartar a .ilegible; si no puede, queda pendiente, sin tocar el archivo y sin línea. Al recuperarse deja una sola línea [HISTORY] recuperado: info con registros= y descartados= o con «sin archivo previo», o warn con motivo=, code= y apartado="
  - "25-20: un ENOENT entre existsSync y el stat o la lectura es missing, sin code (ioErrorResult); los demás errores de E/S siguen en io-error"
  - "25-20: IN-102 (el servidor no valida Host: DNS rebinding) queda como residual en la entrada de CORS de CONCERNS.md; el arreglo con una lista permitida de hosts (por ejemplo ALLOWED_HOSTS) es una fase aparte"

patterns-established:
  - "Recuperación sin reinicio: la ruta pendiente se reintenta en el siguiente registro y la protección «nunca escribir sobre lo que no se leyó» se conserva"

requirements-completed: [REQ-25-04, REQ-25-05, REQ-25-06, REQ-25-11]

duration: 59min
completed: 2026-10-30
---

# Fase 25 Plan 20: solo-memoria se recupera sin reiniciar y el ENOENT por carrera es missing (WR-101), y el residual de DNS rebinding queda anotado (IN-102) — Resumen

**Después de un arranque en `solo-memoria`, cada `addHistory` vuelve a intentar con el archivo, sin temporizadores. Si ya se puede leer (o ya no existe), lo junta con lo de memoria y vuelve a guardar; si su contenido no sirve pero ya se puede apartar, lo aparta a `.ilegible` y sigue en un archivo nuevo. En los dos casos deja una sola línea `[HISTORY] recuperado`. Mientras no se pueda, el archivo queda byte a byte igual. Un ENOENT entre `existsSync` y la lectura ahora es `missing`, y `CONCERNS.md` registra el residual de DNS rebinding.**

## Rendimiento

- **Duración:** unos 59 min de reloj, de las 20:57:10Z a las ~21:56Z. De ellos, unos 36 min la Mac estuvo dormida (ver «Energía de la Mac»).
- **Tareas:** 3 de 3
- **Archivos:** 0 creados, 6 modificados
- **SHA de partida** (`git rev-parse HEAD` antes del primer edit, solo como registro): `6badac2684be811b6c639120948df3516f1c845e`

## Pre-vuelo de hooks (regla 3)

`[ "${SAGECONNECT_HOOKS_BYPASS:-0}" = "1" ] && echo BYPASS-ACTIVO || echo BYPASS-AUSENTE` imprimió **`BYPASS-ACTIVO`** (20:57:16Z). La variable la puso Yahir para la sesión; el agente no la puso, no la quitó y no tocó `.claude/settings.json`. Con los cinco hooks apagados, sus chequeos se hicieron a mano:

- **Redacción (regla 6, en lugar de `pre-commit-redaction`):** `25-20-redaccion.sh`, un script del scratchpad de la sesión, fuera del repo. Lee los patrones de sus fuentes al correr: 1 del comando de HANDOFF.md §1, 4 del arreglo `PATTERNS` de `.claude/hooks/pre-commit-redaction.sh` y 6 términos de la regla de HANDOFF.md §2. Los busca sin distinguir mayúsculas en el diff preparado completo, en `git diff --cached --name-only` y en el mensaje del commit. Autoprueba antes del primer uso: un mensaje de control armado en vivo con los términos de las fuentes dio `REDACCION-BLOQUEADA` (13 coincidencias, salida 1), y un texto limpio dio `REDACCION-OK`. Los tres commits del plan imprimieron `REDACCION-OK`, cada uno encadenado con `&&` a la salida del propio script, nunca a través de `tail` o `head`. Los patrones no se copian aquí.
- **Archivo crítico (regla 8, en lugar de `pre-edit-critical`):** ver «Alcance de `OperationManager.js`».
- **Siempre encendido (regla 7, en lugar de `pre-write-always-on`):** ver «Conteo de la regla 7».
- **Destructivos (en lugar de `pre-bash-destructive`):** no hubo `git stash`, `reset --hard`, `rebase`, `clean`, `checkout -- .`, `rm -rf` ni push. Las únicas eliminaciones fueron las de la regla 4: el CSV de `PaymentReconciliation`, borrado después de cada corrida completa con `rm` del archivo y `rmdir` de sus dos carpetas vacías. `git add` siempre fue con rutas explícitas; `.gitkeep` y `node_modules` sin preparar se dejaron como estaban.
- **Guardas de cada commit:** `25-20-guardas.sh` revisa el centinela del worktree (`gsd-spawn-toplevel`, que ya existía) contra `git rev-parse --show-toplevel`, rechaza HEAD suelto o en una rama protegida y exige `feat/panel-ejecucion`. Imprimió `GUARDAS-OK` antes de los tres commits.

## Energía de la Mac

`pmset -g log` (hora local, −06:00; copia en `25-20-pmset-sesion.txt` del scratchpad):

- A las 14:59:21 (20:59:21Z), dos minutos después del pre-vuelo y antes del primer edit, hubo `Entering Sleep state due to 'Clamshell Sleep' … Using Batt (Charge:2%)`.
- A las 15:00:42 la Mac quedó en corriente alterna, pero siguió con la tapa cerrada y en sueños de mantenimiento, con DarkWakes breves: dormida de 15:01:07 a 15:16:07 y de 15:18:40 a 15:38:30.
- En ese lapso no había ningún edit ni commit a medias; solo se cortó la primera respuesta del agente.
- A las 21:38:33Z el agente lanzó su propio `caffeinate -s -i -t 7200` (PID 72086, tope de 2 h; `-s` solo vale en corriente alterna). Desde ahí `pmset` no registró ningún reposo más.
- Cada corrida completa de Jest fue `caffeinate -i -s bash 25-20-comparar.sh <etiqueta>`: sigue envuelta en `caffeinate -i` y el texto del comando no cambia.
- Medido aquí para las próximas corridas: con la tapa cerrada y en corriente alterna, la aserción de `-s` (PreventSystemSleep) mantiene la Mac en DarkWake; la de `-i` no.

## Línea base y comparación (regla 4)

El comando es el de la regla 4, literal: el script lo extrae de este plan con `sed`, lo compara con `diff` contra la línea del propio script en cada corrida (SHA-256 del comando `33cd55dd…`, el mismo de los planes anteriores) e imprime la hora, los totales del JSON y los eventos de reposo de `pmset` en la ventana, y borra el CSV. Copias de cada JSON y conjunto en rojo en `corridas-25-20/<etiqueta>/` del scratchpad.

| Hora (UTC) | Qué | Totales (suites / rojas · pruebas / rojas / verdes / omitidas) | Salida |
|---|---|---|---|
| 21:39:23Z | antes del primer edit (`inicio`) | 68 / 6 · 1059 / 7 / 1051 / 1; 0 reposos | **`MISMO-CONJUNTO`** |
| 21:47:14Z | Tarea 2, código completo, antes del commit (`tarea2`) | 68 / 7 · 1067 / 8 / 1058 / 1; 0 reposos | una línea de más (abajo) → caso (b) |
| 21:48:04Z | `npx jest tests/api/panel-assets.test.js` | 7 de 7 | PASS |
| 21:48:22Z | la única comparación completa más que permite (b) (`tarea2-recorrida`) | 68 / 6 · 1067 / 7 / 1059 / 1; 0 reposos | **`MISMO-CONJUNTO`** |
| 21:52:54Z | cierre, después de la Tarea 3 (`cierre`) | 68 / 6 · 1067 / 7 / 1059 / 1; 0 reposos | **`MISMO-CONJUNTO`** |

1067 − 1059 = **8 pruebas nuevas** (S-22 y H-28..H-34) y las mismas 68 suites. Son los totales esperados por el plan en el orden normal de la ronda: 6 suites en rojo y 1,067 pruebas (7 en rojo, 1,059 en verde, 1 omitida).

**La re-corrida del caso (b), D-25-01.** La comparación de las 21:47:14Z imprimió una sola línea de más:
`api/panel-assets.test.js :: Archivos del panel y cascarón K-02: cada archivo de public/js/panel/ sale con su MIME`.

- **Mensaje real, leído del JSON de esa corrida** (35 ms, `tests/api/panel-assets.test.js:58:18`): para `vista.js` se esperaba `status: 200` y un `tipo` con `javascript`, y se recibió **`status: 501`** con `tipo: undefined`. Esa ruta sirve un archivo estático que existe: un 501 sin tipo no puede salir de ahí. Es la firma de D-25-01, la respuesta de otro proceso en `127.0.0.1`.
- **La suite está en la lista de las 11 de D-25-01** (`deferred-items.md`; usa `request(app)` 4 veces) y no es de este plan.
- **Loopback en el rango efímero.** El rango efímero de macOS va de 49152 a 65535. En `127.0.0.1` escuchan ahí tres puertos 49xxx de un servicio local de periféricos (`25-20-tarea2-lsof-efimeros.txt`), como describe D-25-01. El lanzador de vista previa (4555 a 4582) queda fuera de ese rango; no se usó ni se tocó.
- **Lo que se hizo:** la suite sola (21:48:04Z, 7 de 7) y una comparación completa más (21:48:22Z, `MISMO-CONJUNTO`), como manda la regla. El JSON de la corrida con el rojo de más quedó en `corridas-25-20/tarea2/`.

## Tarea 1 — pruebas en rojo (`55443c6`)

`npx jest tests/utils/HistoryStore.test.js tests/services/operation-history.test.js; test $? -ne 0 && echo ROJO-ESPERADO` imprimió **`ROJO-ESPERADO`** (21:42:48Z): 2 suites en rojo, **8 en rojo / 61 en verde / 69**, lo mismo que se midió al planear. Los ocho nombres, con el mensaje de Jest de cada uno:

1. `HistoryStore - archivo que desaparece al leerlo (WR-101) › S-22: un ENOENT entre existsSync y el stat o la lectura deja missing; los demás errores de E/S no cambian`: `toEqual` recibió `status: 'io-error'` con `"code": "ENOENT"` en lugar de `missing`.
2. `Historial - solo-memoria se recupera sin reinicio (WR-101) › H-28 (recuperación por carga): …`: en memoria quedó `['op-1', 'op-2']`, sin `op-viejo`.
3. `… › H-29 (recuperación por apartado): …`: `ENOENT … open '…/historial-ejecuciones.json.ilegible'`; no hay copia apartada.
4. `… › H-30 (carrera ENOENT al arrancar): …`: «Expected length: 0, Received length: 1», con la línea `[HISTORY] load-failed … motivo=error-de-lectura code=ENOENT solo-memoria code-apartar=ENOENT; …`.
5. `… › H-31 (_reset): …`: `_pendingHistoryFile` vale `undefined`.
6. `… › H-32 (el archivo desaparece en solo-memoria): …`: `ENOENT … open '…/historial-ejecuciones.json'`; ningún registro creó el archivo.
7. `… › H-33 (la lectura sigue bloqueada y el rename ya se permite): …`: `ENOENT … open '….ilegible'`; no hay copia apartada.
8. `… › H-34 (catch externo de initHistory): …`: `_pendingHistoryFile` vale `undefined`, después de que pasó la aserción de su línea `historial solo en memoria` (el `doMock` sí llega al `catch` externo).

Siguieron en verde, entre las otras 61, S-09b, S-09f, S-14, H-12, H-15, H-18, H-21, H-22, H-22b, H-23 y H-24, leídas por nombre del JSON de esa corrida.

| Criterio | Salida |
|---|---|
| Líneas quitadas en las dos suites por los commits del plan (`git log -p … --grep … \| grep '^-' \| grep -v '^---' \| grep -c .`, = 0) | **0** |
| `git show --format= --name-only HEAD -- src/ \| grep -c .` en ese commit (= 0) | **0** |

## Tarea 2 — implementación (`0fb4a19`)

- **`src/utils/HistoryStore.js`**: `ioErrorResult` devuelve `{ status: 'missing', records: [], dropped: 0 }` (sin `code`) cuando `err.code === 'ENOENT'`. Su JSDoc, el de `loadHistoryFile` y la viñeta de la cabecera dicen «ENOENT por carrera → missing (25-20, WR-101)». Nada más cambió en el archivo.
- **`src/services/OperationManager.js`** (crítico; solo `addHistory`, `initHistory` y `_reset`):
  - **`initHistory`:** `let ruta = null` antes del `try`; adentro, `ruta = path.join(…)` y `this._historyFile = ruta`. Se quitó el `const ruta` de la rama de error. La ruta queda pendiente en la rama `solo-memoria` (`this._pendingHistoryFile = ruta`) y en el `catch` externo (`null` si no se llegó a calcular). Los textos de bitácora no cambian. El JSDoc explica la propiedad: se asigna aquí y no en el constructor, vale `undefined` hasta `initHistory` (igual que `null`) y `addHistory` la reintenta.
  - **`addHistory`:** el bloque de reintento va después del `push` y la poda, y antes del guardado. Lleva el comentario de dos líneas del plan y su JSDoc se actualizó.
    - Con `loaded` o `missing`, junta lo leído (primero) con lo de memoria, asigna `_historyFile` y deja la línea info `[HISTORY] recuperado path=… registros=N descartados=M` o `… sin archivo previo`.
    - Con otro estado, toma el motivo de la misma tabla de `initHistory` (repetida con un comentario que lo dice) y llama a `setAsideHistoryFile`. Si aparta el archivo, asigna `_historyFile` y deja la línea warn `[HISTORY] recuperado path=… motivo=… code=… apartado=…`. Si no, nada.
    - Si quedó `_historyFile`, la ruta pendiente pasa a `null`. Después sigue el guardado de siempre.
  - **`_reset`:** `this._pendingHistoryFile = null` junto a `this._historyFile = null`.
- **Firmas sin cambio:** `addHistory(record)`, `initHistory()` y `loadHistoryFile(filePath, nowMs)`.
- **Llamadores revisados** (`command grep -rn`):
  - `loadHistoryFile` y `setAsideHistoryFile`: solo `OperationManager.js`.
  - `initHistory`: `src/index.js:25`.
  - `addHistory`, en seis sitios sin cambio: `src/routes/schedule-routes.js` 382, 393 y 511, y `src/services/CronScheduler.js` 86, 176 y 227.
  - `_pendingHistoryFile` fuera de `OperationManager.js` en `src/`: 0.
- `addHistory` e `initHistory` siguen sin lanzar: `loadHistoryFile` y `setAsideHistoryFile` nunca lanzan, y todo sigue dentro del `try` externo.

| Criterio | Al planear | Salida |
|---|---|---|
| Las cuatro suites + `git diff --quiet f4e69fd` de los archivos que la ronda no toca | — | **132 de 132** (21:46:33Z); **`ALCANCE-OK`**, otra vez después del commit y al cerrar |
| Comando de alcance del archivo crítico | — | **`ALCANCE-METODOS-OK`** (abajo) |
| `_pendingHistoryFile` en código de `OperationManager.js` (≥ 5) | 0 (prototipo: 6) | **6** |
| `[HISTORY] recuperado` en código de `OperationManager.js` (≥ 2) | 0 | **3** |
| `setTimeout(\|setInterval(\|addListener(\|new EventEmitter\|new Map\|new Set\|.on(\|.once(\|spawn(\|openSync(` en código de `OperationManager.js` (= 3) | 3 | **3** |
| `'ENOENT'` en código de `HistoryStore.js` (= 1) | 0 | **1** |
| `openSync(` en código de `HistoryStore.js` (= 1) | 1 | **1** |
| Comparación (8 pruebas más que al empezar) | — | **`MISMO-CONJUNTO`**, 1067 pruebas (21:48:22Z, después de la re-corrida del caso (b)) |

### Alcance de `OperationManager.js` (regla 8)

Antes del commit se pasó la misma lógica del comando de alcance sobre `git diff --cached -U0` (`25-20-alcance-previo.js`): `ALCANCE-PREVIO-OK`. Después del commit se corrió el comando de alcance del plan, extraído literal con `sed` a `25-20-cmd-alcance.sh` (SHA-256 `584f2c86…`). Su salida:

```
0fb4a19 DENTRO addHistory(record) { 275-282
0fb4a19 DENTRO addHistory(record) { 296-322
0fb4a19 DENTRO initHistory() { 346-354
0fb4a19 DENTRO initHistory() { 357-357
0fb4a19 DENTRO initHistory() { 366-367
0fb4a19 DENTRO initHistory() { 385-385
0fb4a19 DENTRO initHistory() { 393-393
0fb4a19 DENTRO initHistory() { 399-399
0fb4a19 DENTRO _reset() { 432-432
ALCANCE-METODOS-OK
```

Rangos permitidos en la versión de `0fb4a19` (JSDoc al cierre del método): `addHistory` 269-334, `initHistory` 336-402 y `_reset` 417-435. Los hunks, antiguo → nuevo:

| Hunk | Qué |
|---|---|
| `@@ -274,0 +275,8 @@` | 8 líneas del JSDoc de `addHistory` |
| `@@ -287,0 +296,27 @@` | el bloque de reintento, con su comentario de dos líneas |
| `@@ -311,3 +346,9 @@` | JSDoc de `initHistory` (ya no dice «hasta el siguiente arranque»; párrafo de la ruta pendiente) |
| `@@ -315,0 +357 @@` | `let ruta = null;` |
| `@@ -324 +366,2 @@` | `ruta = path.join(…)` y `this._historyFile = ruta;` |
| `@@ -343 +385,0 @@` | se quita `const ruta = this._historyFile;` |
| `@@ -350,0 +393 @@` | `this._pendingHistoryFile = ruta;` en la rama `solo-memoria` |
| `@@ -355,0 +399 @@` | `this._pendingHistoryFile = ruta;` en el `catch` externo |
| `@@ -387,0 +432 @@` | `this._pendingHistoryFile = null;` en `_reset` |

El constructor, los `require`, la cabecera y los demás métodos no cambiaron.

### Conteo de la regla 7

En las líneas agregadas de `src/` que no son comentario, las apariciones de `setTimeout(`, `setInterval(`, `.on(`, `.once(`, `addListener(`, `new EventEmitter`, `new Map`, `new Set`, `spawn(` u `openSync(` son **0**. En el archivo entero de `OperationManager.js` siguen siendo 3: el temporizador de `acquireLock` y los dos `Map` del constructor. Lo que crece queda acotado:

- la ruta pendiente es una sola cadena por instancia y `_reset()` la limpia;
- hay a lo más un intento de lectura por registro agregado, que termina en cuanto se recupera;
- la lectura conserva la guarda de 32 MiB (`too-large` sin leer el contenido);
- un intento fallido no deja ninguna línea.

### Mutantes (evidencia adicional, fuera del repo)

Los tres mutantes del plan se midieron contra esta implementación, uno a la vez y con las dos suites, en una copia desechable del árbol (`git archive HEAD` en `mut-25-20/` del scratchpad, con `node_modules` enlazado). El repo no se tocó: después de la corrida, `git diff --quiet HEAD -- src/` dio limpio. `25-20-mutantes.sh` (salida en `25-20-mutantes.txt`):

| Mutante | Cambio | Caen |
|---|---|---|
| control | ninguno | 0 de 69 |
| M-a | el reintento trata `missing` como error (`if (loaded.status === 'loaded')`) | **solo H-32** |
| M-b | sin la fila `io-error` → `error-de-lectura` en la tabla del reintento | **solo H-33** |
| M-c | el `catch` externo no guarda la ruta pendiente | **solo H-34** |

Es lo mismo que se midió al planear contra el prototipo: cada prueba nueva mata a su mutante y a ningún otro.

## Tarea 3 — guía y CONCERNS (`7da0c51`)

- **`docs/OPERATIONS.md`, «Where the history lives»** (en inglés):
  - La fila de `sin archivo previo` dice que también sale si el archivo se borró justo mientras el servicio arrancaba.
  - La fila de `solo-memoria` ya no dice «until the next restart». Ahora dice que el archivo no se toca, que el servicio lo reintenta cada vez que agrega un registro y que, al lograrlo, escribe `[HISTORY] recuperado` y vuelve a guardar en el archivo.
  - Tres filas nuevas: `recuperado` info (`registros=N descartados=M` o `sin archivo previo`), `recuperado` warn (`motivo=… code=… apartado=…`) y la tercera forma, `[HISTORY] load-failed err=…; historial solo en memoria`.
  - El párrafo de `motivo=` cubre las líneas `load-failed` que lo traen y la `recuperado` que aparta.
  - En «If something goes wrong with the file», la primera viñeta dice que el archivo queda igual hasta que el servicio lo pueda leer o apartar, y la viñeta de `solo-memoria` se reescribió: quitar la causa y esperar el siguiente registro, sin reiniciar. Reiniciar antes pierde lo que estaba solo en memoria; con `apartado=` se sigue la viñeta de la copia `.ilegible`.
- **`.planning/codebase/CONCERNS.md`, entrada de CORS:** viñeta nueva «Residual — DNS rebinding (finding IN-102 of the re-review, recorded in plan 25-20)», con sus cinco puntos:
  - el servidor no valida `Host`, ni en `serveHtmlWithKey` ni en `/api`;
  - una página cuyo dominio vuelve a resolver a la IP interna del servidor lee `/ejecucion.html` con la llave y llama a la escritura;
  - el aviso de red local de Chromium frena solo una parte;
  - no es una regresión de la fase 25 (T-25-67);
  - el arreglo futuro, una lista permitida de hosts (`ALLOWED_HOSTS`) con respuesta 421 o 403, va en una fase aparte.

  El vocabulario es neutral, sin nombres de clientes ni de servidores, y ningún archivo de código cambió.

| Criterio | Al planear | Salida |
|---|---|---|
| `until the next restart` en `docs/OPERATIONS.md` (= 0) | 1 | **0** |
| `[HISTORY] recuperado` / `historial solo en memoria` en `docs/OPERATIONS.md` (≥ 1) | 0 / 0 | **4 / 1** |
| `rebinding` (sin distinguir mayúsculas) / `ALLOWED_HOSTS` / `IN-102` en `CONCERNS.md` (≥ 1) | 0 / 0 / 0 | **1 / 1 / 1**; **`DOC-OK`** |
| Archivos de los commits del plan (`git log --format= --name-only … --grep \| sort -u`) | — | exactamente los seis de `files_modified` (antes de este resumen) |
| `src/server.js` y `src/routes` en los commits del plan (= 0) | — | **0** |
| Redacción de la regla 6 en los tres commits | — | `REDACCION-OK` en los tres |

## Commits de las tareas

| Tarea | Commit | Tipo | Archivos | Co-Authored-By |
|---|---|---|---|---|
| 1 | `55443c6` | `test(25-20)` | `tests/utils/HistoryStore.test.js`, `tests/services/operation-history.test.js` | no |
| 2 | `0fb4a19` | `fix(25-20)` | `src/utils/HistoryStore.js`, `src/services/OperationManager.js` | no |
| 3 | `7da0c51` | `docs(25-20)` | `docs/OPERATIONS.md`, `.planning/codebase/CONCERNS.md` | sí |

Ningún commit lleva trailer de Notion (regla 5) ni borró archivos.

## Desviaciones del plan

En el código, ninguna: las tres tareas se ejecutaron tal como están escritas.

En el proceso:

1. **Re-corrida del caso (b) de la regla 4 (D-25-01)** en la comparación de la Tarea 2. Es un caso previsto por la regla y quedó documentado arriba con su evidencia.
2. **`caffeinate -s` además de `-i`.** La Mac se durmió con la tapa cerrada y en batería (2 %) antes del primer edit, y después siguió con la tapa cerrada en corriente alterna. Para que las comparaciones fueran válidas, el agente lanzó su propio `caffeinate -s -i -t 7200` y envolvió cada corrida en `caffeinate -i -s`. El texto del comando de la regla 4 no cambió y la regla de `caffeinate -i` se cumple. El proceso es del agente y se detiene al cerrar el plan.
3. **Guarda de rama.** La lista permitida `worktree-agent-*` del protocolo de commits es para worktrees de agentes en paralelo. Este ejecutor corre en serie sobre la rama que designó el orquestador, `feat/panel-ejecucion`, así que la guarda revisó el centinela del worktree, la lista de ramas protegidas y esa rama exacta.

### Decisiones de detalle que el plan dejaba abiertas

- **Aserciones de más dentro de los casos pedidos, todas del mismo comportamiento:**
  - H-28: después del intento fallido no hay otra línea warn `[HISTORY]` (sin línea por intento, T-25-85) ni `.tmp`.
  - H-28 también pide 0 líneas warn `recuperado`, para que «una sola línea» sea de cualquier nivel.
  - H-31 pide 0 líneas `recuperado` en los dos niveles.
  - S-22 comprueba `not.toHaveProperty('code')`, porque `toEqual` ignora una llave con valor `undefined`.
- **H-34:** `jest.dontMock` va en un `finally` justo después del `jest.isolateModules`, y el `_reset()` de la instancia aislada en otro `finally`, para que también corra si una aserción falla. Las líneas de esa instancia se leen de su propio `logGenerator` simulado.
- **Guía:** la frase de la copia única ahora dice que también la reemplaza una recuperación que aparta el archivo, no solo un arranque, porque el reintento también aparta. La viñeta de `solo-memoria` remite a la de recuperación de la copia `.ilegible`, que está arriba.
- **La cabecera de `HistoryStore.js`** («fase 25, planes 25-02 y 25-14») no se tocó: el plan limita el cambio a `ioErrorResult`, a los dos JSDoc y a la viñeta de `loadHistoryFile`.

## Cumplimiento de las puertas TDD

La Tarea 1 tiene `tdd="true"`. RED en `55443c6` (`test(25-20)`): 8 en rojo por comportamiento ausente. GREEN en `0fb4a19` (`fix(25-20)`): las cuatro suites en verde. No hubo REFACTOR. El GREEN es un `fix` y no un `feat`, como manda la regla 5 para un cierre de hueco.

## Modelo de amenazas

| Amenaza | Mitigación | Prueba |
|---|---|---|
| T-25-83 (pérdida de la sesión) | reintento en `addHistory` que carga y mezcla, o aparta, antes de volver a escribir | H-28 (sobrevive al reinicio), H-29, H-32, H-33 y H-34 |
| T-25-84 (escribir sobre lo no leído) | `_historyFile` solo se asigna después de `loaded`/`missing` o de un `rename` a `.ilegible` que funcionó | H-22 sin cambios; H-28: con el candado puesto, archivo byte a byte igual y sin `.tmp` |
| T-25-85 (CPU y disco) | sin temporizadores; a lo más un intento por registro; guarda de 32 MiB; sin línea por intento fallido | H-28 (una sola línea `recuperado`, ninguna por el intento fallido); regla 7 = 0 |
| T-25-86 (repudio) | línea `[HISTORY] recuperado` en tres formas, documentada con la tercera de `load-failed` | H-28, H-29, H-32 y H-33; `docs/OPERATIONS.md` |
| T-25-87 (carrera ENOENT) | `missing`, no `io-error` | S-22, H-30 y H-32 |
| T-25-88 (DNS rebinding) | aceptada: residual en `CONCERNS.md` y arreglo en una fase aparte | — (solo documentación) |

No hay superficie nueva fuera del modelo: ni rutas, ni red, ni base de datos. Los únicos accesos a archivos son la lectura y el `rename` a `.ilegible` del mismo archivo, que ya existían; ahora también pueden ocurrir después del arranque.

## Stubs

Ninguno: hay 0 coincidencias de `TODO`, `FIXME`, `placeholder`, `coming soon` o `not available` en las líneas agregadas por los tres commits.

## Siguiente

- **25-21** (IN-101, página, ola 10) no comparte archivos con este plan. Después siguen **25-22** (ola 11) y **25-23** (ola 12). **25-13** sigue en espera.
- **Para las próximas corridas en esta Mac:** con la tapa cerrada y en corriente alterna, un `caffeinate -s` propio con tope (`-t`) mantiene el DarkWake y evita reposos a media corrida; `caffeinate -i` no. En batería, `-s` no vale.
- **Nota para 25-13 (servidor de pruebas), sin bloquear nada:** en Windows, `solo-memoria` aparece con un `EBUSY` de otro programa. H-28 a H-33 lo simulan con espías de `fs`, y el reintento no depende del sistema. Revisarlo en el servidor de pruebas, abriendo el archivo con otro programa durante un ciclo, es opcional.

## Self-Check: PASSED

- FOUND: `src/utils/HistoryStore.js`, `src/services/OperationManager.js`, `tests/utils/HistoryStore.test.js`, `tests/services/operation-history.test.js`, `docs/OPERATIONS.md`, `.planning/codebase/CONCERNS.md` y este resumen.
- FOUND: `55443c6` (test), `0fb4a19` (fix) y `7da0c51` (docs). Los dos de código no llevan `Co-Authored-By` y el de documentación sí.
- Las comparaciones de inicio, de la Tarea 2 (después de la re-corrida del caso (b)) y de cierre dieron `MISMO-CONJUNTO`. `ALCANCE-OK` y `ALCANCE-METODOS-OK` se volvieron a medir al cerrar, con los mismos valores.
