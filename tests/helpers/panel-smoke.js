/**
 * Prueba de humo del panel de ejecución (fase 25, plan 25-10).
 *
 * Por cada escenario levanta la vista previa (tests/helpers/panel-preview.js) en
 * 127.0.0.1 con un puerto libre, abre la página con Chrome sin ventana
 * (--dump-dom) y revisa el DOM ya pintado:
 * - los textos esperados del escenario (tabla ESPERADOS);
 * - que #app ya no diga «Cargando el panel…» y que no aparezcan los textos
 *   prohibidos (PROHIBIDOS) ni el id de empresa del conjunto fijo;
 * - que la lista de peticiones de la página (Resource Timing, que la vista
 *   previa escribe en <pre id="__recursos">) solo traiga el origen local.
 *
 * Con --virtual-time-budget las animaciones CSS no avanzan: los avisos que se
 * cierran solos siguen en el DOM al final, y ningún texto esperado depende de
 * ese cierre (se revisa a mano en 25-12 y en zcl-rds-test en 25-13).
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
};

/** Textos que deben aparecer al menos n veces. */
const MINIMOS = { error: [['No corrió', 5]] };

const PROHIBIDOS = ['Cargando el panel…', 'undefined', 'NaN', '[object Object]', TENANTS[0].id];

const CHROME_ARGS = [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--disable-background-networking', '--virtual-time-budget=9000',
];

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

function chrome(binario, perfil, url) {
    return new Promise((resolver) => {
        execFile(binario, [...CHROME_ARGS, '--user-data-dir=' + perfil, '--dump-dom', url],
            { timeout: 60000, maxBuffer: 32 * 1024 * 1024 },
            (err, stdout) => resolver(err ? { error: 'Chrome no terminó bien: ' + String(err.message).split('\n')[0] } : { dom: stdout }));
    });
}

function revisar(escenario, dom, origen) {
    const problemas = [];
    const texto = decodificar(dom);
    for (const t of ESPERADOS[escenario]) if (!texto.includes(t)) problemas.push('falta «' + t + '»');
    for (const [t, n] of MINIMOS[escenario] || []) {
        const k = texto.split(t).length - 1;
        if (k < n) problemas.push('«' + t + '» aparece ' + k + ' veces (mínimo ' + n + ')');
    }
    for (const t of PROHIBIDOS) if (texto.includes(t)) problemas.push('contiene «' + t + '»');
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

async function correr(binario, escenario, carpetaDom) {
    const app = crearVistaPrevia({ escenario, conRecursos: true, conClic: escenario === 'clic' });
    const servidor = await new Promise((resolver, rechazar) => {
        const s = app.listen(0, '127.0.0.1', () => resolver(s));
        s.on('error', rechazar);
    });
    const origen = 'http://127.0.0.1:' + servidor.address().port;
    const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'sageconnect-humo-'));
    try {
        const r = await chrome(binario, perfil, origen + '/ejecucion.html');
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
