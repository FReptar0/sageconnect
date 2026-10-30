/**
 * Ciclo de cada petición del panel: tope por tipo, registro de las que están en
 * vuelo y una sola consulta de estado a la vez. Sin DOM ni temporizadores: el
 * tick de 3.5 s de app.js cancela las que pasaron su tope.
 */
export const TOPES = Object.freeze({ estado: 3000, otro: 10000, csv: 30000 });

const tope = t => Object.prototype.hasOwnProperty.call(TOPES, t) ? TOPES[t] : TOPES.otro;

export function crearVuelos() {
    const vuelos = new Set();
    const quitar = (f) => {
        let k = 0;
        for (const e of [...vuelos]) if (f(e)) { vuelos.delete(e); e.c.abort(); k++; }
        return k;
    };
    return {
        abrir(tipo, ahoraMs) {
            const e = { tipo, vence: ahoraMs + tope(tipo), c: new AbortController() };
            vuelos.add(e);
            return { senal: e.c.signal, cerrar: () => { vuelos.delete(e); } };
        },
        vencer: ahoraMs => quitar(e => ahoraMs >= e.vence),
        cancelar: tipo => quitar(e => !tipo || e.tipo == tipo),
        cuantos: tipo => [...vuelos].filter(e => !tipo || e.tipo == tipo).length
    };
}

export async function conTope(v, tipo, ahoraMs, f) {
    const e = v.abrir(tipo, ahoraMs);
    try {
        return await f(e.senal);
    } finally {
        e.cerrar();
    }
}

export function unaALaVez(f) {
    let vuelo = 0, otra = 0;
    return async () => {
        if (vuelo) return void (otra = 1);
        vuelo = 1;
        do {
            otra = 0;
            try {
                await f();
            } catch {}
        } while (otra);
        vuelo = 0;
    };
}
