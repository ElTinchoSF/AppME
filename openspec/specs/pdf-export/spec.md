# Especificación: pdf-export

## Propósito

Exportación offline a PDF usando html2pdf.bundle.min.js vendored localmente. Genera el archivo con nombre automático "Nota_<Asunto>_<NombreApellido>.pdf" (editable), configurado para página A4, márgenes de 20 mm y renderizado fiel de la vista previa editada —incluido el bloque destinatario ya sanitizado— sin el cromo de la interfaz.

## Requisitos

### Requirement: Generación de PDF con html2pdf local

El sistema **DEBE** usar la librería html2pdf.bundle.min.js ubicada en `lib/html2pdf.bundle.min.js` (vendored, sin CDN) para generar el PDF completamente offline.

#### Scenario: Librería cargada desde archivo local

- DADO que la aplicación se abre via file://
- CUANDO se carga index.html
- ENTONCES html2pdf está disponible globalmente desde `lib/html2pdf.bundle.min.js`
- Y no se realizan peticiones de red para cargar la librería

#### Scenario: Error si librería no disponible

- DADO que `lib/html2pdf.bundle.min.js` falta o no carga
- CUANDO el usuario intenta generar el PDF
- ENTONCES se loggea error en consola: "Error: La librería html2pdf no se cargó correctamente"
- Y se muestra el error en el área aria-live: "Error: la librería de PDF no se cargó correctamente. Verifique que lib/html2pdf.bundle.min.js exista."
- Y los botones de descargar/compartir quedan deshabilitados

### Requirement: Configuración de salida PDF (A4, márgenes, calidad)

El sistema **DEBE** generar PDF con: página A4, orientación retrato, margen de 20 mm, escala 2x para calidad, fondo blanco, letter-rendering activado.

#### Scenario: Parámetros de generación PDF correctos

- DADO que se inicia la generación de PDF
- CUANDO se configura html2pdf
- ENTONCES las opciones incluyen:
  - margin: 20 (mm)
  - filename: nombre de archivo vigente (ver requisito de nombre)
  - image: { type: 'jpeg', quality: 0.98 }
  - html2canvas: { scale: 2, letterRendering: true, useCORS: true, logging: false, backgroundColor: '#ffffff', windowHeight: nota.scrollHeight, scrollY: 0 }
  - jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
  - pagebreak: { mode: ['avoid-all', 'css', 'legacy'] }

### Requirement: Nombre de archivo automático editable

El sistema **DEBE** generar nombre de archivo con patrón "Nota_<Asunto>_<NombreApellido>.pdf": se eliminan los caracteres `/ \ : * ? " < > |`, los espacios se convierten a guiones bajos, y el resultado conserva acentos y comas (UTF-8). El campo es editable: cuando el usuario lo enfoca deja el modo automático y su texto no se sobrescribe; si está vacío al actualizar, vuelve al modo automático. Al obtener el nombre final, si no termina en `.pdf`, se le agrega la extensión.

#### Scenario: Nombre automático con asunto y nombre

- DADO asunto "Inscripción Fuera de Término" y nombre "García, Juan"
- CUANDO se genera el nombre de archivo
- ENTONCES el nombre propuesto es "Nota_Inscripción_Fuera_de_Término_García,_Juan.pdf"

#### Scenario: Nombre con caracteres especiales sanitizados

- DADO asunto "Homologación de Materias / Equivalencias"
- CUANDO se genera el nombre de archivo
- ENTONCES la barra se elimina y los espacios se convierten a "_"
- Y los acentos y demás caracteres UTF-8 se conservan

#### Scenario: Nombre editado manualmente no se sobrescribe

- DADO que el usuario enfocó el campo de nombre de archivo y escribió un nombre propio
- CUANDO cambia el asunto o el nombre del remitente
- ENTONCES el campo conserva el nombre manual
- Y al exportar, si el nombre no termina en `.pdf`, se le agrega la extensión

### Requirement: Contenido exportado: destinatario sanitizado y cuerpo como texto

Antes de imprimir, el sistema **DEBE** inyectar en la nota el contenido final resuelto desde la vista previa editada. El cuerpo **DEBE** inyectarse como texto plano (`textContent`, con los saltos de línea dados por `white-space: pre-wrap`), nunca como HTML. El bloque destinatario **DEBE** inyectarse solo tras sanitizar su HTML capturado del `contenteditable` con la allowlist de etiquetas estructurales (BR, STRONG, B, EM, I, U, SPAN, P, DIV), sin atributos salvo el `class`/`style` exactos que genera la plantilla en SPAN; las etiquetas peligrosas se descartan con su contenido y las no permitidas se desarman conservando el texto limpio. El detalle normativo está en note-generator (captura en `syncPreviewEdits`) y se reaplica aquí en la inyección (`aplicarContenidoExport`).

#### Scenario: HTML arbitrario pegado en destinatario no llega al PDF

- DADO que el destinatario contiene HTML pegado con scripts, enlaces, manejadores de evento o estilos ajenos
- CUANDO se exporta el PDF
- ENTONCES solo sobrevive el texto con formato estructural permitido
- Y ningún atributo ni etiqueta peligrosa forma parte del HTML impreso

#### Scenario: Marcas HTML en el cuerpo se imprimen como texto

- DADO que un campo dinámico o la edición manual del cuerpo contiene `<` y `>` literales
- CUANDO se exporta
- ENTONCES el PDF muestra esos caracteres como texto y no se interpretan como etiquetas

### Requirement: Modo pdf-render durante la generación

El sistema **DEBE** aplicar la clase `pdf-render` a `document.body` durante la generación para ocultar el cromo de la interfaz (barra institucional, cabecera, paneles, botones y título de la vista) y recortar la nota a su contenido (sin bordes, sombras ni radio de borde, padding 0, fuente 12px), desactivar la edición (`contenteditable=false` en la nota) y restaurar todo al finalizar: quitar la clase, reactivar `contenteditable=true` y re-renderizar la vista previa viva.

#### Scenario: Clase pdf-render aplicada durante generación

- DADO que se inicia generarPDF()
- CUANDO antes de llamar a html2pdf
- ENTONCES `document.body` tiene clase `pdf-render`
- Y la nota tiene `contenteditable="false"`
- Y solo se renderiza el panel de vista previa con la nota despojada de cromo

#### Scenario: Vista restaurada al finalizar

- DADO que la generación terminó (éxito o error)
- CUANDO se ejecuta la restauración
- ENTONCES `document.body` NO tiene clase `pdf-render`
- Y la nota vuelve a `contenteditable="true"` con la vista previa re-renderizada

### Requirement: Botones deshabilitados durante generación

El sistema **DEBE** deshabilitar ambos botones (Descargar y Compartir) durante la generación y mostrar el estado "Generando..." en ambos, restaurando al finalizar las etiquetas originales que tenían antes de generar (en el bloque finally).

#### Scenario: Botones deshabilitados durante generación

- DADO que el usuario pulsa Descargar o Compartir
- CUANDO inicia la generación
- ENTONCES ambos botones quedan deshabilitados
- Y ambos muestran "Generando..."

#### Scenario: Botones restaurados al finalizar

- DADO que la generación terminó (éxito o error)
- CUANDO se ejecuta el bloque finally
- ENTONCES ambos botones vuelven a estar habilitados
- Y ambos recuperan su etiqueta original ("Descargar PDF" y "🔗 Compartir")

### Requirement: Descarga directa de PDF

El sistema **DEBE** permitir descargar el PDF directamente al disco del usuario al pulsar "Descargar PDF" (botón principal o la opción del modal de compartir).

#### Scenario: Descarga exitosa

- DADO que la validación pasa
- CUANDO el usuario pulsa "Descargar PDF"
- ENTONCES se genera el PDF y se dispara la descarga del navegador con el nombre de archivo vigente
- Y el archivo se guarda en la carpeta de descargas del usuario

#### Scenario: Descarga fallida muestra error

- DADO que html2pdf lanza error (ej. memoria insuficiente, elemento no encontrado)
- CUANDO se intenta descargar
- ENTONCES se muestra en el área aria-live: "No se pudo generar el PDF. Intente nuevamente."
- Y el error se loggea en consola ("Error generando PDF:")
- Y la vista y los botones se restauran

### Requirement: Preparación de blob para compartir nativo

El sistema **DEBE** generar el PDF como Blob (`worker.output('blob')`) cuando el flujo es "Compartir nativo" para pasarlo a Web Share API o a la descarga de fallback, sin disparar descarga automática (ver native-share).

#### Scenario: Generación de blob para compartir

- DADO que el usuario elige "Compartir nativo" desde el modal
- CUANDO se genera el PDF
- ENTONCES se obtiene el blob de salida de html2pdf
- Y el blob se usa para el File compartido o para la descarga de fallback
- Y NO se dispara descarga automática previa

### Requirement: Manejo de salto de página en firma

El sistema **DEBE** evitar que el bloque de firma se parta entre dos páginas usando CSS `page-break-inside: avoid`.

#### Scenario: Firma no se parte entre páginas

- DADO que la nota es larga y la firma caería al final de página
- CUANDO se genera el PDF
- ENTONCES el bloque .firma tiene `page-break-inside: avoid`
- Y html2pdf respeta la regla moviendo la firma completa a la siguiente página si no cabe

### Requirement: Viewport y CSS responsive

El sistema **DEBE** incluir meta viewport y CSS que asegure renderizado correcto en móviles y escritorio, tanto en pantalla como en el PDF.

#### Scenario: Meta viewport presente

- DADO el HTML generado
- CUANDO se inspecciona el head
- ENTONCES existe `<meta name="viewport" content="width=device-width, initial-scale=1.0">`

#### Scenario: CSS responsive para nota

- DADO el CSS de #nota
- CUANDO se renderiza en móvil (< 600px)
- ENTONCES #nota tiene padding reducido, ancho mínimo 320px con overflow-x auto en el panel de vista
- Y la firma tiene ancho de línea reducido (200px)

## No-funcionales

### Requirement: 100% Offline - Sin peticiones de red

El sistema **DEBE** funcionar completamente sin conexión a internet: aplicación en un único `index.html` más la librería vendored en `lib/`, sin CDN, fuentes ni imágenes externas (el logo institucional va embebido). Ninguna petición de red durante la generación de PDF.

#### Scenario: Generación PDF sin red

- DADO que el dispositivo está en modo avión (sin internet)
- CUANDO el usuario genera y descarga un PDF
- ENTONCES el PDF se genera y descarga correctamente
- Y no hay errores de red en consola

### Requirement: Sin módulos ES (type="module" prohibido)

El sistema **NO DEBE** usar `<script type="module">` ni imports/exports ES modules, ya que file:// bloquea CORS para módulos.

#### Scenario: Script principal sin type="module"

- DADO el index.html
- CUANDO se inspeccionan las etiquetas script
- ENTONCES el script principal NO tiene atributo type="module"
- Y el código usa IIFE + "use strict"

### Requirement: IIFE + "use strict"

El sistema **DEBE** encapsular toda la lógica en una IIFE (Immediately Invoked Function Expression) con "use strict" para evitar contaminación del scope global.

#### Scenario: Código encapsulado en IIFE

- DADO el script principal
- CUANDO se inspecciona la estructura
- ENTONCES todo el código está dentro de `(function() { "use strict"; ... })();`
- Y no hay variables/funciones globales innecesarias (solo las estrictamente necesarias para handlers inline como onclick)
