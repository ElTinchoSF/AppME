# AppME — Generador de Notas FBCB · UNL

Aplicación **100% offline** para generar, descargar y compartir notas formales de la Facultad de
Bioquímica y Ciencias Biológicas (FBCB) de la Universidad Nacional del Litoral. Un solo archivo
HTML, sin servidores, sin instalación y sin dependencias de red en tiempo de ejecución.

## Uso

La guía completa de uso, FAQ y persistencia está en **[INSTRUCCIONES.md](INSTRUCCIONES.md)**.

En resumen: doble clic en `index.html` → elegir perfil, destinatario y asunto → completar los
datos → vista previa editable → **Descargar PDF** o **Compartir** (en el celular abre la hoja de
compartir del sistema).

## Características

- **13 asuntos** con campos específicos y perfiles de firma (Alumno, Docente, Personal, Otro)
- **21 autoridades** embebidas (10 FBCB + 11 Rectorado UNL, nómina 2026-2030) y **22 carreras** FBCB
- Vista previa editable al instante y exportación **PDF A4** (html2pdf vendored en `lib/`)
- Compartir nativo (Web Share API) con fallback a descarga
- Persistencia local del remitente (`localStorage`, sin servidor)
- HTML del destinatario sanitizado antes de exportar (allowlist de etiquetas)

## Estructura del repositorio

| Ruta | Contenido |
|------|-----------|
| `index.html` | Toda la aplicación (CSS + HTML + JS en un solo archivo) |
| `lib/html2pdf.bundle.min.js` | Librería de PDF vendored (sin CDN) |
| `test/run.js` + `test/golden/` | Tests golden de las 13 plantillas y del sanitizador |
| `openspec/specs/` | Especificaciones vigentes (requisitos del comportamiento actual) |
| `openspec/changes/archive/` | Ciclo SDD original archivado (histórico) |
| `docs/` | Documentación de apoyo (gitignored: identidad visual, mapeo SUME) |
| `INSTRUCCIONES.md` | Guía de uso para la persona usuaria |

## Tests

```bash
node test/run.js            # golden + sanitizador + check en navegador real
node test/run.js --update   # regenera los golden tras un cambio intencional
node test/browser-check.js  # solo el check del sanitizador en Chrome headless
```

Sin dependencias: solo requiere Node (y, para el tercer comando, Chrome/Chromium/Edge/Brave
local; sin navegador se omite con aviso). Extrae el código real de `index.html` y verifica las
13 plantillas de generación, el sanitizador de destinatario (16 casos) y — contra el `DOMParser`
real del navegador — la misma batería del sanitizador.

## Especificaciones

Los requisitos vigentes viven en [`openspec/specs/`](openspec/specs/). El código es la fuente de
verdad; si cambia un comportamiento, actualice el spec correspondiente en el mismo cambio.
