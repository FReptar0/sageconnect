const express = require('express');
const os = require('os');
const path = require('path');
const router = express.Router();
const config = require('../config');
const { successResult } = require('../utils/ResultEnvelope');
const licenseValidator = require('../services/LicenseValidator');
const { readBuildInfo, portalEnvFromUrl } = require('../utils/BuildInfo');

// Versión y build se leen una sola vez al cargar el módulo (D-18). La raíz del
// servicio sale de la ubicación de este archivo, no del directorio de trabajo.
const BUILD_INFO = Object.freeze(readBuildInfo(path.resolve(__dirname, '..', '..')));

/**
 * GET /health
 * Returns service health status for monitoring and load balancer checks.
 */
router.get('/health', (req, res) => {
    res.json({
        success: true,
        data: {
            status: 'ok',
            uptime: process.uptime(),
            timestamp: new Date().toISOString(),
        },
        errors: [],
        summary: 'Service healthy',
        meta: {},
    });
});

/**
 * GET /tenants
 * Returns the list of configured tenants (index, name, id).
 * No API key required -- tenant names are not secrets.
 */
router.get('/tenants', (_req, res) => {
    const tenants = config.portal.tenants.map((t, i) => ({
        index: i,
        name: t.database || `Tenant ${i}`,
        id: t.id,
    }));
    res.json(successResult({ tenants }, 'Tenant list'));
});

/**
 * GET /license
 * Returns the current license validation state for UI consumption.
 * Always accessible -- no API key or license middleware required.
 * Includes hmacConfigured boolean for diagnostics (presence, not value).
 */
router.get('/license', (_req, res) => {
    const status = licenseValidator.getStatus();
    res.json(successResult({
        ...status,
        hmacConfigured: Boolean(config.license && config.license.hmacSecret),
    }, 'License status'));
});

/**
 * GET /info
 * Datos del pie del panel: versión, build, servidor, entorno del portal,
 * empresas, nombre de la empresa y zona horaria.
 * Sin llave ni licencia, como /tenants; solo datos no secretos. Lista cerrada
 * de campos: nunca la URL del portal, llaves, secretos ni el id de empresa.
 */
router.get('/info', (_req, res) => {
    const tenants = (config.portal && Array.isArray(config.portal.tenants)) ? config.portal.tenants : [];
    res.json(successResult({
        version: BUILD_INFO.version,
        build: BUILD_INFO.build,
        host: os.hostname(),
        portalEnv: portalEnvFromUrl(config.portal && config.portal.url),
        companies: tenants.map((t) => t.database).filter(Boolean),
        companyName: (config.app && config.app.company) || null,
        timezone: (config.app && config.app.timezone) || null,
    }, 'Service info'));
});

module.exports = router;
