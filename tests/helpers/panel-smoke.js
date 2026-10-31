/**
 * Prueba de humo del panel de ejecución (fase 25, planes 25-10, 25-11, 25-17, 25-18, 25-19, 25-21, 25-22 y 25-23).
 *
 * Por cada escenario levanta la vista previa (tests/helpers/panel-preview.js) en
 * 127.0.0.1 con un puerto libre, abre la página con Chrome sin ventana
 * (--dump-dom) y revisa el DOM ya pintado:
 * - los textos esperados del escenario (tabla ESPERADOS) y los que no deben
 *   quedar al final (AUSENTES);
 * - en historial-abierto, los textos de la fila desplegada dentro de su
 *   <td class="sc-detalle"> (DETALLE) y que el botón abierto apunte a esa fila;
 * - que #app ya no diga «Cargando el panel…» y que no aparezcan los textos
 *   prohibidos (PROHIBIDOS) ni el id de empresa del conjunto fijo;
 * - que la lista de peticiones de la página (Resource Timing, que la vista
 *   previa escribe en <pre id="__recursos">) solo traiga el origen local.
 *
 * Con --virtual-time-budget las animaciones CSS no avanzan: los avisos que se
 * cierran solos siguen en el DOM al final, y ningún texto esperado depende de
 * ese cierre (se revisa a mano en 25-12 y en zcl-rds-test en 25-13).
 *
 * 25-17: colgado, oculta, antes-de-salir y disparo-colgado revisan el ciclo de
 * la consulta de estado (WR-54, WR-55, WR-56) con la sonda que escribe su
 * script, y sin-conexion, el mosaico del servicio en S5 (WR-58).
 * - Los textos se revisan sin los <script> del DOM: su texto no lo ve el
 *   operador, y el de disparo-colgado nombra el texto del botón que se pide
 *   ausente al final.
 * - Tiempo virtual propio (PRESUPUESTO): 9 s por escenario, salvo
 *   disparo-colgado, que necesita 16 s para que venza el tope de 10 s del
 *   disparo y lo cancele el tick siguiente.
 *
 * 25-18: detalle-lento, reinicio, detalle-falla y resumen-falla revisan el
 * registro de la última ejecución en la tarjeta de estado: una lectura vieja del
 * detalle que llega tarde no pisa la más nueva (WR-51); un 404 del detalle es una
 * ejecución que no quedó en el historial, con su aviso; mientras no se lee el
 * resultado, la barra es la última foto en vivo, congelada; y un resumen que
 * falla no deja «Leyendo…» sin fin (WR-52).
 *
 * 25-19: medianoche y pagina-vacia revisan la página del historial que dejó de
 * existir (WR-53): al cambiar el día se vuelve a la 1, y una página que llega
 * vacía con total mayor que 0 pide la última que sí existe. foco-fila revisa que
 * el botón de despliegue enfocado conserve su nodo y el foco al recargar con una
 * ejecución nueva arriba (WR-57), con la marca foco-mismo- que escribe la sonda.
 *
 * 25-21: oculta-tras-clic revisa que con la pestaña oculta no salga ninguna
 * petición al API (IN-101), tampoco la repetición pendiente de la consulta de
 * estado que deja el clic con otra en vuelo, con la marca ocultas- que escribe
 * la sonda; al volver a verse, la consulta sigue y ve la operación del clic.
 *
 * 25-22: cortado y corte-entre revisan el registro cortado (WR-102): después
 * del corte los pasos se ven «—» y no «No corrió», la franja lleva una sola
 * frase en lugar de B y C, un corte entre pasos dice «Después del paso N de T,
 * …» en la franja y en la fila desplegada, y esa fila no lleva «Mensaje del
 * servicio» para los textos de corte. DETALLE_AUSENTES lista lo que la fila
 * desplegada no debe decir; la columna Detalle de la fila cerrada es de 25-23.
 *
 * 25-23: en corte-entre, la columna Detalle de la fila cerrada (su title) dice
 * «Después del paso 4 de 8, Pagos: …» y «No corrió ningún paso» ya no está en
 * ninguna parte de la página (AUSENTES).
 *
 * Salida: 0 si todos pasan, 1 si alguno falla, 3 si no encuentra Chrome.
 * Uso: node tests/helpers/panel-smoke.js [--escenario nombre] [--recursos] [--guardar-dom carpeta]
 */
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');
const { crearVistaPrevia } = require('./panel-preview');
const { TENANTS } = require('./historial-fixture');

const ESPERADOS = {
    listo: [
        'Listo para ejecutar', 'Última ejecución', 'con el botón', 'Ejecutar proceso ahora', 'Pasos de la ejecución',
        '8 de 8 correctos', 'Corre los mismos 8 pasos que la ejecución automática.', 'Pruebas', 'ZCL-RDS-TEST',
        'En línea', 'El proceso corre solo cada 15 minutos.', 'COPDAT',
    ],
    error: [
        'La última ejecución terminó con error', 'Ejecutar de nuevo', 'Paso 2 de 8, Facturas: el portal no respondió en 30 s.',
        'Los pasos 3 a 7 de COPDAT no corrieron; el registro en Sage sí.', 'La siguiente ejecución vuelve a correr todos los pasos.',
        '2 de 8 correctos · 1 con error · 5 no corrieron',
    ],
    curso: [
        'Sincronizando · paso 4 de 8', 'Sincronizando…', 'aria-disabled="true"', 'El botón se habilita cuando termine.',
        'En curso', 'Pendiente', 'automática',
    ],
    importando: ['Importando a Sage', 'Importando a Sage…', 'iniciada con el botón'],
    vacio: ['Todavía no hay ejecuciones registradas'],
    'no-disponible': [
        'El servicio no está disponible', 'Servicio en mantenimiento', 'Ejecutar proceso ahora',
        'Si ya hay una ejecución en curso, el servicio no inicia otra.',
    ],
    'sin-conexion': ['No hay conexión con el servicio', 'Sin conexión'],
    clic: ['Ejecución iniciada', 'Te aviso aquí cuando termine.', 'Sincronizando…'],
    'termina-ok': ['Ejecución terminada sin errores'],
    'termina-error': ['La ejecución terminó con error', 'Facturas: el portal no respondió en 30 s.'],
    'historial-abierto': ['aria-expanded="true"'],
    'historial-semana': ['1–10 de 24 · El historial guarda los últimos 7 días.', 'aria-label="Página 3"', '27/10 11:15:00'],
    'historial-falla': ['No se pudo cargar el historial. Revisa la conexión con el servidor y vuelve a intentarlo.', 'Volver a cargar el historial'],
    'sin-info': ['Sin datos del servicio', 'Hora del servidor', 'Actualizado a las'],
};

// 25-11 (W-01): historial, resumen de hoy, mosaicos y pie con el conjunto fijo (reloj en 27/10/2026 12:00 de México).
ESPERADOS.listo.push(
    'Historial de ejecuciones', 'Todas', 'Botón', 'Automáticas', 'Con error', 'Hoy, 27/10', 'Ayer, 26/10', 'Últimos 7 días', 'Exportar CSV',
    ...['Inicio', 'Origen', 'Duración', 'Pasos', 'Resultado', 'Operación', 'Detalle'].map((t) => '<th scope="col">' + t + '</th>'),
    '1–10 de 12 · El historial guarda los últimos 7 días.', 'Correcta', 'Ejecuciones hoy', 'Correctas', 'Duración promedio', '1 min 05 s',
    'Próxima automática', '12:15:00', 'Última correcta', 'Último error', 'Servicio de Windows', 'En ejecución · desde 27/10 11:00',
    'SageConnect 3.0.0 · build a7f315f', 'Servidor ZCL-RDS-TEST', 'Portal: pruebas', 'Sage 300: COPDAT', 'Hora del servidor', 'Actualizado a las',
);
// W-02: vacío del historial y mosaicos sin valor.
ESPERADOS.vacio.push(
    'No hay ejecuciones hoy', 'La primera automática de hoy corre a las 12:15. Si la necesitas antes, usa «Ejecutar proceso ahora».',
    'Sin ejecuciones correctas en los últimos 7 días', 'Sin errores en los últimos 7 días',
);
// W-03: la columna Detalle (con su title) de la fila con error.
ESPERADOS.error.push('Facturas: el portal no respondió en 30 s', 'title="Facturas: el portal no respondió en 30 s"');
// 25-17 (WR-54, WR-55, WR-56): ciclo de la consulta de estado, con los datos de listo. Las marcas
// vuelo-maximo-, oculta-consultas-, consultas-despues- e iniciando- las escribe la sonda de cada script.
Object.assign(ESPERADOS, {
    colgado: ['No hay conexión con el servicio', 'Sin conexión', 'Sin respuesta', 'vuelo-maximo-1'],
    oculta: ['oculta-consultas-0', 'Listo para ejecutar', 'En línea'],
    'antes-de-salir': ['consultas-despues-si', 'Listo para ejecutar'],
    'disparo-colgado': [
        'iniciando-si', 'No se pudo iniciar la ejecución', 'No hubo respuesta del servidor. Revisa la conexión e inténtalo de nuevo.',
        'Ejecutar proceso ahora',
    ],
});
// 25-17 (WR-58): en S5 el mosaico «Servicio de Windows» dice «Sin respuesta».
ESPERADOS['sin-conexion'].push('Sin respuesta');
// 25-18 (WR-51, WR-52): el registro de la última ejecución en la tarjeta de estado.
Object.assign(ESPERADOS, {
    'detalle-lento': ['La última ejecución terminó con error', 'La ejecución terminó con error', 'Paso 2 de 8, Facturas: el portal no respondió en 30 s.'],
    reinicio: ['Listo para ejecutar', 'Última ejecución 11:15:00', 'correcta en 2 min 00 s', 'La ejecución no terminó', 'no quedó en el historial'],
    'detalle-falla': ['No se pudo leer el resultado de la última ejecución.', 'Datos de las', 'La ejecución terminó', 'Revisa su resultado en el historial.'],
    'resumen-falla': ['No se pudo leer el resultado de la última ejecución.'],
});
// 25-19 (WR-53, WR-57): página 1 al cambiar el día, última página válida y foco al recargar.
Object.assign(ESPERADOS, {
    medianoche: ['Hoy, 28/10', '1–1 de 1 · El historial guarda los últimos 7 días.'],
    'pagina-vacia': ['11–12 de 12 · El historial guarda los últimos 7 días.'],
    'foco-fila': ['foco-mismo-true'],
});
// 25-21 (IN-101): con la pestaña oculta no sale ninguna petición al API; al volver a verse, la consulta sigue.
ESPERADOS['oculta-tras-clic'] = ['ocultas-0', 'Ejecución iniciada', 'Sincronizando…', 'En línea'];
// 25-22 (WR-102): el registro cortado; en corte-entre, el corte cayó entre dos pasos (sin paso abierto).
Object.assign(ESPERADOS, {
    cortado: [
        'La última ejecución terminó con error', 'Paso 2 de 8, Facturas: la ejecución siguió después de soltar el candado.',
        'Lo que la ejecución hizo después del corte no quedó registrado.', '1 de 8 correctos · 1 con error', 'Error · pasos sin registrar',
        'aria-expanded="true"',
    ],
    'corte-entre': [
        'La última ejecución terminó con error', '<b>Después del paso 4 de 8, Pagos: se agotó el tiempo máximo de la ejecución.</b>',
        'Lo que la ejecución hizo después del corte no quedó registrado.', '4 de 8 correctos', 'aria-expanded="true"',
    ],
});

/** Textos que deben aparecer al menos n veces. */
const MINIMOS = { error: [['No corrió', 5]], listo: [['class="sc-despliegue"', 10]] };
// 25-22 (WR-102): «—» después del corte, en la tarjeta y en la fila abierta.
Object.assign(MINIMOS, { cortado: [['<span class="sc-seg__sub">—</span>', 12]], 'corte-entre': [['<span class="sc-seg__sub">—</span>', 8]] });

/** Textos que ya no deben estar cuando la página terminó de cargar. */
const AUSENTES = {
    listo: ['Cargando historial…', 'Cargando pasos…', 'Sin actualizar todavía', 'Sin datos', 'Sin respuesta'],
    'historial-abierto': ['Cargando pasos…'],
    'historial-falla': ['Cargando historial…'],
    'sin-info': ['SageConnect 3.0.0', 'Servidor ZCL-RDS-TEST', 'Portal: pruebas'],
    colgado: ['En línea', 'En ejecución · desde'],
    'disparo-colgado': ['Iniciando…'],
    'sin-conexion': ['En ejecución · desde'],
    'detalle-lento': ['correcta en 2 min 00 s'],
    reinicio: ['No se pudo leer el resultado de la última ejecución.', 'Revisa su resultado en el historial.'],
    'detalle-falla': ['8 de 8 correctos'],
    'resumen-falla': ['Leyendo el resultado de la última ejecución…'],
    medianoche: ['21–1 de 1', 'No hay ejecuciones hoy'],
    'pagina-vacia': ['21–12 de 12', 'No hay ejecuciones hoy'],
    cortado: ['no corrieron', 'tampoco corrió', '<span class="sc-seg__sub">No corrió</span>', 'Mensaje del servicio'],
    'corte-entre': ['no corrieron', 'tampoco corrió', '<span class="sc-seg__sub">No corrió</span>', 'Mensaje del servicio', '4 de 8 correctos · '],
};

/** W-04: textos dentro de la fila desplegada (la primera terminada del escenario de error). */
const DETALLE = {
    'historial-abierto': [
        'Operación 4d9e0b71-2c6a-4f1e-9b3d-5a7c8e1f0a22', 'duró', 'Proveedores', 'Facturas', 'Complementos', 'Pagos',
        'OC nuevas', 'Cambios en OC', 'Cierre de OC', 'Registro en Sage',
        'Paso 2 de 8, Facturas: el portal no respondió en 30 s.', 'Mensaje del servicio: timeout of 30000ms exceeded',
    ],
    cortado: [
        'Operación 3a5c7e9b-1d2f-4b6a-8c0e-2f4a6c8e0b1d', 'Paso 2 de 8, Facturas: la ejecución siguió después de soltar el candado.',
        '<span class="sc-seg__sub">—</span>',
    ],
    'corte-entre': [
        'Operación 7c9e1a3b-5d7f-4b9c-8e0a-2c4e6a8c0e2a', 'Después del paso 4 de 8, Pagos: se agotó el tiempo máximo de la ejecución.',
        '<span class="sc-seg__sub">—</span>',
    ],
};
// 25-22: textos que no deben estar dentro de la fila desplegada (la columna Detalle de la fila cerrada los cambia 25-23).
const DETALLE_AUSENTES = { 'corte-entre': ['No corrió ningún paso'] };
// 25-23: la columna Detalle de la fila cerrada nombra el último paso que empezó, y «No corrió ningún paso» no está en ninguna parte.
ESPERADOS['corte-entre'].push('title="Después del paso 4 de 8, Pagos: se agotó el tiempo máximo de la ejecución"');
AUSENTES['corte-entre'].push('No corrió ningún paso');

/** Opciones de la vista previa por escenario (scripts que inyecta en la página). */
const OPCIONES = { clic: { conClic: true }, 'historial-abierto': { conAbrir: true }, 'historial-semana': { conSemana: true } };
// 25-22 (WR-102): las dos abren la primera fila terminada, que es la del corte.
Object.assign(OPCIONES, { cortado: { conAbrir: true }, 'corte-entre': { conAbrir: true } });

const PROHIBIDOS = ['Cargando el panel…', 'undefined', 'NaN', '[object Object]', TENANTS[0].id];

const CHROME_ARGS = [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--disable-background-networking',
];

// 25-17: tiempo virtual por escenario (9 s los demás). disparo-colgado necesita el clic de 1 s, el tope
// de 10 s del disparo, una cadencia de 3.5 s y margen (medido: el botón se libera entre 13.0 y 14.6 s).
const PRESUPUESTO = { 'disparo-colgado': 16000 };

const arg = (nombre) => {
    const i = process.argv.indexOf('--' + nombre);
    return i > -1 ? process.argv[i + 1] || '' : null;
};

function buscarChrome() {
    const c = [process.env.CHROME_BIN, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
    const bases = [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA,
        'C:\\Program Files', 'C:\\Program Files (x86)'];
    for (const b of bases) {
        if (b) c.push(path.join(b, 'Google', 'Chrome', 'Application', 'chrome.exe'), path.join(b, 'Microsoft', 'Edge', 'Application', 'msedge.exe'));
    }
    return c.find((f) => f && fs.existsSync(f)) || null;
}

/** Texto del DOM serializado con las entidades de HTML resueltas. */
const decodificar = (s) => s.replace(/&nbsp;/g, '\u00a0').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

function chrome(binario, perfil, url, presupuesto) {
    return new Promise((resolver) => {
        execFile(binario, [...CHROME_ARGS, '--virtual-time-budget=' + presupuesto, '--user-data-dir=' + perfil, '--dump-dom', url],
            { timeout: 60000, maxBuffer: 32 * 1024 * 1024 },
            (err, stdout) => resolver(err ? { error: 'Chrome no terminó bien: ' + String(err.message).split('\n')[0] } : { dom: stdout }));
    });
}

function revisar(escenario, dom, origen) {
    const problemas = [];
    // 25-17: sin los <script> de la página; la lista de peticiones y la sonda son <pre> y se quedan.
    const texto = decodificar(dom.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, ''));
    for (const t of ESPERADOS[escenario]) if (!texto.includes(t)) problemas.push('falta «' + t + '»');
    for (const [t, n] of MINIMOS[escenario] || []) {
        const k = texto.split(t).length - 1;
        if (k < n) problemas.push('«' + t + '» aparece ' + k + ' veces (mínimo ' + n + ')');
    }
    for (const t of PROHIBIDOS) if (texto.includes(t)) problemas.push('contiene «' + t + '»');
    for (const t of AUSENTES[escenario] || []) if (texto.includes(t)) problemas.push('todavía dice «' + t + '»');
    if (DETALLE[escenario]) problemas.push(...revisarDetalle(texto, DETALLE[escenario], DETALLE_AUSENTES[escenario]));
    let recursos = [];
    const m = /<pre id="__recursos">([\s\S]*?)<\/pre>/.exec(dom);
    if (!m) {
        problemas.push('no está la lista de peticiones (<pre id="__recursos">)');
    } else {
        try {
            recursos = JSON.parse(decodificar(m[1]));
        } catch (e) {
            problemas.push('la lista de peticiones no es JSON');
        }
        if (!Array.isArray(recursos) || recursos.length === 0) problemas.push('la lista de peticiones está vacía');
        const ajenas = (Array.isArray(recursos) ? recursos : []).filter((u) => typeof u !== 'string' || !u.startsWith(origen + '/'));
        if (ajenas.length) problemas.push('peticiones fuera del origen local: ' + ajenas.join(', '));
    }
    return { problemas, recursos };
}

/** La fila desplegada: su celda sc-detalle trae los textos, no trae los ausentes, y el botón abierto apunta (aria-controls) a su <tr>. */
function revisarDetalle(texto, textos, ausentes = []) {
    const td = /<td\b[^>]*\bclass="sc-detalle"[^>]*>([\s\S]*?)<\/td>/.exec(texto);
    if (!td) return ['no está la fila desplegada (<td class="sc-detalle">)'];
    const problemas = textos.filter((t) => !td[1].includes(t)).map((t) => 'la fila desplegada no dice «' + t + '»');
    for (const t of ausentes) if (td[1].includes(t)) problemas.push('la fila desplegada todavía dice «' + t + '»');
    const boton = /<button\b[^>]*aria-expanded="true"[^>]*>/.exec(texto);
    const destino = boton && /aria-controls="([^"]+)"/.exec(boton[0]);
    if (!destino) problemas.push('el botón abierto no tiene aria-controls');
    else if (!new RegExp('<tr\\b[^>]*\\bid="' + destino[1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"[^>]*>\\s*<td\\b[^>]*\\bclass="sc-detalle"').test(texto)) {
        problemas.push('aria-controls="' + destino[1] + '" no apunta a la fila desplegada');
    }
    return problemas;
}

async function correr(binario, escenario, carpetaDom) {
    const app = crearVistaPrevia({ escenario, conRecursos: true, ...OPCIONES[escenario] });
    const servidor = await new Promise((resolver, rechazar) => {
        const s = app.listen(0, '127.0.0.1', () => resolver(s));
        s.on('error', rechazar);
    });
    const origen = 'http://127.0.0.1:' + servidor.address().port;
    const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'sageconnect-humo-'));
    try {
        const r = await chrome(binario, perfil, origen + '/ejecucion.html', PRESUPUESTO[escenario] || 9000);
        servidor.closeAllConnections();
        await new Promise((resolver) => servidor.close(() => resolver()));
        if (r.error) return { origen, problemas: [r.error], recursos: [] };
        if (carpetaDom) fs.writeFileSync(path.join(carpetaDom, escenario + '.html'), r.dom);
        return { origen, ...revisar(escenario, r.dom, origen) };
    } finally {
        if (servidor.listening) servidor.close();
        try {
            fs.rmSync(perfil, { recursive: true, force: true, maxRetries: 3 });
        } catch (e) {
            console.log('Aviso: no se pudo borrar el perfil temporal ' + perfil + ' (' + e.code + ')');
        }
    }
}

async function main() {
    const binario = buscarChrome();
    if (!binario) {
        console.log('OMITIDO: no se encontró Chrome');
        return 3;
    }
    const solo = arg('escenario');
    if (solo !== null && !ESPERADOS[solo]) {
        console.log('FALLA: escenario desconocido «' + solo + '»');
        return 1;
    }
    const carpetaDom = arg('guardar-dom');
    if (carpetaDom) fs.mkdirSync(carpetaDom, { recursive: true });
    const lista = solo ? [solo] : Object.keys(ESPERADOS);
    let fallas = 0;
    for (const escenario of lista) {
        const r = await correr(binario, escenario, carpetaDom);
        if (r.problemas.length) {
            fallas++;
            console.log('FALLA ' + escenario + ': ' + r.problemas.join('; '));
        } else {
            console.log('PASA  ' + escenario + ' (' + r.recursos.length + ' peticiones, todas a ' + r.origen + ')');
        }
        if (arg('recursos') !== null) for (const u of r.recursos) console.log('      ' + u);
    }
    console.log((lista.length - fallas) + ' de ' + lista.length + ' escenarios pasan');
    return fallas ? 1 : 0;
}

main().then((codigo) => {
    process.exitCode = codigo;
}, (e) => {
    console.log('FALLA: ' + (e && e.message ? e.message : String(e)));
    process.exitCode = 1;
});
