/**
 * Modelos de prueba para src/controller/ForeignDocs_Downloader.js (fase 26, plan 26-05, D-22).
 *
 * Por qué modelan la base y el portal reales en vez de devolver lo que cada prueba quiere oír: es la
 * lección de la fase 23-04, un doble que no puede producir el estado real esconde bugs. Aquí cada
 * doble falla como fallaría lo real:
 *
 * - createSageParamDb: modela runParamQuery contra Sage 300 y FESA. La consulta de existencia (la que
 *   trae @vendor y @folio) solo existe en la base de la empresa y FESAPARAM solo en FESA: en otra
 *   base lanza «Invalid object name», como SQL Server. Compara proveedor y folio con la igualdad de
 *   SQL Server, que ignora los espacios finales de una columna char y, con intercalación CI, las
 *   mayúsculas (sqlEquals de getTypesCfdiFakes.js). Una fila de APIBH con ERRENTRY distinto de 0
 *   solo cuenta si el SQL no filtra por ERRENTRY = 0. Y lanza si el folio, el proveedor o el RFC
 *   aparecen pegados en el texto del SQL: así se prueba que viajan como parámetros (REQ-26-06).
 * - createProviderPortal: modela GET .../providers/{id} del portal. Cualquier otra URL lanza «URL no
 *   modelada», como createPortal de getTypesCfdiFakes.js; un id que no conoce responde 404 y
 *   failures[id] responde ese estado HTTP (o ese código de red), con la forma de error de axios.
 *   Cada respuesta es una copia: lo que haga el controlador con ella no cambia el modelo.
 * - makeForeignItem y makeForeignProvider: documentos y proveedores con la forma real del sandbox
 *   (tests/fixtures/foreign/, medida en 26-01): created_at en milisegundos, date con el desfase de
 *   México, uuid vacío, la OC en metadata.additional_info (un campo vacío llega SIN la llave value)
 *   y las cuentas, direcciones y contactos en objetos indexados por id, con value en cada entrada.
 * - EXTRANJEROS_LINE y AVISO_LINE: las dos líneas de ForeignDocs.log (D-16), con parseResumen y
 *   parseAviso para leerlas campo por campo.
 *
 * No termina en .test.js, así que jest no lo corre como suite, y no usa el objeto `jest`: el archivo
 * también carga con node.
 */

const { sqlEquals, httpError, netError, logLines: logLinesDe } = require('./getTypesCfdiFakes');

// Valores por omisión de los modelos. El RFC y la base son los de la config simulada de las suites.
const PROVIDER_ID = '5f00000000000000000000a1';
const PROVIDER_EXTERNAL_ID = '514-0114';
const EMPRESA_RFC = 'AAA010101AAB';
const TENANT_DB = 'COPDAT';

// created_at por omisión: el 2 de diciembre de 2026 a las 10:00 de México, en milisegundos epoch,
// como lo entrega el portal. Queda después de la fecha de corte de las suites (2026-12-01).
const CREATED_AT_2_DIC = Date.parse('2026-12-02T10:00:00.000-06:00');

// Las dos líneas de ForeignDocs.log (D-16). Los valores del portal van por valorLog, es decir, como
// texto JSON entre comillas que admite comillas escapadas; el id va por idLog (tal cual si es simple).
const EXTRANJEROS_LINE = /^\[EXTRANJEROS\] tenant=(?<tenant>\S+) facturas=(?<facturas>\d+) notas=(?<notas>\d+) antes_del_corte=(?<antes_del_corte>\d+) ya_en_sage=(?<ya_en_sage>\d+) escritos=(?<escritos>\d+) sin_oc=(?<sin_oc>\d+) avisos=(?<avisos>\d+) error_sql=(?<error_sql>\d+) sin_procesar=(?<sin_procesar>\d+) corte=(?<corte>completo|presupuesto) ms=(?<ms>\d+)$/;
const AVISO_LINE = /^\[EXTRANJEROS-AVISO\] tenant=(?<tenant>\S+) tipo=(?<tipo>[IE]) folio=(?<folio>"(?:[^"\\]|\\.)*") proveedor=(?<proveedor>"(?:[^"\\]|\\.)*"|-) id=(?<id>-|[A-Za-z0-9_-]{1,64}|"(?:[^"\\]|\\.)*") motivo=(?<motivo>sin-proveedor|sin-folio|folio-largo|total-invalido|moneda-invalida|fecha-invalida|id-invalido|error-portal|proveedor-distinto|sin-cuenta|sin-idbase|error-escritura|error-sql|sin-oc)(?: detalle=(?<detalle>"(?:[^"\\]|\\.)*"))?$/;

const CONTADORES = ['facturas', 'notas', 'antes_del_corte', 'ya_en_sage', 'escritos', 'sin_oc', 'avisos', 'error_sql', 'sin_procesar'];

/** La línea [EXTRANJEROS] leída: { tenant, corte, ms, cuenta: { facturas, ..., sin_procesar } }, o null. */
function parseResumen(msg) {
    const match = EXTRANJEROS_LINE.exec(String(msg));
    if (match === null) return null;
    const cuenta = {};
    for (const nombre of CONTADORES) {
        cuenta[nombre] = Number(match.groups[nombre]);
    }
    return { tenant: match.groups.tenant, corte: match.groups.corte, ms: Number(match.groups.ms), cuenta };
}

/** La línea [EXTRANJEROS-AVISO] leída, con los valores ya sin escapar; null si no tiene la forma. */
function parseAviso(msg) {
    const match = AVISO_LINE.exec(String(msg));
    if (match === null) return null;
    const g = match.groups;
    return {
        tenant: g.tenant,
        tipo: g.tipo,
        folio: JSON.parse(g.folio),
        proveedor: g.proveedor === '-' ? null : JSON.parse(g.proveedor),
        id: g.id === '-' ? null : (g.id.startsWith('"') ? JSON.parse(g.id) : g.id),
        motivo: g.motivo,
        detalle: g.detalle === undefined ? null : JSON.parse(g.detalle),
    };
}

/** Llamadas a logGenerator de ForeignDocs.log, como { level, msg } (el logLines de getTypesCfdiFakes.js). */
function logLines(mockFn, fileName = 'ForeignDocs') {
    return logLinesDe(mockFn, fileName);
}

/** Id del portal de 24 hexadecimales, determinista por n. */
function makeForeignId(n) {
    return 'e0' + n.toString(16).padStart(22, '0');
}

/** Un campo de metadata.additional_info lleno, como llega del portal: value.raw más value_raw. */
function campoLleno(externalId, nombre, tipo, raw) {
    return {
        field: { external_id: externalId, id: 'campo-' + externalId.toLowerCase(), name: nombre, type: tipo },
        name: nombre,
        type: tipo,
        value: { raw },
        value_raw: raw,
    };
}

/** Un campo vacío: el portal lo manda SIN la llave value (26-01-SUMMARY.md). */
function campoVacio(externalId, nombre, tipo) {
    return {
        field: { external_id: externalId, id: 'campo-' + externalId.toLowerCase(), name: nombre, type: tipo },
        name: nombre,
        type: tipo,
    };
}

/** additional_info con la OC en el campo «OC» (elegido de la lista); vacía si oc es ''. */
function additionalInfo(oc) {
    const tipoOc = '62db496ac087877b6920ee0e';
    return [
        campoVacio('Orden_de_compra', 'Orden de compra', 'TEXT'),
        campoVacio('AFE', 'AFE', 'TEXT'),
        oc === '' ? campoVacio('OC', 'Orden de compra', tipoOc) : campoLleno('OC', 'Orden de compra', tipoOc, oc),
    ];
}

/** Quita las llaves cuyo valor es undefined: así una prueba modela «el portal no trae la llave». */
function sinIndefinidos(objeto) {
    for (const llave of Object.keys(objeto)) {
        if (objeto[llave] === undefined) delete objeto[llave];
    }
    return objeto;
}

/**
 * Documento extranjero con la forma real de tests/fixtures/foreign/documentos-foreign.json.
 * overrides se mezcla arriba y, un nivel más, dentro de metadata; una llave con undefined se quita.
 * Por omisión: folio EXT<nnn>, USD, total 1000 + n, creado el 2-dic de México, proveedor 514-0114
 * con su provider_id y la OC PO<n> en el campo «OC».
 */
function makeForeignItem(n, overrides = {}) {
    const folio = 'EXT' + String(n).padStart(3, '0');
    const { metadata: metadataOverrides, ...resto } = overrides;
    const item = {
        allow_link_po: true,
        currency: 'USD',
        date: '2026-12-02T09:30:00.000-06:00',
        description: 'Factura de prueba ' + folio,
        id: makeForeignId(n),
        identifier: folio,
        issuer: { name: 'PROVEEDOR EXTRANJERO DE PRUEBA INC', rfc: 'XEXX010101000' },
        total: 1000 + n,
        total_for_prorrate: 1000 + n,
        type: 'FOREIGN',
        uuid: '',
        ...resto,
        metadata: sinIndefinidos({
            additional_info: additionalInfo('PO' + n),
            balance: 1000 + n,
            created_at: CREATED_AT_2_DIC,
            provider_external_id: PROVIDER_EXTERNAL_ID,
            provider_id: PROVIDER_ID,
            status: 'PENDING_PAYMENT',
            type: 'FOREIGN',
            upload_from_tenant: false,
            ...(metadataOverrides || {}),
        }),
    };
    return sinIndefinidos(item);
}

/**
 * Proveedor extranjero con la forma de tests/fixtures/foreign/proveedores-foreign.json: una cuenta
 * foreign con bank_name vacío y el banco en bank, un domicilio, un contacto sintético y los campos
 * del expediente que lee la addenda. overrides se mezcla arriba y, un nivel más, dentro de expedient.
 */
function makeForeignProvider(overrides = {}) {
    const { expedient: expedientOverrides, ...resto } = overrides;
    return sinIndefinidos({
        country: 'USA',
        credit_days: 30,
        external_id: PROVIDER_EXTERNAL_ID,
        id: PROVIDER_ID,
        name: 'PROVEEDOR EXTRANJERO DE PRUEBA INC',
        rfc: 'XEXX010101000',
        tax_id: '000000000',
        type: 'FOREIGN',
        ...resto,
        expedient: sinIndefinidos({
            addresses: {
                Ad0001: {
                    status: 'ACCEPTED',
                    value: {
                        city: 'Ciudad Prueba',
                        country: 'USA',
                        exterior_number: '100',
                        interior_number: '',
                        state: 'Estado Prueba',
                        street: 'Calle Prueba',
                        suburb: 'Colonia Prueba',
                        zip_code: '00000',
                    },
                },
            },
            bank_accounts: {
                Ba0001: {
                    status: 'ACCEPTED',
                    value: {
                        aba_code: '',
                        account: '0000000001',
                        bank: 'JPMorgan Chase',
                        bank_name: '',
                        clabe: '',
                        code: 'CODIGO-PRUEBA',
                        country: 'USA',
                        currency: 'USD',
                        foreign: true,
                        owner: 'Titular1',
                        reference: 'REF-PRUEBA-1',
                    },
                },
            },
            contacts: {
                Ct0001: {
                    status: 'ACCEPTED',
                    value: { email: 'contacto1@example.com', first_name: 'Nombre1', last_name: 'Apellido1', phone: '5550000001' },
                },
            },
            fields: {
                Fd0001: { field_external_id: 'Grupo_de_proveedores', status: 'ACCEPTED', value: 'Proveedores USD', value_external_id: 'PROUSD' },
                Fd0002: { field_external_id: 'Grupo_de_impuestos', status: 'ACCEPTED', value: 'IVA COMPRAS USD', value_external_id: 'IVA16CLP' },
                Fd0003: { field_external_id: 'Cuenta_de_gastos', status: 'ACCEPTED', value: 'ANTICIPOS CONTRATISTAS', value_external_id: '117000' },
            },
            ...(expedientOverrides || {}),
        }),
    });
}

/** Valor de un parámetro de runParamQuery: plano, o el value de { type, value }. */
function valorDeParametro(parametro) {
    return parametro !== null && typeof parametro === 'object' ? parametro.value : parametro;
}

// Tablas de la consulta de existencia; una fila de docs dice en cuál está (APIBH por omisión).
const TABLAS_EXISTENCIA = { APIBH: /\bAPIBH\b/i, POINVH1: /\bPOINVH1\b/i, POCRNH1: /\bPOCRNH1\b/i };

/**
 * Modelo de runParamQuery para el paso de extranjeras (D-22).
 *
 * options:
 *   docs      [{ vendor, folio, tabla = 'APIBH', errentry = 0 }]: lo que ya está en Sage, tal como
 *             está guardado (puede traer espacios finales, como un char)
 *   idBases   { [rfc]: idCia } de FESAPARAM; un RFC sin llave no tiene renglón y un null sale
 *             'NOT_FOUND' (el COALESCE de la consulta)
 *   tenantDb  la base de la empresa, la única donde existe la consulta de existencia
 *   failOn    ({ kind: 'existencia'|'idbase', sql, params, db, n }) => true para lanzar
 *             (n = número de consulta de ese tipo, desde 1)
 *   onQuery   ({ sql, params, db, n }) => void, antes de responder cada consulta de existencia
 *             (las pruebas la usan para adelantar el reloj)
 *
 * runParamQuery(sql, params, db) registra { sql, params, db } en calls. La consulta de existencia
 * responde { recordset: [{ existe: 1 | 0 }] }; la de FESAPARAM, { recordset: [{ Resultado }] } o
 * { recordset: [] }. Cualquier otro SQL lanza «SQL no modelado».
 */
function createSageParamDb({ docs = [], idBases = { [EMPRESA_RFC]: TENANT_DB }, tenantDb = TENANT_DB, failOn, onQuery } = {}) {
    const calls = [];
    const counts = { existencia: 0, idbase: 0 };

    async function runParamQuery(sql, params, db) {
        // Cede el turno: si alguien lanzara consultas en paralelo, aquí se notaría.
        await Promise.resolve();
        calls.push({ sql, params, db });

        const texto = String(sql);
        const valores = params || {};
        for (const [nombre, etiqueta] of [['folio', 'folio'], ['vendor', 'proveedor'], ['rfc', 'rfc']]) {
            const valor = valorDeParametro(valores[nombre]);
            if (typeof valor === 'string' && valor.length >= 3 && texto.includes(valor)) {
                throw new Error(etiqueta + ' pegado en el SQL');
            }
        }

        if (/FESAPARAM/i.test(texto)) {
            counts.idbase++;
            if (db !== 'FESA') {
                throw new Error("Invalid object name 'FESAPARAM'");
            }
            if (failOn && failOn({ kind: 'idbase', sql, params, db, n: counts.idbase })) {
                throw new Error('fallo simulado en FESAPARAM');
            }
            const rfc = valorDeParametro(valores.rfc);
            const llave = Object.keys(idBases).find((clave) => typeof rfc === 'string' && sqlEquals(clave, rfc, 'CI'));
            if (llave === undefined) {
                return { recordset: [] };
            }
            return { recordset: [{ Resultado: idBases[llave] === null ? 'NOT_FOUND' : idBases[llave] }] };
        }

        if (/@vendor\b/.test(texto) && /@folio\b/.test(texto)) {
            counts.existencia++;
            const n = counts.existencia;
            if (db !== tenantDb) {
                throw new Error("Invalid object name 'APIBH'");
            }
            if (onQuery) {
                onQuery({ sql, params, db, n });
            }
            if (failOn && failOn({ kind: 'existencia', sql, params, db, n })) {
                throw new Error('fallo simulado en la consulta de existencia');
            }
            const vendor = valorDeParametro(valores.vendor);
            const folio = valorDeParametro(valores.folio);
            const filtraErrentry = /\bERRENTRY\s*=\s*0\b/i.test(texto);
            const existe = docs.some((fila) => {
                const tabla = fila.tabla || 'APIBH';
                if (!TABLAS_EXISTENCIA[tabla] || !TABLAS_EXISTENCIA[tabla].test(texto)) return false;
                if (tabla === 'APIBH' && filtraErrentry && (fila.errentry || 0) !== 0) return false;
                return typeof vendor === 'string' && typeof folio === 'string'
                    && sqlEquals(fila.vendor, vendor, 'CI') && sqlEquals(fila.folio, folio, 'CI');
            });
            return { recordset: [{ existe: existe ? 1 : 0 }] };
        }

        throw new Error('SQL no modelado');
    }

    return { runParamQuery, calls };
}

/**
 * Modelo de GET /api/1.0/extern/tenants/{tenant}/providers/{id} del portal.
 *
 * options:
 *   providers  { [providerId]: datos del proveedor }; un id sin llave responde 404
 *   failures   { [providerId]: estado HTTP (número) o código de red (texto) }: esa petición falla
 *              siempre, con la forma de error de axios
 *
 * Devuelve { get, calls }; cada llamada guarda { url, tenant, id, headers }.
 */
function createProviderPortal({ providers = {}, failures = {} } = {}) {
    const calls = [];

    async function get(url, config) {
        await Promise.resolve();
        const parsed = new URL(url);
        const match = /^\/api\/1\.0\/extern\/tenants\/([^/]+)\/providers\/([^/]+)$/.exec(parsed.pathname);
        if (match === null || parsed.search !== '') {
            throw new Error('URL no modelada: ' + url);
        }
        const id = decodeURIComponent(match[2]);
        calls.push({ url, tenant: match[1], id, headers: config && config.headers });

        if (Object.prototype.hasOwnProperty.call(failures, id)) {
            const falla = failures[id];
            throw typeof falla === 'number' ? httpError(falla) : netError(falla);
        }
        if (!Object.prototype.hasOwnProperty.call(providers, id)) {
            throw httpError(404);
        }
        return { data: JSON.parse(JSON.stringify(providers[id])) };
    }

    return { get, calls };
}

module.exports = {
    PROVIDER_ID,
    PROVIDER_EXTERNAL_ID,
    EMPRESA_RFC,
    TENANT_DB,
    CREATED_AT_2_DIC,
    EXTRANJEROS_LINE,
    AVISO_LINE,
    parseResumen,
    parseAviso,
    logLines,
    makeForeignId,
    makeForeignItem,
    makeForeignProvider,
    additionalInfo,
    createSageParamDb,
    createProviderPortal,
};
