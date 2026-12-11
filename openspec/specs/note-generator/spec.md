# Especificación: note-generator

## Propósito

Motor de generación de notas formales para FBCB-UNL con plantillas por asunto. Produce la estructura completa: fecha → destinatario → "Ref.: [asunto]" → cuerpo → firma (condición según perfil + línea + datos del remitente), permitiendo edición en vivo de la vista previa antes de exportar. El catálogo vigente tiene **13 asuntos**, cada uno con perfiles habilitados, campos obligatorios, campos dinámicos opcionales y una función `generar()` que produce el cuerpo formal en español neutro.

## Requisitos

### Requirement: Generación de estructura base de nota

El sistema **DEBE** generar una nota con la estructura canónica: fecha (editable, por defecto hoy), bloque de destinatario (tratamiento formal + nombre + origen + "S / D"), línea de referencia "Ref.: [asunto]", cuerpo de texto justificado, y bloque de firma (línea de condición según perfil + línea + datos del remitente).

#### Scenario: Generación de nota vacía sin datos

- DADO que el usuario abre la aplicación sin seleccionar perfil, destinatario ni asunto
- CUANDO se renderiza la vista previa inicial
- ENTONCES la fecha muestra la fecha de hoy en formato "DD de MMMM de YYYY"
- Y el destinatario muestra placeholder "[Seleccione un destinatario]"
- Y la referencia muestra "[Seleccione un asunto]"
- Y el cuerpo muestra "[Seleccione un asunto para generar el contenido]"
- Y la firma muestra placeholders "[Nombre completo]", "DNI: [---]", "Email: [---]", "Tel.: [---]"

#### Scenario: Generación de nota con datos completos

- DADO que el usuario seleccionó perfil, destinatario, asunto, completó campos dinámicos y datos del remitente
- CUANDO se actualiza la vista previa
- ENTONCES la fecha muestra la fecha de hoy (editable en la vista previa)
- Y el destinatario muestra tratamiento formal, nombre, origen y "S / D"
- Y la referencia muestra "Ref.: [Asunto seleccionado]"
- Y el cuerpo muestra el texto generado por la plantilla del asunto con los campos dinámicos interpolados
- Y la firma muestra la condición del perfil y nombre, DNI, email y teléfono del remitente

### Requirement: Catálogo de 13 asuntos con perfiles, campos y generador

El sistema **DEBE** incluir exactamente 13 asuntos, cada uno con: `perfiles` habilitados, lista `obligatorios`, definición de campos dinámicos (`campos`: id, etiqueta, tipo y obligatoriedad) y función `generar(datos)`:

| # | Asunto | Perfiles | Obligatorios | Campos opcionales |
|---|--------|----------|--------------|-------------------|
| 1 | Inscripción Fuera de Término | Alumno | carrera, materias | motivo |
| 2 | Extensión de Regularidad | Alumno | carrera, materias | motivo |
| 3 | Solicitud de Licencia | Docente, Personal | tipoLicencia, desde, hasta | motivo |
| 4 | Inscripción a Concurso Docente | Docente | cargo, catedra, area | — |
| 5 | Inscripción a Concurso Alumno | Alumno | cargo, catedra, area | — |
| 6 | Solicitud de Plan de Estudios y Programas | Alumno | carrera | materias |
| 7 | Homologación de Materias / Equivalencias | Alumno | carrera, materias, origen | motivo |
| 8 | Inscripción a Carrera / Posgrado | Alumno | carrera, nivel | motivo |
| 9 | Rectificación de Acta | Alumno, Docente | asignatura, acta, dato | motivo |
| 10 | Cursado Condicional de Correlativas | Alumno | carrera, materias | correlativas, motivo |
| 11 | Solicitud de Cargo Docente | Docente | cargo, catedra | area, motivo |
| 12 | Renuncia a Cargo | Docente, Personal | cargo, desde | catedra, motivo |
| 13 | Trabajo Final / Tesina / Tesis | Alumno | carrera, tipo | titulo, motivo |

#### Scenario: Inscripción Fuera de Término

- DADO que el usuario selecciona "Inscripción Fuera de Término" (perfil Alumno)
- CUANDO completa carrera, materias (lista multilínea) y motivo opcional
- ENTONCES el cuerpo incluye: solicitud de inscripción fuera de término, carrera, listado de materias con viñetas "• ", párrafo de motivo si se completó, frase de disponibilidad "A tal efecto, quedo a disposición...", y cierre formal "Agradeciendo anticipadamente su atención, saludo a usted atentamente."

#### Scenario: Extensión de Regularidad

- DADO que el usuario selecciona "Extensión de Regularidad" (perfil Alumno)
- CUANDO completa carrera, materias (lista multilínea) y motivo opcional
- ENTONCES el cuerpo incluye: solicitud de extensión de la condición de alumno/a regular, carrera, listado de materias con viñetas, párrafo de motivo si se completó, frase "Quedo a disposición para cualquier consulta o requerimiento adicional.", y cierre formal

#### Scenario: Solicitud de Licencia

- DADO que el usuario selecciona "Solicitud de Licencia" (perfiles Docente, Personal)
- CUANDO completa tipo de licencia, fecha desde, fecha hasta, y motivo opcional
- ENTONCES el cuerpo incluye: solicitud del tipo de licencia por el período "entre el [fecha desde] y el [fecha hasta] inclusive", párrafo de motivo si se completó, frase "Quedo a disposición para cualquier consulta.", y cierre formal

#### Scenario: Inscripción a Concurso Docente

- DADO que el usuario selecciona "Inscripción a Concurso Docente" (perfil Docente)
- CUANDO completa cargo, cátedra, área
- ENTONCES el cuerpo incluye: solicitud de inscripción al concurso para el cargo en la cátedra del área, declaración de cumplimiento de requisitos, párrafo de documentación adjunta, y cierre formal

#### Scenario: Inscripción a Concurso Alumno

- DADO que el usuario selecciona "Inscripción a Concurso Alumno" (perfil Alumno)
- CUANDO completa cargo/función, cátedra/sector, área
- ENTONCES el cuerpo incluye: solicitud de inscripción al concurso para el cargo en la cátedra/sector del área, declaración de cumplimiento de requisitos, párrafo de documentación adjunta, y cierre formal

#### Scenario: Solicitud de Plan de Estudios y Programas

- DADO que el usuario selecciona "Solicitud de Plan de Estudios y Programas" (perfil Alumno)
- CUANDO completa carrera y opcionalmente materias específicas
- ENTONCES SI se completaron materias: el cuerpo solicita planes "de las asignaturas de la carrera de [carrera] que se detallan a continuación" con listado con viñetas
- ENTONCES SI NO se completaron materias: el cuerpo solicita planes "correspondientes a la totalidad del plan de estudios de la carrera de [carrera]"
- Y EN AMBOS CASOS incluye: propósito "fines académicos/personales" y cierre formal

#### Scenario: Homologación de Materias / Equivalencias

- DADO que el usuario selecciona "Homologación de Materias / Equivalencias" (perfil Alumno)
- CUANDO completa carrera de destino, origen de los estudios, materias a reconocer y motivo opcional
- ENTONCES el cuerpo incluye: solicitud de homologación de las asignaturas en el origen indicado, reconocimiento como equivalentes en la carrera de destino, listado con viñetas, párrafo de motivo si se completó, mención de documentación respaldatoria acompañada, y cierre formal

#### Scenario: Inscripción a Carrera / Posgrado

- DADO que el usuario selecciona "Inscripción a Carrera / Posgrado" (perfil Alumno)
- CUANDO completa carrera/posgrado, nivel y motivo opcional
- ENTONCES el cuerpo incluye: solicitud de inscripción a la carrera/posgrado del nivel indicado, párrafo de motivo si se completó, mención de documentación requerida por la normativa vigente, y cierre formal

#### Scenario: Rectificación de Acta

- DADO que el usuario selecciona "Rectificación de Acta" (perfiles Alumno, Docente)
- CUANDO completa asignatura, acta/fecha, dato a rectificar y motivo opcional
- ENTONCES el cuerpo incluye: solicitud de rectificación del acta de la asignatura indicada con su fecha, el detalle del dato a rectificar, párrafo de motivo si se completó, y cierre formal

#### Scenario: Cursado Condicional de Correlativas

- DADO que el usuario selecciona "Cursado Condicional de Correlativas" (perfil Alumno)
- CUANDO completa carrera, materias a cursar y opcionalmente correlativas pendientes y motivo
- ENTONCES el cuerpo incluye: solicitud de cursado en condición de alumno/a condicional de las asignaturas de la carrera, listado con viñetas
- Y SI se completaron correlativas: la frase ", adeudando las correlativas que se detallan:" con su listado
- Y incluye párrafo de motivo si se completó, frase de disponibilidad y cierre formal

#### Scenario: Solicitud de Cargo Docente

- DADO que el usuario selecciona "Solicitud de Cargo Docente" (perfil Docente)
- CUANDO completa cargo y cátedra, opcionalmente área y motivo
- ENTONCES el cuerpo incluye: solicitud del cargo en la cátedra indicada
- Y SI se completó área: la frase ", del área de [área]"
- Y declaración de cumplimiento de requisitos, párrafo de documentación adjunta y cierre formal

#### Scenario: Renuncia a Cargo

- DADO que el usuario selecciona "Renuncia a Cargo" (perfiles Docente, Personal)
- CUANDO completa cargo, fecha de efectivización y opcionalmente cátedra/área y motivo
- ENTONCES el cuerpo incluye: presentación de la renuncia al cargo
- Y SI se completó cátedra/área: la frase " correspondiente a [cátedra/área]"
- Y la fecha de efecto ("la que tendrá efecto a partir del [fecha] inclusive"), párrafo de motivo si se completó, y cierre de agradecimiento "Agradeciendo la confianza depositada durante mi desempeño, saludo a usted atentamente."

#### Scenario: Trabajo Final / Tesina / Tesis

- DADO que el usuario selecciona "Trabajo Final / Tesina / Tesis" (perfil Alumno)
- CUANDO completa carrera, tipo de trabajo y opcionalmente título y motivo
- ENTONCES el cuerpo incluye: solicitud de las gestiones para la presentación/defensa del tipo de trabajo indicado, requisito para culminar la carrera
- Y SI se completó título: la frase " denominado \"[título]\""
- Y párrafo de motivo si se completó, mención de documentación requerida y cierre formal

### Requirement: Filtrado de asuntos por perfil (Otro comodín)

El sistema **DEBE** mostrar en el selector de asuntos únicamente los asuntos cuyos `perfiles` incluyen el perfil activo. El perfil **"Otro" es comodín**: ve los 13 asuntos completos. Sin perfil seleccionado no se ofrece ningún asunto. Al cambiar de perfil, si el asunto seleccionado ya no aplica se resetea (asunto y campos dinámicos vacíos); si sigue aplicando, la selección se conserva.

#### Scenario: Alumno ve solo asuntos de Alumno

- DADO el perfil "Alumno" activo
- CUANDO se renderiza el selector de asuntos
- ENTONCES figuran los asuntos con perfil Alumno (incluida "Rectificación de Acta")
- Y NO figuran "Solicitud de Licencia", "Inscripción a Concurso Docente", "Solicitud de Cargo Docente" ni "Renuncia a Cargo"

#### Scenario: Docente ve asuntos de Docente

- DADO el perfil "Docente" activo
- CUANDO se renderiza el selector de asuntos
- ENTONCES figuran "Solicitud de Licencia", "Inscripción a Concurso Docente", "Rectificación de Acta", "Solicitud de Cargo Docente" y "Renuncia a Cargo"
- Y NO figuran los asuntos exclusivos de Alumno

#### Scenario: Otro ve los 13 asuntos

- DADO el perfil "Otro" activo
- CUANDO se renderiza el selector de asuntos
- ENTONCES figuran los 13 asuntos del catálogo

#### Scenario: Sin perfil no hay asuntos ofrecidos

- DADO que no se seleccionó ningún perfil
- CUANDO se renderiza el selector de asuntos
- ENTONCES solo figura la opción placeholder "-- Seleccione un asunto --"

#### Scenario: Cambio de perfil invalida asunto no aplicable

- DADO que el usuario tenía perfil Alumno y asunto "Inscripción Fuera de Término"
- CUANDO cambia el perfil a Docente
- ENTONCES el asunto se resetea a sin selección y los campos dinámicos se limpian

#### Scenario: Cambio de perfil conserva asunto aplicable

- DADO que el usuario tenía perfil Alumno y asunto "Rectificación de Acta"
- CUANDO cambia el perfil a Docente (asunto válido para ambos)
- ENTONCES la selección de asunto se conserva

### Requirement: Campos dinámicos por asunto

El sistema **DEBE** renderizar los campos dinámicos definidos en `campos` del asunto seleccionado, con los tipos declarados (`text`, `textarea`, `date`, `select`), etiqueta con `*` y atributo `required` cuando el campo es obligatorio. Los campos de tipo `select` de carrera **DEBEN** ofrecer las 22 carreras de `CARRERAS_FBCB` (3 pregrado, 8 grado y 11 posgrado). La validación del formulario **DEBE** exigir cada campo de la lista `obligatorios` del asunto, con mensaje "Complete: [etiqueta del campo]."

#### Scenario: Campos renderizados según asunto

- DADO el asunto "Solicitud de Licencia" seleccionado
- CUANDO se renderizan los campos dinámicos
- ENTONCES aparecen: Tipo de licencia (texto), Fecha desde (fecha), Fecha hasta (fecha) y Motivo (área de texto opcional)
- Y los tres primeros están marcados como obligatorios

#### Scenario: Selector de carrera con 22 opciones

- DADO un asunto con campo carrera de tipo select (ej. "Extensión de Regularidad")
- CUANDO el usuario abre el desplegable
- ENTONCES ve la opción placeholder "Seleccione la carrera" y las 22 entradas de `CARRERAS_FBCB`

#### Scenario: Campo obligatorio del asunto sin completar

- DADO el asunto "Homologación de Materias / Equivalencias" con el campo origen vacío
- CUANDO el usuario intenta generar/descargar
- ENTONCES la validación falla con mensaje "Complete: Origen de los estudios (institución / carrera)."
- Y el foco va a ese campo dinámico

#### Scenario: Campos opcionales no bloquean la generación

- DADO un asunto con campo opcional (motivo, correlativas, area, titulo o materias de Plan de Estudios) vacío
- CUANDO el usuario intenta generar/descargar con todo lo obligatorio completo
- ENTONCES la validación pasa

### Requirement: Edición en vivo de la vista previa

El sistema **DEBE** permitir editar directamente en la vista previa (elementos `contenteditable`) la fecha, el destinatario, la referencia, el cuerpo, la condición y los datos de firma, y que los cambios persistan al exportar PDF. Las ediciones se capturan en `input` y `blur` (`syncPreviewEdits`). Si cambia el origen de un dato (destinatario, asunto, perfil, datos del remitente o cualquier campo dinámico), la edición manual de la sección afectada se invalida y vuelve a usarse el contenido regenerado.

#### Scenario: Edición de fecha en vista previa

- DADO que la vista previa muestra la fecha de hoy
- CUANDO el usuario modifica el texto de la fecha en la vista previa
- ENTONCES el PDF exportado incluye la fecha editada por el usuario

#### Scenario: Edición de cuerpo en vista previa

- DADO que la vista previa muestra el cuerpo generado por plantilla
- CUANDO el usuario modifica párrafos, agrega o elimina texto en el cuerpo
- ENTONCES el PDF exportado refleja el texto editado

#### Scenario: Edición de firma en vista previa

- DADO que la vista previa muestra los datos del remitente en la firma
- CUANDO el usuario modifica nombre, DNI, email o teléfono en la firma
- ENTONCES el PDF exportado incluye los datos editados

#### Scenario: Edición invalidada al cambiar el origen

- DADO que el usuario editó manualmente el cuerpo de la nota
- CUANDO modifica un campo dinámico del asunto (o cambia de asunto, destinatario o perfil según la sección)
- ENTONCES la edición manual de la sección afectada se descarta y el PDF usa el contenido regenerado

### Requirement: Sanitización del bloque destinatario editado (texto-seguro)

El HTML capturado del `contenteditable` del destinatario **DEBE** sanitizarse por allowlist antes de inyectarse para la exportación, con el mismo criterio "texto-seguro" aplicado al cuerpo (ver también pdf-export). Solo se conservan las etiquetas estructurales BR, STRONG, B, EM, I, U, SPAN, P y DIV, sin atributos, salvo en SPAN que admite únicamente `class="placeholder"` o el `style` exacto `font-size:12px;color:#666;` que genera la plantilla. Las etiquetas peligrosas (SCRIPT, STYLE, IFRAME, OBJECT, EMBED, LINK, META, BASE, FORM, INPUT, BUTTON, TEXTAREA, SELECT, SVG, MATH) se descartan con su contenido; las demás etiquetas no permitidas se desarman conservando su contenido ya limpio; los nodos de texto se conservan y los comentarios u otros tipos de nodo se descartan. Si el HTML no puede parsearse, el bloque capturado se descarta (cadena vacía). El cuerpo, en cambio, se exporta siempre como texto plano (sin interpretar HTML).

#### Scenario: Pegado con HTML arbitrario en destinatario

- DADO que el usuario pegó en el destinatario un fragmento con etiquetas y atributos ajenos a la plantilla (ej. enlaces, `onclick`, imágenes)
- CUANDO se exporta el PDF
- ENTONCES el PDF contiene solo el texto y el formato estructural permitido
- Y ningún atributo, script ni etiqueta peligrosa llega al HTML exportado

#### Scenario: Formato legítimo de destinatario conservado

- DADO el bloque generado por la plantilla (saltos de línea, nombre en negrita, línea gris `(FBCB — UNL)`)
- CUANDO el usuario lo edita sin romper su estructura y exporta
- ENTONCES los saltos, la negrita y el `span` gris se conservan en el PDF

#### Scenario: Cuerpo editado como texto plano

- DADO que el usuario escribió marcas HTML en el cuerpo de la vista previa
- CUANDO se exporta
- ENTONCES el cuerpo llega al PDF como texto (no se interpreta como HTML)

### Requirement: Formateo de lista de asignaturas

El sistema **DEBE** convertir texto multilínea de asignaturas en lista con viñetas "• " (una por línea no vacía, recortando espacios), ignorando líneas en blanco.

#### Scenario: Formateo de múltiples asignaturas

- DADO un texto con 3 líneas no vacías y 1 línea en blanco
- CUANDO se formatea la lista
- ENTONCES se producen 3 líneas precedidas por "• " sin línea en blanco extra

#### Scenario: Formateo con líneas vacías al inicio/final

- DADO un texto con líneas vacías al inicio y final
- CUANDO se formatea la lista
- ENTONCES las líneas vacías se ignoran y solo se procesan líneas con contenido

### Requirement: Formateo de fecha en español

El sistema **DEBE** formatear fechas como "DD de MMMM de YYYY" usando nombres de meses en español (enero, febrero, ..., diciembre).

#### Scenario: Formateo de fecha válida

- DADA una fecha "2026-03-15"
- CUANDO se formatea
- ENTONCES el resultado es "15 de marzo de 2026"

#### Scenario: Formateo de fecha inválida o vacía

- DADA una fecha vacía o inválida
- CUANDO se formatea (ej. en los campos de fecha de una plantilla)
- ENTONCES el resultado es "[fecha]"

### Requirement: Párrafo de motivo condicional

El sistema **DEBE** incluir el párrafo "La presente solicitud se funda en los siguientes motivos: [motivo]." solo cuando el campo motivo del asunto tiene contenido no vacío. Aplica a los asuntos que declaran campo motivo opcional.

#### Scenario: Motivo proporcionado

- DADO un motivo "Motivos personales"
- CUANDO se genera el cuerpo
- ENTONCES el resultado incluye "La presente solicitud se funda en los siguientes motivos: Motivos personales."

#### Scenario: Motivo vacío

- DADO un motivo vacío o solo espacios
- CUANDO se genera el cuerpo
- ENTONCES el párrafo de motivo NO se incluye

### Requirement: Párrafo de documentación condicional

El sistema **DEBE** incluir el párrafo "Adjunto la documentación respaldatoria correspondiente y quedo a disposición para cualquier consulta o requerimiento adicional." en los cuerpos cuya plantilla lo prevé: Inscripción a Concurso Docente e Inscripción a Concurso Alumno (declarados con `conDocumentacion: true`) y Solicitud de Cargo Docente. Los demás asuntos **NO** lo incluyen como párrafo autónomo (algunos mencionan documentación dentro de su propio texto, según su `generar()`).

#### Scenario: Asunto con documentación requerida

- DADO un concurso (Docente o Alumno) o "Solicitud de Cargo Docente"
- CUANDO se genera el cuerpo
- ENTONCES el párrafo de documentación adjunta se incluye

#### Scenario: Asunto sin documentación requerida

- DADO un asunto cuya plantilla no prevé el párrafo (ej. "Solicitud de Licencia")
- CUANDO se genera el cuerpo
- ENTONCES el párrafo de documentación adjunta NO se incluye como bloque autónomo

### Requirement: Identidad visual institucional FBCB-UNL

La aplicación **DEBE** presentarse con la identidad institucional FBCB-UNL: barra superior verde oficial FBCB (`#00A94F`, Pantone 355C) con el logo oficial, título "Generador de Notas" y subtítulo institucional, paneles blancos con acento verde, y la nota en hoja blanca tipo A4. El modo de exportación (`pdf-render`, ver pdf-export) **DEBE** ocultar todo ese cromo visual y dejar solo la nota.

#### Scenario: Cabecera institucional visible en pantalla

- DADO que el usuario abre la aplicación
- CUANDO se renderiza la interfaz (sin exportar)
- ENTONCES se ven la barra institucional verde con el logo FBCB-UNL y el título "Generador de Notas"
- Y la vista previa se muestra como hoja blanca editable

#### Scenario: Cromo oculto al exportar

- DADO que se inicia la exportación a PDF
- CUANDO se aplica el modo `pdf-render`
- ENTONCES no se ven en el PDF la barra institucional, la cabecera, los paneles ni los botones
- Y solo se imprime el contenido de la nota
