---
phase: 25-panel-de-ejecucion-con-historial-real-de-corridas
plan: 09
subsystem: ui
tags: [panel, cascaron, import-map, preact, htm, css, iconos-svg, fetch, presupuesto-de-peso, jest]

requires:
  - phase: 25-04
    provides: "librería copiada en public/js/vendor/ (preact, hooks y htm .module.js) servida por el montaje /js"
  - phase: 25-08
    provides: "presupuesto de peso reasignado (cascarón ≤ 1,500) y los 7 módulos puros, que este plan no toca"
provides:
  - "public/ejecucion.html: cascarón de 634 bytes con import map, hoja del panel, módulo de entrada, </head> literal, #app y noscript"
  - "public/js/panel/vista.js: html (htm ligado a h), render y hooks de Preact (248 bytes)"
  - "public/js/panel/iconos.js: los 11 íconos SVG de la UI-SPEC (1,689 bytes)"
  - "public/js/panel/api.js: resolverLlave, pedir, disparar, pedirCsv y descargar; ninguno rechaza (1,976 bytes)"
  - "public/js/panel/panel.css: tokens «Clara» y estilos de las 107 clases del contrato (12,894 bytes)"
  - "tests/api/panel-assets.test.js: K-01..K-05 (7 casos)"
affects: [25-10, 25-11, 25-12]

tech-stack:
  added: []
  patterns:
    - "vista.js es el único módulo propio que usa los nombres del import map; los demás importan html y los hooks de ./vista.js"
    - "Los puntos de conexión y de las píldoras los pinta el CSS con ::before; el componente solo pone la clase, el modificador y el texto"
    - "Los estados de los controles se leen de atributos ARIA (aria-disabled, aria-pressed, aria-current), no de clases extra"

key-files:
  created:
    - public/js/panel/vista.js
    - public/js/panel/iconos.js
    - public/js/panel/api.js
    - public/js/panel/panel.css
    - tests/api/panel-assets.test.js
  modified:
    - public/ejecucion.html

key-decisions:
  - "25-09: sc-estado__titulo es el bloque del título (h2 + p.sc-meta), no el h2; el h2 se estiliza con .sc-estado h2"
  - "25-09: con varias empresas la rejilla de cada grupo usa auto-fill (columnas iguales entre grupos y «Al final» de una columna); con una empresa queda el auto-fit de la UI-SPEC"
  - "25-09: la zona de avisos lleva pointer-events none y cada aviso lo reactiva, para que la zona vacía no tape clics"
  - "25-09: el pie va después de main y se alinea con su columna con width calc(100% - 48px) y máximo 1,232, sin salir de la escala de espaciado"
  - "25-09: api.js no manda Accept ni Content-Type (el servidor no los consulta); solo x-api-key cuando hay llave"
  - "25-09: recorte de la regla 8 en panel.css: sin comentarios y con declaraciones agrupadas (15,759 → 12,894); tokens, foco y movimiento reducido conservan su escritura literal"

patterns-established:
  - "Contrato DOM ↔ CSS documentado por clase en el SUMMARY: qué elemento lleva cada clase y qué pinta el CSS por su cuenta"
  - "Chequeo de redacción leído de HANDOFF.md y del hook al momento, con control positivo, sin escribir los términos"

requirements-completed: [REQ-25-07, REQ-25-08, REQ-25-12]

duration: 30min
completed: 2026-10-28
---

# Fase 25 Plan 09: cascarón, estilos «Clara», íconos y cliente HTTP del panel — Resumen

**`/ejecucion.html` deja Bootstrap, Font Awesome y `shared.js` y pasa a ser un cascarón de 634 bytes que carga Preact y htm por import map. Debajo quedan la hoja «Clara» completa para las 107 clases del contrato (12,894 bytes), los 11 íconos SVG, `vista.js` y un cliente HTTP que lee la llave inyectada y nunca rechaza. La página pesa 56,397 bytes en este punto.**

## Rendimiento

- **Duración:** ~30 min (10:50-11:20, hora del centro de México).
- **Inicio:** 2026-10-28T16:50:10Z
- **Fin:** 2026-10-28T17:20Z
- **Tareas:** 2 de 2
- **Archivos:** 5 creados y 1 reescrito.

## Logros

- D-03: el cascarón ya no carga Bootstrap, Font Awesome ni `public/js/shared.js`, y conserva un solo `</head>` literal donde `serveHtmlWithKey()` inyecta `<meta name="x-app-key">` (K-03, K-05).
- D-01 / UI-SPEC restricción 4: el import map resuelve `preact`, `preact/hooks` y `htm` a `/js/vendor/` antes del primer módulo; `hooks.module.js` pide `"preact"` y cae en la misma URL que `vista.js`, así que hay una sola instancia de Preact.
- UI-SPEC restricción 1: cada archivo de `public/js/panel/` sale por el montaje `/js` con su MIME (K-02 los lee con `readdirSync`, así que los de 25-10 y 25-11 entran solos). No se agregaron montajes.
- D-03 / A-22: `api.js` replica `resolveApiKey()` (primero el meta, después `localStorage`) y devuelve `{ ok, status, cuerpo, hora }` sin lanzar, con el código HTTP tal cual para que 25-10 distinga 200, 409, 429, 401, 503 y la red caída (status 0).
- UI-SPEC: tokens `--sc-*`, 4 tamaños y 2 pesos, retícula de 4 px con la excepción de 12, foco de 2 px `#2563EB` con `:focus-visible`, movimiento reducido con la lista cerrada y los tres anchos de Responsive.
- D-02: íconos SVG en línea con `aria-hidden="true"` y `focusable="false"`; ningún archivo propio usa `innerHTML` ni `dangerouslySetInnerHTML`, y ninguno lleva `http`.

REQ-25-07, REQ-25-08 y REQ-25-12 quedan cubiertos del lado de los estilos: los estados S0-S6 del botón y del punto, los seis estados de segmento y los avisos. Lo que se ve en pantalla llega con los componentes de 25-10 y 25-11.

## API para 25-10 y 25-11

### `public/js/panel/vista.js`

`export const html = htm.bind(h)` y reexporta `h`, `render`, `useState`, `useEffect`, `useRef`, `useMemo`, `useCallback`. Es el único módulo propio que usa los nombres del import map: los demás importan de `./vista.js`. El comentario que lo decía se quitó por el recorte de la regla 8, y queda anotado aquí.

### `public/js/panel/iconos.js` (importa `html` de `./vista.js`)

| Export | Tamaño | Notas |
|--------|--------|-------|
| `IconoMarca` | 20 | Flechas de sincronizar; el blanco lo pone `.sc-marca__mosaico` |
| `IconoServidor` | 16 | |
| `IconoPlay` | 16 | Con relleno (`fill="currentColor"`, `stroke="none"`) |
| `IconoSpinner` | 16 | Lleva la clase `sc-gira` (gira 1 s) |
| `IconoAdvertencia` | 20 | El rojo `#B91C1C` lo pone `.sc-franja svg` |
| `IconoDescarga` | 16 | |
| `IconoChevron({ dir, abierto })` | 16 | `dir: 'izquierda'` apunta a la izquierda; cualquier otro valor, a la derecha. Siempre lleva `sc-chevron`; con `abierto: true` agrega `sc-chevron--abierto` (gira 90°, sin transición) |
| `IconoInfo`, `IconoExito`, `IconoError` | 20 | El color lo pone el tipo de aviso (ver contrato) |
| `IconoCerrar` | 16 | |

Todos: `viewBox="0 0 24 24"`, `fill="none"`, `stroke="currentColor"`, `stroke-width="2"`, extremos y uniones redondeados, `aria-hidden="true"`, `focusable="false"`, sin `xmlns` (Preact crea los `<svg>` con su espacio de nombres). Sirven como llamada (`${IconoPlay()}`) o como componente (`<${IconoChevron} dir="izquierda" />`). Trazos de `25-DESIGN-panel.dc.html`; chevron y equis, que el lienzo dibuja con caracteres, son trazos nuevos con el mismo estilo.

### `public/js/panel/api.js` (sin imports, sin estado de módulo, sin temporizadores)

| Export | Firma | Devuelve |
|--------|-------|----------|
| `resolverLlave` | `()` | contenido de `<meta name="x-app-key">`; si falta o está vacío, `localStorage.getItem('sageconnect_api_key')`; si `localStorage` lanza, `null` |
| `pedir` | `(url, { method = 'GET' } = {})` | `{ ok, status, cuerpo, hora }`. `cuerpo`: el JSON o `null` si no es JSON (incluido 204). `hora`: `cuerpo.meta.timestamp` tal como llega (texto ISO) solo en 2xx que lo traigan; en 429, 503 y demás, `null`. Red caída: `{ ok: false, status: 0, cuerpo: null, hora: null }`. Manda `x-api-key` solo si hay llave |
| `disparar` | `()` | `pedir('/api/schedule/background-cycle/trigger', { method: 'POST' })` |
| `pedirCsv` | `(params)` | `GET /api/schedule/history/export?{params}`, con `params` como `URLSearchParams` (la salida de `paramsRango`) o como objeto. Bien: `{ ok: true, status, blob, nombre, mensaje: null }`, con `nombre` tomado de `filename="…"` de `Content-Disposition` o `'historial-ejecuciones.csv'`. Mal: `{ ok: false, status, blob: null, nombre: null, mensaje }`, con `mensaje` = `errors[0]` solo si es texto. Red caída: status 0 |
| `descargar` | `(blob, nombre)` | crea un `<a>` con `document.createElement`, `href = URL.createObjectURL(blob)`, `download = nombre`, `click()` y `URL.revokeObjectURL` en seguida (sin temporizador) |

La ruta del CSV la crea 25-07 (todavía sin ejecutar). Hasta entonces `pedirCsv` devuelve `ok: false` con el 404 del servidor, sin lanzar.

## Contrato de clases: qué espera la hoja del DOM

La hoja tiene selector para las 107 clases del contrato y para ninguna otra. No hay clases nuevas. Lo que sigue son las suposiciones de estructura que 25-10 y 25-11 deben respetar:

- **Barra superior:** `header.sc-barra` > `a.sc-marca` (con `span.sc-marca__mosaico` + `IconoMarca` + texto), `nav.sc-nav` > `a.sc-nav__enlace[aria-current="page"]` (el activo se pinta por el atributo), `div.sc-barra__derecha` > `span.sc-entorno.sc-entorno--prod|--pruebas` (con su `span.sc-oculto`), `span.sc-servidor`, `span.sc-conexion.sc-conexion--espera|--ok|--mal` y `time.sc-reloj`. **El punto de la conexión lo dibuja el CSS (`::before`)**: no hace falta otro elemento.
- **Encabezado:** `div.sc-encabezado` > (bloque con `h1` + `p.sc-subtitulo`) y `p.sc-empresa` con la base en `<b>`.
- **Tarjeta de estado:** `section.sc-tarjeta` > `div.sc-estado` > [`div.sc-estado__titulo` > `h2` (con `span.sc-punto.sc-punto--{gris|verde|azul|rojo}` y, si pulsa, `sc-pulso`) + `p.sc-meta` (el número en `span.sc-mono`)] y [`div.sc-boton-caja` > `button.sc-boton` + `p.sc-ayuda`]. **`sc-estado__titulo` es el bloque, no el `h2`.** Sin modificador, `sc-punto` sale transparente: siempre lleva uno.
- **Botón:** `sc-boton--curso` va junto con `aria-disabled="true"`. Los dos selectores pintan lo mismo y ganan al hover.
- **Franja:** `div.sc-franja` > `IconoAdvertencia` + texto; la primera frase en `<b>`.
- **Pasos:** `div.sc-pasos` > `div.sc-pasos__cabecera` (`h3` + `span.sc-pasos__resumen`) y la barra. Con una empresa: `div.sc-pasos__lista[role=list]` > `div.sc-seg.sc-seg--{estado}` > `div.sc-seg__barra`, `span.sc-seg__nombre` (con su `span.sc-oculto` «Paso n de M: ») y `span.sc-seg__sub`. Con varias: `div.sc-pasos__grupo[role=group]` > `div.sc-pasos__grupo-titulo` + su propia `div.sc-pasos__lista`, y entre grupos seguidos quedan 16 px. `sc-congelado` va en cualquier ancestro de los segmentos.
- **Mosaicos:** `div.sc-mosaicos` > `div.sc-mosaico` > `.sc-mosaico__etiqueta` + `.sc-mosaico__valor` (los dos son bloque aunque sean `span`). El punto del servicio es un `span.sc-punto.sc-punto--verde|--rojo` **dentro** de `.sc-mosaico__valor`: ahí mide 8 px.
- **Resumen de hoy:** `section.sc-resumen` (con su `h2.sc-oculto`) > `div.sc-resumen__mosaico` > etiqueta sin clase (hereda Label 12 en tinta secundaria) + `.sc-cifra` con `sc-cifra--ok` o `sc-cifra--error`.
- **Historial:** `section.sc-historial` > `div.sc-historial__cabecera` (`h2` + `div.sc-controles` > `div.sc-chips[role=group]` > `button.sc-chip[aria-pressed]`, `label.sc-dia` > `select.sc-select`, y `button.sc-boton2` para Exportar CSV). El chip activo se pinta por `aria-pressed="true"`. Después, `div.sc-tabla-caja` > `table.sc-tabla`, y al final `div.sc-tabla-pie` (texto del rango + `nav.sc-paginacion`).
- **Filas:** `tr.sc-fila` (y `sc-fila--abierta`); la fila en curso, `tr.sc-fila.sc-fila--curso` (sin puntero ni hover). **La celda Detalle es la última del `tr`**: `.sc-fila td:last-child` la recorta a 320 px con elipsis, porque el contrato no le da clase. En la celda Inicio, `button.sc-despliegue` + `IconoChevron({ abierto })`. Píldora: `span.sc-pildora.sc-pildora--ok|--error|--curso`; **su punto también lo dibuja el CSS**.
- **Detalle:** `sc-detalle` va en el **`<td colspan="7">`**, no en el `tr`. Sus hijos directos quedan a 12 px; `sc-detalle__original` (mono 12) queda a 4 px del error, dentro de `.sc-detalle__error` o justo después.
- **Estados del cuerpo:** `sc-vacio` va en el `<td colspan="7">` de vacío, carga inicial y falla; el encabezado del vacío en `<b>` o `<strong>` (bloque, tinta principal). `sc-recargando` puede ir en `table`, `tbody` o `tr`: atenúa las celdas `td` y deja el encabezado igual.
- **Paginación:** `button.sc-pag` (la actual con `sc-pag--actual` y `aria-current="page"`; los extremos con `aria-disabled="true"`) y `span.sc-pag__puntos[aria-hidden]`. `sc-paginacion` devuelve Body 14 dentro del pie de tabla, que es Label 12.
- **Pie:** `footer.sc-pie` hermano **después** de `main.sc-main`: `.sc-main ~ .sc-pie` lo alinea con la columna de `main` (en pantallas angostas también). Si quedara dentro de `main`, solo aplica su `padding: 0 4px`.
- **Avisos:** `div.sc-avisos` > dos `div.sc-avisos__lista` (los `aria-live`) > `div.sc-aviso.sc-aviso--info|--exito|--error` > `div.sc-aviso__cuerpo` > [ícono **hijo directo** del cuerpo, que toma su color del tipo] + `div.sc-aviso__texto` (`.sc-aviso__titulo` + cuerpo sin clase) + `button.sc-aviso__cerrar` (`IconoCerrar`); después, en info y éxito, `div.sc-aviso__cuenta` > `div.sc-aviso__relleno`. **La animación `cuenta` corre en el relleno** y su `animationend` sube hasta la franja, donde lo escucha 25-10 (comprobando `animationName === 'cuenta'`). La zona lleva `pointer-events: none` y cada aviso lo reactiva.
- **Globales:** `svg { flex: none }`, `button, select { font: inherit }`, `[aria-disabled="true"] { cursor: not-allowed }`, `.sc-oculto` (visualmente oculto, accesible) y `.sc-mono`.

## Casos de la prueba

| Caso | Qué prueba | Resultado |
|------|------------|-----------|
| K-01 | `/js/vendor/{preact,hooks,htm}.module.js` → 200 con `javascript` (3 casos) | ✓ |
| K-02 | cada archivo no oculto de `public/js/panel/` → 200; `.css` con `text/css`, el resto con `javascript`; exige que estén `panel.css`, `vista.js`, `iconos.js` y `api.js` | ✓ |
| K-03 | `/ejecucion.html` → 200 con `lang="es"`, import map, hoja, `app.js`, los dos textos, el meta con la llave del mock; el JSON del import map mapea exactamente los tres nombres; import map antes del primer módulo y meta antes de `</head>` | ✓ |
| K-04 | el HTML servido no contiene `bootstrap`, `font-awesome`, `fontawesome`, `shared.js`, `http://`, `https://` ni `innerhtml` (sin distinguir mayúsculas) | ✓ |
| K-05 | el cascarón en disco tiene exactamente un `</head>` | ✓ |

RED (10:51:55 CST): K-02, K-03 y K-04 en rojo. K-01 y K-05 ya pasaban porque protegen lo que existía: la librería de 25-04 y el `</head>` de la página vieja. Cierre (11:14:18 CST, `npx jest tests/api/panel-assets.test.js tests/api/html-key-injection.test.js --verbose`): 2 suites, 12 de 12 en verde. El bucle de `node --input-type=module --check` sobre los tres módulos no imprimió nada.

Pruebas desechables en el scratchpad de la sesión, fuera del repo, sobre los archivos finales:
- `api.js` con `fetch`, `document` y `localStorage` simulados: 21 casos en verde. Cubren la llave (meta, meta vacío, `localStorage`, `localStorage` que lanza), la hora solo en 2xx (y no en 429 ni 503), cuerpos que no son JSON, 204, JSON `null` o primitivo, red caída, el POST del disparo, el nombre y el mensaje del CSV, y la revocación de la misma URL en `descargar`.
- `iconos.js` armado con la htm copiada y un `h` que devuelve objetos: los 11 íconos con su tamaño, sus atributos y sus hijos; relleno del «play», clase del spinner, dirección y clase del chevron.

## Peso

| Archivo | Bytes | Tope |
|---------|-------|------|
| `public/ejecucion.html` | 634 | 1,500 |
| `public/js/panel/panel.css` | 12,894 | 14,000 |
| `public/js/panel/vista.js` | 248 | |
| `public/js/panel/iconos.js` | 1,689 | |
| `public/js/panel/api.js` | 1,976 | |
| **`vista.js` + `iconos.js` + `api.js`** | **3,913** | 4,000 (objetivo 3,500, no alcanzado) |

Comando de peso de la fase (11:13:46 CST, salida 0):

```
634 public/ejecucion.html
12894 public/js/panel/panel.css
2398 public/js/panel/formatos.js
1387 public/js/panel/rangos.js
1852 public/js/panel/motivos.js
3103 public/js/panel/historial.js
3766 public/js/panel/pasos.js
5729 public/js/panel/estado.js
4174 public/js/panel/textos.js
248 public/js/panel/vista.js
1689 public/js/panel/iconos.js
1976 public/js/panel/api.js
11693 public/js/vendor/preact.module.js
3647 public/js/vendor/hooks.module.js
1207 public/js/vendor/htm.module.js
HTML 634 CSS 12894 JS-PROPIO 26322 LIBRERIA 16547 TOTAL 56397 (menos de 80000)
```

La página queda en 56,397, por debajo del tope de 58,547 para este punto. El JS propio suma 26,322 contra 26,500, y `panel.css` deja 1,106 bytes para las reglas que agreguen 25-10 y 25-11.

## Línea base de pruebas

- **Antes del primer cambio, 10:50:10-10:50:18 CST** (comando de comparación de la regla 4): `MISMO-CONJUNTO`; 6 suites en rojo de 63, 7 pruebas en rojo, 980 en verde, 988 en total.
- **Al cerrar, 11:13:33-11:13:39 CST**, sobre el código final: `MISMO-CONJUNTO`; 6 suites en rojo de 64, 7 en rojo, 987 en verde, 995 en total. La suite nueva y los +7 son K-01..K-05.
- Sin re-corridas: no apareció ninguna de las inestabilidades conocidas. Tras cada corrida de Jest se revisó el CSV de `PaymentReconciliation`, que no apareció.

## Commits de las tareas

1. **Tarea 1: cascarón, `vista.js`, `iconos.js`, `api.js` y prueba de MIME**: `9dfc783` (test, RED) y `f5c1b6a` (feat, GREEN).
2. **Tarea 2: `panel.css`, estilo «Clara» completo**: `a81d882` (feat).

Puerta TDD: el `test(25-09)` va antes del `feat(25-09)` que lo pone en verde. Los tres commits de código no llevan `Co-Authored-By` ni trailer de Notion (verificado con `git log`).

## Archivos

- `public/ejecucion.html`: reescrito como cascarón (de 19,174 a 634 bytes).
- `public/js/panel/vista.js`, `iconos.js`, `api.js`, `panel.css`: nuevos.
- `tests/api/panel-assets.test.js`: nuevo (K-01..K-05).

## Decisiones

- **`color-scheme: light`** vive en `:root`, como en el bloque de tokens de la UI-SPEC; no se repite en `body`.
- **Movimiento reducido:** la lista apaga `.sc-seg--curso .sc-seg__barra`, el selector del plan, porque la animación corre en la barra; el bloque de la UI-SPEC decía `.sc-seg--curso`. El bloque va al final de la hoja para ganarles a las reglas que animan.
- **Rejilla con varias empresas:** `auto-fill` dentro de `.sc-pasos__grupo`. Con `auto-fit`, el grupo «Al final», de un solo segmento, se estiraría a todo el ancho, y las columnas de los grupos de 7 no coincidirían entre sí. Con una empresa sigue el `auto-fit` literal de la UI-SPEC.
- **Pie fuera de `main`:** en el lienzo está dentro, pero 25-11 lo pone después (landmark propio). `.sc-main ~ .sc-pie` lo alinea con la columna de `main` (`width: calc(100% - 48px)`, máximo 1,232, y `calc(100% - 32px)` en angosto). Una primera versión usaba `padding` de 28 y 20 px, que son múltiplos de 4 pero no están en la escala, y se cambió.
- **Avisos y clics:** la zona fija lleva `pointer-events: none` (vacía mide 384 × 8 px y taparía lo que está debajo) y cada aviso lo reactiva.
- **Hover que no pisa estados:** el chip activo, la página actual, los extremos deshabilitados y el botón en curso usan selectores con la misma especificidad que el hover, declarados después de él.
- **Fila en curso:** `tr.sc-fila.sc-fila--curso` queda sin puntero ni fondo al pasar el ratón, porque no se despliega.
- **`api.js`:** no manda `Accept` ni `Content-Type`. La página anterior los mandaba por `apiCall`, pero el servidor no los consulta (no hay `req.accepts` en `src/`). `hora` es el texto de `meta.timestamp` tal cual: el desfase lo calcula 25-10. `mensaje` del CSV solo cuando `errors[0]` es texto, la misma regla que `avisoClic` de 25-08.
- **K-02 y K-03 más estrictos que el plan:** K-02 exige que existan los cuatro archivos de este plan; sin eso, en RED habría pasado sin probar nada. K-03 comprueba además el orden: import map antes del módulo y meta antes de `</head>`.

## Desviaciones del plan

### Problemas corregidos sobre la marcha

**1. [Regla 3 - Bloqueante] `panel.css` nace en la Tarea 1**
- **Encontrado en:** Tarea 1 (GREEN)
- **Problema:** el cascarón enlaza `/js/panel/panel.css` y K-02 exige que salga como `text/css`; sin el archivo, la Tarea 1 no podía cerrar en verde.
- **Solución:** la Tarea 1 lo crea con el bloque de tokens; la Tarea 2 agrega el resto sin tocar ese bloque (comprobado con `diff` contra `f5c1b6a`).
- **Archivos:** `public/js/panel/panel.css`
- **Commit:** `f5c1b6a`

**2. [Regla 8 - Orden de recorte] Los tres módulos pasaban de 4,000**
- **Encontrado en:** Tarea 1
- **Problema:** 4,116 bytes.
- **Solución:** sin el comentario de `vista.js`; en `api.js`, la respuesta del CSV, que se repetía tres veces, pasa a un ayudante, y la lectura de la llave y la llamada a `fetch` quedan en una sola expresión cada una. Resultado: 3,913. Ninguna función ni comportamiento cambió: los 21 casos desechables pasaron sobre la versión final.
- **Commit:** `f5c1b6a`

**3. [Regla 8 - Orden de recorte] `panel.css` pasaba de 14,000**
- **Encontrado en:** Tarea 2
- **Problema:** la primera versión, con un comentario por sección, pesaba 15,759.
- **Solución:** paso 1, sin comentarios (−969 bytes, todavía fuera); paso 2, declaraciones repetidas agrupadas (columnas flex, filas que se envuelven, `inline-flex` centrado) y espacio opcional compactado, una regla por línea. Resultado: 12,894. Ningún valor de la UI-SPEC cambió. El bloque de tokens, la regla de foco y el bloque de movimiento reducido conservan su escritura literal, porque los criterios los buscan así. Lo que decían los comentarios quedó en «Decisiones» y en el contrato de arriba.
- **Commit:** `a81d882`

**Total:** 1 corrección bloqueante y 2 recortes de la regla 8. Sin cambio de alcance, sin decisiones de Yahir pendientes y sin usar autorizaciones de peso.

## Estado intermedio (no es un stub olvidado)

`public/ejecucion.html` carga `/js/panel/app.js`, que crea 25-10. Hasta entonces la página muestra «Cargando el panel…» y el navegador recibe un 404 por ese módulo. La rama no está publicada ni desplegada, así que no afecta a nadie; 25-10 lo cierra.

## Chequeos manuales de la sesión

Con los hooks apagados (`SAGECONNECT_HOOKS_BYPASS=1`, con el OK de Yahir), antes de cada commit un script del scratchpad revisó el diff preparado (incluidas las líneas borradas de la página vieja), los nombres de archivo y el mensaje del commit. Lee al momento la expresión del grep de HANDOFF §1, los cuatro patrones del arreglo `PATTERNS` del hook de redacción y los términos de la regla de HANDOFF §2, sin escribirlos. Antes de usarlo se probó con control positivo contra los propios HANDOFF.md y hook; el cuarto patrón, que no aparece literal en ningún archivo, se probó con una muestra derivada de su regex. Resultado `REDACCION-OK` en `9dfc783`, `f5c1b6a` y `a81d882` (y en el commit de este resumen). Antes de cada commit se comprobó que la rama fuera `feat/panel-ejecucion` y que la carpeta no se hubiera movido.

Los caracteres invisibles se revisaron con Python (categorías Unicode `Cf`, espacios distintos del normal y controles), con control positivo de BOM, espacio de ancho cero y espacio duro: 0 en los seis archivos del plan. Un primer intento con `grep` no detectaba ni los controles y se descartó.

Este plan no tocó `src/`, `public/js/vendor/` ni los 7 módulos puros (`git diff` vacío contra `0b8a504`). No se usó `git stash`, `reset`, `clean` ni `push`, y no hubo dependencias nuevas. Los dos archivos sin seguimiento que ya estaban (el `.gitkeep` de la fase y `node_modules`) no se tocaron.

## Amenazas

- T-25-36: K-04 sobre el HTML servido, y ningún archivo propio del panel contiene `http` (grep vacío). Sin CDN, sin fuentes web, sin `@import` ni `url(` en la hoja.
- T-25-37: grep de `innerHTML` vacío sobre las líneas que no son comentario de todos los archivos del panel. `api.js` devuelve datos y los íconos se arman con htm.
- T-25-38: aceptado; mismo mecanismo de llave que antes.
- T-25-39: `pedir` y `pedirCsv` nunca rechazan (casos de red caída, no JSON y primitivos en la prueba desechable).

Sin superficie nueva fuera del modelo de amenazas.

## Próximos pasos

- 25-10: usar el contrato de arriba tal cual (sobre todo `sc-estado__titulo` como bloque, los puntos por `::before` y la cuenta regresiva en `sc-aviso__relleno`) y crear `app.js`, con lo que la página carga.
- 25-11: la celda Detalle debe ser la última de cada fila, y `sc-detalle` y `sc-vacio` van en el `<td colspan="7">`. `panel.css` tiene 1,106 bytes libres.
- 25-12: la lista real de peticiones de la página (UI-SPEC restricción 6) se comprueba ahí.

---
*Fase: 25-panel-de-ejecucion-con-historial-real-de-corridas*
*Completado: 2026-10-28*

## Self-Check: PASSED

Los 6 archivos del plan y este resumen existen; los commits `9dfc783`, `f5c1b6a` y `a81d882` están en la rama `feat/panel-ejecucion`; los pesos coinciden con la tabla (634 · 12,894 · 3,913).
