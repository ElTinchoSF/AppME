#!/usr/bin/env node
/**
 * Tests golden del generador de notas FBCB-UNL.
 *
 * Extrae el código REAL de index.html (las plantillas, sus helpers y el
 * sanitizador de destinatario) y lo ejecuta en un módulo aislado, sin
 * dependencias de red ni de npm.
 *
 * Uso:
 *   node test/run.js            Compara la salida actual contra test/golden/
 *   node test/run.js --update   Regenera los golden desde el código actual
 *
 * Exit 0 = todo OK; exit 1 = fallas (imprime el diff).
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.join(__dirname, '..');
const RUTA_HTML = path.join(RAIZ, 'index.html');
const DIR_GOLDEN = path.join(__dirname, 'golden');
const ACTUALIZAR = process.argv.includes('--update');

let api;

/* ==================================================================
 * 1. EXTRACCIÓN DEL CÓDIGO REAL DE index.html
 * ================================================================== */

function cargarScriptInline() {
  const html = fs.readFileSync(RUTA_HTML, 'utf8');
  const bloques = [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/gi)];
  if (bloques.length !== 1) {
    throw new Error(`Se esperaba 1 bloque <script> inline en index.html y hay ${bloques.length}`);
  }
  return bloques[0][1];
}

function idxLinea(lineas, needle, desde) {
  for (let i = desde || 0; i < lineas.length; i++) {
    if (lineas[i].includes(needle)) return i;
  }
  throw new Error(`No se encontró la línea que contiene: ${needle}`);
}

/** Extrae desde la línea que contiene `needle` hasta la línea exacta `cerrador`. */
function extraerBloque(lineas, needle, cerrador, desde) {
  const i0 = idxLinea(lineas, needle, desde);
  for (let i = i0 + 1; i < lineas.length; i++) {
    if (lineas[i] === cerrador) return lineas.slice(i0, i + 1).join('\n');
  }
  throw new Error(`No se encontró el cierre "${cerrador}" para: ${needle}`);
}

function extraerTodo() {
  const lineas = cargarScriptInline().split('\n');
  const partes = [];

  // Constantes (el orden importa: CARRERAS_FBCB se lee al crear ASUNTOS_CONFIG)
  partes.push(lineas[idxLinea(lineas, 'const MESES = [')].trim());
  partes.push(extraerBloque(lineas, 'const AUTHORITIES = [', '  ];'));
  partes.push(extraerBloque(lineas, 'const CARRERAS_FBCB = [', '  ];'));
  partes.push(extraerBloque(lineas, 'const ASUNTOS_CONFIG = {', '  };'));

  // Helpers usados por las plantillas
  for (const fn of [
    'function formatearFecha(',
    'function parrafoMotivo(',
    'function parrafoDocumentacion(',
    'function formatearListaAsignaturas(',
    'function generateCuerpo(',
    'function renderDestinatarioHtml(',
    'function sanitizarNodoDestinatario(',
    'function sanitizarDestinatarioHtml(',
  ]) {
    partes.push(extraerBloque(lineas, fn, '  }'));
  }

  // Constantes del sanitizador (una sola línea cada una)
  partes.push(lineas[idxLinea(lineas, 'const TAGS_DESTINATARIO_OK =')].trim());
  partes.push(lineas[idxLinea(lineas, 'const TAGS_DESTINATARIO_PELIGROSA =')].trim());

  return partes.join('\n\n');
}

/* ==================================================================
 * 2. DOM MÍNIMO PARA EL TEST DEL SANITIZADOR
 * (Node no trae DOMParser; esto es solo para el harness de tests)
 * ================================================================== */

const VOID_TAGS = new Set(['BR', 'IMG', 'INPUT', 'HR', 'META', 'LINK', 'AREA', 'BASE', 'COL', 'EMBED', 'SOURCE', 'TRACK', 'WBR']);

function decodificarEntidades(s) {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&'); // & al final para no re-decodificar
}

function escapearTexto(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function escapearAtributo(s) {
  return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
}

class NodoPrueba {
  constructor(nodeType, tagName) {
    this.nodeType = nodeType;
    if (tagName) this.tagName = tagName;
    this.childNodes = [];
    this.attrs = [];
    this.data = '';
  }
  getAttribute(nombre) {
    const a = this.attrs.find((x) => x.name === nombre);
    return a ? a.value : null;
  }
  setAttribute(nombre, valor) {
    const a = this.attrs.find((x) => x.name === nombre);
    if (a) a.value = valor;
    else this.attrs.push({ name: nombre, value: valor });
  }
  appendChild(nodo) {
    if (nodo.nodeType === 11) {
      // fragmento: se mueven sus hijos
      while (nodo.childNodes.length) this.childNodes.push(nodo.childNodes.shift());
    } else {
      this.childNodes.push(nodo);
    }
    return nodo;
  }
  get innerHTML() {
    return this.childNodes.map(serializar).join('');
  }
}

function serializar(nodo) {
  if (nodo.nodeType === 3) return escapearTexto(nodo.data);
  if (nodo.nodeType !== 1) return ''; // comentarios y demás: no se serializan
  const tag = nodo.tagName.toLowerCase();
  const attrs = nodo.attrs.map((a) => ` ${a.name}="${escapearAtributo(a.value)}"`).join('');
  if (VOID_TAGS.has(nodo.tagName)) return `<${tag}${attrs}>`;
  return `<${tag}${attrs}>` + nodo.childNodes.map(serializar).join('') + `</${tag}>`;
}

function agregarTexto(padre, texto) {
  if (!texto) return;
  texto = decodificarEntidades(texto);
  const ultimo = padre.childNodes[padre.childNodes.length - 1];
  if (ultimo && ultimo.nodeType === 3) ultimo.data += texto;
  else {
    const t = new NodoPrueba(3);
    t.data = texto;
    padre.childNodes.push(t);
  }
}

function parsearAtributos(cadena, elem) {
  const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*(?:=\s*("[^"]*"|'[^']*'|[^\s"'=<>`]+))?/g;
  let m;
  while ((m = re.exec(cadena)) !== null) {
    let valor = m[2] || '';
    if (valor.startsWith('"') || valor.startsWith("'")) valor = valor.slice(1, -1);
    elem.setAttribute(m[1], decodificarEntidades(valor));
  }
}

function parsearHTML(html) {
  const raiz = new NodoPrueba(1, 'BODY');
  const pila = [raiz];
  let i = 0;
  while (i < html.length) {
    const lt = html.indexOf('<', i);
    if (lt === -1) {
      agregarTexto(pila[pila.length - 1], html.slice(i));
      break;
    }
    if (lt > i) agregarTexto(pila[pila.length - 1], html.slice(i, lt));
    if (html.startsWith('<!--', lt)) {
      const fin = html.indexOf('-->', lt + 4);
      const comentario = new NodoPrueba(8);
      pila[pila.length - 1].childNodes.push(comentario);
      i = fin === -1 ? html.length : fin + 3;
      continue;
    }
    const gt = html.indexOf('>', lt);
    if (gt === -1) {
      agregarTexto(pila[pila.length - 1], html.slice(lt));
      break;
    }
    const interior = html.slice(lt + 1, gt);
    if (interior.startsWith('/')) {
      const nombre = interior.slice(1).trim().toUpperCase();
      for (let k = pila.length - 1; k > 0; k--) {
        if (pila[k].tagName === nombre) {
          pila.length = k;
          break;
        }
      }
      i = gt + 1;
      continue;
    }
    const autoCierre = interior.endsWith('/');
    const cuerpo = autoCierre ? interior.slice(0, -1) : interior;
    const m = /^([a-zA-Z][a-zA-Z0-9-]*)/.exec(cuerpo);
    if (!m) {
      agregarTexto(pila[pila.length - 1], '<');
      i = lt + 1;
      continue;
    }
    const nombre = m[1].toUpperCase();
    const elem = new NodoPrueba(1, nombre);
    parsearAtributos(cuerpo.slice(m[1].length), elem);
    pila[pila.length - 1].childNodes.push(elem);
    if (!VOID_TAGS.has(nombre) && !autoCierre) pila.push(elem);
    i = gt + 1;
  }
  return raiz;
}

class DOMParserPrueba {
  parseFromString(cadena) {
    const body = parsearHTML(String(cadena));
    return {
      body,
      createElement(tag) {
        return new NodoPrueba(1, String(tag).toUpperCase());
      },
      createDocumentFragment() {
        return new NodoPrueba(11);
      },
    };
  }
}

/* ==================================================================
 * 3. CARGA DEL MÓDULO BAJO TEST
 * ================================================================== */

function cargarAPI() {
  const fuentes = extraerTodo();
  const codigo = fuentes + '\n\nvar __api = {\n' +
    '  ASUNTOS_CONFIG: ASUNTOS_CONFIG,\n' +
    '  CARRERAS_FBCB: CARRERAS_FBCB,\n' +
    '  AUTHORITIES: AUTHORITIES,\n' +
    '  generateCuerpo: generateCuerpo,\n' +
    '  renderDestinatarioHtml: renderDestinatarioHtml,\n' +
    '  sanitizarDestinatarioHtml: sanitizarDestinatarioHtml,\n' +
    '};\n';
  const sandbox = { DOMParser: DOMParserPrueba, console };
  vm.runInNewContext(codigo, sandbox, { filename: 'index.html(extraido)' });
  return sandbox.__api;
}

/* ==================================================================
 * 4. CONSTRUCCIÓN DE ENTRADAS Y GOLDEN
 * ================================================================== */

function valorDeEjemplo(campo) {
  switch (campo.tipo) {
    case 'select':
      return campo.opciones && campo.opciones.length ? campo.opciones[0] : 'Opción de prueba';
    case 'textarea':
      return 'Primera línea de prueba\nSegunda línea de prueba';
    case 'date':
      return '2026-05-10';
    default:
      return 'Valor de prueba';
  }
}

function construirDatos(config, completo) {
  const datos = {};
  for (const campo of config.campos) {
    const obligatorio = config.obligatorios.indexOf(campo.id) !== -1;
    if (!completo && !obligatorio) continue;
    datos[campo.id] = valorDeEjemplo(campo);
  }
  return datos;
}

function slug(asunto) {
  return asunto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function renderGolden(asunto, config) {
  const casoA = construirDatos(config, false);
  const casoB = construirDatos(config, true);
  const salidaA = api.generateCuerpo(asunto, casoA);
  const salidaB = api.generateCuerpo(asunto, casoB);
  // Una salida vacía nunca se pinea ni se aprueba: el golden quedaría en
  // blanco y la comparación posterior podría pasar en falso.
  const vacios = [salidaA, salidaB]
    .map(function (s, i) { return typeof s !== 'string' || s.trim() === '' ? (i === 0 ? 'A' : 'B') : null; })
    .filter(Boolean);
  if (vacios.length) {
    const err = new Error(`generateCuerpo devolvió salida vacía para "${asunto}" (caso ${vacios.join(', caso ')})`);
    err.esperadoDeNegocio = true; // el catch del harness lo distingue de un bug real
    throw err;
  }
  return (
    `# Asunto: ${asunto}\n\n` +
    `## Caso A — solo campos obligatorios\n` +
    `Datos: ${JSON.stringify(casoA, null, 2)}\n` +
    `--- salida ---\n${salidaA}\n\n` +
    `## Caso B — todos los campos\n` +
    `Datos: ${JSON.stringify(casoB, null, 2)}\n` +
    `--- salida ---\n${salidaB}\n`
  );
}

/* ==================================================================
 * 5. CASOS DEL SANITIZADOR (S6)
 * ================================================================== */

const CASOS_SANITIZADOR = [
  {
    nombre: 'script eliminado junto con su contenido',
    entrada: '<script>alert(1)</script>hola',
    esperado: 'hola',
  },
  {
    nombre: 'atributo de evento eliminado, etiqueta conservada',
    entrada: '<span onclick="peligro()">texto</span>',
    esperado: '<span>texto</span>',
  },
  {
    nombre: 'img fuera de la allowlist: se desarma sin atributos',
    entrada: '<img src=x onerror=alert(1)>',
    esperado: '',
  },
  {
    nombre: 'enlace javascript: fuera de la allowlist: se conserva solo el texto',
    entrada: '<a href="javascript:alert(1)">clic</a>',
    esperado: 'clic',
  },
  {
    nombre: 'iframe eliminado con su contenido',
    entrada: '<iframe src="http://evil.example"></iframe>ok',
    esperado: 'ok',
  },
  {
    nombre: 'svg eliminado con su contenido',
    entrada: '<svg><script>alert(1)</script></svg>',
    esperado: '',
  },
  {
    nombre: 'comentario HTML eliminado',
    entrada: 'a<!-- oculto -->b',
    esperado: 'ab',
  },
  {
    nombre: 'etiqueta desconocida se desarma conservando el texto',
    entrada: '<marquee>texto</marquee>',
    esperado: 'texto',
  },
  {
    nombre: 'strong con atributo peligroso: conserva etiqueta y texto',
    entrada: '<strong onmouseover="x()">ok</strong>',
    esperado: '<strong>ok</strong>',
  },
  {
    nombre: 'estilo exacto de la plantilla conservado',
    entrada: '<span style="font-size:12px;color:#666;">(FBCB — UNL)</span>',
    esperado: '<span style="font-size:12px;color:#666;">(FBCB — UNL)</span>',
  },
  {
    nombre: 'estilo arbitrario eliminado',
    entrada: '<span style="position:fixed;top:0">x</span>',
    esperado: '<span>x</span>',
  },
  {
    nombre: 'placeholder de la plantilla conservado',
    entrada: '<span class="placeholder">[Seleccione un destinatario]</span>',
    esperado: '<span class="placeholder">[Seleccione un destinatario]</span>',
  },
  {
    nombre: 'entidades preservadas en el texto',
    entrada: '<strong>María &amp; José</strong>',
    esperado: '<strong>María &amp; José</strong>',
  },
];

/* ==================================================================
 * 6. EJECUCIÓN
 * ================================================================== */

function diffLineas(esperado, obtenido, contexto) {
  const a = esperado.split('\n');
  const b = obtenido.split('\n');
  const max = Math.max(a.length, b.length);
  for (let i = 0; i < max; i++) {
    if (a[i] !== b[i]) {
      return (
        `  primer diff en la línea ${i + 1} (${contexto}):\n` +
        `    esperado: ${JSON.stringify(a[i] === undefined ? '<fin de archivo>' : a[i])}\n` +
        `    obtenido: ${JSON.stringify(b[i] === undefined ? '<fin de archivo>' : b[i])}`
      );
    }
  }
  return '  (sin diff de líneas)';
}

function main() {
  api = cargarAPI();

  const asuntos = Object.keys(api.ASUNTOS_CONFIG);
  const fallos = [];

  // --- conteo fijo: 13 asuntos ---
  if (asuntos.length !== 13) {
    fallos.push(`Se esperaban 13 asuntos en ASUNTOS_CONFIG y hay ${asuntos.length}. ` +
      'Si el catálogo cambió a propósito, agregue/actualice los golden con --update.');
  }

  // --- golden por asunto ---
  if (ACTUALIZAR) fs.mkdirSync(DIR_GOLDEN, { recursive: true });
  let coinciden = 0;
  const pendientes = [];
  const fallosGeneracion = [];
  for (const asunto of asuntos) {
    const config = api.ASUNTOS_CONFIG[asunto];
    const archivo = path.join(DIR_GOLDEN, slug(asunto) + '.txt');
    let obtenido;
    try {
      obtenido = renderGolden(asunto, config);
    } catch (e) {
      fallos.push(e.message);           // reporte general (también en modo --update)
      fallosGeneracion.push(e.message); // puerta de escritura de --update
      // Solo los errores marcados como esperados son fallos de negocio; cualquier
      // otra excepción es un bug del harness y conserva su stack en stderr.
      if (!(e && e.esperadoDeNegocio)) {
        console.error(e.stack || e);
      }
      continue;
    }

    if (ACTUALIZAR) {
      // Escritura en dos fases (abajo): nada se persiste hasta que todas las
      // plantillas generan sin error, para no dejar el set a medias.
      pendientes.push({ archivo: archivo, nombre: slug(asunto), texto: obtenido });
      continue;
    }

    if (!fs.existsSync(archivo)) {
      fallos.push(`Falta el golden para "${asunto}" (${path.relative(RAIZ, archivo)}). Ejecute: node test/run.js --update`);
      continue;
    }
    const esperado = fs.readFileSync(archivo, 'utf8');
    if (esperado === obtenido) {
      coinciden++;
    } else {
      fallos.push(`Salida distinta del golden para "${asunto}":\n${diffLineas(esperado, obtenido, slug(asunto))}`);
    }
  }

  // --- sanitizador (S6) ---
  let sanitOK = 0;
  const autoridadFbcb = api.AUTHORITIES.find((a) => a.ambito === 'FBCB');
  const autoridadRectorado = api.AUTHORITIES.find((a) => a.ambito !== 'FBCB');
  const roundTrips = [
    { nombre: 'round-trip plantilla FBCB', html: api.renderDestinatarioHtml(autoridadFbcb) },
    { nombre: 'round-trip plantilla Rectorado', html: api.renderDestinatarioHtml(autoridadRectorado) },
    { nombre: 'round-trip placeholder', html: api.renderDestinatarioHtml(undefined) },
  ];
  for (const rt of roundTrips) {
    const salida = api.sanitizarDestinatarioHtml(rt.html);
    if (salida === rt.html) sanitOK++;
    else fallos.push(`Sanitizador — ${rt.nombre} cambió el HTML de la plantilla:\n${diffLineas(rt.html, salida, rt.nombre)}`);
  }
  for (const caso of CASOS_SANITIZADOR) {
    const salida = api.sanitizarDestinatarioHtml(caso.entrada);
    if (salida === caso.esperado) sanitOK++;
    else fallos.push(`Sanitizador — ${caso.nombre}:\n${diffLineas(caso.esperado, salida, caso.nombre)}\n  entrada: ${JSON.stringify(caso.entrada)}`);
  }

  // --- reporte ---
  if (ACTUALIZAR) {
    // Solo un fallo de GENERACIÓN bloquea la escritura: un aviso previo (p.ej.
    // el conteo de asuntos) no impide regenerar los golden.
    if (fallosGeneracion.length) {
      console.log(`\nNo se reescribe ningún golden: ${fallosGeneracion.length} plantilla(s) fallaron al generarse — test/golden/ conserva el set anterior.`);
      for (const f of fallosGeneracion) console.log(`✗ ${f}`);
      return 1;
    }
    for (const p of pendientes) {
      fs.writeFileSync(p.archivo, p.texto, 'utf8');
      console.log(`  ✓ golden escrito: test/golden/${p.nombre}.txt`);
    }
    console.log(`\nGolden regenerados: ${pendientes.length}/${asuntos.length} asuntos en test/golden/`);
    if (fallos.length) {
      console.log(`\nAvisos (${fallos.length}):`);
      for (const f of fallos) console.log(`✗ ${f}`);
      return 1;
    }
    console.log('Ahora ejecute: node test/run.js');
    return 0;
  }

  // --- check del sanitizador en un DOM de navegador real (el parser del
  // harness es artesanal; este paso lo contrasta contra el navegador) ---
  const nav = require('./browser-check').ejecutarCheckNavegador();
  if (nav.estado === 'falla') {
    fallos.push(nav.resumen + (nav.detalles ? '\n' + nav.detalles : ''));
  }

  console.log(`Plantillas: ${coinciden}/${asuntos.length} asuntos coinciden con test/golden/`);
  console.log(`Sanitizador: ${sanitOK}/${roundTrips.length + CASOS_SANITIZADOR.length} casos OK`);
  console.log(nav.resumen);

  if (fallos.length) {
    console.log(`\nFALLAS (${fallos.length}):`);
    for (const f of fallos) console.log(`✗ ${f}`);
    return 1;
  }
  console.log('\nOK — todos los tests pasaron.');
  return 0;
}

module.exports = { extraerTodo, CASOS_SANITIZADOR };

if (require.main === module) {
  process.exitCode = main();
}
