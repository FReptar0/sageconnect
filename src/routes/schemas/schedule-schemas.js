/**
 * Joi Validation Schemas for Schedule Endpoints
 *
 * Validates params/body for schedule endpoints. taskId is restricted to known
 * task IDs only. The force-release endpoint additionally accepts an optional
 * reason field in the request body (max 200 chars).
 *
 * Fase 25: los schemas del historial (consulta por rango y páginas, rango del
 * resumen y del CSV, y el operationId del detalle).
 */

const Joi = require('joi');

// ---------------------------------------------------------------------------
// POST /schedule/:taskId/trigger (params)
// ---------------------------------------------------------------------------
const triggerSchema = Joi.object({
    taskId: Joi.string().valid('background-cycle').required(),
});

// ---------------------------------------------------------------------------
// POST /schedule/:taskId/force-release (params) — REC-04 (D-07)
// Identical shape to triggerSchema today, kept as a separate export for
// divergence headroom (a future phase may tighten one schema independently).
// ---------------------------------------------------------------------------
const forceReleaseParamsSchema = Joi.object({
    taskId: Joi.string().valid('background-cycle').required(),
});

// ---------------------------------------------------------------------------
// POST /schedule/:taskId/force-release (body) — REC-04 (D-07)
// Body is optional (empty object accepted). When `reason` is provided, max
// 200 chars. Empty string is allowed so a future UI can send body:{reason:''}
// without 400. `stripUnknown:true` (src/middleware/validate.js) silently
// drops any extra fields, consistent with project convention.
// ---------------------------------------------------------------------------
const forceReleaseBodySchema = Joi.object({
    reason: Joi.string().max(200).allow('', null).optional(),
});

// ---------------------------------------------------------------------------
// GET /schedule/history (query) — fase 25, D-15
// Todo es opcional y SIN valores por omisión: si Joi pusiera `page` por omisión,
// una petición sin parámetros dejaría de verse vacía y perdería la forma de
// siempre (las últimas 24 h). Las fechas son ISO 8601 con zona explícita (Z o
// ±hh:mm), porque sin zona Joi las interpreta con la zona del equipo y la misma
// consulta daría otras filas en un servidor en UTC (IN-03, D-17); el panel
// siempre manda toISOString(). Si viene `from`, `to` tiene que ser posterior (el
// `then` no repite la regla de zona: Joi la evaluaría dos veces). Listas
// cerradas para origin y result, y topes para page y pageSize (T-25-27).
// ---------------------------------------------------------------------------
const fechaConZona = Joi.date().iso().custom((value, helpers) => (
    /(?:Z|[+-]\d{2}:?\d{2})$/.test(String(helpers.original)) ? value : helpers.error('any.invalid')
)).messages({ 'any.invalid': '{{#label}} must include a timezone (Z or +hh:mm)' });

const historyQuerySchema = Joi.object({
    from: fechaConZona,
    to: fechaConZona.when('from', {
        is: Joi.exist(),
        then: Joi.date().greater(Joi.ref('from')),
    }),
    origin: Joi.string().valid('manual', 'cron'),
    result: Joi.string().valid('ok', 'error'),
    page: Joi.number().integer().min(1).max(1000),
    pageSize: Joi.number().integer().min(1).max(50),
});

// ---------------------------------------------------------------------------
// GET /schedule/history/summary y /schedule/history/export (query) — fase 25, D-16
// El rango es obligatorio (`to` posterior a `from`), con las mismas fechas ISO
// 8601 con zona explícita que la consulta (sin zona, Joi las interpreta con la
// zona del equipo; IN-03, D-17; el panel siempre manda toISOString()); origin y
// result son opcionales con las mismas listas. El resumen solo usa el rango.
// ---------------------------------------------------------------------------
const historyRangeSchema = Joi.object({
    from: fechaConZona.required(),
    to: fechaConZona.greater(Joi.ref('from')).required(),
    origin: Joi.string().valid('manual', 'cron'),
    result: Joi.string().valid('ok', 'error'),
});

// ---------------------------------------------------------------------------
// GET /schedule/history/:operationId (params) — fase 25, D-16
// Acepta los UUID de crypto.randomUUID() y los ids de prueba ('op-1', 'cron-B').
// El id solo se compara contra los registros en memoria (T-25-28).
// ---------------------------------------------------------------------------
const historyDetailParamsSchema = Joi.object({
    operationId: Joi.string().pattern(/^[A-Za-z0-9-]{1,64}$/).required(),
});

module.exports = {
    triggerSchema,
    forceReleaseParamsSchema,
    forceReleaseBodySchema,
    historyQuerySchema,
    historyRangeSchema,
    historyDetailParamsSchema,
};
