const fs = require('fs');
const path = require('path');

/**
 * Versión y build instalados (fase 25, D-18).
 *
 * Se llama una sola vez al cargar el módulo que la usa; no abre nada que haya
 * que cerrar. Nunca lanza: el campo que no se pueda leer queda en null.
 */

const SHA_RE = /^[0-9a-f]{40}$/i;
const REF_RE = /^ref: (refs\/[A-Za-z0-9._/-]+)$/;
const PACKED_REFS_MAX_BYTES = 1024 * 1024;

function readVersion(rootDir) {
    try {
        const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
        return typeof pkg.version === 'string' ? pkg.version : null;
    } catch (_e) {
        return null;
    }
}

function shortSha(value) {
    const sha = String(value || '').trim();
    return SHA_RE.test(sha) ? sha.slice(0, 7).toLowerCase() : null;
}

function readPackedRef(gitDir, ref) {
    const packedPath = path.join(gitDir, 'packed-refs');
    if (!fs.existsSync(packedPath) || fs.statSync(packedPath).size >= PACKED_REFS_MAX_BYTES) {
        return null;
    }
    const lines = fs.readFileSync(packedPath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
        const parts = line.trim().split(' ');
        if (parts.length === 2 && parts[1] === ref) {
            return shortSha(parts[0]);
        }
    }
    return null;
}

function readBuild(rootDir) {
    try {
        const gitDir = path.join(rootDir, '.git');
        // Un worktree (.git como archivo) o una carpeta sin git dan null.
        if (!fs.statSync(gitDir).isDirectory()) {
            return null;
        }
        const head = fs.readFileSync(path.join(gitDir, 'HEAD'), 'utf8').trim();
        if (SHA_RE.test(head)) {
            return shortSha(head);
        }
        const match = REF_RE.exec(head);
        if (!match || match[1].includes('..')) {
            return null;
        }
        const ref = match[1];
        const loosePath = path.join(gitDir, ref);
        if (fs.existsSync(loosePath)) {
            const loose = shortSha(fs.readFileSync(loosePath, 'utf8'));
            if (loose) {
                return loose;
            }
        }
        return readPackedRef(gitDir, ref);
    } catch (_e) {
        return null;
    }
}

/**
 * @param {string} rootDir - Carpeta del servicio (donde están package.json y .git).
 * @returns {{version: string|null, build: string|null}}
 */
function readBuildInfo(rootDir) {
    if (typeof rootDir !== 'string' || rootDir === '') {
        return { version: null, build: null };
    }
    return { version: readVersion(rootDir), build: readBuild(rootDir) };
}

/**
 * @param {string|undefined} url - URL del portal (nunca se devuelve).
 * @returns {'pruebas'|'produccion'}
 */
function portalEnvFromUrl(url) {
    return /sandbox/i.test(String(url || '')) ? 'pruebas' : 'produccion';
}

module.exports = { readBuildInfo, portalEnvFromUrl };
