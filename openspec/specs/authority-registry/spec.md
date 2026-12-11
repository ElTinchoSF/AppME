# Especificación: authority-registry

## Propósito

Catálogo embebido de 21 autoridades oficiales FBCB-UNL (período 2026-2030) con tratamientos formales derivados del cargo, garantizando consistencia género-cargo. 10 autoridades de FBCB + 11 de Rectorado UNL. Cada entrada se identifica por `id` y lleva `nombre`, `cargo`, `tratamiento` y `ambito` (`"FBCB"` o `"Rectorado UNL"`).

## Requisitos

### Requirement: Catálogo de autoridades FBCB (10)

El sistema **DEBE** incluir las 10 autoridades de la Facultad de Bioquímica y Ciencias Biológicas con su tratamiento formal, nombre completo, cargo y ámbito `"FBCB"`.

#### Scenario: Autoridades FBCB listadas correctamente

- DADO el registro de autoridades cargado
- CUANDO se consultan las autoridades con ámbito FBCB
- ENTONCES se encuentran exactamente 10 entradas
- Y cada entrada tiene: `id`, nombre completo, tratamiento formal, cargo y ámbito `"FBCB"`
- Y los tratamientos respetan género del cargo (ej. "Señor Decano", "Señora Vicedecana", "Señor Secretario de Ciencia y Técnica", "Señora Directora de Asuntos Estudiantiles")

#### Scenario: Tratamientos formales FBCB consistentes

- DADA la autoridad "Decano" (masculino)
- CUANDO se obtiene su tratamiento
- ENTONCES es "Señor Decano"
- DADA la autoridad "Secretaria Administrativa" (femenino)
- CUANDO se obtiene su tratamiento
- ENTONCES es "Señora Secretaria Administrativa"
- DADA la autoridad "Secretario de Ciencia y Técnica" (masculino)
- CUANDO se obtiene su tratamiento
- ENTONCES es "Señor Secretario de Ciencia y Técnica"
- DADA la autoridad "Directora de Asuntos Estudiantiles" (femenino)
- CUANDO se obtiene su tratamiento
- ENTONCES es "Señora Directora de Asuntos Estudiantiles"

### Requirement: Catálogo de autoridades Rectorado UNL (11)

El sistema **DEBE** incluir las 11 autoridades del Rectorado de la Universidad Nacional del Litoral con su tratamiento formal, nombre completo, cargo y ámbito `"Rectorado UNL"`.

#### Scenario: Autoridades Rectorado UNL listadas correctamente

- DADO el registro de autoridades cargado
- CUANDO se consultan las autoridades con ámbito distinto de FBCB
- ENTONCES se encuentran exactamente 11 entradas
- Y cada entrada tiene: `id`, nombre completo, tratamiento formal, cargo y ámbito `"Rectorado UNL"`
- Y los tratamientos respetan género del cargo
- Y la máxima autoridad figura como "Señora Rectora" (Prof. Laura Tarabella)

### Requirement: Total de 21 autoridades

El sistema **DEBE** exponer exactamente 21 autoridades en el catálogo completo (10 FBCB + 11 Rectorado UNL).

#### Scenario: Conteo total de autoridades

- DADO el catálogo completo cargado
- CUANDO se cuenta el total de autoridades
- ENTONCES el total es 21

### Requirement: Renderizado de bloque de destinatario

El sistema **DEBE** formatear el bloque de destinatario en la nota a partir de la autoridad seleccionada: línea de tratamiento y unidad académica, nombre completo en negrita, `S / D` y —solo para autoridades FBCB— la línea `(FBCB — UNL)` en gris. La unidad académica es "Facultad de Bioquímica y Ciencias Biológicas" para el ámbito FBCB y "Rectorado de la Universidad Nacional del Litoral" para el ámbito Rectorado UNL. Sin autoridad seleccionada, el sistema **DEBE** mostrar el placeholder `[Seleccione un destinatario]`. Las autoridades de Rectorado UNL **NO** llevan la línea `(FBCB — UNL)`.

#### Scenario: Renderizado destinatario FBCB

- DADA una autoridad FBCB con tratamiento "Señor Decano", nombre "Dr. Guillermo Ramos", cargo "Decano"
- CUANDO se renderiza en la vista previa
- ENTONCES el HTML incluye el tratamiento y la unidad en líneas separadas, el nombre en negrita, `S / D` y la línea `(FBCB — UNL)` en gris

#### Scenario: Renderizado destinatario Rectorado UNL

- DADA una autoridad Rectorado con tratamiento "Señora Rectora", nombre "Prof. Laura Tarabella", cargo "Rectora"
- CUANDO se renderiza en la vista previa
- ENTONCES el HTML incluye "Señora Rectora de la", "Rectorado de la Universidad Nacional del Litoral", el nombre en negrita y `S / D`
- Y NO incluye ninguna línea `(FBCB — UNL)`

#### Scenario: Sin destinatario seleccionado

- DADO que no se seleccionó ninguna autoridad
- CUANDO se renderiza la vista previa
- ENTONCES el bloque muestra el placeholder `[Seleccione un destinatario]`

### Requirement: Selección de destinatario en UI

El sistema **DEBE** poblar el selector de destinatario con todas las 21 autoridades, agrupadas por facultad (FBCB primero, luego Rectorado UNL), mostrando "Nombre — Cargo" como etiqueta y usando el `id` de la autoridad como valor.

#### Scenario: Selector muestra todas las autoridades agrupadas

- DADO el selector de destinatario renderizado
- CUANDO el usuario lo abre
- ENTONCES ve 21 opciones más la opción por defecto "-- Seleccione una autoridad --"
- Y las primeras 10 corresponden a FBCB, bajo el grupo "Facultad de Bioquímica y Ciencias Biológicas"
- Y las siguientes 11 corresponden a Rectorado UNL, bajo el grupo "Rectorado de la Universidad Nacional del Litoral"
- Y cada opción muestra "Nombre — Cargo"

### Requirement: Búsqueda de autoridad por id

El sistema **DEBE** permitir obtener la información completa de una autoridad (tratamiento, cargo, ámbito) dado su `id` exacto como clave.

#### Scenario: Búsqueda de autoridad existente

- DADO el id `decano-fbcb`
- CUANDO se busca en el registro
- ENTONCES se devuelve la autoridad del Decano: { nombre: "Dr. Guillermo Ramos", tratamiento: "Señor Decano", cargo: "Decano", ambito: "FBCB" }

#### Scenario: Búsqueda de autoridad inexistente

- DADO un id que no está en el registro
- CUANDO se busca
- ENTONCES se devuelve undefined (sin error)

### Requirement: Consistencia género-cargo en tratamientos

El sistema **DEBE** garantizar que todos los tratamientos formales usan el género correcto según el cargo: "Señor" para cargos masculinos, "Señora" para cargos femeninos, aplicado consistentemente en todas las 21 autoridades.

#### Scenario: Verificación de consistencia en todo el catálogo

- DADO el catálogo completo de 21 autoridades
- CUANDO se verifica cada tratamiento
- ENTONCES ningún tratamiento usa "Señor" para cargo femenino ni "Señora" para cargo masculino
- Y todos los tratamientos siguen el patrón "Señor/Señora [Cargo formal]"

## Catálogo vigente (autoridades embebidas)

### Autoridades FBCB (10)

| Nombre | Tratamiento | Cargo | Ámbito |
|--------|-------------|-------|--------|
| Dr. Guillermo Ramos | Señor Decano | Decano | FBCB |
| Esp. Cecilia Serra | Señora Vicedecana | Vicedecana | FBCB |
| Téc. Adriana Vidaechea | Señora Secretaria Administrativa | Secretaria Administrativa | FBCB |
| Dra. María Fernanda Simoniello | Señora Secretaria Académica | Secretaria Académica | FBCB |
| Lic. Rosario Paulini | Señora Directora de Asuntos Estudiantiles | Directora de Asuntos Estudiantiles | FBCB |
| Dr. Guillermo Sihufe | Señor Secretario de Ciencia y Técnica | Secretario de Ciencia y Técnica | FBCB |
| CPN María Victoria Luque | Señora Secretaria de Desarrollo Económico | Secretaria de Desarrollo Económico | FBCB |
| Dra. Sandra Ravelli | Señora Secretaria de Extensión Social | Secretaria de Extensión Social | FBCB |
| Dra. Gabriela Micheloud | Señora Secretaria de Posgrado | Secretaria de Posgrado | FBCB |
| Mg. Germán Boero | Señor Director de la Escuela Superior de Sanidad | Director de la Escuela Superior de Sanidad "Dr. Ramón Carrillo" | FBCB |

### Autoridades Rectorado UNL (11)

| Nombre | Tratamiento | Cargo | Ámbito |
|--------|-------------|-------|--------|
| Prof. Laura Tarabella | Señora Rectora | Rectora | Rectorado UNL |
| CPN Liliana Dillon | Señora Vicerrectora | Vicerrectora | Rectorado UNL |
| Arq. Sergio Cosentino | Señor Secretario General | Secretario General | Rectorado UNL |
| Lic. María Bárbara Mántaras | Señora Secretaria Académica e Innovación Educativa | Secretaria Académica e Innovación Educativa | Rectorado UNL |
| Dra. Larisa Carrera | Señora Secretaria de Ciencia, Arte y Tecnología | Secretaria de Ciencia, Arte y Tecnología | Rectorado UNL |
| Ana Indus. María Lucrecia Wilson | Señora Secretaria de Extensión Universitaria | Secretaria de Extensión Universitaria | Rectorado UNL |
| Dr. Javier Lottersberger | Señor Secretario de Vinculación Tecnológica e Innovación | Secretario de Vinculación Tecnológica e Innovación | Rectorado UNL |
| Arq. Sara Lauría | Señora Secretaria de Fortalecimiento Territorial | Secretaria de Fortalecimiento Territorial | Rectorado UNL |
| Ing. Gustavo Menéndez | Señor Secretario de Bienestar Universitario | Secretario de Bienestar Universitario | Rectorado UNL |
| Abog. María Lucila Reyna | Señora Secretaria de Cultura y Medios | Secretaria de Cultura y Medios | Rectorado UNL |
| CPN Germán Bonino | Señor Secretario de Administración y Gestión Presupuestaria | Secretario de Administración y Gestión Presupuestaria | Rectorado UNL |
