// Formatos en hora de México (D-07): siempre por partes, nunca la salida unida de es-MX.
export const ZONA = 'America/Mexico_City';
const SIN = '—';
const FMT = new Intl.DateTimeFormat('es-MX', { timeZone: ZONA, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
let OFF = null;
try {
    OFF = new Intl.DateTimeFormat('en-US', { timeZone: ZONA, timeZoneName: 'longOffset' });
} catch (e) {
    OFF = null;
}

export function partesMx(valor) {
    if (valor === null || valor === undefined || valor === '') return null;
    const t = valor instanceof Date ? valor.getTime() : typeof valor === 'number' ? valor : Date.parse(valor);
    if (!Number.isFinite(t)) return null;
    const p = {};
    for (const x of FMT.formatToParts(t)) p[x.type] = x.value;
    return { anio: p.year, mes: p.month, dia: p.day, hora: p.hour, minuto: p.minute, segundo: p.second };
}

const con = (v, fn) => {
    const p = partesMx(v);
    return p ? fn(p) : SIN;
};
const hm = p => p.hora + ':' + p.minuto;
const hms = p => hm(p) + ':' + p.segundo;
const dm = p => p.dia + '/' + p.mes;

export const horaMx = v => con(v, hms);
export const horaCortaMx = v => con(v, hm);
export const fechaCortaMx = v => con(v, dm);
export const fechaHoraMx = v => con(v, p => dm(p) + ' ' + hms(p));
export const fechaCompletaMx = v => con(v, p => dm(p) + '/' + p.anio + ' ' + hms(p));

export function claveDiaMx(v) {
    const p = partesMx(v);
    return p ? p.anio + '-' + p.mes + '-' + p.dia : null;
}

const d2 = n => String(n).padStart(2, '0');
const esMs = ms => typeof ms === 'number' && Number.isFinite(ms);
const horas = m => Math.floor(m / 60) + ' h ' + d2(m % 60) + ' min';

export function duracion(ms) {
    if (!esMs(ms) || ms < 0) return SIN;
    const s = Math.floor(ms / 1000);
    if (s < 60) return s + ' s';
    const m = Math.floor(s / 60);
    return m < 60 ? m + ' min ' + d2(s % 60) + ' s' : horas(m);
}

export function duracionFutura(ms) {
    if (!esMs(ms)) return SIN;
    if (ms <= 0) return 'ahora';
    if (ms < 60000) return 'en menos de 1 min';
    const m = Math.ceil(ms / 60000);
    return 'en ' + (m < 60 ? m + ' min' : horas(m));
}

// Límite como lo escribe el servidor: 5m, 42s, 14m 32s o 30000ms.
export function limiteLegible(texto) {
    const t = String(texto == null ? '' : texto).trim();
    const ms = /^(\d+)ms$/.exec(t);
    if (ms) return Math.round(Number(ms[1]) / 1000) + ' s';
    return t.replace(/(\d+)m\b/g, '$1 min').replace(/(\d+)s\b/g, '$1 s');
}

export function compensacionMx(fecha) {
    try {
        const p = OFF && OFF.formatToParts(fecha).find(x => x.type === 'timeZoneName');
        const m = p && /^GMT([+\-−])(\d{2}:\d{2})$/.exec(p.value);
        return m ? 'UTC' + (m[1] === '+' ? '+' : '−') + m[2] : '';
    } catch (e) {
        return '';
    }
}
