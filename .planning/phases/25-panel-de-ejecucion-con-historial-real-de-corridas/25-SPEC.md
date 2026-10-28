# Phase 25: Panel de ejecucion con historial real de corridas — Specification

**Created:** 2026-10-27
**Ambiguity score:** 0.15 (gate: ≤ 0.20)
**Requirements:** 12 locked

## Goal

La página del botón (`/ejecucion.html`) pasa a ser un panel que muestra el estado real de cada ejecución —pasos en vivo, resultado correcto o con error según sus pasos, origen botón o automática— con un historial de 7 días que sobrevive a los reinicios del servicio, sin tocar la base de datos.

## Background

Estado medido en `origin/master` `b0b40e7` (2026-10-27):

- `public/ejecucion.html` (fase 23) carga Bootstrap 5.3.0-alpha3 y Font Awesome 6.4.0, consulta `/api/operations/status` cada 3.5 s y solo distingue tres estados del botón: listo, «Sincronizando…» e «Importando comprobantes a Sage…». No muestra pasos, resumen ni historial con detalle.
- `src/services/OperationManager.js` guarda el historial en un arreglo en memoria de `MAX_HISTORY = 100` registros `{ taskId, operationId, startedAt, finishedAt, success, errors, summary }` (unas 25 h a 15 min por ciclo) que se pierde al reiniciar. `stepProgress` vive en el candado y se descarta en `releaseLock` (fase 17, D-01). `/api/schedule/history` devuelve las últimas 24 h.
- **Un paso que falla queda como ejecución correcta.** En `src/background.js` (`forResponse`), cada paso relanza su error al `catch` por empresa, que lo registra en bitácora, **salta los pasos restantes de esa empresa** y sigue con la siguiente. `forResponse` termina normal, así que `src/services/CronScheduler.js` registra `success: true` («Completed in Xms») y el disparo manual de `src/routes/schedule-routes.js` también («Background cycle completed»). Solo `stepProgress` (efímero) y las bitácoras guardan el fallo.
- El origen de una ejecución no se guarda: solo se deduce del texto de `summary`, que difiere entre el cron y el disparo manual.
- Con una empresa, `stepProgress` tiene 8 entradas: `buildProviders`, `downloadCFDI`, `checkPayments`, `uploadPayments`, `createPurchaseOrders`, `processOrderChanges`, `closePurchaseOrders` (por empresa) y `startChildProcess` (global; el importador, en el cron y en el botón desde la fase 23). `eomDispatch` y `paymentReport` no usan `startStep`.
- `/api/system/health` solo devuelve `status`, `uptime` y `timestamp`. `/api/schedule` ya devuelve `nextRun` y `lastRun`.
- `src/server.js:156` redirige `/` a `/schedule.html`.
- Diseño aprobado: lienzo «Pantallas SageConnect», pantalla «Panel del botón» (https://claude.ai/artifact/4F6iffkLG2ZnQ4VYWiQKbx), estilo «Clara» elegido el 2026-10-22.

## Requirements

1. **Resultado según los pasos**: una ejecución en la que falla al menos un paso queda en el historial como fallida, con el paso, la empresa y el motivo.
   - Current: el `catch` por empresa se traga el error y el historial registra `success: true`.
   - Target: cada registro del historial incluye el resumen de sus pasos (paso, empresa, inicio, fin, error), tomado de `stepProgress` antes de soltar el candado; `success` es `false` si algún paso tiene error y `errors` trae «paso (empresa): motivo» por cada uno.
   - Acceptance: prueba Jest de un ciclo con 1 empresa en el que `downloadCFDI` lanza → el registro tiene `success: false`, el paso `downloadCFDI`, la empresa y el mensaje; un ciclo sin errores → `success: true` con los 8 pasos terminados.

2. **Pasos que no corrieron**: el panel distingue los pasos que no llegaron a correr por un fallo anterior en la misma empresa.
   - Current: no hay vista de pasos; los pasos saltados no dejan rastro.
   - Target: con el resumen de pasos y la lista fija de 7 pasos por empresa, el panel marca como «No corrió» los pasos de esa empresa posteriores al que falló; el importador se muestra según su propia entrada.
   - Acceptance: con un registro donde falló `downloadCFDI` en la única empresa, el panel muestra 1 paso correcto, 1 con error, 5 «No corrió» y el registro en Sage según su resultado; la columna Pasos dice «2 de 8» si el importador terminó bien.

3. **Origen de la ejecución**: cada ejecución en curso y cada registro del historial dicen si los inició el botón o la programación automática.
   - Current: no existe el campo.
   - Target: campo explícito de origen (`manual` o `cron`) en la operación en curso de `/api/operations/status` y en cada registro de `/api/schedule/history`.
   - Acceptance: Jest: el disparo por `POST /api/schedule/background-cycle/trigger` produce origen `manual`; el tick del cron produce `cron`; los dos endpoints lo exponen.

4. **Historial de 7 días que sobrevive reinicios**: el historial se conserva en un archivo y cubre los últimos 7 días.
   - Current: 100 registros en memoria; un reinicio los borra.
   - Target: los registros se guardan en un archivo bajo `LOG_PATH`, se cargan al arrancar y se descartan los de más de 7 días. `/api/schedule/history` acepta un rango (hoy, ayer, últimos 7 días) y por omisión sigue devolviendo las últimas 24 h.
   - Acceptance: Jest: registros escritos por una instancia los lee una instancia nueva (reinicio simulado); un registro de hace 8 días no se devuelve ni se conserva; con un archivo ilegible el servicio arranca con historial vacío, registra un aviso y no lanza.

5. **El historial nunca detiene una ejecución**: si no se puede escribir o leer el archivo, la ejecución termina igual.
   - Current: no aplica (no hay archivo).
   - Target: un error al escribir deja el registro en memoria, escribe un aviso en bitácora y no cambia el resultado de la ejecución ni libera tarde el candado.
   - Acceptance: Jest con la escritura forzada a fallar: el ciclo termina, el candado se libera, el registro está en memoria y hay una línea de aviso.

6. **Datos del servicio para el pie**: el panel muestra la versión, el build instalado, el servidor, el entorno del portal, las empresas y la hora del servidor.
   - Current: `/api/system/health` solo da `status`, `uptime` y `timestamp`.
   - Target: un endpoint devuelve la versión de `package.json`, el commit corto del build instalado cuando el servicio corre desde un checkout de git (si no, vacío), el nombre del equipo, el entorno del portal (producción o pruebas, derivado de la URL configurada) y las empresas configuradas. No expone URLs completas, llaves, secretos ni contraseñas.
   - Acceptance: Jest: la respuesta trae esos campos; con la URL del sandbox el entorno es pruebas; ningún valor de `.env` marcado como secreto aparece en la respuesta.

7. **Estado y botón**: el panel muestra el estado de la ejecución y el botón con el comportamiento de hoy.
   - Current: botón con tres estados y sin detalle.
   - Target: título de estado («Listo para ejecutar», «Sincronizando · paso N de M», «Importando a Sage», «La última ejecución terminó con error»), número de operación, origen, hora de inicio y tiempo transcurrido. El botón dispara el mismo endpoint de hoy y se deshabilita mientras haya una ejecución en curso, la inicie quien la inicie.
   - Acceptance: en zcl-rds-test, al dar clic el botón se deshabilita en 4 s o menos y muestra el avance; durante una ejecución automática también está deshabilitado; al terminar se habilita en 4 s o menos.

8. **Pasos en vivo**: el panel muestra los pasos de la ejecución en curso con su estado y duración.
   - Current: no existe.
   - Target: barras divididas, 7 por empresa más el registro en Sage, con los estados correcto (duración), en curso (tiempo transcurrido), pendiente, con error (motivo) y «No corrió». Sin ejecución en curso, muestran la última ejecución del historial.
   - Acceptance: en zcl-rds-test, durante una ejecución el paso actual aparece en curso y los anteriores con su duración; con el registro del requisito 2 se ven los cinco estados.

9. **Información clave y resumen del día**: el panel muestra la próxima ejecución automática, la última correcta, el último error con su paso y motivo, desde cuándo corre el servicio y el resumen de hoy (ejecuciones, correctas, con error, duración promedio).
   - Current: la página solo muestra la última y la próxima ejecución.
   - Target: datos tomados de `/api/schedule` (`nextRun`), del historial y del `uptime`; «hoy» se calcula en hora de México.
   - Acceptance: prueba de la función de resumen con un conjunto fijo de registros: los conteos y el promedio coinciden con lo esperado, incluido un registro de antes de la medianoche de México que no cuenta como de hoy.

10. **Historial con filtros, páginas y CSV**: tabla con Inicio, Origen, Duración, Pasos (correctos de total), Resultado, Operación y Detalle.
    - Current: lista simple sin filtros ni detalle.
    - Target: filtros Todas, Botón, Automáticas y Con error; día Hoy, Ayer o Últimos 7 días; 10 registros por página; «Exportar CSV» con los registros filtrados (UTF-8 con BOM para Excel en español).
    - Acceptance: con un conjunto fijo de 25 registros, cada filtro y cada página muestran las filas esperadas, y el CSV tiene encabezado más una línea por registro filtrado.

11. **El inicio abre el panel**: la dirección principal del servicio lleva al panel.
    - Current: `/` redirige a `/schedule.html`.
    - Target: `/` redirige a `/ejecucion.html`. Las demás páginas conservan su dirección en esta fase.
    - Acceptance: Jest/supertest: `GET /` responde con redirección a `/ejecucion.html` y `GET /schedule.html` sigue respondiendo 200.

12. **Avisos y hora de México**: el panel avisa cuando termina una ejecución que estaba viendo y muestra todas las horas en hora de México.
    - Current: sin avisos; horas con el formato del navegador.
    - Target: aviso emergente al iniciar con el botón, al terminar bien (se cierra solo a los 6 s) y al terminar con error (se queda hasta cerrarlo). Las horas y los cortes de «hoy» y «ayer» se calculan en `America/Mexico_City`, sin importar la zona del servidor o del navegador.
    - Acceptance: un registro con inicio `2026-10-27T05:30:00Z` se muestra como 26/10 23:30 y cuenta en «Ayer» al consultar el 27/10; en zcl-rds-test aparecen los avisos al terminar una ejecución observada.

## Boundaries

**In scope:**
- Nuevo panel en `/ejecucion.html` (misma dirección que hoy) según la pantalla «Panel del botón» del diseño.
- Resumen de pasos y resultado según los pasos en cada registro del historial.
- Campo de origen (`manual` o `cron`) en la operación en curso y en el historial.
- Historial persistente de 7 días en un archivo bajo `LOG_PATH`, con rango en `/api/schedule/history`.
- Datos del servicio para el pie (versión, build, servidor, entorno del portal, empresas).
- Redirección de `/` al panel.
- Librería de interfaz ligera copiada dentro de `public/` (sin paso de compilación).
- Pruebas Jest de todo lo del servidor y prueba manual en zcl-rds-test.

**Out of scope:**
- Pantallas de órdenes de compra y de pagos — fases siguientes.
- Clave de soporte — llega con las pantallas que escriben en el portal.
- Ocultar las páginas anteriores y el 404 nuevo — fase siguiente; aquí solo cambia `/`.
- Cambios en la base de datos (tablas, columnas, consultas) — el panel no necesita ninguno.
- Cambiar la lógica del ciclo (por ejemplo, seguir con los demás pasos después de un fallo) — el panel muestra la verdad; cambiar el ciclo es otra decisión.
- Correos nuevos por ejecuciones fallidas — los avisos por correo actuales no cambian.
- Conteos por paso («12 facturas descargadas») — requiere instrumentar cada controlador.
- Bitácora en vivo — Yahir la quitó del diseño el 2026-10-22.
- Registrar una ejecución que un reinicio interrumpió a la mitad — caso raro; queda documentado.

## Constraints

- **Sin base de datos:** ningún cambio en SQL Server.
- **Siempre encendido (CLAUDE.md §3):** el archivo del historial queda acotado a 7 días; ningún temporizador, listener ni estructura de módulo nueva sin su limpieza; la invariante axios (30 s) < paso (5 min) < hijo (10 min) < candado (14 min) no cambia.
- **Ligera:** la página no pide nada a otros dominios (sin CDN ni fuentes web) y sus archivos propios (HTML, JS y CSS, incluida la librería) pesan 90 KB o menos sin comprimir (el límite era de 80 KB; el plan 25-11 lo subió a 90 KB con la autorización de Yahir del 2026-10-28 (checkpoint de 25-08, respuesta textual «Reasignar y permitir 90 KB (Recomendado)»)). La consulta de estado se mantiene en 3.5 s y se pausa con la pestaña oculta.
- **Dependencias:** ninguna dependencia npm nueva en el servidor; la librería de interfaz va copiada en `public/` con licencia MIT o equivalente.
- **Compatibilidad del API:** los campos actuales de `/api/schedule/history` y `/api/operations/status` se conservan; lo nuevo se agrega. El único cambio de significado es `success: false` cuando falla un paso (requisito 1).
- **Texto visible para el cliente (HANDOFF §2):** los archivos de `public/` no usan el vocabulario prohibido del servidor de licencias.
- **Pruebas:** `npm test` sigue con las mismas 7 fallas previas y ninguna nueva.
- **Entrega:** rama `feat/panel-ejecucion` desde `origin/master` `b0b40e7`. No se fusiona a `master` hasta que los reintentos (CONT-26-18) estén instalados en producción, y no se instala en zcl-rds-test mientras se juntan las evidencias de ese control. A producción va con su propio control de cambios.

## Acceptance Criteria

- [ ] Jest: con `downloadCFDI` fallando, el registro del historial tiene `success: false`, el paso, la empresa y el motivo; sin fallas, `success: true` con 8 pasos terminados.
- [ ] El panel muestra 1 paso correcto, 1 con error y 5 «No corrió» para el registro de prueba del requisito 2.
- [ ] Jest: el origen es `manual` en el disparo por el endpoint y `cron` en el tick, y se ve en `/api/operations/status` y en `/api/schedule/history`.
- [ ] Jest: el historial sobrevive un reinicio simulado, descarta lo de más de 7 días y arranca sin lanzar con un archivo ilegible.
- [ ] Jest: con la escritura del archivo fallando, el ciclo termina, el candado se libera y queda una línea de aviso.
- [ ] Jest: los datos del servicio traen versión, build, servidor, entorno y empresas, y ningún secreto; con el sandbox el entorno es pruebas.
- [ ] Jest/supertest: `GET /` redirige a `/ejecucion.html` y `GET /schedule.html` responde 200.
- [ ] Prueba de la función de resumen: conteos y promedio correctos, con el corte del día en hora de México.
- [ ] Con 25 registros de prueba, filtros, páginas y CSV dan las filas esperadas.
- [ ] Un registro de `2026-10-27T05:30:00Z` se muestra como 26/10 23:30 y cuenta en «Ayer».
- [ ] La página no hace ninguna petición a otro dominio y sus archivos propios pesan 90 KB o menos (antes 80 KB; ver «Ligera»).
- [ ] `npm test`: las mismas 7 fallas previas y ninguna nueva.
- [ ] En zcl-rds-test: el botón se deshabilita en 4 s o menos al iniciar y se habilita en 4 s o menos al terminar; una ejecución con el botón y una automática aparecen con su origen; después de reiniciar el servicio el historial sigue ahí; aparecen los avisos al terminar.
- [ ] El grep de redacción de HANDOFF §1 y §2 sale limpio en todos los archivos nuevos o modificados.

## Ambiguity Report

| Dimension          | Score | Min  | Status | Notes                                                                 |
|--------------------|-------|------|--------|-----------------------------------------------------------------------|
| Goal Clarity       | 0.90  | 0.75 | ✓      | Diseño aprobado y camino 2 elegido el 2026-10-27                      |
| Boundary Clarity   | 0.90  | 0.70 | ✓      | OC, Pagos, clave, páginas anteriores y 404 van en fases siguientes    |
| Constraint Clarity | 0.80  | 0.65 | ✓      | Sin base, 7 días, hora de México, 80 KB, sin CDN, rama congelada      |
| Acceptance Criteria| 0.75  | 0.70 | ✓      | 14 criterios pass/fail; los visuales se prueban en zcl-rds-test       |
| **Ambiguity**      | 0.15  | ≤0.20| ✓      |                                                                       |

## Interview Log

| Round | Perspective     | Question summary                                          | Decision locked                                                                 |
|-------|-----------------|-----------------------------------------------------------|---------------------------------------------------------------------------------|
| 0     | (previo)        | ¿Solo visual o con ajustes en el servidor?                | Camino 2: panel + 4 ajustes chicos en el servidor, sin base de datos            |
| 0     | (previo)        | ¿Qué entra ahora?                                         | Solo el panel; OC, Pagos, clave de soporte, páginas anteriores y 404 después    |
| 1     | Researcher      | ¿Cuántos días de historial?                               | 7 días                                                                          |
| 1     | Researcher      | ¿La dirección principal abre el panel desde esta fase?    | Sí, el panel es el inicio; las páginas anteriores conservan su dirección        |
| —     | Claude (técnico)| Zona horaria, dirección de la página, fallas del archivo  | Hora de México; misma dirección `/ejecucion.html`; el archivo nunca detiene el ciclo |

---

*Phase: 25-panel-de-ejecucion-con-historial-real-de-corridas*
*Spec created: 2026-10-27*
*Next step: /gsd-discuss-phase 25 — decisiones de implementación (cómo se arma lo especificado arriba)*
