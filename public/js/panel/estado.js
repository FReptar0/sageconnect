import { horaMx, horaCortaMx, fechaHoraMx, claveDiaMx, duracion } from './formatos.js';
import { motivoLargo, recortar } from './motivos.js';
import { etiquetaOrigen } from './historial.js';
import { estaImportando, primerError, masErrores, nombreCon, deRegistro, duracionDe, motivoCorte, despuesDe, motivoDelRegistro } from './pasos.js';

const LISTO = 'Listo para ejecutar';
const SOLO = ' El panel vuelve a intentarlo solo.';
const NO_OTRA = 'Si ya hay una ejecución en curso, el servicio no inicia otra.';
const SIN_REG = 'Todavía no hay ejecuciones registradas';
const SAGE = 'l registro en Sage ';
const TAMBIEN = 'también terminó con error.';
const cuando = (v, a) => claveDiaMx(v) === claveDiaMx(a) ? horaMx(v) : fechaHoraMx(v);
const une = a => a.filter(Boolean).join(' · ');
const op = id => 'Operación ' + String(id ?? '').slice(0, 8);

export function derivarEstadoPagina({ respondio, fallo, es503, mensaje503, operacion: o, leyendo, lecturaFallo, ultimo: u, derivado: d, M, proxima, ahoraMs: a, ultimoDatoMs } = {}) {
    M ||= d ? d.total : 8;
    const e = (id, punto, titulo, metadatos, ayuda = 'Corre los mismos ' + M + ' pasos que la ejecución automática.', etiqueta = 'Ejecutar proceso ahora', franja = null) =>
        ({ id, punto, pulso: false, titulo, metadatos, boton: { etiqueta, deshabilitado: false, icono: 'play' }, ayuda, franja });
    if (!respondio) return e('S0', 'gris', 'Consultando el estado…', '');
    if (es503) return e('S6', 'rojo', 'El servicio no está disponible', (mensaje503 || 'El servicio respondió sin datos.') + SOLO, NO_OTRA);
    if (fallo) return e('S5', 'gris', 'No hay conexión con el servicio', (ultimoDatoMs ? 'Último dato a las ' + horaMx(ultimoDatoMs) + '.' : 'Todavía no se pudo leer el estado.') + SOLO, NO_OTRA);
    if (o) {
        const imp = estaImportando(o.stepProgress);
        return { id: imp ? 'S3' : 'S2', punto: 'azul', pulso: true, titulo: imp ? 'Importando a Sage' : 'Sincronizando · paso ' + (d?.posicionActual || 1) + ' de ' + M,
            metadatos: une([op(o.operationId), etiquetaOrigen(o.source, 'enCurso'), cuando(o.startedAt, a), 'lleva ' + duracion(a - Date.parse(o.startedAt))]),
            boton: { etiqueta: imp ? 'Importando a Sage…' : 'Sincronizando…', deshabilitado: true, icono: 'spinner' }, ayuda: 'El botón se habilita cuando termine.', franja: null };
    }
    if (leyendo || lecturaFallo) return e('S1a', 'gris', LISTO, lecturaFallo ? 'No se pudo leer el resultado de la última ejecución.' : 'Leyendo el resultado de la última ejecución…');
    if (u?.success === false) {
        const h = horaCortaMx(proxima);
        return e('S4', 'rojo', 'La última ejecución terminó con error', une([op(u.operationId), etiquetaOrigen(u.source, 'terminada'), cuando(u.startedAt, a), 'duró ' + duracion(duracionDe(u))]),
            h == '—' ? 'O espera la próxima ejecución automática.' : 'O espera la automática de las ' + h + '.', 'Ejecutar de nuevo', textoFranja({ registro: u, derivado: d }));
    }
    return e('S1', 'verde', LISTO, u ? une(['Última ejecución ' + cuando(u.startedAt, a), etiquetaOrigen(u.source, 'terminada'), 'correcta en ' + duracion(duracionDe(u))]) : SIN_REG + '.');
}

export function textoResumenPasos({ derivado: d, enCurso, transcurridoMs, duracionMs, sinEjecuciones, cargando, congeladoMs } = {}) {
    if (congeladoMs != null) return 'Datos de las ' + horaMx(congeladoMs);
    if (cargando) return 'Cargando pasos…';
    if (sinEjecuciones || !d) return SIN_REG;
    if (enCurso) return 'Paso ' + (d.posicionActual || 1) + ' de ' + d.total + ' · lleva ' + duracion(transcurridoMs);
    const n = d.noCorrio, c = d.correctos + ' de ' + d.total + ' correctos';
    // Un registro cortado es una ejecución con error: nunca lleva la duración.
    return d.conError || n || d.cortado ? une([c, d.conError && d.conError + ' con error', n && n + (n > 1 ? ' no corrieron' : ' no corrió')]) : c + ' · ' + duracion(duracionMs);
}

export function textoFranja({ registro: r, derivado, varias } = {}) {
    r ||= {};
    const d = derivado || deRegistro(r), s = primerError(d), k = masErrores(r, d), v = varias ?? d.grupos.length > 1, a = !s && despuesDe(r, d, v), out = [];
    const p = (texto, fuerte = false) => out.push({ texto, fuerte });
    const g = s && d.grupos.find(x => x.segmentos.includes(s));
    p((s ? (s.posicion ? 'Paso ' + s.posicion + ' de ' + d.total + ', ' : '') + nombreCon(s, v) + ': ' : a || 'No corrió ningún paso: ')
        + recortar(motivoLargo(s ? s.error : motivoDelRegistro(r)), 200) + '.', true);
    // WR-102: en un corte, B y C se cambian por una sola frase, que también va después de A'.
    if (motivoCorte(r) && (g || a)) p('Lo que la ejecución hizo después del corte no quedó registrado.');
    else if (g) {
        const nc = g.segmentos.filter(x => x.estado == 'nocorrio' && x.posicion > s.posicion), de = s.base ? ' de ' + s.base : '';
        const i = { correcto: 0, error: 1 }[d.importador.estado] ?? 2;
        p(nc[0] ? (nc[1] ? 'Los pasos ' + nc[0].posicion + ' a ' + nc.at(-1).posicion + de + ' no corrieron; ' : 'El paso ' + nc[0].posicion + de + ' no corrió; ') + 'e' + SAGE + ['sí.', TAMBIEN, 'tampoco corrió.'][i]
            : 'E' + SAGE + ['sí corrió.', TAMBIEN, 'no corrió.'][i]);
    }
    if (k) p('Hay ' + k + (k > 1 ? ' errores' : ' error') + ' más en esta ejecución; ábrela en el historial para verlo' + (k > 1 ? 's.' : '.'));
    p('La siguiente ejecución vuelve a correr todos los pasos.');
    return out;
}

export function subtitulo(cron) {
    const m = /^(?:0 )?\*\/(\d+) \* \* \* \*$/.exec(String(cron ?? '').trim());
    return 'El proceso corre solo ' + (m ? 'cada ' + m[1] + ' minutos' : 'según su programación') + '. Con el botón lo corres en este momento.';
}

export function textoEmpresa(info) {
    const c = Array.isArray(info?.companies) ? info.companies : [];
    return !c.length ? null : c[1] ? { etiqueta: 'Empresas:', valor: c.join(', '), nombre: null } : { etiqueta: 'Empresa:', valor: c[0], nombre: info.companyName || null };
}
