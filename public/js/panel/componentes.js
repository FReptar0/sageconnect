// Mitad superior del panel (25-10). Componentes sin hooks; todo dato del servidor se pinta como texto (D-02).
import { html } from './vista.js';
import { IconoMarca, IconoServidor, IconoPlay, IconoSpinner, IconoAdvertencia, IconoInfo, IconoExito, IconoError, IconoCerrar } from './iconos.js';
import { duracion } from './formatos.js';
import { motivoCorto } from './motivos.js';

const PANEL = '/ejecucion.html';
const PASOS = 'Pasos de la ejecución';
// UI-SPEC A-01: en esta fase el nav solo lleva «Panel»; la fase siguiente agrega sus entradas a esta lista.
const SECCIONES = [['Panel', PANEL, 'page']];
const ENTORNO = { produccion: ['prod', 'Producción'], pruebas: ['pruebas', 'Pruebas'] };
const CONEXION = { espera: 'Conectando…', ok: 'En línea', mal: 'Sin conexión' };
const SUB = { pendiente: 'Pendiente', nocorrio: 'No corrió', sindatos: '—' };
const ICONO = { info: IconoInfo, exito: IconoExito, error: IconoError };

export function BarraSuperior({ info, conexion, horaServidor }) {
    const en = info && ENTORNO[info.portalEnv];
    return html`<header class="sc-barra"><a class="sc-marca" href=${PANEL}><span class="sc-marca__mosaico">${IconoMarca()}</span>SageConnect</a>
<nav class="sc-nav" aria-label="Secciones">${SECCIONES.map(([t, u, c]) => html`<a class="sc-nav__enlace" href=${u} aria-current=${c}>${t}</a>`)}</nav>
<div class="sc-barra__derecha">${en && html`<span class=${'sc-entorno sc-entorno--' + en[0]}><span class="sc-oculto">Entorno del portal: </span>${en[1]}</span>`}
${info && info.host && html`<span class="sc-servidor">${IconoServidor()}${info.host}</span>`}
<span class=${'sc-conexion sc-conexion--' + conexion}>${CONEXION[conexion]}</span>${horaServidor && html`<time class="sc-reloj">${horaServidor}</time>`}</div></header>`;
}

export const EncabezadoPagina = ({ subtitulo, empresa: m }) => html`<div class="sc-encabezado"><div><h1>Panel de ejecución</h1><p class="sc-subtitulo">${subtitulo}</p></div>
${m && html`<p class="sc-empresa">${m.etiqueta} <b>${m.valor}</b>${m.nombre && ' · ' + m.nombre}</p>`}</div>`;

export const BotonEjecutar = ({ etiqueta, deshabilitado: d, icono, onClick }) => html`<button type="button" class=${d ? 'sc-boton sc-boton--curso' : 'sc-boton'}
aria-disabled=${d ? 'true' : 'false'} onClick=${() => d || onClick()}>${icono == 'spinner' ? IconoSpinner() : IconoPlay()}${etiqueta}</button>`;

export const FranjaError = ({ partes }) => html`<div class="sc-franja">${IconoAdvertencia()}<div>${partes.map((p, i) => [i ? ' ' : '', p.fuerte ? html`<b>${p.texto}</b>` : p.texto])}</div></div>`;

export function BarraPasos({ derivado: d, ahoraMs, congelado }) {
    const sub = s => s.estado == 'correcto' ? duracion(s.duracionMs) : s.estado == 'curso' ? 'En curso · ' + duracion(ahoraMs - Date.parse(s.inicio))
        : s.estado == 'error' ? 'Error · ' + motivoCorto(s.error) : SUB[s.estado];
    const lista = (l, eti) => html`<div class="sc-pasos__lista" role="list" aria-label=${eti}>${l.map(s => html`<div key=${s.clave + '|' + s.empresaId} role="listitem"
title=${s.clave} class=${'sc-seg sc-seg--' + s.estado}><div class="sc-seg__barra"></div><span class="sc-seg__nombre"><span class="sc-oculto">Paso ${s.posicion} de ${d.total}: </span>${s.nombre}</span>
<span class="sc-seg__sub">${sub(s)}</span></div>`)}</div>`;
    const grupo = (t, l) => html`<div key=${t} class="sc-pasos__grupo" role="group" aria-label=${t}><div class="sc-pasos__grupo-titulo">${t}</div>${lista(l)}</div>`;
    return html`<div class=${congelado ? 'sc-congelado' : null}>${d.grupos.length > 1
        ? [...d.grupos.map((g, i) => grupo(g.base || 'Empresa ' + (i + 1), g.segmentos)), grupo('Al final', [d.importador])] : lista(d.segmentos, PASOS)}</div>`;
}

const meta = t => {
    const m = /^(Operación )(\S+)(.*)$/.exec(t);
    return m ? [m[1], html`<span class="sc-mono">${m[2]}</span>`, m[3]] : t;
};

export const TarjetaEstado = ({ estado: e, metadatos, boton, onEjecutar, franjaPartes, derivado, resumenPasos, enCurso, ahoraMs, congelado, mosaicos }) => html`<section
class="sc-tarjeta" aria-label="Estado de la ejecución"><div class="sc-estado"><div class="sc-estado__titulo"><h2><span class=${'sc-punto sc-punto--' + e.punto + (e.pulso ? ' sc-pulso' : '')}></span>${e.titulo}</h2>
<p class="sc-meta">${meta(metadatos)}</p></div><div class="sc-boton-caja"><${BotonEjecutar} ...${boton} onClick=${onEjecutar} /><p class="sc-ayuda">${e.ayuda}</p></div></div>
${franjaPartes && html`<${FranjaError} partes=${franjaPartes} />`}
<div class="sc-pasos"><div class="sc-pasos__cabecera"><h3>${PASOS}</h3><span class="sc-pasos__resumen">${resumenPasos}</span></div>
<${BarraPasos} derivado=${derivado} enCurso=${enCurso} ahoraMs=${ahoraMs} congelado=${congelado} /></div>${mosaicos}</section>`;

export function Avisos({ errores, info, onCerrar }) {
    const aviso = a => html`<div key=${a.id} class=${'sc-aviso sc-aviso--' + a.tipo} onKeyDown=${ev => ev.key == 'Escape' && onCerrar(a.id)}><div class="sc-aviso__cuerpo">${ICONO[a.tipo]()}
<div class="sc-aviso__texto"><span class="sc-aviso__titulo">${a.titulo}</span>${a.cuerpo}</div>
<button type="button" class="sc-aviso__cerrar" aria-label="Cerrar aviso" onClick=${() => onCerrar(a.id)}>${IconoCerrar()}</button></div>
${a.tipo != 'error' && html`<div class="sc-aviso__cuenta" onAnimationEnd=${ev => ev.animationName == 'cuenta' && onCerrar(a.id)}><div class="sc-aviso__relleno"></div></div>`}</div>`;
    return html`<div class="sc-avisos"><div class="sc-avisos__lista" aria-live="assertive" aria-atomic="false">${errores.map(aviso)}</div>
<div class="sc-avisos__lista" aria-live="polite" aria-atomic="false">${info.map(aviso)}</div></div>`;
}
