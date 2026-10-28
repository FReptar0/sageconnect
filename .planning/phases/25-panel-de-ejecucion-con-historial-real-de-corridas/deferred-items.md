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
