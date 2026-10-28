/**
 * Archivos del panel y cascarón de /ejecucion.html (fase 25, plan 25-09).
 *
 * K-01 y K-02: la librería y cada archivo de public/js/panel/ salen por el
 * montaje /js con su MIME; helmet manda nosniff, así que un MIME equivocado
 * hace que el navegador bloquee el archivo. K-03 a K-05: el cascarón carga la
 * librería por import map, conserva el </head> literal donde el servidor
 * inyecta la llave y no pide nada a otro dominio (D-01, D-03).
 */

const { describe, test, expect, beforeAll } = require('@jest/globals');
const fs = require('fs');
const path = require('path');
const request = require('supertest');

const LLAVE = 'test-app-key-abc123';
const PANEL = path.join(__dirname, '../../public/js/panel');
const CASCARON = path.join(__dirname, '../../public/ejecucion.html');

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

describe('Archivos del panel y cascarón', () => {
    let app;

    beforeAll(() => {
        ({ app } = require('../../src/server'));
    });

    test.each(['preact', 'hooks', 'htm'])('K-01: /js/vendor/%s.module.js sale como JavaScript', async (nombre) => {
        const res = await request(app).get(`/js/vendor/${nombre}.module.js`);
        expect(res.status).toBe(200);
        expect(res.headers['content-type']).toMatch(/javascript/);
    });

    test('K-02: cada archivo de public/js/panel/ sale con su MIME', async () => {
        // Los ocultos (.DS_Store) quedan fuera: express.static no los sirve.
        const nombres = fs.readdirSync(PANEL).filter((n) => !n.startsWith('.'));
        expect(nombres).toEqual(expect.arrayContaining(['panel.css', 'vista.js', 'iconos.js', 'api.js']));
        for (const nombre of nombres) {
            const res = await request(app).get('/js/panel/' + nombre);
            const tipo = nombre.endsWith('.css') ? /text\/css/ : /javascript/;
            expect({ nombre, status: res.status, tipo: res.headers['content-type'] })
                .toEqual({ nombre, status: 200, tipo: expect.stringMatching(tipo) });
        }
    });

    test('K-03: /ejecucion.html es el cascarón con import map y la llave inyectada', async () => {
        const res = await request(app).get('/ejecucion.html');
        expect(res.status).toBe(200);
        const html = res.text;
        const esperados = [
            '<html lang="es">',
            '<script type="importmap">',
            '/js/panel/panel.css',
            '/js/panel/app.js',
            'Cargando el panel…',
            'Este panel necesita JavaScript activado en el navegador.',
            `<meta name="x-app-key" content="${LLAVE}">`,
        ];
        for (const texto of esperados) {
            expect(html).toContain(texto);
        }
        const mapa = html.match(/<script type="importmap">([\s\S]*?)<\/script>/);
        expect(mapa).not.toBeNull();
        expect(JSON.parse(mapa[1]).imports).toEqual({
            preact: '/js/vendor/preact.module.js',
            'preact/hooks': '/js/vendor/hooks.module.js',
            htm: '/js/vendor/htm.module.js',
        });
        // El import map tiene que ir antes del primer módulo, y la llave dentro de head.
        expect(html.indexOf('<script type="importmap">')).toBeLessThan(html.indexOf('<script type="module"'));
        expect(html.indexOf('<meta name="x-app-key"')).toBeLessThan(html.indexOf('</head>'));
    });

    test('K-04: el HTML servido no carga Bootstrap, Font Awesome, shared.js ni otros dominios', async () => {
        const res = await request(app).get('/ejecucion.html');
        const html = res.text.toLowerCase();
        const prohibidos = ['bootstrap', 'font-awesome', 'fontawesome', 'shared.js', 'http://', 'https://', 'innerhtml'];
        for (const prohibido of prohibidos) {
            expect({ prohibido, aparece: html.includes(prohibido) }).toEqual({ prohibido, aparece: false });
        }
    });

    test('K-05: el cascarón en disco tiene exactamente un </head> literal', () => {
        const html = fs.readFileSync(CASCARON, 'utf8');
        expect(html.split('</head>').length - 1).toBe(1);
    });
});
