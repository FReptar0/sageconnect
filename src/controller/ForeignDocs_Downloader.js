// Fase 26 (REQ-26-02 a REQ-26-13, D-01): el paso del ciclo que lleva las facturas (FOREIGN) y las
// notas de crédito (FOREIGN_CREDIT_NOTE) de proveedores extranjeros del portal a la carpeta que lee
// el importador, como EXT_<id del portal>.xml.
//
// Para una empresa: lista las facturas en «Pendiente de pago» y las notas de crédito (GetTypesCFDI),
// y revisa cada documento en serie, primero las facturas y luego las notas, en este orden:
//   1. Fecha de corte (D-04): el día de creación en el portal, en hora de México, contra
//      FOREIGN_DOCS_START_DATE. Lo anterior solo suma: no consulta Sage ni el portal.
//   2. Lo que el importador no podría registrar (REQ-26-07, D-16): el id del portal (va en el nombre
//      del archivo), el folio y su largo, el total, la moneda y la fecha. Falla cerrado: no se
//      escribe y queda aviso.
//   3. «Ya está en Sage» por proveedor + folio (REQ-26-06), ANTES del GET del proveedor (D-32): el
//      documento ya trae la clave del proveedor, así que lo que ya está no gasta una petición.
//   4. GET /providers/{id}: que su clave sea la que se revisó en Sage y que tenga cuenta bancaria.
//   5. IdBase de la addenda (D-12): una vez por llamada, la primera vez que un documento lo necesita.
//   6. XML con ForeignXmlBuilder, escrito como .tmp y renombrado (D-15): el importador nunca ve un
//      archivo a medias, ni siquiera si el paso sigue como continuación fantasma de withStepTimeout.
// Al final deja una línea [EXTRANJEROS] con los contadores (REQ-26-13, D-16), y cada anomalía deja
// su línea [EXTRANJEROS-AVISO] con el folio y el motivo. Lo escrito y lo que ya está en Sage solo
// suman.
//
// Siempre encendido (CLAUDE.md §3, D-17, D-31): el módulo no guarda nada entre llamadas. El caché de
// proveedores es un Map local a la llamada, el tope de tiempo es una comparación con Date.now() y la
// config se lee en cada llamada, nunca al cargar el módulo. Un aviso que se repite se registra en
// cada ciclo, hasta que se corrija el dato.
//
// Solo lanza por configuración: la empresa no existe, falta la fecha de corte o falta la carpeta de
// descargas. Un error de SQL, del portal o de escritura aparta solo a su documento, que se vuelve a
// intentar en el ciclo siguiente, y el lazo sigue con los demás.
//
// La consulta de existencia es PROVISIONAL (D-08): la sustituye la de Hortensia en 26-08.

const fs = require('fs');
const path = require('path');
const config = require('../config');
const portalClient = require('../utils/PortalClient');
const { logGenerator } = require('../utils/LogGenerator');
const { runParamQuery } = require('../utils/SQLServerConnection');
const { getForeignInvoices, getForeignCreditNotes } = require('../utils/GetTypesCFDI');
const {
    buildForeignXml,
    formatMexicoDateTime,
    mexicoDayOf,
    isRealIsoDate,
    formatAmount,
    extractDatosAdicionales,
    firstBankAccount,
} = require('../utils/ForeignXmlBuilder');

const LOG_FILE = 'ForeignDocs';

// D-15 / T-26-03: el id del portal va en el nombre del archivo y el provider_id en la URL del GET,
// así que los dos se aceptan solo como 24 hexadecimales: ninguno puede traer '..' ni separadores de
// ruta. Sin bandera g: con ella, .test() guarda lastIndex entre llamadas y alterna resultados.
const PORTAL_ID_REGEX = /^[0-9a-f]{24}$/i;

// D-32 / M-5: el lazo deja de admitir documentos cuando pasa el 80 % de STEP_TIMEOUT_MS, medido desde
// que empezó el paso. Es una comparación con Date.now() antes de cada documento, sin temporizador (el
// patrón del deadline de fetchCfdiPages). No es una cota dura: un documento admitido justo antes
// puede pasarse por su propio GET (30 s de axios) y por su consulta (hasta 180 s de requestTimeout).
// STEP_TIMEOUT_MS sigue siendo la cota del paso, y lo que no se alcanzó entra en el ciclo siguiente.
const DEADLINE_FRACTION = 0.8;

/** Congela un objeto y, de forma recursiva, cada objeto que contiene. */
function congelar(objeto) {
    for (const valor of Object.values(objeto)) {
        if (valor !== null && typeof valor === 'object') {
            congelar(valor);
        }
    }
    return Object.freeze(objeto);
}

// REQ-26-06 / D-08 / D-34: ¿ya está en Sage un documento de este proveedor con este folio? Busca en
// CxP (APIBH, solo lotes sin error: ERRENTRY = 0, como ya lo cruza PortalPaymentController.js) y en
// las facturas y notas de crédito de OC (POINVH1 y POCRNH1). Proveedor y folio viajan como
// parámetros y nunca se pegan en el texto. Cada parámetro va con el tipo de su columna (VarChar para
// char, D-34) para que SQL Server no convierta la columna y pueda usar su índice. columnas dice qué
// columna compara cada parámetro, con su tipo y su largo.
//
// PROVISIONAL (D-08): se sustituye por la consulta de Hortensia en 26-08; tipos y largos por
// confirmar en zcl-sql-test con foreign-docs-query.js (D-09, D-34).
const EXISTENCIA = congelar({
    sql: 'SELECT CASE WHEN EXISTS (SELECT 1 FROM APIBH WHERE IDVEND = @vendor AND IDINVC = @folio AND ERRENTRY = 0)' +
        ' OR EXISTS (SELECT 1 FROM POINVH1 WHERE VDCODE = @vendor AND INVNUMBER = @folio)' +
        ' OR EXISTS (SELECT 1 FROM POCRNH1 WHERE VDCODE = @vendor AND CRNNUMBER = @folio)' +
        ' THEN 1 ELSE 0 END AS existe',
    paramTipos: { vendor: 'VarChar', folio: 'VarChar' },
    columnas: [
        { tabla: 'APIBH', columna: 'IDVEND', parametro: 'vendor', tipo: 'char', largo: 12 },
        { tabla: 'APIBH', columna: 'IDINVC', parametro: 'folio', tipo: 'char', largo: 22 },
        { tabla: 'POINVH1', columna: 'VDCODE', parametro: 'vendor', tipo: 'char', largo: 12 },
        { tabla: 'POINVH1', columna: 'INVNUMBER', parametro: 'folio', tipo: 'char', largo: 22 },
        { tabla: 'POCRNH1', columna: 'VDCODE', parametro: 'vendor', tipo: 'char', largo: 12 },
        { tabla: 'POCRNH1', columna: 'CRNNUMBER', parametro: 'folio', tipo: 'char', largo: 22 },
    ],
    provisional: true,
});

// D-09: el folio más largo que Sage puede guardar, el menor largo de las columnas de folio de
// EXISTENCIA (provisional, como ella). Uno más largo no se podría registrar: aviso folio-largo.
const FOLIO_MAX_LENGTH = 22;

// D-12: IdBase de la addenda. La misma consulta que lo nacional (CFDI_Downloader.js), pero con el RFC
// de la empresa como parámetro y siempre contra FESA.
const IDBASE_SQL = "SELECT COALESCE(idCia, 'NOT_FOUND') AS Resultado FROM FESAPARAM" +
    " WHERE idCia IN (SELECT idCia FROM FESAPARAM WHERE Parametro = 'RFCReceptor' AND Valor = @rfc)" +
    " AND Parametro = 'DataBase'";

// D-16: los motivos que se registran en error; los demás avisos, sin-oc incluido, van en warn.
const MOTIVOS_EN_ERROR = Object.freeze(['error-sql', 'error-portal', 'error-escritura']);

// Los code con que ForeignXmlBuilder rechaza un dato (26-04); cada uno es el motivo de su aviso.
const MOTIVOS_DEL_BUILDER = Object.freeze(['total-invalido', 'moneda-invalida', 'fecha-invalida', 'sin-cuenta']);

// El contador del resumen que suma cada resultado; sin-oc suma además a sin_oc.
const CONTADOR_DE = Object.freeze({
    'antes-del-corte': 'antes_del_corte',
    'ya-en-sage': 'ya_en_sage',
    'escrito': 'escritos',
    'aviso': 'avisos',
    'error-sql': 'error_sql',
    'sin-procesar': 'sin_procesar',
});

/** Valor externo para el log: entre comillas, máximo 64 caracteres y sin saltos de línea crudos (S-2). */
function valorLog(value) {
    return JSON.stringify(String(value).slice(0, 64));
}

/** Identificador para el log: tal cual si es simple; si no, escapado con valorLog (S-2). */
function idLog(value) {
    if (value === null || value === undefined) return '-';
    const text = String(value);
    return /^[A-Za-z0-9_-]{1,64}$/.test(text) ? text : valorLog(value);
}

/** Texto recortado de un valor del portal; '' si falta. */
function texto(value) {
    return String(value ?? '').trim();
}

/** El mensaje de un error, para el detalle del aviso. */
function mensajeDe(error) {
    return error?.message ?? String(error);
}

/**
 * ¿Ya está en Sage? (REQ-26-06, D-08). Devuelve true o false. Lanza si la consulta falla o responde
 * algo que no es 0 ni 1, y el llamador lo convierte en error-sql: ese documento no se escribe. La
 * base es la de la empresa, siempre explícita (CLAUDE.md §6.2).
 */
async function existsInSage(tenant, vendor, folio) {
    const respuesta = await runParamQuery(EXISTENCIA.sql, {
        vendor: { type: EXISTENCIA.paramTipos.vendor, value: vendor },
        folio: { type: EXISTENCIA.paramTipos.folio, value: folio },
    }, tenant.database);
    const existe = respuesta?.recordset?.[0]?.existe;
    if (existe === 1 || existe === true) return true;
    if (existe === 0 || existe === false) return false;
    throw new Error('la consulta de existencia respondió ' + valorLog(existe));
}

/**
 * IdBase de la empresa en FESAPARAM (D-12), recortado; null si no hay renglón, está vacío o es
 * NOT_FOUND. Lanza si la consulta falla.
 */
async function resolverIdBase(tenant) {
    const respuesta = await runParamQuery(IDBASE_SQL, { rfc: tenant.externalId }, 'FESA');
    const valor = texto(respuesta?.recordset?.[0]?.Resultado);
    return valor === '' || valor === 'NOT_FOUND' ? null : valor;
}

/**
 * Datos del proveedor del portal (GET /providers/{id}), con las credenciales de la empresa. El
 * resultado, bueno o malo, queda en el caché de la llamada: un proveedor se pide una sola vez por
 * llamada y su error también se reusa. Devuelve { proveedor, error }; nunca lanza.
 */
async function obtenerProveedor(tenant, providerId, cache) {
    if (!cache.has(providerId)) {
        let entrada;
        try {
            const respuesta = await portalClient.get(
                `${config.portal.url}/api/1.0/extern/tenants/${tenant.id}/providers/${encodeURIComponent(providerId)}`,
                { headers: { PDPTenantKey: tenant.key, PDPTenantSecret: tenant.secret } }
            );
            const datos = respuesta?.data;
            entrada = datos !== null && typeof datos === 'object' && !Array.isArray(datos)
                ? { proveedor: datos, error: null }
                : { proveedor: null, error: new Error('el portal no devolvió los datos del proveedor') };
        } catch (err) {
            entrada = { proveedor: null, error: err ?? new Error('falla sin detalle del GET del proveedor') };
        }
        cache.set(providerId, entrada);
    }
    return cache.get(providerId);
}

/**
 * Escribe el XML como <dir>/EXT_<id>.xml sin que el importador vea nunca un archivo a medias (D-15):
 * primero EXT_<id>.xml.tmp y luego el renombrado. El sufijo .tmp va al final, porque el importador
 * busca *.xml (M-1). El renombrado reemplaza un archivo anterior del mismo documento, así que nunca
 * hay copias. Si algo falla, borra el .tmp (un ENOENT se ignora; otro error queda en warn) y relanza
 * el error original. Devuelve la ruta final. Cada operación se llama como fs.promises.<op>, en el
 * momento, para que las pruebas puedan espiarla.
 */
async function escribirXml(dir, id, xml) {
    const final = path.join(dir, 'EXT_' + id + '.xml');
    const temporal = final + '.tmp';
    try {
        await fs.promises.writeFile(temporal, xml, 'utf8');
        await fs.promises.rename(temporal, final);
        return final;
    } catch (err) {
        try {
            await fs.promises.unlink(temporal);
        } catch (borrado) {
            if (!borrado || borrado.code !== 'ENOENT') {
                logGenerator(LOG_FILE, 'warn', `[EXTRANJEROS-TMP] archivo=${valorLog(path.basename(temporal))}` +
                    ` error=${valorLog(mensajeDe(borrado))}`);
            }
        }
        throw err;
    }
}

/**
 * El registro de un documento, el que devuelve el paso y muestra el script de ensayo:
 * { tipo, id, folio, proveedor, moneda, total, resultado, motivo, archivo }. folio, proveedor y moneda
 * van recortados; proveedor es la clave del proveedor, o null mientras no se conozca.
 */
function registroDe(tipo, item) {
    const doc = item !== null && typeof item === 'object' ? item : {};
    const metadata = doc.metadata !== null && typeof doc.metadata === 'object' ? doc.metadata : {};
    return {
        tipo,
        id: doc.id ?? null,
        folio: texto(doc.identifier),
        proveedor: texto(metadata.provider_external_id) || null,
        moneda: texto(doc.currency),
        total: doc.total ?? null,
        resultado: null,
        motivo: null,
        archivo: null,
    };
}

/**
 * Revisa un documento y, si pasa todo, escribe su XML. Devuelve { registro, detalle }: el registro
 * con su resultado (antes-del-corte, ya-en-sage, escrito, aviso o error-sql) y su motivo, y el
 * detalle para la línea de aviso. No lanza: cada error esperado se vuelve el motivo de su aviso.
 */
async function procesarDocumento(llamada, tipo, item) {
    const { tenant } = llamada;
    const registro = registroDe(tipo, item);
    const doc = item !== null && typeof item === 'object' ? item : {};
    const metadata = doc.metadata !== null && typeof doc.metadata === 'object' ? doc.metadata : {};
    const termina = (resultado, motivo = null, detalle = null) => {
        registro.resultado = resultado;
        registro.motivo = motivo;
        return { registro, detalle };
    };
    const aviso = (motivo, detalle = null) => termina('aviso', motivo, detalle);

    // 1. Fecha de corte (D-04): el día de creación en hora de México contra AAAA-MM-DD.
    const diaDeCreacion = mexicoDayOf(metadata.created_at);
    if (diaDeCreacion === null) return aviso('fecha-invalida', 'created_at');
    if (diaDeCreacion < llamada.corteDia) return termina('antes-del-corte');

    // 2. Lo que el importador no podría registrar, antes de consultar a nadie (REQ-26-07, M-2, M-3).
    if (typeof doc.id !== 'string' || !PORTAL_ID_REGEX.test(doc.id)) return aviso('id-invalido');
    const folio = registro.folio;
    if (folio === '') return aviso('sin-folio');
    if (folio.length > FOLIO_MAX_LENGTH) return aviso('folio-largo', `largo=${folio.length} maximo=${FOLIO_MAX_LENGTH}`);
    if (formatAmount(doc.total) === null) return aviso('total-invalido', doc.total);
    if (!/^[A-Za-z]{3}$/.test(registro.moneda)) return aviso('moneda-invalida', doc.currency);
    if (formatMexicoDateTime(doc.date) === null) return aviso('fecha-invalida', 'date');

    // 3. La clave del proveedor: la del documento; si no la trae, la del proveedor del portal.
    const providerId = texto(metadata.provider_id);
    if (!PORTAL_ID_REGEX.test(providerId)) return aviso('sin-proveedor');
    let proveedor = null;
    if (registro.proveedor === null) {
        const consulta = await obtenerProveedor(tenant, providerId, llamada.proveedores);
        if (consulta.error !== null) return aviso('error-portal', mensajeDe(consulta.error));
        proveedor = consulta.proveedor;
        registro.proveedor = texto(proveedor.external_id) || null;
        if (registro.proveedor === null) return aviso('sin-proveedor');
    }
    const vendor = registro.proveedor;

    // 4. ¿Ya está en Sage? Antes del GET (D-32). Si la consulta falla, no se escribe (falla cerrado).
    let enSage;
    try {
        enSage = await existsInSage(tenant, vendor, folio);
    } catch (err) {
        return termina('error-sql', 'error-sql', mensajeDe(err));
    }
    if (enSage) return termina('ya-en-sage');

    // 5. El proveedor: su clave tiene que ser la que se revisó en Sage, la misma que lleva la addenda
    // para que el importador lo encuentre (T-26-13), y tiene que tener una cuenta bancaria.
    if (proveedor === null) {
        const consulta = await obtenerProveedor(tenant, providerId, llamada.proveedores);
        if (consulta.error !== null) return aviso('error-portal', mensajeDe(consulta.error));
        proveedor = consulta.proveedor;
    }
    const claveDelProveedor = texto(proveedor.external_id);
    if (claveDelProveedor !== vendor) return aviso('proveedor-distinto', claveDelProveedor);
    if (firstBankAccount(proveedor) === null) return aviso('sin-cuenta');

    // 6. IdBase de la addenda, una vez por llamada (D-12).
    const base = await llamada.idBase();
    if (base.error !== null) return termina('error-sql', 'error-sql', mensajeDe(base.error));
    if (base.valor === null) return aviso('sin-idbase', `rfc=${texto(tenant.externalId)}`);

    // 7. El XML y su escritura. Un code del builder es el motivo del aviso; cualquier otra falla al
    // armarlo o al escribirlo deja el documento sin archivo, como error-escritura.
    let xml;
    try {
        xml = buildForeignXml({
            tipo,
            documento: doc,
            proveedor,
            empresa: { rfc: tenant.externalId, nombre: llamada.nombreEmpresa, idBase: base.valor },
        });
    } catch (err) {
        return aviso(MOTIVOS_DEL_BUILDER.includes(err?.code) ? err.code : 'error-escritura', mensajeDe(err));
    }
    try {
        await llamada.prepararCarpeta();
        registro.archivo = await escribirXml(llamada.dir, doc.id, xml);
    } catch (err) {
        return aviso('error-escritura', mensajeDe(err));
    }

    // Sin OC sí se escribe (D-13): la OC la controla el importador, pero queda aviso.
    if (extractDatosAdicionales(metadata.additional_info, metadata.additional_amount).ordenCompra === '') {
        return termina('escrito', 'sin-oc');
    }
    return termina('escrito');
}

/**
 * Línea [EXTRANJEROS-AVISO] de un documento (D-16): en error para error-sql, error-portal y
 * error-escritura, y en warn para los demás. Los valores del portal van por valorLog y el id por
 * idLog, así que ninguno puede partir la línea ni hacerla pasar por otra (T-26-04). Lleva tenant,
 * tipo, folio, clave del proveedor, id y motivo; nunca cuenta, CLABE, correo ni teléfono (T-26-27).
 */
function registrarAviso(tenant, registro, detalle) {
    const nivel = MOTIVOS_EN_ERROR.includes(registro.motivo) ? 'error' : 'warn';
    const proveedor = registro.proveedor === null ? '-' : valorLog(registro.proveedor);
    const extra = detalle === null || detalle === undefined ? '' : ` detalle=${valorLog(detalle)}`;
    logGenerator(LOG_FILE, nivel, `[EXTRANJEROS-AVISO] tenant=${idLog(tenant.id)} tipo=${registro.tipo}` +
        ` folio=${valorLog(registro.folio)} proveedor=${proveedor} id=${idLog(registro.id)}` +
        ` motivo=${registro.motivo}${extra}`);
}

/**
 * El paso de documentos extranjeros para una empresa (D-01). Lee config.foreignDocs,
 * config.paths.downloads, config.schedule y la empresa en cada llamada.
 *
 * @param {number} index - Índice de la empresa en config.portal.tenants.
 * @returns {Promise<{ tenant: string, corte: 'completo'|'presupuesto', cuenta: object, documentos: object[] }>}
 *   cuenta = { facturas, notas, antes_del_corte, ya_en_sage, escritos, sin_oc, avisos, error_sql,
 *   sin_procesar }. Los contadores parten el lote: facturas + notas = antes_del_corte + ya_en_sage +
 *   escritos + avisos + error_sql + sin_procesar, y sin_oc cuenta los escritos sin OC. documentos
 *   trae un registro por documento, en el orden del lote (ver registroDe).
 * @throws {Error} solo por configuración: la empresa no existe, falta una fecha de corte real o
 *   falta la carpeta de descargas.
 */
async function downloadForeignDocs(index) {
    const t0 = Date.now();
    const tenant = config.portal.tenants[index];
    if (!tenant) {
        throw new Error(`downloadForeignDocs: no existe la empresa con index=${index}`);
    }
    const startDate = config.foreignDocs?.startDate;
    if (!isRealIsoDate(startDate)) {
        throw new Error('downloadForeignDocs: falta la fecha de corte real en FOREIGN_DOCS_START_DATE');
    }
    const dir = config.paths?.downloads;
    if (typeof dir !== 'string' || dir.trim() === '') {
        throw new Error('downloadForeignDocs: falta la carpeta de descargas (DOWNLOADS_PATH)');
    }
    const limite = t0 + Math.floor(config.schedule.stepTimeoutMs * DEADLINE_FRACTION);
    const corteDia = startDate.trim();

    // El estado de esta llamada y de nadie más (D-17): se descarta al terminar.
    let idBasePromesa = null;
    let carpetaLista = false;
    const llamada = {
        tenant,
        corteDia,
        dir,
        nombreEmpresa: config.app?.company,
        proveedores: new Map(),
        idBase: () => {
            if (idBasePromesa === null) {
                idBasePromesa = resolverIdBase(tenant).then(
                    (valor) => ({ valor, error: null }),
                    (error) => ({ valor: null, error: error ?? new Error('falla sin detalle de FESAPARAM') })
                );
            }
            return idBasePromesa;
        },
        prepararCarpeta: async () => {
            if (!carpetaLista) {
                await fs.promises.mkdir(dir, { recursive: true });
                carpetaLista = true;
            }
        },
    };

    // Los dos listados nunca lanzan: ante un error lo registran en GetTypesCFDI.log y devuelven [].
    const facturas = await getForeignInvoices(index, { createdFrom: corteDia });
    const notas = await getForeignCreditNotes(index, { createdFrom: corteDia });
    const listaFacturas = Array.isArray(facturas) ? facturas : [];
    const listaNotas = Array.isArray(notas) ? notas : [];
    const lote = [
        ...listaFacturas.map((item) => ({ tipo: 'I', item })),
        ...listaNotas.map((item) => ({ tipo: 'E', item })),
    ];

    const cuenta = {
        facturas: listaFacturas.length,
        notas: listaNotas.length,
        antes_del_corte: 0,
        ya_en_sage: 0,
        escritos: 0,
        sin_oc: 0,
        avisos: 0,
        error_sql: 0,
        sin_procesar: 0,
    };
    const documentos = [];
    let corte = 'completo';

    for (const { tipo, item } of lote) {
        let registro;
        let detalle = null;
        if (corte === 'presupuesto' || Date.now() >= limite) {
            // D-32: sin presupuesto, este y los siguientes quedan para el ciclo siguiente.
            corte = 'presupuesto';
            registro = registroDe(tipo, item);
            registro.resultado = 'sin-procesar';
        } else {
            ({ registro, detalle } = await procesarDocumento(llamada, tipo, item));
        }
        documentos.push(registro);
        cuenta[CONTADOR_DE[registro.resultado]]++;
        if (registro.motivo === 'sin-oc') {
            cuenta.sin_oc++;
        }
        if (registro.resultado === 'aviso' || registro.resultado === 'error-sql' || registro.motivo === 'sin-oc') {
            registrarAviso(tenant, registro, detalle);
        }
    }

    const anomalias = cuenta.avisos + cuenta.error_sql + cuenta.sin_oc;
    logGenerator(LOG_FILE, anomalias > 0 || corte === 'presupuesto' ? 'warn' : 'info',
        `[EXTRANJEROS] tenant=${idLog(tenant.id)} facturas=${cuenta.facturas} notas=${cuenta.notas}` +
        ` antes_del_corte=${cuenta.antes_del_corte} ya_en_sage=${cuenta.ya_en_sage} escritos=${cuenta.escritos}` +
        ` sin_oc=${cuenta.sin_oc} avisos=${cuenta.avisos} error_sql=${cuenta.error_sql}` +
        ` sin_procesar=${cuenta.sin_procesar} corte=${corte} ms=${Date.now() - t0}`);

    return { tenant: tenant.id, corte, cuenta, documentos };
}

module.exports = {
    downloadForeignDocs,
    EXISTENCIA,
    FOLIO_MAX_LENGTH,
};
