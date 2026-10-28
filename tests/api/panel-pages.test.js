/**
 * Páginas del panel (fase 25, REQ-25-11).
 *
 * La dirección principal abre el panel de ejecución y las páginas anteriores
 * conservan su dirección. Carga el servidor real con configuración simulada;
 * requerir el módulo no abre el puerto.
 */

const { describe, test, expect, beforeAll } = require('@jest/globals');
const request = require('supertest');

jest.mock('../../src/config', () => ({
    portal: { url: 'http://test', tenants: [] },
    security: { apiKey: 'test-app-key-abc123' },
    database: { user: 'u', password: 'p', server: 's', database: 'd' },
    paths: { logs: '/tmp', downloads: '/tmp', providers: '/tmp' },
    schedule: { cronExpression: '*/15 * * * *', operationDelayMs: 5000 },
    app: {
        timezone: 'America/Mexico_City',
        importRoute: '/test',
        arg: 'a', company: 'c', rfc: 'r', regimen: 'g',
        defaultAddress: { city: 'c', country: 'c', identifier: 'i', municipality: 'm', state: 's', street: 's', zip: 'z' },
        addressIdentifiersSkip: [],
    },
    mailing: {},
    license: { apiUrl: 'http://test', hmacSecret: 'h', adminEmail: 'a@a.com' },
}));

describe('Páginas del panel', () => {
    let app;

    beforeAll(() => {
        ({ app } = require('../../src/server'));
    });

    test('P-01: / redirige al panel de ejecución', async () => {
        const res = await request(app).get('/');
        expect(res.status).toBe(302);
        expect(res.headers.location).toBe('/ejecucion.html');
    });

    test('P-02: /schedule.html sigue respondiendo como HTML', async () => {
        const res = await request(app).get('/schedule.html');
        expect(res.status).toBe(200);
        expect(res.headers['content-type']).toMatch(/text\/html/);
    });

    test('P-03: /ejecucion.html conserva su dirección', async () => {
        const res = await request(app).get('/ejecucion.html');
        expect(res.status).toBe(200);
        expect(res.headers['content-type']).toMatch(/text\/html/);
    });
});
