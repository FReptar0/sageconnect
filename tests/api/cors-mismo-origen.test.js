const { describe, test, expect, beforeAll, afterEach, afterAll } = require('@jest/globals');
const fs = require('fs');
const request = require('supertest');

/**
 * CORS solo para el mismo origen (fase 25, plan 25-16, IN-01 de 25-REVIEW.md; casos O-01..O-04).
 *
 * Carga el src/server.js REAL, como tests/api/panel-pages.test.js, con la configuración
 * simulada y la licencia válida. Ninguna respuesta lleva cabeceras CORS para otro origen:
 * una página ajena abierta en el navegador del operador no puede leer /ejecucion.html (con
 * la llave inyectada en el <meta>) ni el historial, ni pasar el preflight del disparo con
 * x-api-key (O-01..O-03). El flujo del mismo origen sigue igual (O-04).
 *
 * La app escucha solo en 127.0.0.1 (D-25-01 de deferred-items.md de la fase), como
 * tests/api/schedule-history.test.js. Requerir el módulo no abre el puerto.
 */

// Carpeta propia del proceso; nunca el LOG_PATH real.
jest.mock('../../src/config', () => {
    const nodePath = require('path');
    const nodeOs = require('os');
    const nodeFs = require('fs');
    const dir = nodePath.join(nodeOs.tmpdir(), `sageconnect-cors-${process.pid}`);
    nodeFs.mkdirSync(dir, { recursive: true });
    return {
        portal: { url: 'http://test', tenants: [] },
        security: { apiKey: 'llave-de-prueba-cors-0123' },
        database: { user: 'u', password: 'p', server: 's', database: 'd' },
        paths: { logs: dir, downloads: dir, providers: dir },
        schedule: { cronExpression: '*/15 * * * *', operationDelayMs: 5000, lockTimeoutMs: 60000 },
        app: {
            timezone: 'America/Mexico_City',
            importRoute: '/test',
            arg: 'a', company: 'c', rfc: 'r', regimen: 'g',
            defaultAddress: { city: 'c', country: 'c', identifier: 'i', municipality: 'm', state: 's', street: 's', zip: 'z' },
            addressIdentifiersSkip: [],
        },
        mailing: {},
    };
});

// Licencia válida (modelo: tests/api/enforcement.test.js).
jest.mock('../../src/services/LicenseValidator', () => ({
    validate: jest.fn(),
    isValid: () => true,
    getStatus: () => ({
        active: true,
        expiresAt: '2099-12-31T00:00:00.000Z',
        lastChecked: '2026-10-27T00:00:00.000Z',
        state: 'VALID',
        lastSuccessfulCheck: '2026-10-27T00:00:00.000Z',
    }),
    _reset: jest.fn(),
}));

jest.mock('../../src/utils/LogGenerator', () => ({
    logGenerator: jest.fn(),
}));

const config = require('../../src/config');
const operationManager = require('../../src/services/OperationManager');
const { RANGOS } = require('../helpers/historial-fixture');

const TMP_DIR = config.paths.logs;
const LLAVE = config.security.apiKey;
const ORIGEN_AJENO = 'http://sitio-ajeno.example';
const TRIGGER_URL = '/api/schedule/background-cycle/trigger';
const META_LLAVE = '<meta name="x-app-key" content="' + LLAVE;

/** Levanta la app solo en 127.0.0.1 (ver el comentario de cabecera). */
function escucharEnLoopback(app) {
    return new Promise((resolve, reject) => {
        const s = app.listen(0, '127.0.0.1');
        s.once('listening', () => resolve(s));
        s.once('error', reject);
    });
}

let server;
let origenPropio;

beforeAll(async () => {
    const { app } = require('../../src/server');
    server = await escucharEnLoopback(app);
    origenPropio = 'http://127.0.0.1:' + server.address().port;
});

afterEach(() => {
    // _reset() cancela el watchdog del candado que toma O-04 y quita listeners.
    operationManager._reset();
});

afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(TMP_DIR, { recursive: true, force: true });
});

describe('CORS solo para el mismo origen (fase 25, plan 25-16, IN-01)', () => {
    test('O-01: /ejecucion.html con un Origin ajeno se sirve con su llave, pero sin Access-Control-Allow-Origin', async () => {
        const res = await request(server).get('/ejecucion.html').set('Origin', ORIGEN_AJENO);

        expect(res.status).toBe(200);
        expect(res.text).toContain(META_LLAVE);
        expect(res.headers['access-control-allow-origin']).toBeUndefined();
    });

    test('O-02: el historial, su resumen y su CSV con un Origin ajeno no llevan Access-Control-Allow-Origin', async () => {
        const urls = [
            '/api/schedule/history',
            '/api/schedule/history/summary?' + new URLSearchParams(RANGOS.hoy).toString(),
            '/api/schedule/history/export?' + new URLSearchParams(RANGOS.hoy).toString(),
        ];
        for (const url of urls) {
            const res = await request(server).get(url).set('Origin', ORIGEN_AJENO);
            expect(res.status).toBe(200);
            expect(res.headers['access-control-allow-origin']).toBeUndefined();
        }
    });

    test('O-03: el preflight del disparo con x-api-key desde un Origin ajeno no recibe cabeceras CORS', async () => {
        const res = await request(server)
            .options(TRIGGER_URL)
            .set('Origin', ORIGEN_AJENO)
            .set('Access-Control-Request-Method', 'POST')
            .set('Access-Control-Request-Headers', 'x-api-key');

        // Sin aserción de estado: lo pone Express, no CORS.
        expect(res.headers['access-control-allow-origin']).toBeUndefined();
        expect(res.headers['access-control-allow-headers']).toBeUndefined();
    });

    test('O-04: el mismo origen sigue igual: 409 con la llave y el candado tomado, 401 sin la llave y la página con su llave', async () => {
        expect(operationManager.acquireLock('background-cycle', 'op-ocupado')).toBe(true);

        const conLlave = await request(server)
            .post(TRIGGER_URL)
            .set('Origin', origenPropio)
            .set('x-api-key', LLAVE);
        expect(conLlave.status).toBe(409);
        expect(conLlave.body.errors).toEqual(['Background cycle is already running']);

        const sinLlave = await request(server).post(TRIGGER_URL).set('Origin', origenPropio);
        expect(sinLlave.status).toBe(401);

        const pagina = await request(server).get('/ejecucion.html');
        expect(pagina.status).toBe(200);
        expect(pagina.text).toContain(META_LLAVE);
    });
});
