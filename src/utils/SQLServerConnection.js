const sql = require('mssql');
const config = require('../config');

const poolConfig = {
    user: config.database.user,
    password: config.database.password,
    server: config.database.server,
    database: config.database.database, // Default database (FESA)
    pool: {
        max: 10,
        min: 2,
        idleTimeoutMillis: 30000,
    },
    options: {
        trustServerCertificate: true,
    },
    connectionTimeout: 15000,          // 15s to connect
    requestTimeout: 180000,            // 3 min per query (historical payment reconciliation)
};

let poolPromise = null;

/**
 * Returns the singleton pool promise. Creates the pool on first call.
 * Subsequent calls return the same promise (singleton pattern).
 */
function getPool() {
    if (!poolPromise) {
        const pool = new sql.ConnectionPool(poolConfig);
        pool.on('error', (err) => {
            console.error('[SQLServerConnection] Pool error:', err.message);
            poolPromise = null;
        });
        poolPromise = pool.connect();
    }
    return poolPromise;
}

/**
 * Execute a SQL query using the singleton pool.
 *
 * Always prepends `USE [database]` so each request runs in a clean context.
 * Pool connections retain their `USE` state across requests, so skipping the
 * prefix when `database === config.database.database` would silently leak the
 * previous request's context into the next one.
 *
 * @param {string} query - SQL query to execute
 * @param {string} database - Target database (defaults to config default)
 * @returns {Promise<object>} mssql query result
 */
async function runQuery(query, database = config.database.database) {
    const pool = await getPool();
    const request = pool.request();
    const fullQuery = `USE [${database}]; ${query}`;
    return request.query(fullQuery);
}

// Fase 26 (D-34): los únicos tipos de mssql que acepta runParamQuery. Es una lista congelada de
// NOMBRES; el tipo de mssql se busca con ese nombre en cada llamada.
const PARAM_TYPES = Object.freeze(['VarChar', 'NVarChar', 'Int']);

// Fase 26 (D-07): forma de un nombre de parámetro, el que va después de la arroba en el SQL.
const PARAM_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;

/**
 * Fase 26 (D-07, D-34, REQ-26-06): ejecuta una consulta CON PARÁMETROS sobre el mismo pool
 * singleton de runQuery. Es la primera del repo: los valores viajan aparte del texto del SQL y
 * nunca se pegan en él, así que un folio capturado a mano con apóstrofo o comillas no puede cambiar
 * la consulta. runQuery, getPool y closePool no cambian, y migrar el SQL viejo queda fuera de
 * alcance.
 *
 * Diferencias con runQuery, todas a propósito:
 *   - database es OBLIGATORIO y no tiene valor por omisión (CLAUDE.md §6.2: el default implícito
 *     de runQuery ya rompió siete llamadores una vez). Si no es texto, queda vacío tras el trim o
 *     trae ']', la función lanza antes de pedir el pool: el nombre va entre corchetes en el prefijo
 *     USE y un ']' lo cerraría antes de tiempo.
 *   - Cada parámetro se valida antes de pedir el pool. El nombre tiene que ser un identificador. Un
 *     valor plano viaja como NVarChar; un objeto { type, value } viaja con ese tipo, que tiene que
 *     estar en PARAM_TYPES. D-34 pide el tipo de la columna (VarChar para char/varchar) para que
 *     SQL Server no tenga que convertir la columna y pueda usar su índice. Un error nombra el
 *     parámetro.
 *   - El tipo de mssql se resuelve en cada llamada y no al cargar el módulo.
 *
 * Con parámetros, mssql manda el lote por sp_executesql, y el USE del prefijo vale dentro de ese
 * lote: la consulta corre en la base pedida aunque la conexión del pool venga de otra. Se confirma
 * en zcl-sql-test con la primera corrida (26-09).
 *
 * @param {string} query - SQL con marcadores @nombre
 * @param {Object<string, *>|undefined|null} params - por nombre: un valor plano, o { type, value }
 * @param {string} database - base destino, obligatoria
 * @returns {Promise<object>} resultado de mssql
 */
async function runParamQuery(query, params, database) {
    if (typeof database !== 'string' || database.trim() === '' || database.includes(']')) {
        throw new Error('runParamQuery: database es obligatorio y no puede contener "]"');
    }

    const entries = Object.entries(params || {}).map(([name, raw]) => {
        if (!PARAM_NAME.test(name)) {
            throw new Error('runParamQuery: nombre de parámetro inválido: ' + name);
        }
        const typed = raw !== null && typeof raw === 'object';
        const type = typed ? raw.type : 'NVarChar';
        if (!PARAM_TYPES.includes(type)) {
            throw new Error('runParamQuery: tipo no permitido para el parámetro ' + name + ': ' + type);
        }
        return { name, type, value: typed ? raw.value : raw };
    });

    const pool = await getPool();
    const request = pool.request();
    for (const { name, type, value } of entries) {
        request.input(name, sql[type], value);
    }
    return request.query('USE [' + database + ']; ' + query);
}

/**
 * Close the singleton pool and reset so next getPool() creates a fresh one.
 */
async function closePool() {
    if (poolPromise) {
        const pool = await poolPromise;
        poolPromise = null;
        await pool.close();
    }
}

module.exports = {
    runQuery,
    runParamQuery,
    closePool,
    getPool,
};
