// Fase 26 (REQ-26-08 a REQ-26-11, D-02): XML de los documentos de proveedores extranjeros
// (FOREIGN y FOREIGN_CREDIT_NOTE) que lee el importador, y los ayudantes de fecha, monto, OC y
// banco que lo alimentan.
//
// Módulo sin I/O: no lee ni escribe disco, no abre red y no guarda estado de módulo; lo único a
// nivel de módulo son constantes inmutables (CLAUDE.md §3, el mismo contrato que DailySummary.js).
// Tampoco lee la config ni el reloj: el documento, el proveedor y la empresa entran como
// argumentos. Su única dependencia es xml2js, la biblioteca con que lo nacional arma su XML. Así
// las pruebas lo cargan sin dobles, y un proceso hijo lo carga limpio para probar la zona (D-25).
//
// Por qué la zona va fija (D-11): la Fecha del XML es la del comprobante en hora de México, y de
// esa fecha sale el tipo de cambio que aplica el importador. Los servidores pueden estar en UTC,
// así que la conversión no depende de la zona del proceso: va explícita a America/Mexico_City,
// que no tiene horario de verano desde 2022. El mismo formateador da el día de creación que el
// controlador compara con la fecha de corte (D-04): un solo reloj y una sola prueba de zona.

const { Builder } = require('xml2js');

// D-11: zona fija y ciclo de 00 a 23, para que la medianoche salga 00 y no 24 (riesgo W-05 de la
// 20.7). Congelado: es una constante de módulo y no guarda nada entre llamadas.
const MEXICO_FORMATTER = Object.freeze(new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Mexico_City',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
}));

/** Congela un objeto y, de forma recursiva, cada objeto que contiene. */
function deepFreeze(object) {
    for (const value of Object.values(object)) {
        if (value !== null && typeof value === 'object') {
            deepFreeze(value);
        }
    }
    return Object.freeze(object);
}

// REQ-26-08 / D-02: los campos fijos del XML extranjero, todos en esta constante. Salen de la
// captura de Hortensia (data-sageconnect/fase_3/campos-fijos-xml-extranjeros.png, 9-feb) y se
// confirmaron en la reunión del 2026-12-07; sus dos muestras (EXT004 y NCEXT001) los traen
// iguales. Aquí no van el monto (Base) ni lo que viene del portal o de la empresa. Congelada en
// profundidad: ninguna llamada la modifica.
const CAMPOS_FIJOS = deepFreeze({
    comprobante: {
        Version: '4.0',
        'xmlns:cfdi': 'http://www.sat.gob.mx/cfd/4',
        Exportacion: '01',
        FormaPago: '99',
        MetodoPago: 'PPD',
        Serie: '',
    },
    emisor: { Rfc: 'XEXX010101000', RegimenFiscal: '616' },
    receptor: { UsoCFDI: 'G03' },
    concepto: { Cantidad: '1', ClaveProdServ: '00000000', ObjetoImp: '02' },
    traslado: { Impuesto: '002', TipoFactor: 'Tasa', TasaOCuota: '0.000000', Importe: '0.00' },
    impuestos: { TotalImpuestosTrasladados: '0.00' },
    proveedor: { TipoProveedor: 'FOREIGN' },
});

// D-10 (decisión de Hortensia del 2026-12-10): el TipoCambio del XML. Su importador no deja omitirlo,
// y con 1 toma el documento como si fuera en pesos. Con 10, el valor que ella indicó, lo toma como
// moneda extranjera y busca en CSCRD el tipo de cambio más reciente anterior a la fecha del
// documento, con el tipo de cambio por omisión de GL01; por eso la Fecha va en hora de México
// (D-11). El 10 solo marca la moneda extranjera: no es el tipo de cambio que se aplica.
const TIPO_CAMBIO = '10';

// Un documento en pesos (MXN, sin distinguir mayúsculas) lleva TipoCambio 1, que el importador toma
// como pesos: es lo que es.
const MONEDA_PESOS = 'MXN';
const TIPO_CAMBIO_PESOS = '1';

/**
 * `true` si año, mes y día forman una fecha que existe. Ida y vuelta con aritmética UTC sobre la
 * fecha sin hora, como `isIsoDate` de DailySummary.js: el 30 de febrero vuelve como 2 de marzo y
 * no pasa.
 */
function isRealDay(year, month, day) {
    const probe = new Date(Date.UTC(year, month - 1, day));
    return probe.getUTCFullYear() === year
        && probe.getUTCMonth() === month - 1
        && probe.getUTCDate() === day;
}

/**
 * `true` solo para un texto `AAAA-MM-DD` (recortado) que además es una fecha real del calendario.
 * Copia de `isIsoDate` de DailySummary.js, con `trim`; la misma tabla que la guarda de
 * FOREIGN_DOCS_START_DATE en src/config.js.
 *
 * @param {*} text
 * @returns {boolean}
 */
function isRealIsoDate(text) {
    if (typeof text !== 'string') {
        return false;
    }
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text.trim());
    if (match === null) {
        return false;
    }
    const [year, month, day] = match.slice(1).map(Number);
    return isRealDay(year, month, day);
}

/**
 * Un instante, formateado en hora de México como `AAAA-MM-DDTHH:MM:SS`. Un Date inválido, o un
 * año que no sale con cuatro dígitos, da `null`.
 */
function formatInstant(date) {
    if (Number.isNaN(date.getTime())) {
        return null;
    }
    const parts = {};
    for (const part of MEXICO_FORMATTER.formatToParts(date)) {
        parts[part.type] = part.value;
    }
    const text = `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}`;
    return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(text) ? text : null;
}

/**
 * Fecha y hora en hora de México, `AAAA-MM-DDTHH:MM:SS`, sin depender de la zona del proceso.
 *
 * - Un Date válido o un número finito (milisegundos epoch, como `created_at`) se formatean.
 * - Un texto (recortado) de solo dígitos es un epoch en milisegundos: `created_at` puede llegar
 *   como texto, y un epoch en texto no lo entiende el constructor de Date (M-2).
 * - `AAAA-MM-DD` real sale `AAAA-MM-DDT00:00:00` sin conversión: conserva el día capturado.
 * - `AAAA-MM-DDTHH:MM[:SS[.fff]]` sin zona es hora de pared de México: sale tal cual, con
 *   segundos `00` si faltan.
 * - Con `Z` o con desfase `±HH:MM` se convierte el instante a hora de México.
 *
 * En las dos formas con hora, las partes se validan antes de usarlas (día real, hora hasta 23,
 * minutos y segundos hasta 59, desfase hasta 23:59): el constructor de Date de V8 convierte un 30
 * de febrero en 2 de marzo y acepta la hora 24. Cualquier otra entrada da `null`, y el
 * controlador falla cerrado con `fecha-invalida` (D-16).
 *
 * @param {*} value
 * @returns {string|null}
 */
function formatMexicoDateTime(value) {
    if (value instanceof Date) {
        return formatInstant(value);
    }
    if (typeof value === 'number') {
        return Number.isFinite(value) ? formatInstant(new Date(value)) : null;
    }
    if (typeof value !== 'string') {
        return null;
    }
    const text = value.trim();
    if (/^\d+$/.test(text)) {
        return formatInstant(new Date(Number(text)));
    }
    const dayOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
    if (dayOnly !== null) {
        return isRealIsoDate(text) ? `${text}T00:00:00` : null;
    }
    const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(Z|[+-](\d{2}):(\d{2}))?$/.exec(text);
    if (match === null) {
        return null;
    }
    const [, year, month, day, hour, minute, second = '00', zone, zoneHour, zoneMinute] = match;
    const partsValid = isRealDay(Number(year), Number(month), Number(day))
        && Number(hour) <= 23
        && Number(minute) <= 59
        && Number(second) <= 59;
    if (!partsValid) {
        return null;
    }
    if (zone === undefined) {
        return `${year}-${month}-${day}T${hour}:${minute}:${second}`;
    }
    if (zone !== 'Z' && (Number(zoneHour) > 23 || Number(zoneMinute) > 59)) {
        return null;
    }
    return formatInstant(new Date(text));
}

/**
 * Día en hora de México, `AAAA-MM-DD`, con las mismas reglas que `formatMexicoDateTime`. Es el
 * día de creación (`created_at`) que el controlador compara con la fecha de corte (D-04).
 *
 * @param {*} value
 * @returns {string|null}
 */
function mexicoDayOf(value) {
    const text = formatMexicoDateTime(value);
    return text === null ? null : text.slice(0, 10);
}

/**
 * Monto con dos decimales (D-14): `Number(total).toFixed(2)`. Acepta un número, o un texto que
 * recortado no queda vacío. Si no es un número finito mayor o igual a cero da `null`, y el XML
 * no se arma (M-3): nunca sale `NaN`. Desde 1e21, toFixed escribe en notación exponencial; ese
 * texto no es un monto y también da `null`.
 *
 * @param {*} value
 * @returns {string|null}
 */
function formatAmount(value) {
    let amount;
    if (typeof value === 'number') {
        amount = value;
    } else if (typeof value === 'string' && value.trim() !== '') {
        amount = Number(value.trim());
    } else {
        return null;
    }
    if (!Number.isFinite(amount) || amount < 0) {
        return null;
    }
    const text = amount.toFixed(2);
    return /^\d+\.\d{2}$/.test(text) ? text : null;
}

/**
 * Texto para un atributo del XML: `''` si falta, y sin los caracteres que XML 1.0 no admite
 * (controles salvo tabulador y saltos de línea, U+FFFE, U+FFFF y sustitutos sueltos). xml2js
 * lanza ante cualquiera de ellos, así que quitarlos deja escribir un texto del portal que traiga
 * basura. El escapado de &, < y comillas lo hace xml2js.
 *
 * @param {*} value
 * @returns {string}
 */
function xmlText(value) {
    return String(value ?? '')
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, '')
        .replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '');
}

/**
 * OrdenCompra, AFE y gastos adicionales de un documento (D-13 / M-4).
 *
 * La OC es, en este orden: OC.value.raw recortado; si está vacío, OC.value.catalog_item.external_id
 * o .name; si no, Orden_de_compra.value.raw recortado; si no, vacía (el controlador la avisa como
 * sin-oc). El external_id del campo se compara sin distinguir mayúsculas.
 *
 * Difiere a propósito de getAfeAndOrden de CFDI_Downloader.js, que cae a Orden_de_compra solo si
 * OC no existe o no trae value: con OC = { raw: '' }, lo nacional deja la OC vacía. Aquí también
 * cae, para no perder el PO9001 que EXT004 trae en Orden_de_compra si el portal mandara así la OC
 * vacía; y se lee catalog_item porque una OC elegida de una lista podría llegar ahí (FieldValue
 * del swagger). Con los datos de hoy las dos reglas dan lo mismo: la OC vacía llega sin value y
 * la asignada, en value.raw. AFE y los gastos adicionales siguen la regla nacional.
 *
 * @param {*} additionalInfo  metadata.additional_info del documento (un arreglo, o nada)
 * @param {*} additionalAmount  metadata.additional_amount ({ name, amount }, o nada)
 * @returns {{ ordenCompra: string, afe: string, descriGastosAdi: string, mtoGastosAdi: string }}
 */
function extractDatosAdicionales(additionalInfo, additionalAmount) {
    const info = Array.isArray(additionalInfo) ? additionalInfo : [];
    const valorDe = (externalId) => {
        const item = info.find((entrada) => entrada
            && entrada.field
            && typeof entrada.field.external_id === 'string'
            && entrada.field.external_id.toLowerCase() === externalId);
        return item && item.value !== null && typeof item.value === 'object' ? item.value : null;
    };

    const oc = valorDe('oc');
    let ordenCompra = oc ? xmlText(oc.raw).trim() : '';
    if (ordenCompra === '' && oc && oc.catalog_item && typeof oc.catalog_item === 'object') {
        ordenCompra = xmlText(oc.catalog_item.external_id).trim() || xmlText(oc.catalog_item.name).trim();
    }
    if (ordenCompra === '') {
        const orden = valorDe('orden_de_compra');
        ordenCompra = orden ? xmlText(orden.raw).trim() : '';
    }

    const afeValor = valorDe('afe');
    const afe = afeValor ? xmlText(afeValor.raw) : '';

    let descriGastosAdi = '';
    let mtoGastosAdi = '';
    if (additionalAmount && additionalAmount.name && additionalAmount.amount) {
        descriGastosAdi = xmlText(additionalAmount.name);
        mtoGastosAdi = xmlText(additionalAmount.amount);
    }

    return { ordenCompra, afe, descriGastosAdi, mtoGastosAdi };
}

/**
 * El value de la primera entrada que lo trae como objeto, en una colección del expediente del
 * portal (un objeto indexado por id) o en un arreglo. `null` si ninguna lo trae.
 */
function primerValor(coleccion) {
    if (!coleccion || typeof coleccion !== 'object') {
        return null;
    }
    for (const entrada of Object.values(coleccion)) {
        if (entrada && entrada.value !== null && typeof entrada.value === 'object') {
            return entrada.value;
        }
    }
    return null;
}

/**
 * Banco, CLABE y cuenta de la primera cuenta del proveedor (D-13).
 *
 * En el portal, expedient.bank_accounts es un objeto indexado por id (como en
 * tests/fixtures/foreign/proveedores-foreign.json). Lo nacional toma el value de la primera llave
 * (CFDI_Downloader.js); aquí se recorre Object.values, que sirve igual si llegara como arreglo, y
 * se usa la primera entrada que trae value: la misma «primera cuenta», sin tronar si una entrada
 * llega sin value. El banco es bank_name || bank, porque las cuentas extranjeras traen bank_name
 * vacío y el banco en bank.
 *
 * @param {*} proveedor  respuesta de GET /providers/{id}
 * @returns {{ bank: *, clabe: *, account: * }|null}  null si no hay ninguna cuenta con datos
 */
function firstBankAccount(proveedor) {
    const expedient = proveedor && typeof proveedor === 'object' ? proveedor.expedient : null;
    const value = primerValor(expedient && expedient.bank_accounts);
    if (value === null) {
        return null;
    }
    return {
        bank: value.bank_name || value.bank || '',
        clabe: value.clabe || '',
        account: value.account || '',
    };
}

/**
 * El value_external_id del campo del expediente cuyo field_external_id es `externalId` (sin
 * distinguir mayúsculas). Si hay varios gana el último, como en lo nacional; si no hay, `''`.
 */
function campoDelExpediente(fields, externalId) {
    let encontrado = '';
    const campos = fields && typeof fields === 'object' ? Object.values(fields) : [];
    for (const campo of campos) {
        if (campo && typeof campo.field_external_id === 'string'
            && campo.field_external_id.toLowerCase() === externalId) {
            encontrado = campo.value_external_id;
        }
    }
    return xmlText(encontrado);
}

/** Error por un dato del documento o del proveedor, con el motivo del aviso en `code` (D-16). */
function errorDeDato(code, message) {
    const error = new Error(`${code}: ${message}`);
    error.code = code;
    return error;
}

/**
 * El XML que lee el importador para un documento extranjero (REQ-26-08 a REQ-26-11).
 *
 * Valida antes de armar, en este orden, y lanza un Error con `code`, que es el motivo del aviso
 * del controlador (D-16): `total-invalido`, `moneda-invalida` (no son tres letras),
 * `fecha-invalida` y `sin-cuenta`. Un `tipo` que no es 'I' ni 'E' es un error del llamador:
 * TypeError sin `code`.
 *
 * Los atributos se insertan en el orden de las muestras de Hortensia, y la addenda lleva los
 * mismos elementos y atributos, en el mismo orden, que la nacional (CFDI_Downloader.js), con
 * TipoProveedor FOREIGN. TipoCambio es TIPO_CAMBIO, salvo en MXN, que lleva TIPO_CAMBIO_PESOS
 * (D-10). Todo texto pasa por xmlText y todo atributo de la addenda es texto (`''` si falta). El
 * Builder de xml2js va sin opciones, como en lo nacional: da el encabezado con standalone="yes" y
 * escapa &, < y comillas en los atributos.
 *
 * @param {object} args
 * @param {'I'|'E'} args.tipo  I para factura, E para nota de crédito
 * @param {object} args.documento  item del listado FOREIGN o FOREIGN_CREDIT_NOTE del portal
 * @param {object} args.proveedor  respuesta de GET /providers/{metadata.provider_id}
 * @param {{ rfc: string, nombre: string, idBase: string }} args.empresa  receptor e IdBase
 * @returns {string}
 */
function buildForeignXml({ tipo, documento, proveedor, empresa } = {}) {
    if (tipo !== 'I' && tipo !== 'E') {
        throw new TypeError(`buildForeignXml: tipo debe ser 'I' o 'E', no ${JSON.stringify(tipo)}`);
    }
    const doc = documento && typeof documento === 'object' ? documento : {};
    const metadata = doc.metadata && typeof doc.metadata === 'object' ? doc.metadata : {};
    const prov = proveedor && typeof proveedor === 'object' ? proveedor : {};
    const receptor = empresa && typeof empresa === 'object' ? empresa : {};

    const monto = formatAmount(doc.total);
    if (monto === null) {
        throw errorDeDato('total-invalido', 'el total no es un número finito mayor o igual a cero');
    }
    const moneda = typeof doc.currency === 'string' ? doc.currency.trim() : '';
    if (!/^[A-Za-z]{3}$/.test(moneda)) {
        throw errorDeDato('moneda-invalida', 'la moneda no es un código de tres letras');
    }
    const fecha = formatMexicoDateTime(doc.date);
    if (fecha === null) {
        throw errorDeDato('fecha-invalida', 'la fecha del comprobante no es una fecha real');
    }
    const cuenta = firstBankAccount(proveedor);
    if (cuenta === null) {
        throw errorDeDato('sin-cuenta', 'el proveedor no tiene ninguna cuenta bancaria con datos');
    }

    const expedient = prov.expedient && typeof prov.expedient === 'object' ? prov.expedient : {};
    const contacto = primerValor(expedient.contacts) || {};
    const direccion = primerValor(expedient.addresses) || {};
    const datos = extractDatosAdicionales(metadata.additional_info, metadata.additional_amount);
    const issuer = doc.issuer && typeof doc.issuer === 'object' ? doc.issuer : {};
    const traslado = () => ({ Base: monto, ...CAMPOS_FIJOS.traslado });

    const comprobante = {
        $: {
            Exportacion: CAMPOS_FIJOS.comprobante.Exportacion,
            Fecha: fecha,
            Serie: CAMPOS_FIJOS.comprobante.Serie,
            Folio: xmlText(doc.identifier).trim(),
            FormaPago: CAMPOS_FIJOS.comprobante.FormaPago,
            MetodoPago: CAMPOS_FIJOS.comprobante.MetodoPago,
            Moneda: moneda,
            SubTotal: monto,
            TipoCambio: moneda.toUpperCase() === MONEDA_PESOS ? TIPO_CAMBIO_PESOS : TIPO_CAMBIO,
            TipoDeComprobante: tipo,
            Total: monto,
            Version: CAMPOS_FIJOS.comprobante.Version,
            'xmlns:cfdi': CAMPOS_FIJOS.comprobante['xmlns:cfdi'],
        },
        'cfdi:Emisor': {
            $: {
                Nombre: xmlText(issuer.name).trim() || xmlText(prov.name).trim(),
                RegimenFiscal: CAMPOS_FIJOS.emisor.RegimenFiscal,
                Rfc: CAMPOS_FIJOS.emisor.Rfc,
            },
        },
        'cfdi:Receptor': {
            $: {
                Nombre: xmlText(receptor.nombre),
                Rfc: xmlText(receptor.rfc),
                UsoCFDI: CAMPOS_FIJOS.receptor.UsoCFDI,
            },
        },
        'cfdi:Conceptos': {
            'cfdi:Concepto': {
                $: {
                    Cantidad: CAMPOS_FIJOS.concepto.Cantidad,
                    ClaveProdServ: CAMPOS_FIJOS.concepto.ClaveProdServ,
                    Descripcion: xmlText(doc.description),
                    ObjetoImp: CAMPOS_FIJOS.concepto.ObjetoImp,
                    ValorUnitario: monto,
                    Importe: monto,
                },
                'cfdi:Impuestos': { 'cfdi:Traslados': { 'cfdi:Traslado': { $: traslado() } } },
            },
        },
        'cfdi:Impuestos': {
            $: { TotalImpuestosTrasladados: CAMPOS_FIJOS.impuestos.TotalImpuestosTrasladados },
            'cfdi:Traslados': { 'cfdi:Traslado': { $: traslado() } },
        },
        'cfdi:Addenda': {
            'cfdi:AddendaEmisor': {
                'cfdi:DoctoDatosAdi': {
                    $: {
                        OrdenCompra: datos.ordenCompra,
                        AFE: datos.afe,
                        DescriGastosAdi: datos.descriGastosAdi,
                        MtoGastosAdi: datos.mtoGastosAdi,
                    },
                },
                'cfdi:Proveedor': {
                    $: {
                        IdBase: xmlText(receptor.idBase),
                        provider_id: xmlText(metadata.provider_id),
                        external_id: xmlText(prov.external_id || ''),
                        bank: xmlText(cuenta.bank),
                        clabe: xmlText(cuenta.clabe),
                        account: xmlText(cuenta.account),
                        grupo_prov: campoDelExpediente(expedient.fields, 'grupo_de_proveedores'),
                        grupo_fiscal: campoDelExpediente(expedient.fields, 'grupo_de_impuestos'),
                        contact: `${xmlText(contacto.first_name)} ${xmlText(contacto.last_name)}`.trim(),
                        contact_email: xmlText(contacto.email),
                        contact_phone: xmlText(contacto.phone),
                        Terminos: xmlText(prov.credit_days || ''),
                        CuentaContable: campoDelExpediente(expedient.fields, 'cuenta_de_gastos'),
                        TipoProveedor: CAMPOS_FIJOS.proveedor.TipoProveedor,
                    },
                    'cfdi:DomicilioProv': {
                        $: {
                            Calle: xmlText(direccion.street),
                            NumeroExterior: xmlText(direccion.exterior_number),
                            NumeroInterior: xmlText(direccion.interior_number),
                            Colonia: xmlText(direccion.suburb),
                            Localidad: xmlText(direccion.city),
                            Municipio: xmlText(direccion.city),
                            Estado: xmlText(direccion.state),
                            Pais: xmlText(direccion.country),
                            CodigoPostal: xmlText(direccion.zip_code),
                        },
                    },
                },
            },
        },
    };

    return new Builder().buildObject({ 'cfdi:Comprobante': comprobante });
}

module.exports = {
    buildForeignXml,
    formatMexicoDateTime,
    mexicoDayOf,
    isRealIsoDate,
    formatAmount,
    extractDatosAdicionales,
    firstBankAccount,
    CAMPOS_FIJOS,
    TIPO_CAMBIO,
};
