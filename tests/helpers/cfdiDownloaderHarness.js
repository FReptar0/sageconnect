/**
 * Arnés para correr downloadCFDI (src/controller/CFDI_Downloader.js) de punta a punta con dobles
 * (fase 26, plan 26-01, REQ-26-05). Lo usa tests/controller/CFDI_Downloader.addenda.test.js para
 * congelar la addenda nacional, y lo reutiliza 26-04 para comparar la addenda extranjera
 * (REQ-26-11).
 *
 * Por qué hace falta: CFDI_Downloader.js solo exporta downloadCFDI, y downloadCFDI resuelve ANTES
 * de escribir la addenda. El resto del flujo sigue por callbacks: el stream termina, fs.readFile
 * lee el XML, se pide el proveedor, se arma la addenda con xml2js y se escribe con fs.writeFile.
 * Para esperar sin dormir, waitForAddendaWrite envuelve fs.writeFile y resuelve una promesa en el
 * callback de la escritura del archivo esperado.
 *
 * Los fixtures de la carpeta nacional son reales y anonimizados (ver
 * tests/fixtures/national/ORIGEN.md).
 *
 * No termina en .test.js, así que jest no lo corre como suite. El objeto `jest` lo inyecta el
 * entorno de jest a cada módulo: aquí solo se usa dentro de funciones, de modo que el archivo
 * también carga con node.
 */

const fs = require('fs');
const path = require('path');
const { Readable } = require('stream');
const xml2js = require('xml2js');

const NATIONAL_DIR = path.join(__dirname, '..', 'fixtures', 'national');

/**
 * Los tres fixtures nacionales y el UUID del XML. El UUID sale del atributo UUID de
 * tfd:TimbreFiscalDigital: con él arma downloadCFDI el nombre del archivo que escribe.
 */
function loadNationalFixtures() {
    const xml = fs.readFileSync(path.join(NATIONAL_DIR, 'cfdi-nacional.xml'), 'utf8');
    const documento = JSON.parse(fs.readFileSync(path.join(NATIONAL_DIR, 'documento-nacional.json'), 'utf8'));
    const proveedor = JSON.parse(fs.readFileSync(path.join(NATIONAL_DIR, 'proveedor-nacional.json'), 'utf8'));
    const timbre = /<tfd:TimbreFiscalDigital\b[^>]*\sUUID="([^"]+)"/.exec(xml);
    if (!timbre) {
        throw new Error('cfdi-nacional.xml no trae el UUID en tfd:TimbreFiscalDigital');
    }
    return { xml, documento, proveedor, uuid: timbre[1] };
}

/** URL del XML que entrega GET .../files: el nombre del archivo sale de su último segmento sin la consulta. */
function xmlFileUrl(uuid) {
    return 'http://files.test/' + uuid + '.xml?token=t';
}

/**
 * Doble de portalClient.get para el flujo nacional. Reparte por URL:
 *   .../cfdis/<documento.id>/files           -> { data: { xml: xmlFileUrl(uuid) } }
 *   xmlFileUrl(uuid) con responseType stream -> { data: Readable con el XML }
 *   .../providers/<metadata.provider_id>     -> { data: proveedor }
 * Cualquier otra URL lanza «URL no modelada», como tests/helpers/getTypesCfdiFakes.js.
 * Devuelve { get, calls }; cada llamada guarda { url, config }.
 */
function createNationalPortal({ documento, xml, proveedor, uuid }) {
    const calls = [];

    async function get(url, config) {
        calls.push({ url, config });
        if (url.endsWith('/cfdis/' + documento.id + '/files')) {
            return { data: { xml: xmlFileUrl(uuid) } };
        }
        if (url === xmlFileUrl(uuid) && config && config.responseType === 'stream') {
            return { data: Readable.from([xml]) };
        }
        if (url.endsWith('/providers/' + documento.metadata.provider_id)) {
            return { data: proveedor };
        }
        throw new Error('URL no modelada: ' + url);
    }

    return { get, calls };
}

/**
 * Espía de fsModule.writeFile que llama al writeFile real. En el llamado cuyo primer argumento es
 * targetPath, resuelve `done` (o lo rechaza con el error) cuando termina la escritura, después de
 * llamar al callback original. Los demás llamados pasan sin cambio. Quien lo use restaura el espía
 * con spy.mockRestore().
 */
function waitForAddendaWrite(fsModule, targetPath) {
    const realWriteFile = fsModule.writeFile;
    let resolver;
    let rechazar;
    const done = new Promise((resolve, reject) => {
        resolver = resolve;
        rechazar = reject;
    });

    const spy = jest.spyOn(fsModule, 'writeFile').mockImplementation(function (file, ...resto) {
        if (file !== targetPath) {
            return realWriteFile.call(fsModule, file, ...resto);
        }
        const callback = typeof resto[resto.length - 1] === 'function' ? resto.pop() : null;
        return realWriteFile.call(fsModule, file, ...resto, (err) => {
            try {
                if (callback) callback(err);
            } finally {
                if (err) rechazar(err);
                else resolver();
            }
        });
    });

    return { done, spy };
}

/**
 * Renglones «ruta [atributos en orden]» de los elementos con atributos del subárbol cfdi:Addenda,
 * leídos con xml2js.parseString y ordenados por ruta. Las rutas son relativas a cfdi:Addenda y los
 * atributos van en el orden en que aparecen en el XML.
 */
function addendaNames(xmlText) {
    let resultado = null;
    let error = null;
    xml2js.parseString(xmlText, (err, res) => {
        error = err;
        resultado = res;
    });
    if (error) throw error;
    if (!resultado) throw new Error('xml2js.parseString no respondió en forma síncrona');

    const comprobante = resultado['cfdi:Comprobante'];
    const addenda = comprobante && comprobante['cfdi:Addenda'] ? comprobante['cfdi:Addenda'][0] : null;
    if (!addenda || typeof addenda !== 'object') return [];

    const filas = [];
    (function recorrer(nodo, ruta) {
        for (const llave of Object.keys(nodo)) {
            if (llave === '$' || llave === '_') continue;
            for (const hijo of nodo[llave]) {
                const rutaHijo = ruta ? ruta + '/' + llave : llave;
                if (hijo && typeof hijo === 'object') {
                    if (hijo.$) filas.push(rutaHijo + ' [' + Object.keys(hijo.$).join(', ') + ']');
                    recorrer(hijo, rutaHijo);
                }
            }
        }
    })(addenda, '');

    return filas.sort();
}

module.exports = {
    NATIONAL_DIR,
    loadNationalFixtures,
    xmlFileUrl,
    createNationalPortal,
    waitForAddendaWrite,
    addendaNames
};
