const { describe, test, expect } = require('@jest/globals');

/**
 * Pruebas de src/utils/HistoryQuery.js (fase 25, plan 25-01).
 *
 * Módulo puro: sin config ni mocks. Q-05..Q-13 usan el conjunto fijo de 25
 * registros de tests/helpers/historial-fixture.js; los esperados van escritos a mano.
 */
const HQ = require('../../src/utils/HistoryQuery');
const {
    AHORA_FIJO,
    TENANTS,
    RANGOS,
    FILTROS_CONSULTA,
    ESPERADOS,
    crearRegistros,
} = require('../helpers/historial-fixture');

const T1 = [{ id: 'T1', database: 'COPDAT' }];

function ids(lista) {
    return lista.map((r) => r.operationId);
}

function consulta(opts) {
    return HQ.queryHistory(crearRegistros(), opts, AHORA_FIJO, TENANTS);
}

function registroReq2() {
    return {
        taskId: 'forResponse',
        operationId: 'op-req2',
        startedAt: '2026-10-27T17:00:00.000Z',
        finishedAt: '2026-10-27T17:01:00.000Z',
        success: false,
        errors: ['downloadCFDI (COPDAT): timeout of 30000ms exceeded'],
        summary: 'Background cycle failed',
        source: 'cron',
        steps: [
            { step: 'buildProviders', tenant: 'T1', startedAt: '2026-10-27T17:00:00.000Z', finishedAt: '2026-10-27T17:00:10.000Z', error: null },
            { step: 'downloadCFDI', tenant: 'T1', startedAt: '2026-10-27T17:00:10.000Z', finishedAt: '2026-10-27T17:00:40.000Z', error: 'timeout of 30000ms exceeded' },
            { step: 'startChildProcess', tenant: null, startedAt: '2026-10-27T17:00:40.000Z', finishedAt: '2026-10-27T17:01:00.000Z', error: null },
        ],
    };
}

describe('HistoryQuery — registro compacto', () => {
    test('Q-01: REQ-2, Facturas falla y el importador corre → 2 de 8, paso, empresa y motivo', () => {
        const c = HQ.toCompactRecord(registroReq2(), T1);
        expect(c.stepsOk).toBe(2);
        expect(c.stepsTotal).toBe(8);
        expect(c.failedStep).toBe('downloadCFDI');
        expect(c.failedCompany).toBe('COPDAT');
        expect(c.failedReason).toBe('timeout of 30000ms exceeded');
        expect(c.success).toBe(false);
        expect(c.source).toBe('cron');
        expect(c.hasSteps).toBe(true);
        expect(c.durationMs).toBe(60000);
        expect(c).not.toHaveProperty('steps');
        expect(JSON.stringify(c)).not.toContain('"tenant"');
    });

    test('Q-02: registro viejo sin pasos ni origen → conteos null y motivo del primer error', () => {
        const c = HQ.toCompactRecord({
            taskId: 'forResponse',
            operationId: 'op-viejo',
            startedAt: '2026-10-27T10:00:00.000Z',
            finishedAt: '2026-10-27T10:00:01.000Z',
            success: false,
            errors: ['Licencia inactiva'],
            summary: 'Ciclo omitido: licencia inactiva',
        }, T1);
        expect(c.stepsOk).toBeNull();
        expect(c.stepsTotal).toBeNull();
        expect(c.hasSteps).toBe(false);
        expect(c).not.toHaveProperty('source');
        expect(c.failedStep).toBeNull();
        expect(c.failedCompany).toBeNull();
        expect(c.failedReason).toBe('Licencia inactiva');
    });

    test('Q-03: tiempo agotado → paso atorado, su empresa y el primer error', () => {
        const c = HQ.toCompactRecord({
            taskId: 'forResponse',
            operationId: 'op-timeout',
            startedAt: '2026-10-27T10:00:00.000Z',
            finishedAt: '2026-10-27T10:14:00.000Z',
            success: false,
            errors: ['Timeout'],
            summary: 'Timeout — lock forzosamente liberado después de 14m',
            stuckOnStep: 'checkPayments',
            stuckOnTenant: 'T1',
            steps: [
                { step: 'buildProviders', tenant: 'T1', startedAt: '2026-10-27T10:00:00.000Z', finishedAt: '2026-10-27T10:00:10.000Z', error: null },
                { step: 'downloadCFDI', tenant: 'T1', startedAt: '2026-10-27T10:00:10.000Z', finishedAt: '2026-10-27T10:01:00.000Z', error: null },
                { step: 'checkPayments', tenant: 'T1', startedAt: '2026-10-27T10:01:00.000Z', finishedAt: null, error: null },
            ],
        }, T1);
        expect(c.failedStep).toBe('checkPayments');
        expect(c.failedCompany).toBe('COPDAT');
        expect(c.failedReason).toBe('Timeout');
        expect(c.stepsOk).toBe(2);
        expect(c.stepsTotal).toBe(8);
        expect(c).not.toHaveProperty('stuckOnTenant');
        expect(c).not.toHaveProperty('stuckOnStep');
    });

    test('Q-03b: sin paso con error ni stuckOnStep → el último paso abierto', () => {
        const c = HQ.toCompactRecord({
            operationId: 'op-abierto',
            startedAt: '2026-10-27T10:00:00.000Z',
            finishedAt: '2026-10-27T10:05:00.000Z',
            success: false,
            errors: ['ManualForceRelease'],
            steps: [
                { step: 'buildProviders', tenant: 'T1', startedAt: '2026-10-27T10:00:00.000Z', finishedAt: null, error: null },
                { step: 'downloadCFDI', tenant: 'T1', startedAt: '2026-10-27T10:00:10.000Z', finishedAt: null, error: null },
            ],
        }, T1);
        expect(c.failedStep).toBe('downloadCFDI');
        expect(c.failedCompany).toBe('COPDAT');
        expect(c.failedReason).toBe('ManualForceRelease');
    });

    test('Q-03c: correcto → sin paso, empresa ni motivo', () => {
        const c = HQ.toCompactRecord(crearRegistros().find((r) => r.operationId === 'h12'), TENANTS);
        expect(c.success).toBe(true);
        expect(c.stepsOk).toBe(8);
        expect(c.stepsTotal).toBe(8);
        expect(c.failedStep).toBeNull();
        expect(c.failedCompany).toBeNull();
        expect(c.failedReason).toBeNull();
    });

    test('Q-04: total de pasos con 2 empresas, sin empresas configuradas y sin empresas en ningún lado', () => {
        const dos = [{ id: 'T1', database: 'COPDAT' }, { id: 'T2', database: 'OTRADB' }];
        expect(HQ.stepsTotalFor([], dos)).toBe(15);
        expect(HQ.toCompactRecord(registroReq2(), dos).stepsTotal).toBe(15);
        const pasosDos = [
            { step: 'buildProviders', tenant: 'T1', finishedAt: 'x', error: null },
            { step: 'buildProviders', tenant: 'T2', finishedAt: 'x', error: null },
            { step: 'downloadCFDI', tenant: 'T2', finishedAt: 'x', error: null },
            { step: 'startChildProcess', tenant: null, finishedAt: 'x', error: null },
        ];
        expect(HQ.stepsTotalFor(pasosDos, [])).toBe(15);
        expect(HQ.stepsTotalFor(pasosDos, undefined)).toBe(15);
        expect(HQ.stepsTotalFor(registroReq2().steps, [])).toBe(8);
        expect(HQ.stepsTotalFor([{ step: 'startChildProcess', tenant: null }], [])).toBe(8);
        expect(HQ.stepsTotalFor([], [])).toBe(8);
    });
});

describe('HistoryQuery — filtros y páginas con el conjunto fijo', () => {
    test('Q-05: hoy — todas (2 páginas), botón, automáticas y con error', () => {
        const p1 = consulta({ ...RANGOS.hoy });
        expect(p1.total).toBe(12);
        expect(p1.page).toBe(1);
        expect(p1.pageSize).toBe(10);
        expect(ids(p1.executions)).toEqual(['h12', 'h11', 'h10', 'h09', 'h08', 'h07', 'h06', 'h05', 'h04', 'h03']);
        expect(ids(consulta({ ...RANGOS.hoy, page: 2 }).executions)).toEqual(['h02', 'h01']);
        const man = consulta({ ...RANGOS.hoy, origin: 'manual' });
        expect(man.total).toBe(4);
        expect(ids(man.executions)).toEqual(['h12', 'h11', 'h10', 'h09']);
        const cron = consulta({ ...RANGOS.hoy, origin: 'cron' });
        expect(cron.total).toBe(8);
        expect(ids(cron.executions)).toEqual(['h08', 'h07', 'h06', 'h05', 'h04', 'h03', 'h02', 'h01']);
        const err = consulta({ ...RANGOS.hoy, result: 'error' });
        expect(err.total).toBe(2);
        expect(ids(err.executions)).toEqual(['h10', 'h03']);
    });

    test('Q-06: ayer — todas, botón, automáticas (y04 sin origen no entra) y con error', () => {
        const todas = consulta({ ...RANGOS.ayer });
        expect(todas.total).toBe(8);
        expect(ids(todas.executions)).toEqual(['y08', 'y07', 'y06', 'y05', 'y04', 'y03', 'y02', 'y01']);
        expect(ids(consulta({ ...RANGOS.ayer, origin: 'manual' }).executions)).toEqual(['y08', 'y07', 'y06']);
        expect(ids(consulta({ ...RANGOS.ayer, origin: 'cron' }).executions)).toEqual(['y05', 'y03', 'y02', 'y01']);
        expect(ids(consulta({ ...RANGOS.ayer, result: 'error' }).executions)).toEqual(['y07', 'y02']);
    });

    test('Q-07: 7 días — todas en páginas de 10, 10 y 4', () => {
        const p1 = consulta({ ...RANGOS.semana, page: 1 });
        const p2 = consulta({ ...RANGOS.semana, page: 2 });
        const p3 = consulta({ ...RANGOS.semana, page: 3 });
        expect(p1.total).toBe(24);
        expect(p2.total).toBe(24);
        expect(p3.total).toBe(24);
        expect(ids(p1.executions)).toEqual(['h12', 'h11', 'h10', 'h09', 'h08', 'h07', 'h06', 'h05', 'h04', 'h03']);
        expect(ids(p2.executions)).toEqual(['h02', 'h01', 'y08', 'y07', 'y06', 'y05', 'y04', 'y03', 'y02', 'y01']);
        expect(ids(p3.executions)).toEqual(['w04', 'w03', 'w02', 'w01']);
    });

    test('Q-08: 7 días — botón 8, automáticas 15, con error 5; página fuera de rango vacía con total', () => {
        const man = consulta({ ...RANGOS.semana, origin: 'manual' });
        expect(man.total).toBe(8);
        expect(ids(man.executions)).toEqual(['h12', 'h11', 'h10', 'h09', 'y08', 'y07', 'y06', 'w02']);
        const cron = consulta({ ...RANGOS.semana, origin: 'cron' });
        expect(cron.total).toBe(15);
        expect(ids(cron.executions)).toEqual(['h08', 'h07', 'h06', 'h05', 'h04', 'h03', 'h02', 'h01', 'y05', 'y03']);
        expect(ids(consulta({ ...RANGOS.semana, origin: 'cron', page: 2 }).executions)).toEqual(['y02', 'y01', 'w04', 'w03', 'w01']);
        const err = consulta({ ...RANGOS.semana, result: 'error' });
        expect(err.total).toBe(5);
        expect(ids(err.executions)).toEqual(['h10', 'h03', 'y07', 'y02', 'w03']);
        const fuera = consulta({ ...RANGOS.semana, page: 4 });
        expect(fuera.executions).toEqual([]);
        expect(fuera.total).toBe(24);
        expect(fuera.page).toBe(4);
    });

    test('Q-09: orden por inicio descendente y, a igual inicio, por fin descendente; los compactos no traen pasos', () => {
        const base = { taskId: 'x', success: true, errors: [], startedAt: '2026-10-27T10:00:00.000Z' };
        const lista = [
            { ...base, operationId: 'a', finishedAt: '2026-10-27T10:01:00.000Z' },
            { ...base, operationId: 'b', finishedAt: '2026-10-27T10:05:00.000Z' },
            { ...base, operationId: 'c', startedAt: '2026-10-27T11:00:00.000Z', finishedAt: '2026-10-27T11:01:00.000Z' },
            null,
            'basura',
            { ...base, operationId: 'sin-inicio', startedAt: 'no es fecha' },
        ];
        expect(ids(HQ.filterHistory(lista, {}, AHORA_FIJO))).toEqual(['c', 'b', 'a']);
        for (const e of consulta({ ...RANGOS.semana }).executions) {
            expect(e).not.toHaveProperty('steps');
            expect(e).toHaveProperty('stepsOk');
            expect(e).toHaveProperty('stepsTotal');
        }
    });

    test('Q-10: ESPERADOS del conjunto fijo coincide con cada día × filtro × página', () => {
        for (const dia of ['hoy', 'ayer', 'semana']) {
            for (const filtro of ['todas', 'manual', 'cron', 'error']) {
                const esperado = ESPERADOS[dia][filtro];
                esperado.paginas.forEach((pagina, k) => {
                    const r = consulta({ ...RANGOS[dia], ...FILTROS_CONSULTA[filtro], page: k + 1 });
                    expect(r.total).toBe(esperado.total);
                    expect(ids(r.executions)).toEqual(pagina);
                });
            }
        }
    });

    test('Q-11: pageSize se acota a 50, por omisión 10; page por omisión 1', () => {
        const grande = consulta({ ...RANGOS.semana, pageSize: 80 });
        expect(grande.pageSize).toBe(50);
        expect(grande.executions).toHaveLength(24);
        const omision = consulta({ ...RANGOS.semana });
        expect(omision.pageSize).toBe(10);
        expect(omision.page).toBe(1);
        expect(consulta({ ...RANGOS.semana, page: 0, pageSize: 0 })).toMatchObject({ page: 1, pageSize: 10 });
        expect(consulta({ ...RANGOS.semana, page: '2', pageSize: '5' })).toMatchObject({ page: 2, pageSize: 5 });
    });

    test('Q-12: piso de 7 días — o01 nunca aparece aunque from sea anterior', () => {
        const r = consulta({ from: '2026-10-01T00:00:00.000Z', to: RANGOS.semana.to, pageSize: 50 });
        expect(r.total).toBe(24);
        expect(ids(r.executions)).not.toContain('o01');
        expect(ids(consulta({ pageSize: 50 }).executions)).not.toContain('o01');
        expect(HQ.RETENTION_MS).toBe(7 * 24 * 60 * 60 * 1000);
    });
});

describe('HistoryQuery — resumen y búsqueda', () => {
    test('Q-13: REQ-9, resumen de hoy en hora de México', () => {
        const s = HQ.summarizeHistory(crearRegistros(), { ...RANGOS.hoy }, AHORA_FIJO, TENANTS);
        expect(s.total).toBe(12);
        expect(s.ok).toBe(10);
        expect(s.error).toBe(2);
        expect(s.avgDurationMs).toBe(65000);
        expect(s.lastOk.operationId).toBe('h12');
        expect(s.lastError.operationId).toBe('h10');
        expect(s.latest.operationId).toBe('h12');
        expect(s.lastError.failedCompany).toBe('COPDAT');
        expect(s.lastError).not.toHaveProperty('steps');
        const ayer = HQ.filterHistory(crearRegistros(), { ...RANGOS.ayer }, AHORA_FIJO);
        expect(ids(ayer)).toContain('y08');
        const hoy = HQ.filterHistory(crearRegistros(), { ...RANGOS.hoy }, AHORA_FIJO);
        expect(ids(hoy)).not.toContain('y08');
    });

    test('Q-13b: resumen sin registros', () => {
        expect(HQ.summarizeHistory([], { ...RANGOS.hoy }, AHORA_FIJO, TENANTS)).toEqual({
            total: 0, ok: 0, error: 0, avgDurationMs: null, lastOk: null, lastError: null, latest: null,
        });
    });

    test('Q-14: búsqueda por operationId — tiempo agotado y final, el más reciente primero, con pasos', () => {
        const pasoAbierto = { step: 'checkPayments', tenant: 'T1', startedAt: '2026-10-27T10:01:00.000Z', finishedAt: null, error: null };
        const corte = {
            operationId: 'op-rep', startedAt: '2026-10-27T10:00:00.000Z', finishedAt: '2026-10-27T10:14:00.000Z',
            success: false, errors: ['Timeout'], stuckOnStep: 'checkPayments', stuckOnTenant: 'T1', steps: [pasoAbierto],
        };
        const final = {
            operationId: 'op-rep', startedAt: '2026-10-27T10:00:00.000Z', finishedAt: '2026-10-27T10:20:00.000Z',
            success: true, errors: [], steps: [{ ...pasoAbierto, finishedAt: '2026-10-27T10:19:00.000Z' }],
        };
        const otro = { operationId: 'op-otro', startedAt: '2026-10-27T11:00:00.000Z', finishedAt: '2026-10-27T11:01:00.000Z', success: true };
        const r = HQ.findHistoryRecords([corte, otro, final], 'op-rep');
        expect(r).toHaveLength(2);
        expect(r[0].finishedAt).toBe('2026-10-27T10:20:00.000Z');
        expect(r[1].finishedAt).toBe('2026-10-27T10:14:00.000Z');
        expect(r[0].steps).toHaveLength(1);
        expect(r[1].stuckOnStep).toBe('checkPayments');
        r[1].steps[0].error = 'mutado';
        expect(pasoAbierto.error).toBeNull();
        expect(r[1]).not.toBe(corte);
        expect(HQ.findHistoryRecords([corte, final], 'desconocido')).toEqual([]);
        expect(HQ.findHistoryRecords(null, 'op-rep')).toEqual([]);
    });
});

describe('HistoryQuery — ids de empresa y textos de error', () => {
    test('Q-21: replaceTenantIds sustituye el id como token completo y nada más', () => {
        expect(HQ.replaceTenantIds('Step timeout after 5m — step=downloadCFDI tenant=tnt-portal-7f3a', TENANTS))
            .toBe('Step timeout after 5m — step=downloadCFDI tenant=COPDAT');
        expect(HQ.replaceTenantIds('xtnt-portal-7f3a', TENANTS)).toBe('xtnt-portal-7f3a');
        expect(HQ.replaceTenantIds('tnt-portal-7f3a9', TENANTS)).toBe('tnt-portal-7f3a9');
        expect(HQ.replaceTenantIds('tnt-portal-7f3a-b', TENANTS)).toBe('tnt-portal-7f3a-b');
        expect(HQ.replaceTenantIds('inicio 2026-10-27T10:00:00Z', T1)).toBe('inicio 2026-10-27T10:00:00Z');
        expect(HQ.replaceTenantIds('tenant=T1.', T1)).toBe('tenant=COPDAT.');
        expect(HQ.replaceTenantIds(null, TENANTS)).toBeNull();
        expect(HQ.replaceTenantIds(5, TENANTS)).toBe(5);
        expect(HQ.replaceTenantIds('tenant=T1', 'no-arreglo')).toBe('tenant=T1');
        expect(HQ.replaceTenantIds('tenant=T1', [{ id: 'T1' }])).toBe('tenant=empresa 1');
        expect(HQ.replaceTenantIds('tenant=T1', [{ id: 'T1', database: '' }])).toBe('tenant=empresa 1');
        expect(HQ.replaceTenantIds('a.b T1', [{ id: 'a.b', database: 'X$&' }, { id: 'T1', database: 'COPDAT' }]))
            .toBe('X$& COPDAT');
    });

    test('Q-22: stepErrorText arma «paso (base): mensaje» sin ids', () => {
        expect(HQ.stepErrorText('downloadCFDI', 'timeout of 30000ms exceeded', 'tnt-portal-7f3a', TENANTS))
            .toBe('downloadCFDI (COPDAT): timeout of 30000ms exceeded');
        expect(HQ.stepErrorText('startChildProcess', 'Child process failed with code 1', null, TENANTS))
            .toBe('startChildProcess: Child process failed with code 1');
        expect(HQ.stepErrorText('downloadCFDI', 'timeout of 30000ms exceeded', 'zzz', TENANTS))
            .toBe('downloadCFDI: timeout of 30000ms exceeded');
        expect(HQ.stepErrorText('downloadCFDI', 'Step timeout after 5m — step=downloadCFDI tenant=tnt-portal-7f3a', 'tnt-portal-7f3a', TENANTS))
            .toBe('downloadCFDI (COPDAT): Step timeout after 5m — step=downloadCFDI tenant=COPDAT');
        expect(HQ.companyOf('tnt-portal-7f3a', TENANTS)).toBe('COPDAT');
        expect(HQ.companyOf('zzz', TENANTS)).toBeNull();
        expect(HQ.companyOf('T1', null)).toBeNull();
    });

    // 25-15 (IN-02): una empresa configurada con database vacía nunca deja su id en un
    // texto; aparece como «empresa N», su posición en la configuración.
    test('Q-23 (IN-02): una empresa sin base aparece como «empresa N» en textos, compacto y CSV', () => {
        const T = [{ id: 'tnt-a', database: 'COPDAT' }, { id: 'tnt-b', database: '' }];
        const sentinel = 'Step timeout after 5m — step=downloadCFDI tenant=tnt-b';
        expect(HQ.replaceTenantIds(sentinel, T)).toBe('Step timeout after 5m — step=downloadCFDI tenant=empresa 2');
        expect(HQ.replaceTenantIds('tnt-a y tnt-b', T)).toBe('COPDAT y empresa 2');
        expect(HQ.stepErrorText('downloadCFDI', sentinel, 'tnt-b', T))
            .toBe('downloadCFDI: Step timeout after 5m — step=downloadCFDI tenant=empresa 2');
        expect(HQ.companyOf('tnt-b', T)).toBeNull();

        // Registro fallido cuyo paso es de tnt-b, con los textos crudos.
        const inicio = AHORA_FIJO - 2 * 60 * 60 * 1000;
        const rec = {
            taskId: 'background-cycle',
            operationId: 'op-q23',
            startedAt: new Date(inicio).toISOString(),
            finishedAt: new Date(inicio + 60000).toISOString(),
            success: false,
            errors: [`downloadCFDI: ${sentinel}`],
            summary: 'Background cycle failed',
            source: 'cron',
            steps: [{
                step: 'downloadCFDI',
                tenant: 'tnt-b',
                startedAt: new Date(inicio).toISOString(),
                finishedAt: new Date(inicio + 60000).toISOString(),
                error: sentinel,
            }],
        };
        const compacto = HQ.toCompactRecord(rec, T);
        expect(JSON.stringify(compacto)).not.toContain('tnt-b');
        expect(compacto.failedReason).toBe('Step timeout after 5m — step=downloadCFDI tenant=empresa 2');
        expect(compacto.failedCompany).toBeNull();
        const csv = HQ.historyToCsv([rec], {}, AHORA_FIJO, T);
        expect(csv).not.toContain('tnt-b');
        expect(csv).toContain('tenant=empresa 2');
    });

    test('Q-24 (IN-02): el registro compacto devuelve summary sin ids', () => {
        const c = HQ.toCompactRecord({ ...registroReq2(), summary: 'Failed after 1ms: x tenant=T1' }, T1);
        expect(c.summary).toBe('Failed after 1ms: x tenant=COPDAT');
        expect(HQ.toCompactRecord({ ...registroReq2(), summary: undefined }, T1).summary).toBeUndefined();
    });
});

describe('HistoryQuery — formatos y CSV', () => {
    const CRLF = '\r\n';
    const ENCABEZADO = 'Inicio,Fin,Origen,Duración,Duración (s),Pasos correctos,Pasos totales,Resultado,Paso con error,Empresa,Motivo,Operación';

    function lineas(csv) {
        return csv.slice(1).split(CRLF);
    }

    test('Q-15: fecha y hora de México con formatToParts, sin coma y nunca 24', () => {
        expect(HQ.formatMexicoDateTime('2026-10-27T05:30:00Z')).toBe('26/10/2026 23:30:00');
        expect(HQ.formatMexicoDateTime('2026-10-27T06:00:00Z')).toBe('27/10/2026 00:00:00');
        expect(HQ.formatMexicoDateTime(Date.parse('2026-10-27T18:00:00Z'))).toBe('27/10/2026 12:00:00');
        expect(HQ.formatMexicoDateTime(new Date('2026-10-27T18:00:00Z'))).toBe('27/10/2026 12:00:00');
        expect(HQ.formatMexicoDateTime('no es fecha')).toBe('');
        expect(HQ.formatMexicoDateTime(null)).toBe('');
        expect(HQ.mexicoDateKey('2026-10-27T06:00:00Z')).toBe('2026-10-27');
        expect(HQ.mexicoDateKey('2026-10-27T05:59:59.999Z')).toBe('2026-10-26');
        expect(HQ.mexicoDateKey(undefined)).toBeNull();
    });

    test('Q-16: duración con la regla de la UI', () => {
        expect(HQ.formatDuration(3000)).toBe('3 s');
        expect(HQ.formatDuration(41000)).toBe('41 s');
        expect(HQ.formatDuration(62000)).toBe('1 min 02 s');
        expect(HQ.formatDuration(300000)).toBe('5 min 00 s');
        expect(HQ.formatDuration(3900000)).toBe('1 h 05 min');
        expect(HQ.formatDuration(0)).toBe('0 s');
        expect(HQ.formatDuration(-5)).toBe('—');
        expect(HQ.formatDuration(NaN)).toBe('—');
        expect(HQ.formatDuration(null)).toBe('—');
    });

    test('Q-17: CSV de hoy con error — BOM, CRLF, encabezado y 2 filas en hora de México', () => {
        const csv = HQ.historyToCsv(crearRegistros(), { ...RANGOS.hoy, result: 'error' }, AHORA_FIJO, TENANTS);
        expect(csv.charCodeAt(0)).toBe(0xFEFF);
        expect(csv.endsWith(CRLF)).toBe(true);
        const l = lineas(csv);
        expect(l).toHaveLength(4);
        expect(l[3]).toBe('');
        expect(l[0]).toBe(ENCABEZADO);
        expect(l[1]).toBe('27/10/2026 09:15:00,27/10/2026 09:16:40,Botón,1 min 40 s,100,2,8,Con error,Facturas,COPDAT,downloadCFDI (COPDAT): timeout of 30000ms exceeded,h10');
        expect(l[2]).toBe('27/10/2026 02:15:00,27/10/2026 02:15:30,Automática,30 s,30,2,8,Con error,Facturas,COPDAT,downloadCFDI (COPDAT): timeout of 30000ms exceeded,h03');
        expect(csv.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
    });

    test('Q-18: CSV de 7 días — 24 filas, registro viejo sin origen ni pasos, guarda contra fórmulas y comas', () => {
        const csv = HQ.historyToCsv(crearRegistros(), { ...RANGOS.semana }, AHORA_FIJO, TENANTS);
        const l = lineas(csv);
        expect(l).toHaveLength(1 + 24 + 1);
        const y04 = l.find((x) => x.endsWith(',y04'));
        expect(y04).toBe('26/10/2026 06:30:00,26/10/2026 06:30:50,—,50 s,50,,,Correcta,,,,y04');

        const raro = {
            operationId: 'op-raro', startedAt: '2026-10-27T17:00:00.000Z', finishedAt: '2026-10-27T17:00:05.000Z',
            success: false, errors: ['=HYPERLINK("x")', 'b'], source: 'manual',
        };
        const coma = { ...raro, operationId: 'op-coma', startedAt: '2026-10-27T16:00:00.000Z', errors: ['falló, otra vez'] };
        const l2 = lineas(HQ.historyToCsv([raro, coma], {}, AHORA_FIJO, TENANTS));
        expect(l2[1]).toBe('27/10/2026 11:00:00,27/10/2026 11:00:05,Botón,5 s,5,,,Con error,,,"\'=HYPERLINK(""x"") | b",op-raro');
        expect(l2[2]).toContain(',"falló, otra vez",op-coma');
    });

    test('Q-19: nombre del archivo con fechas de México y lista cerrada de filtros', () => {
        expect(HQ.csvFileName({ ...RANGOS.hoy })).toBe('historial-ejecuciones_2026-10-27_todas.csv');
        expect(HQ.csvFileName({ ...RANGOS.hoy, origin: 'manual' })).toBe('historial-ejecuciones_2026-10-27_boton.csv');
        expect(HQ.csvFileName({ ...RANGOS.hoy, origin: 'cron' })).toBe('historial-ejecuciones_2026-10-27_automaticas.csv');
        expect(HQ.csvFileName({ ...RANGOS.hoy, result: 'error' })).toBe('historial-ejecuciones_2026-10-27_con-error.csv');
        expect(HQ.csvFileName({ ...RANGOS.hoy, origin: 'manual', result: 'error' })).toBe('historial-ejecuciones_2026-10-27_con-error.csv');
        expect(HQ.csvFileName({ ...RANGOS.ayer })).toBe('historial-ejecuciones_2026-10-26_todas.csv');
        expect(HQ.csvFileName({ ...RANGOS.semana })).toBe('historial-ejecuciones_2026-10-21_a_2026-10-27_todas.csv');
        expect(HQ.csvFileName({ from: new Date(RANGOS.hoy.from), to: new Date(RANGOS.hoy.to), origin: '../x"' }))
            .toBe('historial-ejecuciones_2026-10-27_todas.csv');
    });

    test('Q-20: el CSV nunca lleva el id de empresa y toda celda peligrosa lleva apóstrofo', () => {
        const csv = HQ.historyToCsv(crearRegistros(), { pageSize: 1 }, AHORA_FIJO, TENANTS);
        expect(csv).not.toContain('tnt-portal-7f3a');
        expect(csv).toContain(',COPDAT,');
        expect(HQ.escapeCsvCell('=1+1')).toBe("'=1+1");
        expect(HQ.escapeCsvCell('+52 55')).toBe("'+52 55");
        expect(HQ.escapeCsvCell('-3')).toBe("'-3");
        expect(HQ.escapeCsvCell('@SUM(A1)')).toBe("'@SUM(A1)");
        expect(HQ.escapeCsvCell('\tx')).toBe("'\tx");
        expect(HQ.escapeCsvCell('\rx')).toBe('"\'\rx"');
        expect(HQ.escapeCsvCell('normal')).toBe('normal');
        expect(HQ.escapeCsvCell('a "b"')).toBe('"a ""b"""');
        expect(HQ.escapeCsvCell('a\nb')).toBe('"a\nb"');
        expect(HQ.escapeCsvCell(null)).toBe('');
        expect(HQ.escapeCsvCell(undefined)).toBe('');
        expect(HQ.escapeCsvCell(42)).toBe('42');
    });
});

// 25-23: el registro compacto de un corte entre pasos trae el último paso que empezó (afterStep, afterCompany, afterPosition); el CSV no cambia.
describe('HistoryQuery — corte entre pasos (25-23)', () => {
    const { SOURCELESS_ERROR_CODES, INCOMPLETE_STEPS_TEXT } = require('../../src/utils/HistoryStore');
    const paso = (step, tenant, i, fin = true) => ({
        step,
        tenant,
        startedAt: `2026-10-27T17:4${i}:00.000Z`,
        finishedAt: fin ? `2026-10-27T17:4${i}:30.000Z` : null,
        error: null,
    });
    const corte = (errors, steps) => ({
        operationId: 'op-corte',
        startedAt: '2026-10-27T17:40:00.000Z',
        finishedAt: '2026-10-27T17:54:00.000Z',
        success: false,
        errors,
        summary: errors[0],
        stuckOnStep: null,
        stuckOnTenant: null,
        steps,
    });
    const cuatro = HQ.CYCLE_STEPS.slice(0, 4).map((s, i) => paso(s, 'T1', i));
    const despues = (c) => [c.afterStep, c.afterCompany, c.afterPosition];

    test('Q-25: corte por tiempo después de Pagos → el último paso que empezó, con su base y su posición; failedStep sigue en null', () => {
        const c = HQ.toCompactRecord(corte(['Timeout'], cuatro), T1);
        expect(despues(c)).toEqual(['uploadPayments', 'COPDAT', 4]);
        expect([c.stepsOk, c.stepsTotal]).toEqual([4, 8]);
        expect([c.failedStep, c.failedCompany, c.failedReason]).toEqual([null, null, 'Timeout']);
    });

    test('Q-26: cuentan los textos de corte de HistoryStore.js; con el importador terminado, el importador es el último', () => {
        for (const texto of [...SOURCELESS_ERROR_CODES, INCOMPLETE_STEPS_TEXT]) {
            expect(despues(HQ.toCompactRecord(corte([texto], cuatro), T1))).toEqual(['uploadPayments', 'COPDAT', 4]);
        }
        const todos = HQ.CYCLE_STEPS.map((s, i) => paso(s, 'T1', i)).concat([paso(HQ.IMPORTER_STEP, null, 7)]);
        expect(despues(HQ.toCompactRecord(corte(['ManualForceRelease'], todos), T1))).toEqual(['startChildProcess', null, 8]);
    });

    test('Q-27: con dos empresas, la posición de la barra (7 por empresa, en el orden configurado); una empresa no configurada no cuenta', () => {
        const dos = [{ id: 'T1', database: 'COPDAT' }, { id: 'T2', database: 'OTRA' }];
        const pasos = HQ.CYCLE_STEPS.map((s, i) => paso(s, 'T1', i)).concat(HQ.CYCLE_STEPS.slice(0, 4).map((s, i) => paso(s, 'T2', i)));
        const c = HQ.toCompactRecord(corte(['Timeout'], pasos), dos);
        expect(despues(c)).toEqual(['uploadPayments', 'OTRA', 11]);
        expect(c.stepsTotal).toBe(15);
        const conAjena = cuatro.concat([paso('createPurchaseOrders', 'T9', 5)]);
        expect(despues(HQ.toCompactRecord(corte(['Timeout'], conAjena), T1))).toEqual(['uploadPayments', 'COPDAT', 4]);
    });

    test('Q-28: lo que hoy es correcto no cambia: sin corte, sin pasos, con paso con error, atorado o abierto, y correcto', () => {
        const ninguno = [null, null, null];
        expect(despues(HQ.toCompactRecord(corte(['Timeout extra'], cuatro), T1))).toEqual(ninguno);
        expect(despues(HQ.toCompactRecord(corte(['Timeout'], []), T1))).toEqual(ninguno);
        expect(despues(HQ.toCompactRecord(corte(['Licencia inactiva'], cuatro), T1))).toEqual(ninguno);
        const req2 = HQ.toCompactRecord(registroReq2(), T1);
        expect(despues(req2)).toEqual(ninguno);
        expect(req2.failedStep).toBe('downloadCFDI');
        const abierto = cuatro.concat([paso('createPurchaseOrders', 'T1', 4, false)]);
        const atorado = HQ.toCompactRecord({ ...corte(['Timeout'], abierto), stuckOnStep: 'createPurchaseOrders', stuckOnTenant: 'T1' }, T1);
        expect(despues(atorado)).toEqual(ninguno);
        expect(atorado.failedStep).toBe('createPurchaseOrders');
        const liberado = HQ.toCompactRecord(corte(['ManualForceRelease'], abierto), T1);
        expect(despues(liberado)).toEqual(ninguno);
        expect(liberado.failedStep).toBe('createPurchaseOrders');
        expect(despues(HQ.toCompactRecord(crearRegistros().find((r) => r.operationId === 'h12'), TENANTS))).toEqual(ninguno);
    });

    test('Q-29: el CSV no cambia: «Paso con error» y «Empresa» vacíos y «Pasos correctos» dice hasta dónde llegó', () => {
        const fila = HQ.historyToCsv([corte(['Timeout'], cuatro)], {}, AHORA_FIJO, T1).slice(1).split('\r\n')[1];
        expect(fila).toBe('27/10/2026 11:40:00,27/10/2026 11:54:00,—,14 min 00 s,840,4,8,Con error,,,Timeout,op-corte');
        expect(HQ.CSV_HEADERS).toHaveLength(12);
    });
});
