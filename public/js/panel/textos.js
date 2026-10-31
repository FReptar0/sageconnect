import { horaMx, horaCortaMx, fechaCortaMx, fechaHoraMx, fechaCompletaMx, claveDiaMx, duracion, duracionFutura } from './formatos.js';
import { motivoLargo, motivoCorto, recortar } from './motivos.js';
import { etiquetaOrigen } from './historial.js';
import { nombrePaso, primerError, masErrores, nombreCon, deRegistro, duracionDe, despuesDe, motivoDelRegistro } from './pasos.js';

const aviso = (tipo, titulo, cuerpo) => ({ tipo, titulo, cuerpo });
const cuando = (v, a) => claveDiaMx(v) === claveDiaMx(a) ? horaMx(v) : fechaHoraMx(v);
const NINGUNO = 'No corrió ningún paso: ';
const DE_NUEVO = ' e inténtalo de nuevo';
const conEmpresa = (c, varias) => nombreCon({ nombre: nombrePaso(c.failedStep), base: c.failedCompany }, varias);

export const avisoInicio = op8 => aviso('info', 'Ejecución iniciada', 'Operación ' + op8 + '. Te aviso aquí cuando termine.');

export function avisoClic(status, cuerpo) {
    if (status == 409) return aviso('info', 'Ya hay una ejecución en curso', 'El panel muestra su avance; el botón se habilita cuando termine.');
    if (status == 429) return aviso('info', 'Demasiados intentos seguidos', 'Espera un minuto' + DE_NUEVO + '.');
    const m = Array.isArray(cuerpo?.errors) ? cuerpo.errors[0] : null;
    return aviso('error', 'No se pudo iniciar la ejecución', status == 401 ? 'El servicio rechazó la petición de esta página. Recarga la página' + DE_NUEVO + '.'
        : status == 503 ? (typeof m == 'string' && m ? m : 'El servicio no está disponible en este momento. Inténtalo de nuevo en unos minutos.')
            : 'No hubo respuesta del servidor. Revisa la conexión' + DE_NUEVO + '.');
}

export function avisoFin({ registro: r, source, op8, derivado, varias, sinRegistro } = {}) {
    const op = 'Operación ' + op8, manual = (r?.source || source) == 'manual';
    if (!r) return !manual ? null : sinRegistro ? aviso('error', 'La ejecución no terminó', op + '. Se interrumpió antes de terminar, por ejemplo por un reinicio del servicio, y no quedó en el historial.')
        : aviso('info', 'La ejecución terminó', op + '. Revisa su resultado en el historial.');
    const d = derivado || deRegistro(r), s = primerError(d), k = masErrores(r, d), v = varias ?? d.grupos.length > 1;
    if (r.success !== false) return manual ? aviso('exito', 'Ejecución terminada sin errores', op + ' · ' + d.correctos + ' de ' + d.total + ' pasos en ' + duracion(duracionDe(r)) + '.') : null;
    return aviso('error', 'La ejecución terminó con error', op + ' · ' + (s ? nombreCon(s, v) + ': ' : despuesDe(r, d, v) || NINGUNO)
        + recortar(motivoLargo(s ? s.error : motivoDelRegistro(r)), 200) + '.' + (k ? ' Hay ' + k + ' más en el historial.' : ''));
}

export function textoDetalleFila(c, { varias, enCurso: d } = {}) {
    const n = d?.posicionActual, k = (Array.isArray(c?.errors) ? c.errors.length : 0) - 1;
    return n ? 'Paso ' + n + ' de ' + d.total + ': ' + d.segmentos[n - 1].nombre : c?.success !== false ? '—'
        : c.failedStep ? conEmpresa(c, varias) + ': ' + motivoLargo(c.failedReason) + (k > 0 ? ' · y ' + k + ' más' : '')
        // 25-23: en un corte entre pasos, el último paso que empezó (afterStep del registro compacto), como en la franja.
        : (c.afterStep ? 'Después del paso ' + c.afterPosition + ' de ' + c.stepsTotal + ', ' + conEmpresa({ failedStep: c.afterStep, failedCompany: c.afterCompany }, varias) + ': ' : NINGUNO) + motivoLargo(c.failedReason);
}

export const lineaDetalle = r => ['Operación ' + r.operationId, etiquetaOrigen(r.source, 'enCurso') && etiquetaOrigen(r.source),
    fechaCompletaMx(r.startedAt) + ' a ' + cuando(r.finishedAt, r.startedAt), 'duró ' + duracion(duracionDe(r))].filter(Boolean).join(' · ');

export function etiquetaDespliegue(c, a) {
    const s = c?.startedAt;
    return 'Pasos de la ejecución ' + (claveDiaMx(s) === claveDiaMx(a) ? 'de las ' : 'del ' + fechaCortaMx(s) + ' a las ') + horaMx(s);
}

export function textoProxima(iso, a) {
    const t = Date.parse(iso);
    return t ? horaMx(t) + ' · ' + duracionFutura(t - a) : 'No programada';
}

export const textoUltimaCorrecta = (c, a) => c ? cuando(c.startedAt, a) + ' · ' + duracion(duracionDe(c)) : 'Sin ejecuciones correctas en los últimos 7 días';

export const textoUltimoError = (c, a, varias) => c ? cuando(c.startedAt, a) + ' · ' + (c.failedStep ? conEmpresa(c, varias) + ': ' : '') + motivoCorto(c.failedReason)
    : 'Sin errores en los últimos 7 días';

export function textoServicio(s, sinRespuesta) {
    const t = !sinRespuesta && typeof s?.uptime == 'number' ? Date.parse(s.timestamp) - s.uptime * 1000 : NaN;
    return t ? 'En ejecución · desde ' + fechaCortaMx(t) + ' ' + horaCortaMx(t) : 'Sin respuesta';
}
