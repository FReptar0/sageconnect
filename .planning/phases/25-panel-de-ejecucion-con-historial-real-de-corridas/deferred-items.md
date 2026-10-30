# Fase 25 — hallazgos fuera de alcance

Cosas que se descubrieron mientras se ejecutaba la fase y que **no** se arreglaron aquí,
porque no las causó ningún cambio de la fase y arreglarlas habría ensanchado el diff.

---

## D-25-01 — las pruebas de rutas con `request(app)` pueden recibir la respuesta de otro proceso (macOS)

**Descubierto:** 2026-10-28, al cerrar el plan 25-06 (comparación de la regla 4, 17:28:06Z).

**Qué pasó.** La comparación imprimió una línea de más:
`api/system-info.test.js :: GET /api/system/info I-12: /tenants y /health conservan su forma`.
El mensaje real, leído del JSON de esa corrida: `/api/system/tenants` respondió 200 y
`/api/system/health` respondió **501** (`expect(health.status).toBe(200)`, línea 166). Esa
ruta (`src/routes/system-routes.js`) siempre contesta 200 con un objeto fijo: un 501 no puede
salir de ahí.

**Causa, medida y no supuesta.**

1. `request(app)` de supertest hace `app.listen(0)` **sin host** (Node escucha en `[::]`, doble
   pila) y arma la URL `http://127.0.0.1:<puerto>` (`node_modules/supertest/lib/test.js:61-69`).
2. En macOS, un servidor en `[::]:P` y otro proceso atado a `127.0.0.1:P` **conviven**, y la
   conexión a `127.0.0.1:P` se la queda el más específico: el ajeno. Reproducido en el
   scratchpad con dos servidores propios en loopback: el propio quedó en
   `{"address":"::","port":51734}`, el ajeno en `127.0.0.1:51734`, y
   `GET http://127.0.0.1:51734/api/system/health` devolvió `501 ajeno`.
3. Atar a `127.0.0.1` explícitamente sí choca: `listen(P, '127.0.0.1')` con `127.0.0.1:P` tomado
   da `EADDRINUSE` (medido), así que el kernel nunca entrega ese puerto.
4. En esta Mac hay procesos ajenos al proyecto escuchando en `127.0.0.1` dentro del rango
   efímero (`lsof -nP -iTCP -sTCP:LISTEN`: tres puertos 49xxx de un servicio local de
   periféricos). Cada `request(app)` toma un puerto nuevo y una corrida completa hace cientos
   de peticiones, así que una coincidencia ocasional es esperable.

**Por qué no es del plan 25-06.** `system-routes.js` solo carga `config`, `ResultEnvelope`,
`LicenseValidator` y `BuildInfo`; ninguno de los cinco archivos del plan. La suite sola pasa
12 de 12 (17:28:44Z) y seis corridas completas seguidas sobre el mismo árbol dieron
`MISMO-CONJUNTO` (17:29:26Z a 17:30:23Z).

**Probablemente explica también** las dos inestabilidades que reportaron 25-05
(`operations-routes`, cabecera `text/event-stream`) y 25-08 (`po-routes`, 400 de
`address-diagnostic`): misma forma (prueba HTTP que cae una vez con la suite completa y pasa
sola), y una respuesta de otro servidor traería otro `Content-Type` y otro estado. No está
demostrado para esas dos: no se guardó su mensaje.

**Suites con el patrón** (`grep -rlE "request\((app|createApp\()" tests`, 11):
`tests/api/enforcement.test.js`, `operations-routes.test.js`, `panel-assets.test.js`,
`panel-pages.test.js`, `payment-routes.test.js`, `po-routes.test.js`,
`schedule-force-release.test.js`, `schedule-routes.test.js`,
`schedule-trigger-import.test.js`, `security.test.js`, `system-info.test.js`.

**Arreglo propuesto (decisión de Yahir, tarea rápida aparte).** Levantar la app de prueba
con `app.listen(0, '127.0.0.1')`, pasar ese servidor a `request(server)` y cerrarlo al
terminar; idealmente con un helper común en `tests/helpers/`. Es lo que ya hace C-03 de
`tests/services/history-cron.test.js` (commit `ed8941a`). No cambia código de producción:
el servicio real escucha en el puerto 3030 fijo.

**Más evidencia: 25-12 (2026-10-28).**

- **Qué pasó.** La comparación de cierre de la compuerta final (19:10:08Z, árbol `c8d5be0`)
  imprimió una línea de más: `api/operations-routes.test.js :: Operations Routes GET
  /api/operations/:operationId/stream delivers events when OperationManager emits progress`.
  Mensaje real, del JSON de esa corrida: `Exceeded timeout of 5000 ms for a test while waiting
  for done() to be called.` en `tests/api/operations-routes.test.js:246`, 5,002 ms. La corrida
  de las 19:07:53Z, con el mismo código, dio `MISMO-CONJUNTO`: entre las dos solo cambió
  `docs/OPERATIONS.md`, que ninguna prueba lee.
- **Por qué encaja.** El bloque SSE de esa suite no usa `request(app)`: cada prueba hace
  `app.listen(0, cb)` sin host (líneas 228, 247 y 284) y se conecta con
  `http.get('http://127.0.0.1:<puerto>/…/stream')` (231, 251 y 287), el mismo mecanismo de los
  puntos 1 y 2. Si otro proceso atado a `127.0.0.1:<puerto>` se queda la conexión, el evento
  `"type":"progress"` nunca llega y la prueba agota sus 5 s, que es lo que se vio. En la prueba
  de la cabecera (línea 227) la respuesta ajena traería otro estado u otro `Content-Type`: encaja
  con la inestabilidad de 25-05 de arriba (sigue sin demostrarse; no se guardó su mensaje). En
  la fase, `src/routes/operations-routes.js` solo cambió una línea de comentario JSDoc y la
  prueba no tiene commits; la prueba simula `OperationManager` con un `EventEmitter` propio
  (línea 47).
- **Confirmación** (decisión técnica del orquestador, opción (a) del reporte de 25-12; Yahir le
  delega las decisiones técnicas). 19:19:42Z, `npx jest tests/api/operations-routes.test.js`:
  8 de 8 en verde (la prueba de progreso tardó 52 ms). 19:19:50Z a 19:19:56Z, la comparación
  completa de la regla 4: `MISMO-CONJUNTO` (66 suites, 6 en rojo; 1,017 pruebas: 1,009 en verde,
  7 en rojo y 1 omitida). El criterio 12 de 25-12 pasa con esta re-corrida (ver
  `25-12-SUMMARY.md`).
- **Alcance del arreglo (precisión; la recomendación no cambia).** Los únicos `listen(0` sin host
  de `tests/` son esos tres (`grep -rnE "\.listen\(0" tests`; los demás ya pasan `'127.0.0.1'`).
  El arreglo de arriba tiene que cubrirlos además de los `request(app)`: en ese bloque basta con
  `app.listen(0, '127.0.0.1', cb)`. Sigue siendo una tarea rápida aparte, después de la fase.

---

## D-25-02 — el comentario de cabecera de `scripts/obfuscate.js` dice que `tests/` se copia al build

**Descubierto:** 2026-10-28, en el plan 25-10, al comprobar que la vista previa local
(`tests/helpers/panel-preview.js`) no viaja al build.

**Qué dice y qué hace.** La cabecera (línea 7) dice: «Los archivos de configuración,
public/, tests/, etc. se copian sin modificar». El código no lo hace: la copia solo recorre
`COPY_AS_IS` (línea 27; trae `public`, pero no `tests`) y `OBFUSCATE_DIRS` (`src`), y además
`tests` está en `EXCLUDED` (línea 59). Medido con `grep -n` el 2026-10-28.

**Por qué importa.** La mitigación T-25-43 de la vista previa se apoya en que `tests/` no
llega al cliente. El código la cumple; el comentario puede hacer creer lo contrario a quien
lo lea, o invitar a «arreglar» la lista para que coincida con él.

**Por qué no se arregló aquí.** El plan no toca `scripts/`, y el pipeline de ofuscación es
la fuente de verdad del despliegue (HANDOFF §3a): un cambio ahí, aunque sea un comentario,
va como tarea aparte. **Arreglo propuesto:** cambiar la línea 7 a «… public/ y la
documentación se copian sin modificar; tests/ no se copia».

---

## D-25-03 — arreglo estructural de WR-01: pasos con dueño y guarda de dueño en el tick

**Descubierto:** 2026-10-28, en la revisión de código de la fase (`25-REVIEW.md`, WR-01).

**Decidido:** Yahir aprobó el 2026-10-28 el alcance del cierre de huecos (respuesta textual «Plan de
huecos (Recomendado)»): dentro de la fase va solo la mitigación de WR-01 (plan 25-15: una foto de
pasos con algún paso abierto ya no puede dar una ejecución «correcta»). El arreglo estructural queda
aquí. Registrado al planear el cierre de huecos.

**Qué queda abierto después de 25-15.**

1. **Un clic durante la continuación fantasma.** Una ejecución A pasa los 14 min, el auto-release
   suelta su candado y el operador inicia M con el botón (el panel lo deja: REQ-7). Los pasos que A
   sigue corriendo se escriben en el slot de M, porque `startStep`/`endStep` escriben en el slot
   vigente de `'background-cycle'` sin mirar el `operationId`, y el `finally` del tick de A suelta el
   candado de M sin guarda de dueño (`src/services/CronScheduler.js:173`). Resultado que midió el
   revisor con el `OperationManager` real: M queda con una falla que no tuvo y A con los pasos
   congelados del minuto 14.
2. **Auto-release entre dos pasos.** Si el corte cae en la espera entre dos pasos, la foto no tiene
   pasos abiertos y la mitigación de 25-15 no lo detecta: el registro final de A puede seguir
   diciendo correcta aunque un paso posterior falle.

**Propuesta del revisor** (`25-REVIEW.md`, WR-01, «Arreglo sugerido», punto 1):

- `startStep(operationType, step, tenant, { operationId } = {})` y
  `endStep(operationType, step, tenant, { error, operationId } = {})`, con la opción aditiva
  (CLAUDE.md §6): si el slot vigente no es de ese `operationId`, la escritura va a la foto de ese
  `operationId` en `_releasedSteps` y no al slot ajeno.
- `src/background.js` pasa `{ operationId }` en los 7 pasos.
- El tick lleva la misma guarda de dueño de `src/routes/schedule-routes.js:283-286` en
  `src/services/CronScheduler.js:173`.

**Antecedente.** `.planning/phases/23-boton-invoca-importador/23-REVIEW.md`, CR-01, ya pedía aplicar
esa guarda al cron («hay que aplicar la misma a `CronScheduler.js:164`», hoy línea 173), y sigue sin
aplicarse.

**Por qué no en la fase.** Cambia firmas de utilidades compartidas (`startStep`/`endStep`) y toca
`src/background.js`, `src/services/CronScheduler.js` y los bloques del importador replicados en
paridad (§S-6 en 2 de 3; `tests/integration/timeout-logging.test.js` y
`tests/services/CronScheduler.timeout-listener.test.js` afirman sobre el fuente): necesita su propio
plan, con auditoría de llamadores y de las pruebas de paridad.

**Arreglo propuesto (decisión de Yahir).** Tarea o fase propia después de la fase 25.

---

## IN-04 e IN-51 a IN-55 — informativos de la revisión que quedan fuera de la fase

No se arreglan en la fase; su detalle y su arreglo sugerido viven en la revisión original (`25-REVIEW.md` en `cff36db`), el `25-REVIEW.md` vigente —la re-revisión del cierre de huecos— los lista en «Lo que sigue abierto de la revisión original», y el SUMMARY del plan que los roza dice su estado (IN-04 en 25-15; IN-51 a IN-55 en 25-17; IN-53 e IN-54 en 25-18; IN-52 en 25-19). IN-56 queda cerrado en parte por el arnés de 25-17 a 25-19: la lógica, en módulos puros con Jest; el cableado, en la prueba de humo, que sigue fuera de `npm test`.

---

## D-25-04 — `log-generator.test.js` espera 50 ms fijos a que winston escriba

**Descubierto:** 2026-10-30, en la comparación previa al primer cambio de 25-15. Ya estaba anotado en `STATE.md` desde 20.5-04 como carrera del vaciado asíncrono de winston.

**Qué pasa.** La prueba «LogGenerator file-handle cache writes log file content to disk under sageconnect/<date>/<fileName>.log» (`tests/utils/log-generator.test.js:79`) duerme 50 ms y luego revisa que el archivo exista. Con la suite completa en paralelo y la máquina cargada, a veces el archivo llega tarde y la prueba sale en rojo; sola pasa siempre. Ni la prueba ni `src/utils/LogGenerator.js` cambian desde `150ffff`.

**Cómo se trató en la fase.** Decisión técnica del orquestador del 2026-10-30, igual que la cláusula (b) de D-25-01: la suite sola en verde y una comparación completa más, que debe dar `MISMO-CONJUNTO`. Cada corrida quedó en el SUMMARY de su plan (25-15 en adelante).

**Arreglo propuesto.** Que la prueba espere al archivo con un sondeo con tope, en lugar de dormir 50 ms. Va en la misma tarea rápida que D-25-01, después de la fase.

---

## D-25-05 — `public/schedule.html` pinta el `summary` del historial con `innerHTML` sin escapar (preexistente)

**Descubierto:** 2026-10-30, en la re-revisión del cierre de huecos (`25-REVIEW.md`, «Fuera del alcance»).

**Qué pasa.** `public/schedule.html:477-492` arma la tabla del historial con `innerHTML` e interpola `exec.summary` sin escapar. El `reason` de «Forzar liberación» es texto libre que entra a `summary`; desde 25-15 `summary` se limpia de ids, pero no de HTML. Es un XSS almacenado que requiere la llave del API.

**Por qué no en la fase.** `schedule.html` no es parte de la fase 25: es una de las páginas anteriores que el alcance del 2026-10-27 planea ocultar (404 → panel).

**Arreglo propuesto.** Escapar los campos que `schedule.html` interpola en esa tabla, como tarea rápida, o retirar la página cuando se oculten las páginas anteriores. Anotarlo también en `.planning/codebase/CONCERNS.md`.
