---
phase: 25-panel-de-ejecucion-con-historial-real-de-corridas
plan: 03
subsystem: api
tags: [system-info, build, version, entorno, redireccion, jest]

requires: []
provides:
  - "src/utils/BuildInfo.js: readBuildInfo(rootDir) → {version, build} y portalEnvFromUrl(url) → 'pruebas'|'produccion', sin lanzar"
  - "GET /api/system/info: lista cerrada de siete campos (version, build, host, portalEnv, companies, companyName, timezone), pública como /tenants"
  - "GET / redirige (302) a /ejecucion.html"
affects: [25-10, 25-11]

tech-stack:
  added: []
  patterns:
    - "Dato de arranque leído una vez al cargar el módulo y congelado con Object.freeze; la raíz del servicio sale de __dirname, no del directorio de trabajo"
    - "Respuesta pública con lista cerrada de campos (sin spread de config) y prueba contra cada valor secreto de la configuración simulada"

key-files:
  created:
    - src/utils/BuildInfo.js
    - tests/api/system-info.test.js
    - tests/api/panel-pages.test.js
  modified:
    - src/routes/system-routes.js
    - src/server.js
    - docs/ONBOARDING.md
    - docs/OPERATIONS.md
    - README.md
    - docs/DEPLOYMENT.md

key-decisions:
  - "25-03: /api/system/info expone companyName (NOMBRE) como séptimo campo, fuente de «Empresa: COPDAT · {nombre}» (A-09 de 25-UI-SPEC); exposición aceptada en T-25-12"
  - "25-03: build se lee de .git/HEAD → referencia suelta → packed-refs (< 1 MB); si .git no es carpeta (worktree), la referencia trae '..' o el sha no son 40 hexadecimales, build es null"

patterns-established:
  - "BuildInfo: lectura de archivos del servicio que nunca lanza; null por campo"

requirements-completed: [REQ-25-06, REQ-25-11]

duration: 3min
completed: 2026-10-28
---

# Fase 25 Plan 03: /api/system/info y el panel como página de inicio — Resumen

**`GET /api/system/info` con versión, build instalado, servidor, entorno del portal, empresas, nombre de la empresa y zona, sin ningún valor secreto; y `/` redirige ahora a `/ejecucion.html`.**

## Rendimiento

- **Duración:** ~3 min
- **Inicio:** 2026-10-28T15:53:17Z
- **Fin:** 2026-10-28T15:56Z
- **Tareas:** 2
- **Archivos:** 3 creados, 6 modificados

## Pre-vuelo de hooks

```
$ [ "${SAGECONNECT_HOOKS_BYPASS:-0}" = "1" ] && echo BYPASS-ACTIVO || echo BYPASS-AUSENTE
BYPASS-ACTIVO
```

Con los cinco hooks apagados, sus chequeos se hicieron a mano antes de cada uno de los cinco commits: el grep de HANDOFF §1 sobre `git diff --cached` (`OK` en los cinco) y los patrones de `PATTERNS` de `.claude/hooks/pre-commit-redaction.sh`, más cada término de HANDOFF §2 que el hook no trae, sobre el diff y los nombres preparados (sin coincidencias en los cinco). Always-on revisado a mano: ningún temporizador, listener ni descriptor abierto nuevo; la lectura de versión y build ocurre una vez al cargar `system-routes.js`.

## Logros

- `src/utils/BuildInfo.js`: `readBuildInfo` (versión de `package.json`, commit corto de `.git/HEAD` por referencia suelta o `packed-refs`) y `portalEnvFromUrl`, con todo en try/catch.
- `GET /api/system/info` en `src/routes/system-routes.js`, debajo de `/license`, con el mismo acceso que `/tenants`.
- `src/server.js`: solo las dos líneas de la redirección de `/` (diff de 4 líneas: 2 quitadas y 2 agregadas).
- ONBOARDING, OPERATIONS, README y la tabla de verificación de DEPLOYMENT dicen que `/` abre el panel.

## Pruebas

| Caso | Descripción | Resultado |
|------|-------------|-----------|
| I-01 | 200, success y exactamente los siete campos | ✓ |
| I-02 | versión de package.json, host, zona, empresas, nombre | ✓ |
| I-03 | URL con sandbox → `pruebas` | ✓ |
| I-04 | URL de producción (jest.isolateModules) → `produccion` | ✓ |
| I-05 | ningún valor secreto ni interno, ni `portaldeproveedores` ni `https://` | ✓ |
| I-06 | build null o 7 hexadecimales | ✓ |
| I-07 | referencia suelta → build | ✓ |
| I-08 | solo packed-refs (sha en mayúsculas) → build en minúsculas | ✓ |
| I-09 | HEAD separado → build | ✓ |
| I-10 | sin .git, .git como archivo, referencia con '..', sha mal formado → null; sin package.json → version null; carpeta inexistente y `undefined` no lanzan | ✓ |
| I-11 | portalEnvFromUrl(undefined) y mayúsculas | ✓ |
| I-12 | /tenants y /health conservan su forma | ✓ |
| P-01 | GET / → 302 a `/ejecucion.html` | ✓ |
| P-02 | GET /schedule.html → 200 HTML | ✓ |
| P-03 | GET /ejecucion.html → 200 HTML | ✓ |

RED confirmado en ambas tareas antes de la implementación: la suite de la Tarea 1 fallaba por no existir `BuildInfo`, y P-01 recibía `/schedule.html`.

## Forma de la respuesta (para 25-10 y 25-11)

```json
{
  "success": true,
  "data": {
    "version": "3.0.0",
    "build": null,
    "host": "<os.hostname()>",
    "portalEnv": "pruebas",
    "companies": ["COPDAT"],
    "companyName": "<NOMBRE o null>",
    "timezone": "America/Mexico_City"
  },
  "errors": [],
  "summary": "Service info",
  "meta": {}
}
```

- `version`: string o null. `build`: 7 hexadecimales en minúsculas o null. `portalEnv`: `'pruebas'` | `'produccion'`. `companies`: arreglo de `database` de cada tenant (sin vacíos). `companyName` y `timezone`: string o null.
- Build que dio este worktree: **`null`** (lo esperado: `.git` es un archivo). En `E:\sageconnect-dist` (`.git` carpeta) dará el commit corto del build instalado.

## Commits

1. `a941a40` test(25-03): pruebas de /api/system/info y de la lectura de versión y build
2. `499632c` feat(25-03): GET /api/system/info con versión, build y entorno del portal
3. `6d894cf` test(25-03): la dirección principal abre el panel de ejecución
4. `bda9e76` feat(25-03): la dirección principal redirige al panel de ejecución
5. `25c509c` docs(25-03): la dirección principal abre el panel de ejecución

## Línea base (CLAUDE.md §6)

- Antes del primer edit (09:53:33 CST): `MISMO-CONJUNTO`.
- Al cerrar (09:55:37 CST): `MISMO-CONJUNTO` (868 pruebas, 860 en verde, 7 en rojo de la línea base, más las dos suites de la línea base que fallan al cargar).
- Sin re-corridas: la inestabilidad conocida de `schedule-trigger-import` no apareció.

## Desviaciones del plan

Ninguna: el plan se ejecutó como estaba escrito. Detalles menores dentro de su alcance:
- I-04 se hizo con `jest.isolateModules` modificando la instancia aislada de la configuración simulada (no la de fuera), en lugar de un segundo `jest.doMock`, para no dejar un mock registrado que afecte a las demás pruebas.
- I-10 agrega dos casos de más (carpeta inexistente y `readBuildInfo(undefined)`), que cubren el «nunca lanza».
- Si la referencia suelta existe pero su sha es inválido, `readBuildInfo` intenta todavía `packed-refs` antes de dar null.

## Problemas encontrados

- El primer intento del commit final llevaba en este SUMMARY, escrito literal, uno de los términos de HANDOFF §2 (al describir el chequeo). El grep lo detectó, pero la cadena de comandos no detuvo el commit; se reescribió la frase y se enmendó ese commit local antes de seguir (nunca se publicó).

## Siguientes pasos

- 25-10 / 25-11 consumen `/api/system/info` para el pie y la insignia «Producción» / «Pruebas».

## Self-Check: PASSED

- Archivos: `src/utils/BuildInfo.js`, `tests/api/system-info.test.js`, `tests/api/panel-pages.test.js` existen.
- Commits `a941a40`, `499632c`, `6d894cf`, `bda9e76`, `25c509c` presentes en `git log`.
