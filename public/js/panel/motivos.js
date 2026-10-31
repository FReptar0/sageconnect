import { limiteLegible } from './formatos.js';

const LIM = '(\\d+m(?: \\d+s)?|\\d+s)';
const AGOTADO = 'tiempo agotado';
const TABLA = [
    [RegExp('^Step timeout after ' + LIM), x => 'el paso no terminó en ' + limiteLegible(x[1]), AGOTADO],
    [/timeout of (\d+)ms exceeded/, x => 'el portal no respondió en ' + limiteLegible(x[1] + 'ms'), 'sin respuesta del portal'],
    [/Request failed with status code (\d+)/, x => 'el portal respondió con el error ' + x[1], x => 'error ' + x[1] + ' del portal'],
    [RegExp('^Child process timeout after ' + LIM), x => 'el registro en Sage no terminó en ' + limiteLegible(x[1]) + ' y se detuvo', AGOTADO],
    [/Child process failed with code (-?\w+)/, x => 'el registro en Sage terminó con el código ' + x[1], x => 'código ' + x[1]],
    [/^Timeout$/, 'se agotó el tiempo máximo de la ejecución', 'tiempo máximo agotado'],
    [/^ManualForceRelease$/, 'se liberó a mano', 'liberada a mano'],
    // INCOMPLETE_STEPS_TEXT de HistoryStore.js (25-22): solo el texto exacto.
    [/^Pasos incompletos: la ejecución siguió después de soltar el candado$/, 'la ejecución siguió después de soltar el candado', 'pasos sin registrar']
];

function motivo(mensaje, i, vacio, otro) {
    const t = String(mensaje ?? '').replace(/\s—\s*step=[\s\S]*$/, '').trim();
    if (!t) return vacio;
    for (const f of TABLA) {
        const x = f[0].exec(t);
        if (x) return typeof f[i] === 'function' ? f[i](x) : f[i];
    }
    return otro(t);
}

export function recortar(texto, n) {
    const t = String(texto ?? '');
    return t.length > n ? t.slice(0, n) + '…' : t;
}

export function motivoLargo(mensaje) {
    return motivo(mensaje, 1, 'sin detalle del error', t => t);
}

export function motivoCorto(mensaje) {
    return motivo(mensaje, 2, 'sin detalle', t => recortar(t, 32));
}

export function ocultarIdsEmpresa(texto, empresas) {
    let t = String(texto ?? '');
    for (const e of Array.isArray(empresas) ? empresas : []) {
        if (e && e.id) t = t.split(String(e.id)).join(String(e.base ?? ''));
    }
    return t;
}
