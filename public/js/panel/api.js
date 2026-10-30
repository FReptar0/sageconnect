export function resolverLlave() {
    const meta = document.querySelector('meta[name="x-app-key"]');
    try {
        return (meta && meta.getAttribute('content')) || localStorage.getItem('sageconnect_api_key');
    } catch (e) {
        return null;
    }
}

const llamar = (url, method, senal) => {
    const llave = resolverLlave();
    return fetch(url, { method, headers: llave ? { 'x-api-key': llave } : {}, signal: senal });
};
const leerJson = (res) => res.json().catch(() => null);

export async function pedir(url, { method = 'GET', senal } = {}) {
    try {
        const res = await llamar(url, method, senal);
        const cuerpo = await leerJson(res);
        const hora = res.ok && cuerpo && cuerpo.meta && cuerpo.meta.timestamp;
        return { ok: res.ok, status: res.status, cuerpo, hora: hora || null };
    } catch (e) {
        return { ok: false, status: 0, cuerpo: null, hora: null };
    }
}

export const disparar = senal => pedir('/api/schedule/background-cycle/trigger', { method: 'POST', senal });

const csv = (ok, status, extra) => ({ ok, status, blob: null, nombre: null, mensaje: null, ...extra });

export async function pedirCsv(params, senal) {
    try {
        const res = await llamar('/api/schedule/history/export?' + new URLSearchParams(params), 'GET', senal);
        if (!res.ok) {
            const cuerpo = await leerJson(res);
            const primero = cuerpo && Array.isArray(cuerpo.errors) ? cuerpo.errors[0] : null;
            return csv(false, res.status, { mensaje: typeof primero === 'string' ? primero : null });
        }
        const m = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') || '');
        return csv(true, res.status, { blob: await res.blob(), nombre: m ? m[1] : 'historial-ejecuciones.csv' });
    } catch (e) {
        return csv(false, 0);
    }
}

export function descargar(blob, nombre) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = nombre;
    a.click();
    URL.revokeObjectURL(a.href);
}
