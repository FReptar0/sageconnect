# Phase 25: Panel de ejecucion con historial real de corridas - Context

**Gathered:** 2026-10-27
**Status:** Ready for planning

<domain>
## Phase Boundary

La página del botón (`/ejecucion.html`) se reemplaza por un panel construido con Preact + htm que muestra el estado real de cada ejecución: pasos en vivo, resultado según sus pasos, origen botón o automática, información clave, resumen del día e historial de 7 días que sobrevive reinicios. Del lado del servidor, sin tocar la base de datos: resumen de pasos y resultado real en el historial, campo de origen, persistencia del historial en un archivo, datos del servicio para el pie y `/` redirigido al panel.

</domain>

<spec_lock>
## Requirements (locked via SPEC.md)

**12 requirements are locked.** See `25-SPEC.md` for full requirements, boundaries, and acceptance criteria.

Downstream agents MUST read `25-SPEC.md` before planning or implementing. Requirements are not duplicated here.

**In scope (from SPEC.md):**
- Nuevo panel en `/ejecucion.html` (misma dirección que hoy) según la pantalla «Panel del botón» del diseño.
- Resumen de pasos y resultado según los pasos en cada registro del historial.
- Campo de origen (`manual` o `cron`) en la operación en curso y en el historial.
- Historial persistente de 7 días en un archivo bajo `LOG_PATH`, con rango en `/api/schedule/history`.
- Datos del servicio para el pie (versión, build, servidor, entorno del portal, empresas).
- Redirección de `/` al panel.
- Librería de interfaz ligera copiada dentro de `public/` (sin paso de compilación).
- Pruebas Jest de todo lo del servidor y prueba manual en zcl-rds-test.

**Out of scope (from SPEC.md):**
- Pantallas de órdenes de compra y de pagos — fases siguientes.
- Clave de soporte — llega con las pantallas que escriben en el portal.
- Ocultar las páginas anteriores y el 404 nuevo — fase siguiente; aquí solo cambia `/`.
- Cambios en la base de datos (tablas, columnas, consultas) — el panel no necesita ninguno.
- Cambiar la lógica del ciclo (por ejemplo, seguir con los demás pasos después de un fallo).
- Correos nuevos por ejecuciones fallidas — los avisos por correo actuales no cambian.
- Conteos por paso («12 facturas descargadas») — requiere instrumentar cada controlador.
- Bitácora en vivo — Yahir la quitó del diseño el 2026-10-22.
- Registrar una ejecución que un reinicio interrumpió a la mitad.

</spec_lock>

<decisions>
## Implementation Decisions

### Librería y forma de la página (elegido por Yahir)
- **D-01:** La página se construye con **Preact 10.29.8 + htm 3.1.1**, copiados dentro del proyecto en `public/js/vendor/` (sin CDN, sin paso de compilación) y cargados como ES modules con un import map. Es la misma base que usarán después las pantallas de OC y pagos.
  - **Corrección del 2026-10-27** (hallazgo del contrato de diseño, verificado en `src/server.js:94-98`): el montaje `/public` fuerza `Content-Type: text/html` a todo archivo y helmet manda `nosniff`, así que JS y CSS bajo `public/vendor/` no cargarían. `/js` (de `public/js/`) es el único montaje con MIME por extensión: la librería va en `public/js/vendor/` y los archivos del panel en `public/js/panel/`.
  - **Versión:** Preact 11.0.0 es del 2026-09-30 y 11.1.0 salió el mismo 2026-10-27; se usa la serie 10 (10.29.8, del 2026-08-01), con el mismo criterio con que se descartó Tabler 1.7.0 el 2026-10-20.
  - **Licencias:** Preact es MIT y htm es **Apache-2.0** (cumple el «MIT o equivalente» del SPEC); se copia el `LICENSE` de cada uno junto a su archivo. Se registra el SHA-256 de cada archivo copiado (los medidos están en `25-UI-SPEC.md`, «Registry Safety») y el archivo no se edita.
- **D-02:** Los datos del servidor se pintan siempre como texto (nodos de texto de Preact). **Prohibido `dangerouslySetInnerHTML`** y cualquier `innerHTML` con datos del API. Continúa la regla T-LKI-01 / fase 23 D-11.
- **D-03:** La página sigue en `public/ejecucion.html`, servida por `serveHtmlWithKey` (`src/server.js:147`) para conservar la llave inyectada que usa el disparo. Se quitan de esta página Bootstrap 5.3.0-alpha3 y Font Awesome; el CSS es propio, con la fuente del sistema y los colores del estilo «Clara». La página **no** carga `public/js/shared.js`: su `apiCall()` llama a `showToast()`, que usa `bootstrap.Toast` y lanzaría un `ReferenceError` sin Bootstrap. El panel lleva su propio `fetch` que lee `<meta name="x-app-key">` igual que `resolveApiKey()`, y el HTML conserva un `</head>` literal, que es donde `serveHtmlWithKey` inyecta la llave.

### Detalle de cada ejecución (elegido por Yahir)
- **D-04:** Al dar clic en una fila del historial **se despliegan sus pasos** con la misma barra dividida de arriba (duración, error y «No corrió»). El detalle se pide al servidor solo al abrir la fila (`GET /api/schedule/history/:operationId`), para que la lista siga siendo ligera.

### Avisos emergentes (elegido por Yahir — aclara REQ-12)
- **D-05:** Salen avisos **al iniciar y al terminar las ejecuciones del botón**, y **al terminar con error cualquier ejecución** (también las automáticas). Las automáticas que terminan bien **no** muestran aviso: solo actualizan el panel. Es la lectura de «ejecución observada» del requisito 12. El de éxito se cierra solo a los 6 s y el de error se queda hasta cerrarlo.
- **D-06:** Un clic que recibe 409 muestra un aviso de información («Ya hay una ejecución en curso»), no de error.

### Formato de hora (elegido por Yahir)
- **D-07:** Horas en **24 horas** (`11:38:04`) y fechas `dd/mm/aaaa`, siempre en `America/Mexico_City` con `Intl.DateTimeFormat`, sin depender de la zona del servidor ni del navegador.

### Historial en el servidor (técnico, decidido por Claude)
- **D-08:** El resumen de pasos se arma **en un solo lugar, dentro de `OperationManager`**, no en `CronScheduler.js` ni en `schedule-routes.js`. Hoy los dos llamadores registran en orden distinto (el cron hace `releaseLock` y luego `addHistory`; el disparo manual hace `addHistory` y luego `releaseLock`), así que el diseño debe funcionar en los dos órdenes sin volver a copiar el bloque. El contador de PATTERNS.md §S-6 para el bloque del importador sigue en 2 de 3 (fase 23 D-01): esta fase no agrega una tercera copia.
- **D-09:** `success` pasa a `false` cuando algún paso del resumen tiene error, y `errors` agrega «paso (empresa): motivo» por cada uno. Lo calcula `OperationManager` al registrar, sin cambiar los llamadores. Una ejecución que lanza (comportamiento de hoy) sigue con `success: false`.
- **D-10:** El origen se guarda como `source: 'manual' | 'cron'`: el disparo y el cron lo pasan al tomar el candado (parámetro opcional y aditivo de `acquireLock`), queda en la operación en curso de `/api/operations/status` y se copia al registro. Los registros viejos o de caminos sin origen (liberación forzada, tiempo agotado) quedan sin `source` y el panel los muestra como «—».
- **D-11:** El candado sigue siendo uno solo, `background-cycle`, para el botón y el cron (fase 22 D-06). Esta fase no cambia la adquisición ni el auto-release de 14 min.
- **D-12:** Persistencia en **un archivo JSON bajo `config.paths.logs`** (mismo patrón que los centinelas `*.sent` de `src/background.js:431` y `:537`), reescrito de forma atómica en cada registro (archivo temporal + `rename`), con las escrituras en serie (una a la vez). Se conservan los registros de los últimos 7 días con un **tope duro de 2,000** para que la memoria quede acotada aunque el reloj se mueva. Al arrancar se lee el archivo; si no existe o está ilegible, se arranca vacío y se registra un aviso, sin lanzar.
- **D-13:** Un error al escribir o leer el archivo **nunca** cambia el resultado de la ejecución ni retrasa `releaseLock`: queda un aviso en bitácora y el registro sigue en memoria. Sin temporizadores nuevos en el servidor (CLAUDE.md §3).
- **D-14:** Cambian **a propósito** tres aserciones existentes, y el plan debe declarar cada una de forma explícita:
  - `tests/services/operation-manager.test.js` «ring buffer evicts oldest entry after 101 pushes (max 100)»: el límite deja de ser 100 y pasa a 7 días con tope de 2,000 (SPEC REQ-4).
  - `tests/services/cron-scheduler.test.js:185-188` y `tests/api/schedule-routes.test.js:243-246`: fijan `acquireLock` con exactamente 2 argumentos. Con D-10 pasan a exigir además el origen (`cron` y `manual`), así que quedan más estrictas.
  - **Corrección del 2026-10-27:** el mapa de patrones encontró las dos últimas (H-1). Ninguna otra aserción existente cambia.
  - Las pruebas que escriben el historial usan una carpeta temporal propia, nunca `/tmp` compartido ni el `LOG_PATH` real.
  - El historial **no** se lee al cargar el módulo: se carga de forma explícita desde `src/index.js`, como `initScheduler()`. Así las suites que simulan `paths.logs = '/tmp'` no se contaminan entre sí (PATTERNS H-3).
- **D-14b:** `addHistory` **nunca lanza**. En el disparo manual corre dentro de un `.then()`, así que un error ahí haría que el `.catch()` de `src/routes/schedule-routes.js` guardara un segundo registro como fallido (PATTERNS H-2). La escritura reutiliza `writeSentinelAtomically` y `readSentinelPayload` de `src/utils/EomNotification.js` (PATTERNS, «Archivo del historial»).
  - **Corrección del 2026-10-28 (cierre de huecos, 25-14):** solo para el archivo del historial, la lectura y la escritura dejan de reutilizar `readSentinelPayload` y `writeSentinelAtomically` (hallazgo WR-02 de `25-REVIEW.md`). `readSentinelPayload` devuelve `null` ante cualquier error, así que no deja distinguir un archivo bloqueado por otro programa (E/S) de uno dañado (contenido), y el fsync antes del `rename` no puede ir en `writeSentinelAtomically` sin cambiar los centinelas de fin de mes. `src/utils/HistoryStore.js` lleva su propia lectura (`loadHistoryFile`, que separa `io-error` de `unreadable` y `too-large`) y su propio escritor atómico con fsync (`writeHistoryFileAtomically`); `initHistory` aparta a `.ilegible` lo que no pudo leer o, si no puede, deja el historial solo en memoria, y nunca escribe encima. Los centinelas `*.sent` siguen con las funciones de `src/utils/EomNotification.js`, sin cambios. Lo demás de D-14b (`addHistory` nunca lanza) y de D-12/D-13 sigue igual.
- **D-14c:** El resumen de pasos se busca **por `operationId`**, no por tipo de candado: hay cinco caminos que registran, en tres órdenes distintos respecto a `releaseLock` (PATTERNS). El motivo de error muestra el **nombre de la base** (p. ej. `COPDAT`), traducido desde el id de empresa del portal que trae `stepProgress[].tenant` (PATTERNS H-7). `GET /api/schedule/history` sin parámetros sigue llamando `getHistory(24)` (PATTERNS H-5).

### API del historial (técnico, decidido por Claude)
- **D-15:** `GET /api/schedule/history` sin parámetros sigue devolviendo las últimas 24 h con los mismos campos de hoy más los nuevos (compatibilidad con `schedule.html`). Con parámetros: `from` y `to` (ISO, calculados por la página en hora de México), `origin` (`manual` | `cron`), `result` (`ok` | `error`), `page` y `pageSize` (máximo 50). Responde registros compactos: conteo de pasos correctos y totales, paso que falló y su motivo, sin la lista completa de pasos. Devuelve también el total para la paginación.
- **D-16:** `GET /api/schedule/history/:operationId` devuelve el registro completo con sus pasos (para D-04 y para la barra cuando no hay ejecución en curso). El CSV se genera en el servidor con los mismos filtros (`format=csv` o ruta propia, a criterio del plan), en UTF-8 con BOM y encabezados en español.
- **D-17:** Los cortes de «hoy», «ayer» y «últimos 7 días» los calcula la página en `America/Mexico_City` y los manda como `from`/`to`; el servidor solo filtra por `startedAt`. Así un servidor en UTC (como el de la migración) no cambia los resultados.

### Datos del servicio (técnico, decidido por Claude)
- **D-18:** Nuevo `GET /api/system/info` en las rutas de sistema, con el mismo acceso que `/api/system/tenants`. Devuelve: `version` de `package.json`, `build` (commit corto leído una sola vez al arrancar de `.git/HEAD` y su referencia, o de `packed-refs`, en la carpeta del servicio; `null` si no es un checkout), `host` (`os.hostname()`), `portalEnv` (`pruebas` si la URL del portal contiene `sandbox`, si no `produccion`), `companies` (nombres de las bases configuradas) y `timezone`. **Nunca** la URL completa, llaves, secretos ni contraseñas; una prueba lo verifica contra los valores secretos de la configuración.

### Página: datos en vivo (técnico, decidido por Claude)
- **D-19:** Se conserva la consulta a `/api/operations/status` cada 3.5 s con **un solo** `setInterval`, pausado con `visibilitychange` y limpiado al salir de la página (fase 23 D-15). El historial se vuelve a pedir cuando la consulta ve que una ejecución terminó (paso de «en curso» a «sin ejecución») y cuando cambian los filtros; no hay otro temporizador.
- **D-20:** Se conserva el fail-safe de la fase 23 (D-13, D-14): si la consulta falla o trae una forma rara, el botón queda habilitado y la página no lanza. Un clic de más devuelve un 409 inofensivo.
- **D-21:** La detección de «Importando a Sage» sigue siendo la última entrada de `stepProgress` sin `finishedAt`, comparada contra el literal `startChildProcess` (fase 23 D-12).
- **D-22:** Los pasos se agrupan por empresa: los 7 de cada empresa en el orden de `forResponse` más el registro en Sage al final. Con una sola empresa (Capstone hoy) son 8 segmentos, como en el diseño. «No corrió» se deriva de la lista fija de los 7 pasos contra los que sí empezaron en esa empresa.
- **D-23:** El texto visible no usa el vocabulario prohibido de HANDOFF §2 y no nombra al integrador anterior (HANDOFF §1). Se corre el grep de redacción sobre todo `public/` nuevo antes de cada commit.

### Claude's Discretion
- Nombres exactos de funciones, archivos de la página (`public/js/panel/*.js` u otro) y del archivo de historial (p. ej. `historial-ejecuciones.json`).
- Si el CSV va en `?format=csv` o en ruta propia.
- Cómo `OperationManager` conserva los pasos para el llamador que registra después de soltar el candado (D-08), siempre acotado y sin estructuras que crezcan.
- Distribución interna de los componentes de Preact y del CSS, siguiendo la pantalla «Panel del botón».

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Requisitos y diseño
- `.planning/phases/25-panel-de-ejecucion-con-historial-real-de-corridas/25-SPEC.md` — Locked requirements — MUST read before planning.
- Lienzo «Pantallas SageConnect», pantalla «Panel del botón»: https://claude.ai/artifact/4F6iffkLG2ZnQ4VYWiQKbx — diseño aprobado (estados con el ajuste `estado`: Sincronizando, Listo, Con error). Privado: pedir a Yahir que lo comparta si un agente no lo puede abrir.

### Reglas del repo
- `CLAUDE.md` §3 (siempre encendido), §6 (pitfalls: firma de utilidades compartidas), §9 (invariante de timeouts).
- `HANDOFF.md` §1 (nunca nombrar al integrador anterior, grep antes de cada commit) y §2 (vocabulario prohibido en archivos que ve el cliente).

### Fases anteriores que fijan cómo se hace
- `.planning/phases/23-boton-invoca-importador/23-CONTEXT.md` — D-01 (bloque del importador duplicado a propósito, contador 2/3), D-11 a D-15 (texto estático, detección del importador, fail-safe, sin recursos nuevos).
- `.planning/phases/22-botones-ejecucion-por-tarea/22-CONTEXT.md` — D-06 (un solo candado `background-cycle`), D-07 (historial con `taskId: 'background-cycle'`).
- `.planning/codebase/ARCHITECTURE.md` — «Always-On Patterns», en especial «Server-Side HTML Key Injection» y «Polling + Heartbeat UI Pattern».
- `.planning/codebase/CONVENTIONS.md` — CommonJS, `logGenerator`, 4 espacios.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/services/OperationManager.js`: candados con `stepProgress` (`startStep`/`endStep`), `addHistory`/`getHistory(hours)`, `MAX_HISTORY = 100`, `_reset()` para pruebas. Es donde se centraliza D-08 a D-14.
- `src/services/CronScheduler.js:60-185`: tick del cron (toma el candado, `forResponse`, paso `startChildProcess`, `releaseLock` y después `addHistory`); `getSchedulerStatus()` ya da `nextRun` y `lastRun` (`:268-274`).
- `src/routes/schedule-routes.js:133-296`: disparo manual (candado, `forResponse`, importador, `addHistory` y después `releaseLock`); `GET /history` en `:114-130`.
- `src/routes/operations-routes.js:39-46`: `GET /api/operations/status` expone las operaciones en curso con `stepProgress`.
- `src/routes/system-routes.js:11-43`: `/health`, `/tenants`, `/license`; lugar para `/info`.
- `src/server.js:122` `serveHtmlWithKey()`, `:147` ruta de `/ejecucion.html`, `:156` redirección de `/`, `:158-160` 404.
- `public/js/shared.js`: `apiCall()` y `resolveApiKey()` (lee `<meta x-app-key>`).
- `src/background.js:431` y `:537`: patrón de archivos bajo `config.paths.logs` (centinelas).

### Established Patterns
- Fail-safe del botón y escritura idempotente del estado (fase 23 D-10, D-14).
- Una prueba por endpoint nuevo en `tests/api/` (fase 23 D-16) y mocks de módulo como en `tests/api/schedule-routes.test.js:1-120`.
- `scripts/obfuscate.js` copia `public/` tal cual (`COPY_AS_IS`): la librería copiada viaja sin ofuscar al build.

### Integration Points
- `acquireLock` tiene 2 llamadores (`src/routes/schedule-routes.js:142`, `src/services/CronScheduler.js:68`): el parámetro de origen es opcional y aditivo (CLAUDE.md §6 pitfall 2: auditar llamadores).
- `addHistory` tiene llamadores en `CronScheduler.js` (tick, licencia inactiva, tiempo agotado) y en `schedule-routes.js` (disparo, liberación forzada).
- Pruebas existentes que tocan el historial: `tests/services/operation-manager.test.js` (incluida la del anillo de 100, ver D-14) y `tests/api/schedule-trigger-import.test.js:513-602`.

</code_context>

<specifics>
## Specific Ideas

- Estilo «Clara» elegido por Yahir el 2026-10-22 (fondo `#EEF2F7`, tarjetas blancas, azul `#2563EB`, verde `#16A34A`, rojo `#DC2626`, fuente del sistema) y el acomodo definido entonces: estado y botón grande; barras divididas de los pasos; información clave; resumen; historial con paginación; pie con versión, servidor, portal, base de Sage y hora del servidor.
- Error real que el panel debe mostrar bien: si falla `downloadCFDI`, los pasos 3 a 7 de esa empresa no corren y el importador sí; la ejecución hoy queda como correcta.
- En el pie, la insignia «Producción» o «Pruebas» sale de `portalEnv` (D-18), para que nadie confunda el servidor de pruebas con producción.

</specifics>

<deferred>
## Deferred Ideas

- Pantallas de órdenes de compra y de pagos, clave de soporte, ocultar las páginas anteriores y el 404 nuevo — fases siguientes (ya diseñadas en el mismo lienzo).
- Correo cuando una ejecución termina con error — idea anotada el 2026-10-22; no entra aquí.
- Conteos por paso (cuántas facturas, pagos y OCs) — requiere instrumentar los controladores.

### Reviewed Todos (not folded)
- «Reconcile REQUIREMENTS.md after the RETRY-C* supersessions» — documentación de los reintentos, no del panel.
- «Fix uploadPayments lookback to prevent missed payments» — ya lo cubre la ventana de 30 días de los reintentos.
- «Support partial payment completion for incomplete uploads» — es la fase 21.
- «OC dedupe misses CANCELLED and OPEN statuses» — lógica de órdenes, no del panel.

</deferred>

---

*Phase: 25-panel-de-ejecucion-con-historial-real-de-corridas*
*Context gathered: 2026-10-27*
