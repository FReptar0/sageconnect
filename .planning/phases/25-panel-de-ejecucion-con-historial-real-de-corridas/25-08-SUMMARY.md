---
phase: 25-panel-de-ejecucion-con-historial-real-de-corridas
plan: 08
subsystem: ui
tags: [panel, barra-de-pasos, estados, franja, avisos, mosaicos, es-modules, jest, presupuesto-de-peso]

requires:
  - phase: 25-05
    provides: "formatos.js (horas de México), motivos.js (motivos sin id de empresa) e historial.js (vocabulario de origen)"
provides:
  - "public/js/panel/pasos.js: catálogo de los 8 pasos, detección del importador (D-21) y derivación de los segmentos de la barra (3,766 bytes)"
  - "public/js/panel/estado.js: estados S0-S6 con título, metadatos, botón y ayuda; resumen de pasos; franja de error; subtítulo y empresa (5,729 bytes)"
  - "public/js/panel/textos.js: avisos de clic y de fin, columna Detalle, fila desplegada y mosaicos de información clave (4,174 bytes)"
  - "tests/panel/pasos.test.js (13 casos) y tests/panel/estado-textos.test.js (28 casos)"
  - "Presupuesto de peso de la fase reasignado en 25-09, 25-10, 25-11 y 25-12 por decisión de Yahir (commit 615dfda)"
affects: [25-09, 25-10, 25-11, 25-12]

tech-stack:
  added: []
  patterns:
    - "Los componentes solo pintan: cada texto visible de la UI-SPEC sale de una función pura probada con datos fijos"
    - "Ayudantes compartidos en pasos.js (primerError, masErrores, nombreCon, deRegistro, duracionDe) para que estado.js y textos.js no dupliquen lógica ni bytes"

key-files:
  created:
    - public/js/panel/pasos.js
    - public/js/panel/estado.js
    - public/js/panel/textos.js
    - tests/panel/pasos.test.js
    - tests/panel/estado-textos.test.js
  modified:
    - .planning/phases/25-panel-de-ejecucion-con-historial-real-de-corridas/25-09-PLAN.md
    - .planning/phases/25-panel-de-ejecucion-con-historial-real-de-corridas/25-10-PLAN.md
    - .planning/phases/25-panel-de-ejecucion-con-historial-real-de-corridas/25-11-PLAN.md
    - .planning/phases/25-panel-de-ejecucion-con-historial-real-de-corridas/25-12-PLAN.md
    - .planning/phases/25-panel-de-ejecucion-con-historial-real-de-corridas/25-UI-SPEC.md

key-decisions:
  - "25-08: posicionActual = M cuando la operación sigue en curso pero no hay paso abierto ni pendiente; antes de que empiece nada sigue siendo 1"
  - "25-08: presupuesto de peso reasignado por Yahir (checkpoint): 25-08 ≤ 14,000 y 7 módulos puros ≤ 22,500; cascarón ≤ 1,500; 25-10 ≤ 12,500 (JS propio ≤ 39,000); 25-11 JS propio ≤ 47,900; página ≤ 79,947 bajo 80,000"
  - "25-08: 25-10 y 25-11 pueden subir a 90 KB sin detenerse si un tope no cabe sin quitar funciones (autorización de Yahir en su regla 8); 25-09 sigue con detenerse y reportar"
  - "25-08: derivarEstadoPagina evalúa el 503 antes que la consulta fallida, porque la UI-SPEC define S5 como 5xx distinto de 503; con fallo y es503 a la vez da S6"

patterns-established:
  - "Un texto que se repite dentro de un módulo puro va a una constante (LISTO, SOLO, NO_OTRA, SIN_REG, SAGE, TAMBIEN, NINGUNO, DE_NUEVO)"
  - "Los datos del API se comparan contra literales o listas cerradas (estaImportando contra 'startChildProcess'; nombrePaso con hasOwnProperty)"

requirements-completed: [REQ-25-02, REQ-25-07, REQ-25-08, REQ-25-09, REQ-25-12]

duration: 32min
completed: 2026-10-28
---

# Fase 25 Plan 08: Lógica pura de la barra de pasos, el estado de la página, la franja, los avisos y los mosaicos — Resumen

**Tres ES modules sin DOM que derivan los 8 segmentos de la barra (el registro de REQ-2 da «2 de 8»: 1 correcto, 1 con error, 5 «No corrió» y el registro en Sage correcto), los estados S0-S6 con sus textos exactos, la franja «Paso 2 de 8, Facturas: el portal no respondió en 30 s.», los avisos de D-05/D-06 y los mosaicos, probados con 41 casos; pesan 13,669 bytes, y el presupuesto de la fase se reasignó por decisión de Yahir para que quepan.**

## Rendimiento

- **Duración:** ~32 min de reloj, incluida la espera de la decisión de Yahir en el checkpoint (ejecución hasta el checkpoint ~10:16-10:29; cierre 10:33-10:48, hora del centro de México).
- **Inicio:** 2026-10-28T16:16Z
- **Fin:** 2026-10-28T16:48Z
- **Tareas:** 2 de 2
- **Archivos:** 5 creados (3 módulos y 2 suites); 5 documentos de planeación modificados al reasignar el presupuesto.

## Logros

- REQ-25-02 / D-22: `derivarPasos` agrupa los 7 pasos de cada empresa en el orden de `forResponse` más «Registro en Sage» al final y marca «No corrió» los posteriores al que falló (P-01: «2 de 8»).
- REQ-25-08: seis estados de segmento (correcto, curso, pendiente, error, nocorrio, sindatos) con las reglas 1-8 de la UI-SPEC; un paso sin `finishedAt` en un registro terminado cuenta como error con el motivo del registro (P-04).
- REQ-25-07: precedencia de estados con título, metadatos, botón y ayuda de la tabla de la UI-SPEC.
- REQ-25-12 / D-05 / D-06: aviso de éxito solo para las del botón sin errores; error para cualquiera que terminó con error; nada para las automáticas sin errores; información si no se pudo leer el registro de una del botón.
- REQ-25-09: textos de los mosaicos «Próxima automática», «Última correcta», «Último error» y «Servicio de Windows».
- H-7 / E-12: ningún texto devuelto lleva el id de empresa del portal; la empresa se nombra con su base de Sage 300.

Los cinco requisitos quedan cubiertos en la lógica pura; lo que se ve en pantalla llega con los componentes de 25-10 y 25-11.

## API exportada (para 25-10 y 25-11)

### `public/js/panel/pasos.js` (sin imports)

| Export | Firma | Devuelve |
|--------|-------|----------|
| `NOMBRE_PASO` | objeto congelado | `buildProviders` «Proveedores», `downloadCFDI` «Facturas», `checkPayments` «Complementos», `uploadPayments` «Pagos», `createPurchaseOrders` «OC nuevas», `processOrderChanges` «Cambios en OC», `closePurchaseOrders` «Cierre de OC», `startChildProcess` «Registro en Sage» |
| `PASOS_EMPRESA` | arreglo | las 7 claves por empresa, en el orden de `forResponse` |
| `PASO_IMPORTADOR` | constante | `'startChildProcess'` |
| `nombrePaso` | `(clave)` | nombre visible; la clave tal cual si no está en el catálogo |
| `ultimoPasoAbierto` | `(stepProgress)` | la última entrada sin `finishedAt`, o `null` (nunca lanza; si no es arreglo, `null`) |
| `estaImportando` | `(stepProgress)` | `true` solo si esa entrada es el literal `'startChildProcess'` (D-21) |
| `derivarPasos` | `({ steps, empresas: [{ id, base }], enCurso, motivoRegistro })` | `{ grupos: [{ empresaId, base, segmentos }], importador, segmentos, total, correctos, conError, noCorrio, posicionActual, erroresExtra }` |
| `primerError` | `(derivado)` | el primer segmento con error o el primero de `erroresExtra`; `null` si no hay |
| `masErrores` | `(registro, derivado)` | cuántos errores hay además del primero (el mayor entre `errors.length` y los errores derivados, menos 1) |
| `nombreCon` | `(segmento, varias)` | `'Facturas'`; con varias empresas, `'Facturas (COPDAT)'` |
| `deRegistro` | `(registro, empresas)` | `derivarPasos` de un registro terminado, con `motivoRegistro = errors[0]` |
| `duracionDe` | `(registro)` | `durationMs` si es número; si no, `finishedAt − startedAt` |

Cada segmento: `{ clave, nombre, empresaId, base, estado, inicio, fin, duracionMs, error, posicion }`; `estado` ∈ `'correcto' | 'curso' | 'pendiente' | 'error' | 'nocorrio' | 'sindatos'`; `duracionMs` solo en correcto; `error` solo en error; `posicion` 1-based en el orden plano. `erroresExtra`: entradas con clave fuera del catálogo y con error, `{ clave, nombre, empresaId, base: null, error, posicion: null }`. `total` = 7 × empresas + 1. Sin empresas configuradas, los grupos salen de los `tenant` de los pasos en orden de aparición (con `base` null); sin nada, un grupo. `posicionActual`: la del segmento en curso, si no la del primer pendiente, si no M; `null` si la operación no está en curso o `steps` no es arreglo.

### `public/js/panel/estado.js` (importa de `formatos.js`, `motivos.js`, `historial.js` y `pasos.js`)

| Export | Firma | Devuelve |
|--------|-------|----------|
| `derivarEstadoPagina` | `({ respondio, fallo, es503, mensaje503, operacion, leyendo, lecturaFallo, ultimo, derivado, M, proxima, ahoraMs, ultimoDatoMs })` | `{ id: 'S0'…'S6' o 'S1a', punto: 'gris' \| 'verde' \| 'azul' \| 'rojo', pulso, titulo, metadatos, boton: { etiqueta, deshabilitado, icono: 'play' \| 'spinner' }, ayuda, franja }` |
| `textoResumenPasos` | `({ derivado, enCurso, transcurridoMs, duracionMs, sinEjecuciones, cargando, congeladoMs })` | «Paso 4 de 8 · lleva 1 min 14 s», «8 de 8 correctos · 2 min 18 s», «2 de 8 correctos · 1 con error · 5 no corrieron», «Todavía no hay ejecuciones registradas», «Cargando pasos…», «Datos de las 11:39:02» |
| `textoFranja` | `({ registro, derivado?, varias? })` | `[{ texto, fuerte }]`: A (o A') en negritas, B y C en una sola parte, E si hay más errores y D al final |
| `subtitulo` | `(cronExpression)` | «El proceso corre solo cada N minutos. …» con `*/N * * * *` o `0 */N * * * *`; si no, «… según su programación. …» |
| `textoEmpresa` | `(info: { companies, companyName })` | `{ etiqueta, valor, nombre }` o `null` |

Notas para quien la llama:
- Orden real de evaluación: S0 → S6 → S5 → S3/S2 → S1a → S4 → S1. La UI-SPEC pone S5 y S6 en el mismo escalón y define S5 como «5xx distinto de 503», así que son excluyentes: el panel puede marcar `fallo: true` en cualquier consulta fallida y `es503` decide S6 (prueba «S6: 503 con y sin mensaje»).
- `M` toma `derivado.total` si no llega, y 8 si tampoco hay derivado.
- `franja` solo trae contenido en S4 (la salida de `textoFranja`); en los demás estados es `null`.
- La hora de inicio va en `HH:mm:ss` si es del mismo día de México que `ahoraMs` y en `dd/mm HH:mm:ss` si no.

### `public/js/panel/textos.js` (mismos imports)

| Export | Firma | Devuelve |
|--------|-------|----------|
| `avisoInicio` | `(op8)` | info «Ejecución iniciada» / «Operación 7f3c9a2e. Te aviso aquí cuando termine.» |
| `avisoClic` | `(status, cuerpo)` | 409 y 429 → info; 401 → error con «Recarga la página e inténtalo de nuevo.»; 503 → error con `cuerpo.errors[0]` si es texto o el texto por omisión; 0, 500 y demás → error «No hubo respuesta del servidor. …» |
| `avisoFin` | `({ registro, source, op8, derivado?, varias? })` | aviso o `null` según la tabla de D-05 (ver Logros) |
| `textoDetalleFila` | `(compacto, { varias, enCurso })` | «—», «Facturas: el portal no respondió en 30 s · y 2 más», «No corrió ningún paso: Licencia inactiva» o, en la fila en curso, «Paso 4 de 8: Pagos» |
| `lineaDetalle` | `(registro)` | «Operación ‹id completo› · Automática · 27/10/2026 11:30:12 a 11:32:30 · duró 2 min 18 s» |
| `etiquetaDespliegue` | `(compacto, ahoraMs)` | «Pasos de la ejecución de las 11:30:12» o «… del 26/10 a las 23:30:00» |
| `textoProxima` | `(proximaIso, ahoraMs)` | «11:45:00 · en 6 min», «11:45:00 · ahora», «No programada» |
| `textoUltimaCorrecta` | `(compacto, ahoraMs)` | «11:30:12 · 2 min 18 s», «26/10 23:30:00 · …», «Sin ejecuciones correctas en los últimos 7 días» |
| `textoUltimoError` | `(compacto, ahoraMs, varias)` | «11:45:02 · Facturas: sin respuesta del portal», «11:45:02 · tiempo máximo agotado», «Sin errores en los últimos 7 días» |
| `textoServicio` | `(salud: { uptime, timestamp })` | «En ejecución · desde 27/10 11:00» (timestamp − uptime) o «Sin respuesta» |

Cada aviso es `{ tipo: 'info' | 'exito' | 'error', titulo, cuerpo }`. Ojo en `textoDetalleFila`: la opción `enCurso` recibe el resultado de `derivarPasos` de la operación en curso, no un booleano (de ahí salen `posicionActual`, `total` y el nombre del paso). Los textos del servidor se devuelven como cadenas; los componentes los pintan como nodos de texto (D-02).

## Casos probados

| Caso | Qué prueba | Resultado |
|------|------------|-----------|
| catálogo | 7 pasos en el orden de `forResponse` y el importador al final | ✓ |
| P-01 (REQ-2) | 1 correcto, 1 con error, 5 «No corrió» y el importador correcto; 2 de 8 | ✓ |
| P-02 | en curso con 3 terminados y el 4.º abierto; posicionActual 4 | ✓ |
| P-03 | los 7 terminados y el importador abierto; estaImportando true; posicionActual 8 | ✓ |
| P-04 | paso sin `finishedAt` en un registro terminado → error con el motivo del registro | ✓ |
| P-05 | 2 empresas → 15 segmentos; el error de la primera no afecta a la segunda | ✓ |
| P-06 | sin empresas: grupos por los tenants de los pasos; sin nada, 8 | ✓ |
| P-07 | `steps` null o undefined → 8 «Sin datos» y posicionActual null | ✓ |
| P-08 | clave fuera de la lista con error → `erroresExtra` | ✓ |
| P-09 | dos entradas de la misma clave y empresa → cuenta la última | ✓ |
| P-10 | `estaImportando` y `ultimoPasoAbierto` nunca lanzan | ✓ |
| P-11 | forma de cada segmento | ✓ |
| apoyo | `primerError` y `masErrores` | ✓ |
| E-01 | S0, S5 (aunque haya operación), S6 con y sin mensaje, S2/S3, S1a, S4, S1; M desde el derivado | ✓ |
| E-02 | metadatos de una del botón en curso y de una automática con error | ✓ |
| E-03 | las seis situaciones del resumen de pasos | ✓ |
| E-04 | la franja del ejemplo del diseño, parte por parte | ✓ |
| E-05 | un solo paso sin correr, sin B, registro en Sage con error o sin correr, error en el propio registro, A', E con más errores, varias empresas, paso abierto cortado por tiempo, `deRegistro` y recorte a 200 | ✓ |
| E-06 | avisos del clic (409, 429, 401, 503 con y sin mensaje, y 0, 500 y 502) | ✓ |
| E-07 | avisos de fin (D-05), incluido el registro ilegible | ✓ |
| E-08 | columna Detalle | ✓ |
| E-09 | línea de datos y etiqueta del despliegue | ✓ |
| E-10 | los cuatro mosaicos | ✓ |
| E-11 | `subtitulo` y `textoEmpresa` | ✓ |
| E-12 | el id de empresa no aparece en ningún texto | ✓ |

Corrida de la continuación (10:38:40 CST, `npx jest tests/panel/estado-textos.test.js tests/panel/pasos.test.js tests/panel/motivos-historial.test.js tests/panel/formatos-rangos.test.js --verbose`): 4 suites y 72 de 72 en verde. Con la suite de integridad de la librería de 25-04, `tests/panel` da 75 de 75 (dato del ejecutor anterior).

Otros criterios, repetidos en la continuación (10:43:19 CST, solo lectura): `pasos.js` sin `import` ni `export … from` (cuenta 0); el grep de `innerHTML`, `document.`, `window.` y `from 'preact'` sobre las líneas que no son comentario no imprime nada; `node --input-type=module --check` pasa en los tres módulos; los tres artefactos (`export function derivarPasos(`, `derivarEstadoPagina(`, `avisoFin(`) y los dos enlaces (`from './pasos.js'` en `estado.js`, `from './motivos.js'` en `textos.js`) están; ningún `setTimeout`, `setInterval` ni `import.meta`.

## Peso

| Archivo | Bytes |
|---------|-------|
| `public/js/panel/pasos.js` | 3,766 |
| `public/js/panel/estado.js` | 5,729 |
| `public/js/panel/textos.js` | 4,174 |
| **Los tres de este plan** | **13,669** (objetivo 10,000 no alcanzado; tope original 11,000; tope reasignado 14,000, quedan 331) |
| **Los 7 módulos puros** (con los 8,740 de 25-05) | **22,409** (tope original 20,000; tope reasignado 22,500, quedan 91) |

Con los topes nuevos (10:33:15 CST): `test "$(cat public/js/panel/pasos.js public/js/panel/estado.js public/js/panel/textos.js | wc -c)" -le 14000 && test "$(cat …los 7 módulos… | wc -c)" -le 22500 && echo DENTRO-DEL-TOPE` → `DENTRO-DEL-TOPE`.

Comando de peso de la fase (10:33:15 CST, salida 0):

```
19174 public/ejecucion.html
2398 public/js/panel/formatos.js
1387 public/js/panel/rangos.js
1852 public/js/panel/motivos.js
3103 public/js/panel/historial.js
3766 public/js/panel/pasos.js
5729 public/js/panel/estado.js
4174 public/js/panel/textos.js
11693 public/js/vendor/preact.module.js
3647 public/js/vendor/hooks.module.js
1207 public/js/vendor/htm.module.js
HTML 19174 CSS 0 JS-PROPIO 22409 LIBRERIA 16547 TOTAL 58130 (menos de 80000)
```

El HTML que mide es la página vieja (con Bootstrap) que 25-09 reescribe como cascarón de ≤ 1,500 bytes.

## Checkpoint de decisión y reasignación del presupuesto

**Qué pasó.** El criterio «Topes duros» de la Tarea 2 no se cumplía: 13,669 bytes contra el tope de 11,000 para los tres archivos, y 22,409 contra 20,000 para los 7 módulos puros. El ejecutor anterior aplicó el orden de recorte de la regla 8 (quitó todos los comentarios, pasó los textos repetidos a constantes y compactó el código: de 15,132 a 13,669 bytes); lo que quedaba eran textos de la UI-SPEC y nombres del contrato, que la regla prohíbe recortar. Como la regla 8 manda detenerse y reportar, se detuvo en un checkpoint de decisión.

**Respuesta de Yahir, textual:** «Reasignar y permitir 90 KB (Recomendado)».

**Texto de esa opción tal como se le mostró:** "Subo el tope de 25-08 a 14,000 y bajo el del HTML de 25-09 de 4,000 a 3,000 (le sobra); la suma de topes queda en 79,547, bajo 80 KB. Si 25-10/25-11 no caben sin quitar funciones, subo el límite del SPEC a 90 KB sin detenerme y lo anoto. La página de hoy pesa ~450 KB con Bootstrap y Font Awesome por CDN."

**Ajuste del orquestador (misma intención, más margen para los planes visuales).** La línea 141 de 25-09-PLAN.md fija el contenido exacto del cascarón (doctype, `lang`, charset, viewport, título, la hoja de estilos, el import map, el script de módulo, el `</head>` literal, `#app` con «Cargando el panel…» y `noscript`; «Nada más»). Una copia de prueba con ese contenido y sangría de 4 espacios pesa 634 bytes. Por eso el tope del HTML queda en 1,500 y no en 3,000, y los bytes liberados van a los topes de JS de interfaz de 25-10 y 25-11, que son los que más probablemente se pasen. Frente a la opción literal (79,547), el HTML cede 1,500 bytes más y el JS de interfaz gana 1,900: 1,000 en 25-10 (11,500 → 12,500) y 900 en el incremento de 25-11 (8,000 → 8,900), con 400 de la holgura que quedaba bajo 80,000.

**Presupuesto vigente** (copiado en 25-09, 25-10, 25-11 y 25-12; commit `615dfda`):

| Plan | Archivos | Objetivo | Tope duro |
|------|----------|----------|-----------|
| 25-04 | librería (los 3 `.module.js`) | 16,547 | 16,547 exactos |
| 25-05 | `formatos.js` + `rangos.js` + `motivos.js` + `historial.js` | 8,000 | 9,000 |
| 25-08 | `pasos.js` + `estado.js` + `textos.js` | 10,000 | 14,000, y los 7 módulos puros ≤ 22,500 |
| 25-09 | `ejecucion.html` · `panel.css` · `vista.js` + `iconos.js` + `api.js` | 1,000 · 14,000 · 3,500 | 1,500 · 14,000 · 4,000 |
| 25-10 | `componentes.js` + `app.js` | 10,000 | 12,500; JS propio ≤ 39,000; `panel.css` ≤ 14,000 |
| 25-11 | `historial-ui.js` + `resumen-ui.js` + lo que crece `app.js` | 6,500 | JS propio ≤ 47,900; `panel.css` ≤ 14,000; `ejecucion.html` ≤ 1,500 |
| Página | todo lo anterior | 69,547 | 79,947 (menos de 80,000) |

Cuentas de los topes: JS propio ≤ 22,500 al cerrar 25-08 → + 4,000 = 26,500 al cerrar 25-09 → + 12,500 = 39,000 al cerrar 25-10 → + 8,900 = 47,900 al cerrar 25-11; página = 16,547 + 1,500 + 14,000 + 47,900 = 79,947 (53 bytes bajo 80,000). Al cerrar 25-09 la página sigue sin poder pasar de 58,547 (16,547 + 22,500 + 1,500 + 14,000 + 4,000), como ya decía ese plan; al cerrar 25-10, de 71,047.

**Qué cambió en los documentos** (`615dfda`):
- 25-09: la verdad del frontmatter, la regla 8, la acción y el criterio del cascarón pasan de 4,000 a 1,500; tabla, cuentas y línea fechada. Su regla 8 sigue con «detenerse y reportar».
- 25-10 y 25-11: topes (12,500 y 39,000; 47,900 y 1,500), tabla, cuentas, línea fechada y, en el criterio de 25-10, el tope de la página en ese punto (70,047 → 71,047). Su regla 8 dice ahora que el límite «solo se mueve por la autorización de abajo» y lleva debajo la autorización de 90 KB; el párrafo del presupuesto dice lo mismo, remitiendo a la regla 8.
- 25-12: tabla, cuentas, línea fechada y la cifra de la página.
- 25-UI-SPEC.md, restricción 5: una línea fechada bajo su tabla que remite a los planes; la tabla de la UI-SPEC no cambia.
- El límite de 80 KB del SPEC y de la UI-SPEC no se tocó: la autorización de 90 KB no se ha usado.
- 25-08-PLAN.md queda como registro histórico, con sus topes de 11,000 y 20,000.

## Commits de las tareas

1. **Tarea 1: pasos.js, segmentos de la barra**: `24d9d1a` (test, RED), `017735d` (feat, GREEN)
2. **Tarea 2: estado.js y textos.js**: `83bebcb` (test, RED), `48f048d` (feat, GREEN; también compacta `pasos.js` para el tope)
3. **Reasignación del presupuesto** (continuación): `615dfda` (docs)

Los cuatro commits de código no llevan `Co-Authored-By` ni trailer de Notion (verificado con `git log`).

## Línea base de pruebas

- **Antes del primer cambio, 2026-10-28 10:17:10 CST** (ejecutor anterior): el comando de comparación imprimió una línea de más, `api/po-routes.test.js :: PO Routes - Validation Errors GET /api/pos/address-diagnostic without poNumber returns 400`. No es la cláusula estrecha de la regla 4 (esa es la de `schedule-trigger-import`), pero el plan todavía no había cambiado nada. Re-corridas: `npx jest tests/api/po-routes.test.js` sola (10:17:23) → 50 de 50 en verde; el comando de comparación completo otra vez (10:17:29) → `MISMO-CONJUNTO`. Como la regla 4 no prevé re-corridas fuera de la cláusula estrecha y pide reportar cualquier otra diferencia, **se reporta a Yahir como inestabilidad previa al plan**: la prueba falló una vez con toda la suite corriendo y pasó sola. Es el mismo patrón que 25-05 vio con `operations-routes`.
- **Al cerrar la Tarea 2, 10:27:58 CST** (ejecutor anterior, con el código final): `MISMO-CONJUNTO` a la primera.
- **Continuación:** no se volvió a correr la suite completa porque el código no cambió (instrucción del orquestador). `git status` no mostró cambios en `public/` ni en `tests/` a las 10:33:15, 10:38:40 ni 10:43:19, y no apareció el CSV de `PaymentReconciliation` que la regla 4 manda borrar.

## Decisiones

- **posicionActual (ejecutor):** vale M cuando la operación sigue en curso pero ya no hay paso abierto ni pendiente (por ejemplo, entre el último `finishedAt` y la liberación del candado); antes de que empiece nada sigue siendo 1, como pide la regla.
- **A' (del plan):** con un registro que falló sin pasos, la franja omite B y C, porque A' ya dijo que no corrió nada; E cuenta los demás `errors`.
- **S6 antes que S5:** ver la nota de `derivarEstadoPagina`; coincide con la definición de S5 de la UI-SPEC y lo fija la prueba de S6.
- **Ayudantes compartidos en `pasos.js`:** `primerError`, `masErrores`, `nombreCon`, `deRegistro` y `duracionDe` los usan `estado.js` y `textos.js`, en vez de repetir la lógica en cada uno.
- **Presupuesto:** reasignado por Yahir (sección anterior).

## Desviaciones del plan

### Problemas corregidos sobre la marcha

**1. [Regla 4 - Decisión → checkpoint] Los tres módulos pasaban de los topes de peso**
- **Encontrado en:** Tarea 2, criterio «Topes duros»
- **Problema:** 13,669 contra 11,000, y 22,409 contra 20,000 para los 7 módulos puros, ya aplicado el orden de recorte.
- **Solución:** checkpoint de decisión; Yahir eligió «Reasignar y permitir 90 KB (Recomendado)» y el presupuesto se reasignó en los planes que siguen.
- **Archivos:** 25-09, 25-10, 25-11 y 25-12 PLAN.md, y 25-UI-SPEC.md.
- **Commit:** `615dfda`.

**2. [Regla 3 - Bloqueante, orden de recorte de la regla 8] Compactación de los tres módulos**
- **Encontrado en:** Tarea 2
- **Problema:** la primera versión de los tres archivos sumaba 15,132 bytes.
- **Solución:** sin comentarios, textos repetidos en constantes, ayudantes compartidos y `pasos.js` compactado; ninguna función, estado ni texto de la UI-SPEC cambió y las suites siguieron en verde. Resultado: 13,669.
- **Commit:** `48f048d` (por eso ese commit de la Tarea 2 toca también `pasos.js`, de la Tarea 1).

**3. [Documentación] Precisiones al aplicar la decisión**
- El orquestador listó las cifras a cambiar; además apareció el tope de la página al cerrar 25-10 (70,047, criterio de su Tarea 3), que pasó a 71,047.
- En el texto de la autorización, «(en ambos lugares del comando)» quedó como «sus cuatro apariciones: las dos comparaciones `T<80000` y los dos textos de la salida», porque el comando tiene cuatro `80000`; y se agregó «junto con cada mención del límite de 80,000», para que un ejecutor que use la autorización no deje textos diciendo 80,000 junto a un comando con 90000. El sentido no cambia.
- En 25-10 y 25-11 también se ajustó la frase de la regla 8 «el límite del SPEC no se mueve: si con eso no alcanza, detenerse y reportar a Yahir» («solo se mueve por la autorización de abajo: si con eso no alcanza, se aplica esa autorización») y la de su párrafo de presupuesto, que contradecían la autorización. En 25-09 y 25-12 quedan igual.

**Total:** 1 decisión de Yahir, 1 corrección automática y 3 precisiones de documentación. Sin cambio de alcance: ninguna función, estado ni texto del SPEC o de la UI-SPEC se quitó.

## Chequeos manuales de la sesión

Con los hooks apagados (`SAGECONNECT_HOOKS_BYPASS=1`, con el OK de Yahir), antes de cada commit de la continuación se revisaron el diff preparado, los nombres de archivo y el mensaje del commit con el grep de HANDOFF §1, los cuatro patrones del arreglo `PATTERNS` del hook de redacción y los términos de HANDOFF §2 (el hook no los trae todos), leídos de los propios archivos al momento y sin escribirlos: `REDACCION-OK` en `615dfda` y en los commits de documentación. El mismo chequeo sobre el diff y los mensajes de los cuatro commits de código (`dc1914c..48f048d`) dio `REDACCION-OK-CODIGO`. Antes de cada commit se comprobó que la rama fuera `feat/panel-ejecucion` y que la carpeta no se hubiera movido. Sin `git stash`, `reset`, `push` ni dependencias nuevas; `jest.config.js` y `babel.config.js` sin cambios. Los dos archivos sin seguimiento que ya estaban (`.gitkeep` de la fase y `node_modules`) no se tocaron.

## Amenazas

- T-25-33: los módulos devuelven cadenas y no tocan el DOM (grep del criterio vacío); los componentes las pintarán como texto (D-02).
- T-25-34: E-12 comprueba que ningún texto lleva el id de empresa del portal.
- T-25-35: `estaImportando` compara contra el literal `'startChildProcess'` y nunca interpola el nombre que llega del API (P-10).

No hay superficie nueva fuera del modelo de amenazas: sin red, sin archivos, sin DOM.

## Próximos pasos

- 25-09: el cascarón cabe en 1,500 bytes (su contenido fijado pesa unos 634); con él, el HTML del comando de peso baja de 19,174 a menos de 1,500.
- 25-10 y 25-11 importan estas funciones; ojo con `textoDetalleFila(…, { enCurso })`, que recibe el derivado y no un booleano, y con el orden S6 antes que S5.
- 25-10 y 25-11 tienen en su regla 8 la autorización de subir a 90 KB sin detenerse; si se usa, queda como desviación en su SUMMARY y 25-12 revisa la página contra el límite que quede.
- Los REQ-25-xx viven solo en `25-SPEC.md` (REQUIREMENTS.md no los tiene), así que no se marcaron allí.

---
*Fase: 25-panel-de-ejecucion-con-historial-real-de-corridas*
*Completado: 2026-10-28*

## Self-Check: PASSED

Los 5 archivos creados por el plan, este resumen y los 5 documentos modificados existen; los commits `24d9d1a`, `017735d`, `83bebcb`, `48f048d` y `615dfda` están en la rama `feat/panel-ejecucion`.
