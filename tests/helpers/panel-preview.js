/**
 * Vista previa local del panel de ejecución (fase 25, planes 25-10, 25-11, 25-17, 25-18, 25-19, 25-21 y 25-22).
 *
 * Servidor de pruebas con datos inventados: sirve public/ejecucion.html con una
 * llave de prueba inyectada, los módulos de /js con su MIME por extensión (como
 * el montaje de producción) y una API simulada con las formas de 25-03 y 25-07,
 * armada con las funciones reales de src/utils/HistoryQuery.js.
 *
 * - Vive en tests/helpers: scripts/obfuscate.js no copia tests/, así que nunca
 *   viaja al build. No carga la configuración real ni el servidor del servicio.
 * - Escucha solo en 127.0.0.1 (al ejecutarse directo; la prueba de humo usa un
 *   puerto libre, también en 127.0.0.1).
 * - Sin temporizadores en el servidor: todo el estado sale de Date.now() o de
 *   contadores de peticiones. Los únicos están dentro de los scripts que se
 *   inyectan en la página (una sola línea cada uno, que empieza con <script>);
 *   usan click(), value, textContent y dispatchEvent, nunca HTML crudo.
 * - 25-17: colgado, oculta, antes-de-salir y disparo-colgado usan los datos de
 *   listo más su propio script (SCRIPTS_ESCENARIO): cuelgan en la página la
 *   consulta de estado o el disparo hasta que se cancele su señal, cargan la
 *   pestaña oculta o despachan un beforeunload sin descarga, y dejan su medición
 *   en <pre id="__sonda">. Las marcas se arman concatenando, así que el texto
 *   que espera la prueba de humo nunca está literal en un script.
 * - 25-18 (WR-51, WR-52): detalle-lento usa los datos y el flujo de
 *   termina-error y un script que entrega 8 s tarde la primera respuesta del
 *   detalle de una ejecución (la petición termina enseguida). reinicio,
 *   detalle-falla y resumen-falla son del lado del servidor: una operación del
 *   botón que deja de verse sin quedar en el historial (su detalle da 404),
 *   el flujo de termina-ok con el detalle de su operación en 500 y el resumen
 *   de hoy en 500. Se mueven por el contador de consultas, sin temporizadores.
 * - 25-19 (WR-53, WR-57): medianoche y pagina-vacia suman 13 automáticas de la
 *   tarde de hoy (25 hoy, 3 páginas) y un script que a 1 s da clic en
 *   «Página 3». En medianoche el reloj pasa del 27/10 a las 23:59:50 de México
 *   al 28/10 a las 00:00:10 en la consulta de estado 3, cuando entra una
 *   automática de las 00:00:01; en pagina-vacia la consulta 2 da 500 y desde la
 *   3 el historial pierde esas 13 (un reinicio que lo dejó más corto).
 *   foco-fila usa los datos y el flujo de termina-ok y un script que enfoca el
 *   segundo botón de despliegue y deja en la sonda si el foco sigue en ese nodo.
 * - 25-21 (IN-101): oculta-tras-clic usa los datos de listo y un script que
 *   entrega cada consulta de estado 1.5 s tarde (la petición sale enseguida y
 *   su cancelación sí se escucha), da clic en el botón a 1 s y oculta la
 *   pestaña de 1.1 s a 5 s. A los 8.5 s la sonda dice cuántas peticiones al API
 *   salieron con la pestaña oculta: ni la repetición pendiente de la consulta
 *   ni las lecturas de su respuesta deben salir.
 * - 25-22 (WR-102): cortado y corte-entre son registros fijos del lado del
 *   servidor, sin temporizadores. cortado es la ejecución de la revisión:
 *   empezó a las 11:30 de México, el auto-release la cortó a los 14 min con
 *   Facturas abierto (un registro con Timeout) y terminó a los 25 (el registro
 *   final, con el texto de pasos incompletos de HistoryStore.js). corte-entre
 *   empezó a las 11:40 y el auto-release la cortó a los 14 min, después de que
 *   terminó Pagos y antes de que empezara OC nuevas: sin paso abierto.
 * - Reloj propio anclado en AHORA_FIJO del conjunto fijo (27/10/2026 12:00 de
 *   México): lo usan meta.timestamp, health, nextRun, las operaciones simuladas
 *   y las consultas, así que la página vive siempre en ese día (salvo en
 *   medianoche, que cruza al 28/10).
 *
 * Uso: node tests/helpers/panel-preview.js --puerto 4555 --escenario listo
 */
'use strict';

const fs = require('fs');
const path = require('path');
const express = require('express');
const {
    CYCLE_STEPS,
    IMPORTER_STEP,
    stepErrorText,
    queryHistory,
    summarizeHistory,
    findHistoryRecords,
    historyToCsv,
    csvFileName,
} = require('../../src/utils/HistoryQuery');
const { INCOMPLETE_STEPS_TEXT } = require('../../src/utils/HistoryStore');
const { successResult, errorResult } = require('../../src/utils/ResultEnvelope');
const { AHORA_FIJO, TENANTS, crearRegistros } = require('./historial-fixture');

const RAIZ = path.resolve(__dirname, '..', '..');
const LLAVE = 'clave-vista-previa';
const TAREA = 'background-cycle';
const SEG = 1000;
const CUARTO = 15 * 60 * SEG;
const DIA = 24 * 60 * 60 * SEG;
const EMPRESA = TENANTS[0].id;
const ERROR_FACTURAS = 'timeout of 30000ms exceeded';
const CLAVES = CYCLE_STEPS.concat(IMPORTER_STEP);
// La operación del botón avanza un paso cada 8 s de tiempo real: 64 s en total,
// más que el tiempo máximo de Chrome en la prueba de humo (60 s).
const PASO_BOTON = 8 * SEG;
// Las operaciones de termina-ok y termina-error se ven en las 2 primeras consultas.
const CONSULTAS_EN_CURSO = 2;
const OP_TERMINA_OK = '5e7a9c1b-3d5f-4a7c-9e1b-3d5f7a9c1b3d';
// 25-18 (WR-52): la operación del botón de reinicio, que nunca entra al historial.
const OP_REINICIO = '8c2d4e6f-1a3b-4c5d-9e7f-0a1b2c3d4e5f';
// 25-19 (WR-53): la medianoche entre el 27 y el 28/10 en México (UTC-6) y la automática de las 00:00:01.
const MEDIANOCHE = Date.parse('2026-10-28T06:00:00.000Z');
const OP_MEDIANOCHE = '0c2e4a6b-8d1f-4a3c-9e5b-7d9f1b3c5e7a';
const HORA = 60 * 60 * SEG;
// 25-22 (WR-102): la ejecución que el auto-release cortó con Facturas abierto y que terminó después (dos registros).
const OP_CORTADO = '3a5c7e9b-1d2f-4b6a-8c0e-2f4a6c8e0b1d';
// 25-22: la ejecución que el auto-release cortó entre Pagos y OC nuevas (un registro, sin paso abierto).
const OP_CORTE_ENTRE = '7c9e1a3b-5d7f-4b9c-8e0a-2c4e6a8c0e2a';

const ESCENARIOS = Object.freeze([
    'listo', 'error', 'curso', 'importando', 'vacio',
    'no-disponible', 'sin-conexion', 'clic', 'termina-ok', 'termina-error',
    'historial-abierto', 'historial-semana', 'historial-falla', 'sin-info',
    'colgado', 'oculta', 'antes-de-salir', 'disparo-colgado',
    'detalle-lento', 'reinicio', 'detalle-falla', 'resumen-falla',
    'medianoche', 'pagina-vacia', 'foco-fila',
    'oculta-tras-clic',
    'cortado', 'corte-entre',
]);
// 25-18 y 25-19: escenarios que usan los datos y el flujo de otro.
const FLUJO = { 'detalle-lento': 'termina-error', 'detalle-falla': 'termina-ok', 'foco-fila': 'termina-ok' };

const SCRIPT_RECURSOS = "<script>setTimeout(function () { var p = document.createElement('pre'); p.id = '__recursos'; p.textContent = JSON.stringify(performance.getEntriesByType('resource').map(function (e) { return e.name; })); document.body.appendChild(p); }, 8000);</script>";
const SCRIPT_CLIC = "<script>setTimeout(function () { var b = document.querySelector('.sc-boton'); if (b) b.click(); }, 1000);</script>";
// 25-11: abre la primera fila terminada (el clic del botón de despliegue sube al <tr>).
const SCRIPT_ABRIR = "<script>setTimeout(function () { var b = document.querySelector('.sc-despliegue'); if (b) b.click(); }, 1000);</script>";
// 25-11: cambia el día del historial a «Últimos 7 días» como lo haría el usuario.
const SCRIPT_SEMANA = "<script>setTimeout(function () { var s = document.querySelector('.sc-select'); if (s) { s.value = 'semana'; s.dispatchEvent(new Event('change', { bubbles: true })); } }, 1000);</script>";
// 25-17 (WR-54): la primera consulta de estado pasa; las siguientes cuelgan hasta que se cancele su señal.
// A los 8.5 s la sonda dice cuántas hubo en vuelo a la vez, como máximo.
const SCRIPT_COLGADO = "<script>(function () { var real = window.fetch.bind(window), primera = true, vuelo = 0, maximo = 0; window.fetch = function (u, o) { if (String(u).indexOf('/api/operations/status') < 0) return real(u, o); vuelo++; maximo = Math.max(maximo, vuelo); if (primera) { primera = false; return real(u, o).then(function (r) { vuelo--; return r; }, function (e) { vuelo--; throw e; }); } return new Promise(function (_, rechazar) { var s = o && o.signal; if (s) s.addEventListener('abort', function () { vuelo--; var e = new Error('cancelada'); e.name = 'AbortError'; rechazar(e); }, { once: true }); }); }; setTimeout(function () { var p = document.createElement('pre'); p.id = '__sonda'; p.textContent = 'vuelo-maximo-' + maximo; document.body.appendChild(p); }, 8500); })();</script>";
// 25-17 (WR-56): la pestaña carga oculta; a los 4 s la sonda cuenta las consultas de estado y la pestaña se muestra.
const SCRIPT_OCULTA = "<script>(function () { var visible = false; Object.defineProperty(document, 'hidden', { configurable: true, get: function () { return !visible; } }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: function () { return visible ? 'visible' : 'hidden'; } }); setTimeout(function () { var k = performance.getEntriesByType('resource').filter(function (e) { return e.name.indexOf('/api/operations/status') > -1; }).length; var p = document.createElement('pre'); p.id = '__sonda'; p.textContent = 'oculta-consultas-' + k; document.body.appendChild(p); visible = true; document.dispatchEvent(new Event('visibilitychange')); }, 4000); })();</script>";
// 25-17 (WR-55): un beforeunload sin descarga a 1 s; a los 8.5 s la sonda dice si siguió consultando.
const SCRIPT_ANTES_DE_SALIR = "<script>setTimeout(function () { window.dispatchEvent(new Event('beforeunload')); }, 1000); setTimeout(function () { var k = performance.getEntriesByType('resource').filter(function (e) { return e.name.indexOf('/api/operations/status') > -1; }).length; var p = document.createElement('pre'); p.id = '__sonda'; p.textContent = 'consultas-despues-' + (k > 1 ? 'si' : 'no'); document.body.appendChild(p); }, 8500);</script>";
// 25-17 (WR-54): el POST del botón cuelga hasta que se cancele su señal; clic a 1 s y sonda del botón a 5 s.
const SCRIPT_DISPARO_COLGADO = "<script>(function () { var real = window.fetch.bind(window); window.fetch = function (u, o) { if (String(u).indexOf('/trigger') < 0) return real(u, o); return new Promise(function (_, rechazar) { var s = o && o.signal; if (s) s.addEventListener('abort', function () { var e = new Error('cancelada'); e.name = 'AbortError'; rechazar(e); }, { once: true }); }); }; setTimeout(function () { var b = document.querySelector('.sc-boton'); if (b) b.click(); }, 1000); setTimeout(function () { var b = document.querySelector('.sc-boton'), p = document.createElement('pre'); p.id = '__sonda'; p.textContent = 'iniciando-' + (b && b.textContent.indexOf('Iniciando') > -1 ? 'si' : 'no'); document.body.appendChild(p); }, 5000); })();</script>";
// 25-18 (WR-51): la primera respuesta del detalle de una ejecución (sin summary, export ni consulta) llega a la
// página 8 s después de que el servidor contesta; la petición no se demora y su cancelación no se escucha.
const SCRIPT_DETALLE_LENTO = "<script>(function () { var real = window.fetch.bind(window), primera = true; window.fetch = function (u, o) { var s = String(u), detalle = s.indexOf('/api/schedule/history/') > -1 && s.indexOf('summary') < 0 && s.indexOf('export') < 0 && s.indexOf('?') < 0; if (!detalle || !primera) return real(u, o); primera = false; return real(u, o).then(function (r) { return new Promise(function (entregar) { setTimeout(function () { entregar(r); }, 8000); }); }); }; })();</script>";
// 25-19 (WR-53): a 1 s da clic en «Página 3» del historial, como lo haría el usuario.
const SCRIPT_PAGINA_3 = "<script>setTimeout(function () { var b = document.querySelector('.sc-pag[aria-label=\"Página 3\"]'); if (b) b.click(); }, 1000);</script>";
// 25-19 (WR-57): a 1 s enfoca el segundo botón de despliegue y lo guarda; a los 8.5 s la sonda dice si el foco sigue en ese nodo.
const SCRIPT_FOCO_FILA = "<script>(function () { var guardado = null; setTimeout(function () { guardado = document.querySelectorAll('.sc-despliegue')[1] || null; if (guardado) guardado.focus(); }, 1000); setTimeout(function () { var p = document.createElement('pre'); p.id = '__sonda'; p.textContent = 'foco-mismo-' + (document.activeElement === guardado); document.body.appendChild(p); }, 8500); })();</script>";
// 25-21 (IN-101): estado 1.5 s tarde, clic a 1 s y pestaña oculta de 1.1 s a 5 s; a los 8.5 s la sonda cuenta las peticiones al API con la pestaña oculta.
const SCRIPT_OCULTA_TRAS_CLIC = "<script>(function () { var real = window.fetch.bind(window), oculta = false, k = 0; Object.defineProperty(document, 'hidden', { configurable: true, get: function () { return oculta; } }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: function () { return oculta ? 'hidden' : 'visible'; } }); window.fetch = function (u, o) { var s = String(u); if (oculta && s.indexOf('/api/') > -1) k++; if (s.indexOf('/api/operations/status') < 0) return real(u, o); var respuesta = real(u, o); respuesta.catch(function () {}); return new Promise(function (entregar, rechazar) { var senal = o && o.signal, t = setTimeout(function () { entregar(respuesta); }, 1500); if (senal) senal.addEventListener('abort', function () { clearTimeout(t); var e = new Error('cancelada'); e.name = 'AbortError'; rechazar(e); }, { once: true }); }); }; setTimeout(function () { var b = document.querySelector('.sc-boton'); if (b) b.click(); }, 1000); setTimeout(function () { oculta = true; document.dispatchEvent(new Event('visibilitychange')); }, 1100); setTimeout(function () { oculta = false; document.dispatchEvent(new Event('visibilitychange')); }, 5000); setTimeout(function () { var p = document.createElement('pre'); p.id = '__sonda'; p.textContent = 'ocultas-' + k; document.body.appendChild(p); }, 8500); })();</script>";
// Script propio de cada escenario del ciclo de consulta (se inyecta junto a los demás).
const SCRIPTS_ESCENARIO = {
    colgado: SCRIPT_COLGADO,
    oculta: SCRIPT_OCULTA,
    'antes-de-salir': SCRIPT_ANTES_DE_SALIR,
    'disparo-colgado': SCRIPT_DISPARO_COLGADO,
    'detalle-lento': SCRIPT_DETALLE_LENTO,
    medianoche: SCRIPT_PAGINA_3,
    'pagina-vacia': SCRIPT_PAGINA_3,
    'foco-fila': SCRIPT_FOCO_FILA,
    'oculta-tras-clic': SCRIPT_OCULTA_TRAS_CLIC,
};

const iso = (ms) => new Date(ms).toISOString();

function paso(step, inicio, fin, error) {
    return {
        step,
        tenant: step === IMPORTER_STEP ? null : EMPRESA,
        startedAt: iso(inicio),
        finishedAt: fin === null ? null : iso(fin),
        error: error || null,
    };
}

/** Los primeros `terminados` pasos de los 8, de `tramo` ms cada uno; con `abierto`, el siguiente en curso. */
function pasos(inicio, tramo, terminados, abierto) {
    const lista = [];
    for (let i = 0; i < terminados; i++) lista.push(paso(CLAVES[i], inicio + i * tramo, inicio + (i + 1) * tramo));
    if (abierto && terminados < CLAVES.length) lista.push(paso(CLAVES[terminados], inicio + terminados * tramo, null));
    return lista;
}

/** Patrón de REQ-2: Proveedores correcto, Facturas con error e importador correcto. */
function pasosConError(inicio, tramo) {
    return [
        paso('buildProviders', inicio, inicio + tramo),
        paso('downloadCFDI', inicio + tramo, inicio + 2 * tramo, ERROR_FACTURAS),
        paso(IMPORTER_STEP, inicio + 7 * tramo, inicio + 8 * tramo),
    ];
}

/** Registro terminado con la forma que guarda OperationManager. */
function registro(operationId, inicio, duracion, source, falla) {
    const tramo = duracion / 8;
    return {
        taskId: TAREA,
        operationId,
        startedAt: iso(inicio),
        finishedAt: iso(inicio + duracion),
        success: !falla,
        errors: falla ? [stepErrorText('downloadCFDI', ERROR_FACTURAS, EMPRESA, TENANTS)] : [],
        summary: falla ? 'Background cycle failed' : 'Background cycle completed',
        source,
        steps: falla ? pasosConError(inicio, tramo) : pasos(inicio, tramo, 8, false),
    };
}

const operacion = (operationId, inicio, source, stepProgress) => ({ operationId, startedAt: iso(inicio), source, stepProgress });

/** 25-19 (WR-53): 13 automáticas correctas de la tarde de hoy, una por hora de 12:15 a 23:15 de México y otra a las 23:45. */
function tardeDeHoy() {
    const inicios = Array.from({ length: 12 }, (_, i) => AHORA_FIJO + CUARTO + i * HORA).concat(AHORA_FIJO + 11 * HORA + 3 * CUARTO);
    return inicios.map((t, i) => registro(String(i + 1).padStart(2, '0') + 'b4d6f8-1a3c-4e5a-8c7e-9f1b3d5a7c9e', t, 60 * SEG, 'cron', false));
}

/**
 * App de express con la página, los módulos y la API simulada de un escenario.
 * historial-abierto usa los datos de error (su primera fila terminada tiene un
 * operationId largo, para distinguir el id completo de sus 8 caracteres).
 * @param {{ escenario?: string, conRecursos?: boolean, conClic?: boolean, conAbrir?: boolean, conSemana?: boolean }} opciones
 * @returns {import('express').Express}
 */
function crearVistaPrevia({ escenario = 'listo', conRecursos = false, conClic = false, conAbrir = false, conSemana = false } = {}) {
    if (!ESCENARIOS.includes(escenario)) throw new Error('Escenario desconocido: ' + escenario);
    const flujo = FLUJO[escenario] || escenario;
    const arranque = Date.now();
    // 25-19 (WR-53): en medianoche, 27/10 23:59:50 hasta la consulta de estado 2 y 28/10 00:00:10 desde la 3 (más lo transcurrido).
    const reloj = () => (escenario === 'medianoche' ? MEDIANOCHE + (consultas < 3 ? -10 : 10) * SEG : AHORA_FIJO) + (Date.now() - arranque);
    const registros = escenario === 'vacio' ? [] : crearRegistros();
    let consultas = 0;
    let fija = null;
    let final = null;
    let disparo = null;
    let disparos = 0;

    if (escenario === 'error' || escenario === 'historial-abierto') {
        registros.push(registro('4d9e0b71-2c6a-4f1e-9b3d-5a7c8e1f0a22', AHORA_FIJO - 10 * 60 * SEG, 95 * SEG, 'cron', true));
    } else if (escenario === 'curso') {
        const inicio = AHORA_FIJO - 74 * SEG;
        fija = operacion('2b8f4c1d-7e3a-4d5b-8c9f-1a2b3c4d5e6f', inicio, 'cron', pasos(inicio, 20 * SEG, 3, true));
    } else if (escenario === 'importando') {
        const inicio = AHORA_FIJO - 150 * SEG;
        fija = operacion('9a1c3e5f-2b4d-4f6a-8c0e-1d3f5a7b9c2e', inicio, 'manual', pasos(inicio, 18 * SEG, 7, true));
    } else if (flujo === 'termina-ok' || flujo === 'termina-error') {
        const ok = flujo === 'termina-ok';
        const id = ok ? OP_TERMINA_OK : '6f8b0d2c-4e6a-4b8d-0f2c-4e6a8b0d2c4e';
        const inicio = AHORA_FIJO - 100 * SEG;
        const source = ok ? 'manual' : 'cron';
        fija = operacion(id, inicio, source, ok ? pasos(inicio, 12.5 * SEG, 6, true) : pasos(inicio, 12.5 * SEG, 1, true));
        final = registro(id, inicio, 100 * SEG, source, !ok);
    } else if (escenario === 'reinicio') {
        // Empezó 60 s antes del reloj fijo: 3 pasos terminados y el cuarto abierto.
        const inicio = AHORA_FIJO - 60 * SEG;
        fija = operacion(OP_REINICIO, inicio, 'manual', pasos(inicio, 15 * SEG, 3, true));
    } else if (escenario === 'cortado') {
        // 25-22 (WR-102): el registro del corte (a los 14 min, Facturas abierto) y el final (a los 25), con los mismos pasos.
        const inicio = AHORA_FIJO - 30 * 60 * SEG;
        const lista = () => [paso('buildProviders', inicio, inicio + 18 * SEG), paso('downloadCFDI', inicio + 18 * SEG, null)];
        const base = { taskId: TAREA, operationId: OP_CORTADO, startedAt: iso(inicio) };
        registros.push(
            { ...base, finishedAt: iso(inicio + 14 * 60 * SEG), success: false, errors: ['Timeout'], summary: 'Timeout',
                stuckOnStep: 'downloadCFDI', stuckOnTenant: EMPRESA, steps: lista() },
            { ...base, finishedAt: iso(inicio + 25 * 60 * SEG), success: false, errors: [INCOMPLETE_STEPS_TEXT],
                summary: 'Background cycle completed', source: 'cron', steps: lista() },
        );
    } else if (escenario === 'corte-entre') {
        // 25-22: Pagos terminó a los 12 min y el auto-release la cortó a los 14, antes de que empezara OC nuevas.
        const inicio = AHORA_FIJO - 20 * 60 * SEG;
        registros.push({ taskId: TAREA, operationId: OP_CORTE_ENTRE, startedAt: iso(inicio), finishedAt: iso(inicio + 14 * 60 * SEG), success: false,
            errors: ['Timeout'], summary: 'Timeout', stuckOnStep: null, stuckOnTenant: null, steps: pasos(inicio, 3 * 60 * SEG, 4, false) });
    }
    // 25-19 (WR-53): medianoche y pagina-vacia suman las 13 de la tarde: 25 de hoy, 3 páginas.
    const tarde = escenario === 'medianoche' || escenario === 'pagina-vacia' ? tardeDeHoy() : [];
    registros.push(...tarde);

    /** Operación en curso del botón (avanza con el tiempo real) o la fija del escenario. */
    function operacionActual() {
        if (disparo) {
            const k = Math.floor((Date.now() - disparo.inicioReal) / PASO_BOTON);
            if (k < CLAVES.length) return operacion(disparo.operationId, disparo.inicio, 'manual', pasos(disparo.inicio, PASO_BOTON, k, true));
            registros.push(registro(disparo.operationId, disparo.inicio, CLAVES.length * PASO_BOTON, 'manual', false));
            disparo = null;
        }
        return fija;
    }

    const sobre = (r) => {
        r.meta.timestamp = iso(reloj());
        return r;
    };
    const ok = (res, data, summary) => res.json(sobre(successResult(data, summary)));

    const app = express();

    app.get('/ejecucion.html', (_req, res) => {
        let pagina = fs.readFileSync(path.join(RAIZ, 'public', 'ejecucion.html'), 'utf8');
        pagina = pagina.replace('</head>', '    <meta name="x-app-key" content="' + LLAVE + '">\n</head>');
        const extra = [SCRIPTS_ESCENARIO[escenario], conRecursos && SCRIPT_RECURSOS, conClic && SCRIPT_CLIC, conAbrir && SCRIPT_ABRIR, conSemana && SCRIPT_SEMANA].filter(Boolean);
        if (extra.length) pagina = pagina.replace('</body>', extra.join('\n') + '\n</body>');
        res.type('html').send(pagina);
    });
    app.get('/', (_req, res) => res.redirect('/ejecucion.html'));
    app.use('/js', express.static(path.join(RAIZ, 'public', 'js')));

    app.get('/api/operations/status', (_req, res) => {
        consultas++;
        if (final && consultas > CONSULTAS_EN_CURSO) {
            registros.push(final);
            final = null;
            fija = null;
        }
        // 25-18 (WR-52): en reinicio, la consulta 2 no responde y desde la 3 la operación ya no está, sin registro.
        if (escenario === 'reinicio' && consultas > 2) fija = null;
        // 25-19 (WR-53): desde la consulta 3, en medianoche entra la automática de las 00:00:01 del 28/10 y en
        // pagina-vacia el historial pierde las 13 de la tarde; su consulta 2 no responde, como en reinicio.
        if (consultas === 3 && escenario === 'medianoche') registros.push(registro(OP_MEDIANOCHE, MEDIANOCHE + SEG, 8 * SEG, 'cron', false));
        if (consultas === 3 && escenario === 'pagina-vacia') registros.splice(0, registros.length, ...registros.filter((r) => !tarde.includes(r)));
        if (escenario === 'no-disponible') {
            return res.status(503).json(sobre(errorResult(['Servicio en mantenimiento'], 'Service unavailable')));
        }
        if (escenario === 'sin-conexion' || (consultas === 2 && (escenario === 'reinicio' || escenario === 'pagina-vacia'))) {
            return res.status(500).type('text/plain').send('Error interno de la vista previa');
        }
        const op = operacionActual();
        ok(res, { operations: op ? { [TAREA]: op } : {} }, 'Running operations retrieved');
    });

    app.get('/api/schedule', (_req, res) => {
        const cuarto = Math.floor(reloj() / CUARTO) * CUARTO;
        ok(res, {
            tasks: [{
                taskId: TAREA,
                cronExpression: '*/15 * * * *',
                status: 'idle',
                nextRun: iso(cuarto + CUARTO),
                lastRun: iso(cuarto),
            }],
        }, 'Schedule retrieved');
    });

    app.get('/api/schedule/history', (req, res) => {
        if (Object.keys(req.query).length === 0) {
            const desde = reloj() - DIA;
            const executions = registros.filter((r) => Date.parse(r.startedAt) >= desde);
            return ok(res, { executions, count: executions.length }, 'History retrieved');
        }
        if (escenario === 'historial-falla') {
            return res.status(500).json(sobre(errorResult(['Error interno de la vista previa'], 'Internal error')));
        }
        const { executions, total, page, pageSize } = queryHistory(registros, req.query, reloj(), TENANTS);
        ok(res, { executions, count: executions.length, total, page, pageSize }, 'History retrieved');
    });

    app.get('/api/schedule/history/summary', (req, res) => {
        if (escenario === 'resumen-falla') {
            return res.status(500).json(sobre(errorResult(['Error interno de la vista previa'], 'Internal error')));
        }
        ok(res, summarizeHistory(registros, req.query, reloj(), TENANTS), 'History summary');
    });

    app.get('/api/schedule/history/export', (req, res) => {
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="' + csvFileName(req.query) + '"');
        res.setHeader('Cache-Control', 'no-store');
        res.send(historyToCsv(registros, req.query, reloj(), TENANTS));
    });

    app.get('/api/schedule/history/:operationId', (req, res) => {
        if (escenario === 'detalle-falla' && req.params.operationId === OP_TERMINA_OK) {
            return res.status(500).json(sobre(errorResult(['Error interno de la vista previa'], 'Internal error')));
        }
        const executions = findHistoryRecords(registros, req.params.operationId);
        if (executions.length === 0) {
            return res.status(404).json(sobre(errorResult(['Execution not found'], 'Not found')));
        }
        ok(res, { executions, count: executions.length }, 'History record retrieved');
    });

    app.post('/api/schedule/' + TAREA + '/trigger', (req, res) => {
        if (req.get('x-api-key') !== LLAVE) {
            return res.status(401).json(sobre(errorResult(['Invalid or missing API key'], 'Unauthorized')));
        }
        if (operacionActual()) {
            return res.status(409).json(sobre(errorResult(['Background cycle is already running'], 'Conflict')));
        }
        disparos++;
        disparo = {
            operationId: '7f3c9a2e-5b1d-4c8a-9e0f-' + String(disparos).padStart(12, '0'),
            inicioReal: Date.now(),
            inicio: reloj(),
        };
        ok(res, { operationId: disparo.operationId, taskId: TAREA, message: 'Task triggered' }, 'Task triggered successfully');
    });

    app.get('/api/system/info', (_req, res) => {
        if (escenario === 'sin-info') {
            return res.status(500).json(sobre(errorResult(['Error interno de la vista previa'], 'Internal error')));
        }
        ok(res, {
            version: '3.0.0',
            build: 'a7f315f',
            host: 'ZCL-RDS-TEST',
            portalEnv: 'pruebas',
            companies: ['COPDAT'],
            companyName: 'Empresa de prueba',
            timezone: 'America/Mexico_City',
        }, 'Service info');
    });

    app.get('/api/system/health', (_req, res) => {
        res.json({
            success: true,
            data: { status: 'ok', uptime: 3600, timestamp: iso(reloj()) },
            errors: [],
            summary: 'Service healthy',
            meta: {},
        });
    });

    app.get('/api/system/tenants', (_req, res) => {
        ok(res, { tenants: TENANTS.map((t, index) => ({ index, name: t.database, id: t.id })) }, 'Tenant list');
    });

    return app;
}

module.exports = { crearVistaPrevia, ESCENARIOS, LLAVE };

if (require.main === module) {
    const arg = (nombre, omision) => {
        const i = process.argv.indexOf('--' + nombre);
        return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : omision;
    };
    const puerto = Number(arg('puerto', 4555));
    const escenario = arg('escenario', 'listo');
    const raiz = express();
    raiz.use((req, _res, next) => {
        console.log(req.method + ' ' + req.originalUrl);
        next();
    });
    raiz.use(crearVistaPrevia({ escenario }));
    raiz.listen(puerto, '127.0.0.1', () => {
        console.log('Vista previa (escenario ' + escenario + ') en http://127.0.0.1:' + puerto + '/ejecucion.html');
    });
}
