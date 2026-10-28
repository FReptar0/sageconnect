// Cortes de día en hora de México (D-17); la medianoche se deriva con partesMx, sin desfase fijo.
import { partesMx, claveDiaMx, fechaCortaMx } from './formatos.js';

const DIA = 86400000;
const deClave = c => {
    const [a, m, d] = c.split('-').map(Number);
    return Date.UTC(a, m - 1, d);
};
const comoUtc = t => {
    const p = partesMx(t);
    return Date.UTC(+p.anio, p.mes - 1, +p.dia, +p.hora, +p.minuto, +p.segundo);
};
const hoyMx = ahoraMs => claveDiaMx(ahoraMs) || claveDiaMx(Date.now());

export function inicioDiaMx(clave) {
    const g = deClave(clave);
    let t = g - (comoUtc(g) - g);
    t -= comoUtc(t) - g;
    return new Date(t);
}

export function sumarDias(clave, n) {
    return new Date(deClave(clave) + n * DIA).toISOString().slice(0, 10);
}

// tipo: 'hoy' | 'ayer' | 'semana'; clave es el día de hoy en México.
export function rangoDia(tipo, ahoraMs = Date.now()) {
    const clave = hoyMx(ahoraMs);
    const iso = c => inicioDiaMx(c).toISOString();
    const ayer = tipo === 'ayer';
    const desde = ayer ? sumarDias(clave, -1) : tipo === 'semana' ? sumarDias(clave, -6) : clave;
    return { tipo, desde: iso(desde), hasta: iso(ayer ? clave : sumarDias(clave, 1)), clave };
}

export function etiquetasDia(ahoraMs = Date.now()) {
    const clave = hoyMx(ahoraMs);
    const corta = c => fechaCortaMx(inicioDiaMx(c));
    return { hoy: 'Hoy, ' + corta(clave), ayer: 'Ayer, ' + corta(sumarDias(clave, -1)), semana: 'Últimos 7 días' };
}

export function enRango(valor, rango) {
    const t = typeof valor === 'number' ? valor : Date.parse(valor);
    return !!rango && Number.isFinite(t) && t >= Date.parse(rango.desde) && t < Date.parse(rango.hasta);
}
