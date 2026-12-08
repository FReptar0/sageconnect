const { expect, describe, test, beforeEach } = require('@jest/globals');

/**
 * REQ-26-06 / D-07 / D-34 (fase 26) — runParamQuery, la primera consulta con parámetros del repo.
 *
 * Qué fija este archivo:
 *   - los valores viajan por el request de mssql como parámetros y NUNCA se pegan en el texto del
 *     SQL: un folio capturado a mano con apóstrofo y comillas no aparece en lo que recibe
 *     request.query (R-01, R-02). Es la propiedad que cierra la inyección en el folio (T-26-01);
 *   - un valor plano viaja como NVarChar y un { type, value } viaja con ese tipo, que tiene que ser
 *     VarChar, NVarChar o Int (D-34: el tipo de la columna, para que SQL Server no convierta la
 *     columna y pueda usar su índice) (R-01, R-02, R-05);
 *   - database es obligatorio y sin valor por omisión (CLAUDE.md §6.2); si falta, está vacío o
 *     trae ']', la función rechaza ANTES de pedir el pool, igual que ante un tipo o un nombre de
 *     parámetro no permitidos (R-03, R-04, R-05) (T-26-02);
 *   - el prefijo USE [database] es el mismo de runQuery, también sin parámetros (R-06);
 *   - runQuery y runParamQuery comparten el mismo pool singleton (R-07);
 *   - el módulo exporta exactamente cuatro funciones (R-08).
 *
 * El doble de mssql está calcado de tests/SQLServerConnection.test.js, con dos agregados: el
 * request tiene input (encadenable, como el de mssql) y los tipos son objetos centinela distintos,
 * así que una aserción sobre el segundo argumento de input distingue VarChar de NVarChar por
 * identidad. El doble trae también Text, que el mssql real sí exporta: así R-05 distingue una lista
 * blanca de tipos de una revisión que solo mirara si mssql conoce el tipo.
 *
 * Cada caso empieza con jest.resetModules() y vuelve a requerir el módulo, para que el pool
 * singleton empiece vacío y el conteo del constructor sea del caso y no de la suite.
 */

// ---------------------------------------------------------------------------
// Doble de mssql, antes de requerir el módulo bajo prueba
// ---------------------------------------------------------------------------
const mockVarChar = { name: 'VarChar' };
const mockNVarChar = { name: 'NVarChar' };
const mockInt = { name: 'Int' };
const mockText = { name: 'Text' };

const mockRequest = { query: jest.fn(), input: jest.fn() };
mockRequest.input.mockImplementation(() => mockRequest);

const mockPool = {
    request: jest.fn(() => mockRequest),
    close: jest.fn().mockResolvedValue(undefined),
    on: jest.fn(),
    connect: jest.fn(),
};

// pool.connect() resuelve al propio pool, como en mssql.
mockPool.connect.mockResolvedValue(mockPool);

const mockConnectionPool = jest.fn(() => mockPool);

function mockMssql() {
    return {
        ConnectionPool: mockConnectionPool,
        VarChar: mockVarChar,
        NVarChar: mockNVarChar,
        Int: mockInt,
        Text: mockText,
    };
}

function mockConfig() {
    return {
        database: {
            user: 'testUser',
            password: 'testPass',
            server: 'localhost',
            database: 'FESA',
        },
    };
}

jest.mock('mssql', () => mockMssql());
jest.mock('../src/config', () => mockConfig());

// El folio del caso R-02: apóstrofo y comillas dobles, lo que rompería un SQL armado con texto.
const HOSTILE_FOLIO = "O'NEIL-\"01\"";

describe('REQ-26-06 / D-07 — runParamQuery', () => {
    let SQLServerConnection;

    beforeEach(() => {
        jest.resetModules();

        // Volver a aplicar los dobles después de resetModules.
        jest.mock('mssql', () => mockMssql());
        jest.mock('../src/config', () => mockConfig());

        mockConnectionPool.mockClear();
        mockPool.connect.mockClear();
        mockPool.request.mockClear();
        mockPool.close.mockClear();
        mockPool.on.mockClear();
        mockRequest.query.mockClear();
        mockRequest.input.mockClear();
        mockRequest.query.mockResolvedValue({ recordset: [{ ok: 1 }] });

        SQLServerConnection = require('../src/utils/SQLServerConnection');
    });

    // -----------------------------------------------------------------------
    // Los valores viajan como parámetros, con su tipo (R-01, R-02)
    // -----------------------------------------------------------------------

    test('R-01: un valor plano viaja por input como NVarChar y el texto lleva el prefijo USE', async () => {
        const result = await SQLServerConnection.runParamQuery('SELECT 1 WHERE x = @folio', { folio: 'EXT004' }, 'COPDAT');

        expect(mockRequest.input).toHaveBeenCalledTimes(1);
        expect(mockRequest.input).toHaveBeenCalledWith('folio', mockNVarChar, 'EXT004');
        expect(mockRequest.query).toHaveBeenCalledTimes(1);
        expect(mockRequest.query).toHaveBeenCalledWith('USE [COPDAT]; SELECT 1 WHERE x = @folio');
        // Devuelve lo que devuelve mssql, sin envolverlo.
        expect(result).toEqual({ recordset: [{ ok: 1 }] });
    });

    test('R-02: un folio con apóstrofo y comillas viaja como VarChar y no aparece en el texto del SQL', async () => {
        const query = 'SELECT 1 FROM t WHERE f = @folio AND v = @vendor';

        await SQLServerConnection.runParamQuery(query, {
            folio: { type: 'VarChar', value: HOSTILE_FOLIO },
            vendor: { type: 'VarChar', value: '568-0010' },
        }, 'COPDAT');

        expect(mockRequest.input).toHaveBeenCalledTimes(2);
        expect(mockRequest.input).toHaveBeenCalledWith('folio', mockVarChar, HOSTILE_FOLIO);
        expect(mockRequest.input).toHaveBeenCalledWith('vendor', mockVarChar, '568-0010');

        const text = mockRequest.query.mock.calls[0][0];
        expect(text).toBe('USE [COPDAT]; ' + query);
        expect(text).not.toContain("O'NEIL");
        expect(text).not.toContain('"01"');
    });

    test('R-02: { type: "NVarChar" } y { type: "Int" } viajan con su propio tipo', async () => {
        await SQLServerConnection.runParamQuery('SELECT 1 WHERE a = @a AND n = @n', {
            a: { type: 'NVarChar', value: 'texto' },
            n: { type: 'Int', value: 42 },
        }, 'COPDAT');

        expect(mockRequest.input).toHaveBeenCalledWith('a', mockNVarChar, 'texto');
        expect(mockRequest.input).toHaveBeenCalledWith('n', mockInt, 42);
    });

    // -----------------------------------------------------------------------
    // database obligatorio: se rechaza antes de pedir el pool (R-03, R-04)
    // -----------------------------------------------------------------------

    // Sin valor por omisión (CLAUDE.md §6.2): el default implícito de runQuery ya rompió siete
    // llamadores una vez. Un número no es un nombre de base, aunque se pudiera convertir a texto.
    const MISSING_DATABASES = [
        ['undefined', undefined],
        ['null', null],
        ['vacía', ''],
        ['solo espacios', '   '],
        ['un número', 123],
    ];

    for (const [label, database] of MISSING_DATABASES) {
        test(`R-03: sin base (${label}) rechaza nombrando database y no pide el pool`, async () => {
            await expect(
                SQLServerConnection.runParamQuery('SELECT 1 WHERE x = @folio', { folio: 'EXT004' }, database)
            ).rejects.toThrow('database');

            expect(mockConnectionPool).not.toHaveBeenCalled();
            expect(mockRequest.input).not.toHaveBeenCalled();
            expect(mockRequest.query).not.toHaveBeenCalled();
        });
    }

    test('R-04: una base con "]" rechaza antes de pedir el pool', async () => {
        // El nombre va entre corchetes en el prefijo USE; un "]" lo cerraría antes de tiempo y lo
        // que siguiera quedaría como SQL.
        await expect(
            SQLServerConnection.runParamQuery('SELECT 1 WHERE x = @folio', { folio: 'EXT004' }, 'COP]DAT')
        ).rejects.toThrow('database');

        expect(mockConnectionPool).not.toHaveBeenCalled();
        expect(mockRequest.query).not.toHaveBeenCalled();
    });

    // -----------------------------------------------------------------------
    // Tipos y nombres de parámetro: lista blanca, antes del pool (R-05)
    // -----------------------------------------------------------------------

    test('R-05: un tipo fuera de la lista blanca (Text) rechaza nombrando el parámetro y no pide el pool', async () => {
        await expect(
            SQLServerConnection.runParamQuery('SELECT 1 WHERE x = @folio', { folio: { type: 'Text', value: 'x' } }, 'COPDAT')
        ).rejects.toThrow('folio');

        expect(mockConnectionPool).not.toHaveBeenCalled();
        expect(mockRequest.input).not.toHaveBeenCalled();
        expect(mockRequest.query).not.toHaveBeenCalled();
    });

    const INVALID_NAMES = ['folio; DROP', '1x'];

    for (const name of INVALID_NAMES) {
        test(`R-05: el nombre de parámetro ${JSON.stringify(name)} rechaza nombrándolo y no pide el pool`, async () => {
            await expect(
                SQLServerConnection.runParamQuery('SELECT 1', { [name]: 'x' }, 'COPDAT')
            ).rejects.toThrow(name);

            expect(mockConnectionPool).not.toHaveBeenCalled();
            expect(mockRequest.input).not.toHaveBeenCalled();
            expect(mockRequest.query).not.toHaveBeenCalled();
        });
    }

    // -----------------------------------------------------------------------
    // Sin parámetros: ningún input y el mismo prefijo (R-06)
    // -----------------------------------------------------------------------

    const NO_PARAMS = [
        ['undefined', undefined],
        ['{}', {}],
    ];

    for (const [label, params] of NO_PARAMS) {
        test(`R-06: sin parámetros (${label}) no llama input y el texto lleva el prefijo USE [FESA]`, async () => {
            await SQLServerConnection.runParamQuery('SELECT 1', params, 'FESA');

            expect(mockRequest.input).not.toHaveBeenCalled();
            expect(mockRequest.query).toHaveBeenCalledWith('USE [FESA]; SELECT 1');
        });
    }

    // -----------------------------------------------------------------------
    // El pool singleton y la superficie del módulo (R-07, R-08)
    // -----------------------------------------------------------------------

    test('R-07: runQuery y runParamQuery comparten el pool: el constructor corre una sola vez', async () => {
        await SQLServerConnection.runParamQuery('SELECT 1 WHERE x = @a', { a: 'v' }, 'COPDAT');
        await SQLServerConnection.runQuery('SELECT 2', 'FESA');
        await SQLServerConnection.runParamQuery('SELECT 3', undefined, 'FESA');

        expect(mockConnectionPool).toHaveBeenCalledTimes(1);
        expect(mockPool.request).toHaveBeenCalledTimes(3);
        // runQuery sigue igual: el mismo prefijo y ningún input.
        expect(mockRequest.query).toHaveBeenNthCalledWith(2, 'USE [FESA]; SELECT 2');
        expect(mockRequest.input).toHaveBeenCalledTimes(1);
    });

    test('R-08: el módulo exporta exactamente closePool, getPool, runParamQuery y runQuery', () => {
        expect(Object.keys(SQLServerConnection).sort()).toEqual(['closePool', 'getPool', 'runParamQuery', 'runQuery']);
    });
});
