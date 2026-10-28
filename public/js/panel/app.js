import { html, render, useState, useEffect, useRef } from './vista.js';
import { pedir, disparar } from './api.js';
import { horaCortaMx } from './formatos.js';
import { rangoDia } from './rangos.js';
import { derivarPasos, deRegistro, duracionDe } from './pasos.js';
import { derivarEstadoPagina, textoResumenPasos, subtitulo, textoEmpresa } from './estado.js';
import { avisoInicio, avisoClic, avisoFin } from './textos.js';
import { BarraSuperior, EncabezadoPagina, TarjetaEstado, Avisos } from './componentes.js';

const datos = x => x.ok && x.cuerpo?.data;
const op8 = id => String(id).slice(0, 8);

export function App() {
    const [s, setS] = useState({ errores: [], avisos: [] });
    const r = useRef({ q: 0, h: 0, n: 0, t: {}, mal: {} }).current;
    r.s = s;
    const act = p => setS(x => ({ ...x, ...p }));
    const ahora = () => Date.now() + (r.desfase || 0);
    const pide = async url => {
        const x = await pedir(url), t = Date.parse(x.hora);
        if (t) r.desfase = t - Date.now();
        return x;
    };
    const detalle = async id => datos(await pide('/api/schedule/history/' + encodeURIComponent(id)))?.executions?.[0] || null;
    // Una lectura que falla se reintenta en el tick, como máximo cada 30 s.
    const leer = async (k, url, f) => {
        r.t[k] = Date.now(); r.mal[k] = 1;
        const d = datos(await pide(url));
        if (d) try { await f(d); r.mal[k] = 0; } catch {}
    };
    const L = {
        info: () => leer('info', '/api/system/info', d => act({ info: d })),
        empresas: () => leer('empresas', '/api/system/tenants', d => act({ empresas: d.tenants.map(t => ({ id: t.id, base: t.name })) })),
        programa: () => leer('programa', '/api/schedule', d => act({ programa: d.tasks[0] })),
        resumen: () => {
            const g = rangoDia('hoy', ahora());
            return leer('resumen', '/api/schedule/history/summary?' + new URLSearchParams({ from: g.desde, to: g.hasta }), async d => {
                const l = d.latest, u = r.s.ultimo;
                act({ resumen: d });
                if (!l) return act({ ultimo: null, lecturaFallo: false });
                if (u?.operationId == l.operationId && u.finishedAt == l.finishedAt) return;
                const v = await detalle(l.operationId);
                act(v ? { ultimo: v, lecturaFallo: false } : { lecturaFallo: true });
                if (!v) throw 0;
            });
        }
    };
    const todas = () => { for (const k in L) L[k](); };
    const agregar = a => {
        const k = a.tipo == 'error' ? 'errores' : 'avisos', v = { ...a, id: ++r.n };
        setS(x => ({ ...x, [k]: [...x[k], v].slice(-3) }));
    };
    const cerrar = id => setS(x => ({ ...x, errores: x.errores.filter(a => a.id != id), avisos: x.avisos.filter(a => a.id != id) }));
    const terminar = async (id, source) => {
        act({ leyendo: true, lecturaFallo: false });
        const u = await detalle(id), a = avisoFin({ registro: u, source, op8: op8(id), derivado: u && deRegistro(u, r.s.empresas) });
        act({ leyendo: false, ...(u ? { ultimo: u } : { lecturaFallo: true }) });
        if (a) agregar(a);
        L.resumen(); L.programa();
    };
    const tick = async () => {
        const n = ++r.q, x = await pide('/api/operations/status');
        if (n < r.h) return;
        r.h = n;
        // operations es un mapa: se lee por clave (D-20).
        const ops = datos(x)?.operations, o = ops?.['background-cycle'], bien = ops instanceof Object && (!o || !!o.operationId);
        const e5 = !bien && x.status == 503, m = x.cuerpo?.errors?.[0], recargar = !r.ya || bien && r.caido;
        r.ya = 1; r.caido = !bien;
        if (bien) {
            if (r.visto && o?.operationId != r.visto) terminar(r.visto, r.fuente);
            r.visto = o?.operationId; r.fuente = o?.source;
        }
        act({ respondio: true, fallo: !bien && !e5, es503: e5, mensaje503: typeof m == 'string' ? m : null, ...bien && { operacion: o, ultimoDatoMs: ahora() } });
        if (recargar) return todas();
        if (!bien) return;
        if (Date.parse(r.s.programa?.nextRun) <= ahora()) r.mal.programa = 1;
        for (const k in r.mal) if (r.mal[k] && Date.now() - r.t[k] >= 30000) L[k]();
    };
    const ejecutar = async () => {
        if (r.propio) return;
        r.propio = 1; act({ propio: true });
        const x = await disparar(), id = datos(x)?.operationId;
        if (id || x.status == 409) {
            r.h = ++r.q;
            if (id) { r.visto = id; r.fuente = 'manual'; }
            act({ operacion: { operationId: id || '', startedAt: new Date(ahora()).toISOString(), source: id ? 'manual' : null, stepProgress: [] } });
        }
        agregar(id ? avisoInicio(op8(id)) : avisoClic(x.status, x.cuerpo));
        r.propio = 0; act({ propio: false });
        tick();
    };
    // D-19: un solo intervalo; se detiene con la pestaña oculta y se limpia en pagehide, beforeunload y al desmontar.
    useEffect(() => {
        let h;
        const parar = () => clearInterval(h), seguir = () => { parar(); tick(); h = setInterval(tick, 3500); };
        const oyentes = [[document, 'visibilitychange', () => document.hidden ? parar() : seguir()], [window, 'pagehide', parar], [window, 'beforeunload', parar]];
        seguir();
        oyentes.forEach(([o, t, f]) => o.addEventListener(t, f));
        return () => { parar(); oyentes.forEach(([o, t, f]) => o.removeEventListener(t, f)); };
    }, []);

    const a = ahora(), o = s.operacion, u = s.ultimo, cong = s.fallo || s.es503, sinReg = s.resumen && !s.resumen.latest && !u;
    const d = o ? derivarPasos({ steps: o.stepProgress, empresas: s.empresas, enCurso: true }) : deRegistro(u, s.empresas);
    const e = derivarEstadoPagina({ ...s, leyendo: s.leyendo || !u && !sinReg, derivado: d, proxima: s.programa?.nextRun, ahoraMs: a });
    return html`<${BarraSuperior} info=${s.info} conexion=${!s.respondio ? 'espera' : s.fallo ? 'mal' : 'ok'} horaServidor=${r.desfase != null && horaCortaMx(a)} />
<main class="sc-main"><${EncabezadoPagina} subtitulo=${subtitulo(s.programa?.cronExpression)} empresa=${textoEmpresa(s.info)} />
<${TarjetaEstado} estado=${e} metadatos=${e.metadatos} boton=${s.propio ? { etiqueta: 'Iniciando…', deshabilitado: true, icono: 'spinner' } : e.boton}
onEjecutar=${ejecutar} franjaPartes=${e.franja} derivado=${d} resumenPasos=${textoResumenPasos({ derivado: d, enCurso: !!o, transcurridoMs: o && a - Date.parse(o.startedAt), duracionMs: u && duracionDe(u),
    sinEjecuciones: !o && sinReg, cargando: !o && !u && !sinReg, congeladoMs: cong ? s.ultimoDatoMs : null })} enCurso=${!!o} ahoraMs=${cong ? s.ultimoDatoMs : a} congelado=${cong} /></main>
<${Avisos} errores=${s.errores} info=${s.avisos} onCerrar=${cerrar} />`;
}

export function start() {
    const el = document.getElementById('app');
    el.textContent = '';
    render(html`<${App} />`, el);
}

if (typeof document != 'undefined') start();
