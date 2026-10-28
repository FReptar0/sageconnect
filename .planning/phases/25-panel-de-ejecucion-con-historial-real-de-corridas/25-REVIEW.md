---
phase: 25-panel-de-ejecucion-con-historial-real-de-corridas
reviewed: 2026-10-28T20:28:15Z
depth: standard
files_reviewed: 51
files_reviewed_list:
  - src/index.js
  - src/routes/operations-routes.js
  - src/routes/schedule-routes.js
  - src/routes/schemas/schedule-schemas.js
  - src/routes/system-routes.js
  - src/server.js
  - src/services/CronScheduler.js
  - src/services/OperationManager.js
  - src/utils/BuildInfo.js
  - src/utils/HistoryQuery.js
  - src/utils/HistoryStore.js
  - tests/api/panel-pages.test.js
  - tests/api/schedule-history.test.js
  - tests/api/schedule-routes.test.js
  - tests/api/system-info.test.js
  - tests/helpers/historial-fixture.js
  - tests/services/cron-scheduler.test.js
  - tests/services/enforcement-wiring.test.js
  - tests/services/history-cron.test.js
  - tests/services/operation-history.test.js
  - tests/services/operation-manager.test.js
  - tests/utils/HistoryQuery.test.js
  - tests/utils/HistoryStore.test.js
  - README.md
  - docs/DEPLOYMENT.md
  - docs/ONBOARDING.md
  - docs/OPERATIONS.md
  - public/ejecucion.html
  - public/js/panel/api.js
  - public/js/panel/app.js
  - public/js/panel/componentes.js
  - public/js/panel/estado.js
  - public/js/panel/formatos.js
  - public/js/panel/historial-ui.js
  - public/js/panel/historial.js
  - public/js/panel/iconos.js
  - public/js/panel/motivos.js
  - public/js/panel/panel.css
  - public/js/panel/pasos.js
  - public/js/panel/rangos.js
  - public/js/panel/resumen-ui.js
  - public/js/panel/textos.js
  - public/js/panel/vista.js
  - tests/api/panel-assets.test.js
  - tests/helpers/panel-preview.js
  - tests/helpers/panel-smoke.js
  - tests/panel/estado-textos.test.js
  - tests/panel/formatos-rangos.test.js
  - tests/panel/motivos-historial.test.js
  - tests/panel/pasos.test.js
  - tests/panel/vendor-integridad.test.js
findings:
  critical: 0
  warning: 10
  info: 10
  total: 20
status: issues_found
---

# Fase 25: Reporte de revisión de código

**Revisado:** 2026-10-28T20:28:15Z
**Profundidad:** standard
**Archivos revisados:** 51
**Estado:** issues_found

## Cómo se hizo esta revisión

- Diff revisado: `462ad3c..0b1120b` (todo lo que la ejecución de la fase cambió fuera de `.planning/`: 56 archivos).
- Se excluyeron los 5 archivos de `public/js/vendor/`: la librería de terceros minificada y sus licencias, verificadas byte a byte por SHA-256 en 25-04 y vigiladas por `tests/panel/vendor-integridad.test.js`.
- Como el alcance pasaba de 50 archivos, se repartió entre dos revisores en paralelo con el mismo nivel de profundidad: **servidor** (27 archivos: `src/`, sus pruebas y la documentación) y **página** (24 archivos: `public/ejecucion.html`, `public/js/panel/`, sus pruebas y la vista previa; el contrato con las rutas del servidor se revisó usando esas rutas como referencia). Los hallazgos del servidor se numeran desde 01 y los de la página desde 51.
- Ninguno de los dos modificó el repo. Las reproducciones que respaldan los hallazgos se corrieron fuera del repo.
- No se reportó lo ya decidido: los tres cambios deliberados de aserción D-14, la forma de siempre de `GET /api/schedule/history` sin parámetros, D-25-01 y D-25-02 (`deferred-items.md`), la línea base de pruebas en rojo y las diferencias deliberadas de la UI-SPEC («Reconciliación con el diseño aprobado»). Tampoco la densidad del JS de la página, que es deliberada por el presupuesto de peso.

## Resumen

| Gravedad | Servidor | Página | Total |
|---|---|---|---|
| Crítico | 0 | 0 | 0 |
| Advertencia | 2 | 8 | 10 |
| Informativo | 4 | 6 | 10 |
| **Total** | **6** | **14** | **20** |

Índice:

- WR-01: Una ejecución que pasa el auto-release de 14 min deja registros con pasos ajenos o congelados, y `success` sale de esos pasos
- WR-02: Si el archivo no se pudo leer al arrancar, por estar dañado o por un candado de otro programa, el primer ciclo lo pisa sin respaldo
- IN-01: Las lecturas nuevas del historial se pueden leer desde cualquier origen (CORS `origin: true`, preexistente)
- IN-02: Dos caminos por los que el id de empresa del portal puede quedar en el texto guardado
- IN-03: `from` y `to` sin zona horaria se interpretan con la zona del servidor
- IN-04: El tope es de registros, no de bytes, y con varias empresas el archivo puede rebasar la guarda de lectura de 32 MiB
- WR-51: Una respuesta lenta del detalle pisa `ultimo` con una ejecución anterior y la tarjeta oculta la última, que terminó con error
- WR-52: Tras reiniciar el servicio a mitad de una ejecución, la tarjeta se queda en «No se pudo leer el resultado de la última ejecución.» con los pasos de la corrida anterior
- WR-53: Al cambiar el día con el historial en una página mayor que 1, la tabla dice «No hay ejecuciones hoy», el pie se invierte y desaparece la paginación
- WR-54: `fetch` sin tiempo máximo y sin guarda de consulta en vuelo: con el servicio colgado, las consultas se apilan cada 3.5 s y la página nunca llega a S5
- WR-55: `beforeunload` detiene la consulta para siempre si la navegación no se concreta
- WR-56: Una pestaña que carga oculta consulta desde el arranque hasta que se ve por primera vez
- WR-57: Las filas del historial tienen clave, pero van dentro de arreglos sin clave: al recargar con un registro nuevo arriba, Preact las recrea todas y el foco cae a `body`
- WR-58: «Servicio de Windows» sigue en verde, «En ejecución», mientras la página dice «No hay conexión con el servicio»
- IN-51: Un 429 en la consulta de estado se muestra como «No hay conexión con el servicio»
- IN-52: Se pierde el foco al usar «Volver a cargar el historial», «Volver a cargar los pasos» y al cerrar un aviso
- IN-53: El estado optimista de un 409 muestra «Operación  · 11:38:04 · lleva 0 s», sin número
- IN-54: En S5 y S6, la fila «En curso» del historial sigue avanzando su Duración
- IN-55: E-12 depende del orden de las pruebas y solo revisa lo que pasa por `guarda()`
- IN-56: La orquestación de `app.js` no tiene pruebas automáticas

---

## Servidor
### Resumen: servidor

Se revisó la mitad del servidor del diff `462ad3c..0b1120b` (rama `feat/panel-ejecucion`):

- el historial persistente: `HistoryStore.js`, `HistoryQuery.js`, y en `OperationManager.js` `addHistory`, `initHistory`, la foto de pasos en `releaseLock` y el origen en `acquireLock`;
- el origen en el tick del cron y en el disparo;
- las cuatro rutas del historial y sus esquemas Joi;
- `/api/system/info` con `BuildInfo.js`;
- la redirección de `/`;
- las pruebas nuevas o cambiadas y la documentación.

Se leyeron también, como contexto, los llamadores y lo que se reutiliza: `background.js` (`forResponse`, `startChildProcess`), `EomNotification.js` (`writeSentinelAtomically`, `readSentinelPayload`), `config.js`, `validate.js` y los planes y decisiones de la fase.

Lo verificado que está bien:

- **Siempre encendido (CLAUDE.md §3):**
  - Sin temporizadores ni listeners nuevos.
  - `history` con tope de 2,000 y poda de 7 días.
  - `_releasedSteps` con tope de 4. Solo `background-cycle` toma candados, así que el tope alcanza.
  - El módulo no lee disco al cargarse, e `initHistory` es idempotente y no lanza.
  - Las escrituras son síncronas: dentro del proceso nunca se enciman.
  - El archivo no queda abierto entre escrituras, así que un operador puede copiarlo en cualquier momento.
- **REQ-5 / D-14b:** `addHistory` no lanza, ni con el `rename` fallando (`EPERM`, el caso típico de Windows): deja un aviso y el registro sigue en memoria. El `.catch()` del disparo no deja un segundo registro.
- **Los cinco caminos de `addHistory`** (tick, licencia inactiva, tiempo agotado, disparo y liberación forzada) encuentran sus pasos por `operationId` en los tres órdenes respecto a `releaseLock`. La excepción es el caso de WR-01.
- **Sin SQL nuevo**, y la cadena de timeouts de CLAUDE.md §9 no cambia. `acquireLock` cambió de forma aditiva y sus dos llamadores pasan el origen.
- **Rutas:**
  - `/history/summary` y `/history/export` van antes de `/history/:operationId`.
  - Los esquemas Joi usan listas cerradas y topes.
  - `GET /history` sin parámetros conserva la forma de siempre.
  - El nombre del CSV solo usa claves de fecha y listas cerradas, así que no hay inyección en la cabecera.
  - El CSV lleva BOM, CRLF y comillas RFC 4180, y protege contra fórmulas al inicio de celda (`= + - @ \t \r`, la lista de OWASP).
- **`/api/system/info`:**
  - Devuelve una lista cerrada de campos, sin ningún valor secreto de la configuración.
  - `BuildInfo` rechaza referencias con `..`, acota `packed-refs` y nunca lanza.
  - En el dist, la raíz que calcula (`src/routes/../..`) es la carpeta del repo dist, así que `build` es el commit del build instalado.
- **Id de empresa:**
  - Pasan por `replaceTenantIds` (token completo, ids largos primero): `errors`, `steps[].error`, `failedReason`, los registros compactos y el CSV.
  - `steps[].tenant` y `stuckOnTenant` conservan el id en el JSON por diseño: según la regla 8 de la barra en 25-UI-SPEC, el panel lo traduce con `/api/system/tenants`, que ya lo expone.
  - Los dos huecos que quedan están en IN-02.
- **Pruebas:**
  - Cada proceso usa su propia carpeta temporal, con reloj fijo y servidores atados a `127.0.0.1`.
  - Las 9 suites del servidor de la fase pasaron 131 de 131 el 2026-10-28.
  - `tests/services/operation-manager.test.js` está en la línea base roja: muere en `loadRealConfig` por variables que faltan en el `.env` local. Por eso el cambio n.º 1 de D-14 no corre en local; lo cubre H-14 de `operation-history.test.js`.

**Cómo se comprobó.** WR-01, WR-02 e IN-01 se reprodujeron, e IN-03 e IN-04 se midieron, con scripts fuera del repo (scratchpad de la sesión). Los scripts cargan los módulos reales con una configuración simulada. No se modificó ningún archivo del repo.

**No se reporta, por estar decidido:**

- los tres cambios D-14;
- la forma de siempre de `GET /api/schedule/history`;
- D-25-01 y D-25-02;
- la línea base roja (`25-BASELINE-ROJO.txt`).

No hay BLOCKER.

- **WR-01:** cuando una ejecución pasa el auto-release, el historial puede atribuirle a una ejecución los pasos o la falla de otra, o dar por correcta una ejecución con un paso fallido.
- **WR-02:** si la lectura falla al arrancar, aunque sea por una causa pasajera, el primer ciclo destruye el archivo.

## Servidor: advertencias

### WR-01: Una ejecución que pasa el auto-release de 14 min deja registros con pasos ajenos o congelados, y `success` sale de esos pasos

**Archivos:**

- `src/services/OperationManager.js:94-103`: foto en `releaseLock`.
- `src/services/OperationManager.js:129-137`: `_findSteps`.
- `src/utils/HistoryStore.js:88-104`: `success` calculado según los pasos.
- Causa de fondo, preexistente:
  - `src/services/OperationManager.js:187-221`, `src/background.js:117` y `:145` (más los otros seis pasos): `startStep` y `endStep` escriben en el slot vigente de `'background-cycle'` sin mirar el `operationId`.
  - `src/services/CronScheduler.js:173`: `releaseLock` del tick sin guarda de dueño.

**Escenario (reproducido con el `OperationManager` real):**

1. El tick A pasa de 14 min. `_fireTimeout` suelta el candado, guarda la foto de A (con `downloadCFDI` abierto) y queda el registro «Timeout». A sigue corriendo como continuación fantasma.
2. Ya no hay operación en curso. Según REQ-7, el panel muestra «La última ejecución terminó con error» con el botón habilitado. El operador da clic y M (manual) toma el candado.
3. A sigue: `checkPayments` y `uploadPayments` (este último con `Request failed with status code 500`) se escriben en el slot de **M**.
4. A termina:
   - su `finally` suelta el candado de M (sin guarda);
   - `_rememberSteps` congela los pasos de M;
   - `addHistory(A)` arma su registro con la foto del minuto 14.

Resultado medido:

```
A  success=false  source=—       errors=["Timeout"]                                              steps=[buildProviders ✓, downloadCFDI abierto]
A  success=true   source=cron    errors=[]                                                       steps=[buildProviders ✓, downloadCFDI abierto]
M  success=false  source=manual  errors=["uploadPayments (COPDAT): Request failed with status code 500"]  steps=[buildProviders ✓, checkPayments ✓, uploadPayments ✗]
```

- A queda «correcta», aunque su `uploadPayments` falló.
- M queda con una falla que no tuvo.
- Los pasos de M posteriores al paso 4 no aparecen en su registro, porque la foto quedó congelada.

**También pasa sin el clic.** Después del minuto 14 ya no hay slot, así que los pasos de A no se escriben en ningún lado. El registro final de A sale `success: true` con los pasos del minuto 14, aunque falle un paso después. Con «Forzar liberación» pasa lo mismo.

**Por qué importa aquí:**

- Antes de la fase, `stepProgress` era efímero y `success` no dependía de él. Ahora los pasos se guardan 7 días y deciden `success` (REQ-1). Además alimentan la tabla, el CSV, «Resumen de hoy», el mosaico de último error y la barra cuando no hay ejecución en curso.
- REQ-1 promete que una ejecución con un paso fallido queda como fallida. Aquí queda como correcta, y otra ejecución queda fallida por un error que no tuvo.
- Las ejecuciones de más de 14 min son la razón de existir del auto-release (CLAUDE.md §3), y el panel invita justo al clic del paso 2.
- La guarda del lado del cron ya la pedía 23-REVIEW CR-01 («hay que aplicar la misma a `CronScheduler.js:164`») y sigue sin aplicarse. Con esta fase, su ausencia también corrompe el historial persistente.
- `docs/OPERATIONS.md:87` dice que la ejecución puede aparecer dos veces, pero no que el segundo registro trae los pasos congelados.

**Arreglo sugerido:**

1. **Estructural** (plan propio, porque toca `background.js` y los bloques en paridad del importador). Dos cambios, con parámetro opcional y aditivo (CLAUDE.md §6):
   - Que los pasos se escriban con dueño: si el slot vigente no es del `operationId`, la escritura va a la foto de ese `operationId` y no al slot ajeno.
   - Que el tick lleve la misma guarda de dueño de `schedule-routes.js:283-286` en `CronScheduler.js:173`.

   ```js
   // OperationManager — mismo cambio en endStep(type, step, tenant, { error = null, operationId } = {})
   startStep(operationType, step, tenant, { operationId } = {}) {
       const slot = this.locks.get(operationType);
       const owned = slot && (!operationId || slot.operationId === operationId);
       const target = owned ? slot : (operationId ? this._releasedSteps.get(operationId) : null);
       if (!target) return;
       target.stepProgress.push({ step, tenant: tenant ?? null, startedAt: new Date().toISOString(), finishedAt: null, error: null });
   }
   // background.js, en cada paso: emitter.startStep('background-cycle', __step, tenantIds[i], { operationId });
   ```

2. **Mitigación dentro de la fase** (sin tocar firmas). `_findSteps` marca cuando los pasos salen de una foto, y `enrichHistoryRecord` deja de dar por correcta una ejecución con pasos incompletos:

   ```js
   // OperationManager._findSteps: cuando viene de _releasedSteps → { ...snap, fromSnapshot: true }
   // HistoryStore.enrichHistoryRecord, después de failedSteps:
   const open = rawSteps.filter((s) => s.finishedAt === null || s.finishedAt === undefined);
   const incompleta = found.fromSnapshot === true && open.length > 0 && !isSourcelessErrors(originalErrors);
   entry.success = record.success === true && failedSteps.length === 0 && !incompleta;
   if (incompleta) entry.errors.push('Pasos incompletos: la ejecución siguió después de soltar el candado');
   ```

   En el tick normal la foto no tiene pasos abiertos, porque todos se cierran en su `finally`, así que no cambia nada. Esta mitigación cubre el caso sin clic. El caso con clic necesita el punto 1. Agregar una prueba con el `OperationManager` real que reproduzca los pasos 1 a 4.

### WR-02: Si el archivo no se pudo leer al arrancar, por estar dañado o por un candado de otro programa, el primer ciclo lo pisa sin respaldo

**Archivos:**

- `src/utils/HistoryStore.js:141-158`: `readSentinelPayload` (`:149`) devuelve `null` ante cualquier error, y todo cae en `'unreadable'` (`:150-157`).
- `src/services/OperationManager.js:310-328`.
- `src/utils/EomNotification.js:385-393` y `:402-411`.
- `docs/OPERATIONS.md:73` y `:79`.

**Escenario (reproducido con 600 registros):**

1. Al arrancar, la lectura falla por E/S: en la prueba fue `EACCES`; en Windows sería `EBUSY` o `EPERM` si un respaldo, el antivirus o un editor tiene el archivo abierto en exclusiva.
2. `loadHistoryFile` lo reporta como `ilegible`. El servicio arranca vacío y la bitácora dice `motivo=ilegible`, sin el código del error.
3. Al terminar el primer ciclo, `addHistory` llama a `saveHistoryFile` y reescribe el archivo: queda con 1 registro y en `LOG_PATH` no hay copia del anterior.

Se pierden 7 días por una falla pasajera. Lo mismo pasa con:

- un archivo `too-large`;
- un archivo dañado por un apagón: `writeSentinelAtomically` no hace `fsync` del temporal antes del `rename`, así que NTFS puede dejar el archivo renombrado sin sus datos.

**Por qué importa aquí:**

- El SPEC (REQ-4) pide arrancar vacío con un aviso, no destruir el archivo.
- `docs/OPERATIONS.md:73` dice que `ilegible` significa «dañado», pero también cubre permisos y candados.
- `docs/OPERATIONS.md:79` pide copiar el archivo «antes de que termine el siguiente ciclo». Con el cron cada 15 min, y un reinicio que casi siempre ocurre sin nadie mirando, esa copia no llega a tiempo.
- El historial es justo la evidencia que se quiere revisar después de un reinicio problemático.

**Arreglo sugerido.** Separar los errores de E/S de los de contenido, y nunca pisar lo que no se pudo leer:

```js
// HistoryStore.loadHistoryFile (después de las verificaciones de existencia y tamaño)
let text;
try {
    text = fs.readFileSync(filePath, 'utf8');
} catch (err) {
    return { status: 'io-error', code: (err && err.code) || null, records: [], dropped: 0 };
}
let payload;
try { payload = JSON.parse(text); } catch (_e) { return { status: 'unreadable', records: [], dropped: 0 }; }

// OperationManager.initHistory, en las ramas que no son 'loaded' ni 'missing'
try {
    fs.renameSync(this._historyFile, this._historyFile + '.ilegible'); // una sola copia; la siguiente la reemplaza (acotado)
} catch (_err) {
    this._historyFile = null; // no se pudo apartar: solo memoria; nunca pisar lo que no se leyó
}
this._log('warn', `[HISTORY] load-failed path=${ruta} motivo=${motivo} code=${loaded.code || '-'}; historial vacío`);
```

Después, actualizar la tabla de `docs/OPERATIONS.md`. Opcional: hacer `fsync` del temporal antes del `rename`, en un escritor propio del historial para no cambiar el de los centinelas de fin de mes.

## Servidor: informativos

### IN-01: Las lecturas nuevas del historial se pueden leer desde cualquier origen (CORS `origin: true`, preexistente)

**Archivos:** `src/server.js:25-29` (preexistente) y las rutas nuevas en `src/routes/schedule-routes.js:153-236`.

**Escenario (comprobado):**

- Una petición a `GET /api/schedule/history/export?...` con `Origin: http://sitio-ajeno.example` responde 200 con `Access-Control-Allow-Origin: http://sitio-ajeno.example`.
- Esas rutas no piden llave. Cualquier página de la red interna que abra un operador puede leer 7 días de historial y el CSV, con motivos de error que nombran servidores, bases y rutas.
- El mismo mecanismo, **preexistente y más grave**, permite leer `GET /ejecucion.html` con la llave de la API inyectada en `<meta name="x-app-key">`. Se comprobó: la respuesta trae la llave y el mismo encabezado. Con esa llave se pueden llamar las rutas de escritura, porque `x-api-key` está en `allowedHeaders`.

**Por qué importa aquí:**

- La fase agrega superficie que esa política deja leer, y convierte `/ejecucion.html` en la página de inicio.
- El defecto no lo introdujo esta fase y no conviene arreglarlo dentro de ella, porque afecta a todas las páginas.
- No está registrado en `.planning/codebase/CONCERNS.md`.

**Arreglo sugerido (tarea aparte):**

- Como el tablero se sirve desde el mismo origen, quitar `cors` o dejar `origin: false` (o una lista explícita de orígenes).
- Registrarlo en `CONCERNS.md`.

### IN-02: Dos caminos por los que el id de empresa del portal puede quedar en el texto guardado

**Archivos:**

- `src/utils/HistoryStore.js:72-111`: `summary` no pasa por `cleanErrorText` ni se recorta.
- `src/services/CronScheduler.js:183-185`: el resumen de falla del tick mete `errors.join(', ')` crudo.
- `src/utils/HistoryQuery.js:92-97` y `:123-136`: `validTenants` descarta las empresas con `database` vacío.
- `src/utils/HistoryQuery.js:218`: el registro compacto devuelve `summary` tal cual.
- `src/config.js:79-84`: `database: dbs[i] || ''`.

**Escenario:**

- **(a) `summary`:** si un error con el id llega al `catch` externo del tick:
  - en `errors` queda limpio;
  - en `summary` queda crudo y sin límite de largo, se guarda 7 días y lo devuelven `GET /api/schedule/history` (la forma que pinta `schedule.html`), el detalle y los registros compactos.

  Hoy ningún mensaje que llega a ese `catch` lleva el id (importador, `EMFILE`). Es defensa, no una fuga activa.
- **(b) empresa sin base:** con `TENANT_ID` y `DATABASES` de distinto largo, una empresa queda con `database: ''`. `replaceTenantIds` no la sustituye, y el centinela `Step timeout after 5m — step=… tenant=<id>` queda tal cual en `errors`, `steps[].error`, el CSV y el panel.

**Arreglo sugerido:**

- En `enrichHistoryRecord`: `if (typeof record.summary === 'string') entry.summary = cleanErrorText(record.summary, tenants);`, con un tope propio si 500 caracteres resulta corto.
- En `replaceTenantIds`: sustituir las empresas sin base por una etiqueta neutra (por ejemplo `empresa 2`) en lugar de omitirlas.

### IN-03: `from` y `to` sin zona horaria se interpretan con la zona del servidor

**Archivo:** `src/routes/schemas/schedule-schemas.js:50-53` y `:67-68`

**Escenario (medido con Joi 17.13.3):** `from=2026-10-27T00:00:00` (sin `Z` ni desfase) pasa la validación, pero su valor depende de la zona del equipo:

- con `TZ=UTC` vale `2026-10-27T00:00:00Z`;
- con `TZ=America/Mexico_City` vale `2026-10-27T06:00:00Z`.

La misma consulta devuelve otras filas según la zona del equipo. También cambia el nombre del CSV, que se arma con el día de México de `from`. Una fecha sola (`2026-10-27`) se toma como medianoche UTC, que en México es el día anterior.

El panel no se ve afectado, porque siempre manda `toISOString()` (con `Z`). Sí se ve afectada una consulta hecha a mano (Postman, un script).

**Por qué importa:**

- D-17 promete que la zona del servidor no cambia los resultados, y un servidor de destino en UTC es un caso real.
- `docs/OPERATIONS.md:92` dice «Times are ISO 8601 in UTC», pero la API acepta horas locales sin avisar.

**Arreglo sugerido.** Exigir el desfase y responder 400 si falta (comprobado: `Z` y `-06:00` pasan; sin zona o con fecha sola da 400):

```js
const isoConZona = Joi.date().iso().custom((value, helpers) => (
    /(?:Z|[+-]\d{2}:?\d{2})$/.test(String(helpers.original)) ? value : helpers.error('any.invalid')
));
// from: isoConZona, to: isoConZona.greater(Joi.ref('from')) ...
```

### IN-04: El tope es de registros, no de bytes, y con varias empresas el archivo puede rebasar la guarda de lectura de 32 MiB

**Archivos:**

- `src/utils/HistoryStore.js:25` y `:161-167`.
- `src/utils/EomNotification.js:391`: `JSON.stringify(payload, null, 2)`.
- `src/services/CronScheduler.js:183-185`: `summary` sin tope.

**Escenario (medido).** El archivo se escribe con sangría. Peor caso realista por registro: un paso con un error de 500 caracteres por empresa, el error del importador y un `summary` con el mensaje crudo.

| Empresas | Por registro | 672 registros (una semana al ritmo del cron) | 2,000 registros (el tope) |
|---|---|---|---|
| 1 | ≈6.2 KB | — | 11.8 MiB |
| 5 | ≈16.5 KB | 10.6 MiB | 31.6 MiB |
| 8 | ≈24.3 KB | 15.6 MiB | 46.3 MiB |

- Al ritmo del cron no se llega a la guarda. Hace falta acercarse al tope de 2,000 con muchas ejecuciones manuales y varias empresas.
- Con una sola empresa (la instalación actual) no se llega.
- Si se llega, el archivo se escribe sin problema, pero al reiniciar `loadHistoryFile` lo rechaza como `too-large` y entra al camino de WR-02.

**Arreglo sugerido:**

- Escribir el historial sin sangría (≈15 % menos).
- Acotar por bytes al guardar: si la serialización pasa, por ejemplo, de la mitad de `MAX_HISTORY_FILE_BYTES`, quitar los registros más viejos antes de escribir. Así lo que se escribe siempre se puede volver a leer.
- Recortar `summary` igual que `errors` (ver IN-02).

---

_Reviewed: 2026-10-28T20:16:35Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_

---

## Página
### Resumen: página

Se revisó la mitad de la página del diff `462ad3c..HEAD`: el cascarón `public/ejecucion.html`, los 15 archivos de `public/js/panel/` y las 8 piezas de prueba listadas. La librería de `public/js/vendor/` queda fuera (es de terceros y la prueba V-01 a V-03 fija su SHA-256). Como referencia, y sin revisarlos, se contrastaron `api.js` y `app.js` con `src/routes/schedule-routes.js`, `system-routes.js`, `operations-routes.js`, `routes.js`, `src/server.js`, los middlewares `require-license`, `api-key` y `validate`, `schedule-schemas.js`, `HistoryQuery.js`, `HistoryStore.js` y `src/utils/ResultEnvelope.js`.

Lo verificado que está bien:

- **Contrato cliente-servidor.** Coinciden las rutas, los parámetros (`from`, `to`, `origin`, `result`, `page`, `pageSize`) y los campos que lee la página. En el historial: `executions` y `total`. En el resumen: `total`, `ok`, `error`, `avgDurationMs`, `lastOk`, `lastError` y `latest`. En el detalle: `executions`, el más reciente primero, y la página elige su `finishedAt`. En `/info`: `version`, `build`, `host`, `portalEnv` (`pruebas`/`produccion`), `companies` y `companyName`. En `/health`: `uptime` y `timestamp`. En `/tenants`: `tenants[].id` y `name`. En el estado: `operations['background-cycle']`, leído como mapa, con `operationId`, `startedAt`, `source` y `stepProgress`. En `/api/schedule`: `tasks[0]`.
  - El disparo distingue 200, 409, 429, 401 y 503 con la forma de `errorResult` (`errors[0]` es texto).
  - El `tenant` de `stepProgress` es el id de empresa (`background.js:117`), el mismo que da `/tenants`.
- **Hora del servidor.** La diferencia de reloj sale solo de respuestas 2xx con `meta.timestamp`. No la mueven `/health`, cuyo `meta` va vacío, ni los 429 o 503, que traen una hora fija.
- **Cortes de día y horario de verano.** Se ejecutaron `inicioDiaMx` y `rangoDia` sobre fechas de 2021, cuando México todavía cambiaba de horario: el 04/04/2021 da un día de 23 h (`06:00Z` a `05:00Z` del día siguiente) y el 31/10/2021 empieza a las `05:00Z`. Correcto. `compensacionMx` da `UTC−05:00` en verano de 2021 y `UTC−06:00` en invierno.
- **Texto siempre como texto.** No hay `innerHTML`, `dangerouslySetInnerHTML`, `eval` ni `new Function`. Todo dato del servidor va en nodos de texto o en atributos (`title`, `aria-label`). Los objetos que se esparcen con `...${}` los arma el propio código.
- **Id de empresa.** Nunca se pinta:
  - Los errores del historial ya llegan limpios del servidor (`HistoryStore.copySteps`).
  - En los de `stepProgress` en vivo, `motivos.js` quita la cola `— step=… tenant=…` y reconoce el centinela `Step timeout after`.
  - El mensaje original de la fila de detalle pasa por `ocultarIdsEmpresa`.
  - Ningún `throw` de `src/` mete el id en el mensaje (grep).
- **Llave.** Se toma de `<meta name="x-app-key">` y, si falta, de `localStorage`, con `try` por si el navegador lo bloquea.
- **Ciclo de consulta.** Hay un solo `setInterval`, que se limpia antes de volver a crearse. Los oyentes se registran una vez (`useEffect` con `[]`) y se quitan en la limpieza, así que no se acumulan entre renders. Las respuestas de estado viejas se descartan (`n < r.h`) y el disparo invalida las consultas que salieron antes que él (`r.h = ++r.q`).
- **Botón.** Va deshabilitado con `aria-disabled`, con guarda en el manejador; conserva el foco y no lo toca la consulta mientras el POST está en vuelo.
- **Avisos.** Hay dos regiones vivas desde el primer render y un máximo de 3 por región. Cada aviso tiene clave estable y se cierra con el `animationend` de `cuenta`.
- **Redacción, peso y descarga.** El grep de redacción de HANDOFF §1 y §2 (los patrones de `.claude/hooks/pre-commit-redaction.sh`) sale limpio en los 24 archivos. El peso total es de 79,632 bytes (tope: 90,000). La descarga del CSV con enlace `blob:` no dispara `beforeunload` (medido).
- **Celda Detalle.** Se recorta bien en Chrome: medida a 420 px con un motivo de unos 400 caracteres, y la tabla no se desbordó. No es hallazgo.

**Cómo se comprobó.** WR-51, WR-52, WR-53, WR-55 y WR-57 se reprodujeron en Chrome sin ventana contra el `app.js` y el `historial-ui.js` reales, con un `fetch` simulado. El arnés vive en el scratchpad, fuera del repo. Los valores citados en cada hallazgo son los que dio el DOM.

No hay BLOCKER. Ninguno de los hallazgos expone datos ni rompe el contrato central del botón (deshabilitado durante una ejecución y habilitado al terminar) en la operación normal. Los ocho WARNING son estados equivocados o pegados en escenarios concretos y reproducibles: un reinicio a mitad de ciclo, la medianoche, una respuesta lenta, un servicio colgado o el foco del teclado. Casi todos viven en la orquestación de `app.js`, que no tiene pruebas automáticas (IN-56). D-25-01 y D-25-02 ya están en `deferred-items.md` y no se repiten.

## Página: advertencias

### WR-51: Una respuesta lenta del detalle pisa `ultimo` con una ejecución anterior y la tarjeta oculta la última, que terminó con error

**Archivo:** `public/js/panel/app.js:30-35`, `:44-53`, `:62-66`

**Problema:** `leer` compara su número de secuencia solo antes de llamar a `f` (L34). El callback de `resumen` hace `await detalle(l.operationId)` (L50) y después escribe `ultimo` (L51) sin volver a comprobar que su lectura siga siendo la más reciente. `terminar` (L64-65) también escribe `ultimo` sin número de secuencia. Así, dos lecturas del detalle que se cruzan dejan ganar a la que llega al último, no a la más nueva.

**Escenario de falla (reproducido):**

1. La página carga mientras corre la operación X. `todas()` pide el resumen, que trae `latest` = W, la corrida anterior, correcta. El detalle de W tarda 8 s.
2. En el siguiente tick, X ya terminó con error. `terminar(X)` lee el detalle de X y pone `ultimo` = X: la tarjeta pasa a S4 y sale el aviso de error.
3. Llega tarde el detalle de W y L51 pone `ultimo` = W.

DOM final: «Listo para ejecutar · Última ejecución 11:40:00 · automática · correcta en 8 s», sin franja de error, aunque la última ejecución (12:00) terminó con error. Así se queda hasta el siguiente fin observado (hasta unos 15 min) o hasta una reconexión.

**Por qué importa:** la tarjeta de estado es el punto focal del panel (REQ-1, REQ-7) y aquí afirma lo contrario de la verdad. Al mismo tiempo, el mosaico «Último error» y el aviso dicen que falló. Hace falta que una respuesta tarde más que un tick (3.5 s). Con `fetch` sin tiempo máximo (WR-54) y el servicio ocupado en un ciclo, no está acotado.

**Arreglo:** que haya un solo escritor de `ultimo`, con versión.

```js
const leerUltimo = async id => {
    const n = r.vu = ++r.q, v = await detalle(id);
    return n == r.vu ? { v } : null;      // null: ya salió una lectura más nueva
};
// resumen (L50-52): const x = await leerUltimo(l.operationId); if (!x) return; act(x.v ? { ultimo: x.v, lecturaFallo: false } : { lecturaFallo: true }); if (!x.v) throw 0;
// terminar (L64-65): igual; el aviso se arma con lo leído, pero `ultimo` solo se escribe si x no es null.
```

Como red adicional, no aceptar un registro cuyo `startedAt` sea anterior al del `ultimo` vigente.

### WR-52: Tras reiniciar el servicio a mitad de una ejecución, la tarjeta se queda en «No se pudo leer el resultado de la última ejecución.» con los pasos de la corrida anterior

**Archivo:** `public/js/panel/app.js:28-29`, `:49`, `:62-66`, `:123`; `public/js/panel/estado.js:29`

**Problema:**

1. `regs`/`detalle` (L28-29) confunden un 404 («no existe el registro») con una falla de red: las dos dan `null`.
2. Cuando el servicio se reinicia con un ciclo X en curso, X nunca se registra (el SPEC lo deja fuera de alcance). El tick que ya no ve X llama a `terminar(X)`: el detalle responde 404 y L65 pone `lecturaFallo: true`.
3. El `L.resumen()` siguiente trae `latest` = W, que es igual al `ultimo` vigente. L49 sale sin tocar `lecturaFallo`, así que nadie lo vuelve a `false`.
4. Mientras tanto, L123 dibuja la barra con `deRegistro(u)`, es decir, con los pasos de W, la ejecución anterior. La UI-SPEC pide para S1a «Última foto en vivo, sin animar».

**Escenario de falla (reproducido):** tick 1 con X corriendo; tick 2 sin conexión; tick 3 en adelante sin operación, con el detalle de X en 404. Después de 8 ticks:

- el título dice «Listo para ejecutar»;
- los metadatos, «No se pudo leer el resultado de la última ejecución.»;
- el resumen de pasos, «8 de 8 correctos · 8 s», que son los de W.

Así se queda hasta el siguiente fin observado. Si X era del botón, además sale el aviso «La ejecución terminó · … Revisa su resultado en el historial.», y en el historial no hay ningún registro de X.

Síntoma hermano: si falla `/history/summary`, `ultimo` no existe y `sinReg` es falso, así que la tarjeta dice «Leyendo el resultado de la última ejecución…» todo el tiempo que dure la falla, en lugar de «No se pudo leer…».

**Por qué importa:** pasa en cada reinicio durante un ciclo (despliegues, `servy-cli restart`), justo cuando el operador revisa el panel. Las tres partes de la tarjeta (título, metadatos y barra) se contradicen entre sí.

**Arreglo:**

```js
// L49: si el resumen confirma que el último registro es el que ya se muestra, la lectura no falló
if (u?.operationId == l.operationId && u.finishedAt == l.finishedAt) return act({ lecturaFallo: false });
```

Además, que `regs` devuelva también el `status`, para tratar el 404 como «sin registro» y no como falla. Y guardar la última foto de `operacion` al observar el fin (`r.foto = r.s.operacion`), para dibujarla congelada mientras dure S1a.

### WR-53: Al cambiar el día con el historial en una página mayor que 1, la tabla dice «No hay ejecuciones hoy», el pie se invierte y desaparece la paginación

**Archivo:** `public/js/panel/app.js:84`; `public/js/panel/historial-ui.js:42`, `:54-56`; `public/js/panel/historial.js:54-57`

**Problema:** el cambio de día (L84) llama a `L.datos()` con el `r.s.pagina` vigente. No reinicia la página ni la acota al total nuevo. Si el servidor devuelve `executions: []` con `total > 0`:

- L42 pinta el estado vacío;
- `textoRango` arma «21–1 de 1»;
- con un total de 10 o menos, `Paginacion` (`n > 1 &&`) ni siquiera dibuja el `nav` para regresar.

**Escenario de falla (reproducido):** a las 23:59:45 el operador está en la página 3 de «Hoy, 27/10», con 25 registros. A la medianoche se pide `2026-10-28 p3`. DOM:

- tabla: «No hay ejecuciones hoy — La primera automática de hoy corre a las 00:14. Si la necesitas antes, usa «Ejecutar proceso ahora».»;
- pie: «21–1 de 1 · El historial guarda los últimos 7 días.»;
- sin paginación.

Con el cron cada 15 min, la página 3 de «Hoy» no tiene filas hasta unas 5 h después. Mientras tanto, «Ejecuciones hoy» del resumen ya cuenta las nuevas. Lo mismo pasa al reconectar después de un reinicio que dejó el historial vacío o más corto: `todas()` también conserva la página.

**Por qué importa:** el panel es de pestaña siempre abierta (SPEC, siempre encendido) y el texto vacío afirma algo falso. La única salida es cambiar el filtro o el día.

**Arreglo:**

```js
// L84: el cambio de día vuelve a la página 1 y cierra la fila abierta, como un cambio de día hecho por el usuario
if (r.dia != c) r.dia && (act({ pagina: 1, abierta: null }), L.datos({ ...r.s, pagina: 1 }), L.resumen()), r.dia = c;
```

Como red, en el callback de `datos`: si `d.executions.length == 0 && d.total > 0`, volver a pedir `totalPaginas(d.total)`. Y dibujar la paginación también cuando `pagina > n`.

### WR-54: `fetch` sin tiempo máximo y sin guarda de consulta en vuelo: con el servicio colgado, las consultas se apilan cada 3.5 s y la página nunca llega a S5

**Archivo:** `public/js/panel/api.js:10-13`; `public/js/panel/app.js:69-70`, `:115`

**Problema:**

- `llamar` hace `fetch` sin `signal`, así que ninguna petición tiene tiempo máximo.
- `setInterval(tick, 3500)` lanza una consulta nueva aunque la anterior siga pendiente. `ejecutar` y `seguir` también llaman a `tick()` directo.
- `n < r.h` resuelve el desorden de las respuestas, pero no el encimado.

**Escenario de falla:** el bucle de eventos de Node se bloquea, o la conexión queda medio abierta. El sistema acepta el TCP, pero nadie responde.

- Cada 3.5 s se agrega una consulta. Chrome abre como máximo 6 conexiones por host y el resto se encolan en el navegador.
- Ninguna consulta falla, así que la página nunca pasa a S5: sigue en «En línea», con el último estado (por ejemplo «Sincronizando · paso 4 de 8», con el botón deshabilitado) y «Actualizado a las …» detenido.
- Con el servicio colgado, «Iniciando…» (`r.propio`), «Exportando…» y la recarga de la tabla (`hc`) se quedan pegados.
- Cuando el servicio se recupera, llega de golpe toda la cola acumulada.

Si la red pierde paquetes en silencio, S5 llega hasta que el sistema operativo da por perdida la conexión.

**Por qué importa:** D-20 y S5 existen para que el operador sepa que no hay datos frescos. En este modo de falla el panel aparenta estar al día. La revisión pedía expresamente que no hubiera consultas encimadas.

**Arreglo:**

```js
// api.js: tope por petición (más que la latencia normal, menos que el reintento de 30 s)
return fetch(url, { method, headers: llave ? { 'x-api-key': llave } : {}, signal: AbortSignal.timeout(10000) });
// app.js: no encimar consultas de estado; si llega otra mientras tanto, se repite una sola vez al terminar
const tick = async () => {
    if (r.enVuelo) return void (r.otra = 1);
    r.enVuelo = 1;
    try { /* cuerpo actual */ } finally { r.enVuelo = 0; if (r.otra) { r.otra = 0; tick(); } }
};
```

`pedirCsv` puede llevar un tope más largo, por ejemplo de 30 s.

### WR-55: `beforeunload` detiene la consulta para siempre si la navegación no se concreta

**Archivo:** `public/js/panel/app.js:116`

**Problema:** `beforeunload` llama a `parar()`. La consulta solo vuelve con un `visibilitychange` a visible. Si la navegación que disparó `beforeunload` no descarga la página, el panel queda visible sin ningún intervalo.

**Escenario de falla (medido en Chrome):** una navegación a una URL que responde con `Content-Disposition: attachment` dispara `beforeunload` 1 vez, `pagehide` 0 veces y ningún `visibilitychange`, y la página sigue ahí. Pasa lo mismo si el operador escribe una dirección y la detiene con Esc antes de que cargue, o si abre desde la barra de direcciones un enlace que resulta ser una descarga. El panel queda congelado en «En línea» hasta que el operador cambia de pestaña y regresa. El botón propio de exportar no lo provoca, porque el `blob:` con `download` no dispara `beforeunload` (medido).

**Por qué importa:** es un estado muerto sin aviso, en una página que se deja abierta en un monitor. `pagehide` ya cubre la descarga real de la página.

**Arreglo:** quitar `beforeunload` y reanudar al volver de la caché de atrás/adelante:

```js
const oyentes = [[document, 'visibilitychange', () => document.hidden ? parar() : seguir()], [window, 'pagehide', parar],
    [window, 'pageshow', e => e.persisted && !document.hidden && seguir()]];
```

### WR-56: Una pestaña que carga oculta consulta desde el arranque hasta que se ve por primera vez

**Archivo:** `public/js/panel/app.js:117`

**Problema:** `seguir()` arranca el intervalo sin mirar `document.hidden`. Si el panel carga en segundo plano, consulta mientras siga oculto:

- una pestaña abierta con Ctrl+clic;
- una pestaña fijada que el navegador restaura al arrancar;
- la sesión restaurada de Edge.

Chrome la deja cada 3.5 s los primeros 5 min y después cada minuto, y así sigue hasta que el operador la mira. En ese tiempo pueden nacer avisos de fin.

**Por qué importa:** contradice dos reglas:

- la restricción «Ligera» del SPEC: «se pausa con la pestaña oculta»;
- la UI-SPEC: «Con la pestaña oculta no se consulta, así que no nacen avisos».

Además, esas consultas cuentan en el limitador global de `/api`, que es por IP (ver IN-51).

**Arreglo:** `if (!document.hidden) seguir();` en lugar de L117. El oyente de `visibilitychange` ya arranca la consulta cuando la pestaña se muestra.

### WR-57: Las filas del historial tienen clave, pero van dentro de arreglos sin clave: al recargar con un registro nuevo arriba, Preact las recrea todas y el foco cae a `body`

**Archivo:** `public/js/panel/historial-ui.js:45-49`

**Problema:** `f.map((c, i) => [tr(…, { key: k }), ab && html\`<tr key=${k + '+'}>…\`])` devuelve un arreglo por fila. Preact lo convierte en un Fragment sin clave y empareja esos Fragments por posición. Las claves de los `<tr>` solo valen dentro de su propio Fragment. Cuando la lista se corre un lugar, cada posición recibe un `<tr>` con otra clave: Preact desmonta el nodo viejo y crea uno nuevo.

**Escenario de falla (medido con el `TablaHistorial` real):** el operador tiene el foco en el botón de despliegue de la segunda fila y la tabla se recarga con una ejecución nueva arriba. Eso pasa en cada fin observado, en «Hoy», página 1, con un filtro que la incluya. Resultado medido: `mismoNodoBoton: false`, `botonViejoEnDom: false`, `focoEn: "body"`. Con un arreglo plano de filas con clave, el mismo experimento conserva el nodo y el foco (`mismoNodo: true`, `foco: true`).

**Por qué importa:** incumple dos reglas de la UI-SPEC:

- la restricción 10, «Claves de lista estables: filas del historial por `operationId + "|" + finishedAt`»;
- en Accesibilidad, «El foco no se pierde».

El usuario de teclado o de lector de pantalla pierde su lugar cada 15 min. La fila abierta también se recrea.

**Arreglo:**

```js
: f.flatMap((c, i) => {
    const k = clave(c), ab = k == p.abierta, id = 'sc-det-' + i;
    const fila = tr(/* … mismos argumentos … */);
    return ab ? [fila, html`<tr key=${k + '+'} id=${id}>…</tr>`] : [fila];
})
```

### WR-58: «Servicio de Windows» sigue en verde, «En ejecución», mientras la página dice «No hay conexión con el servicio»

**Archivo:** `public/js/panel/app.js:125`, `:131-132`; `public/js/panel/resumen-ui.js:7-8`; `public/js/panel/textos.js:56-59`

**Problema:** el mosaico sale de `s.salud`, que solo se lee al cargar y al reconectar (tabla de refrescos). En S5 (la consulta de estado falla), `textoServicio` sigue dando «En ejecución · desde …» y `servicioOk` sigue en verdadero. La UI-SPEC define «Fuente caída → punto rojo + «Sin respuesta»», pero el panel nunca vuelve a preguntar mientras dura la falla.

**Escenario de falla:** Servy detiene el servicio o el proceso se cae. La barra superior dice «Sin conexión» y la tarjeta, «No hay conexión con el servicio». Mientras tanto, el mosaico pensado justo para responder «¿está corriendo el servicio?» muestra «● En ejecución · desde 27/10 11:00» en verde.

**Por qué importa:** en el diagnóstico de una caída, el operador puede concluir que el servicio está bien y que la falla es de red. El hueco está en la tabla de refrescos de la UI-SPEC; no es una diferencia deliberada de «Reconciliación».

**Arreglo:** en S5, mostrar el dato como desconocido:

```js
servicio=${s.fallo ? 'Sin respuesta' : sv} servicioOk=${!s.fallo && sv != 'Sin respuesta'}
```

También sirve meter `/api/system/health` en el reintento de 30 s mientras dure la falla. S6 (503) no cambia: ahí el servicio sí responde.

## Página: informativos

### IN-51: Un 429 en la consulta de estado se muestra como «No hay conexión con el servicio»

**Archivo:** `public/js/panel/app.js:73-74`, `:80`; `public/js/panel/estado.js:22`

**Problema:** `bien` es falso con cualquier respuesta que no sea 2xx, y solo el 503 tiene trato propio. El limitador global de `/api` es por IP: 2,000 peticiones por 15 min (`src/server.js:39-55`). Cada pestaña visible hace unas 257 consultas de estado por ventana, así que con 7 u 8 pestañas desde la misma IP se llega al tope. Por ejemplo, varias sesiones en el mismo servidor de escritorio remoto. A partir de ahí todas pasan a S5, «No hay conexión con el servicio», con el servicio arriba. WR-56 suma consultas a la cuenta.

**Arreglo:** tratar el 429 como «respondió»: conservar el último estado y la marca «En línea», y saltar ticks hasta `Retry-After`. Si se quiere, con un texto propio en lugar del de S5.

### IN-52: Se pierde el foco al usar «Volver a cargar el historial», «Volver a cargar los pasos» y al cerrar un aviso

**Archivo:** `public/js/panel/historial-ui.js:23`, `:44-45`; `public/js/panel/componentes.js:56-58`

**Problema:** los dos botones de recarga se reemplazan por «Cargando historial…» y «Cargando pasos…». El botón «Cerrar aviso» (o Esc dentro del aviso) quita el nodo enfocado. En los tres casos el foco cae a `body`. La UI-SPEC solo fija conservar el foco al cambiar de estado, al filtrar y al paginar.

**Arreglo:** devolver el foco a un destino estable: el `h2` del historial con `tabIndex=-1`, la fila abierta o el botón principal. Para los avisos, el botón principal o el aviso siguiente.

### IN-53: El estado optimista de un 409 muestra «Operación  · 11:38:04 · lleva 0 s», sin número

**Archivo:** `public/js/panel/app.js:95`; `public/js/panel/estado.js:14`, `:26`

**Problema:** con 409 se pinta `operationId: ''`. `op('')` da «Operación », `une` lo conserva porque no es una cadena vacía y `meta()` no lo reconoce. La fila «En curso» del historial sale con la celda Operación vacía. Dura hasta que responde el `tick()` inmediato.

**Arreglo:** omitir el tramo sin id: `o.operationId && op(o.operationId)`.

### IN-54: En S5 y S6, la fila «En curso» del historial sigue avanzando su Duración

**Archivo:** `public/js/panel/app.js:134`; `public/js/panel/historial-ui.js:40-41`

**Problema:** `Historial` recibe el `ahoraMs` vivo, y la fila fija calcula `duracion(a - startedAt)` en cada render. Cada tick fallido vuelve a pintar. La UI-SPEC dice que la foto congelada «no avanza transcurridos»: la barra de pasos sí se congela (`ahoraMs=${cong ? s.ultimoDatoMs : a}`), pero la tabla no.

**Arreglo:** pasar una propiedad aparte para la fila en curso, `ahoraCursoMs=${cong ? s.ultimoDatoMs : a}`, y conservar `a` para los cortes de día y las etiquetas.

### IN-55: E-12 depende del orden de las pruebas y solo revisa lo que pasa por `guarda()`

**Archivo:** `tests/panel/estado-textos.test.js:34-35`, `:328-333`

**Problema:** `textos` se llena en las pruebas anteriores del archivo:

- Con `npx jest -t "E-12"` la prueba falla con `textos.length = 0`.
- Además, muchos textos producidos (la mayoría de `textoResumenPasos`, `textoDetalleFila` y `lineaDetalle`) no pasan por `guarda()`, así que la garantía «ningún texto lleva el id» es parcial.

**Arreglo:** que E-12 arme su propia lista llamando a cada función pública con registros que lleven el id en `tenant` y en los mensajes.

### IN-56: La orquestación de `app.js` no tiene pruebas automáticas

**Archivo:** `public/js/panel/app.js:17-138`

**Problema:** las funciones puras tienen buena cobertura (`pasos`, `estado`, `textos`, `formatos`, `rangos`, `motivos` e `historial`). En cambio, `tick`, `terminar`, `ejecutar`, `leer`, el cambio de día, la reconexión y el ciclo de vida del intervalo solo se ejercitan en la prueba de humo, que usa escenarios fijos y no corre en `npm test`. Los ocho WARNING de este reporte viven en esa capa.

**Arreglo:** extraer las transiciones (respuesta de estado, fin observado, respuesta del disparo y cambio de día) a un módulo puro que Jest pueda importar. Otra opción es una prueba con `fetch` simulado, como el arnés que se usó en esta revisión: en cada escenario, el script del arnés reemplaza `fetch`, carga el `app.js` real y revisa el DOM.

---

_Revisado: 2026-10-28T20:23:29Z_
_Revisor: Claude (gsd-code-reviewer)_
_Profundidad: standard_
