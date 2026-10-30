import { html, render, useState, useEffect, useRef } from './vista.js';
import { pedir, disparar, pedirCsv, descargar } from './api.js';
import { crearVuelos, conTope, unaALaVez, aceptaUltimo, lecturaDetalle, trasResumen } from './ciclo.js';
import { horaMx, horaCortaMx, claveDiaMx, compensacionMx } from './formatos.js';
import { rangoDia, etiquetasDia } from './rangos.js';
import { paramsHistorial, paramsRango, paginaValida } from './historial.js';
import { derivarPasos, deRegistro, duracionDe } from './pasos.js';
import { derivarEstadoPagina, textoResumenPasos, subtitulo, textoEmpresa } from './estado.js';
import { avisoInicio, avisoClic, avisoFin, textoProxima, textoUltimaCorrecta, textoUltimoError, textoServicio } from './textos.js';
import { BarraSuperior, EncabezadoPagina, TarjetaEstado, Avisos } from './componentes.js';
import { Historial, clave } from './historial-ui.js';
import { MosaicosClave, ResumenHoy, Pie } from './resumen-ui.js';

const datos = x => x.ok && x.cuerpo?.data;
const op8 = id => String(id).slice(0, 8);
const SD = 'Sin datos';

export function App() {
    const [s, setS] = useState({ errores: [], avisos: [], filtro: 'todas', dia: 'hoy', pagina: 1 });
    const r = useRef({ q: 0, h: 0, n: 0, t: {}, mal: {}, u: {} }).current;
    r.s = s;
    r.v ||= crearVuelos();
    const act = p => setS(x => ({ ...x, ...p }));
    const ahora = () => Date.now() + (r.desfase || 0);
    const pide = async (url, tipo = 'otro') => {
        const x = await conTope(r.v, tipo, Date.now(), s => pedir(url, { senal: s })), t = Date.parse(x.hora);
        if (t) r.desfase = t - Date.now();
        return x;
    };
    const regs = async id => lecturaDetalle(await pide('/api/schedule/history/' + encodeURIComponent(id)));
    // WR-51: único escritor de ultimo; solo la lectura más nueva lo escribe o marca la falla.
    const leerUltimo = async id => {
        const n = r.vu = ++r.q, x = await regs(id), v = x.registros[0];
        x.vigente = n == r.vu;
        if (x.vigente && v && aceptaUltimo(r.s.ultimo, v)) act({ ultimo: v, lecturaFallo: false, foto: null });
        return x;
    };
    const leer = async (k, url, f = d => act({ [k]: d })) => {
        const n = r.u[k] = ++r.q;
        r.t[k] = Date.now(); r.mal[k] = 1;
        const d = datos(await pide(url));
        if (n == r.u[k]) try { await f(d); r.mal[k] = !d; } catch {}
    };
    const L = {
        info: () => leer('info', '/api/system/info'),
        empresas: () => leer('empresas', '/api/system/tenants', d => d && act({ empresas: d.tenants.map(t => ({ id: t.id, base: t.name })) })),
        programa: () => leer('programa', '/api/schedule', d => act({ programa: d && d.tasks[0] })),
        salud: () => leer('salud', '/api/system/health'),
        // WR-53: página vacía con total > 0: se pide la última que existe.
        datos: (p = r.s) => (act({ hc: !0 }), leer('datos', '/api/schedule/history?' + paramsHistorial({ filtro: p.filtro, rango: rangoDia(p.dia, ahora()), page: p.pagina }), d => {
            const g = d?.total > 0 && !d.executions?.length && paginaValida(p.pagina, d.total);
            g && g < p.pagina ? (act({ pagina: g, abierta: null }), L.datos({ ...p, pagina: g })) : act({ datos: d || !1, hc: !1 });
        })),
        resumen: () => {
            const g = rangoDia('hoy', ahora());
            return leer('resumen', '/api/schedule/history/summary?' + new URLSearchParams({ from: g.desde, to: g.hasta }), async d => {
                const t = trasResumen(r.s.ultimo, d);
                act({ resumen: d, ...t.parche });
                const x = t.pedir && await leerUltimo(t.pedir);
                if (x?.vigente && x.tipo != 'registro') { act({ lecturaFallo: true }); throw 0; }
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
        act({ leyendo: true, lecturaFallo: false, foto: r.s.operacion, fotoMs: r.s.ultimoDatoMs });
        const x = await leerUltimo(id), u = x.registros[0];
        const a = avisoFin({ registro: u, sinRegistro: x.tipo == 'sin-registro', source, op8: op8(id), derivado: u && deRegistro(u, r.s.empresas) });
        act({ leyendo: false, ...(x.tipo == 'fallo' ? { lecturaFallo: true } : { foto: null }) });
        if (a) agregar(a);
        L.resumen(); L.programa(); L.datos();
    };
    // IN-101: con la pestaña oculta no sale ninguna consulta, tampoco la repetición pendiente de unaALaVez.
    const tick = async () => {
        if (document.hidden) return;
        const n = ++r.q, x = await pide('/api/operations/status', 'estado');
        if (n < r.h) return;
        r.h = n;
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
        const c = claveDiaMx(ahora());
        // WR-53: el cambio de día vuelve a la página 1, como uno del usuario.
        if (r.dia != c) r.dia && (act({ pagina: 1, abierta: null }), L.datos({ ...r.s, pagina: 1 }), L.resumen()), r.dia = c;
        if (Date.parse(r.s.programa?.nextRun) <= ahora()) r.mal.programa = 1;
        for (const k in r.mal) if (r.mal[k] && Date.now() - r.t[k] >= 30000) L[k]();
    };
    r.tk ||= unaALaVez(tick);
    const ejecutar = async () => {
        if (r.propio) return;
        r.propio = 1; act({ propio: true });
        const x = await conTope(r.v, 'otro', Date.now(), disparar), id = datos(x)?.operationId;
        if (id || x.status == 409) {
            r.h = ++r.q;
            if (id) { r.visto = id; r.fuente = 'manual'; }
            act({ operacion: { operationId: id || '', startedAt: new Date(ahora()).toISOString(), source: id ? 'manual' : null, stepProgress: [] } });
        }
        agregar(id ? avisoInicio(op8(id)) : avisoClic(x.status, x.cuerpo));
        r.propio = 0; act({ propio: false });
        r.tk();
    };
    const ver = k => x => (act({ pagina: 1, [k]: x, abierta: null }), L.datos({ ...r.s, pagina: 1, [k]: x }));
    const verPasos = async c => {
        act({ abierta: clave(r.c = c), detalle: { estado: 'cargando' } });
        const e = await regs(c.operationId);
        if (r.c == c) act({ detalle: e.tipo == 'registro' ? { estado: 'listo', registros: e.registros } : { estado: 'fallo' } });
    };
    const exportar = async () => {
        act({ exportando: 1 });
        const x = await conTope(r.v, 'csv', Date.now(), s => pedirCsv(paramsRango({ filtro: r.s.filtro, rango: rangoDia(r.s.dia, ahora()) }), s));
        act({ exportando: 0 });
        x.ok ? descargar(x.blob, x.nombre) : agregar({ tipo: 'error', titulo: 'No se pudo exportar el CSV', cuerpo: x.status == 503 && x.mensaje || 'No hubo respuesta del servidor. Inténtalo de nuevo en unos segundos.' });
    };
    useEffect(() => {
        let h;
        const parar = () => { clearInterval(h); r.v.cancelar('estado'); r.h = ++r.q; };
        const seguir = () => { parar(); r.tk(); h = setInterval(() => { r.v.vencer(Date.now()); r.tk(); }, 3500); };
        const oyentes = [[document, 'visibilitychange', () => document.hidden ? parar() : seguir()], [window, 'pagehide', parar],
            [window, 'pageshow', e => e.persisted && !document.hidden && seguir()]];
        if (!document.hidden) seguir();
        oyentes.forEach(([o, t, f]) => o.addEventListener(t, f));
        return () => { parar(); r.v.cancelar(); oyentes.forEach(([o, t, f]) => o.removeEventListener(t, f)); };
    }, []);

    const a = ahora(), o = s.operacion, u = s.ultimo, sinReg = s.resumen && !s.resumen.latest && !u;
    // S1a (WR-52): la barra es la última foto en vivo, congelada a su hora.
    const f = !o && (s.leyendo || s.lecturaFallo) && s.foto, p = o || f, cong = s.fallo || s.es503 || !!f, ms = f ? s.fotoMs : s.ultimoDatoMs;
    const d = p ? derivarPasos({ steps: p.stepProgress, empresas: s.empresas, enCurso: true }) : deRegistro(u, s.empresas);
    const e = derivarEstadoPagina({ ...s, leyendo: s.leyendo || !u && !sinReg, derivado: d, proxima: s.programa?.nextRun, ahoraMs: a });
    const hs = r.desfase != null && horaCortaMx(a), pr = s.programa, rs = s.resumen, v = s.empresas?.length > 1, sv = textoServicio(s.salud, s.fallo), hf = s.datos === !1 && !s.hc;
    return html`<${BarraSuperior} info=${s.info} conexion=${!s.respondio ? 'espera' : s.fallo ? 'mal' : 'ok'} horaServidor=${hs} />
<main class="sc-main"><${EncabezadoPagina} subtitulo=${subtitulo(s.programa?.cronExpression)} empresa=${textoEmpresa(s.info)} />
<${TarjetaEstado} estado=${e} metadatos=${e.metadatos} boton=${s.propio ? { etiqueta: 'Iniciando…', deshabilitado: true, icono: 'spinner' } : e.boton}
onEjecutar=${ejecutar} franjaPartes=${e.franja} derivado=${d} resumenPasos=${textoResumenPasos({ derivado: d, enCurso: !!o, transcurridoMs: o && a - Date.parse(o.startedAt), duracionMs: u && duracionDe(u),
    sinEjecuciones: !o && sinReg, cargando: !o && !u && !sinReg, congeladoMs: cong ? ms : null })} enCurso=${!!o} ahoraMs=${cong ? ms : a} congelado=${cong}
mosaicos=${html`<${MosaicosClave} proxima=${pr ? textoProxima(pr.nextRun, a) : SD} ultimaCorrecta=${rs ? textoUltimaCorrecta(rs.lastOk, a) : SD}
    ultimoError=${rs ? textoUltimoError(rs.lastError, a, v) : SD} servicio=${sv} servicioOk=${sv != 'Sin respuesta'} />`} />
<${ResumenHoy} resumen=${rs} /><${Historial} ...${s} etiquetas=${etiquetasDia(a)} cargando=${!s.datos && !hf} recargando=${s.datos && s.hc} fallo=${hf} derivadoEnCurso=${o && d} varias=${v}
ahoraMs=${a} proximaHora=${pr?.nextRun && horaCortaMx(pr.nextRun)} onFiltro=${ver('filtro')} onDia=${ver('dia')} onPagina=${ver('pagina')} onAbrir=${c => s.abierta == clave(c) ? act({ abierta: null }) : verPasos(c)}
onRecargar=${L.datos} onRecargarDetalle=${() => verPasos(r.c)} onExportar=${exportar} /></main>
<${Pie} info=${s.info} horaServidor=${hs} compensacion=${compensacionMx(a)} actualizado=${s.ultimoDatoMs && horaMx(s.ultimoDatoMs)} />
<${Avisos} errores=${s.errores} info=${s.avisos} onCerrar=${cerrar} />`;
}

export function start() {
    const el = document.getElementById('app');
    el.textContent = '';
    render(html`<${App} />`, el);
}

if (typeof document != 'undefined') start();
