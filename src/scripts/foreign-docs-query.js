/**
 * Foreign Docs Query (Fase 26; REQ-26-14, D-18 a D-20, D-09, D-34)
 *
 * Ensayo del paso de documentos extranjeros, como po-query.js para las OCs. Para una empresa lista
 * las facturas (FOREIGN, en «Pendiente de pago») y las notas de crédito (FOREIGN_CREDIT_NOTE) del
 * portal y muestra qué haría el paso con cada una: se escribiría, ya está en Sage, es anterior a la
 * fecha de corte o tiene un aviso, con su motivo. Recorre el mismo camino que el ciclo
 * (downloadForeignDocs en modo ensayo, D-01): las mismas revisiones, la misma consulta a Sage y el
 * mismo XML.
 *
 * Solo lectura: GET al portal y SELECT a Sage y a FESA. Lo único que escribe son los XML del ensayo,
 * en <home>/ensayo-extranjeros/<AAAA-MM-DD_HHMM>/ (fecha y hora de México; una carpeta nueva por
 * corrida, con -2, -3... si se repite el minuto). Nunca escribe en DOWNLOADS_PATH (el controlador
 * rechaza esa carpeta y cualquiera dentro de ella), en Sage, en FESA ni en el portal. Funciona con el
 * interruptor apagado (FOREIGN_DOCS_ENABLED=false). Las líneas que el paso deja en ForeignDocs.log
 * durante el ensayo terminan en modo=ensayo.
 *
 * Fecha de corte (D-20): por omisión, FOREIGN_DOCS_START_DATE del .env; --corte la sustituye solo en
 * esta corrida y se valida como en la configuración. Sin ninguna de las dos, el script lo dice y no
 * corre: no inventa una fecha.
 *
 * Bloque de columnas (D-09, D-34): con SELECT a INFORMATION_SCHEMA.COLUMNS de la base de la empresa,
 * compara el tipo y el largo, en caracteres, de cada columna que supone la consulta de existencia
 * (EXISTENCIA.columnas del controlador) con los reales, y dice si coinciden. Si alguna no coincide,
 * el paso no se enciende hasta corregir esa consulta.
 *
 * Usage:
 *   node src/scripts/foreign-docs-query.js --index=0
 *   node src/scripts/foreign-docs-query.js --index=0 --corte 2026-12-01
 *
 * Args:
 *   --index=<n>            índice de la empresa en TENANT_ID (obligatorio; también --index <n>)
 *   --corte=<AAAA-MM-DD>   fecha de corte solo para esta corrida (opcional; también --corte <fecha>)
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const config = require('../config');
const { logGenerator } = require('../utils/LogGenerator');
const { successResult, errorResult } = require('../utils/ResultEnvelope');
const { runParamQuery, closePool } = require('../utils/SQLServerConnection');
const { downloadForeignDocs, EXISTENCIA } = require('../controller/ForeignDocs_Downloader');
const { formatMexicoDateTime, isRealIsoDate } = require('../utils/ForeignXmlBuilder');

const LOG_FILE = 'ForeignDocsQuery';

// D-18: la carpeta de los ensayos, bajo el home de quien corre el script.
const CARPETA_ENSAYOS = 'ensayo-extranjeros';

// Tope de corridas en un mismo minuto (…_HHMM, …_HHMM-2, …): acota el lazo que busca un nombre libre.
const MAX_CARPETAS_POR_MINUTO = 99;

// D-09 / D-34: el tipo y el largo reales de una columna. CHARACTER_MAXIMUM_LENGTH da el largo en
// caracteres, que es lo que supone EXISTENCIA.columnas; COL_LENGTH daría bytes (el doble en una
// columna nchar o nvarchar), y esa es la trampa de D-34. Texto fijo: la tabla y la columna viajan
// como parámetros.
const COLUMNA_SQL = 'SELECT DATA_TYPE AS tipo, CHARACTER_MAXIMUM_LENGTH AS largo FROM INFORMATION_SCHEMA.COLUMNS' +
    ' WHERE TABLE_NAME = @tabla AND COLUMN_NAME = @columna';

/** El mensaje de una excepción, o el valor rechazado si no es un Error. */
function mensajeDe(err) {
    return (err !== null && typeof err === 'object' && 'message' in err) ? String(err.message) : String(err);
}

/**
 * Lee los argumentos: --index y --corte, cada uno con su valor tras = o en el argumento siguiente, y
 * a lo más una vez. Cualquier otro argumento es un error, también --apply: el ensayo no tiene un modo
 * que escriba.
 *
 * @param {string[]} argv - process.argv.slice(2).
 * @returns {{ index: number|null, corte: string|null, errors: string[] }} index es un entero mayor o
 *   igual a 0 y corte una fecha real AAAA-MM-DD (isRealIsoDate, la misma tabla que la
 *   configuración); cada problema deja un renglón en errors.
 */
function parseForeignQueryArgs(argv) {
    const parsed = { index: null, corte: null, errors: [] };
    const args = Array.isArray(argv) ? argv : [];
    const vistos = [];

    for (let i = 0; i < args.length; i++) {
        const arg = String(args[i]);
        const match = /^(--index|--corte)(?:=(.*))?$/.exec(arg);
        if (match === null) {
            parsed.errors.push(`argumento no reconocido: ${arg}`);
            continue;
        }
        const nombre = match[1];
        let valor = match[2];
        if (valor === undefined) {
            const siguiente = args[i + 1];
            if (typeof siguiente === 'string' && siguiente !== '' && !siguiente.startsWith('--')) {
                valor = siguiente;
                i++;
            }
        }
        if (valor === undefined || valor === '') {
            parsed.errors.push(`${nombre} necesita un valor`);
            continue;
        }
        if (vistos.includes(nombre)) {
            parsed.errors.push(`${nombre} va una sola vez`);
            continue;
        }
        vistos.push(nombre);

        if (nombre === '--index') {
            if (/^\d+$/.test(valor)) {
                parsed.index = Number(valor);
            } else {
                parsed.errors.push('--index debe ser un número entero mayor o igual a 0');
            }
        } else if (isRealIsoDate(valor)) {
            parsed.corte = valor.trim();
        } else {
            parsed.errors.push('--corte debe ser una fecha real AAAA-MM-DD');
        }
    }

    if (!vistos.includes('--index')) {
        parsed.errors.push('falta --index=<n>, el índice de la empresa en TENANT_ID');
    }
    return parsed;
}

/**
 * Crea la carpeta de esta corrida, <outRoot>/ensayo-extranjeros/<AAAA-MM-DD_HHMM>, con la fecha y la
 * hora de México (D-18). Si ya existe, porque otra corrida usó el mismo minuto, prueba -2, -3...
 * hasta MAX_CARPETAS_POR_MINUTO. El último nivel se crea sin recursive, así que dos corridas nunca
 * comparten carpeta; solo se atrapa EEXIST. Devuelve la ruta creada.
 */
function crearCarpetaDeEnsayo(outRoot) {
    const ahora = formatMexicoDateTime(Date.now());
    if (ahora === null) {
        throw new Error('no se pudo leer la hora de México para nombrar la carpeta del ensayo');
    }
    const sello = `${ahora.slice(0, 10)}_${ahora.slice(11, 13)}${ahora.slice(14, 16)}`;
    const base = path.join(outRoot, CARPETA_ENSAYOS);
    fs.mkdirSync(base, { recursive: true });
    for (let n = 1; n <= MAX_CARPETAS_POR_MINUTO; n++) {
        const carpeta = path.join(base, n === 1 ? sello : `${sello}-${n}`);
        try {
            fs.mkdirSync(carpeta);
            return carpeta;
        } catch (err) {
            if (err?.code !== 'EEXIST') {
                throw err;
            }
        }
    }
    throw new Error(`ya hay ${MAX_CARPETAS_POR_MINUTO} carpetas de ensayo de ${sello} en ${base}`);
}

/** Un tipo como lo escribe EXISTENCIA.columnas: char(12); sin largo, solo el tipo; -1 es max. */
function tipoConLargo(tipo, largo) {
    const nombre = String(tipo ?? '').trim().toLowerCase();
    if (largo === null || largo === undefined) {
        return nombre;
    }
    return `${nombre}(${largo === -1 ? 'max' : largo})`;
}

/**
 * D-09 / D-34: compara cada columna de EXISTENCIA.columnas con INFORMATION_SCHEMA.COLUMNS de la base
 * de la empresa, la misma contra la que corre la consulta de existencia. Solo SELECT, con la tabla y
 * la columna como parámetros. Devuelve { columnas, columnasError }: un renglón { tabla, columna,
 * esperado, real, coincide } por columna (real = 'no existe' si no hay renglón), o columnas = null y
 * el mensaje si alguna consulta falla. Nunca lanza: una falla aquí no tapa lo que ya mostró el ensayo.
 */
async function revisarColumnas(tenant) {
    try {
        const columnas = [];
        for (const supuesta of EXISTENCIA.columnas) {
            const respuesta = await runParamQuery(COLUMNA_SQL, {
                tabla: { type: 'VarChar', value: supuesta.tabla },
                columna: { type: 'VarChar', value: supuesta.columna },
            }, tenant.database);
            const filas = Array.isArray(respuesta?.recordset) ? respuesta.recordset : [];
            const reales = [];
            for (const fila of filas) {
                const real = tipoConLargo(fila.tipo, fila.largo);
                if (!reales.includes(real)) {
                    reales.push(real);
                }
            }
            const esperado = tipoConLargo(supuesta.tipo, supuesta.largo);
            columnas.push({
                tabla: supuesta.tabla,
                columna: supuesta.columna,
                esperado,
                real: reales.length === 0 ? 'no existe' : reales.join(', '),
                coincide: reales.length === 1 && reales[0] === esperado,
            });
        }
        return { columnas, columnasError: null };
    } catch (err) {
        const mensaje = mensajeDe(err);
        logGenerator(LOG_FILE, 'warn', `[COLUMNAS] No se pudieron revisar las columnas de ${tenant.database}: ${JSON.stringify(mensaje)}`);
        return { columnas: null, columnasError: mensaje };
    }
}

/** La línea final (D-19): los conteos del paso, la carpeta y el veredicto de las columnas. */
function resumenDe({ tenant, corte, fuenteCorte, recorrido, cuenta, outDir, columnas, columnasError }) {
    let texto = `Ensayo de ${tenant} con fecha de corte ${corte} (${fuenteCorte}): ${cuenta.facturas} facturas y` +
        ` ${cuenta.notas} notas; se escribirían ${cuenta.escritos} (sin OC ${cuenta.sin_oc}), ya en Sage` +
        ` ${cuenta.ya_en_sage}, antes del corte ${cuenta.antes_del_corte}, con aviso ${cuenta.avisos}, con error` +
        ` de SQL ${cuenta.error_sql}, sin procesar ${cuenta.sin_procesar}.`;
    if (recorrido === 'presupuesto') {
        texto += ' El recorrido se cortó por tiempo (corte=presupuesto): lo sin procesar no se revisó.';
    }
    texto += ` XML del ensayo en ${outDir}.`;
    if (columnas === null) {
        texto += ` Columnas: no se pudieron revisar (${columnasError}).`;
    } else {
        const distintas = columnas.filter((columna) => !columna.coincide).map((columna) => `${columna.tabla}.${columna.columna}`);
        texto += distintas.length === 0
            ? ` Columnas: las ${columnas.length} coinciden.`
            : ` Columnas: ${distintas.length} de ${columnas.length} NO coinciden (${distintas.join(', ')}); no encender el paso y avisar al desarrollador.`;
    }
    return texto;
}

/** Lo que ve el operador (D-19): la tabla por documento, la de columnas y la línea final. */
function imprimir(data, database, resumen) {
    console.log(`\n[ENSAYO] Documentos extranjeros de ${data.tenant} creados en el portal desde el ${data.corte}` +
        ` (00:00 de México; fecha de ${data.fuenteCorte}). Solo lectura: nada en DOWNLOADS_PATH, Sage ni el portal.`);
    if (data.documentos.length === 0) {
        console.log('[ENSAYO] El portal no devolvió documentos extranjeros desde esa fecha.');
    } else {
        console.table(data.documentos.map((documento) => ({
            tipo: documento.tipo,
            folio: documento.folio,
            proveedor: documento.proveedor ?? '-',
            moneda: documento.moneda,
            total: documento.total,
            resultado: documento.resultado,
            motivo: documento.motivo ?? '',
        })));
    }
    console.log(`\n[COLUMNAS] Lo que supone la consulta de existencia contra INFORMATION_SCHEMA de ${database}:`);
    if (data.columnas === null) {
        console.log(`[COLUMNAS] No se pudieron revisar: ${data.columnasError}`);
    } else {
        console.table(data.columnas);
    }
    console.log('\n[ENSAYO]', resumen);
}

/**
 * El ensayo de una empresa (REQ-26-14, D-18 a D-20). Antes de consultar nada valida el índice y la
 * fecha de corte; después crea la carpeta de esta corrida, corre el paso en modo ensayo, revisa las
 * columnas de la consulta de existencia e imprime lo que vio.
 *
 * Cierra el pool singleton de SQL Server en su finally, exactamente una vez por corrida y con
 * cualquier desenlace: sin eso, el proceso no terminaría (T-26-31). Solo este script lo cierra; el
 * servicio comparte ese pool y nunca lo cierra (CLAUDE.md §3).
 *
 * @param {{ index: number, corte?: string|null, outRoot?: string }} options - corte sustituye a
 *   FOREIGN_DOCS_START_DATE en esta corrida; outRoot es donde va ensayo-extranjeros/ (por omisión,
 *   el home del usuario).
 * @returns {Promise<object>} ResultEnvelope. data = { tenant, modo: 'ensayo', corte (la fecha
 *   usada), fuenteCorte ('--corte' o 'FOREIGN_DOCS_START_DATE'), recorrido ('completo' o
 *   'presupuesto'), cuenta, documentos, outDir, columnas, columnasError }.
 */
async function runForeignDocsQuery({ index, corte = null, outRoot = os.homedir() } = {}) {
    const startTime = Date.now();
    let tenantId = null;
    try {
        const tenants = Array.isArray(config.portal?.tenants) ? config.portal.tenants : [];
        if (!Number.isInteger(index) || index < 0 || index >= tenants.length) {
            const rango = tenants.length === 0 ? 'TENANT_ID no tiene empresas' : `el rango válido es 0 a ${tenants.length - 1}`;
            return errorResult(
                [`--index=${index} no es una empresa de TENANT_ID: ${rango}`],
                'No se corrió el ensayo: índice de empresa fuera de rango',
                { startTime }
            );
        }
        const tenant = tenants[index];
        tenantId = tenant.id;

        // D-20: --corte sustituye la fecha del .env solo en esta corrida; sin ninguna, no se corre.
        const conCorte = corte !== null && corte !== undefined;
        if (conCorte && !isRealIsoDate(corte)) {
            return errorResult(
                [`--corte ${JSON.stringify(String(corte))} no es una fecha real AAAA-MM-DD`],
                'No se corrió el ensayo: fecha de corte inválida',
                { tenant: tenantId, startTime }
            );
        }
        const delEnv = config.foreignDocs?.startDate;
        const startDate = conCorte ? corte.trim() : (isRealIsoDate(delEnv) ? delEnv.trim() : null);
        if (startDate === null) {
            return errorResult(
                ['No hay fecha de corte: FOREIGN_DOCS_START_DATE no está en el .env (o no es una fecha real AAAA-MM-DD)' +
                    ' y no se dio --corte AAAA-MM-DD. El ensayo no inventa una fecha: córrelo con --corte.'],
                'No se corrió el ensayo: falta la fecha de corte',
                { tenant: tenantId, startTime }
            );
        }
        const fuenteCorte = conCorte ? '--corte' : 'FOREIGN_DOCS_START_DATE';

        const outDir = crearCarpetaDeEnsayo(outRoot);
        const resultado = await downloadForeignDocs(index, { outDir, startDate });
        const { columnas, columnasError } = await revisarColumnas(tenant);

        const data = {
            tenant: tenantId,
            modo: 'ensayo',
            corte: startDate,
            fuenteCorte,
            recorrido: resultado.corte,
            cuenta: resultado.cuenta,
            documentos: resultado.documentos,
            outDir: resultado.outDir,
            columnas,
            columnasError,
        };
        const resumen = resumenDe(data);
        imprimir(data, tenant.database, resumen);
        return successResult(data, resumen, { tenant: tenantId, startTime });
    } catch (err) {
        const mensaje = mensajeDe(err);
        logGenerator(LOG_FILE, 'error', `[FATAL] No se pudo completar el ensayo: ${JSON.stringify(mensaje)}`);
        return errorResult([mensaje], 'No se pudo completar el ensayo', { tenant: tenantId, startTime });
    } finally {
        try {
            await closePool();
        } catch (err) {
            logGenerator(LOG_FILE, 'warn', `[POOL] No se pudo cerrar el pool de SQL Server: ${JSON.stringify(mensajeDe(err))}`);
        }
    }
}

async function main() {
    const args = parseForeignQueryArgs(process.argv.slice(2));

    if (args.errors.length > 0) {
        for (const error of args.errors) {
            console.log(`ERROR: ${error}`);
        }
        console.log('');
        console.log('Uso:');
        console.log('  node src/scripts/foreign-docs-query.js --index=0');
        console.log('  node src/scripts/foreign-docs-query.js --index=0 --corte 2026-12-01');
        process.exitCode = 1;
        return;
    }

    const envelope = await runForeignDocsQuery({ index: args.index, corte: args.corte });
    console.log('\n[RESULT]', JSON.stringify(envelope, null, 2));
    if (!envelope.success) {
        process.exitCode = 1;
    }
}

module.exports = { parseForeignQueryArgs, runForeignDocsQuery };

if (require.main === module) {
    main().catch((err) => {
        console.error('FATAL:', err);
        process.exitCode = 1;
    });
}
