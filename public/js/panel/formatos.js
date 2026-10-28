export const ZONA = 'America/Mexico_City';
const SIN = '—';
const D = '2-digit';
const FMT = new Intl.DateTimeFormat('es-MX', { timeZone: ZONA, hourCycle: 'h23', year: 'numeric', month: D, day: D, hour: D, minute: D, second: D });
let OFF;
try {
    OFF = new Intl.DateTimeFormat('en-US', { timeZone: ZONA, timeZoneName: 'longOffset' });
} catch (e) {}

export function partesMx(v) {
    const t = v instanceof Date ? v.getTime() : typeof v === 'number' ? v : Date.parse(v);
    if (!Number.isFinite(t)) return null;
    const p = {};
    for (const x of FMT.formatToParts(t)) p[x.type] = x.value;
    return { anio: p.year, mes: p.month, dia: p.day, hora: p.hour, minuto: p.minute, segundo: p.second };
}

const con = (fn, no = SIN) => v => {
    const p = partesMx(v);
    return p ? fn(p) : no;
};
const hm = p => p.hora + ':' + p.minuto;
const hms = p => hm(p) + ':' + p.segundo;
const dm = p => p.dia + '/' + p.mes;
export const horaMx = con(hms);
export const horaCortaMx = con(hm);
export const fechaCortaMx = con(dm);
export const fechaHoraMx = con(p => dm(p) + ' ' + hms(p));
export const fechaCompletaMx = con(p => dm(p) + '/' + p.anio + ' ' + hms(p));
export const claveDiaMx = con(p => p.anio + '-' + p.mes + '-' + p.dia, null);

const d2 = n => String(n).padStart(2, '0');
const horas = m => Math.floor(m / 60) + ' h ' + d2(m % 60) + ' min';

export function duracion(ms) {
    if (!Number.isFinite(ms) || ms < 0) return SIN;
    const s = Math.floor(ms / 1000);
    const m = Math.floor(s / 60);
    return s < 60 ? s + ' s' : m < 60 ? m + ' min ' + d2(s % 60) + ' s' : horas(m);
}

export function duracionFutura(ms) {
    if (!Number.isFinite(ms)) return SIN;
    if (ms <= 0) return 'ahora';
    const m = Math.ceil(ms / 60000);
    return ms < 60000 ? 'en menos de 1 min' : 'en ' + (m < 60 ? m + ' min' : horas(m));
}

export function limiteLegible(texto) {
    const t = String(texto ?? '').trim();
    const ms = /^(\d+)ms$/.exec(t);
    if (ms) return Math.round(ms[1] / 1000) + ' s';
    return t.replace(/(\d+)m\b/g, '$1 min').replace(/(\d+)s\b/g, '$1 s');
}

export function compensacionMx(fecha) {
    try {
        const p = OFF.formatToParts(fecha).find(x => x.type === 'timeZoneName');
        const m = /^GMT([+\-\u2212])(\d\d:\d\d)$/.exec(p.value);
        return m ? 'UTC' + (m[1] === '+' ? '+' : '\u2212') + m[2] : '';
    } catch (e) {
        return '';
    }
}
