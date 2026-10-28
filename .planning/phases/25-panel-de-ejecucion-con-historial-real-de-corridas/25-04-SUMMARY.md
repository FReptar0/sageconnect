---
phase: 25-panel-de-ejecucion-con-historial-real-de-corridas
plan: 04
subsystem: ui
tags: [preact, htm, vendor, integridad, sha256, jest]

requires: []
provides:
  - "public/js/vendor/preact.module.js: Preact 10.29.8 sin editar (11,693 bytes)"
  - "public/js/vendor/hooks.module.js: preact/hooks 10.29.8 sin editar (3,647 bytes; importa 'preact' con especificador desnudo, lo resuelve el import map de 25-09)"
  - "public/js/vendor/htm.module.js: htm 3.1.1 sin editar (1,207 bytes)"
  - "public/js/vendor/LICENSE-preact.txt (MIT) y LICENSE-htm.txt (Apache-2.0)"
  - "tests/panel/vendor-integridad.test.js: V-01..V-03 vigilan tamaño y SHA-256"
affects: [25-09, 25-10, 25-11, 25-12]

tech-stack:
  added: ["preact 10.29.8 (copiado en public/js/vendor, no es dependencia npm)", "htm 3.1.1 (copiado en public/js/vendor, no es dependencia npm)"]
  patterns:
    - "Código de terceros copiado del tarball oficial, verificado con sha512 del tarball contra npm y SHA-256 por archivo contra la UI-SPEC; una prueba de Jest falla si cambia un byte"

key-files:
  created:
    - public/js/vendor/preact.module.js
    - public/js/vendor/hooks.module.js
    - public/js/vendor/htm.module.js
    - public/js/vendor/LICENSE-preact.txt
    - public/js/vendor/LICENSE-htm.txt
    - tests/panel/vendor-integridad.test.js
  modified: []

key-decisions:
  - "25-04: la librería del panel (Preact 10.29.8 + htm 3.1.1) vive copiada en public/js/vendor con SHA-256 vigilado por tests/panel/vendor-integridad.test.js; package.json no cambia"

patterns-established:
  - "Vendor sin editar: si V-01..V-03 fallan, no se cambia el valor esperado; se repite la revisión de 25-UI-SPEC «Registry Safety»"

requirements-completed: [REQ-25-07, REQ-25-08, REQ-25-10]

duration: 3min
completed: 2026-10-28
---

# Fase 25 Plan 04: Librería del panel copiada y vigilada — Resumen

**Preact 10.29.8 y htm 3.1.1 copiados en `public/js/vendor/` desde los tarballs oficiales de npm, con sha512 del tarball y SHA-256 de cada archivo idénticos a los registrados, sus licencias al lado y una prueba que falla si alguien los edita.**

## Rendimiento

- **Duración:** ~3 min (descarga 2026-10-28T15:58:24Z → comparación 15:59:20Z)
- **Tareas:** 2/2
- **Archivos creados:** 6

## Tarea 1 — punto de control (decisión)

Pregunta que el orquestador le presentó a Yahir, textual:

> ¿autorizas descargar preact-10.29.8.tgz y htm-3.1.1.tgz de registry.npmjs.org a una carpeta temporal fuera del repo, verificar su sha512 contra npm y el SHA-256 de cada archivo contra los valores de 25-UI-SPEC «Registry Safety», y copiar solo 3 módulos + 2 licencias a public/js/vendor/? No se instala nada, no se ejecuta código del paquete y package.json no cambia.

Respuesta de Yahir, textual: **«aprobar»**

La red se usó solo después de esa respuesta. Antes de pedirla, los valores de verificación ya estaban en la UI-SPEC (`grep -c c30e721e… 25-UI-SPEC.md` ≥ 1).

## Tarea 2 — descarga, verificación y copia

Las descargas fueron a carpetas nuevas (`mktemp -d`) dentro de una carpeta temporal de la sesión, fuera del repo; la extracción, a otras carpetas nuevas, y solo de las cinco rutas de la tabla. No se ejecutó ni se cargó nada del paquete (sin `npm install`, sin scripts, sin `require`): solo `openssl`, `shasum`, `wc`, `grep` y `cp`.

### Integridad sha512 de los tarballs

| Tarball | Tamaño | Publicada (`npm view … dist.integrity`) | Calculada (`openssl dgst -sha512 -binary \| openssl base64 -A`) |
|---|---|---|---|
| `preact-10.29.8.tgz` | 407,547 B | `sha512-ej2aVZ+vZ8WO7tvlQWRM9N63A0KzF9q4mWJfDUHgYaIofWY9hu74QdnQrjoPMmZi2/nZ5gN0bJCQF49xQqx09Q==` | `sha512-ej2aVZ+vZ8WO7tvlQWRM9N63A0KzF9q4mWJfDUHgYaIofWY9hu74QdnQrjoPMmZi2/nZ5gN0bJCQF49xQqx09Q==` |
| `htm-3.1.1.tgz` | 28,437 B | `sha512-983Vyg8NwUE7JkZ6NmOqpCZ+sh1bKv2iYTlUkzlWmA5JD2acKoxd4KVxbMmxX/85mtfdnDmTFoNKcg5DGAvxNQ==` | `sha512-983Vyg8NwUE7JkZ6NmOqpCZ+sh1bKv2iYTlUkzlWmA5JD2acKoxd4KVxbMmxX/85mtfdnDmTFoNKcg5DGAvxNQ==` |

Idénticas en los dos.

### SHA-256 y tamaño medidos (en el destino; también en el blob de git con `git show HEAD:… | shasum -a 256`)

| Archivo | Bytes | SHA-256 | ¿Igual a la UI-SPEC? |
|---|---|---|---|
| `public/js/vendor/preact.module.js` | 11693 | `c30e721ebfdc6e2ad4c18c14d2dfb82667829c8aec27de1207774e3fc16858a8` | Sí |
| `public/js/vendor/hooks.module.js` | 3647 | `a6ee626f2d01570592dd569a792e3f050154aa02890eead8c223fa3ed5aa3d5a` | Sí |
| `public/js/vendor/htm.module.js` | 1207 | `ab33dd3f38059b9be4d5f5350128eefb2356639c4e0bbe9d9e8b3ba75847e9e4` | Sí |

Total librería: 16,547 bytes. Licencias: `head -1 LICENSE-preact.txt` → `The MIT License (MIT)`; `grep -c "Apache License" LICENSE-htm.txt` → 4.

### Revisión de patrones

- `grep -n "fetch(\|XMLHttpRequest\|sendBeacon\|eval(\|new Function\|WebSocket\|postMessage\|localStorage\|document.cookie\|import("` sobre los tres `.module.js`: **sin coincidencias**.
- Revisión adicional (`process.env`, `Function(`, URLs): solo las URI de espacio de nombres de W3C en `preact.module.js` (`http://www.w3.org/2000/svg`, `http://www.w3.org/1998/Math/MathML`, `http://www.w3.org/1999/xhtml`), ya conocidas; no producen peticiones.
- Único `import` de los tres: `hooks.module.js` → `from"preact"` (especificador desnudo, esperado).

### Comando de peso

```
19174 public/ejecucion.html
11693 public/js/vendor/preact.module.js
3647 public/js/vendor/hooks.module.js
1207 public/js/vendor/htm.module.js
HTML 19174 CSS 0 JS-PROPIO 0 LIBRERIA 16547 TOTAL 35721 (menos de 80000)
```

Sale con 0, `LIBRERIA 16547` exactos (tope de este plan). El `ejecucion.html` medido es el actual, que reemplaza 25-09.

### Pruebas

- `npx jest tests/panel/vendor-integridad.test.js`: 3/3 en verde (V-01..V-03).
- Comando de comparación de la regla 4 (2026-10-28T15:59:20Z), una sola corrida: **`MISMO-CONJUNTO`** (57 suites, 871 pruebas, 863 en verde, 7 en rojo, todas de la línea base). Sin re-corridas.
- `git diff --stat package.json package-lock.json`: vacío.

## Commits de las tareas

1. **Tarea 1: aprobar la descarga** — sin commit (punto de control; respuesta «aprobar»)
2. **Tarea 2: librería** — `d5c34c2` (feat) cinco archivos de `public/js/vendor/`
3. **Tarea 2: prueba** — `f350032` (test) `tests/panel/vendor-integridad.test.js`

Antes de cada commit se corrió a mano, sobre `git diff --cached` y los nombres preparados, el grep de HANDOFF §1, los patrones del hook de redacción y los términos de HANDOFF §2 (los hooks están apagados en esta sesión): sin coincidencias.

## Desviaciones del plan

Ninguna: el plan se ejecutó como estaba escrito.

## Notas para planes siguientes

- Los módulos copiados tienen 1 o 2 líneas y no hay `.gitattributes` en el repo. Un checkout en Windows con `core.autocrlf=true` agregaría un CR al final de línea y V-01..V-03 fallarían en esa copia, aunque el JavaScript siga funcionando igual. En esta Mac `core.autocrlf` no está puesto y el blob guardado tiene los bytes exactos. Si alguien corre `npm test` en Windows, la regla `public/js/vendor/*.js -text` en `.gitattributes` lo resuelve; queda fuera del alcance de este plan.

## Known Stubs

Ninguno.

## Self-Check: PASSED

- Los seis archivos creados existen en el disco.
- `d5c34c2` y `f350032` existen en `git log`.
