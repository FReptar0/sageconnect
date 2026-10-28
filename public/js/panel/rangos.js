import { partesMx, claveDiaMx, fechaCortaMx } from './formatos.js';

const deClave = c => {
    const [a, m, d] = c.split('-');
    return Date.UTC(a, m - 1, d);
};
const comoUtc = t => {
    const p = partesMx(t);
    return Date.UTC(p.anio, p.mes - 1, p.dia, p.hora, p.minuto, p.segundo);
};
const hoyMx = ahoraMs => claveDiaMx(ahoraMs) || claveDiaMx(Date.now());

export function inicioDiaMx(clave) {
    const g = deClave(clave);
    let t = g - (comoUtc(g) - g);
    t -= comoUtc(t) - g;
    return new Date(t);
}

export function sumarDias(clave, n) {
    return new Date(deClave(clave) + n * 864e5).toISOString().slice(0, 10);
}

export function rangoDia(tipo, ahoraMs = Date.now()) {
    const clave = hoyMx(ahoraMs);
    const iso = n => inicioDiaMx(sumarDias(clave, n)).toISOString();
    const [d, h] = tipo === 'ayer' ? [-1, 0] : [tipo === 'semana' ? -6 : 0, 1];
    return { tipo, desde: iso(d), hasta: iso(h), clave };
}

export function etiquetasDia(ahoraMs = Date.now()) {
    const clave = hoyMx(ahoraMs);
    const corta = n => fechaCortaMx(inicioDiaMx(sumarDias(clave, n)));
    return { hoy: 'Hoy, ' + corta(0), ayer: 'Ayer, ' + corta(-1), semana: 'Últimos 7 días' };
}

export function enRango(valor, rango) {
    const t = typeof valor === 'number' ? valor : Date.parse(valor);
    return !!rango && t >= Date.parse(rango.desde) && t < Date.parse(rango.hasta);
}
