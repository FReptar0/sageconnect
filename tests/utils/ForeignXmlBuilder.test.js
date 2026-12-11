const { describe, test, expect } = require('@jest/globals');
const fs = require('fs');
const path = require('path');
const { Builder, parseString } = require('xml2js');
const { addendaNames } = require('../helpers/cfdiDownloaderHarness');

/**
 * REQ-26-08 a REQ-26-11 (fase 26): el XML de un documento extranjero, campo por campo.
 *
 * Qué fija este archivo:
 *   - REQ-26-08 / D-02: los campos fijos salen de una sola constante congelada (CAMPOS_FIJOS) y el
 *     XML armado con los datos reales de EXT004 y NCEXT001 coincide, atributo por atributo después
 *     de parseString, con las muestras de Hortensia (tests/fixtures/foreign/*-hortensia.xml). De
 *     esas muestras solo valen los campos fijos, la estructura y las variables que coinciden con el
 *     sandbox de hoy: su addenda (provider_id, bank, grupos) es de otro proveedor (ORIGEN.md).
 *   - REQ-26-09 / D-14: Folio, Moneda, montos con dos decimales, Emisor, Receptor y Descripcion
 *     salen del portal y de la empresa; un total o una moneda inválidos lanzan con su code (M-3,
 *     D-16), nunca sale NaN; el texto queda escapado y sin los caracteres que XML 1.0 no admite.
 *   - D-10 (decisión de Hortensia del 2026-12-10): TipoCambio es TIPO_CAMBIO = '10' en moneda
 *     extranjera, para que el importador busque el tipo de cambio del día anterior, y '1' en un
 *     documento en MXN, que el importador toma como pesos. Es el único atributo que difiere de las
 *     muestras, que traen "1".
 *   - REQ-26-11 / D-13: la addenda tiene los mismos elementos y atributos, en el mismo orden, que
 *     la nacional, comparada contra el fuente de src/controller/CFDI_Downloader.js y contra el XML
 *     nacional congelado en 26-01; TipoProveedor es FOREIGN y el banco es bank_name || bank,
 *     porque las cuentas extranjeras traen el banco en bank.
 *   - D-13 / M-4: la regla de la OC (OC.value.raw, luego catalog_item, luego Orden_de_compra).
 *     Su paridad con la regla nacional, corriendo downloadCFDI, está en
 *     tests/utils/ForeignXmlBuilder.paridad-oc.test.js.
 *   - D-02 / D-31: el módulo es puro: un solo require (xml2js), sin temporizadores ni colecciones
 *     de módulo, y sus constantes están congeladas.
 *
 * Los datos son los fixtures anonimizados de 26-01 (D-23); los casos sintéticos usan valores de
 * prueba, sin datos de ninguna persona.
 *
 * Prueba negativa (S-6 / D-24), corriendo esta suite contra origin/master:
 *   DEBEN FALLAR todos los casos menos dos que no dependen del módulo: B-11b (el supuesto de
 *   xml2js sobre atributos null) y la guarda de B-07 que comprueba que la rebanada del fuente
 *   nacional no está vacía. src/utils/ForeignXmlBuilder.js no existe.
 */

const FOREIGN_DIR = path.join(__dirname, '../fixtures/foreign');
const NATIONAL_DIR = path.join(__dirname, '../fixtures/national');
const BUILDER_PATH = path.join(__dirname, '..', '..', 'src', 'utils', 'ForeignXmlBuilder.js');
const CFDI_DOWNLOADER_PATH = path.join(__dirname, '..', '..', 'src', 'controller', 'CFDI_Downloader.js');

const DOCUMENTOS = JSON.parse(fs.readFileSync(path.join(FOREIGN_DIR, 'documentos-foreign.json'), 'utf8')).items;
const NOTAS = JSON.parse(fs.readFileSync(path.join(FOREIGN_DIR, 'notas-foreign.json'), 'utf8')).items;
const PROVEEDORES = JSON.parse(fs.readFileSync(path.join(FOREIGN_DIR, 'proveedores-foreign.json'), 'utf8')).proveedores;
const EXT004_XML = fs.readFileSync(path.join(FOREIGN_DIR, 'ext004-hortensia.xml'), 'utf8');
const NCEXT001_XML = fs.readFileSync(path.join(FOREIGN_DIR, 'ncext001-hortensia.xml'), 'utf8');
const NACIONAL_XML = fs.readFileSync(path.join(NATIONAL_DIR, 'cfdi-nacional-con-addenda.xml'), 'utf8');

const EMPRESA = Object.freeze({ rfc: 'AAA010101AAB', nombre: 'EMPRESA DE PRUEBA SA DE CV', idBase: 'COPDAT' });

const ENCABEZADO = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';

/** Carga el builder de forma perezosa, para que en rojo falle cada caso y no la carga de la suite. */
function loadBuilder() {
    return require(BUILDER_PATH);
}

function clone(value) {
    return JSON.parse(JSON.stringify(value));
}

function documentoDe(lista, identifier) {
    const encontrado = lista.find((item) => item.identifier === identifier);
    if (!encontrado) throw new Error('fixture sin ' + identifier);
    return clone(encontrado);
}

function proveedorDe(documento) {
    const proveedor = PROVEEDORES[documento.metadata.provider_id];
    if (!proveedor) throw new Error('fixture sin el proveedor ' + documento.metadata.provider_id);
    return clone(proveedor);
}

const ext004 = () => documentoDe(DOCUMENTOS, 'EXT004');
const ext005 = () => documentoDe(DOCUMENTOS, 'EXT005');
const ncext001 = () => documentoDe(NOTAS, 'NCEXT001');

/** Arma el XML de un documento con su proveedor del fixture, o con el que se pase. */
function construir(documento, { tipo = 'I', proveedor = proveedorDe(documento), empresa = EMPRESA } = {}) {
    return loadBuilder().buildForeignXml({ tipo, documento, proveedor, empresa });
}

/** parseString de xml2js, que con un texto responde en forma síncrona. */
function parse(xmlText) {
    let resultado = null;
    let error = null;
    parseString(xmlText, (err, res) => {
        error = err;
        resultado = res;
    });
    if (error) throw error;
    return resultado;
}

/** Los atributos de cada nodo del XML, por nombre corto. */
function nodos(xmlText) {
    const comprobante = parse(xmlText)['cfdi:Comprobante'];
    const concepto = comprobante['cfdi:Conceptos'][0]['cfdi:Concepto'][0];
    const impuestos = comprobante['cfdi:Impuestos'][0];
    const addendaEmisor = comprobante['cfdi:Addenda'][0]['cfdi:AddendaEmisor'][0];
    const proveedor = addendaEmisor['cfdi:Proveedor'][0];
    return {
        comprobante: comprobante.$,
        emisor: comprobante['cfdi:Emisor'][0].$,
        receptor: comprobante['cfdi:Receptor'][0].$,
        concepto: concepto.$,
        trasladoConcepto: concepto['cfdi:Impuestos'][0]['cfdi:Traslados'][0]['cfdi:Traslado'][0].$,
        impuestos: impuestos.$,
        trasladoGlobal: impuestos['cfdi:Traslados'][0]['cfdi:Traslado'][0].$,
        docto: addendaEmisor['cfdi:DoctoDatosAdi'][0].$,
        proveedor: proveedor.$,
        domicilio: proveedor['cfdi:DomicilioProv'][0].$,
    };
}

/** «ruta [atributos en orden]» de cada elemento, en orden de documento, con o sin atributos. */
function esqueleto(xmlText) {
    const filas = [];
    (function recorrer(nodo, nombre, ruta) {
        const aqui = ruta ? ruta + '/' + nombre : nombre;
        const atributos = nodo && typeof nodo === 'object' && nodo.$ ? Object.keys(nodo.$) : [];
        filas.push(aqui + ' [' + atributos.join(', ') + ']');
        if (!nodo || typeof nodo !== 'object') return;
        for (const llave of Object.keys(nodo)) {
            if (llave === '$' || llave === '_') continue;
            for (const hijo of nodo[llave]) recorrer(hijo, llave, aqui);
        }
    })(parse(xmlText)['cfdi:Comprobante'], 'cfdi:Comprobante', '');
    return filas;
}

/**
 * Las filas de addendaNames, pero sacadas del FUENTE de CFDI_Downloader.js: las llaves entre
 * comillas de los elementos cfdi: y de los objetos '$', entre `const addenda = {` y la asignación
 * a result['cfdi:Comprobante']['cfdi:Addenda']. Devuelve null si no encuentra la rebanada.
 */
function addendaNamesDelFuente(fuente) {
    const inicio = fuente.indexOf('const addenda = {');
    const fin = fuente.indexOf("result['cfdi:Comprobante']['cfdi:Addenda']");
    if (inicio < 0 || fin <= inicio) return null;
    const rebanada = fuente.slice(inicio + 'const addenda = '.length, fin);
    const abiertos = [];
    const atributos = {};
    let profundidad = 0;
    let ultimaLlave = null;
    const token = /'([^']*)'\s*:|[{}]/g;
    let m;
    while ((m = token.exec(rebanada)) !== null) {
        if (m[0] === '{') {
            profundidad += 1;
            abiertos[profundidad] = ultimaLlave;
            ultimaLlave = null;
        } else if (m[0] === '}') {
            profundidad -= 1;
        } else {
            ultimaLlave = m[1];
            if (abiertos[profundidad] === '$') {
                const ruta = abiertos.slice(2, profundidad).join('/');
                (atributos[ruta] = atributos[ruta] || []).push(m[1]);
            }
        }
    }
    return Object.keys(atributos).map((ruta) => ruta + ' [' + atributos[ruta].join(', ') + ']').sort();
}

/** Captura el error que lanza fn, o null si no lanza. */
function errorDe(fn) {
    try {
        fn();
    } catch (error) {
        return error;
    }
    return null;
}

// [nodo, atributo]: los campos fijos de REQ-26-08 (26-PATTERNS.md, § ForeignXmlBuilder).
const CAMPOS_FIJOS_COMPARADOS = [
    ['comprobante', 'Version'], ['comprobante', 'xmlns:cfdi'], ['comprobante', 'Exportacion'],
    ['comprobante', 'FormaPago'], ['comprobante', 'MetodoPago'], ['comprobante', 'Serie'],
    ['emisor', 'Rfc'], ['emisor', 'RegimenFiscal'], ['receptor', 'UsoCFDI'],
    ['concepto', 'Cantidad'], ['concepto', 'ClaveProdServ'], ['concepto', 'ObjetoImp'],
    ['trasladoConcepto', 'Impuesto'], ['trasladoConcepto', 'TipoFactor'],
    ['trasladoConcepto', 'TasaOCuota'], ['trasladoConcepto', 'Importe'],
    ['trasladoGlobal', 'Impuesto'], ['trasladoGlobal', 'TipoFactor'],
    ['trasladoGlobal', 'TasaOCuota'], ['trasladoGlobal', 'Importe'],
    ['impuestos', 'TotalImpuestosTrasladados'], ['proveedor', 'TipoProveedor'],
];

// Variables del portal y de la empresa que, con los datos de hoy, también coinciden con las muestras.
// TipoCambio no está: las muestras traen "1" y lo decidido el 2026-12-10 es "10" en moneda extranjera
// (D-10); lo fijan aparte B-01, B-02 y B-11.
const VARIABLES_COMPARADAS = [
    ['comprobante', 'Folio'], ['comprobante', 'Moneda'], ['comprobante', 'SubTotal'],
    ['comprobante', 'Total'], ['comprobante', 'Fecha'],
    ['comprobante', 'TipoDeComprobante'], ['receptor', 'Nombre'], ['receptor', 'Rfc'],
    ['emisor', 'Nombre'], ['concepto', 'ValorUnitario'], ['concepto', 'Importe'],
    ['trasladoConcepto', 'Base'], ['trasladoGlobal', 'Base'],
    ['docto', 'OrdenCompra'], ['docto', 'AFE'],
];

describe('B-01 EXT004 contra la muestra de Hortensia', () => {
    test.each([...CAMPOS_FIJOS_COMPARADOS, ...VARIABLES_COMPARADAS])('%s/@%s igual a la muestra', (nodo, atributo) => {
        const armado = nodos(construir(ext004()));
        const muestra = nodos(EXT004_XML);
        expect(muestra[nodo][atributo]).toBeDefined();
        expect(armado[nodo][atributo]).toBe(muestra[nodo][atributo]);
    });

    test('la Descripcion de EXT004 es la de la muestra', () => {
        expect(nodos(construir(ext004())).concepto.Descripcion).toBe(nodos(EXT004_XML).concepto.Descripcion);
    });

    test('mismos elementos y atributos, en el mismo orden, que la muestra', () => {
        expect(esqueleto(construir(ext004()))).toEqual(esqueleto(EXT004_XML));
    });

    test('TipoCambio es "10" y no el "1" de la muestra: EXT004 es en USD (D-10, decisión del 2026-12-10)', () => {
        expect(nodos(EXT004_XML).comprobante.TipoCambio).toBe('1');
        expect(nodos(construir(ext004())).comprobante.TipoCambio).toBe('10');
    });
});

describe('B-02 NCEXT001 (tipo E) contra su muestra', () => {
    test.each([...CAMPOS_FIJOS_COMPARADOS, ...VARIABLES_COMPARADAS])('%s/@%s igual a la muestra', (nodo, atributo) => {
        const armado = nodos(construir(ncext001(), { tipo: 'E' }));
        const muestra = nodos(NCEXT001_XML);
        expect(armado[nodo][atributo]).toBe(muestra[nodo][atributo]);
    });

    test('sale con TipoDeComprobante="E" y la estructura de la muestra, aunque la nota esté aplicada', () => {
        const xml = construir(ncext001(), { tipo: 'E' });
        expect(nodos(xml).comprobante.TipoDeComprobante).toBe('E');
        expect(esqueleto(xml)).toEqual(esqueleto(NCEXT001_XML));
    });

    test('la Descripcion sale del portal, no de la muestra', () => {
        const nota = ncext001();
        expect(nodos(construir(nota, { tipo: 'E' })).concepto.Descripcion).toBe(nota.description);
    });

    test('TipoCambio es "10" también en la nota de crédito en USD (D-10)', () => {
        expect(nodos(NCEXT001_XML).comprobante.TipoCambio).toBe('1');
        expect(nodos(construir(ncext001(), { tipo: 'E' })).comprobante.TipoCambio).toBe('10');
    });
});

describe('B-03 encabezado y orden', () => {
    test('empieza con el encabezado de las muestras y los atributos del Comprobante van en su orden', () => {
        const xml = construir(ext004());
        expect(xml.startsWith(ENCABEZADO + '\n')).toBe(true);
        expect(Object.keys(nodos(xml).comprobante)).toEqual(Object.keys(nodos(EXT004_XML).comprobante));
    });

    test('un tipo que no es I ni E lanza un TypeError sin code: es un error del llamador, no un dato del portal', () => {
        const error = errorDe(() => construir(ext004(), { tipo: 'P' }));
        expect(error).toBeInstanceOf(TypeError);
        expect(error.message).toContain("'I' o 'E'");
        expect(error.code).toBeUndefined();
    });
});

describe('B-04 montos con dos decimales', () => {
    test.each([['5000'], [5000]])('total %p → 5000.00 en SubTotal, Total, ValorUnitario, Importe y las dos Base', (total) => {
        const documento = ext004();
        documento.total = total;
        const n = nodos(construir(documento));
        const montos = [n.comprobante.SubTotal, n.comprobante.Total, n.concepto.ValorUnitario,
            n.concepto.Importe, n.trasladoConcepto.Base, n.trasladoGlobal.Base];
        expect(montos).toEqual(Array(6).fill('5000.00'));
    });

    test.each([['EUR', 1500], ['CLP', '1500']])('%s %p → 1500.00 con su Moneda', (moneda, total) => {
        const documento = ext004();
        documento.currency = moneda;
        documento.total = total;
        const n = nodos(construir(documento));
        expect(n.comprobante.Moneda).toBe(moneda);
        expect([n.comprobante.SubTotal, n.comprobante.Total]).toEqual(['1500.00', '1500.00']);
    });

    test.each([['12.5', '12.50'], [' 12 ', '12.00'], [0, '0.00'], [1500, '1500.00']])('formatAmount(%p) = %p', (valor, esperado) => {
        expect(loadBuilder().formatAmount(valor)).toBe(esperado);
    });

    test.each([['abc'], [''], [null], [-1], [NaN], [Infinity], [1e21], [undefined]])('total %p: formatAmount da null y buildForeignXml lanza total-invalido', (total) => {
        expect(loadBuilder().formatAmount(total)).toBeNull();
        const documento = ext004();
        documento.total = total;
        expect(errorDe(() => construir(documento))).toMatchObject({ code: 'total-invalido' });
    });
});

describe('B-05 moneda y fecha', () => {
    test.each([[''], ['US'], ['US D'], [undefined], [840]])('moneda %p lanza moneda-invalida', (moneda) => {
        const documento = ext004();
        documento.currency = moneda;
        expect(errorDe(() => construir(documento))).toMatchObject({ code: 'moneda-invalida' });
    });

    test('una date ilegible lanza fecha-invalida', () => {
        const documento = ext004();
        documento.date = 'no es fecha';
        expect(errorDe(() => construir(documento))).toMatchObject({ code: 'fecha-invalida' });
    });

    test('con varios datos malos se informa primero el total, luego la moneda y luego la fecha (el orden de 26-05)', () => {
        const documento = ext004();
        Object.assign(documento, { total: 'abc', currency: '', date: 'no es fecha' });
        expect(errorDe(() => construir(documento))).toMatchObject({ code: 'total-invalido' });
        documento.total = 1;
        expect(errorDe(() => construir(documento))).toMatchObject({ code: 'moneda-invalida' });
        documento.currency = 'USD';
        expect(errorDe(() => construir(documento))).toMatchObject({ code: 'fecha-invalida' });
    });
});

describe('B-06 escapado y caracteres que XML 1.0 no admite', () => {
    test('comillas, &, < y acentos quedan escapados y vuelven iguales; el \\u0001 se quita', () => {
        const descripcion = 'Servicio "consultoría" & <soporte> \'técnico\' ñ ü';
        const documento = ext004();
        documento.description = descripcion + '\u0001';
        documento.issuer.name = 'PROVEEDOR & ASOCIADOS LTD';
        const xml = construir(documento);
        expect(xml).toContain('&amp;');
        expect(xml).toContain('&lt;');
        expect(xml).toContain('&quot;');
        const n = nodos(xml);
        expect(n.concepto.Descripcion).toBe(descripcion);
        expect(n.emisor.Nombre).toBe('PROVEEDOR & ASOCIADOS LTD');
    });

    test('los sustitutos sueltos, \\uFFFE y \\uFFFF se quitan; un emoji completo se conserva', () => {
        const documento = ext004();
        documento.description = 'A\uD83DB 😀 C\uDE00D￾E￿';
        expect(nodos(construir(documento)).concepto.Descripcion).toBe('AB 😀 CDE');
    });

    test('Folio y Emisor/@Nombre se recortan; sin issuer.name, Emisor/@Nombre es el name del proveedor', () => {
        const documento = ext004();
        documento.identifier = '  EXT004  ';
        documento.issuer = { rfc: 'XEXX010101000' };
        const proveedor = proveedorDe(documento);
        const n = nodos(construir(documento, { proveedor }));
        expect(n.comprobante.Folio).toBe('EXT004');
        expect(n.emisor.Nombre).toBe(proveedor.name);
    });
});

describe('B-07 la addenda es la nacional', () => {
    const fuente = fs.readFileSync(CFDI_DOWNLOADER_PATH, 'utf8');
    const delFuente = addendaNamesDelFuente(fuente);

    test('la rebanada del fuente nacional no está vacía (si no, las comparaciones no mirarían nada)', () => {
        expect(delFuente).not.toBeNull();
        expect(delFuente).toHaveLength(3);
        expect(delFuente.join(' ')).toContain('TipoProveedor');
    });

    test('addendaNames del XML extranjero = nombres del fuente de CFDI_Downloader.js = addendaNames del XML nacional congelado', () => {
        const extranjero = addendaNames(construir(ext004()));
        expect(extranjero).toEqual(delFuente);
        expect(extranjero).toEqual(addendaNames(NACIONAL_XML));
    });

    test('TipoProveedor es FOREIGN y los datos del proveedor salen del portal', () => {
        const documento = ext004();
        const n = nodos(construir(documento));
        expect(n.proveedor).toMatchObject({
            IdBase: 'COPDAT', provider_id: documento.metadata.provider_id, external_id: '514-0114',
            bank: 'AEC', clabe: '', account: '0000000002', grupo_prov: 'PROUSD',
            grupo_fiscal: 'IVA16CLP', CuentaContable: '117000', TipoProveedor: 'FOREIGN',
        });
    });
});

/** EXT004 con su proveedor, cambiando solo bank_accounts. */
function proveedorConCuentas(bankAccounts) {
    const proveedor = proveedorDe(ext004());
    proveedor.expedient.bank_accounts = bankAccounts;
    return proveedor;
}

describe('B-08 banco de la primera cuenta', () => {
    test('objeto indexado por id con bank_name vacío y bank lleno → bank="JPMorgan Chase"', () => {
        const proveedor = proveedorConCuentas({ a1B2c3: { status: 'ACCEPTED', value: { bank_name: '', bank: 'JPMorgan Chase', clabe: '', account: '0000000009' } } });
        expect(loadBuilder().firstBankAccount(proveedor)).toEqual({ bank: 'JPMorgan Chase', clabe: '', account: '0000000009' });
        expect(nodos(construir(ext004(), { proveedor })).proveedor.bank).toBe('JPMorgan Chase');
    });

    test('con bank_name lleno gana bank_name → bank="BANAMEX"', () => {
        const proveedor = proveedorConCuentas({ a1B2c3: { value: { bank_name: 'BANAMEX', bank: '002', clabe: '000000000000000009', account: '0000000009' } } });
        expect(nodos(construir(ext004(), { proveedor })).proveedor).toMatchObject({ bank: 'BANAMEX', clabe: '000000000000000009' });
    });

    test('si la primera entrada no trae value, se toma la segunda', () => {
        const proveedor = proveedorConCuentas({ a1: { status: 'PENDING' }, b2: { value: { bank: 'SEGUNDO BANCO', account: '0000000008' } } });
        expect(loadBuilder().firstBankAccount(proveedor)).toEqual({ bank: 'SEGUNDO BANCO', clabe: '', account: '0000000008' });
    });

    test('bank_accounts como arreglo de entradas con value → la primera', () => {
        const proveedor = proveedorConCuentas([{ value: { bank: 'PRIMERO' } }, { value: { bank: 'SEGUNDO' } }]);
        expect(loadBuilder().firstBankAccount(proveedor).bank).toBe('PRIMERO');
    });

    test.each([
        ['sin proveedor', () => null],
        ['sin expedient', () => { const p = proveedorDe(ext004()); delete p.expedient; return p; }],
        ['sin bank_accounts', () => { const p = proveedorDe(ext004()); delete p.expedient.bank_accounts; return p; }],
        ['bank_accounts vacío', () => proveedorConCuentas({})],
        ['ninguna entrada trae value', () => proveedorConCuentas({ a1: { status: 'PENDING' }, b2: { value: null }, c3: null })],
    ])('%s: firstBankAccount da null y buildForeignXml lanza sin-cuenta', (etiqueta, crear) => {
        const proveedor = crear();
        expect(loadBuilder().firstBankAccount(proveedor)).toBeNull();
        expect(errorDe(() => construir(ext004(), { proveedor }))).toMatchObject({ code: 'sin-cuenta' });
    });
});

/** Entrada de additional_info; sin segundo argumento, sin la llave value (como llega vacía del portal). */
function campo(externalId, ...valor) {
    const entrada = { field: { external_id: externalId, name: externalId, type: 'TEXT' }, name: externalId, type: 'TEXT' };
    if (valor.length > 0) entrada.value = valor[0];
    return entrada;
}

describe('B-09 regla de la OC (extractDatosAdicionales)', () => {
    test.each([
        ['OC.value.raw', [campo('OC', { raw: 'PO1' })], 'PO1'],
        ['OC gana sobre Orden_de_compra', [campo('OC', { raw: 'PO1' }), campo('Orden_de_compra', { raw: 'PO2' })], 'PO1'],
        ['OC { raw: "" } cae a Orden_de_compra', [campo('OC', { raw: '' }), campo('Orden_de_compra', { raw: 'PO9001' })], 'PO9001'],
        ['OC de espacios cae a Orden_de_compra', [campo('OC', { raw: '   ' }), campo('Orden_de_compra', { raw: 'PO12' })], 'PO12'],
        ['catalog_item.external_id', [campo('OC', { raw: '', catalog_item: { external_id: 'PO777', name: 'PO 777' } })], 'PO777'],
        ['catalog_item.name', [campo('OC', { catalog_item: { name: 'PO888' } })], 'PO888'],
        ['OC con value null', [campo('OC', null), campo('Orden_de_compra', { raw: ' PO5 ' })], 'PO5'],
        ['OC y Orden_de_compra sin value', [campo('OC'), campo('Orden_de_compra')], ''],
        ['ninguno', [], ''],
        ['oc en minúsculas', [campo('oc', { raw: 'PO10' })], 'PO10'],
        ['ORDEN_DE_COMPRA en mayúsculas', [campo('ORDEN_DE_COMPRA', { raw: 'PO11' })], 'PO11'],
        ['los campos sin external_id se ignoran', [{ field: { id: 'x1', type: 'FILE' }, value: { raw: 'adjunto.pdf' } }, campo('Orden_de_compra', { raw: 'PO13' })], 'PO13'],
    ])('%s', (etiqueta, info, esperado) => {
        expect(loadBuilder().extractDatosAdicionales(info).ordenCompra).toBe(esperado);
    });

    test('AFE sale de su raw, y el additional_info real de EXT004 da PO9001 y su AFE', () => {
        const { extractDatosAdicionales } = loadBuilder();
        expect(extractDatosAdicionales([campo('AFE', { raw: 'AFE 1-8' })]).afe).toBe('AFE 1-8');
        expect(extractDatosAdicionales(ext004().metadata.additional_info)).toEqual({
            ordenCompra: 'PO9001', afe: 'AFE PRUEBA 1-8', descriGastosAdi: '', mtoGastosAdi: '',
        });
        expect(nodos(construir(ext005())).docto.OrdenCompra).toBe('');
    });

    test.each([[undefined], [null], ['texto'], [{ OC: 'PO1' }]])('additional_info %p → todo vacío', (info) => {
        expect(loadBuilder().extractDatosAdicionales(info)).toEqual({ ordenCompra: '', afe: '', descriGastosAdi: '', mtoGastosAdi: '' });
    });

    test('additional_amount { name: "Flete", amount: 12.5 } → DescriGastosAdi "Flete" y MtoGastosAdi "12.5"', () => {
        expect(loadBuilder().extractDatosAdicionales([], { name: 'Flete', amount: 12.5 })).toMatchObject({ descriGastosAdi: 'Flete', mtoGastosAdi: '12.5' });
        const documento = ext004();
        documento.metadata.additional_amount = { name: 'Flete', amount: 12.5 };
        expect(nodos(construir(documento)).docto).toMatchObject({ DescriGastosAdi: 'Flete', MtoGastosAdi: '12.5' });
    });
});

describe('B-10 contacto, domicilio y términos', () => {
    test('un contacto sin nombres da contact="" (nunca "undefined undefined")', () => {
        const proveedor = proveedorDe(ext004());
        proveedor.expedient.contacts = { c1: { value: { email: 'contacto9@example.com', phone: '5550000009' } } };
        const n = nodos(construir(ext004(), { proveedor }));
        expect(n.proveedor).toMatchObject({ contact: '', contact_email: 'contacto9@example.com', contact_phone: '5550000009' });
    });

    test('con nombres, el contacto es «nombre apellido» de la primera entrada', () => {
        const documento = ext005();
        expect(nodos(construir(documento)).proveedor.contact).toBe('Nombre1 Apellido1');
    });

    test('Localidad y Municipio salen de city, como en lo nacional', () => {
        const documento = ext005();
        const proveedor = proveedorDe(documento);
        const [direccion] = Object.values(proveedor.expedient.addresses);
        direccion.value.municipality = 'OTRO MUNICIPIO';
        const domicilio = nodos(construir(documento, { proveedor })).domicilio;
        expect(domicilio).toMatchObject({ Localidad: 'Ciudad Prueba', Municipio: 'Ciudad Prueba', Pais: 'CAN', CodigoPostal: '00000' });
    });

    test('un proveedor sin direcciones (514-0114) deja DomicilioProv con sus nueve atributos vacíos', () => {
        const domicilio = nodos(construir(ext004())).domicilio;
        expect(Object.keys(domicilio)).toHaveLength(9);
        expect(Object.values(domicilio)).toEqual(Array(9).fill(''));
    });

    test.each([[1, '1'], [30, '30'], [undefined, ''], [0, '']])('credit_days %p → Terminos %p', (dias, esperado) => {
        const proveedor = proveedorDe(ext004());
        proveedor.credit_days = dias;
        expect(nodos(construir(ext004(), { proveedor })).proveedor.Terminos).toBe(esperado);
    });
});

describe('B-11 TipoCambio (D-10, decisión de Hortensia del 2026-12-10)', () => {
    test('B-11a TIPO_CAMBIO vale "10" y es el TipoCambio del XML en moneda extranjera', () => {
        const { TIPO_CAMBIO } = loadBuilder();
        expect(TIPO_CAMBIO).toBe('10');
        expect(nodos(construir(ext004())).comprobante.TipoCambio).toBe(TIPO_CAMBIO);
    });

    test('B-11b supuesto de xml2js: un atributo null no se escribe y uno vacío sale Attr=""', () => {
        const xml = new Builder().buildObject({ a: { $: { x: null, y: '' } } });
        expect(xml).not.toContain('x=');
        expect(xml).toContain('y=""');
    });

    test.each([['CAD'], ['EUR'], ['CLP']])('B-11c un documento en %s también lleva TipoCambio "10"', (moneda) => {
        const documento = ext004();
        documento.currency = moneda;
        expect(nodos(construir(documento)).comprobante.TipoCambio).toBe('10');
    });

    test.each([['MXN', 'MXN'], ['mxn', 'mxn'], [' MXN ', 'MXN']])('B-11d un documento en %p lleva TipoCambio "1": el importador lo toma como pesos', (moneda, escrita) => {
        const documento = ext004();
        documento.currency = moneda;
        const n = nodos(construir(documento));
        expect(n.comprobante.Moneda).toBe(escrita);
        expect(n.comprobante.TipoCambio).toBe('1');
    });
});

describe('B-12 módulo puro', () => {
    test('el fuente sin comentarios tiene un solo require (xml2js), sin temporizadores, listeners ni colecciones de módulo', () => {
        const codigo = fs.readFileSync(BUILDER_PATH, 'utf8')
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .replace(/^\s*\/\/.*$/gm, '');
        expect(codigo).toMatch(/function buildForeignXml\(/);
        expect(codigo.match(/require\(/g)).toHaveLength(1);
        expect(codigo).toMatch(/require\('xml2js'\)/);
        expect(codigo).not.toMatch(/setTimeout\(|setInterval\(|\.on\(|\.addListener\(|new EventEmitter/);
        expect(codigo).not.toMatch(/^(const|let|var)\s[^=]*=\s*new (Map|Set)\(/m);
    });

    test('CAMPOS_FIJOS son los de Hortensia y están congelados, ella y cada objeto interno', () => {
        const { CAMPOS_FIJOS } = loadBuilder();
        expect(CAMPOS_FIJOS).toEqual({
            comprobante: { Version: '4.0', 'xmlns:cfdi': 'http://www.sat.gob.mx/cfd/4', Exportacion: '01', FormaPago: '99', MetodoPago: 'PPD', Serie: '' },
            emisor: { Rfc: 'XEXX010101000', RegimenFiscal: '616' },
            receptor: { UsoCFDI: 'G03' },
            concepto: { Cantidad: '1', ClaveProdServ: '00000000', ObjetoImp: '02' },
            traslado: { Impuesto: '002', TipoFactor: 'Tasa', TasaOCuota: '0.000000', Importe: '0.00' },
            impuestos: { TotalImpuestosTrasladados: '0.00' },
            proveedor: { TipoProveedor: 'FOREIGN' },
        });
        expect(Object.isFrozen(CAMPOS_FIJOS)).toBe(true);
        for (const interno of Object.values(CAMPOS_FIJOS)) {
            expect(Object.isFrozen(interno)).toBe(true);
        }
    });

    test('exporta exactamente las nueve piezas del contrato con 26-05', () => {
        expect(Object.keys(loadBuilder()).sort()).toEqual([
            'CAMPOS_FIJOS', 'TIPO_CAMBIO', 'buildForeignXml', 'extractDatosAdicionales', 'firstBankAccount',
            'formatAmount', 'formatMexicoDateTime', 'isRealIsoDate', 'mexicoDayOf',
        ]);
    });

    test('armar el XML no modifica el documento ni el proveedor', () => {
        const documento = ext004();
        const proveedor = proveedorDe(documento);
        const antes = JSON.stringify({ documento, proveedor });
        construir(documento, { proveedor });
        expect(JSON.stringify({ documento, proveedor })).toBe(antes);
    });
});
