#!/usr/bin/env node
/**
 * Check del sanitizador de destinatario en un DOM de navegador REAL (Chrome
 * headless). Cierra la brecha de fidelidad del parser artesanal de run.js:
 * los mismos casos y round-trips se ejecutan contra el DOMParser del
 * navegador, que es donde corre la app en producción.
 *
 * Uso:
 *   node test/browser-check.js     (también lo invoca test/run.js)
 *
 * Sin Chrome/Chromium/Edge/Brave se omite con aviso (exit 0 por separado;
 * test/run.js lo reporta en su resumen).
 */
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const CHROME_CANDIDATOS = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
];

function encontrarNavegador() {
  for (const ruta of CHROME_CANDIDATOS) {
    if (fs.existsSync(ruta)) return ruta;
  }
  for (const binario of ['google-chrome', 'chromium', 'chromium-browser']) {
    const r = spawnSync('which', [binario], { encoding: 'utf8' });
    if (r.status === 0 && r.stdout.trim()) return r.stdout.trim();
  }
  return null;
}

function escaparParaScript(texto) {
  // El extracto proviene del interior de un <script>: por construcción no
  // contiene "</script". Se inyecta tal cual.
  return texto;
}

function construirPagina(extracto, casos) {
  // "<" escapado como \u003c: un caso de prueba contiene "</script>" y
  // "<script>alert(1)</script>"; sin este escape el parser HTML cerraría el
  // bloque prematuramente y Chrome headless quedaría colgado en un alert.
  const casosJSON = JSON.stringify(casos).replace(/</g, '\\u003c');
  return `<!doctype html>
<html>
<head><meta charset="utf-8"><title>AppME — check del sanitizador</title></head>
<body>
<pre id="resultado"></pre>
<script>
${escaparParaScript(extracto)}
const CASOS = ${casosJSON};
const resultados = [];
function registrar(nombre, esperado, obtenido) {
  resultados.push({ nombre: nombre, ok: esperado === obtenido, esperado: esperado, obtenido: obtenido });
}
// Round-trips: la plantilla real de renderDestinatarioHtml debe sobrevivir intacta.
const rtFbcB = renderDestinatarioHtml(AUTHORITIES.find(function (a) { return a.ambito === 'FBCB'; }));
const rtRectorado = renderDestinatarioHtml(AUTHORITIES.find(function (a) { return a.ambito !== 'FBCB'; }));
const rtPlaceholder = renderDestinatarioHtml(undefined);
registrar('round-trip plantilla FBCB', rtFbcB, sanitizarDestinatarioHtml(rtFbcB));
registrar('round-trip plantilla Rectorado', rtRectorado, sanitizarDestinatarioHtml(rtRectorado));
registrar('round-trip placeholder', rtPlaceholder, sanitizarDestinatarioHtml(rtPlaceholder));
for (const c of CASOS) {
  registrar(c.nombre, c.esperado, sanitizarDestinatarioHtml(c.entrada));
}
document.getElementById('resultado').textContent = JSON.stringify(resultados);
</script>
</body>
</html>
`;
}

function decodificarEntidadesHTML(s) {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
}

function extraerResultado(dom) {
  const m = /<pre id="resultado">([\s\S]*?)<\/pre>/.exec(dom);
  if (!m) return null;
  try {
    return JSON.parse(decodificarEntidadesHTML(m[1]));
  } catch (e) {
    return null;
  }
}

/**
 * Ejecuta el check. Devuelve:
 *   { estado: 'ok'|'omitido'|'falla', resumen: string, detalles?: string }
 */
function ejecutarCheckNavegador() {
  let run;
  try {
    run = require('./run'); // carga diferida: evita el ciclo con run.js
  } catch (e) {
    return { estado: 'omitido', resumen: 'check navegador: no se pudo cargar test/run.js (' + e.message + ')' };
  }

  const navegador = encontrarNavegador();
  if (!navegador) {
    return {
      estado: 'omitido',
      resumen: 'check navegador: OMITIDO (no se encontró Chrome/Chromium/Edge/Brave)',
    };
  }

  const extracto = run.extraerTodo();
  const pagina = construirPagina(extracto, run.CASOS_SANITIZADOR);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'appme-nav-'));
  const archivo = path.join(dir, 'check.html');
  try {
    fs.writeFileSync(archivo, pagina, 'utf8');
    const r = spawnSync(
      navegador,
      [
        '--headless',
        '--disable-gpu',
        '--no-first-run',
        '--no-default-browser-check',
        '--user-data-dir=' + path.join(dir, 'perfil'),
        '--timeout=10000',
        // CI/contenedor: como root Chrome exige --no-sandbox para arrancar y
        // --disable-dev-shm-usage evita caídas del renderer con /dev/shm chico.
        ...(typeof process.getuid === 'function' && process.getuid() === 0) || process.env.CI
          ? ['--no-sandbox', '--disable-dev-shm-usage']
          : [],
        '--dump-dom',
        'file://' + archivo,
      ],
      { encoding: 'utf8', timeout: 45000, maxBuffer: 16 * 1024 * 1024 },
    );
    if (r.error) {
      return { estado: 'falla', resumen: 'check navegador: error al lanzar Chrome', detalles: String(r.error) };
    }
    const resultados = extraerResultado(r.stdout || '');
    if (!resultados) {
      const err = (r.stderr || '').split('\n').filter(Boolean).slice(-3).join(' | ');
      return {
        estado: 'falla',
        resumen: 'check navegador: no se pudo leer el resultado del DOM',
        detalles: `exit=${r.status} stderr=${err || '<vacío>'}`,
      };
    }
    const fallas = resultados.filter((x) => !x.ok);
    if (fallas.length) {
      return {
        estado: 'falla',
        resumen: `check navegador: ${resultados.length - fallas.length}/${resultados.length} casos OK en el DOM real`,
        detalles: fallas
          .map((f) => `${f.nombre}: esperado ${JSON.stringify(f.esperado)} ≠ obtenido ${JSON.stringify(f.obtenido)}`)
          .join('\n'),
      };
    }
    return {
      estado: 'ok',
      resumen: `check navegador: ${resultados.length}/${resultados.length} casos OK en el DOM real (${path.basename(navegador)})`,
    };
  } finally {
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch (e) {
      // limpieza best-effort del temp
    }
  }
}

module.exports = { ejecutarCheckNavegador, encontrarNavegador, construirPagina };

if (require.main === module) {
  const r = ejecutarCheckNavegador();
  console.log(r.resumen);
  if (r.detalles) console.log(r.detalles);
  process.exitCode = r.estado === 'falla' ? 1 : 0;
}
