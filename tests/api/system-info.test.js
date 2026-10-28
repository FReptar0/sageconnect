/**
 * GET /api/system/info y BuildInfo (fase 25, D-18, REQ-25-06).
 *
 * La ruta es pública como /api/system/tenants: la respuesta solo puede traer
 * la lista cerrada de campos y ningún valor secreto de la configuración.
 */

const { describe, test, expect, beforeAll, afterAll } = require('@jest/globals');
const express = require('express');
const request = require('supertest');
const fs = require('fs');
const os = require('os');
const path = require('path');

// ---------------------------------------------------------------------------
// Configuración simulada: cada valor secreto o interno es reconocible.
// ---------------------------------------------------------------------------
jest.mock('../../src/config', () => ({
    portal: {
        url: 'https://api-sandbox.portaldeproveedores.mx',
        tenants: [{
            id: 'tenant-id-777',
            key: 'PORTAL-KEY-SECRETO-1',
            secret: 'PORTAL-SECRET-SECRETO-2',
            database: 'COPDAT',
            externalId: 'EXTERNAL-ID-SECRETO-9',
        }],
    },
    security: { apiKey: 'API-KEY-SECRETO-4' },
    database: {
        user: 'SQL-USER-SECRETO-10',
        password: 'SQL-PASSWORD-SECRETO-3',
        server: 'SQL-SERVER-INTERNO-11',
        database: 'COPDAT',
    },
    paths: { logs: '/tmp', downloads: '/tmp', providers: '/tmp' },
    schedule: { cronExpression: '*/15 * * * *', operationDelayMs: 5000 },
    app: {
        timezone: 'America/Mexico_City',
        company: 'Empresa de Prueba SA',
        rfc: 'RFC-SECRETO-12',
    },
    mailing: {
        password: 'MAIL-PASSWORD-SECRETO-6',
        clientSecret: 'MAIL-CLIENT-SECRETO-7',
        refreshToken: 'MAIL-REFRESH-SECRETO-8',
        from: 'remitente-interno-13@example.invalid',
    },
    license: {
        apiUrl: 'https://license-interno-14.example.invalid',
        hmacSecret: 'HMAC-SECRETO-5',
        adminEmail: 'admin-interno-15@example.invalid',
    },
}));

jest.mock('../../src/services/LicenseValidator', () => ({
    isValid: () => true,
    getStatus: () => ({
        active: true,
        expiresAt: '2099-12-31T00:00:00.000Z',
        lastChecked: null,
        state: 'VALID',
        lastSuccessfulCheck: null,
    }),
}));

const SECRET_VALUES = [
    'https://api-sandbox.portaldeproveedores.mx',
    'api-sandbox.portaldeproveedores.mx',
    'tenant-id-777',
    'PORTAL-KEY-SECRETO-1',
    'PORTAL-SECRET-SECRETO-2',
    'EXTERNAL-ID-SECRETO-9',
    'SQL-USER-SECRETO-10',
    'SQL-PASSWORD-SECRETO-3',
    'SQL-SERVER-INTERNO-11',
    'API-KEY-SECRETO-4',
    'https://license-interno-14.example.invalid',
    'HMAC-SECRETO-5',
    'admin-interno-15@example.invalid',
    'MAIL-PASSWORD-SECRETO-6',
    'MAIL-CLIENT-SECRETO-7',
    'MAIL-REFRESH-SECRETO-8',
    'remitente-interno-13@example.invalid',
    'RFC-SECRETO-12',
    'portaldeproveedores',
    'https://',
];

const SHA = '0123456789abcdef0123456789abcdef01234567';

function createApp(systemRoutes) {
    const app = express();
    app.use('/api/system', systemRoutes);
    return app;
}

// ---------------------------------------------------------------------------
// Ruta
// ---------------------------------------------------------------------------
describe('GET /api/system/info', () => {
    let app;

    beforeAll(() => {
        app = createApp(require('../../src/routes/system-routes'));
    });

    test('I-01: 200, success y exactamente los siete campos permitidos', async () => {
        const res = await request(app).get('/api/system/info');
        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(Object.keys(res.body.data).sort()).toEqual(
            ['build', 'companies', 'companyName', 'host', 'portalEnv', 'timezone', 'version']
        );
    });

    test('I-02: versión, servidor, zona, empresas y nombre de la empresa', async () => {
        const res = await request(app).get('/api/system/info');
        const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'package.json'), 'utf8'));
        expect(res.body.data.version).toBe(pkg.version);
        expect(res.body.data.host).toBe(os.hostname());
        expect(res.body.data.timezone).toBe('America/Mexico_City');
        expect(res.body.data.companies).toEqual(['COPDAT']);
        expect(res.body.data.companyName).toBe('Empresa de Prueba SA');
    });

    test('I-03: URL del portal con sandbox → pruebas', async () => {
        const res = await request(app).get('/api/system/info');
        expect(res.body.data.portalEnv).toBe('pruebas');
    });

    test('I-04: URL del portal de producción → produccion', async () => {
        let isolatedApp;
        jest.isolateModules(() => {
            const isolatedConfig = require('../../src/config');
            isolatedConfig.portal.url = 'https://api.portaldeproveedores.mx';
            isolatedApp = createApp(require('../../src/routes/system-routes'));
        });
        const res = await request(isolatedApp).get('/api/system/info');
        expect(res.body.data.portalEnv).toBe('produccion');
    });

    test('I-05: la respuesta no trae ningún valor secreto ni interno', async () => {
        const res = await request(app).get('/api/system/info');
        const body = JSON.stringify(res.body);
        for (const secret of SECRET_VALUES) {
            expect(body).not.toContain(secret);
        }
    });

    test('I-06: build es null o 7 hexadecimales', async () => {
        const res = await request(app).get('/api/system/info');
        const { build } = res.body.data;
        if (build !== null) {
            expect(build).toMatch(/^[0-9a-f]{7}$/);
        }
    });

    test('I-12: /tenants y /health conservan su forma', async () => {
        const tenants = await request(app).get('/api/system/tenants');
        expect(tenants.status).toBe(200);
        expect(Object.keys(tenants.body.data)).toEqual(['tenants']);
        expect(Object.keys(tenants.body.data.tenants[0]).sort()).toEqual(['id', 'index', 'name']);

        const health = await request(app).get('/api/system/health');
        expect(health.status).toBe(200);
        expect(Object.keys(health.body).sort()).toEqual(['data', 'errors', 'meta', 'success', 'summary']);
        expect(Object.keys(health.body.data).sort()).toEqual(['status', 'timestamp', 'uptime']);
    });
});

// ---------------------------------------------------------------------------
// BuildInfo con carpetas temporales
// ---------------------------------------------------------------------------
describe('BuildInfo', () => {
    const { readBuildInfo, portalEnvFromUrl } = require('../../src/utils/BuildInfo');
    const tmpDirs = [];

    function makeRoot({ pkg = { version: '9.9.9' }, gitDir = true } = {}) {
        const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sageconnect-buildinfo-'));
        tmpDirs.push(root);
        if (pkg !== null) {
            fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify(pkg));
        }
        if (gitDir) {
            fs.mkdirSync(path.join(root, '.git', 'refs', 'heads'), { recursive: true });
        }
        return root;
    }

    afterAll(() => {
        for (const dir of tmpDirs) {
            fs.rmSync(dir, { recursive: true, force: true });
        }
    });

    test('I-07: HEAD con referencia suelta', () => {
        const root = makeRoot();
        fs.writeFileSync(path.join(root, '.git', 'HEAD'), 'ref: refs/heads/master\n');
        fs.writeFileSync(path.join(root, '.git', 'refs', 'heads', 'master'), SHA + '\n');
        expect(readBuildInfo(root)).toEqual({ version: '9.9.9', build: SHA.slice(0, 7) });
    });

    test('I-08: referencia solo en packed-refs', () => {
        const root = makeRoot();
        fs.writeFileSync(path.join(root, '.git', 'HEAD'), 'ref: refs/heads/master\n');
        fs.writeFileSync(
            path.join(root, '.git', 'packed-refs'),
            '# pack-refs with: peeled fully-peeled sorted\n'
            + 'fedcba9876543210fedcba9876543210fedcba98 refs/heads/otra\n'
            + SHA.toUpperCase() + ' refs/heads/master\n'
        );
        expect(readBuildInfo(root)).toEqual({ version: '9.9.9', build: SHA.slice(0, 7) });
    });

    test('I-09: HEAD separado', () => {
        const root = makeRoot();
        fs.writeFileSync(path.join(root, '.git', 'HEAD'), SHA + '\n');
        expect(readBuildInfo(root).build).toBe(SHA.slice(0, 7));
    });

    test('I-10: casos sin build o sin versión devuelven null y no lanzan', () => {
        // Sin .git
        const noGit = makeRoot({ gitDir: false });
        expect(readBuildInfo(noGit)).toEqual({ version: '9.9.9', build: null });

        // .git como archivo (worktree)
        const worktree = makeRoot({ gitDir: false });
        fs.writeFileSync(path.join(worktree, '.git'), 'gitdir: /otra/parte/.git/worktrees/x\n');
        expect(readBuildInfo(worktree).build).toBeNull();

        // Referencia con '..'
        const traversal = makeRoot();
        fs.writeFileSync(path.join(traversal, '.git', 'HEAD'), 'ref: refs/../../fuera\n');
        expect(readBuildInfo(traversal).build).toBeNull();

        // Sha mal formado
        const badSha = makeRoot();
        fs.writeFileSync(path.join(badSha, '.git', 'HEAD'), 'ref: refs/heads/master\n');
        fs.writeFileSync(path.join(badSha, '.git', 'refs', 'heads', 'master'), 'zzzz-no-es-un-sha\n');
        expect(readBuildInfo(badSha).build).toBeNull();

        // Sin package.json
        const noPkg = makeRoot({ pkg: null });
        fs.writeFileSync(path.join(noPkg, '.git', 'HEAD'), SHA + '\n');
        expect(readBuildInfo(noPkg)).toEqual({ version: null, build: SHA.slice(0, 7) });

        // Carpeta inexistente
        expect(() => readBuildInfo(path.join(os.tmpdir(), 'sageconnect-buildinfo-no-existe-xyz'))).not.toThrow();
        expect(readBuildInfo(undefined)).toEqual({ version: null, build: null });
    });

    test('I-11: portalEnvFromUrl', () => {
        expect(portalEnvFromUrl(undefined)).toBe('produccion');
        expect(portalEnvFromUrl('https://API-SANDBOX.example')).toBe('pruebas');
        expect(portalEnvFromUrl('https://api.example')).toBe('produccion');
    });
});
