# Especificación: sender-profile

## Propósito

Gestión del perfil del remitente: perfil (Alumno, Docente, Personal, Otro), datos personales (nombre, DNI, email, teléfono), validaciones, persistencia versionada en localStorage y adaptación de la firma y del catálogo de asuntos según el perfil seleccionado.

## Requisitos

### Requirement: Tipo de remitente (perfil)

El sistema **DEBE** permitir seleccionar el perfil del remitente entre: Alumno, Docente, Personal, Otro (`PERFILES`). Sin selección, el selector muestra el placeholder "-- Seleccione un perfil --" (valor vacío) y el formulario no valida. El perfil afecta: (a) qué asuntos ofrece el selector de asuntos (ver note-generator: el perfil "Otro" es comodín y ve los 13 asuntos) y (b) la línea de condición en la firma. El perfil **NO** modifica por sí mismo la redacción del cuerpo: el texto lo aporta la plantilla del asunto seleccionado.

#### Scenario: Selección de perfil Alumno

- DADO que el usuario selecciona "Alumno" como perfil
- CUANDO se genera una nota de "Inscripción Fuera de Término"
- ENTONCES el selector de asuntos ofrece los asuntos de perfil Alumno
- Y la firma muestra la condición "Alumno/a" sobre la línea de firma

#### Scenario: Selección de perfil Docente

- DADO que el usuario selecciona "Docente" como perfil
- CUANDO se genera una nota de "Solicitud de Licencia"
- ENTONCES el selector de asuntos ofrece los asuntos de perfil Docente
- Y la firma muestra la condición "Docente" sobre la línea de firma

#### Scenario: Selección de perfil Personal

- DADO que el usuario selecciona "Personal" como perfil
- CUANDO se genera una nota
- ENTONCES el selector de asuntos ofrece los asuntos de perfil Personal
- Y la firma NO muestra línea de condición (cadena vacía)

#### Scenario: Selección de perfil Otro (comodín)

- DADO que el usuario selecciona "Otro" como perfil
- CUANDO se abre el selector de asuntos
- ENTONCES se ofrecen los 13 asuntos del catálogo (Otro ve todos)
- Y la firma NO muestra línea de condición (cadena vacía)

#### Scenario: Sin perfil seleccionado

- DADO que el usuario no seleccionó perfil
- CUANDO intenta generar/descargar la nota
- ENTONCES la validación falla con mensaje: "Seleccione un perfil."
- Y el foco va al selector de perfil

### Requirement: Datos obligatorios del remitente

El sistema **DEBE** requerir y validar: nombre completo (mínimo 3 caracteres al recortar espacios), DNI (7-8 dígitos, sin puntos ni letras) y email (formato válido). El teléfono es opcional pero validado si se completa (7-15 caracteres: dígitos, espacios, guiones, paréntesis y `+`).

#### Scenario: Nombre completo obligatorio

- DADO que el campo nombre está vacío o tiene menos de 3 caracteres útiles
- CUANDO el usuario intenta generar/descargar la nota
- ENTONCES la validación falla con mensaje: "Ingrese el nombre completo."
- Y el foco va al campo nombre

#### Scenario: DNI obligatorio 7-8 dígitos

- DADO que el DNI tiene 6 dígitos o 9 dígitos o contiene letras o puntos
- CUANDO el usuario intenta generar/descargar la nota
- ENTONCES la validación falla con mensaje: "Por favor, ingrese un DNI válido (solo números, 7 u 8 dígitos, sin puntos)."
- Y el foco se posiciona en el campo DNI

#### Scenario: DNI válido 7 y 8 dígitos

- DADO un DNI "1234567" (7 dígitos) o "12345678" (8 dígitos)
- CUANDO se valida
- ENTONCES la validación pasa

#### Scenario: Email obligatorio formato válido

- DADO un email "invalido" o "falta@dominio" o "@dominio.com"
- CUANDO el usuario intenta generar/descargar la nota
- ENTONCES la validación falla con mensaje: "Por favor, ingrese un correo electrónico válido."
- Y el foco se posiciona en el campo email

#### Scenario: Email válido

- DADO un email "usuario@dominio.com" o "nombre.apellido@fbcb.unl.edu.ar"
- CUANDO se valida
- ENTONCES la validación pasa

#### Scenario: Teléfono opcional con validación si se completa

- DADO que el teléfono está vacío
- CUANDO se valida
- ENTONCES la validación pasa (campo opcional)
- DADO un teléfono "0342-1234567" o "+54 342 123 4567" o "3421234567"
- CUANDO se valida (7-15 caracteres permitidos)
- ENTONCES la validación pasa
- DADO un teléfono "abc" o "123" (fuera del patrón permitido)
- CUANDO se valida
- ENTONCES la validación falla con mensaje: "Por favor, ingrese un número de teléfono válido."

### Requirement: Persistencia en localStorage (esquema v1)

El sistema **DEBE** guardar automáticamente los datos del remitente (perfil, nombre, DNI, email, teléfono) en localStorage bajo la clave `fbcb-sender-profile`, con el esquema versionado `{ v: 1, tipo, nombre, dni, email, telefono }`, y restaurarlos al cargar la aplicación solo si el esquema y todos los valores validan.

#### Scenario: Guardado automático al salir del campo

- DADO que el usuario modificó nombre, DNI, email o teléfono y el campo pierde foco (blur)
- Y el perfil, nombre, DNI y email son válidos
- CUANDO se ejecuta el autoguardado
- ENTONCES los datos se guardan en localStorage bajo clave "fbcb-sender-profile"
- Y el valor almacenado es JSON con: `{ v: 1, tipo, nombre, dni, email, telefono }` (valores recortados)

#### Scenario: Sin autoguardado con datos inválidos

- DADO que el usuario modifica un campo pero el perfil, nombre, DNI o email no validan
- CUANDO pierde foco el campo
- ENTONCES NO se escribe nada en localStorage

#### Scenario: Restauración al cargar aplicación

- DADO que localStorage tiene un perfil v1 con todos los valores válidos
- CUANDO la aplicación se carga (file://)
- ENTONCES los campos del remitente y el selector de perfil se pueblan con los valores guardados
- Y el catálogo de asuntos se filtra según el perfil restaurado

#### Scenario: Limpieza de localStorage inválido o de otra versión

- DADO que localStorage tiene datos corruptos (JSON inválido), un `v` distinto de 1, o algún valor que no valida (perfil fuera de `PERFILES`, nombre menor a 3 caracteres, DNI/email/teléfono inválidos)
- CUANDO la aplicación intenta restaurar
- ENTONCES se ignora el perfil almacenado completo y se muestran campos vacíos
- Y no se produce error de JavaScript

#### Scenario: Sin localStorage previo (primera vez)

- DADO que localStorage no tiene clave "fbcb-sender-profile", o falla su acceso
- CUANDO la aplicación se carga
- ENTONCES todos los campos del remitente están vacíos
- Y el perfil queda sin selección ("-- Seleccione un perfil --"), sin valor por defecto

#### Scenario: localStorage no disponible al guardar

- DADO que localStorage lanza error al escribir (privacidad o cuota)
- CUANDO se ejecuta el autoguardado
- ENTONCES la aplicación sigue funcionando sin persistencia y sin mostrar error

### Requirement: Adaptación de firma según perfil

El sistema **DEBE** mostrar sobre la línea de firma la línea de condición derivada del perfil: Alumno → "Alumno/a", Docente → "Docente", Personal → "" (sin línea), Otro → "" (sin línea). La firma no incluye ningún campo de cargo/función: solo condición, línea, nombre, DNI, email y teléfono.

#### Scenario: Firma para Alumno

- DADO perfil "Alumno" con nombre, DNI, email, teléfono completados
- CUANDO se renderiza la firma
- ENTONCES muestra, en orden:
  - "Alumno/a" (condición)
  - Línea de firma
  - Nombre completo
  - "DNI: [número]"
  - "Email: [email]"
  - "Tel.: [teléfono]" (solo si se completó)

#### Scenario: Firma para Docente

- DADO perfil "Docente" con datos completados
- CUANDO se renderiza la firma
- ENTONCES muestra la condición "Docente" y los mismos datos personales que Alumno

#### Scenario: Firma para Personal u Otro

- DADO perfil "Personal" u "Otro" con datos completados
- CUANDO se renderiza la firma
- ENTONCES la línea de condición queda vacía
- Y el resto de la firma es igual a la de Alumno/Docente

### Requirement: Validación integrada en flujo de exportación

El sistema **DEBE** validar todos los datos del remitente (y el resto del formulario) antes de permitir generación de PDF o compartir, mostrando los errores en el área aria-live y llevando el foco al primer campo inválido.

#### Scenario: Validación exitosa permite exportar

- DADO que todos los campos obligatorios son válidos
- CUANDO el usuario pulsa "Descargar PDF" o "Compartir"
- ENTONCES se procede a generar el PDF

#### Scenario: Validación fallida bloquea exportación

- DADO que algún campo obligatorio es inválido
- CUANDO el usuario pulsa "Descargar PDF" o "Compartir"
- ENTONCES se muestra el/los mensaje(s) de error específico(s) en el área aria-live
- Y el foco va al primer campo inválido
- Y NO se genera el PDF

### Requirement: Placeholders en vista previa sin datos

El sistema **DEBE** mostrar placeholders descriptivos en la firma cuando los datos del remitente no están completados.

#### Scenario: Placeholders en firma vacía

- DADO que el usuario no ha completado ningún dato del remitente
- CUANDO se renderiza la vista previa
- ENTONCES la firma muestra:
  - "[Nombre completo]"
  - "DNI: [---]"
  - "Email: [---]"
  - "Tel.: [---]"

#### Scenario: Placeholders parciales

- DADO que el usuario completó solo nombre y email
- CUANDO se renderiza la vista previa
- ENTONCES la firma muestra:
  - Nombre real
  - "DNI: [---]"
  - Email real
  - "Tel.: [---]"
