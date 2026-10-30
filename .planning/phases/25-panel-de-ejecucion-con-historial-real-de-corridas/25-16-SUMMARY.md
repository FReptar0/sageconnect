---
phase: 25-panel-de-ejecucion-con-historial-real-de-corridas
plan: 16
subsystem: api
tags: [historial, joi, zona-horaria, cors, seguridad, in-01, in-03, jest, supertest]

requires:
  - phase: 25-15
    provides: "docs/OPERATIONS.md al día con 25-14 y 25-15 (este plan edita sobre esa versión)"
  - phase: 25-18
    provides: "el aviso «La ejecución no terminó» (texto aprobado el 2026-10-29) que la guía documenta"
provides:
  - "schedule-schemas.js: un solo esquema de fecha con zona (fechaConZona) en historyQuerySchema e historyRangeSchema; sin zona o con fecha sola → 400 «must include a timezone (Z or +hh:mm)»"
  - "src/server.js: cors({ origin: false }); ninguna respuesta lleva cabeceras Access-Control-*"
  - "tests/api/cors-mismo-origen.test.js: O-01..O-04 contra el src/server.js real, atado a 127.0.0.1"
  - "A-03 ampliado (3 filas) y A-10 en schedule-history.test.js; réplica de security.test.js al día con src/server.js"
  - "IN-01 registrado como corregido en CONCERNS.md, con su residual; STACK.md y SECURITY.md al día; la guía con la zona obligatoria y el aviso de ejecución interrumpida"
affects: [25-19, 25-13]

tech-stack:
  added: []
  patterns:
    - "Fecha con zona obligatoria: Joi.date().iso().custom() sobre helpers.original, con su propio mensaje; el then de un when no repite la regla (Joi la evaluaría dos veces)"
    - "Cabeceras HTTP probadas contra el src/server.js real y atado a 127.0.0.1, nunca con request(app) (D-25-01)"

key-files:
  created:
    - tests/api/cors-mismo-origen.test.js
  modified:
    - src/routes/schemas/schedule-schemas.js
    - src/server.js
    - tests/api/schedule-history.test.js
    - tests/api/security.test.js
    - docs/OPERATIONS.md
    - .planning/codebase/CONCERNS.md
    - .planning/codebase/STACK.md
    - SECURITY.md

key-decisions:
  - "25-16: from y to del historial exigen zona explícita (Z o ±hh:mm/±hhmm) con un solo esquema, fechaConZona; sin zona o con fecha sola responden 400. El then del when de la consulta es Joi.date().greater(ref), sin repetir la regla de zona"
  - "25-16: CORS solo para el mismo origen (cors({ origin: false })); si apareciera un cliente de navegador de otro origen, se agrega su origen a una lista permitida (cors({ origin: [...] }))"
  - "25-16: la réplica de tests/api/security.test.js sigue a src/server.js (origin: false) y sus dos pruebas de CORS fijan ahora la ausencia de cabeceras (cambio deliberado, como D-14)"
  - "25-16: la guía describe el aviso «La ejecución no terminó» para cualquier ejecución manual (el botón del panel o «Ejecutar Ahora»), porque el panel decide por source == 'manual'"

patterns-established:
  - "Las cabeceras de seguridad se prueban con la app real (src/server.js) y no solo con una réplica: la réplica fijaba la política que había que cerrar"

requirements-completed: [REQ-25-04, REQ-25-10, REQ-25-12, REQ-25-06, REQ-25-11]

duration: 15min
completed: 2026-10-30
---

# Fase 25 Plan 16: `from`/`to` con zona obligatoria (IN-03) y CORS solo para el mismo origen (IN-01) — Resumen

**Una consulta manual del historial sin zona horaria ya no pasa: `from` y `to` exigen `Z` o `±hh:mm` y, sin zona o con fecha sola, responden 400 con «must include a timezone (Z or +hh:mm)», así que la zona del servidor ya no cambia las filas (D-17). Y el servicio dejó de reflejar cualquier `Origin`: con `cors({ origin: false })` ninguna respuesta lleva cabeceras `Access-Control-*`, de modo que una página de otro origen abierta en el navegador del operador ya no puede leer `/ejecucion.html` con la llave inyectada, ni el historial, ni pasar el preflight del disparo con `x-api-key`. El panel y las páginas del mismo origen funcionan igual.**

## Rendimiento

- **Duración:** 15 min de reloj (16:49:13Z a 17:03:49Z, hasta escribir este resumen). La Mac estuvo despierta todo el tiempo: entre las 10:49 y las 11:03 hora local, `pmset -g log` solo registra aserciones, sin `Sleep`, `Wake` ni `DarkWake`. Cada comparación completa tardó 6 s.
- **Tareas:** 3 de 3
- **Archivos:** 1 creado y 8 modificados
- **SHA de partida** (`git rev-parse HEAD` antes del primer edit, solo como registro): `c181ef5bcf4dbfb64d1cdac856da3ee8d7469a0e`

## Pre-vuelo de hooks (regla 3)

`[ "${SAGECONNECT_HOOKS_BYPASS:-0}" = "1" ] && echo BYPASS-ACTIVO || echo BYPASS-AUSENTE` imprimió **`BYPASS-ACTIVO`** (16:49:28Z). La variable la puso Yahir para la sesión; el agente no la puso ni la quitó y no tocó `.claude/settings.json`. Con los cinco hooks apagados, sus chequeos se hicieron a mano:

- **Redacción (regla 6):** un script del scratchpad de la sesión, fuera del repo, lee los patrones de sus fuentes al correr: el del comando de HANDOFF.md §1, las 4 entradas del arreglo `PATTERNS` de `.claude/hooks/pre-commit-redaction.sh` y los 6 términos citados en la línea de la regla de HANDOFF.md §2. Busca sin distinguir mayúsculas en el diff preparado completo (`git diff --cached`, sin exclusiones), en `git diff --cached --name-only` y en el mensaje del commit, y solo sale con 0 si todo da 0. Antes del primer commit se comprobó que detecta: un mensaje de control armado en el momento con el primer término de la regla de §2 dio salida 1 (`REDACCION-BLOQUEADA`), y un texto limpio, salida 0 (`REDACCION-OK`). Cada commit va encadenado con `&&` a la salida propia del chequeo, sin `tail` ni `head` de por medio. Los patrones no se copian aquí.
- **Siempre encendido (regla 7):** en las líneas agregadas de `src/` que no son comentario, el conteo de `setTimeout(`, `setInterval(`, `.on(`, `.once(`, `addListener(`, `new EventEmitter`, `new Map`, `new Set`, `spawn(` y `openSync(` dio **0** antes de los dos commits de código (`a63bdd6` y `fa85858`). En la suite nueva, `afterEach` llama `operationManager._reset()`, que cancela el temporizador del candado que toma O-04, y `afterAll` cierra el servidor y borra la carpeta temporal. Jest salió limpio, sin manejadores abiertos, y no quedó ninguna carpeta `sageconnect-cors-*` en el directorio temporal del sistema.
- **Archivo crítico (regla 8):** ver «El hunk de `src/server.js`».
- **Destructivos:** sin `git stash`, `reset --hard`, `rebase`, `clean`, `checkout -- .`, `rm -rf` ni push. Lo único que se borró fue el CSV de la regla 4, con `rm` de ese archivo y `rmdir` de sus dos carpetas vacías después de cada corrida completa. `git add` y `git commit` siempre con rutas explícitas; `.gitkeep` y `node_modules`, sin seguimiento, se dejaron como estaban. La vista previa del orquestador (puertos 4555–4580) y sus procesos no se tocaron: las suites usan puertos efímeros en 127.0.0.1.

## Línea base y comparación (regla 4 y decisiones del orquestador)

El comando de comparación es el de la regla 4, literal. El script del scratchpad lo extrae del plan con `sed` y, antes de cada corrida, compara con `diff` su propia línea contra la del plan: idénticas byte a byte (544 bytes). El script además imprime los totales del JSON, guarda una copia de la corrida y borra el CSV. Todas las corridas fueron con `caffeinate -i`.

| Momento | Hora (UTC) | Comando | Suites / rojas · pruebas / rojas / verdes / saltadas | Salida |
|---|---|---|---|---|
| Antes del primer edit | 16:50:38Z–16:50:44Z | comparación de la regla 4 | 67 / 6 · 1050 / 7 / 1042 / 1 | **`MISMO-CONJUNTO`** |
| Tarea 1, antes del commit del verde | 16:55:40Z–16:55:46Z | comparación de la regla 4 | 67 / 6 · 1054 / 7 / 1046 / 1 | **`MISMO-CONJUNTO`** |
| Tarea 2, antes del commit del verde | 16:59:30Z–16:59:36Z | comparación de la regla 4 | 68 / 6 · 1058 / 7 / 1050 / 1 | **`MISMO-CONJUNTO`** |
| Al cerrar, después de la Tarea 3 | 17:02:27Z–17:02:33Z | comparación de la regla 4 | 68 / 6 · 1058 / 7 / 1050 / 1 | **`MISMO-CONJUNTO`** |

Sin re-corridas: ninguna corrida tuvo un rojo de más, así que no aplicaron ni las inestabilidades conocidas (la línea (h) de `schedule-trigger-import`, D-25-01, `log-generator`) ni la regla del reposo. 1050 → 1054 son las tres filas nuevas de A-03 y A-10; 1054 → 1058 y 67 → 68 son O-01..O-04 en su suite nueva.

## Tarea 1: IN-03, `from` y `to` con zona obligatoria

### Rojo (`5cd8204`)

En `tests/api/schedule-history.test.js`, solo líneas nuevas: una línea en la cabecera, tres filas al final del `test.each` de A-03 (`from sin zona`, `to sin zona`, `fecha sola`) y A-10 al final del `describe`.

- **A-10 (a):** con el conjunto fijo cargado y el reloj congelado, como A-02, `GET /api/schedule/history` con `-06:00` da el mismo `total` (12) y los mismos `operationId` que con `RANGOS.hoy` (`pageSize: 50`, todas las filas en una página).
- **(b) y (c):** el resumen con `from` sin zona y el CSV con `to` sin zona responden 400.
- **(d):** `errors[0]` contiene `timezone` y, además, el nombre del campo (`"from"` o `"to"`).

`npx jest tests/api/schedule-history.test.js` (16:53:10Z–16:53:11Z): **4 failed, 16 passed, 20 total**. Fallan exactamente:

- `A-03 (validación): from sin zona → 400` (Expected 400, Received 200)
- `A-03 (validación): to sin zona → 400` (Expected 400, Received 200)
- `A-03 (validación): fecha sola → 400` (Expected 400, Received 200)
- `A-10 (IN-03, D-17): un desfase explícito da lo mismo que Z, y sin zona el resumen y el CSV responden 400`: falla en la línea 591, en la parte (b) del resumen (Expected 400, Received 200). La parte (a) ya pasa: fija que un desfase explícito da lo mismo que `Z`.

### Medición previa del esquema (antes de editar)

Script del scratchpad con el Joi del repo (17.13.3) y el esquema exacto de la sección de interfaces, corrido con `TZ=UTC` y con `TZ=America/Mexico_City`. **Las dos salidas son idénticas:**

- **Pasan:** `Z`, `-06:00` (se convierte a `2026-10-27T06:00:00.000Z`) y `+0000`.
- **400 con `"from" must include a timezone (Z or +hh:mm)`** (o `"to" …`): sin zona y con fecha sola, en los dos esquemas. Es un solo mensaje, sin repetir.
- **Sin cambio:** `to` anterior o igual a `from` sigue dando `"to" must be greater than "ref:from"`; `{}` y `{ page: '2' }` siguen pasando; en el rango, sin `to` sigue dando `"to" is required`.

### Verde (`a63bdd6`)

En `src/routes/schemas/schedule-schemas.js`:

- **`fechaConZona`:** `Joi.date().iso().custom(…)`, que acepta el valor solo si `String(helpers.original)` termina en `Z` o en `[+-]hh:mm`/`[+-]hhmm`; si no, devuelve `helpers.error('any.invalid')`, con `.messages({ 'any.invalid': '{{#label}} must include a timezone (Z or +hh:mm)' })`.
- **`historyQuerySchema`:** `from: fechaConZona`; `to: fechaConZona.when('from', { is: Joi.exist(), then: Joi.date().greater(Joi.ref('from')) })`.
- **`historyRangeSchema`:** `from: fechaConZona.required()`; `to: fechaConZona.greater(Joi.ref('from')).required()`.
- **Comentarios:** solo los de esos dos esquemas, para explicar la zona explícita (IN-03, D-17), el `toISOString()` del panel y por qué el `then` no repite la regla.

`npx jest tests/api/schedule-history.test.js tests/api/schedule-routes.test.js` (16:55:13Z–16:55:14Z): **2 suites en verde, 27 de 27**.

**Llamadores revisados:** el panel arma `desde`/`hasta` con `inicioDiaMx(…).toISOString()` (`public/js/panel/rangos.js`), siempre con `Z`. `schedule.html` y `tests/services/history-cron.test.js` piden el historial sin parámetros. `tests/helpers/panel-preview.js` tiene rutas propias. Nada se rompe.

**Cambio visible para consultas manuales:** una consulta hecha a mano (Postman, un script) que mandaba `from`/`to` sin zona antes recibía filas que dependían de la zona del equipo; ahora recibe 400 con el mensaje. Como `from` ya trae zona siempre, el nombre del CSV, que se arma con el día de México de `from`, tampoco depende ya de la zona del equipo.

| Criterio | Al planear | Salida |
|---|---|---|
| `custom(` en código de `schedule-schemas.js` | 0 | **1** |
| `helpers.original` en código de `schedule-schemas.js` | 0 | **1** |
| Líneas quitadas de `schedule-history.test.js` en los commits del plan | — | **0** |
| Comparación al cerrar la tarea | — | **`MISMO-CONJUNTO`** |

## Tarea 2: IN-01, CORS solo para el mismo origen

### Paso 0, verificación previa (16:57:53Z)

Los cuatro comandos del plan, tal cual, desde un script del scratchpad (para no romper las comillas):

```
### 1) grep -nE "https?://" public/*.html public/js/*.js public/js/panel/*.js | grep -v "w3.org"
public/404.html:9:    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0-alpha3/dist/css/bootstrap.min.css" rel="stylesheet"
public/404.html:11:    <link href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css" rel="stylesheet">
public/404.html:12:    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0-alpha3/dist/js/bootstrap.bundle.min.js"
public/index.html:9:    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0-alpha3/dist/css/bootstrap.min.css" rel="stylesheet"
public/index.html:11:    <link href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css" rel="stylesheet">
public/index.html:12:    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0-alpha3/dist/js/bootstrap.bundle.min.js"
public/logs.html:9:    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0-alpha3/dist/css/bootstrap.min.css" rel="stylesheet"
public/logs.html:11:    <link href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css" rel="stylesheet">
public/logs.html:12:    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0-alpha3/dist/js/bootstrap.bundle.min.js"
public/payments.html:9:    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0-alpha3/dist/css/bootstrap.min.css" rel="stylesheet"
public/payments.html:11:    <link href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css" rel="stylesheet">
public/payments.html:12:    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0-alpha3/dist/js/bootstrap.bundle.min.js"
public/pos.html:9:    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0-alpha3/dist/css/bootstrap.min.css" rel="stylesheet"
public/pos.html:11:    <link href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css" rel="stylesheet">
public/pos.html:12:    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0-alpha3/dist/js/bootstrap.bundle.min.js"
public/schedule.html:9:    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0-alpha3/dist/css/bootstrap.min.css" rel="stylesheet"
public/schedule.html:11:    <link href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css" rel="stylesheet">
public/schedule.html:12:    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0-alpha3/dist/js/bootstrap.bundle.min.js"
public/schedule.html:15:    <script src="https://unpkg.com/cronstrue@3.14.0/dist/cronstrue.min.js"></script>
public/schedule.html:16:    <script src="https://unpkg.com/cronstrue@3.14.0/locales/es.min.js"></script>
(salida: 0)
### 2) grep -nE "fetch\(['\"\`]https?://" public/*.html public/js/*.js public/js/panel/*.js | wc -l
       0
### 3) grep -rniE "cross-origin|origen cruzado|localhost:3000|otro dominio|another origin" docs README.md
(salida: 1)
### 4) grep -rln "localhost:3030\|127.0.0.1:3030" src scripts
src/utils/EomNotification.js
(salida: 0)
```

Coincide con lo medido al planear:

1. **URLs absolutas en `public/`:** solo hojas y scripts de CDN en las páginas anteriores (Bootstrap, Font Awesome y cronstrue). Son cargas salientes que no consumen esta API.
2. **`fetch` a una URL absoluta:** 0. Todas las llamadas usan rutas relativas, y el único `EventSource` (`schedule.html:576`) también.
3. **`docs` y `README.md`:** nada (salida 1, sin coincidencias).
4. **`localhost:3030` en `src` y `scripts`:** solo `src/utils/EomNotification.js:284`, la base del enlace del pie de un correo. Es navegación y no usa CORS.

Los clientes que no son navegador (scripts del operador, Postman) nunca dependieron de CORS, y la llamada saliente al servicio de validación de licencias tampoco. Ninguna salida mostró una página de otro origen que llame a la API, así que se siguió sin preguntar. Fuera del repositorio no hay nada que revisar con comandos: Yahir no conoce ninguna página o aplicación fuera de SageConnect que llame a la API desde un navegador (respuesta textual «No conozco ninguna», 2026-10-29).

### Rojo (`d78e31e`)

`tests/api/cors-mismo-origen.test.js`, contra el `src/server.js` real:

- **Mocks:** `../../src/config` (como `panel-pages.test.js`, más `schedule.lockTimeoutMs: 60000` y una carpeta temporal propia del proceso en `paths`), `../../src/services/LicenseValidator` con `isValid: () => true` (modelo `enforcement.test.js`) y `../../src/utils/LogGenerator` (`logGenerator: jest.fn()`).
- **Servidor:** escucha con `app.listen(0, '127.0.0.1')` y se prueba con `request(server)`.
- **O-04:** el `Origin` es el del propio servidor de prueba (`http://127.0.0.1:<puerto>`).
- **O-02:** además de la cabecera, comprueba el estado 200, para asegurar que la respuesta sin cabeceras viene de la ruta real con licencia válida.

`npx jest tests/api/cors-mismo-origen.test.js` (16:58:23Z–16:58:24Z): **3 failed, 1 passed, 4 total**. Fallan exactamente:

- `O-01: /ejecucion.html con un Origin ajeno se sirve con su llave, pero sin Access-Control-Allow-Origin`: línea 104, Received `"http://sitio-ajeno.example"`.
- `O-02: el historial, su resumen y su CSV con un Origin ajeno no llevan Access-Control-Allow-Origin`: línea 116, Received `"http://sitio-ajeno.example"`.
- `O-03: el preflight del disparo con x-api-key desde un Origin ajeno no recibe cabeceras CORS`: línea 128, Received `"http://sitio-ajeno.example"`.

O-04 pasa. En el rojo, O-01 ya pasaba el 200 y el `<meta>` con la llave y caía en la cabecera: es justo la exposición de IN-01.

### Verde (`fa85858`)

- **`src/server.js`:** el comentario y la llamada del bloque de CORS pasan a `app.use(cors({ origin: false }))`, con un comentario en español: CORS cerrado (fase 25, IN-01); el tablero es del mismo origen; sin cabeceras `Access-Control-*`, una página de otro origen no puede leer las respuestas, incluida la llave que inyecta `serveHtmlWithKey`; los clientes que no son navegador no dependen de CORS.
- **`tests/api/security.test.js`:** el cambio deliberado de la sección siguiente.

Verificación automática de la tarea, literal (16:59:12Z–16:59:13Z): `npx jest tests/api/cors-mismo-origen.test.js tests/api/security.test.js tests/api/panel-pages.test.js tests/api/panel-assets.test.js tests/api/html-key-injection.test.js && git diff --quiet cff36db -- package.json package-lock.json src/config.js && echo ALCANCE-OK` → **5 suites en verde, 39 de 39**, y **`ALCANCE-OK`**.

Solo dos suites del repo miran cabeceras CORS (`cors-mismo-origen` y `security`), y `src/` no usa `cors` fuera de `src/server.js`.

### El cambio deliberado de `tests/api/security.test.js` (como D-14)

**Razón:** la réplica dice imitar `src/server.js` y fijaba justo la política que IN-01 cierra. Ninguna otra aserción existente cambia.

| | Antes | Después |
|---|---|---|
| `createTestApp()` | `cors({ origin: true, methods: ['GET', 'POST', 'PUT', 'OPTIONS'], allowedHeaders: ['Content-Type', 'x-api-key'] })` | `cors({ origin: false })`, igual que `src/server.js` |
| Prueba de la L97 | «response includes Access-Control-Allow-Origin when Origin header sent», con `toBeDefined()` | «a cross-origin request gets no Access-Control-Allow-Origin (same-origin only)», con `toBeUndefined()` |
| Prueba de la L104 | «preflight OPTIONS request returns allowed methods»: `status` 204 y `access-control-allow-headers` con `x-api-key` | «a cross-origin preflight gets no CORS headers»: `access-control-allow-origin` y `access-control-allow-headers` indefinidos, sin aserción de `status` (lo pone Express, no CORS) |

### El hunk de `src/server.js` (regla 8)

`git diff --cached -U0 -- src/server.js`, antes del commit `fa85858`, dio un solo hunk, `@@ -24,6 +24,5 @@ app.use(helmet({ contentSecurityPolicy: false }));`:

```diff
-// CORS -- allow cross-origin requests with API key header
-app.use(cors({
-    origin: true,
-    methods: ['GET', 'POST', 'PUT', 'OPTIONS'],
-    allowedHeaders: ['Content-Type', 'x-api-key'],
-}));
+// CORS cerrado (fase 25, IN-01): el tablero y sus llamadas son del mismo origen.
+// Con origin: false no sale ninguna cabecera Access-Control-*, así que una página
+// de otro origen no puede leer las respuestas, incluida la llave que inyecta
+// serveHtmlWithKey. Los clientes que no son navegador no dependen de CORS.
+app.use(cors({ origin: false }));
```

El hunk cae en el bloque de CORS: las líneas 24-29 al planear. El `require('cors')` de la línea 4, helmet, los límites de peticiones, `serveHtmlWithKey` y las rutas no se tocaron.

| Criterio | Al planear | Salida |
|---|---|---|
| `origin: true` / `origin: false` / `allowedHeaders` en código de `src/server.js` | 1 / 0 / 1 | **0 / 1 / 0** |
| `require('cors')` en `src/server.js` | 1 | **1** (sin cambio) |
| `origin: true` / `origin: false` en código de `tests/api/security.test.js` | 1 / 0 | **0 / 1** |
| Hunks de `src/server.js` en los commits del plan (`git log -p … --grep … \| grep '^@@' \| wc -l`) | — | **1** |
| Verificación automática de la tarea | — | **`ALCANCE-OK`** (39 de 39) |
| Comparación al cerrar la tarea | — | **`MISMO-CONJUNTO`** |

## Tarea 3: guía y registros (`a3be0fb`)

- **`docs/OPERATIONS.md`, «Endpoints»:** la frase «Times are ISO 8601 in UTC.» pasa a decir que `from` y `to` son ISO 8601 con desfase explícito, `Z` o `±hh:mm`, con los dos ejemplos del plan (el mismo instante), y que una hora sin desfase o una fecha sola responde 400, para que la zona del servidor nunca cambie el resultado. En la fila de `GET /api/schedule/history?…`, «`from` and `to` are ISO 8601» pasa a «… with an explicit offset».
- **`docs/OPERATIONS.md`, viñeta «Not recorded»:** si el panel estaba abierto y el botón había iniciado esa ejecución (una manual: el botón del panel o "Ejecutar Ahora"), el panel muestra el aviso de error "La ejecución no terminó" ("Operación {op8}. Se interrumpió antes de terminar, por ejemplo por un reinicio del servicio, y no quedó en el historial.", con `{op8}` = los primeros 8 caracteres del id) en lugar de un resultado; una automática cortada así no muestra aviso. Los textos de la página van en español y con las comillas rectas con que la guía ya cita la interfaz.
- **`.planning/codebase/CONCERNS.md`, «Security Considerations»:** entrada nueva «Permissive CORS policy — FIXED in Phase 25 (plan 25-16, finding IN-01 of 25-REVIEW.md)», con:
  - **Risk:** la llave en el `<meta>`, el historial, el CSV y las rutas de escritura con esa llave.
  - **Exposure:** desde la fase 7, en producción.
  - **Fix:** `cors({ origin: false })`, la verificación del repositorio, ningún cliente conocido fuera de él, y los clientes que no son navegador. La dependencia se queda.
  - **Files** y **Tests**.
  - **Residual:** la llave sigue en la página para quien llegue directo al puerto 3030, por el diseño «Server-Side HTML Key Injection» de `ARCHITECTURE.md`, y ese control es la red. Además, un cliente de navegador fuera del repositorio no se puede descartar desde el código: si apareciera, se agrega su origen a la lista permitida `cors({ origin: [...] })`.
  - **Redacción:** vocabulario neutral; el servicio de licencias solo aparece como «license validation service», sin su propósito.
- **`.planning/codebase/STACK.md`:** `cors@^2.8.6`, «configured with `origin: false` since Phase 25 (same origin only; no `Access-Control-*` headers; IN-01)».
- **`SECURITY.md` (viaja al cliente):** en la viñeta de Express, CORS «restricted to the same origin (`cors({ origin: false })`: no response carries `Access-Control-*` headers, so a page from another origin cannot read the responses)». Nada del servicio de validación de licencias ni de su propósito, ningún nombre de cliente ni de servidor; el resto del archivo no cambia.

| Criterio | Al planear | Salida |
|---|---|---|
| Verificación automática de la tarea | — | **`DOC-OK`** |
| «Times are ISO 8601 in UTC» en `docs/OPERATIONS.md` | 1 | **0** |
| «explicit offset» en `docs/OPERATIONS.md` | 0 | **2** |
| «cors» (sin mayúsculas) en `CONCERNS.md` | 0 | **6** |
| «origin: false» en `STACK.md` | 0 | **1** |
| «La ejecución no terminó» en `docs/OPERATIONS.md` | 0 | **1** |
| `origin: [` en `CONCERNS.md` | 0 | **1** |
| «origin: false» en `SECURITY.md` | 0 | **1** |
| «allow-list of methods» en `SECURITY.md` | 1 | **0** |
| `git log --format= --name-only -E --grep='^(feat\|test\|fix\|docs\|refactor)\(25-16\): ' \| sort -u`, antes del commit de este resumen | — | exactamente los **nueve** archivos de `files_modified` |
| Redacción de la regla 6 en los cinco commits del plan | — | **`REDACCION-OK`** en los cinco |

## Verificación del plan

- `npx jest` de las siete suites de `<verification>` (17:02:19Z–17:02:20Z): **7 suites en verde, 66 de 66**.
- Comparación al cerrar: **`MISMO-CONJUNTO`** (17:02:27Z).
- `git diff --quiet cff36db -- package.json package-lock.json src/config.js`: **sin cambios** desde `cff36db`. La dependencia `cors` se queda.

## Commits de las tareas

| Tarea | Commit | Tipo | Archivos | Co-Authored-By |
|---|---|---|---|---|
| 1 (rojo) | `5cd8204` | `test(25-16)` | `tests/api/schedule-history.test.js` | no |
| 1 (verde) | `a63bdd6` | `fix(25-16)` | `src/routes/schemas/schedule-schemas.js` | no |
| 2 (rojo) | `d78e31e` | `test(25-16)` | `tests/api/cors-mismo-origen.test.js` | no |
| 2 (verde) | `fa85858` | `fix(25-16)` | `src/server.js`, `tests/api/security.test.js` | no |
| 3 | `a3be0fb` | `docs(25-16)` | `docs/OPERATIONS.md`, `.planning/codebase/CONCERNS.md`, `.planning/codebase/STACK.md`, `SECURITY.md` | sí |

Sin trailer de Notion (regla 5). Ningún commit borró archivos.

## Para el control de cambios

**Para el control de cambios:** un cliente de navegador fuera del repositorio no se puede descartar desde el código (Yahir no conoce ninguno: «No conozco ninguna», 2026-10-29); si apareciera, se agrega su origen a una lista permitida (`cors({ origin: [...] })`).

## Desviaciones del plan

En lo que pide el plan, ninguna: los criterios de las tres tareas salieron como los fija el plan, sin correcciones de las reglas 1 a 3 y sin re-corridas. Hay cinco precisiones de redacción o de rigor, ninguna de alcance:

1. **La viñeta «Not recorded» dice «una manual: el botón del panel o "Ejecutar Ahora"»,** donde el plan dice «la había iniciado su botón». `avisoFin` (`public/js/panel/textos.js:24`) decide con `source == 'manual'`, y el servidor pone `manual` en los dos disparos. Si el panel está abierto mientras corre un «Ejecutar Ahora» de `/schedule.html` y el servicio se reinicia, también sale el aviso. La guía ya usaba esa definición de `manual` (viñeta `source`).
2. **En `CONCERNS.md`, el servicio de validación de licencias no aparece como «cliente».** El plan lo pone en la lista de clientes que no son navegador, pero no llama a esta API: el servicio lo consulta hacia afuera. La entrada dice que los clientes que no son navegador (scripts, Postman) nunca dependieron de CORS, «and neither does the outbound call to the license validation service». Es el mismo hecho, dicho con exactitud y con el vocabulario neutral de HANDOFF §2.
3. **A-10 (d) también exige el nombre del campo en `errors[0]`** (`"from"` en el resumen, `"to"` en el CSV), además de `timezone`. Se midió antes en el scratchpad, en las dos zonas.
4. **O-02 también exige el estado 200,** para que la ausencia de la cabecera se mida sobre la respuesta real de la ruta, con licencia válida, y no sobre un error.
5. **En «Endpoints» la frase vieja se sustituyó entera,** sin conservar una afirmación sobre la zona de las respuestas (el plan pide cambiarla por la de `from`/`to`). Además, la entrada de `CONCERNS.md` lleva una viñeta «Files», como las demás de la sección.

## Modelo de amenazas

| Amenaza | Mitigación | Prueba |
|---|---|---|
| T-25-67 (lectura de la llave y del historial desde otro origen) | `cors({ origin: false })` | O-01 y O-02 con el `src/server.js` real |
| T-25-68 (escritura con la llave desde otro origen) | sin `Access-Control-Allow-Headers`, el navegador no envía `x-api-key` entre orígenes | O-03 |
| T-25-69 (cliente legítimo roto) | paso 0 (ningún cliente del repositorio), la respuesta de Yahir y la lista permitida como salida | O-04 (mismo origen: 409 con la llave, 401 sin ella y la página con su llave) |
| T-25-70 (resultado según la zona del equipo) | Joi exige zona | A-03 (tres filas) y A-10 |
| T-25-71 (la llave para quien llega directo al puerto) | aceptada: diseño de inyección del lado del servidor; el control es la red | registrada como residual en `CONCERNS.md` |

## Superficie nueva y stubs

- **Superficie nueva:** ninguna; la del servicio se reduce. No hay rutas, red ni archivos nuevos, y la suite nueva vive en `tests/`, que no viaja al build.
- **Stubs:** ninguno.

## Cumplimiento de las puertas TDD

- **Tarea 1:** RED `5cd8204` (`test(25-16)`), con exactamente las tres filas nuevas de A-03 y A-10 en rojo; GREEN `a63bdd6` (`fix(25-16)`), con 27 de 27.
- **Tarea 2:** RED `d78e31e` (`test(25-16)`), con exactamente O-01, O-02 y O-03 en rojo; GREEN `fa85858` (`fix(25-16)`), con 39 de 39.

Sin REFACTOR. Los GREEN son `fix` y no `feat`, como manda la regla 5 para un cierre de huecos. En las dos tareas el `test` va antes del `fix` en la historia (`git merge-base --is-ancestor`).

## Siguiente

- **25-19** (WR-53 y WR-57, ola 9, solo la página).
- **25-13** sigue en espera, por las condiciones del SPEC «Entrega».
- **Nada en servidores:** este plan no se desplegó, no se publicó la rama y no tocó el repo del build.

## Self-Check: PASSED

- FOUND: `src/routes/schemas/schedule-schemas.js`, `tests/api/schedule-history.test.js`, `src/server.js`, `tests/api/security.test.js`, `tests/api/cors-mismo-origen.test.js`, `docs/OPERATIONS.md`, `.planning/codebase/CONCERNS.md`, `.planning/codebase/STACK.md`, `SECURITY.md`
- FOUND: `5cd8204` (test), `a63bdd6` (fix), `d78e31e` (test), `fa85858` (fix) y `a3be0fb` (docs). Los cuatro de código van sin `Co-Authored-By` y el de documentación con él.
- `MISMO-CONJUNTO` en las cuatro comparaciones; `ALCANCE-OK`; `DOC-OK`; un solo hunk en `src/server.js`; 0 líneas quitadas de `schedule-history.test.js`.
