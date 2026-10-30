---
phase: 25-panel-de-ejecucion-con-historial-real-de-corridas
reviewed: 2026-10-30T17:59:23Z
depth: standard
files_reviewed: 24
files_reviewed_list:
  - SECURITY.md
  - docs/OPERATIONS.md
  - public/js/panel/api.js
  - public/js/panel/app.js
  - public/js/panel/ciclo.js
  - public/js/panel/historial-ui.js
  - public/js/panel/historial.js
  - public/js/panel/textos.js
  - src/routes/schemas/schedule-schemas.js
  - src/server.js
  - src/services/OperationManager.js
  - src/utils/HistoryQuery.js
  - src/utils/HistoryStore.js
  - tests/api/cors-mismo-origen.test.js
  - tests/api/schedule-history.test.js
  - tests/api/security.test.js
  - tests/helpers/panel-preview.js
  - tests/helpers/panel-smoke.js
  - tests/panel/ciclo.test.js
  - tests/panel/estado-textos.test.js
  - tests/panel/motivos-historial.test.js
  - tests/services/operation-history.test.js
  - tests/utils/HistoryQuery.test.js
  - tests/utils/HistoryStore.test.js
findings:
  critical: 0
  warning: 2
  info: 2
  total: 4
status: issues_found
previous_review: cff36db
---

# Fase 25: re-revisión del cierre de huecos (25-14 a 25-19)

**Revisado:** 2026-10-30T17:59:23Z
**Profundidad:** standard
**Archivos revisados:** 24
**Estado:** issues_found

Esta es la **re-revisión del cierre de huecos** (planes 25-14 a 25-19). La revisión original de la fase —51 archivos, 0 críticos, 10 advertencias y 10 informativos— está completa en `cff36db` (`git show cff36db:.planning/phases/25-panel-de-ejecucion-con-historial-real-de-corridas/25-REVIEW.md`). Abajo: cómo quedó cada hallazgo que entró al cierre, los hallazgos nuevos (numerados desde 101) y lo que de la revisión original sigue abierto.

## Cómo se hizo esta revisión

- Diff revisado: `26baab3..fce6dbc` sin `.planning/` (24 archivos, +1,411 / −132). Rama `feat/panel-ejecucion`.
- Contexto leído sin revisarlo: `src/background.js` (pasos de `forResponse`), `src/services/CronScheduler.js` (orden `releaseLock` → `addHistory` del tick, `noOverlap`), `src/routes/schedule-routes.js` (disparo, liberación forzada y rutas del historial), `src/index.js`, `src/middleware/validate.js`, `node_modules/cors/lib/index.js` (2.8.6), y del panel `estado.js`, `pasos.js`, `motivos.js`, `rangos.js` y `componentes.js`.
- Las 12 suites del alcance corrieron en verde durante la revisión: 223 de 223 (`tests/panel`, `HistoryStore`, `HistoryQuery`, `operation-history`, `cors-mismo-origen`, `schedule-history`, `security`). También `tests/services/history-cron.test.js` (tick real del cron): 6 de 6. No apareció el CSV de la línea base.
- Reproducciones, todas con scripts fuera del repo (scratchpad de la sesión) y sin tocar ningún archivo del repo:
  - el `OperationManager` y el `HistoryStore` reales con la configuración simulada por `require.cache`, comparados contra la versión de partida extraída con `git archive 26baab3`;
  - el esquema Joi real (17.13.3) con `TZ=UTC` y `TZ=America/Mexico_City`;
  - el `app.js` real en Chrome sin ventana (`--dump-dom`, tiempo virtual), con la vista previa del repo como servidor interno sin modificarla y una envoltura de `fetch` propia; puertos efímeros en 127.0.0.1;
  - los módulos puros del panel copiados como ESM para derivar textos.
- Redacción (HANDOFF §1 y §2): el diff de los 24 archivos y los mensajes de los 32 commits dan 0 coincidencias.
- No se reporta lo ya decidido: el arreglo estructural de WR-01 (D-25-03), IN-04, IN-51 a IN-56, D-25-01, D-25-02, la línea base en rojo, el peso del JS, los cambios deliberados de aserción (S-09f, Q-21, la réplica de `security.test.js`), el texto «La ejecución no terminó», CORS solo mismo origen, el escritor propio con fsync, los topes 3 s / 10 s / 30 s vencidos por el `setInterval`, la página 1 al cambiar el día (no al reconectar) y el total 0 en página > 1.

## Verificación de los hallazgos de `cff36db`

| Hallazgo | Plan | Estado | Evidencia |
|---|---|---|---|
| WR-02 | 25-14 | **Cerrado en parte** | Lo que pedía el hallazgo está: `HistoryStore.js:180-214` separa `io-error` (con `code`) de `unreadable` y `too-large`; `:223-234` escribe con temporal, `fsyncSync` y `closeSync` en un `finally` antes del `rename`; `:253-264` aparta a una sola copia `.ilegible` y nunca lanza; `OperationManager.js:339-353` aparta o, si no puede, deja `_historyFile = null`; el `catch` externo también (`:354-357`). H-21 a H-24 son discriminantes (H-22 compara bytes después de un `addHistory`). Queda un residual nuevo en la rama `solo-memoria`: ver **WR-101** (medido: con el candado pasajero, 0 registros tras el reinicio contra 672 con el código de partida). |
| WR-01 (solo mitigación) | 25-15 | **Cerrado** (lo que cubre la mitigación) | `OperationManager.js:140-141` marca `fromSnapshot` con una copia nueva; `HistoryStore.js:130-134` deja `success: false` y agrega el texto si la foto trae un paso abierto, salvo `['Timeout']` y `['ManualForceRelease']`. En el tick del cron el registro siempre sale de la foto (`CronScheduler.js:173-176`: `releaseLock` antes de `addHistory`), así que se revisó que el flujo normal no cambie: todos los pasos de `background.js` cierran en su `finally`, y H-02 y C-02 (`history-cron.test.js`, tick real) siguen en verde con `success: true`. `noOverlap: true` impide que el siguiente tick del cron se encime con la continuación fantasma; el caso con clic y el corte entre pasos siguen en D-25-03. Cómo pinta el panel el registro nuevo: **WR-102**. |
| IN-02 | 25-15 | **Cerrado** | (a) `HistoryStore.js:98-101` guarda `summary` con `cleanErrorText` (ids y tope de 500), con o sin pasos; `HistoryQuery.js:235` lo sanea también en el compacto. (b) `HistoryQuery.js:101-113`, `tenantLabels`: una empresa sin base sale como `empresa N` en `errors`, `steps[].error`, `failedReason`, compacto y CSV (Q-23). Nota sin acción: `GET /history` sin parámetros y el detalle devuelven lo guardado tal cual (`schedule-routes.js:158`, `:230`), así que los registros guardados antes del despliegue conservan su `summary` crudo hasta que se poden (7 días); no hay fuga activa conocida (25-REVIEW ya lo daba por defensa). |
| IN-03 | 25-16 | **Cerrado** | `schedule-schemas.js:52-54`, `:57-61`, `:76-77`. Medido con el esquema real en `TZ=UTC` y en `TZ=America/Mexico_City`, con salidas idénticas: `Z`, `-06:00` y `-0600` pasan, y las dos formas del desfase dan el mismo instante; sin zona, con fecha sola, con `+06` (solo horas), con `z` minúscula o con un número de ms → 400. El `then` del `when` concatena con la base: `to` sin zona responde 400 con y sin `from`. El panel siempre manda `toISOString()` (`rangos.js:26`). |
| IN-01 | 25-16 | **Cerrado** (CORS) | `server.js:24-28`. En `cors@2.8.6`, con `origin: false` el middleware llama `next()` sin escribir cabeceras ni contestar el preflight (`middlewareWrapper`). En `src/` no hay ninguna cabecera CORS manual (el SSE de `operations-routes.js:57` tampoco). O-01 a O-03 corren contra el `src/server.js` real y fallaron en su rojo. El residual de DNS rebinding no está en `CONCERNS.md`: ver **IN-102**. |
| WR-54 | 25-17 | **Cerrado** | `ciclo.js:10-51` (registro con `AbortController` por entrada, `conTope` con cierre en `finally`, `unaALaVez`); `app.js:25-29` (toda petición por `conTope`), `:98`, `:127` (vencer en el único `setInterval`). La entrada sale del `Set` por cuatro caminos y un `fetch` cancelado siempre rechaza, también durante `res.json()` y `res.blob()`: el registro no crece. Humo `colgado` (`vuelo-maximo-1`) y `disparo-colgado`. Por diseño, el tope efectivo es de 3 a 6.5 s para el estado y de 10 a 13.5 s para lo demás, porque solo vence en el tick (decidido). |
| WR-55 | 25-17 | **Cerrado** | `app.js:128-129`: sin `beforeunload`; `pagehide` detiene y `pageshow` con `persisted` y la pestaña visible reanuda. `seguir()` es idempotente (`parar()` limpia el intervalo antes de crear otro), así que un `pageshow` más un `visibilitychange` no duplican el intervalo. Humo `antes-de-salir`, discriminante: `consultas-despues-no` en el rojo y `consultas-despues-si` en el verde. |
| WR-56 | 25-17 | **Cerrado** (el arranque oculto) | `app.js:130`; humo `oculta` (`oculta-consultas-0`). Queda otro camino por el que sí se consulta con la pestaña oculta: una repetición pendiente de `unaALaVez` que sobrevive a `parar()`. Reproducido en **IN-101**. |
| WR-58 | 25-17 | **Cerrado** | `textos.js:57-60` (`textoServicio(s, sinRespuesta)`), `app.js:140`, `:147`; E-13 y humo `sin-conexion`/`colgado`. S6 no cambia (decidido). |
| WR-51 | 25-18 | **Cerrado** | `app.js:32-37`: escritor único con versión (`r.vu`); `ciclo.js:54-57`: `aceptaUltimo` nunca retrocede a un registro que empezó antes. C-07 y humo `detalle-lento`. Se probó además una carrera de dos lecturas del mismo id en una reconexión que también observa el fin: el resumen llega antes que el detalle de `terminar` y la segunda lectura da 500. La tarjeta queda en S1a mientras dura la lectura de `terminar` y se repara sola con su `L.resumen()` final (en el arnés, a los 8.6 s virtuales queda en «Última ejecución 11:58:20 … correcta»). No es hallazgo. |
| WR-52 | 25-18 | **Cerrado** | `ciclo.js:60-63`: el 404 es `sin-registro`. `ciclo.js:65-69` y `app.js:56-61`: `trasResumen` limpia la falla cuando el resumen confirma el registro que ya se muestra, y la marca si el resumen cae sin registro (síntoma hermano «Leyendo…» sin fin). `app.js:71-74` y `:137`: la foto congelada con su hora (`fotoMs`). C-08, C-09 y E-14; humo `reinicio`, `detalle-falla` y `resumen-falla`. Las altas de historial son síncronas en los cuatro caminos del servidor (tick, disparo, tiempo agotado, liberación forzada), así que un 404 solo puede ser una ejecución que de verdad no quedó registrada. |
| WR-53 | 25-19 | **Cerrado** (total > 0) | `app.js:94`: página 1 y fila cerrada al cambiar el día. `app.js:50-53`: con una página vacía y total > 0 pide la última válida, solo si es estrictamente menor, así que el ciclo termina. `historial.js:39`; `historial-ui.js:56`. H-07 y humo `medianoche`/`pagina-vacia`. El callback no devuelve la promesa nueva, para que `leer` no limpie la marca de falla de la petición más nueva (verificado en el código). Lo de total 0 en página > 1 está decidido. |
| WR-57 | 25-19 | **Cerrado** | `historial-ui.js:45-50`: un solo arreglo plano con clave (`flatMap` que devuelve `[fila]` o `[fila, detalle]`). El arreglo queda como un Fragment estable en la posición 1 del `tbody`, detrás de la fila fija, y las filas se emparejan por clave. Humo `foco-fila`, discriminante: `foco-mismo-false` en el rojo y `foco-mismo-true` en el verde. |

## Advertencias

### WR-101: el estado «solo-memoria» no tiene salida sin reinicio: con un candado pasajero al arrancar, ninguna ejecución de la sesión se guarda y, si el reinicio llega pasados 7 días, el historial queda vacío

**Archivos:**

- `src/services/OperationManager.js:348-352`: la rama `solo-memoria` pone `_historyFile = null` y nada la revierte.
- `src/services/OperationManager.js:288`: `addHistory` solo escribe si hay `_historyFile`.
- `src/services/OperationManager.js:354-357`: el `catch` externo deja el mismo estado.
- `src/utils/HistoryStore.js:180-214`: un `ENOENT` entre `existsSync` y `statSync`/`readFileSync` también cae en `io-error`.
- `docs/OPERATIONS.md:74`, `:90`.

**Problema.** Se entra a `solo-memoria` cuando falla la lectura y también falla el `rename` a `.ilegible`. En Windows ese es el caso normal de un `EBUSY`: si otro programa abrió el archivo negando la lectura, casi siempre niega también el borrado, y el `rename` lo necesita. El estado dura toda la vida del proceso, y en este servicio eso son semanas entre reinicios (CLAUDE.md §3). Nada lo reintenta, aunque el candado se suelte un segundo después, y el panel no lo muestra: la única señal es una línea `warn` al arrancar.

Al siguiente reinicio pasa esto:

- se pierde todo lo registrado en la sesión;
- se carga el archivo intacto, pero si pasaron más de 7 días, `pruneHistory` lo descarta entero.

La protección de WR-02 cuida un archivo que vence solo, a cambio de no guardar nada nuevo. Con el código de partida, el mismo escenario perdía solo lo anterior.

**Escenario (reproducido con el `OperationManager` y el `HistoryStore` reales):**

1. Archivo bueno con 3 registros.
2. Al arrancar, `EBUSY` al leer y al apartar, y el candado se suelta enseguida. Bitácora: `motivo=error-de-lectura code=EBUSY solo-memoria code-apartar=EBUSY`.
3. Tres semanas de ciclos cada 15 min: 2,016 llamadas a `addHistory`, 672 registros en memoria, el archivo byte a byte igual y `_historyFile: null`.
4. Reinicio: `registros=0 descartados=3`, así que el historial queda **vacío**.

El mismo script contra `26baab3` termina con **672** registros: perdía los 3 viejos y guardaba la sesión. Un `ENOENT` por carrera (el archivo se borra entre `existsSync` y la lectura) también deja `solo-memoria`, sin nada que proteger.

**Arreglo sugerido.** Sin temporizadores nuevos: reintentar en el siguiente `addHistory`, que ya corre cada ciclo, y seguir sin escribir encima de lo que no se leyó.

```js
// initHistory, rama solo-memoria (y catch externo si había ruta):
this._historyFile = null;
this._pendingHistoryFile = ruta;

// addHistory, antes de guardar:
if (!this._historyFile && this._pendingHistoryFile) {
    const ruta = this._pendingHistoryFile;
    const loaded = loadHistoryFile(ruta, Date.now());
    if (loaded.status === 'loaded' || loaded.status === 'missing') {
        this.history = pruneHistory([...loaded.records, ...this.history], Date.now());
        this._historyFile = ruta;
    } else if (setAsideHistoryFile(ruta).moved) {
        this._historyFile = ruta;
    }
    if (this._historyFile) {
        this._pendingHistoryFile = null;
        this._log('info', `[HISTORY] recuperado path=${ruta} estado=${loaded.status}`);
    }
}
```

`_reset()` limpia `_pendingHistoryFile`. Pruebas:

- con `OperationManager.js`: H-22 y, después, el candado suelto, un `addHistory` y el archivo con los registros viejos más el nuevo;
- con `HistoryStore.js`: un `ENOENT` entre `existsSync` y `readFileSync` termina en `missing` y en un archivo nuevo.

Documentar en `docs/OPERATIONS.md` la línea de recuperación y la tercera forma de `load-failed` (`err=…; historial solo en memoria`, la del `catch` externo), que hoy no está en la tabla.

### WR-102: el registro nuevo de «Pasos incompletos» se pinta como si los pasos siguientes y el registro en Sage no hubieran corrido, contradiciendo su propio motivo

**Archivos:**

- `src/utils/HistoryStore.js:130-134`: el registro nuevo de 25-15.
- `public/js/panel/pasos.js:26`, `:50`, fuera de los 24. En un registro terminado, el paso abierto pasa a `error` con el motivo del registro y los que no tienen entrada, a `nocorrio`.
- `public/js/panel/estado.js:44`, `:47-62`, fuera de los 24. El resumen dice «no corrieron» y la franja arma las frases B y C de la UI-SPEC: «no corrieron» y «el registro en Sage tampoco corrió».
- 25-UI-SPEC, reglas de derivación 4 y 5 y tabla de la franja, sin enmienda para este registro.

**Problema.** 25-15 creó un registro cuyo significado es «después del corte la ejecución siguió y no sabemos qué hizo». El panel le aplica las reglas de un registro terminado normal y afirma lo contrario:

- que los pasos posteriores no corrieron;
- que el registro en Sage tampoco corrió.

Lo más probable es que la continuación fantasma sí los haya corrido. Ese registro es el `latest` del resumen hasta que empieza la siguiente ejecución: comparte `startedAt` con el de «Timeout» y su `finishedAt` es posterior. Por eso es el que pinta la tarjeta al recargar, al reconectar o al cambiar el día en esa ventana. Además se queda 7 días en la fila de detalle del historial.

El patrón de «No corrió» tras un corte ya existía en los registros `Timeout` y `ManualForceRelease`. Lo nuevo es que ahora la franja se contradice en dos frases seguidas, sobre el paso que más le importa al operador.

**Escenario (derivado con los módulos reales del panel).** Ejecución de 25 min cortada a los 14 con «Facturas» abierto. Su registro final:

- `success: false`;
- `errors: ['Pasos incompletos: la ejecución siguió después de soltar el candado']`;
- dos pasos: Proveedores terminado y Facturas abierto.

El panel muestra:

- tarjeta: S4, «La última ejecución terminó con error · … · duró 25 min 00 s»;
- franja: «Paso 2 de 8, Facturas: Pasos incompletos: la ejecución siguió después de soltar el candado. Los pasos 3 a 7 de COPDAT no corrieron; el registro en Sage tampoco corrió. La siguiente ejecución vuelve a correr todos los pasos.»;
- resumen de la barra: «1 de 8 correctos · 1 con error · 6 no corrieron». La barra y la fila de detalle muestran «No corrió» en los pasos 3 a 8.

Con «el registro en Sage tampoco corrió», el operador puede correr el importador a mano sobre facturas que muy probablemente ya entraron. El importador tiene un modo de falla conocido de duplicados.

**Arreglo sugerido.** Lleva texto nuevo, así que empieza por una enmienda de la UI-SPEC.

- En `derivarPasos`, cuando el motivo del registro sea un corte (`Timeout`, `ManualForceRelease` o el texto de pasos incompletos), los pasos sin entrada posteriores al abierto quedan en `sindatos`, que ya se pinta «—», en lugar de `nocorrio`.
- En `textoFranja`, con ese mismo motivo, B y C se cambian por una sola frase, por ejemplo «Lo que la ejecución hizo después de soltar el candado no quedó registrado.»
- En `motivos.js`, agregar la fila del texto de pasos incompletos al catálogo (corto: «pasos sin registrar»).

```js
// pasos.js, derivarPasos: cortado = motivoRegistro es Timeout, ManualForceRelease o empieza con 'Pasos incompletos'
const estado = !L ? 'sindatos' : x ? (/* igual */) : cortado ? 'sindatos' : cayo || !enCurso ? 'nocorrio' : 'pendiente';
```

Prueba: un caso en `estado-textos.test.js` con el registro de arriba, que exija la frase nueva y la ausencia de «no corrieron» y de «tampoco corrió».

## Informativos

### IN-101: una repetición pendiente de `unaALaVez` sobrevive a `parar()`: después de ocultar la pestaña sale otra consulta de estado y, si era la primera procesada, la recarga completa

**Archivos:** `public/js/panel/ciclo.js:38-51`, `public/js/panel/app.js:110`, `:126`, `:127`

**Problema:**

1. `unaALaVez` guarda `otra = 1` cuando la llaman con una consulta en vuelo. La llaman así:
   - `ejecutar` al terminar el disparo;
   - el intervalo;
   - `seguir()`.
2. `parar()` cancela la consulta en vuelo y sube `r.h`, pero no limpia esa repetición.
3. Al rechazar la consulta cancelada, el bucle `do … while (otra)` vuelve a llamar a `tick()` y sale una consulta nueva con la pestaña ya oculta.
4. Esa consulta no la vence nadie, porque no hay intervalo, y su respuesta se procesa (`n > r.h`). Si ve un fin, llama a `terminar`, que hace más lecturas y crea avisos con la pestaña oculta. Si es la primera respuesta procesada, `todas()` recarga todo.

Contradice la regla de la UI-SPEC que WR-56 vino a cumplir («Con la pestaña oculta no se consulta, así que no nacen avisos»). La ventana es el tiempo de respuesta de la consulta en vuelo: corta con el servicio rápido y de segundos con el servicio cargado. Iniciar la ejecución y cambiar de pestaña es un gesto natural.

**Escenario (reproducido en Chrome sin ventana con el `app.js` real):**

- Montaje: estado con 1.5 s de demora, clic en el botón al segundo 1.0 y pestaña oculta al 1.1.
- Registro de peticiones:
  - una consulta de estado a los 1,115 ms con la pestaña oculta;
  - al llegar, a los 2,625 ms, `info`, `tenants`, `schedule`, `health`, `history`, `summary` y el detalle de `h12`: 8 peticiones con la pestaña oculta.
- La sonda dice `ocultas=1`.

**Arreglo sugerido:** que el tick no salga con la pestaña oculta. Es lo más simple, y además cubre `pagehide`:

```js
const tick = async () => {
    if (document.hidden) return;
    const n = ++r.q, x = await pide('/api/operations/status', 'estado');
    // … igual
};
```

Otra opción: que `unaALaVez` exponga un `cancelar()` que ponga `otra = 0`, y llamarlo desde `parar()`. Para probarlo, un escenario de humo `oculta-tras-clic` (estado demorado, clic y ocultar) que exija 0 consultas con la pestaña oculta.

### IN-102: el CORS cerrado no cubre el DNS rebinding: el servidor no valida `Host`, y una página que haga resolver su nombre a la IP del servidor lee `/ejecucion.html` con la llave como si fuera del mismo origen

**Archivos:** `src/server.js:24-28` y `:121-146` (`serveHtmlWithKey` y sus rutas); `.planning/codebase/CONCERNS.md`, entrada «Permissive CORS policy», en su «Residual».

**Problema.** `cors({ origin: false })` cierra la lectura entre orígenes, que era el alcance de IN-01. Pero ni las páginas con la llave ni `/api` revisan la cabecera `Host`. Una página cuyo dominio vuelve a resolver, durante la visita, a la IP interna del servidor queda como «mismo origen» para el navegador. Desde ahí lee `/ejecucion.html`, con la llave en el `<meta>`, y llama al disparo con esa llave.

Los navegadores Chromium recientes piden permiso para que una página pública alcance la red local, y eso lo frena en parte. No lo frena si la página se sirve desde la propia red interna o si el operador acepta el aviso.

No es una regresión de la serie. Es el residual de la misma amenaza (T-25-67), y la entrada de `CONCERNS.md` y `SECURITY.md` no lo nombra.

**Escenario:**

1. El operador abre, con el panel en otra pestaña, una página cuyo dominio controla un tercero.
2. Tras el cambio de DNS, `fetch('/ejecucion.html')` desde esa página llega al puerto 3030 con `Host: dominio-ajeno`.
3. El servidor responde 200 con la llave, sin mirar el `Host`.

**Arreglo sugerido (tarea aparte, con su fase, porque agrega configuración):**

- un middleware antes de `serveHtmlWithKey` y de `/api` que responda 421 o 403 si `req.hostname` no está en una lista permitida (por ejemplo `ALLOWED_HOSTS`, con el nombre del servidor, su IP y `localhost`);
- registrar el residual en `CONCERNS.md` mientras tanto.

## Lo que sigue abierto de la revisión original (`cff36db`)

No entró al cierre de huecos por decisión de alcance (2026-10-28); el detalle y el arreglo sugerido de cada uno están en la revisión original.

- WR-01 (arreglo estructural): Una ejecución que pasa el auto-release de 14 min deja registros con pasos ajenos o congelados, y `success` sale de esos pasos. La mitigación entró en 25-15; lo estructural es D-25-03 (`deferred-items.md`).
- IN-04: El tope es de registros, no de bytes, y con varias empresas el archivo puede rebasar la guarda de lectura de 32 MiB.
- IN-51: Un 429 en la consulta de estado se muestra como «No hay conexión con el servicio».
- IN-52: Se pierde el foco al usar «Volver a cargar el historial», «Volver a cargar los pasos» y al cerrar un aviso.
- IN-53: El estado optimista de un 409 muestra «Operación  · 11:38:04 · lleva 0 s», sin número.
- IN-54: En S5 y S6, la fila «En curso» del historial sigue avanzando su Duración.
- IN-55: E-12 depende del orden de las pruebas y solo revisa lo que pasa por `guarda()`.
- IN-56: La orquestación de `app.js` no tiene pruebas automáticas. Cerrado en parte por 25-17 a 25-19: la lógica en módulos puros con Jest y el cableado en la prueba de humo, que sigue fuera de `npm test`.

## Fuera del alcance (preexistente, para registrar aparte)

`public/schedule.html:477-492` arma la tabla del historial con `innerHTML` e interpola `exec.summary` sin escapar. Desde 25-15, `summary` se sanea de ids, pero no de HTML. El `reason` de «Forzar liberación» (texto libre del operador, con la llave) entra a `summary` y se pintaría como HTML en esa página: es un XSS almacenado que requiere la llave. No es de la serie ni de los 24 archivos.

## Resumen

- **Verificación de `cff36db`.** 12 de los 13 hallazgos del alcance quedaron cerrados con evidencia en el código y pruebas discriminantes. Las reproducciones nuevas lo confirman: Joi en dos zonas, el CORS real, el humo de 25 escenarios y una carrera adicional de WR-51 que se repara sola. WR-02 queda **cerrado en parte**: lo que pedía está, pero la rama `solo-memoria` abrió un camino de pérdida peor que el original para uptimes largos (WR-101, medido contra `26baab3`).
- **Defectos nuevos.** No hay críticos. Las dos advertencias son:
  - **WR-101:** `solo-memoria` sin salida; se pierde la sesión entera.
  - **WR-102:** el registro de «Pasos incompletos» que trajo la mitigación de WR-01 se pinta con «no corrieron; el registro en Sage tampoco corrió», en contradicción con su motivo; hace falta una enmienda de la UI-SPEC.

  Los dos informativos son una repetición de la consulta que se escapa con la pestaña oculta (IN-101, reproducido) y el residual de DNS rebinding del CORS cerrado (IN-102).
- **Siempre encendido.** Sin temporizadores ni oyentes nuevos en el servidor, y el descriptor del escritor se cierra en un `finally`. En la página, el registro de peticiones en vuelo está acotado (cuatro caminos de salida) y hay un solo `setInterval`.
- **Redacción.** Limpia en el diff y en los mensajes de los commits.

---

_Revisado: 2026-10-30T17:59:23Z_
_Revisor: Claude (gsd-code-reviewer)_
_Profundidad: standard_
