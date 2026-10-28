/**
 * Integridad de la librería de interfaz copiada en public/js/vendor/ (fase 25, D-01).
 *
 * Preact 10.29.8 y htm 3.1.1 se copiaron sin editar desde los tarballs oficiales de
 * registry.npmjs.org. Los valores de abajo son los registrados en 25-UI-SPEC.md
 * «Registry Safety». Si esta prueba falla, alguien editó o reemplazó un archivo de la
 * librería: no se "arregla" cambiando el valor esperado; se repite la revisión de la
 * UI-SPEC antes de usar el archivo nuevo.
 */

const { describe, test, expect } = require('@jest/globals');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const VENDOR = path.join(__dirname, '..', '..', 'public', 'js', 'vendor');

const ESPERADOS = [
    {
        id: 'V-01',
        archivo: 'preact.module.js',
        bytes: 11693,
        sha256: 'c30e721ebfdc6e2ad4c18c14d2dfb82667829c8aec27de1207774e3fc16858a8',
    },
    {
        id: 'V-02',
        archivo: 'hooks.module.js',
        bytes: 3647,
        sha256: 'a6ee626f2d01570592dd569a792e3f050154aa02890eead8c223fa3ed5aa3d5a',
    },
    {
        id: 'V-03',
        archivo: 'htm.module.js',
        bytes: 1207,
        sha256: 'ab33dd3f38059b9be4d5f5350128eefb2356639c4e0bbe9d9e8b3ba75847e9e4',
    },
];

describe('Librería copiada en public/js/vendor (D-01)', () => {
    for (const e of ESPERADOS) {
        test(`${e.id}: ${e.archivo} conserva su tamaño y su SHA-256 registrados`, () => {
            const contenido = fs.readFileSync(path.join(VENDOR, e.archivo));
            const sha256 = crypto.createHash('sha256').update(contenido).digest('hex');

            expect(contenido.length).toBe(e.bytes);
            expect(sha256).toBe(e.sha256);
        });
    }
});
