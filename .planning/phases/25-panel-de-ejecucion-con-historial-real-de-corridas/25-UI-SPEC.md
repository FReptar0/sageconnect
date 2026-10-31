---
phase: 25
slug: panel-de-ejecucion-con-historial-real-de-corridas
status: approved
shadcn_initialized: false
preset: none
created: 2026-10-27
reviewed_at: 2026-10-28T05:22:02Z
---

# Phase 25 — UI Design Contract

> Contrato visual y de interacción del panel de ejecución (`/ejecucion.html`). Lo genera gsd-ui-researcher, lo verifica gsd-ui-checker y lo consumen gsd-planner, gsd-executor y gsd-ui-auditor. Es prescriptivo: cada valor de aquí es el que se implementa.

---

## Fuentes y precedencia

| Orden | Fuente | Qué aporta |
|-------|--------|------------|
| 1 | `.planning/phases/25-panel-de-ejecucion-con-historial-real-de-corridas/25-SPEC.md` | 12 requisitos bloqueados (REQ-1 … REQ-12) |
| 2 | `.planning/phases/25-panel-de-ejecucion-con-historial-real-de-corridas/25-CONTEXT.md` | Decisiones bloqueadas D-01 … D-23 |
| 3 | Este contrato | Tokens normalizados, estados, textos, interacción, accesibilidad |
| 4 | `.planning/phases/25-panel-de-ejecucion-con-historial-real-de-corridas/25-DESIGN-panel.dc.html` | Diseño aprobado (estilo «Clara», 2026-10-22; pantalla «Panel del botón», 2026-10-27). Referencia visual primaria; sus datos son de ejemplo |

Regla: el diseño manda en todo lo visual que este contrato no fija. Donde el contrato normaliza un valor del diseño (retícula de 4 px, escala tipográfica, accesibilidad, un solo temporizador), gana el contrato y la diferencia está listada en «Reconciliación con el diseño aprobado», con su motivo.

---

## Design System

| Property | Value |
|----------|-------|
| Tool | none — shadcn no aplica: la página no es React con compilación; D-01 fija Preact + htm copiados en el repo, sin paso de compilación |
| Preset | not applicable |
| Component library | none — componentes propios hechos con Preact + htm (sin Radix ni Base UI) |
| Rendering | Preact 10.29.8 (MIT) + `preact/hooks` 10.29.8 + htm 3.1.1 (Apache-2.0), copiados en `public/js/vendor/` y cargados como ES modules con un import map (D-01). SHA-256 de cada archivo en «Registry Safety» |
| Icon library | none — SVG en línea propios con los trazos del diseño aprobado; siempre `aria-hidden="true"` |
| Font | `"Segoe UI", system-ui, -apple-system, Roboto, "Helvetica Neue", Arial, sans-serif`; mono `ui-monospace, "Cascadia Mono", Consolas, Menlo, monospace`. Sin fuentes web ni CDN |
| Styling | CSS propio con variables `--sc-*` (estilo «Clara»). Bootstrap y Font Awesome salen de esta página (D-03) |
| Theme | Solo claro: `color-scheme: light` |
| Reuso | Tokens y componentes genéricos (botón, chip, píldora, mosaico, tabla, paginación, aviso, barra superior) en archivos reutilizables por las pantallas de Órdenes de compra y Pagos. Esas pantallas no se especifican aquí |
| Navegadores objetivo | Edge y Chrome actuales en Windows (operadores). Por el import map: Firefox ≥ 108 y Safari ≥ 16.4 |

---

## Spacing Scale

Declared values (must be multiples of 4):

| Token | Value | Usage |
|-------|-------|-------|
| xs | 4px | Gap entre `h1` y subtítulo, entre título de estado y metadatos, entre enlaces del nav y entre botones de paginación; gap punto–texto de las píldoras; padding vertical de la insignia de entorno |
| sm | 8px | Padding vertical de la barra superior; gap de la marca, punto–título, icono–etiqueta, botón–ayuda; gap entre controles del historial y entre avisos; gap de columna entre segmentos de pasos; separación barra–texto del segmento; padding vertical de `th` y de la fila de paginación; padding horizontal de las píldoras |
| md | 16px | Gap entre secciones de `main`; padding horizontal de enlaces del nav, chips, Exportar CSV, celdas, franja de error, mosaicos y avisos; padding de la cabecera del historial, de los mosaicos del resumen y de la fila de detalle; gap de fila entre segmentos de pasos |
| lg | 24px | Padding de `main`; padding horizontal de la barra superior; padding y gap interno de la tarjeta de estado; gap horizontal de la fila de estado y de la barra superior; distancia derecha de los avisos |
| xl | 32px | Padding horizontal del botón principal |
| 2xl | 48px | Reservado (sin uso en esta pantalla; disponible para OC y Pagos) |
| 3xl | 64px | Reservado (sin uso en esta pantalla) |

Exceptions:

- **12px** (`--sc-s3`), única excepción de espaciado. Uso: padding vertical de `td`, de la franja de error, de los mosaicos de información clave y de los avisos; gap entre mosaicos; gap icono–texto en avisos y franja; gap entre la cabecera de pasos y la barra; padding horizontal de la insignia de entorno y del `select`. Justificación: la fila de la tabla debe medir 44 px para ser área táctil (12 + 20 de interlineado + 12); con 8 px la fila queda en 36 px (debajo del mínimo de 44) y con 16 px en 52 px (la tabla de 10 filas crece 80 px). Es el mismo valor que usa el diseño aprobado en esos lugares. Además es el ritmo visual aprobado de la pantalla (separación entre mosaicos y padding de mosaicos, franja y avisos): cambiarlo a 8 o 16 px alteraría el diseño aprobado.
- Dimensiones de componente (no son espaciado; todas múltiplos de 4): 44px (área táctil mínima), 56px (alto del botón principal), 32px (mosaico de la marca), 12px (alto de los segmentos y del punto de estado), 8px (puntos de conexión, servicio y píldora), 16px y 20px (iconos), 128px (ancho mínimo de un segmento), 200px y 220px (base flexible de mosaicos), 280px (ancho mínimo del botón principal), 384px (ancho de los avisos), 72px (distancia superior de los avisos), 920px (ancho mínimo de la tabla), 1280px (ancho máximo de `main`).

---

## Radios, bordes, elevación y foco

No son espaciado. Valores exactos del diseño aprobado.

| Token | Valor | Uso |
|-------|-------|-----|
| `--sc-r-sm` | 8px | Enlaces del nav, mosaico de la marca, botón «Cerrar aviso» |
| `--sc-r-md` | 10px | `select`, Exportar CSV, botones de paginación, botones «Volver a cargar…», mosaicos de información clave, franja de error |
| `--sc-r-lg` | 12px | Botón principal, mosaicos del resumen de hoy, avisos |
| `--sc-r-xl` | 14px | Tarjetas principales: estado de la ejecución e historial |
| `--sc-r-pill` | 999px | Insignia de entorno, chips de filtro, píldoras de resultado, segmentos de la barra de pasos |

- Bordes: siempre 1px sólido.
- Elevación: solo los avisos, `box-shadow: 0 8px 24px rgba(15, 23, 42, 0.14)`. Nada más lleva sombra.
- Foco: `:focus-visible { outline: 2px solid #2563EB; outline-offset: 2px; }` en `a`, `button` y `select`. Nunca `outline: none` sin reemplazo.

---

## Typography

| Role | Size | Weight | Line Height |
|------|------|--------|-------------|
| Body | 14px | 400 (600 para énfasis) | 20px |
| Label | 12px | 400 (600 en encabezados de tabla, píldoras e insignia de entorno) | 16px |
| Heading | 16px | 600 | 24px |
| Display | 22px | 600 | 28px |

Exactamente 4 tamaños (12, 14, 16, 22) y 2 pesos (400, 600). Dónde va cada uno:

- **Display 22/600**: `h1` «Panel de ejecución» (con `letter-spacing: -0.01em`), `h2` del título de estado, cifras del resumen de hoy.
- **Heading 16/600**: marca «SageConnect», etiqueta del botón principal, `h3` «Pasos de la ejecución», `h2` «Historial de ejecuciones».
- **Body 14**: texto base, enlaces del nav (600 el activo), metadatos de la operación, subtítulo de la página, «Empresa:», valores de mosaicos clave (600), nombres de paso (600), resumen de pasos, franja de error (primera frase en 600), chips (600 el activo), etiqueta «Día» y `select`, Exportar CSV (600), celdas de tabla, paginación (600 la página actual), título (600) y cuerpo de los avisos.
- **Label 12**: etiquetas de mosaicos, sub-línea de cada paso, ayuda bajo el botón, `th`, píldoras de resultado, insignia de entorno, servidor/conexión/reloj de la barra superior, rango de páginas, pie, encabezados de grupo por empresa, UUID completo en la fila de detalle (mono).

Reglas:

- Fijar `font-weight: 600` explícito en `h1`, `h2`, `h3`, `b`, `strong` y `th` (el navegador usa 700 por defecto y rompería los 2 pesos).
- `font-variant-numeric: tabular-nums` en `body` (horas, duraciones y conteos no bailan al actualizarse).
- El mono usa los mismos tamaños: 14 px para el número de operación en metadatos y tabla; 12 px para el UUID completo en la fila de detalle.
- Por qué 12/14/16 están a 2 px: es una interfaz densa de datos; la jerarquía la hacen el peso (400/600) y el color de tinta (`#0F172A`/`#475569`), no el tamaño. Display (22) separa con claridad los títulos y cifras.

---

## Color

| Role | Value | Usage |
|------|-------|-------|
| Dominant (60%) | `#EEF2F7` | Fondo de página (`body` y `main`); también el divisor entre filas de la tabla |
| Secondary (30%) | `#FFFFFF` | Superficies: barra superior, tarjeta de estado, mosaicos del resumen, tarjeta del historial, avisos; con borde `#DCE3EC`. Superficie interna `#F8FAFC` (borde `#E5EAF1`) en mosaicos de información clave, encabezado de tabla, fila de detalle y hover de filas |
| Accent (10%) | `#2563EB` (fuerte `#1D4ED8`, tintes `#EFF6FF` / `#DBEAFE` / `#BFDBFE`) | Solo los elementos listados abajo |
| Destructive | `#DC2626` | Esta fase no tiene acciones destructivas; el rojo se reserva a estados de error (lista abajo) |

Accent reserved for (lista cerrada; nada más usa azul):

1. Fondo del botón principal habilitado («Ejecutar proceso ahora» / «Ejecutar de nuevo»): `#2563EB`; hover `#1D4ED8`.
2. Estado en curso: punto de estado con pulso, segmento «En curso» (franja `#2563EB` sobre `#BFDBFE`), botón deshabilitado mientras corre (fondo `#DBEAFE`, borde `#BFDBFE`, texto `#1D4ED8`), píldora «En curso» (`#DBEAFE` / `#1D4ED8`) y nombre del paso en curso (`#1D4ED8`).
3. Enlace activo del nav: fondo `#EFF6FF`, texto `#1D4ED8`.
4. Botón de la página actual en la paginación: fondo y borde `#2563EB`, texto blanco.
5. Mosaico de la marca en la barra superior: fondo `#2563EB`, icono blanco.
6. Avisos de información: borde `#BFDBFE`, icono `#1D4ED8`, cuenta regresiva `#2563EB` sobre `#DBEAFE`.
7. Anillo de foco: `#2563EB`.

No usan acento: chips de filtro (el activo es tinta `#0F172A`), Exportar CSV y demás botones secundarios (blancos), texto de tabla, títulos, insignia «Producción» (tinta).

Colores semánticos (cada uno con su justificación; no son acentos decorativos):

| Semántica | Valores | Dónde, y nada más |
|-----------|---------|-------------------|
| Correcto | `#16A34A` gráfico; texto `#166534` sobre `#DCFCE7`; borde `#BBF7D0` | Segmento «Correcto», punto «En línea», punto del servicio, punto de estado «Listo para ejecutar», píldora «Correcta», cifra «Correctas», aviso de éxito (borde, icono, cuenta regresiva) |
| Error | `#DC2626` gráfico; texto `#B91C1C` sobre `#FEE2E2`; franja `#FEF2F2` / borde `#FECACA` / texto `#7F1D1D` | Segmento «Con error» (y su nombre en `#B91C1C`), punto de estado con error o servicio no disponible, punto «Sin conexión», píldora «Con error», cifra «Con error» (solo si es mayor que 0), franja de error, aviso de error |
| Entorno de pruebas | Texto `#92400E` sobre `#FEF3C7` | Solo la insignia «Pruebas» de la barra superior. Justificación: que nadie confunda el servidor de pruebas con producción (CONTEXT, «Specific Ideas») |

Neutros:

| Valor | Uso |
|-------|-----|
| `#0F172A` | Tinta principal; chip activo; insignia «Producción» (fondo, texto blanco) |
| `#334155` | Enlaces inactivos del nav (para las pantallas futuras) |
| `#475569` | Tinta secundaria: metadatos, etiquetas, ayuda, sub-líneas, `th`, pie, «Detalle», icono de cerrar |
| `#94A3B8` | Punto «Conectando…» y de estado desconocido; texto de botones de paginación deshabilitados |
| `#CBD5E1` / `#F1F5F9` | Rayado de «No corrió»; `#CBD5E1` también borde en hover de controles; `#F1F5F9` hover de botones transparentes |
| `#E2E8F0` | Pista del segmento «Pendiente» y del segmento sin datos |
| `#E5EAF1` | Borde de mosaicos de información clave |
| `#DCE3EC` | Borde de tarjetas y controles |
| `#F8FAFC` | Superficie interna; hover de filas y controles; fondo de paginación deshabilitada |

Contraste medido (WCAG 2.x, cálculo de luminancia relativa, 2026-10-27):

| Par | Contraste | Requisito |
|-----|-----------|-----------|
| `#0F172A` sobre `#FFFFFF` / `#EEF2F7` | 17.85 / 15.88 | ≥ 4.5 ✓ |
| `#475569` sobre `#FFFFFF` / `#F8FAFC` / `#EEF2F7` | 7.58 / 7.24 / 6.74 | ≥ 4.5 ✓ |
| `#334155` sobre `#FFFFFF` | 10.35 | ≥ 4.5 ✓ |
| `#1D4ED8` sobre `#FFFFFF` / `#EFF6FF` / `#DBEAFE` | 6.70 / 6.16 / 5.49 | ≥ 4.5 ✓ |
| `#FFFFFF` sobre `#2563EB` / `#1D4ED8` / `#0F172A` | 5.17 / 6.70 / 17.85 | ≥ 4.5 ✓ |
| `#166534` sobre `#DCFCE7` / `#FFFFFF` | 6.49 / 7.13 | ≥ 4.5 ✓ |
| `#B91C1C` sobre `#FEE2E2` / `#FFFFFF` | 5.30 / 6.47 | ≥ 4.5 ✓ |
| `#7F1D1D` sobre `#FEF2F2` | 9.16 | ≥ 4.5 ✓ |
| `#92400E` sobre `#FEF3C7` | 6.37 | ≥ 4.5 ✓ |
| Anillo de foco `#2563EB` sobre blanco | 5.17 | ≥ 3 ✓ (el `#93C5FD` del diseño da 1.80 y se reemplaza) |
| Segmentos `#16A34A` / `#DC2626` / `#2563EB` sobre blanco | 3.30 / 4.83 / 5.17 | ≥ 3 ✓ |
| `#94A3B8` sobre `#F8FAFC` (paginación deshabilitada) | 2.45 | Exento: componente inactivo (WCAG 1.4.3) |
| `#E2E8F0` y rayado sobre blanco | 1.23 | Exento: el estado lo dice la sub-línea de texto («Pendiente», «No corrió»), no el color |
| Punto gris `#94A3B8` sobre blanco («Conectando…», estados S0, S1a y S5) | 2.56 | Exento: siempre va junto a su texto; el punto no es la única señal |

---

## Tokens CSS (estilo «Clara», reutilizables)

```css
:root {
  color-scheme: light;
  /* Superficies */
  --sc-bg: #EEF2F7;            /* 60 %: fondo de página y divisor de filas */
  --sc-surface: #FFFFFF;       /* 30 %: tarjetas, barra superior, avisos */
  --sc-surface-2: #F8FAFC;     /* mosaicos clave, encabezado de tabla, detalle, hover */
  --sc-surface-3: #F1F5F9;     /* hover de botones transparentes; rayado claro */
  --sc-border: #DCE3EC;
  --sc-border-2: #E5EAF1;
  --sc-border-strong: #CBD5E1; /* hover de controles; rayado oscuro */
  /* Tinta */
  --sc-ink: #0F172A;
  --sc-ink-2: #475569;
  --sc-ink-nav: #334155;
  --sc-ink-off: #94A3B8;
  /* Acento (10 %) */
  --sc-accent: #2563EB;
  --sc-accent-strong: #1D4ED8;
  --sc-accent-soft: #EFF6FF;
  --sc-accent-tint: #DBEAFE;
  --sc-accent-line: #BFDBFE;
  /* Semánticos */
  --sc-ok: #16A34A;   --sc-ok-ink: #166534;  --sc-ok-soft: #DCFCE7;  --sc-ok-line: #BBF7D0;
  --sc-err: #DC2626;  --sc-err-ink: #B91C1C; --sc-err-soft: #FEE2E2; --sc-err-bg: #FEF2F2;
  --sc-err-line: #FECACA; --sc-err-deep: #7F1D1D;
  --sc-test-ink: #92400E; --sc-test-soft: #FEF3C7;
  --sc-track: #E2E8F0;
  /* Espaciado (s3 = única excepción) */
  --sc-s1: 4px; --sc-s2: 8px; --sc-s3: 12px; --sc-s4: 16px; --sc-s6: 24px; --sc-s8: 32px;
  --sc-s12: 48px; --sc-s16: 64px;
  /* Radios */
  --sc-r-sm: 8px; --sc-r-md: 10px; --sc-r-lg: 12px; --sc-r-xl: 14px; --sc-r-pill: 999px;
  /* Tipografía */
  --sc-font: "Segoe UI", system-ui, -apple-system, Roboto, "Helvetica Neue", Arial, sans-serif;
  --sc-mono: ui-monospace, "Cascadia Mono", Consolas, Menlo, monospace;
  --sc-fs-label: 12px;   --sc-lh-label: 16px;
  --sc-fs-body: 14px;    --sc-lh-body: 20px;
  --sc-fs-heading: 16px; --sc-lh-heading: 24px;
  --sc-fs-display: 22px; --sc-lh-display: 28px;
  --sc-fw-regular: 400;  --sc-fw-strong: 600;
  /* Elevación y foco */
  --sc-shadow-toast: 0 8px 24px rgba(15, 23, 42, 0.14);
  --sc-focus: #2563EB;
}

*, *::before, *::after { box-sizing: border-box; }

@keyframes avanza { from { background-position: 100% 0; } to { background-position: 0 0; } }
@keyframes pulso  { 0% { box-shadow: 0 0 0 0 rgba(37, 99, 235, 0.5); }
                    100% { box-shadow: 0 0 0 8px rgba(37, 99, 235, 0); } }
@keyframes gira   { to { transform: rotate(360deg); } }
@keyframes cuenta { from { transform: scaleX(1); } to { transform: scaleX(0); } }

/* Movimiento reducido: lista CERRADA de animaciones decorativas.
   Prohibida la regla global `* { animation: none !important }` del lienzo:
   apagaría `cuenta`, y su animationend es lo que cierra los avisos. */
@media (prefers-reduced-motion: reduce) {
  .sc-pulso, .sc-gira, .sc-seg--curso { animation: none; }
  .sc-aviso__cuenta { visibility: hidden; } /* sigue corriendo, solo no se ve */
}
```

Los nombres de clase (`.sc-*`) son sugeridos; lo obligatorio son los valores y la regla de movimiento reducido acotada.

---

## Iconos

SVG en línea, `viewBox="0 0 24 24"`, trazo `currentColor` (salvo «play», con relleno), `stroke-width: 2`, extremos redondeados; trazos tomados del diseño aprobado. Todos llevan `aria-hidden="true"` y `focusable="false"`; ningún botón depende solo de un icono sin nombre accesible.

| Icono | Dónde | Tamaño | Nombre accesible del control |
|-------|-------|--------|------------------------------|
| Flechas de sincronizar (marca) | Mosaico de la marca | 20px, blanco | El enlace dice «SageConnect» |
| Servidor | Barra superior, junto al nombre del equipo | 16px | Texto visible |
| Play (relleno) | Botón principal habilitado | 16px | Texto visible |
| Spinner (arco con `gira 1s linear infinite`) | Botón principal deshabilitado | 16px | Texto visible |
| Triángulo de advertencia | Franja de error | 20px, trazo `#B91C1C` | — (no es control) |
| Descarga | Exportar CSV | 16px | Texto visible |
| Chevron a la derecha | Botón de despliegue de cada fila (gira 90° al abrir, sin transición) | 16px | `aria-label` de la fila (ver Copywriting) |
| Chevron izquierda / derecha | Página anterior / siguiente | 16px | «Página anterior» / «Página siguiente» |
| Círculo con «i» | Aviso de información | 20px, trazo `#1D4ED8` | — |
| Círculo con palomita | Aviso de éxito | 20px, trazo `#166534` | — |
| Círculo con equis | Aviso de error | 20px, trazo `#B91C1C` | — |
| Equis | Cerrar aviso | 16px | «Cerrar aviso» |

Los caracteres «✕», «‹» y «›» del lienzo se reemplazan por estos SVG (no dependen de la fuente).

---

## Layout y jerarquía visual

**Punto focal:** la fila de estado de la tarjeta «Estado de la ejecución»: título de estado (Display 22/600 con su punto de color) a la izquierda y el botón principal (56 px de alto, el elemento azul de mayor tamaño de la pantalla) a la derecha. Es lo primero que el ojo encuentra y responde «¿qué está pasando y puedo correrlo?».

**Jerarquía (lo que se lee en orden):**

1. Título de estado + botón principal.
2. Barra de pasos (bloques de color: verde, azul animado, gris, rojo, rayado).
3. Franja de error (solo cuando la última ejecución terminó con error).
4. Mosaicos de información clave (próxima automática, última correcta, último error, servicio).
5. Resumen de hoy (cuatro cifras Display sobre tarjetas blancas).
6. Historial de ejecuciones (tabla).
7. Pie con datos técnicos (Label 12, tinta secundaria).

**Estructura de la página (escritorio, 1440 px de ancho como en el diseño):**

```
+-- barra superior (blanca, borde inferior, ancho completo, padding 8/24) -------------------+
| [#] SageConnect   [Panel]               Producción  [=] ZCL-RDS-02  (o) En línea  11:39 |
+-------------------------------------------------------------------------------------------+
   main: max 1280 px, centrado, padding 24, columna con gap 16
   Panel de ejecución                                        Empresa: COPDAT · <nombre>
   El proceso corre solo cada 15 minutos. Con el botón lo corres en este momento.
   +-- Estado de la ejecución (tarjeta, radio 14, padding 24, gap 24) ---------------------+
   | (o) Sincronizando · paso 4 de 8                        [ (~) Sincronizando...      ]  |
   | Operación 7f3c9a2e · iniciada con el botón · 11:38:04    El botón se habilita cuando |
   |   · lleva 1 min 14 s                                      termine.                    |
   | [franja de error: solo en «La última ejecución terminó con error»]                    |
   | Pasos de la ejecución                                   Paso 4 de 8 · lleva 1 min 14 s|
   | [====][====][====][>>>>][    ][    ][    ][    ]   8 segmentos con nombre y sub-línea |
   | [Próxima automática] [Última correcta] [Último error] [Servicio de Windows]           |
   +---------------------------------------------------------------------------------------+
   [Ejecuciones hoy]  [Correctas]  [Con error]  [Duración promedio]      (Resumen de hoy)
   +-- Historial de ejecuciones (tarjeta, radio 14) ---------------------------------------+
   | Historial de ejecuciones   (Todas)(Botón)(Automáticas)(Con error) Día [Hoy, 27/10 v]  |
   |                                                                   [Exportar CSV]       |
   | Inicio | Origen | Duración | Pasos | Resultado | Operación | Detalle                 |
   | ... 10 filas por página ...                                                           |
   | 1–10 de 49 · El historial guarda los últimos 7 días.          [<] [1] [2] [3] [>]     |
   +---------------------------------------------------------------------------------------+
   SageConnect 3.0.0 · build a7f315f   Servidor ZCL-RDS-02   Portal: producción   ...
                                                       avisos: fijos arriba a la derecha
```

- Barra superior: no fija (se desplaza con la página, como en el diseño).
- `main`: `max-width: 1280px; margin: 0 auto; padding: 24px; display: flex; flex-direction: column; gap: 16px`.
- Los avisos flotan fijos (`position: fixed`) arriba a la derecha, por encima del contenido.

---

## Componentes

Nombres de componente sugeridos (discreción de CONTEXT): `App`, `BarraSuperior`, `EncabezadoPagina`, `TarjetaEstado` (`BotonEjecutar`, `FranjaError`, `BarraPasos`, `MosaicosClave`), `ResumenHoy`, `Historial` (`FiltrosHistorial`, `TablaHistorial`, `DetalleEjecucion`, `Paginacion`), `Pie`, `Avisos`. Módulos puros sugeridos: `formatos` (hora, fecha, duración), `pasos` (derivación de segmentos), `motivos` (texto de errores), `rangos` (cortes de día), `api` (fetch con la llave). La barra de pasos es **un solo componente** que usan la tarjeta de estado y la fila de detalle (D-04).

### Barra superior

- `<header>`: fondo `#FFFFFF`, borde inferior 1px `#DCE3EC`, `padding: 8px 24px`, flex con `flex-wrap: wrap`, `align-items: center`, `gap: 8px 24px`.
- Marca: `<a href="/ejecucion.html">` flex, gap 8, `min-height: 44px`, tinta `#0F172A`, sin subrayado, Heading 16/600. Mosaico 32×32, radio 8, fondo `#2563EB`, icono de sincronizar 20 px blanco. Texto «SageConnect».
- Nav: `<nav aria-label="Secciones">`, flex con gap 4.
  - **En esta fase solo se dibuja «Panel»**: `<a href="/ejecucion.html" aria-current="page">`, `min-height: 44px`, `padding: 0 16px`, radio 8, fondo `#EFF6FF`, texto `#1D4ED8`, Body 14/600.
  - **«Órdenes de compra» y «Pagos» no se dibujan en esta fase** (ni ocultos con CSS ni deshabilitados). Motivo: sus pantallas no existen; enlazar a `pos.html` y `payments.html` mandaría a los operadores a las páginas anteriores, que la fase siguiente oculta, y un enlace deshabilitado no es enfocable ni explica nada y genera la pregunta «¿cuándo?» con el cliente. El nav se arma desde una lista de entradas para que la fase siguiente agregue las dos sin cambiar el acomodo. Estilo reservado para esas entradas (no se usa hoy): tinta `#334155`, 400, hover fondo `#F1F5F9`.
- Grupo derecho: `margin-left: auto`, flex con `flex-wrap: wrap`, `align-items: center`, `gap: 8px 16px`, Label 12/400, tinta `#475569`. En orden:
  1. Insignia de entorno (de `portalEnv`, D-18): `produccion` → «Producción», fondo `#0F172A`, texto `#FFFFFF`; `pruebas` → «Pruebas», fondo `#FEF3C7`, texto `#92400E`. `padding: 4px 12px`, radio 999, Label 12/600. Prefijo solo para lector de pantalla «Entorno del portal: ». Sin dato: no se dibuja.
  2. Servidor: icono de servidor 16 + nombre del equipo (`host`). Sin dato: no se dibuja.
  3. Conexión: punto 8×8 + texto. «Conectando…» (`#94A3B8`) antes de la primera respuesta; «En línea» (`#16A34A`) si la última consulta de estado respondió (incluido un 503); «Sin conexión» (`#DC2626`) si la última consulta falló (red, respuesta no JSON, forma rara, 5xx distinto de 503).
  4. Reloj: hora del servidor `HH:mm` en hora de México, en `<time>`. No se dibuja hasta la primera respuesta (no se adivina con el reloj del navegador).
- **No hay botón «Soporte» en esta fase** (fuera de alcance).

### Encabezado de página

- Contenedor flex, `flex-wrap: wrap`, `justify-content: space-between`, `align-items: flex-end`, `gap: 8px 16px`.
- `h1` «Panel de ejecución»: Display 22/600/28, `letter-spacing: -0.01em`, margen 0.
- Subtítulo `p`: Body 14/400, `#475569`, `margin-top: 4px`. Texto en Copywriting (deriva el intervalo del cron).
- Empresa (derecha): Body 14/400 `#475569`: «Empresa: » + `<b>` (600, `#0F172A`) con la base de Sage 300 y, si el servicio lo entrega, « · » + nombre de la empresa (supuesto A-09). Con más de una empresa: «Empresas: » + bases separadas por «, », sin nombre. Sin dato: no se dibuja.

### Tarjeta de estado

- `<section aria-label="Estado de la ejecución">`: fondo `#FFFFFF`, borde 1px `#DCE3EC`, radio 14, `padding: 24px`, flex en columna, `gap: 24px`.
- **Fila de estado:** flex, `flex-wrap: wrap`, `justify-content: space-between`, `align-items: center`, `gap: 16px 24px`.
  - Bloque de título (flex en columna, gap 4, `min-width: 0`):
    - `h2`: Display 22/600/28, flex, `align-items: center`, gap 8: punto 12×12 (`border-radius: 50%`, color según estado; en «Sincronizando» e «Importando» lleva `animation: pulso 1.4s ease-out infinite`) + texto del título.
    - Metadatos `p`: Body 14/400 `#475569`; el número de operación en mono 14 `#0F172A`.
  - Bloque del botón (flex en columna, `align-items: flex-end`, gap 8): botón principal + ayuda (Label 12/400 `#475569`). Si la fila se envuelve (menos de 640 px), `align-items: stretch` y la ayuda alineada a la izquierda.
- **Franja de error** (solo en el estado «Con error»): entre la fila de estado y los pasos. Flex, gap 12, `align-items: flex-start`, `padding: 12px 16px`, radio 10, fondo `#FEF2F2`, borde 1px `#FECACA`, texto `#7F1D1D`, Body 14. Icono triángulo 20 px trazo `#B91C1C`. La primera frase en 600. **No es región viva** (sin `role="alert"`): el aviso de error ya lo anuncia; así no se anuncia dos veces ni al cargar la página. Textos en Copywriting.
- **Bloque de pasos:** flex en columna, gap 12. Cabecera: flex, `flex-wrap: wrap`, `justify-content: space-between`, `align-items: baseline`, `gap: 4px 16px`: `h3` «Pasos de la ejecución» (Heading 16/600) y resumen de pasos (Body 14/400 `#475569`). Debajo, la barra de pasos.
- **Mosaicos de información clave** al final de la tarjeta.

### Botón principal

`<button type="button">`: `min-height: 56px`, `min-width: 280px` (el ancho no salta al cambiar la etiqueta), `padding: 0 32px`, radio 12, Heading 16/600, flex con gap 8, icono 16. En menos de 640 px: `width: 100%`, `min-width: min(280px, 100%)` y `padding: 0 16px`, para que a 320 px no se desborde (si aun así no cabe, la etiqueta pasa a dos líneas y el botón crece en alto).

| Estado | Fondo | Borde | Texto | Icono | Etiqueta | `aria-disabled` | Cursor |
|--------|-------|-------|-------|-------|----------|-----------------|--------|
| Habilitado | `#2563EB` | ninguno | `#FFFFFF` | Play | «Ejecutar proceso ahora»; en el estado «Con error», «Ejecutar de nuevo» | `false` | `pointer` |
| Hover (habilitado) | `#1D4ED8` | ninguno | `#FFFFFF` | Play | igual | `false` | `pointer` |
| Iniciando (POST en vuelo) | `#DBEAFE` | 1px `#BFDBFE` | `#1D4ED8` | Spinner | «Iniciando…» | `true` | `not-allowed` |
| Sincronizando | `#DBEAFE` | 1px `#BFDBFE` | `#1D4ED8` | Spinner | «Sincronizando…» | `true` | `not-allowed` |
| Importando | `#DBEAFE` | 1px `#BFDBFE` | `#1D4ED8` | Spinner | «Importando a Sage…» | `true` | `not-allowed` |

- Deshabilitado con `aria-disabled="true"`, **no** con el atributo `disabled`: el foco del teclado se queda en el botón cuando cambia de estado (con `disabled` el foco cae al `body`). Clic, Enter y Espacio con `aria-disabled="true"` no hacen nada (guarda en el manejador; probar las tres).
- Escritura idempotente (fase 23 D-06): el botón solo se reescribe cuando cambia su estado; repetir el mismo estado no reinicia el spinner.

### Barra de pasos

Un solo componente para la tarjeta de estado y la fila de detalle.

- Contenedor: `role="list"`, `aria-label="Pasos de la ejecución"`, `display: grid`, `grid-template-columns: repeat(auto-fit, minmax(128px, 1fr))`, `gap: 16px 8px`. Con 1 empresa, los 8 segmentos caben en una sola fila desde 1,080 px de ancho interior, es decir, desde unos 1,180 px de ventana (a 1,024 px van 6 por fila); con `auto-fit` la última fila puede quedar incompleta.
- Segmento: `role="listitem"`, `title` = clave interna del paso (por ejemplo `downloadCFDI`, la que aparece en las bitácoras), flex en columna. Barra de 12 px de alto, radio 999; 8 px debajo, el texto: nombre (Body 14/600) y sub-línea (Label 12/400 `#475569`), uno debajo del otro. Prefijo solo para lector de pantalla: «Paso {n} de {M}: ».

| Estado del segmento | Barra | Nombre | Sub-línea |
|---------------------|-------|--------|-----------|
| Correcto | `#16A34A` | `#0F172A` | Duración del paso: «41 s», «1 min 02 s» |
| En curso | `linear-gradient(90deg, #2563EB 0 50%, #BFDBFE 50% 100%)`, `background-size: 200% 100%`, `animation: avanza 1.6s linear infinite`; con movimiento reducido, azul fijo | `#1D4ED8` | «En curso · {transcurrido del paso}» |
| Pendiente | `#E2E8F0` | `#475569` | «Pendiente» |
| Con error | `#DC2626` | `#B91C1C` | «Error · {motivo corto}» |
| No corrió | `repeating-linear-gradient(45deg, #CBD5E1 0 4px, #F1F5F9 4px 8px)` | `#475569` | «No corrió» |
| Sin datos (cargando, sin ejecuciones o después del corte de un registro cortado, regla 9) (cierre de huecos 25-22, WR-102 de 25-REVIEW.md) | `#E2E8F0` | `#475569` | «—» |

Pasos fijos, en el orden de `forResponse` (D-22):

| # (1 empresa) | Clave (`stepProgress.step`) | Nombre visible | Alcance |
|---------------|-----------------------------|----------------|---------|
| 1 | `buildProviders` | Proveedores | Por empresa |
| 2 | `downloadCFDI` | Facturas | Por empresa |
| 3 | `checkPayments` | Complementos | Por empresa |
| 4 | `uploadPayments` | Pagos | Por empresa |
| 5 | `createPurchaseOrders` | OC nuevas | Por empresa |
| 6 | `processOrderChanges` | Cambios en OC | Por empresa |
| 7 | `closePurchaseOrders` | Cierre de OC | Por empresa |
| 8 | `startChildProcess` | Registro en Sage | Global (`tenant: null`), al final |

Reglas de derivación (D-22, REQ-2, REQ-8):

1. Segmentos: por cada empresa, en el orden configurado, sus 7 pasos; al final, «Registro en Sage». Total `M = 7 × empresas + 1` (8 con una empresa). Sin el dato de empresas, `M` sale de las empresas distintas que aparecen en los pasos; si no hay ninguna, 8.
2. Cada segmento busca la entrada con la misma clave y la misma empresa (`tenant`); el importador busca `tenant: null`. Si hay varias, se toma la última.
3. Entrada con `finishedAt` y sin `error` → Correcto. Con `error` → Con error. Sin `finishedAt` → En curso si la operación sigue corriendo; si el registro ya terminó (corte por tiempo o liberación a mano) → Con error, con el motivo del registro (tabla de motivos). En un registro cortado (regla 9), el motivo del registro es su motivo de corte, aunque `errors` traiga antes el error de otro paso (cierre de huecos 25-22, WR-102 de 25-REVIEW.md).
4. Sin entrada: si en esa empresa ya hubo un paso con error → No corrió. Si la operación sigue corriendo → Pendiente. Si el registro ya terminó → No corrió.
5. El importador sin entrada: Pendiente mientras corre la operación; No corrió si ya terminó.
6. «Paso n de M» (operación en curso): `n` = posición del segmento En curso; si ninguno está abierto, la del primer Pendiente; si nada empezó, 1.
7. Entradas con una clave fuera de la lista no se dibujan; si traen error, el error sí aparece en la franja y en el detalle, con la clave como nombre.
8. El panel nunca muestra el id de la empresa del portal (`tenant`); muestra el nombre de la base de Sage 300 (`COPDAT`). El mapeo id → base sale de `/api/system/tenants` (ya existe, sin llave) o de lo que el plan agregue a `/api/system/info`.
9. Registro cortado (decisión de Yahir del 2026-10-30, «Después del corte (Recomendado)»): un registro terminado cuyo `errors` trae, en cualquier posición, `Timeout` (corte por tiempo), `ManualForceRelease` (liberación a mano) o un texto que empieza con «Pasos incompletos» (la ejecución siguió después de soltar el candado; cierre de huecos 25-15). Después de soltar el candado los pasos ya no se registran: los segmentos sin entrada que van después del último segmento con entrada (el corte) quedan «Sin datos» («—»), no «No corrió». Los segmentos sin entrada antes del corte (los que se saltó un paso con error de esa empresa) siguen la regla 4 (cierre de huecos 25-22, WR-102 de 25-REVIEW.md).

Con más de una empresa: un bloque por empresa con su encabezado (Label 12/600 `#475569`, el nombre de la base) y sus 7 segmentos en la misma rejilla; al final un bloque con encabezado «Al final» y el segmento «Registro en Sage» (ocupa el ancho de una columna). Cada bloque es `role="group"` con `aria-label` igual a su encabezado y su propia lista. Con una empresa no hay encabezados de grupo (como en el diseño).

Resumen de pasos (derecha de la cabecera):

| Situación | Texto |
|-----------|-------|
| Operación en curso | «Paso {n} de {M} · lleva {transcurrido de la operación}» |
| Terminada sin errores | «{correctos} de {M} correctos · {duración}» |
| Terminada con error | «{correctos} de {M} correctos · {e} con error · {s} no corrió» (singular) / «… · {s} no corrieron» (plural); se omite cada parte que vale 0. Los «Sin datos» de después del corte (regla 9) no cuentan en ninguna parte, y un registro cortado siempre usa esta fila, aunque no tenga pasos con error ni «No corrió», así que nunca lleva la duración: por ejemplo, «4 de 8 correctos» y, sin pasos, «0 de 8 correctos» (corrección del revisor de planes; cierre de huecos 25-22, WR-102 de 25-REVIEW.md) |
| Sin ninguna ejecución | «Todavía no hay ejecuciones registradas» |
| Cargando | «Cargando pasos…» |
| Sin conexión (foto congelada) | «Datos de las {HH:mm:ss}» |

### Mosaicos de información clave

- Contenedor flex, `flex-wrap: wrap`, gap 12. Mosaico: `flex: 1 1 220px`, `min-width: 0`, `padding: 12px 16px`, radio 10, fondo `#F8FAFC`, borde 1px `#E5EAF1`. Etiqueta Label 12/400 `#475569`; valor Body 14/600 `#0F172A` (puede envolver a 2 líneas).

| Etiqueta | Valor | Sin valor | Fuente caída |
|----------|-------|-----------|--------------|
| Próxima automática | «{HH:mm:ss} · en {x}» (por ejemplo «11:45:00 · en 6 min»); «{HH:mm:ss} · ahora» si ya llegó la hora | «No programada» | «Sin datos» |
| Última correcta | «{hora} · {duración}»; si no es de hoy, «{dd/mm HH:mm:ss} · {duración}» | «Sin ejecuciones correctas en los últimos 7 días» | «Sin datos» |
| Último error | «{hora} · {Nombre del paso}: {motivo corto}»; si no es de hoy, con «dd/mm»; error del registro sin paso: «{hora} · {motivo corto}» | «Sin errores en los últimos 7 días» | «Sin datos» |
| Servicio de Windows | Punto 8 `#16A34A` + «En ejecución · desde {dd/mm HH:mm}» | — | Punto `#DC2626` + «Sin respuesta»; también en S5 (la consulta de estado falló), aunque la última lectura de `/api/system/health` haya sido buena; en S6 no cambia (cierre de huecos 25-17, WR-58 de 25-REVIEW.md) |

«desde» = hora del servidor menos `uptime` (de `/api/system/health`, usando su propio `timestamp`).

### Resumen de hoy

- `<section aria-labelledby>` con `h2` visualmente oculto «Resumen de hoy». Flex, `flex-wrap: wrap`, gap 12. Mosaico: `flex: 1 1 200px`, `min-width: 0`, fondo `#FFFFFF`, borde 1px `#DCE3EC`, radio 12, `padding: 16px`. Etiqueta Label 12/400 `#475569`; cifra Display 22/600/28.

| Etiqueta | Cifra | Color de la cifra |
|----------|-------|-------------------|
| Ejecuciones hoy | Ejecuciones **terminadas** cuyo inicio cae hoy en hora de México | `#0F172A` |
| Correctas | Terminadas hoy con `success: true` | `#166534` |
| Con error | Terminadas hoy con `success: false` | `#B91C1C` si es mayor que 0; `#0F172A` si es 0 |
| Duración promedio | Promedio de duración de las terminadas hoy (correctas y con error) | `#0F172A` |

- Siempre se cumple Correctas + Con error = Ejecuciones hoy (la ejecución en curso no cuenta; supuesto A-07). Sin ejecuciones: «0», «0», «0», «—». Cargando o fuente caída: «—» en las cuatro.

### Historial de ejecuciones

Tarjeta: `<section aria-labelledby>` fondo `#FFFFFF`, borde 1px `#DCE3EC`, radio 14, `overflow: hidden`.

**Cabecera:** flex, `flex-wrap: wrap`, `justify-content: space-between`, `align-items: center`, gap 12, `padding: 16px`. `h2` «Historial de ejecuciones» (Heading 16/600). Controles a la derecha (flex, `flex-wrap: wrap`, gap 8):

- **Filtros:** `role="group"`, `aria-label="Filtrar historial"`; cuatro `<button type="button" aria-pressed>`: «Todas», «Botón», «Automáticas», «Con error». Selección única; por omisión «Todas». `min-height: 44px`, `padding: 0 16px`, radio 999, Body 14. Activo: fondo `#0F172A`, borde 1px `#0F172A`, texto `#FFFFFF`, 600. Inactivo: fondo `#FFFFFF`, borde 1px `#DCE3EC`, texto `#0F172A`, 400; hover fondo `#F8FAFC` y borde `#CBD5E1`. Equivalencia con el API (D-15): Todas = sin filtro; Botón = `origin=manual`; Automáticas = `origin=cron`; Con error = `result=error`.
- **Día:** `<label>` Body 14 `#475569` «Día» envolviendo un `<select>`: `min-height: 44px`, `padding: 0 12px`, radio 10, borde 1px `#DCE3EC`, fondo `#FFFFFF`, texto `#0F172A`, Body 14. Opciones: «Hoy, {dd/mm}» (por omisión), «Ayer, {dd/mm}», «Últimos 7 días».
- **Exportar CSV:** `<button type="button">`, `min-height: 44px`, `padding: 0 16px`, radio 10, borde 1px `#DCE3EC`, fondo `#FFFFFF`, texto `#0F172A`, Body 14/600, gap 8, icono de descarga 16. Mientras exporta: «Exportando…» con `aria-disabled="true"`. Exporta todas las filas del filtro y el día elegidos (todas las páginas), no solo la página visible.

**Tabla:** contenedor con `overflow-x: auto`; `<table>` con `width: 100%`, `min-width: 920px`, `border-collapse: collapse`, `aria-labelledby` al `h2`.

- `thead tr` fondo `#F8FAFC`; `th scope="col"`: Label 12/600 `#475569`, alineado a la izquierda, `padding: 8px 16px`, bordes superior e inferior 1px `#DCE3EC`.
- `td`: Body 14, `padding: 12px 16px`, borde inferior 1px `#EEF2F7`, `white-space: nowrap`. Alto de fila: 44 px.
- Orden: más reciente primero (por `startedAt`). 10 filas por página.

| Columna | Contenido |
|---------|-----------|
| Inicio | Hora de inicio: «{HH:mm:ss}» con el día «Hoy»; «{dd/mm HH:mm:ss}» con «Ayer» y «Últimos 7 días». Dentro va el botón de despliegue (abajo) |
| Origen | «Botón», «Automática» o «—» (vocabulario de origen en Copywriting) |
| Duración | Duración de la ejecución; en la fila en curso, el transcurrido |
| Pasos | «{correctos} de {total}»; sin dato «—» |
| Resultado | Píldora (abajo) |
| Operación | Primeros 8 caracteres del `operationId`, mono 14 |
| Detalle | `#475569`; `max-width: 320px; overflow: hidden; text-overflow: ellipsis` y `title` con el texto completo. Contenido en Copywriting |

- **Píldora de resultado:** `inline-flex`, gap 4, `padding: 0 8px`, `line-height: 20px`, radio 999, Label 12/600, punto 8×8 `currentColor`. «Correcta»: fondo `#DCFCE7`, texto `#166534`. «Con error»: fondo `#FEE2E2`, texto `#B91C1C`. «En curso»: fondo `#DBEAFE`, texto `#1D4ED8`.
- **Fila en curso:** si hay una operación corriendo y el filtro la incluye (día que contiene su inicio; Todas, o Botón si es `manual`, o Automáticas si es `cron`; nunca con «Con error»), va fija arriba de la página 1, armada con los datos de `/api/operations/status`. No se cuenta en el rango ni en el total (supuesto A-07) y no se despliega (sus pasos ya están en la tarjeta de estado; su celda Inicio no lleva botón).
- **Filas terminadas, desplegables (D-04):**
  - Toda la fila es clicable (`cursor: pointer`; hover fondo `#F8FAFC`). En la celda Inicio va un `<button type="button">` transparente, sin borde, con la tipografía heredada, flex con gap 8: chevron 16 (gira 90° al abrir; sin transición) + la hora. Lleva `aria-expanded`, `aria-controls` (id de la fila de detalle) y `aria-label` (Copywriting).
  - Un solo manejador de clic en el `<tr>`; el botón no tiene manejador propio (su clic, también el de teclado, sube al `<tr>`): un clic = un cambio.
  - Una sola fila abierta a la vez; abrir otra cierra la anterior. Cambiar filtro, día o página cierra la abierta. Si el historial se recarga y la fila sigue en la página, se queda abierta.
  - Fila abierta: fondo `#F8FAFC`, chevron girado.
  - Clave de fila: `operationId + "|" + finishedAt`. Puede haber dos registros con el mismo `operationId` (un corte por tiempo y, después, el final real de esa misma ejecución).
- **Fila de detalle:** `<tr id>` con un solo `<td colspan="7">`, `padding: 16px`, fondo `#F8FAFC`, borde inferior 1px `#EEF2F7`, `white-space: normal`. Contenido, en orden y con gap 12:
  1. Línea de datos (Label 12/400 `#475569`): Copywriting, «Detalle de una ejecución».
  2. Barra de pasos (el mismo componente) con los pasos del registro (`GET /api/schedule/history/:operationId`, D-16), pedidos solo al abrir.
  3. Errores, uno por renglón (Body 14 `#0F172A`); debajo de cada uno, si difiere del texto amigable, el mensaje original en mono 12 `#475569`.
  4. Estados: cargando, falla con «Volver a cargar los pasos», o registro sin pasos (Copywriting).
- **Botones secundarios «Volver a cargar…»:** `min-height: 44px`, `padding: 0 16px`, radio 10, borde 1px `#DCE3EC`, fondo `#FFFFFF`, texto `#0F172A`, Body 14/600; hover fondo `#F8FAFC` y borde `#CBD5E1`.

**Estados del cuerpo de la tabla:**

| Estado | Qué se ve |
|--------|-----------|
| Carga inicial | Una fila a lo ancho: «Cargando historial…» (Body 14 `#475569`) |
| Recarga (cambio de filtro, día o página) | Las filas anteriores se quedan con `opacity: 0.6` y la tabla con `aria-busy="true"` hasta que llega la respuesta |
| Vacío | Una fila a lo ancho, `padding: 24px 16px`: encabezado Body 14/600 `#0F172A` y cuerpo Body 14/400 `#475569` (Copywriting) |
| Falla | Una fila a lo ancho: texto de falla (Copywriting) + botón «Volver a cargar el historial» |

**Pie de la tabla:** flex, `flex-wrap: wrap`, `justify-content: space-between`, `align-items: center`, gap 8, `padding: 8px 16px`.

- Izquierda (Label 12/400 `#475569`): «{a}–{b} de {total} · El historial guarda los últimos 7 días.»; con total 0, solo «El historial guarda los últimos 7 días.»
- Derecha: `<nav aria-label="Páginas del historial">`, flex con gap 4. Botones 44×44 (`min-width: 44px`), radio 10, borde 1px `#DCE3EC`, fondo `#FFFFFF`, texto `#0F172A`, Body 14. Página actual: fondo y borde `#2563EB`, texto `#FFFFFF`, 600, `aria-current="page"`. Anterior y siguiente: chevrons con su `aria-label`; en los extremos, `aria-disabled="true"`, fondo `#F8FAFC`, texto `#94A3B8`, `cursor: not-allowed`. Cada número lleva `aria-label="Página {n}"`.
- Ventana de páginas: con 7 páginas o menos, todas. Con más: 1, «…», actual − 1, actual, actual + 1, «…», última (sin repetir y sin salir de los límites). «…» es texto no interactivo con `aria-hidden="true"`.
- Con una sola página no se dibuja el `nav`.

### Pie

- `<footer>`: flex, `flex-wrap: wrap`, `gap: 4px 16px`, `padding: 0 4px`, Label 12/400 `#475569`.
- Elementos en orden: «SageConnect {version} · build {build}» (sin build: «SageConnect {version}»); «Servidor {host}»; «Portal: producción» / «Portal: pruebas»; «Sage 300: {bases separadas por ", "}»; «Hora del servidor {HH:mm} (UTC−06:00)»; «Actualizado a las {HH:mm:ss}» (antes de la primera respuesta: «Sin actualizar todavía»).
- Si `/api/system/info` no responde, sus cuatro primeros elementos se sustituyen por uno: «Sin datos del servicio».
- La compensación «(UTC−06:00)» sale de `Intl` (`timeZoneName: 'longOffset'`, «GMT-06:00» → «UTC−06:00» con el signo menos U+2212); si el navegador no lo soporta, se omite el paréntesis.

### Avisos

- Zona: `position: fixed; top: 72px; right: 24px; width: 384px; max-width: calc(100% - 32px)`, flex en columna con gap 8, `z-index: 1000`. Dentro, **dos contenedores que existen desde el primer render, aunque estén vacíos**: primero el de errores (`aria-live="assertive"`, `aria-atomic="false"`), después el de información y éxito (`aria-live="polite"`, `aria-atomic="false"`). Cada uno es flex en columna con gap 8 y el aviso nuevo va al final.
- Máximo 3 avisos por contenedor; al llegar un cuarto se quita el más antiguo de ese contenedor.
- Tarjeta: fondo `#FFFFFF`, borde 1px (información `#BFDBFE`, éxito `#BBF7D0`, error `#FECACA`), radio 12, sombra `--sc-shadow-toast`, `overflow: hidden`.
  - Cuerpo: flex, gap 12, `padding: 12px 16px`: icono 20 (información, éxito o error; colores en la tabla de Iconos) + bloque de texto (`flex: 1; min-width: 0`): título Body 14/600 `#0F172A` y cuerpo Body 14/400 `#475569` + botón cerrar.
  - Cerrar: `<button type="button" aria-label="Cerrar aviso">` de 44×44 con `margin: -8px -8px -8px 0` (el área táctil crece sin agrandar la tarjeta), radio 8, fondo transparente, icono equis 16 `#475569`; hover fondo `#F1F5F9`. Esc con el foco dentro del aviso también lo cierra (manejador en el aviso, no en `document`).
  - Cuenta regresiva (solo información y éxito): franja inferior de 4 px; pista `#DBEAFE` / `#DCFCE7`; relleno `#2563EB` / `#16A34A` con `transform-origin: left` y `animation: cuenta 6s linear forwards`. Se pausa (`animation-play-state: paused`) con el puntero encima o el foco dentro del aviso. Al terminar su `animationend` (comprobar `animationName === 'cuenta'`) el aviso se quita. Con movimiento reducido se oculta (`visibility: hidden`) pero sigue corriendo. Los avisos de error no tienen cuenta regresiva: se quedan hasta cerrarlos.
  - Clave estable por aviso (id propio), para que un re-render no reinicie la animación.
- En menos de 640 px: `top: auto; bottom: 16px; left: 16px; right: 16px; width: auto`.
- Posición en el DOM: al final de `body`, después del pie.

---

## Estados de la página

Precedencia, de arriba abajo: **S0** hasta la primera respuesta → si la última consulta falló, **S5**; si respondió 503, **S6** → si hay operación `background-cycle` en curso, **S3** o **S2** → si la operación que se observaba acaba de terminar y su registro aún no llega, **S1a** → si el registro terminado más reciente tiene `success: false`, **S4** → si no, **S1**.

| Estado | Cuándo | Punto | Título (`h2`) | Metadatos | Botón | Ayuda bajo el botón | Franja | Barra de pasos |
|--------|--------|-------|---------------|-----------|-------|---------------------|--------|----------------|
| S0 Consultando | Antes de la primera respuesta de estado | `#94A3B8` | «Consultando el estado…» | (vacío) | «Ejecutar proceso ahora», habilitado (fail-safe) | «Corre los mismos {M} pasos que la ejecución automática.» | No | `M` segmentos «Sin datos» |
| S1 Listo | Sin operación en curso; el último registro es correcto o no hay registros | `#16A34A` | «Listo para ejecutar» | «Última ejecución {inicio} · {origen} · correcta en {duración}» o «Todavía no hay ejecuciones registradas.» | «Ejecutar proceso ahora» | «Corre los mismos {M} pasos que la ejecución automática.» | No | Pasos del último registro |
| S1a Leyendo resultado | Termina la operación observada y su registro aún no llega (normalmente menos de un segundo) | `#94A3B8` | «Listo para ejecutar» | «Leyendo el resultado de la última ejecución…»; si la lectura falla, «No se pudo leer el resultado de la última ejecución.» | «Ejecutar proceso ahora», habilitado | igual que S1 | No | Última foto en vivo, sin animar; la foto congelada lleva «Datos de las {HH:mm:ss}» (la hora de esa foto) en el resumen de la barra (cierre de huecos 25-18, WR-52 de 25-REVIEW.md) |
| S2 Sincronizando | Operación en curso; el paso abierto no es `startChildProcess` | `#2563EB` con pulso | «Sincronizando · paso {n} de {M}» | «Operación {op8} · {origen en curso} · {inicio} · lleva {transcurrido}» | «Sincronizando…», deshabilitado | «El botón se habilita cuando termine.» | No | En vivo |
| S3 Importando | Operación en curso; el último paso sin `finishedAt` es `startChildProcess` (D-21) | `#2563EB` con pulso | «Importando a Sage» | igual que S2 | «Importando a Sage…», deshabilitado | «El botón se habilita cuando termine.» | No | En vivo |
| S4 Con error | Sin operación en curso; el registro terminado más reciente tiene `success: false` | `#DC2626` | «La última ejecución terminó con error» | «Operación {op8} · {origen} · {inicio} · duró {duración}» | «Ejecutar de nuevo» | «O espera la automática de las {HH:mm}.»; sin próxima, «O espera la próxima ejecución automática.» | Sí | Pasos del último registro |
| S5 Sin conexión | La última consulta de estado falló (red, no JSON, forma rara, 5xx distinto de 503) | `#94A3B8` | «No hay conexión con el servicio» | «Último dato a las {HH:mm:ss}. El panel vuelve a intentarlo solo.»; sin ningún dato, «Todavía no se pudo leer el estado. El panel vuelve a intentarlo solo.» | «Ejecutar proceso ahora», habilitado (D-20) | «Si ya hay una ejecución en curso, el servicio no inicia otra.» | No | Última foto conocida, congelada, sin animar |
| S6 No disponible | La consulta de estado responde 503 | `#DC2626` | «El servicio no está disponible» | El primer mensaje de `errors` del servidor, como texto, seguido de «El panel vuelve a intentarlo solo.»; sin mensaje, «El servicio respondió sin datos. El panel vuelve a intentarlo solo.» | «Ejecutar proceso ahora», habilitado (D-20) | «Si ya hay una ejecución en curso, el servicio no inicia otra.» | No | Última foto conocida, congelada |

- «Iniciando…» no es un estado de página: es el estado del botón mientras el POST está en vuelo; título y metadatos siguen como estaban.
- En S2 y S3 no se muestra la franja aunque un paso ya haya fallado: el segmento rojo y su sub-línea lo dicen.
- La «foto congelada» de S5 y S6 pinta los segmentos En curso como azul fijo (sin animación) y no avanza transcurridos.

---

## Interacción y datos en vivo

### Ciclo de consulta (D-19, D-20)

- **Un solo `setInterval` de 3.5 s** que consulta `GET /api/operations/status` y, en el mismo tick, vuelve a pintar horas y transcurridos. Primera consulta inmediata al cargar si la pestaña está visible; si la página carga oculta, la primera consulta sale al mostrarse (cierre de huecos 25-17, WR-56 de 25-REVIEW.md). Con la pestaña oculta (`visibilitychange`) se detiene; al volver a verse, consulta de inmediato y reanuda. Se detiene en `pagehide` y reanuda con `pageshow` si `persisted` y la pestaña está visible; no se usa `beforeunload`, porque también lo dispara una navegación que no se concreta (una descarga, Esc) y dejaría la consulta detenida sin aviso (cierre de huecos 25-17, WR-55 de 25-REVIEW.md).
- **Nunca hay dos consultas de estado en vuelo:** si al llegar el tick la anterior sigue en vuelo, la nueva se repite una sola vez cuando aquella termine. Cada petición tiene tope —3 s la de estado (por debajo de la cadencia), 30 s el CSV y 10 s las demás— y el mismo tick de 3.5 s cancela las vencidas, sin temporizador propio. Una consulta de estado cancelada cuenta como falla (S5); un disparo cancelado devuelve el botón a habilitado con el aviso de falla de red del clic; una lectura secundaria cancelada entra al reintento de 30 s, y una exportación cancelada da el aviso «No se pudo exportar el CSV». Al ocultar la pestaña se cancela la consulta de estado en vuelo sin pintar su resultado, y al desmontar se cancelan todas (cierre de huecos 25-17, WR-54 de 25-REVIEW.md). Con la pestaña oculta el tick no consulta: tampoco sale la repetición pendiente que dejó un clic o un tick con otra consulta en vuelo, ni las lecturas que su respuesta habría pedido (cierre de huecos 25-21, IN-101 de 25-REVIEW.md).
- No hay más temporizadores de datos. Las demás lecturas son **condicionales dentro de ese mismo tick** o respuestas a una acción del usuario (tabla de refrescos). Los avisos se cierran con la animación CSS `cuenta` (sin temporizador de JS).
- Las horas que muestra el panel son del servidor: en cada respuesta 2xx **que traiga `meta.timestamp`** (las del sobre de `successResult`, como `/api/operations/status`) se toma ese valor y se guarda la diferencia con el reloj del navegador; «ahora» = reloj del navegador + diferencia. `/api/system/health` responde `meta: {}` (`src/routes/system-routes.js:21`) y su hora va en `data.timestamp` (`:17`): sirve para calcular el «desde» del servicio, no para ajustar la diferencia. Las respuestas de error (429, 503) tampoco la ajustan (los mensajes de límite de peticiones traen una hora fija del arranque).
- Fail-safe (fase 23 D-13 y D-14, D-20): si la consulta falla o trae una forma rara, el botón queda habilitado y la página no lanza. `operations` es un mapa: se lee `operations['background-cycle']`, nunca con `.find()`.
- **Fallas parciales.** Si la consulta de estado responde bien pero falla una lectura secundaria (`/api/schedule`, la página del historial, el resumen de hoy, la última correcta y el último error, el registro de la última ejecución, o `/api/system/info` y `/api/system/health`), esa lectura se reintenta en un tick de estado posterior, **como máximo una vez cada 30 s por lectura** y sin temporizador propio (va colgada del tick de 3.5 s, D-19). Mientras tanto, cada lugar muestra su texto de dato faltante («Sin datos», «—», «Sin datos del servicio» o la fila de falla del historial). Cuando responde bien, vuelve a sus disparadores normales (tabla de refrescos). El detalle de una fila desplegada no se reintenta solo: tiene su botón «Volver a cargar los pasos».
- Propiedad del botón (fase 23 D-04): mientras el POST de disparo está en vuelo, la consulta no toca el botón.

### Inicio, fin y avisos (D-05, D-06, REQ-12)

- El panel recuerda el `operationId` en curso visto en la última consulta exitosa. **Fin observado:** la consulta siguiente ya no trae esa operación (o trae otra). **Inicio observado:** aparece un `operationId` nuevo.
- Al observar un fin: se pide el registro de esa operación (`GET /api/schedule/history/:operationId`), se pasa a S1a y luego a S1 o S4, y se recargan historial, resumen, última correcta, último error y próxima automática. El registro de la última ejecución tiene un solo escritor, con versión: una lectura que llega después de otra más nueva se descarta, y nunca se acepta un registro que empezó antes del que ya se muestra (cierre de huecos 25-18, WR-51 de 25-REVIEW.md). Un 404 del registro significa que la ejecución no quedó registrada (se interrumpió, por ejemplo por un reinicio del servicio) y no es una falla de lectura: la tarjeta vuelve al último registro del historial. Cuando el resumen confirma que el último registro es el que ya se muestra, se limpia la falla de lectura; y si falla el resumen y todavía no hay último registro, la tarjeta dice «No se pudo leer el resultado de la última ejecución.» (cierre de huecos 25-18, WR-52 de 25-REVIEW.md).
- Reglas de aviso:

| Evento | Aviso |
|--------|-------|
| Clic aceptado (200 con `operationId`) | Información «Ejecución iniciada» |
| Fin observado de una ejecución con origen `manual`, sin errores | Éxito «Ejecución terminada sin errores» (se cierra a los 6 s) |
| Fin observado de cualquier ejecución con `success: false` (botón, automática o sin origen) | Error «La ejecución terminó con error» (se queda hasta cerrarlo) |
| Fin observado de una automática (o sin origen) sin errores | **Ninguno**; solo se actualiza el panel |
| Fin observado de una `manual` cuyo registro no se puede leer (red o error del servidor; cierre de huecos 25-18, WR-52 de 25-REVIEW.md) | Información «La ejecución terminó» |
| Fin observado de una `manual` que el servicio dice que no existe (404) | Error «La ejecución no terminó» (se queda hasta cerrarlo; cierre de huecos 25-18, WR-52 de 25-REVIEW.md) |
| Clic con 409 | Información «Ya hay una ejecución en curso» (D-06) |

- Una ejecución que empieza y termina entre dos consultas (por ejemplo, un ciclo omitido en milisegundos) no produce aviso: aparece en el historial en la siguiente recarga.
- Con la pestaña oculta no se consulta, así que no nacen avisos; al volver a verla, la consulta inmediata detecta el fin y el aviso sale entonces.

### Clic en el botón principal

1. El botón pasa a «Iniciando…» (`aria-disabled="true"`) y toma la propiedad del botón.
2. `POST /api/schedule/background-cycle/trigger` con la llave (`x-api-key`), igual que hoy.
3. Según la respuesta (se distingue por código HTTP; ya no se trata cualquier error como «ya está corriendo», como hacía la página de la fase 23):

| Respuesta | Botón después | Estado | Aviso |
|-----------|---------------|--------|-------|
| 200 con `operationId` | «Sincronizando…» (optimista, fase 23 D-05) | S2 con esa operación, origen «con el botón», paso 1 | Información «Ejecución iniciada» |
| 409 | «Sincronizando…» (optimista) | S2 hasta que la consulta confirme | Información «Ya hay una ejecución en curso» |
| 429 | Vuelve a habilitado | El que tenía | Información «Demasiados intentos seguidos» |
| 401 | Vuelve a habilitado | El que tenía | Error «No se pudo iniciar la ejecución» (recargar la página) |
| 503 | Vuelve a habilitado | El que tenía | Error con el mensaje del servidor |
| Red caída, respuesta no JSON u otro 5xx | Vuelve a habilitado | El que tenía | Error «No se pudo iniciar la ejecución» (revisar la conexión) |

4. Suelta la propiedad del botón, resetea la marca de idempotencia (fase 23) y lanza una consulta inmediata para reconciliar con el servidor.

### Historial, detalle y CSV (D-04, D-15, D-16, D-17)

- Carga inicial: Todas + Hoy + página 1. El filtro vive solo en memoria (sin URL ni `localStorage`).
- Cambiar filtro o día → página 1, cierra la fila abierta, recarga. Cambiar de página → cierra la fila abierta, recarga. El foco se queda en el control que se usó.
- Cortes de día calculados en el navegador en `America/Mexico_City` y enviados como `from`/`to` ISO (D-17): Hoy = [hoy 00:00, mañana 00:00); Ayer = [ayer 00:00, hoy 00:00); Últimos 7 días = [hoy − 6 días 00:00, mañana 00:00).
- Cambio de día: si en un tick la fecha de México del «ahora» del servidor cambió, se recalculan las etiquetas («Hoy, 28/10», «Ayer, 27/10») y los cortes, y se recargan historial y resumen. El historial vuelve a la página 1 y cierra la fila abierta, como un cambio de día hecho por el usuario (cierre de huecos 25-19, WR-53 de 25-REVIEW.md).
- Página que dejó de existir: si una página del historial llega vacía con total mayor que 0 (el total bajó, por ejemplo tras un reinicio del servicio que dejó el historial más corto), no se pinta la página vacía: se pide la última página que sí existe. Al reconectar no se reinicia la página; esta red cubre ese caso. La paginación se dibuja también cuando la página actual es mayor que 1, aunque el total quepa en una (cierre de huecos 25-19, WR-53 de 25-REVIEW.md).
- Abrir una fila pide su detalle; mientras llega, «Cargando pasos…».
- Exportar CSV: pide el CSV del servidor con los mismos filtros y el mismo día (D-16), con `fetch` para poder mostrar un aviso si falla; si responde bien, lo descarga con un enlace temporal (`URL.createObjectURL`) y libera el URL al iniciar la descarga. Nombre del archivo en Copywriting. Al terminar bien no hay aviso (la descarga es la confirmación).

### Tabla de refrescos

| Dato | Al cargar | Cada tick | Fin observado | Cambio de filtro, día o página | Cambio de día | Al reconectar tras una falla |
|------|-----------|-----------|---------------|--------------------------------|---------------|------------------------------|
| Estado (`/api/operations/status`) | Sí | Sí | — | — | — | Sí |
| Página del historial | Sí | — | Sí | Sí | Sí | Sí |
| Registro del último terminado (barra en S1/S4) | Sí | — | Sí | — | — | Sí |
| Resumen de hoy, última correcta, último error | Sí | — | Sí | — | Sí | Sí |
| Próxima automática (`/api/schedule`) | Sí | Solo si la hora mostrada ya pasó | Sí | — | — | Sí |
| Datos del servicio (`/api/system/info`, `/api/system/health`) y empresas | Sí | — | — | — | — | Sí |
| Horas y transcurridos (sin red) | Sí | Sí | Sí | Sí | Sí | Sí |

«Reconectar» = primera consulta exitosa después de S5 o S6 (el servicio pudo reiniciarse: nueva versión, build u horario).

---

## Formatos de hora, fecha y duración

Siempre en `America/Mexico_City` con `Intl.DateTimeFormat('es-MX', { timeZone: 'America/Mexico_City', hourCycle: 'h23', … })`, armando cada cadena con `formatToParts`. **Nunca** se usa la salida unida del idioma: `es-MX` inserta una coma («26/10/2026, 23:30:00», medido en Node el 2026-10-27).

| Formato | Patrón | Dónde |
|---------|--------|-------|
| Hora | `HH:mm:ss` («11:38:04») | Inicio de operación, celda Inicio con «Hoy», mosaicos, «Actualizado a las…», «Último dato a las…» |
| Hora corta | `HH:mm` («12:00») | Reloj de la barra superior, «Hora del servidor», frases como «de las 12:00», «desde 27/10 12:31» |
| Fecha corta | `dd/mm` («27/10») | Opciones del selector de día |
| Fecha y hora | `dd/mm HH:mm:ss` («26/10 23:30:00») | Celda Inicio con «Ayer» y «Últimos 7 días»; mosaicos cuando el registro no es de hoy |
| Fecha completa | `dd/mm/aaaa HH:mm:ss` («27/10/2026 11:30:12») | CSV; línea de datos de la fila de detalle |

| Duración | Regla | Ejemplos |
|----------|-------|----------|
| Menos de 60 s | `{s} s` | «3 s», «41 s» |
| De 60 s a menos de 60 min | `{m} min {ss} s`, segundos a dos dígitos | «1 min 02 s», «2 min 18 s», «5 min 00 s» |
| 60 min o más | `{h} h {mm} min` | «1 h 05 min» |
| Futuro («en …») | Menos de 60 s: «en menos de 1 min»; si no, minutos redondeados hacia arriba: «en {m} min»; 60 min o más: «en {h} h {mm} min» | «en 6 min» |
| Límites dentro de un motivo | Unidad entera sin relleno: `5m` → «5 min», `42s` → «42 s», `14m 32s` → «14 min 32 s», `30000ms` → «30 s» | «el paso no terminó en 5 min» |
| Valor inválido o negativo | «—» | — |

Verificación obligatoria (REQ-12): un registro con inicio `2026-10-27T05:30:00Z` se ve «26/10 23:30:00» en la celda Inicio (contiene «26/10 23:30») y cuenta en «Ayer» al consultar el 27/10.

---

## Copywriting Contract

| Element | Copy |
|---------|------|
| Primary CTA | «Ejecutar proceso ahora» (en el estado «Con error»: «Ejecutar de nuevo») |
| Empty state heading | «No hay ejecuciones hoy» (variantes por filtro y día abajo) |
| Empty state body | «La primera automática de hoy corre a las {HH:mm}. Si la necesitas antes, usa «Ejecutar proceso ahora».» |
| Error state | «No se pudo cargar el historial. Revisa la conexión con el servidor y vuelve a intentarlo.» + botón «Volver a cargar el historial» |
| Destructive confirmation | Ninguna en esta fase: la única acción, «Ejecutar proceso ahora», corre el mismo ciclo que la automática de cada 15 minutos y no tiene confirmación (igual que la página actual). No hay acciones de borrar, cancelar ni liberar en este panel |

Reglas generales:

- Español de México, de **tú**, en oraciones normales (solo la primera letra en mayúscula). Los mensajes que vienen del servidor se muestran tal cual, aunque estén en otro registro.
- Todo texto que venga del servidor se pinta como nodo de texto de Preact (D-02). Prohibidos `dangerouslySetInnerHTML` e `innerHTML` con datos del API.
- Nada de lo visible usa el vocabulario prohibido de HANDOFF §2 ni nombra al integrador anterior (HANDOFF §1). Se corre el grep de redacción (los patrones de `.claude/hooks/pre-commit-redaction.sh`) sobre todo archivo nuevo o modificado de `public/` antes de cada commit (D-23).
- `{op8}` = primeros 8 caracteres del `operationId`, en mono. `{M}` = total de segmentos. `{empresa}` = nombre de la base de Sage 300.

### Página, encabezados y etiquetas

| Lugar | Texto |
|-------|-------|
| `<title>` | «Panel de ejecución · SageConnect» |
| Contenido estático de `#app` antes de que cargue el JS | «Cargando el panel…» |
| `<noscript>` | «Este panel necesita JavaScript activado en el navegador.» |
| Marca | «SageConnect» |
| Nav (`aria-label`) / único enlace | «Secciones» / «Panel» |
| Insignia de entorno | «Producción» / «Pruebas» (prefijo para lector de pantalla «Entorno del portal: ») |
| Conexión | «Conectando…» / «En línea» / «Sin conexión» |
| `h1` | «Panel de ejecución» |
| Subtítulo | «El proceso corre solo cada {N} minutos. Con el botón lo corres en este momento.» `{N}` sale de `cronExpression` si tiene la forma `*/N * * * *` (o `0 */N * * * *`); con cualquier otra forma: «El proceso corre solo según su programación. Con el botón lo corres en este momento.» |
| Empresa | «Empresa: {empresa} · {nombre}» o «Empresa: {empresa}»; varias: «Empresas: {empresa1}, {empresa2}» |
| Secciones (`aria-label`) | «Estado de la ejecución», «Resumen de hoy» (`h2` oculto), «Historial de ejecuciones» |
| Barra de pasos | `h3` «Pasos de la ejecución»; lista con `aria-label` «Pasos de la ejecución»; encabezado del bloque final con varias empresas «Al final» |
| Mosaicos clave | «Próxima automática», «Última correcta», «Último error», «Servicio de Windows» |
| Resumen | «Ejecuciones hoy», «Correctas», «Con error», «Duración promedio» |
| Historial | `h2` «Historial de ejecuciones»; grupo «Filtrar historial»; chips «Todas», «Botón», «Automáticas», «Con error»; «Día»; opciones «Hoy, {dd/mm}», «Ayer, {dd/mm}», «Últimos 7 días»; «Exportar CSV» / «Exportando…» |
| Columnas | «Inicio», «Origen», «Duración», «Pasos», «Resultado», «Operación», «Detalle» |
| Píldoras | «Correcta», «Con error», «En curso» |
| Botón de despliegue (`aria-label`) | «Pasos de la ejecución de las {HH:mm:ss}» (con «Ayer» y «Últimos 7 días»: «… del {dd/mm} a las {HH:mm:ss}»); el estado lo dice `aria-expanded` |
| Paginación | `nav` «Páginas del historial»; «Página anterior», «Página siguiente», «Página {n}» |
| Pie de tabla | «{a}–{b} de {total} · El historial guarda los últimos 7 días.» |
| Avisos | Botón «Cerrar aviso» |

### Vocabulario de origen (D-10)

| `source` | Columna Origen | Metadatos en curso | Metadatos terminada |
|----------|----------------|--------------------|---------------------|
| `manual` | «Botón» | «iniciada con el botón» | «con el botón» |
| `cron` | «Automática» | «automática» | «automática» |
| Sin dato | «—» | (se omite el tramo) | (se omite el tramo) |

### Estado, botón y ayuda

Los textos exactos de título, metadatos, botón y ayuda de cada estado están en la tabla de «Estados de la página». Ejemplos completos:

- «Última ejecución 11:30:12 · automática · correcta en 2 min 18 s»
- «Operación 7f3c9a2e · iniciada con el botón · 11:38:04 · lleva 1 min 14 s»
- «Operación 4d9e0b71 · automática · 11:45:02 · duró 5 min 51 s»

### Franja de error (S4)

Se arma con frases en este orden, separadas por un espacio:

| Parte | Cuándo | Texto |
|-------|--------|-------|
| A (en 600) | Hay un paso con error | «Paso {n} de {M}, {Nombre}: {motivo largo}.»; con varias empresas: «Paso {n} de {M}, {Nombre} ({empresa}): {motivo largo}.» |
| A' (en 600) | El registro falló sin ningún paso con error (cierre de huecos 25-22, decisión de Yahir del 2026-10-30, «Después del paso N… (Recomendado)») | Dos formas. En un registro cortado (regla 9) en el que empezó al menos un paso: «Después del paso {n} de {M}, {Nombre}: {motivo del registro}.», donde {n} y {Nombre} son los del último paso que empezó y, con varias empresas, «{Nombre} ({empresa})». Si no: «No corrió ningún paso: {motivo del registro}.», que queda solo para cuando no empezó ninguno |
| B | Pasos de esa empresa que no corrieron | Varios: «Los pasos {a} a {b} de {empresa} no corrieron»; uno: «El paso {a} de {empresa} no corrió». Si no hay, se omite |
| C | Resultado del registro en Sage (si el error de A no es el propio registro en Sage) | Con B, después de «; »: «el registro en Sage sí.» / «el registro en Sage también terminó con error.» / «el registro en Sage tampoco corrió.» Sin B: «El registro en Sage sí corrió.» / «El registro en Sage también terminó con error.» / «El registro en Sage no corrió.» |
| B' | Registro cortado (regla 9), en lugar de B y C, y después de la forma «Después del paso…» de A' (cierre de huecos 25-22, WR-102 de 25-REVIEW.md) | «Lo que la ejecución hizo después del corte no quedó registrado.» |
| E | Hay más errores en la misma ejecución | «Hay 1 error más en esta ejecución; ábrela en el historial para verlo.» / «Hay {k} errores más en esta ejecución; ábrela en el historial para verlos.» |
| D | Siempre | «La siguiente ejecución vuelve a correr todos los pasos.» |

Si B no aparece, A cierra con su punto y C va completa. Si el error de A es el registro en Sage, B y C se omiten. Ejemplo (el del diseño): «**Paso 2 de 8, Facturas: el portal no respondió en 30 s.** Los pasos 3 a 7 de COPDAT no corrieron; el registro en Sage sí. La siguiente ejecución vuelve a correr todos los pasos.»

En un registro cortado nunca van B ni C: donde irían, va B', sola y sin «; ». B' también va después de la forma «Después del paso…» de A'. Si A es el registro en Sage o A' es «No corrió ningún paso…», no va ninguna de las tres (cierre de huecos 25-22, WR-102 de 25-REVIEW.md). Ejemplos: «**Paso 2 de 8, Facturas: la ejecución siguió después de soltar el candado.** Lo que la ejecución hizo después del corte no quedó registrado. La siguiente ejecución vuelve a correr todos los pasos.» y «**Después del paso 4 de 8, Pagos: se agotó el tiempo máximo de la ejecución.** Lo que la ejecución hizo después del corte no quedó registrado. La siguiente ejecución vuelve a correr todos los pasos.»

### Motivos de error

El texto amigable sale del mensaje que guardó el servidor. Patrones (sus palabras son centinelas que el código ya trata como fijos):

| Mensaje del servidor | Motivo largo (franja, aviso, columna Detalle y fila de detalle; el CSV usa el mensaje original) | Motivo corto (sub-línea del segmento, mosaico «Último error») |
|----------------------|------------------------------------------------------------------|----------------------------------------------------------------|
| Empieza con `Step timeout after {X}` | «el paso no terminó en {X}» | «tiempo agotado» |
| Contiene `timeout of {N}ms exceeded` | «el portal no respondió en {N/1000} s» | «sin respuesta del portal» |
| Contiene `Request failed with status code {N}` | «el portal respondió con el error {N}» | «error {N} del portal» |
| Empieza con `Child process timeout after {X}` | «el registro en Sage no terminó en {X} y se detuvo» | «tiempo agotado» |
| Contiene `Child process failed with code {N}` | «el registro en Sage terminó con el código {N}» | «código {N}» |
| El registro trae `errors: ['Timeout']` | «se agotó el tiempo máximo de la ejecución» | «tiempo máximo agotado» |
| El registro trae `errors: ['ManualForceRelease']` | «se liberó a mano» | «liberada a mano» |
| El registro trae el texto de pasos incompletos (`Pasos incompletos: la ejecución siguió después de soltar el candado`, cierre de huecos 25-15) (cierre de huecos 25-22, decisión de Yahir del 2026-10-30, ««pasos sin registrar» (Recomendado)») | «la ejecución siguió después de soltar el candado» | «pasos sin registrar» |
| Cualquier otro | El mensaje tal cual (recortado a 200 caracteres con «…» en aviso y franja; completo en la fila de detalle) | Primeros 32 caracteres del mensaje + «…» si es más largo |
| Vacío | «sin detalle del error» | «sin detalle» |

En la fila de detalle, bajo el motivo largo y solo si es distinto, va «Mensaje del servicio: {mensaje original}» en mono 12. `Timeout` y `ManualForceRelease` son códigos internos y nunca se muestran crudos. Por eso la fila de detalle no lleva «Mensaje del servicio» para esos dos códigos ni para el texto de pasos incompletos: el motivo largo ya los dice (cierre de huecos 25-22, WR-102 de 25-REVIEW.md; decisión técnica del orquestador del 2026-10-30).

### Detalle (columna de la tabla)

| Fila | Texto |
|------|-------|
| Correcta | «—» |
| Con error, con paso | «{Nombre}: {motivo largo}»; con varias empresas «{Nombre} ({empresa}): {motivo largo}»; con más errores, se agrega « · y {k} más» |
| Con error, sin paso (en un registro cortado, solo si no empezó ningún paso) (cierre de huecos 25-23, decisión del orquestador del 2026-10-30) | «No corrió ningún paso: {motivo del registro}» |
| Registro cortado (regla 9 de la barra de pasos) sin paso con error, en el que empezó al menos un paso (cierre de huecos 25-23, decisión del orquestador del 2026-10-30) | «Después del paso {n} de {M}, {Nombre}: {motivo largo}»; con varias empresas, «{Nombre} ({empresa})». {n} y {Nombre} son los del último paso que empezó, que manda el servidor en el registro compacto (`afterStep`, `afterCompany` y `afterPosition`) |
| Corte por tiempo o liberación a mano con paso conocido | «{Nombre del paso atorado}: {motivo largo}» |
| En curso | «Paso {n} de {M}: {Nombre}» |

### Detalle de una ejecución (fila desplegada)

| Situación | Texto |
|-----------|-------|
| Línea de datos | «Operación {operationId completo} · {Origen} · {dd/mm/aaaa HH:mm:ss} a {HH:mm:ss} · duró {duración}» (si terminó otro día: «a {dd/mm HH:mm:ss}»; sin origen se omite ese tramo) |
| Cada error | «Paso {n} de {M}, {Nombre}: {motivo largo}.» (con varias empresas, «{Nombre} ({empresa})») |
| Registro cortado sin paso con error (regla 9) (cierre de huecos 25-22, decisión de Yahir del 2026-10-30) | «Después del paso {n} de {M}, {Nombre}: {motivo del registro}.» (la forma de A' de la franja); si no empezó ningún paso, «No corrió ningún paso: {motivo del registro}.» |
| Mensaje original | «Mensaje del servicio: {mensaje}» |
| Registro sin pasos | «Esta ejecución no tiene el detalle de sus pasos.» y, si falló, «No corrió ningún paso: {motivo del registro}.» |
| Cargando | «Cargando pasos…» |
| Falla | «No se pudieron cargar los pasos de esta ejecución.» + botón «Volver a cargar los pasos» |

### Estados vacíos

| Lugar | Encabezado | Cuerpo |
|-------|------------|--------|
| Historial, Todas + Hoy | «No hay ejecuciones hoy» | «La primera automática de hoy corre a las {HH:mm}. Si la necesitas antes, usa «Ejecutar proceso ahora».» Sin próxima: «Si necesitas correr el proceso ahora, usa «Ejecutar proceso ahora».» |
| Historial, cualquier otra combinación | «No hay ejecuciones {filtro} {día}», con {filtro}: Todas → (nada), Botón → «con el botón», Automáticas → «automáticas», Con error → «con error»; {día}: «hoy», «ayer», «en los últimos 7 días». Ejemplos: «No hay ejecuciones con error hoy», «No hay ejecuciones automáticas ayer» | «Cambia el filtro o el día para ver otras ejecuciones.» |
| Estado sin historial | «Listo para ejecutar» | «Todavía no hay ejecuciones registradas.» |
| Barra sin ninguna ejecución | Resumen: «Todavía no hay ejecuciones registradas» | Sub-línea «—» en cada segmento |
| Mosaicos | «No programada», «Sin ejecuciones correctas en los últimos 7 días», «Sin errores en los últimos 7 días» | — |
| Resumen de hoy | «0», «0», «0», «—» | — |

### Carga y fallas de lectura

| Lugar | Texto |
|-------|-------|
| Estado | «Consultando el estado…» |
| Historial | «Cargando historial…» |
| Historial no carga | «No se pudo cargar el historial. Revisa la conexión con el servidor y vuelve a intentarlo.» + «Volver a cargar el historial» |
| Mosaico sin fuente | «Sin datos» |
| Servicio sin respuesta | «Sin respuesta» |
| Pie sin datos del servicio | «Sin datos del servicio» |
| Pie antes de la primera respuesta | «Sin actualizar todavía» |

### Avisos

| Evento | Tipo | Título | Cuerpo | Cierre |
|--------|------|--------|--------|--------|
| Clic aceptado | Información | «Ejecución iniciada» | «Operación {op8}. Te aviso aquí cuando termine.» | Solo, a los 6 s |
| Clic con 409 | Información | «Ya hay una ejecución en curso» | «El panel muestra su avance; el botón se habilita cuando termine.» | Solo, a los 6 s |
| Clic con 429 | Información | «Demasiados intentos seguidos» | «Espera un minuto e inténtalo de nuevo.» | Solo, a los 6 s |
| Clic con 401 | Error | «No se pudo iniciar la ejecución» | «El servicio rechazó la petición de esta página. Recarga la página e inténtalo de nuevo.» | Al cerrarlo |
| Clic con 503 | Error | «No se pudo iniciar la ejecución» | El primer mensaje de `errors` del servidor; sin mensaje: «El servicio no está disponible en este momento. Inténtalo de nuevo en unos minutos.» | Al cerrarlo |
| Clic sin respuesta, respuesta no JSON u otro 5xx | Error | «No se pudo iniciar la ejecución» | «No hubo respuesta del servidor. Revisa la conexión e inténtalo de nuevo.» | Al cerrarlo |
| Termina una del botón sin errores | Éxito | «Ejecución terminada sin errores» | «Operación {op8} · {correctos} de {M} pasos en {duración}.» | Solo, a los 6 s |
| Termina cualquiera con error | Error | «La ejecución terminó con error» | «Operación {op8} · {Nombre}: {motivo largo}.» (varias empresas: «{Nombre} ({empresa})»; sin paso: «Operación {op8} · No corrió ningún paso: {motivo}.»; registro cortado en el que empezó al menos un paso: «Operación {op8} · Después del paso {n} de {M}, {Nombre}: {motivo}.» (cierre de huecos 25-22, decisión de Yahir del 2026-10-30); con más errores: « Hay {k} más en el historial.») | Al cerrarlo |
| Termina una del botón y no se lee su registro | Información | «La ejecución terminó» | «Operación {op8}. Revisa su resultado en el historial.» | Solo, a los 6 s |
| Termina una del botón y el servicio dice que no existe (404) (cierre de huecos 25-18, WR-52 de 25-REVIEW.md) | Error | «La ejecución no terminó» | «Operación {op8}. Se interrumpió antes de terminar, por ejemplo por un reinicio del servicio, y no quedó en el historial.» | Al cerrarlo |
| Falla Exportar CSV | Error | «No se pudo exportar el CSV» | 503: el mensaje del servidor; otro caso: «No hubo respuesta del servidor. Inténtalo de nuevo en unos segundos.» | Al cerrarlo |

### CSV (lo genera el servidor, D-16)

- UTF-8 con BOM, separador coma, fin de línea CRLF, campos entre comillas cuando traen coma, comillas o salto de línea (RFC 4180).
- Encabezados, en este orden: «Inicio», «Fin», «Origen», «Duración», «Duración (s)», «Pasos correctos», «Pasos totales», «Resultado», «Paso con error», «Empresa», «Motivo», «Operación».
- Valores: Inicio y Fin en `dd/mm/aaaa HH:mm:ss` de México; Origen «Botón», «Automática» o «—»; Duración con la regla de duración; Duración (s) entero; Resultado «Correcta» o «Con error»; Paso con error y Empresa del primer error (nombre visible y base); Motivo = **mensaje original** de cada error, unidos con « | » (el CSV es para auditoría y conserva el texto exacto); Operación = `operationId` completo. En un registro cortado entre pasos, «Paso con error» y «Empresa» quedan vacíos (ningún paso falló) y «Pasos correctos» dice hasta dónde llegó: el CSV no lleva la forma «Después del paso…» (cierre de huecos 25-23, decisión del orquestador del 2026-10-30).
- Nombre del archivo: `historial-ejecuciones_{AAAA-MM-DD}_{filtro}.csv`; con «Últimos 7 días», `historial-ejecuciones_{AAAA-MM-DD}_a_{AAAA-MM-DD}_{filtro}.csv`; `{filtro}`: `todas`, `boton`, `automaticas`, `con-error`.

---

## Accesibilidad

- Elementos reales: `<button>` para toda acción, `<a>` solo para navegar, `<label>` envolviendo el `select`. Nada de `div` clicables (la fila del historial es clicable, pero su control accesible es el `<button>` de la celda Inicio).
- Landmarks: `<header>`, `<nav aria-label="Secciones">`, `<main>`, `<footer>`; secciones con nombre (ver Copywriting).
- Títulos: `h1` página → `h2` título de estado (tarjeta de estado), `h2` oculto «Resumen de hoy», `h2` «Historial de ejecuciones» → `h3` «Pasos de la ejecución». El tamaño visual no depende del nivel.
- Regiones vivas: solo los dos contenedores de avisos (assertive para errores, polite para información y éxito), presentes desde el primer render. La tarjeta de estado y la franja **no** son regiones vivas (cambiarían cada 3.5 s con el transcurrido).
- Contraste de texto ≥ 4.5:1 en todos los pares (tabla de Color). Indicadores gráficos y anillo de foco ≥ 3:1.
- El color nunca es la única señal: cada segmento tiene sub-línea de texto; cada píldora y cada punto llevan texto al lado.
- Áreas táctiles ≥ 44×44 px: enlaces de la barra superior, chips, `select`, Exportar CSV, paginación, botones «Volver a cargar…», cerrar aviso (44×44 con márgenes negativos) y filas del historial (44 px de alto). Botón principal 56 px.
- Foco visible: `outline: 2px solid #2563EB; outline-offset: 2px` con `:focus-visible`. El foco no se pierde al cambiar de estado (botones con `aria-disabled`, no `disabled`), al filtrar ni al paginar.
- Teclado: orden de tabulación = orden visual (marca, Panel, botón principal, chips, Día, Exportar CSV, filas, paginación, avisos). Enter y Espacio activan; Esc cierra el aviso que tiene el foco.
- Movimiento reducido (`prefers-reduced-motion: reduce`): sin pulso, sin spinner girando, franja «En curso» fija, chevron sin animación (nunca la tiene) y cuenta regresiva de avisos oculta pero corriendo.
- Tiempo ajustable: los avisos que se cierran solos se pausan con el puntero encima o el foco dentro; su contenido también queda en la tarjeta de estado y el historial.
- Idioma: `<html lang="es">`.
- Reflujo: con zoom de 400 % (320 px de ancho CSS) todo se acomoda en columna; solo la tabla se desplaza en horizontal dentro de su contenedor (excepción de WCAG 1.4.10 para tablas de datos).
- Sin alturas fijas en contenedores de texto (`min-height`, no `height`), para soportar espaciado de texto aumentado.

---

## Responsive

| Ancho | Cambios |
|-------|---------|
| 1024 px o más | Como el diseño: barra superior en una línea, fila de estado con título a la izquierda y botón a la derecha, 4 mosaicos por fila. Los 8 segmentos caben en una sola fila desde unos 1,180 px de ventana; a 1,024 px van 6 por fila y la segunda fila queda incompleta |
| 640 a 1023 px | Los `flex-wrap` hacen su trabajo: el grupo derecho de la barra superior baja de renglón, el bloque del botón baja debajo del título (alineado a la izquierda), los segmentos pasan a varias filas con columnas del mismo ancho (con `auto-fit` la última fila puede quedar incompleta), mosaicos de 2 o 3 por fila; la tabla se desplaza en horizontal |
| Menos de 640 px | `main` con `padding: 16px`; tarjetas con `padding: 16px`; botón principal a todo el ancho; avisos abajo a todo el ancho (`left/right/bottom: 16px`); filtros y controles del historial en varias líneas |

---

## Restricciones técnicas que condicionan la UI

Para el planner y el executor. Todas salen del código actual o de decisiones bloqueadas.

1. **Rutas de archivos estáticos y MIME.** En `src/server.js`, el montaje `/public` fuerza `Content-Type: text/html` a todo archivo, y helmet manda `X-Content-Type-Options: nosniff` (helmet 8, activo por omisión): un script o una hoja de estilos servidos desde `/public/vendor/…` o `/public/css/…` serían bloqueados por el navegador. El único montaje con MIME por extensión es `/js` (de `public/js/`); ahí `.mjs` y `.js` salen como `application/javascript` y `.css` como `text/css` (verificado con `send` 0.19.0 / `mime` 1.6.0). D-01 (corregido el 2026-10-27) lo fija: librería en `public/js/vendor/` y archivos del panel (JS y CSS) en `public/js/panel/`, servidos por el montaje `/js` que ya existe; no se agregan montajes en `src/server.js`. Una prueba pide cada archivo del panel y comprueba su `Content-Type`.
2. **No cargar `public/js/shared.js` en esta página.** Su `apiCall()` llama a `showToast()` ante una falla de red, y `showToast()` usa `bootstrap.Toast`, que deja de existir aquí: lanzaría `ReferenceError` en el peor momento. Además pesa 14,367 bytes del presupuesto. El panel tiene su propio `fetch` que replica `resolveApiKey()` (primero `<meta name="x-app-key">`, después `localStorage` `sageconnect_api_key`) y manda sus fallas a los avisos del panel.
3. **La llave depende de un `</head>` literal.** `serveHtmlWithKey()` inyecta `<meta name="x-app-key">` antes de `</head>`; el cascarón HTML debe conservarlo escrito tal cual o el disparo responde 401.
4. **Import map.** `hooks.module.js` (10.29.8) importa `"preact"` con especificador desnudo. Se resuelve con `<script type="importmap">` antes del primer módulo, sin editar el archivo copiado (su SHA-256 debe seguir igual al registrado, D-01). htm se ata con `htm.bind(h)`.
5. **Presupuesto de 90 KB** (contado como 90,000 bytes, sin comprimir; los archivos de licencia no cuentan porque la página no los carga; en esta tabla, 1 KB = 1,000 bytes):

| Parte | Presupuesto |
|-------|-------------|
| `ejecucion.html` (cascarón: `head`, import map, `#app`, `noscript`) | ≤ 4 KB |
| CSS propio (tokens + componentes) | ≤ 14 KB |
| JS propio del panel (componentes, estado, formatos, motivos, iconos) | ≤ 38 KB |
| Librería copiada (Preact 10.29.8: 11,693 + 3,647; htm 3.1.1: 1,207 bytes) | 16,547 bytes medidos |
| **Total** | **≤ 72,547 bytes** (17,453 bytes de margen bajo 90,000) |

Reasignado el 2026-10-28 por decisión de Yahir (checkpoint de 25-08): los objetivos y topes duros vigentes por plan están en la tabla «Presupuesto de peso de la fase» de 25-09 a 25-12 (cascarón ≤ 1,500; JS propio ≤ 47,900; página ≤ 79,947); en ese checkpoint el límite de 80,000 bytes no cambió. Ver 25-08-SUMMARY.md.

Ampliado el 2026-10-28 al ejecutar 25-11, con la autorización de Yahir del 2026-10-28 (checkpoint de 25-08, respuesta textual «Reasignar y permitir 90 KB (Recomendado)»): el límite de la página pasa de 80,000 a 90,000 bytes y el tope de JS propio al cerrar 25-11 de 47,900 a 49,600 (página ≤ 81,647). Ver 25-11-SUMMARY.md.

Los comentarios cuentan: el razonamiento largo va en PLAN/SUMMARY, no en los archivos de `public/`.

6. **Sin peticiones a otros dominios.** Preact contiene las URI de espacio de nombres `http://www.w3.org/2000/svg`, `…/1999/xhtml` y `…/1998/Math/MathML`; son identificadores, no peticiones. La verificación es la lista de peticiones de la página (DevTools o prueba), no un grep crudo de «http».
7. **Texto siempre como texto** (D-02). El grep de `innerHTML` y `dangerouslySetInnerHTML` se corre sobre los archivos propios del panel y excluye la librería copiada (Preact implementa esa propiedad; el panel tiene prohibido usarla).
8. **Movimiento reducido acotado.** Ver bloque de tokens: lista cerrada de animaciones decorativas; nunca `* { animation: none }`.
9. **Fechas con `formatToParts`** (sección de formatos).
10. **Claves de lista estables:** filas del historial por `operationId + "|" + finishedAt`; avisos por id propio; segmentos por clave de paso + empresa. Las filas del historial y su fila de detalle van en un solo arreglo plano con clave y sin huecos, no en un arreglo por fila (Preact empareja esos arreglos por posición y recrea las filas): así Preact las empareja por clave y el foco no se pierde al recargar con una ejecución nueva arriba (cierre de huecos 25-19, WR-57 de 25-REVIEW.md).
11. **Nunca se muestra el id de empresa del portal** (regla 8 de la barra de pasos).
12. **Pruebas de lo que vive en el navegador.** REQ-9, REQ-10 y REQ-12 piden pruebas de funciones (resumen, filtros/páginas, formato y corte de «Ayer»). Las funciones puras de la página (formatos, cortes de día, derivación de pasos, motivos) deben quedar en módulos que Jest pueda importar; el plan decide cómo (por ejemplo, módulos puros sin dependencias de DOM probados con el soporte de ES modules de Jest, o la lógica compartida del lado del servidor).
13. **Orden del historial.** El API debe devolver los registros por `startedAt` descendente para que la paginación del servidor y el orden de la tabla coincidan.
14. **Detalle con `operationId` repetido.** Como puede haber dos registros con el mismo `operationId`, el plan define cómo `GET /api/schedule/history/:operationId` los distingue (por ejemplo, devolver todos, del más reciente al más antiguo, y que la página elija el de su `finishedAt`).
15. **Resumen de hoy en el servidor.** «Resumen de hoy» necesita todas las ejecuciones del día (unas 96 o más con el cron cada 15 min), pero D-15 limita `pageSize` a 50: el plan debe agregar un agregado del lado del servidor (conteos y duración promedio para el rango [from, to) que manda la página) en vez de paginar en el cliente.

---

## Reconciliación con el diseño aprobado

Diferencias deliberadas entre el lienzo y este contrato. La columna «Diseño» documenta el valor del lienzo y **no se usa** en la implementación.

| Tema | Diseño (no se usa) | Contrato | Motivo |
|------|--------------------|----------|--------|
| Tamaños de letra | Seis tamaños | Cuatro: 12, 14, 16, 22. Los textos de 13 px pasan a 14 px (controles y contenido: chips, «Día», Exportar CSV, nombres de paso, resumen de pasos, cuerpo de avisos, número de operación, «Empresa:») o a 12 px (metadatos: servidor, conexión y reloj de la barra superior, rango de páginas); el `h3` de 15 px pasa a 16 px | Escala tipográfica de 4 tamaños |
| Pesos | Cuatro pesos | Dos: 400 y 600 (el 700 pasa a 600; el 500 del nav inactivo pasa a 400) | Máximo 2 pesos |
| Interlineado | 1.45 global | 20 px (Body), 16 px (Label), 24 px (Heading), 28 px (Display) | Alineado a la retícula; Body queda prácticamente igual |
| Espaciado | Valores que no eran múltiplo de 4 | Cada uno al múltiplo de 4 más cercano (diferencia ≤ 2 px; los empates de 10 van a 8 y los de 14 a 16); los de 20 y 28 pasan a 24 y 32; ver tabla de detalle | Retícula de 4 px |
| Anillo de foco | 3 px `#93C5FD` | 2 px `#2563EB` | El del diseño da 1.80:1 sobre blanco; debe ser ≥ 3:1 |
| Botón cerrar aviso | 32×32 | 44×44 con márgenes negativos | Área táctil ≥ 44 px |
| Reloj de la barra superior y «Hora del servidor» | Con segundos | `HH:mm` | Con un solo tick de 3.5 s (D-19), un reloj con segundos saltaría de 3 en 3 o de 4 en 4 |
| «Actualizado hace 3 s» | Relativo | «Actualizado a las {HH:mm:ss}» | Con el tick de 3.5 s el relativo diría casi siempre «hace 0 s» |
| Fila en curso del historial | Cuenta en el rango («1–10 de 50») | Fija arriba de la página 1, fuera del rango («1–10 de 49») | La paginación es del servidor y no conoce la ejecución en curso |
| «Ejecuciones hoy» con una en curso | La cuenta | No la cuenta | Correctas + Con error = Ejecuciones hoy, comprobable en la prueba de REQ-9 |
| Insignia «Pruebas» | No aparece | Ámbar `#92400E` sobre `#FEF3C7` | Distinguir pruebas de producción a simple vista |
| `title` del 8.º segmento | Nombre del ejecutable | Clave del paso, `startChildProcess` | Igual que en las bitácoras, como los otros 7 |
| Nav | «Órdenes de compra» y «Pagos» enlazados | No se dibujan en esta fase | Sus pantallas no existen todavía |
| Botón «Soporte» | Presente | No se dibuja | Fuera de alcance (fase posterior) |
| Glifos «✕», «‹», «›» | Caracteres | SVG en línea | No dependen de la fuente |
| Franja de error | `role="alert"` | Sin rol vivo | El aviso de error ya lo anuncia; evita doble anuncio y el anuncio al cargar |
| Regla de movimiento reducido | `* { animation: none !important }` | Lista cerrada | La global impediría que los avisos se cierren solos |
| Motivo de ejemplo «el portal no respondió en 300 s» | Mezcla el tiempo del paso con el del portal | Motivos separados (tabla de motivos) | El texto debe decir qué tiempo se agotó |

Detalle de espaciado y tamaños (diseño → contrato): gap de la marca 10 → 8; padding horizontal de enlaces del nav, chips y Exportar CSV 14 → 16; insignia de entorno 3/10 → 4/12; margen bajo el `h1` 2 → 4; padding de tarjeta de estado 22 → 24; gap interno de la tarjeta de estado 20 → 24; gap punto–título 10 → 8; gap botón–ayuda 6 → 8; padding horizontal del botón principal 28 → 32; gap icono–etiqueta del botón 10 → 8; padding horizontal de franja de error, mosaicos clave y avisos 14 → 16; gap entre segmentos 14/10 → 16/8; separación barra–texto del segmento 6 → 8; padding de mosaicos del resumen 14/16 → 16/16; cabecera del historial 14/16 → 16/16; padding horizontal del `select` 10 → 12; gap del icono de Exportar CSV 6 → 8; `th` 10/16 → 8/16; `td` 11/16 → 12/16; píldoras 2/10 → 0/8 con interlineado de 20; gap del punto de la píldora 6 → 4; fila de paginación 10/16 → 8/16; gap entre avisos 10 → 8; avisos `top` 76 → 72 y ancho 380 → 384; cuenta regresiva 3 → 4; mosaico de la marca 30 → 32 e icono 18 → 20; punto de estado 11 → 12; punto de píldora 6 → 8; rayado de «No corrió» 5/10 → 4/8; expansión del pulso 9 → 8; sombra de avisos 0/10/28 → 0/8/24; iconos de 15 y 18 → 16 y 20.

---

## Supuestos y decisiones de este contrato

| Id | Decisión | Por qué / qué falta |
|----|----------|---------------------|
| A-01 | «Órdenes de compra» y «Pagos» no se dibujan en esta fase; el nav solo tiene «Panel» | Sus pantallas no existen; ver Barra superior |
| A-02 | Escala de 4 tamaños y 2 pesos | Reconciliación |
| A-03 | Espaciado en retícula de 4 px con 12 px como única excepción | Reconciliación |
| A-04 | Anillo de foco `#2563EB` de 2 px | Contraste 1.80 → 5.17 |
| A-05 | Botón cerrar aviso de 44×44 | Área táctil |
| A-06 | Relojes en `HH:mm` y «Actualizado a las {HH:mm:ss}» | Un solo tick de 3.5 s (D-19) |
| A-07 | La fila en curso no cuenta en el rango ni en «Ejecuciones hoy» | Paginación del servidor; aritmética comprobable |
| A-08 | Ámbar solo para la insignia «Pruebas» | Seguridad operativa |
| A-09 | «Empresa: COPDAT · {nombre}» requiere que `/api/system/info` entregue el nombre de la empresa (variable `NOMBRE`, no es secreto). Si el plan no lo agrega, se muestra «Empresa: COPDAT» | D-18 lista solo las bases |
| A-10 | Motivos amigables para 8 patrones conocidos (el 8.º, pasos incompletos, en el cierre de huecos 25-22); el original va en la fila de detalle; el CSV conserva el original | Los mensajes del servidor son técnicos y en inglés |
| A-11 | Confirmado en D-01 (corregido): librería en `public/js/vendor/` y panel en `public/js/panel/`, sin montajes nuevos | `/public/*` sale como `text/html` con `nosniff` |
| A-12 | No se carga `shared.js` en esta página | Su `showToast()` depende de Bootstrap |
| A-13 | Confirmado en D-01 (corregido): Preact 10.29.8 es MIT y htm 3.1.1 es Apache-2.0; los dos cumplen el «MIT o equivalente» del SPEC y cada uno lleva su `LICENSE` junto al archivo | Licencias verificadas en los tarballs oficiales |
| A-14 | Botones deshabilitados con `aria-disabled` y no con `disabled` | Conservar el foco del teclado |
| A-15 | Fechas: `dd/mm` dentro de la ventana de 7 días; `dd/mm/aaaa` en CSV y en la fila de detalle | El criterio de REQ-12 usa «26/10 23:30»; D-07 fija `dd/mm/aaaa` para la fecha completa |
| A-16 | Dos regiones vivas (assertive para errores, polite para lo demás) | Anuncios confiables sin anidar regiones |
| A-17 | Los avisos se cierran con `animationend` de la cuenta regresiva CSS, no con `setTimeout` | D-19 «no hay otro temporizador»; además se pausan solos |
| A-18 | Filas con clave `operationId + finishedAt`; el plan define cómo el detalle distingue registros con el mismo `operationId` | El corte por tiempo deja dos registros |
| A-19 | Presupuesto contado como 90,000 bytes sin los archivos de licencia (80,000 hasta 25-11; ver la restricción 5) | Lectura conservadora del SPEC |
| A-20 | `title` de cada segmento = clave del paso | Coincide con las bitácoras |
| A-21 | Una sola fila abierta a la vez; la fila en curso no se despliega | Tabla compacta, sin pedidos de más |
| A-22 | Respuestas del clic distinguidas por código HTTP | La página de la fase 23 trataba cualquier error como «ya está corriendo» |
| A-23 | 503 en la consulta de estado = estado «El servicio no está disponible» con el mensaje del servidor; el panel no escribe por su cuenta textos sobre la licencia | HANDOFF §2: lenguaje neutral; el texto lo controla el servidor |
| A-24 | Registro cortado: los pasos después del corte se ven «—» y la franja lleva una sola frase en lugar de B y C | Decisión de Yahir del 2026-10-30, «Después del corte (Recomendado)» (WR-102 de 25-REVIEW.md, cierre de huecos 25-22): la ejecución siguió después de soltar el candado y sus pasos ya no se registraron; decir que no corrieron puede llevar a repetir a mano lo que ya se hizo |
| A-25 | Corte entre pasos: «Después del paso {n} de {M}, {Nombre}: …» en la franja, el aviso y la fila desplegada; el texto de pasos incompletos con su fila en el catálogo (corto «pasos sin registrar») | Decisiones de Yahir del 2026-10-30, «Después del paso N… (Recomendado)» y ««pasos sin registrar» (Recomendado)» (cierre de huecos 25-22) |
| A-26 | Sin «Mensaje del servicio» para los textos de corte; un registro cortado se resume sin la duración | La UI-SPEC ya prohibía mostrar crudos `Timeout` y `ManualForceRelease` (decisión técnica del orquestador del 2026-10-30), y un corte es una ejecución terminada con error (corrección del revisor de planes). Ninguna de las dos agrega texto (cierre de huecos 25-22) |
| A-27 | Columna Detalle de un corte entre pasos: «Después del paso {n} de {M}, {Nombre}: …»; el registro compacto del servidor trae el último paso que empezó y el CSV no cambia | Decisión del orquestador del 2026-10-30: es la misma de Yahir, «Después del paso N… (Recomendado)», en el último lugar donde faltaba (cierre de huecos 25-23). El CSV no decía «No corrió ningún paso», y su «Paso con error» es el del primer error (D-16): ponerle un paso que no falló cambiaría su significado. |

---

## Fuera de alcance en la UI

- Pantallas de Órdenes de compra y Pagos (solo se dejan reutilizables los tokens y componentes genéricos).
- Botón «Soporte» y la clave de soporte.
- Bitácora en vivo (quitada del diseño el 2026-10-22).
- Conteos por paso («12 facturas descargadas»).
- Banner de licencia y barra lateral de `shared.js`; enlaces a las páginas anteriores.
- Modo oscuro, impresión, idioma distinto del español.

---

## Trazabilidad

| Requisito o decisión | Dónde lo cubre este contrato |
|----------------------|------------------------------|
| REQ-1 resultado según pasos | Estados (S4), barra de pasos, columna Resultado, franja de error |
| REQ-2 pasos que no corrieron | Reglas de derivación 3–5 y regla 9 (registro cortado; cierre de huecos 25-22, WR-102 de 25-REVIEW.md); «Pasos» = «2 de 8» en el caso de `downloadCFDI` con el importador correcto |
| REQ-3 origen | Vocabulario de origen, metadatos, columna Origen, chips Botón y Automáticas |
| REQ-4 7 días | Selector de día, «El historial guarda los últimos 7 días.» |
| REQ-5 el historial nunca detiene una ejecución | Fail-safe del panel (S5 y S6, botón habilitado); el resto es del servidor |
| REQ-6 datos del servicio | Barra superior (insignia, servidor) y pie |
| REQ-7 estado y botón | Estados de la página, botón principal, clic en el botón |
| REQ-8 pasos en vivo | Barra de pasos, tick de 3.5 s |
| REQ-9 información clave y resumen | Mosaicos de información clave, resumen de hoy |
| REQ-10 historial, filtros, páginas, CSV | Historial, CSV; columna Detalle de un corte entre pasos (A-27; cierre de huecos 25-23, decisión del orquestador del 2026-10-30) |
| REQ-11 el inicio abre el panel | Marca y «Panel» apuntan a `/ejecucion.html` (la redirección de `/` es del servidor) |
| REQ-12 avisos y hora de México | Avisos, reglas de aviso, formatos |
| D-01, D-03 | Design System, restricciones técnicas 1, 4 y 5 |
| D-02, D-23 | Copywriting (reglas generales), restricción 7 |
| D-04 | Filas desplegables y fila de detalle |
| D-05, D-06 | Reglas de aviso, avisos |
| D-07, D-17 | Formatos, cortes de día |
| D-10 | Vocabulario de origen («—» sin dato) |
| D-15, D-16 | Historial, detalle, CSV |
| D-18 | Insignia de entorno, pie, A-09 |
| D-19, D-20, D-21 | Ciclo de consulta, estados S2/S3/S5/S6 |
| D-22 | Barra de pasos (agrupación por empresa) |

---

## Registry Safety

shadcn no se usa (no hay `components.json` y el stack no es React con compilación). El único código de terceros entra copiado desde npm; se revisó con los patrones de la compuerta (`fetch(`, `XMLHttpRequest`, `sendBeacon`, `process.env`, `eval(`, `new Function`/`Function(`, `import(` dinámico, URLs externas, más `WebSocket`, `postMessage`, `localStorage`, `document.cookie`). Fuente: tarballs oficiales de `registry.npmjs.org`, cuya integridad sha512 coincide con la publicada por npm; los SHA-256 de abajo son de los archivos extraídos de esos tarballs y coinciden byte a byte con el espejo de jsDelivr.

| Registry | Blocks Used | Safety Gate |
|----------|-------------|-------------|
| shadcn official | Ninguno (no aplica) | not required |
| npm — `preact@10.29.8` (MIT), **la que se usa** (D-01) | `dist/preact.module.js` (11,693 bytes, sha256 `c30e721ebfdc6e2ad4c18c14d2dfb82667829c8aec27de1207774e3fc16858a8`); `hooks/dist/hooks.module.js` (3,647 bytes, sha256 `a6ee626f2d01570592dd569a792e3f050154aa02890eead8c223fa3ed5aa3d5a`) | view passed — no flags — 2026-10-27 |
| npm — `htm@3.1.1` (Apache-2.0), **la que se usa** (D-01) | `dist/htm.module.js` (1,207 bytes, sha256 `ab33dd3f38059b9be4d5f5350128eefb2356639c4e0bbe9d9e8b3ba75847e9e4`) | view passed — no flags — 2026-10-27 |
| npm — `preact@11.1.0` (MIT), **descartada** (D-01: publicada el 2026-10-27; 11.0.0 del 2026-09-30) | No se copia ningún archivo. Revisados: `dist/preact.mjs` (12,088 bytes, sha256 `25288b8d9d60f7885df6c487a813a495e98c9addbeaf7c0e8f59683c71d426b5`); `hooks/dist/hooks.mjs` (3,636 bytes, sha256 `24231102dc3e509c9c657bca591524e348eb8a5272c9d40538faef9beeeb654c`) | view passed — no flags — 2026-10-27 · descartada, no se usa |

Notas de la revisión:

- Las únicas cadenas `http://` en Preact son las URI de espacio de nombres de W3C (SVG, XHTML, MathML); no producen peticiones.
- `innerHTML` y `dangerouslySetInnerHTML` aparecen en Preact porque implementa esa propiedad; no es una señal contra la librería, y el panel tiene prohibido usarla (D-02).
- Los `hooks` importan `"preact"` con especificador desnudo (import map, restricción 4).
- Al copiar los archivos, el plan registra su SHA-256 (D-01). Si no coincide con esta tabla, se repite la revisión antes de usarlos. Junto a cada archivo va su `LICENSE` (MIT de Preact; Apache-2.0 de htm, sin `NOTICE` en el paquete).

---

## Checker Sign-Off

- [x] Dimension 1 Copywriting: FLAG (no bloqueante; atendido en esta revisión)
- [x] Dimension 2 Visuals: PASS
- [x] Dimension 3 Color: PASS
- [x] Dimension 4 Typography: PASS
- [x] Dimension 5 Spacing: FLAG (no bloqueante; atendido en esta revisión)
- [x] Dimension 6 Registry Safety: PASS

**Approval:** approved 2026-10-28 (gsd-ui-checker: 0 BLOCK, 2 FLAG). Los dos FLAG se atendieron en la revisión del 2026-10-28: sincronía con D-01 y D-03 corregidas (versiones, rutas y presupuesto), botón principal a 320 px, `box-sizing` y anchos reales de la barra de pasos, justificación reforzada de la excepción de 12 px, reintento acotado de lecturas secundarias y «El panel vuelve a intentarlo solo.» en S6, y precisiones de punto focal, hora del servidor, resumen de hoy y contraste del punto gris.
