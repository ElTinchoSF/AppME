# Especificación: native-share

## Propósito

Compartir nativo del sistema operativo mediante Web Share API (Level 2 con soporte para archivos). Incluye detección de disponibilidad, generación previa del PDF como blob, modal de opciones y fallback a descarga directa cuando no está soportado. Sin integración WhatsApp/email por URL (fuera de alcance).

## Requisitos

### Requirement: Detección de Web Share API

El sistema **DEBE** detectar si `navigator.share` y `navigator.canShare` están disponibles en el navegador actual antes de intentar compartir archivos.

#### Scenario: API disponible en navegador compatible

- DADO un navegador que soporta Web Share API Level 2 (Chrome/Edge Android, Safari iOS 15.4+, Firefox Android)
- CUANDO la aplicación carga
- ENTONCES `typeof navigator.share === 'function'` es true
- Y `typeof navigator.canShare === 'function'` es true

#### Scenario: API no disponible en navegador incompatible

- DADO un navegador sin soporte (Firefox Desktop, Safari macOS antiguo, Chrome Desktop sin flag)
- CUANDO la aplicación carga
- ENTONCES `navigator.share` es undefined o `navigator.canShare` es undefined

### Requirement: Verificación de capacidad para compartir archivos

El sistema **DEBE** usar `navigator.canShare({ files: [file] })` para verificar si el sistema puede compartir archivos PDF antes de intentar compartir.

#### Scenario: canShare retorna true para PDF

- DADO que navigator.share está disponible
- CUANDO se crea un File con type 'application/pdf' y se llama navigator.canShare({ files: [file] })
- ENTONCES retorna true en plataformas que soportan compartir archivos (Android, iOS 15.4+)

#### Scenario: canShare retorna false para PDF

- DADO que navigator.share está disponible pero sin soporte de archivos
- CUANDO se llama navigator.canShare({ files: [file] })
- ENTONCES retorna false

### Requirement: Generación de PDF previa al compartir

El sistema **DEBE** generar el PDF como blob antes de intentar cualquier acción de compartir, reutilizando la lógica de generación (`generarPDF({ save: false, share: true })`, con `worker.output('blob')`).

#### Scenario: PDF generado como blob antes de compartir nativo

- DADO que el usuario elige "Compartir nativo"
- CUANDO se procesa la acción
- ENTONCES se genera el PDF como blob sin disparar descarga
- Y el blob se pasa a Web Share API o, en fallback, a la descarga directa

### Requirement: Compartir nativo con archivo PDF

El sistema **DEBE** compartir el PDF generado como archivo usando `navigator.share({ title, text, files: [file] })` cuando la API está disponible y soporta archivos.

#### Scenario: Compartir nativo exitoso

- DADO que el usuario pulsa "Compartir nativo" en el modal
- CUANDO navigator.canShare({ files: [pdfFile] }) es true
- ENTONCES se llama navigator.share({
    title: "Nota FBCB: [Asunto]",
    text: "Nota generada desde la Facultad de Bioquímica y Ciencias Biológicas - UNL",
    files: [pdfFile]
  })
- Y se muestra el share sheet nativo del SO
- Y el usuario puede elegir app destino (WhatsApp, Telegram, Email, Drive, etc.)

#### Scenario: Compartir nativo cancelado por usuario

- DADO que se muestra el share sheet nativo
- CUANDO el usuario cancela (pulsa X o back)
- ENTONCES la promise de navigator.share rechaza con AbortError
- Y la aplicación maneja el error silenciosamente (no muestra alerta ni descarga)
- Y el modal se cierra devolviendo el foco al botón Compartir

#### Scenario: Error en compartir nativo

- DADO que navigator.share lanza error distinto a AbortError
- CUANDO se intenta compartir
- ENTONCES se loggea error en consola ("Error al compartir el PDF:")
- Y se muestra alerta: "Error al compartir: [mensaje]"
- Y se descarga el PDF generado como fallback
- Y los botones se restauran

### Requirement: Fallback a descarga cuando Web Share API no soporta archivos

El sistema **DEBE** caer a descarga directa del PDF (vía URL de objeto sobre el blob ya generado) cuando `navigator.share` existe pero `navigator.canShare({ files: [file] })` retorna false, o cuando `navigator.share` no está disponible.

#### Scenario: Fallback a descarga cuando canShare es false

- DADO que navigator.share existe pero navigator.canShare({ files: [file] }) es false
- CUANDO el usuario elige "Compartir nativo"
- ENTONCES se muestra alerta: "Tu dispositivo no soporta compartir archivos. Se descargará el PDF."
- Y se descarga el blob generado con el nombre de archivo vigente
- Y NO se llama navigator.share

#### Scenario: Fallback a descarga cuando API no existe

- DADO que navigator.share es undefined
- CUANDO el usuario elige "Compartir nativo"
- ENTONCES se muestra alerta: "Tu navegador no soporta compartir nativo. Se descargará el PDF."
- Y se descarga el blob generado con el nombre de archivo vigente

### Requirement: Modal de opciones de compartir

El sistema **DEBE** mostrar un modal con opciones de compartir al pulsar el botón "Compartir", validando primero el formulario completo (perfil, remitente, destinatario, asunto y campos obligatorios del asunto).

#### Scenario: Modal se abre tras validación exitosa

- DADO que el formulario es válido
- CUANDO el usuario pulsa botón "Compartir" (btnCompartir)
- ENTONCES el modal #modalCompartir obtiene clase "active" (display: flex)
- Y el foco va al primer botón del modal
- Y el modal muestra las opciones: "Compartir nativo", "Descargar PDF" y botón "Cancelar"

#### Scenario: Modal NO se abre si validación falla

- DADO que el formulario tiene errores (perfil, DNI inválido, email inválido, asunto sin completar, etc.)
- CUANDO el usuario pulsa botón "Compartir"
- ENTONCES se muestra el mensaje de error en el área aria-live de errores
- Y el modal NO se abre
- Y el foco va al primer campo inválido

#### Scenario: Descargar desde el modal

- DADO que el modal está abierto
- CUANDO el usuario pulsa "Descargar PDF"
- ENTONCES el modal se cierra y se genera/descarga el PDF directamente

#### Scenario: Cerrar modal con click en overlay

- DADO que el modal está abierto
- CUANDO el usuario hace click en el fondo oscuro (overlay)
- ENTONCES el modal se cierra (remueve clase "active")

#### Scenario: Cerrar modal con botón Cancelar o Escape

- DADO que el modal está abierto
- CUANDO el usuario pulsa botón "Cancelar" o la tecla Escape
- ENTONCES el modal se cierra y el foco vuelve al botón Compartir

#### Scenario: NO cerrar modal con click en contenido

- DADO que el modal está abierto
- CUANDO el usuario hace click dentro del contenido (.modal-content)
- ENTONCES el modal NO se cierra

### Requirement: Nombre de archivo en compartición

El sistema **DEBE** usar el mismo nombre de archivo vigente (automático o editado por el usuario) para el archivo compartido o descargado en fallback.

#### Scenario: Archivo compartido tiene nombre correcto

- DADO asunto "Extensión de Regularidad" y nombre "López, María"
- CUANDO se comparte nativamente
- ENTONCES el File pasado a navigator.share tiene name "Nota_Extensión_de_Regularidad_López,_María.pdf"
- Y type "application/pdf"

### Requirement: Sin integración WhatsApp Web / email por URL

El sistema **NO DEBE** incluir botones ni lógica para "WhatsApp Web" ni "Email por mailto:" con adjunto simulado. El envío por WhatsApp/email ocurre solo a través del share sheet nativo del sistema operativo.

#### Scenario: No hay botón WhatsApp Web en modal

- DADO el modal de compartir renderizado
- CUANDO se inspeccionan las opciones
- ENTONCES NO existe botón "WhatsApp Web"
- Y NO existe botón "Correo electrónico" con mailto

#### Scenario: No hay función compartirWhatsApp / compartirEmail

- DADO el código JavaScript
- CUANDO se buscan funciones compartirWhatsApp o compartirEmail
- ENTONCES NO existen

## No-funcionales

### Requirement: 100% Offline - Web Share API es API del navegador

El sistema **DEBE** funcionar offline; Web Share API no requiere red, es una API del navegador/SO que muestra el share sheet nativo.

#### Scenario: Compartir nativo funciona sin internet

- DADO dispositivo en modo avión
- CUANDO el usuario comparte nativamente un PDF
- ENTONCES el share sheet nativo aparece y permite guardar en apps locales (Files, Drive offline, etc.)
- Y no hay peticiones de red

### Requirement: Accesibilidad del modal

El sistema **DEBE** hacer el modal accesible: foco atrapado dentro del modal, Escape para cerrar y devolución del foco al cerrarlo.

#### Scenario: Modal accesible

- DADO el modal abierto
- CUANDO el usuario navega con Tab
- ENTONCES el foco queda atrapado dentro del modal
- Y pulsar Escape cierra el modal
- Y los botones tienen labels descriptivos

### Requirement: IIFE + "use strict" para lógica de compartir

El sistema **DEBE** encapsular la lógica de compartir en la IIFE principal con "use strict".

#### Scenario: Funciones de compartir en IIFE

- DADO el script principal
- CUANDO se inspeccionan funciones compartirNativo, abrirModalCompartir y cerrarModalCompartir
- ENTONCES están definidas dentro de la IIFE
- Y no contaminan scope global
