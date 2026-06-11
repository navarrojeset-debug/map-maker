# Hito 1: Desarrollo del Motor Gráfico Vectorial en Aislamiento (Sandbox)
**Instrucciones Técnicas y Requerimientos de Ingeniería para el Residente**

## 1. Estrategia de Trabajo Obligatoria: Aislamiento Completo
**¡ATENCIÓN! El código de este hito NO se debe construir ni integrar dentro del proyecto de administración actual de Emitickets, ni debe realizar peticiones HTTP a la API global de Laravel.** 

El residente creará un entorno **Sandbox aislado** siguiendo estos lineamientos:
1. Crear un proyecto de Angular totalmente nuevo y en blanco: `ng new emitickets-canvas-sandbox`.
2. Instalar y utilizar librerías de Canvas puro como **Konva.js** o **Fabric.js**.
3. **Simulación del Backend (Mocking):** Los datos estructurales se consumirán y guardarán de forma local mediante la descarga y carga de archivos `.json` directamente en el navegador.

Esta estrategia asegura foco absoluto en el rendimiento del Canvas, velocidad instantánea de compilación y riesgo cero de afectar el código de producción.

---

## 2. Requerimiento Técnico Especial: Calibración y Renderizado por Capas

El editor debe construirse pensando en tres capas vectoriales independientes apiladas en el lienzo:
* **Capa Inferior (Fondo):** Imagen `.png` o `.jpg` que sirve de mapa de referencia. Debe contar con un control deslizante de opacidad ($0\%$ a $100\%$).
* **Capa Intermedia (Estructura):** Polígonos y líneas que representan escenarios, barras de bar, baños, pasillos o muros físicos (elementos no interactivos para compra pero vitales de referencia).
* **Capa Superior (Interactiva):** Asientos, sillas y mesas que encapsulan IDs lógicos de venta.

### Algoritmo de Calibración de Escala Obligatorio:
Al cargar una imagen de fondo por primera vez, el sistema forzará al usuario a entrar al **Modo Calibración**:
1. El usuario trazará una línea recta sobre una sección conocida de la imagen.
2. Un prompt flotante solicitará ingresar la distancia real en metros de esa línea.
3. El motor de Angular calculará e inicializará el parámetro global `pixelsPerMeter` ($Px/m$). 
4. Todas las herramientas de generación matemática (espaciado de asientos, diámetros de mesas circulares, anchos de sillas) calcularán sus dimensiones nativas en píxeles basándose de forma estricta en este parámetro multiplicador. El renderizado resultante debe ser autoadaptable (*responsive*) aplicando matrices de escalado proporcional en pantallas móviles.

---

## 3. Historias de Usuario (User Stories)

### Historia de Usuario 1: Carga, Calibración y Opacidad del Plano Guía
**COMO** Diseñador del Inquilino SaaS  
**QUIERO** Subir un plano arquitectónico en imagen y calibrar sus dimensiones  
**PARA** Poder dibujar formas vectoriales escaladas de manera fidedigna a la realidad.

* **Criterios de Aceptación (Gherkin):**
  * **Dado** que me encuentro en la interfaz del editor sandbox en blanco, **cuando** cargo un archivo de imagen válido (`.jpg`/`.png`), **entonces** la imagen se sitúa en la capa fondo y se activa el selector de opacidad.
  * **Dado** que la imagen está renderizada, **cuando** selecciono la herramienta de calibración y trazo una línea de punto A a punto B ingresando un valor numérico en metros, **entonces** el sistema bloquea el lienzo y almacena el factor de escala proporcional.

### Historia de Usuario 2: Generación Paramétrica de Filas (Rectas y Curvas Bezier)
**COMO** Diseñador del Inquilino SaaS  
**QUIERO** Trazar filas completas de asientos mediante líneas guías paramétricas  
**PARA** Evitar colocar y nombrar de forma manual cada una de las sillas del recinto.

* **Criterios de Aceptación (Gherkin):**
  * **Dado** que selecciono la herramienta "Crear Fila", **cuando** ejecuto un clic inicial y arrastro el cursor, **entonces** el Canvas dibuja una hilera de círculos equidistantes calculados de acuerdo a la escala establecida.
  * **Dado** que la fila está proyectada, **cuando** manipulo los manejadores geométricos en pantalla o ajusto el control de curvatura, **entonces** el sistema recalcula las posiciones $(x, y)$ de los asientos distribuyéndolos homogéneamente sobre una curva Bezier cuadrática.
  * **Dado** que confirmo la fila, **cuando** defino en el panel lateral el prefijo `Fila B` y el rango numérico de inicio `1`, **entonces** el motor inyecta de forma masiva los nombres lógicos estructurados (`B-1`, `B-2`, `B-3`, etc.) a cada nodo gráfico.

### Historia de Usuario 3: Distribución Perimetral de Mesas y Sillas (Gala/Banquetes)
**COMO** Diseñador del Inquilino SaaS  
**QUIERO** Insertar mesas geométricas y configurar el número de sillas que la rodean  
**PARA** Diagramar eventos de tipo centros de convenciones, palenques o zonas VIP con mobiliario agrupado.

* **Criterios de Aceptación (Gherkin):**
  * **Dado** que arrastro el componente de "Mesa Circular" al lienzo, **cuando** especifico en el inspector de propiedades el valor numérico de `8` asientos, **entonces** el motor gráfico distribuye 8 sub-círculos de forma radial equidistante a $360^\circ$ sobre el perímetro de la mesa.
  * **Dado** que se añade una mesa al mapa, **cuando** modifico su identificador maestro a `Mesa 15`, **entonces** los sub-elementos interactivos internos se renombran automáticamente en cascada bajo el estándar jerárquico `M15-S1` a `M15-S8`.

### Historia de Usuario 4: Agrupación y Niveles Jerárquicos de Edición
**COMO** Diseñador del Inquilino SaaS  
**QUIERO** Seleccionar múltiples filas o mesas y agruparlas bajo Zonas, Áreas o Niveles específicos  
**PARA** Organizar el mapa en secciones semánticas necesarias para la posterior inyección de precios.

* **Criterios de Aceptación (Gherkin):**
  * **Dado** que realizo una selección múltiple mediante una caja de arrastre (*bounding box selection*), **cuando** presiono la opción "Agrupar en Sección" y le asigno el nombre `Platea Alta`, **entonces** el JSON agrupa de forma anidada estos objetos bajo un mismo nodo contenedor.

---

## 4. Casos de Uso del Sistema (System Use Cases)

### Caso de Uso 1: Trazado Completo de Teatro con Graderías Arqueadas
* **Actor:** Diseñador del Inquilino SaaS.
* **Precondiciones:** El Sandbox está inicializado, el plano técnico en `.png` está cargado y la calibración de escala métrica fue completada con éxito.
* **Flujo Principal:**
  1. El actor selecciona la herramienta "Polígono de Estructura" y calca el escenario principal del plano de fondo. Lo marca como bloqueado para que no interfiera con clics futuros.
  2. El actor activa la herramienta "Generar Fila de Asientos" y traza una línea de extremo a extremo cubriendo la sección delantera del proscenio.
  3. El actor arrastra el nodo central de la línea guía hacia atrás; el motor flexiona dinámicamente el vector convirtiéndolo en un arco perfecto alineado con las sillas de la imagen de fondo.
  4. El actor define en las propiedades: *Número de Asientos = 24*, *Prefijo = Fila A*, *Numeración = Consecutiva Impar (1, 3, 5...)*.
  5. El actor utiliza la herramienta "Clonación Desplazada" (*Offset Duplicate*) para duplicar el arco 10 veces hacia atrás. El sistema incrementa automáticamente los prefijos de la "B" a la "K".
  6. El actor engloba las 10 filas curvas y define la estructura bajo el identificador de grupo: `Zona VIP Frente`.
  7. El actor presiona el botón "Exportar Plano Local" y el Sandbox descarga el archivo `.json` procesado a su computadora local.

### Caso de Uso 2: Distribución de Salón de Eventos en Rejilla de Mesas
* **Actor:** Diseñador del Inquilino SaaS.
* **Precondiciones:** La escala métrica fue establecida; el lienzo simula un piso diáfano de centro de convenciones.
* **Flujo Principal:**
  1. El actor selecciona el módulo "Mesa Redonda Paramétrica" en el menú de bloques.
  2. El actor hace clic sobre el lienzo; el sistema instancia un grupo gráfico que contiene una mesa central de un metro de radio real y 10 sillas orbitando a su alrededor.
  3. El actor asigna el nombre clave `Mesa 1` al grupo en el panel flotante de edición.
  4. El actor selecciona la mesa y activa la herramienta "Duplicar en Matriz/Rejilla" (*Grid Array Tool*).
  5. El actor ingresa los parámetros de repetición: *Columnas = 5*, *Filas = 5*, *Espaciado Horizontal = 3.5 metros*, *Espaciado Vertical = 3.5 metros*.
  6. El motor calcula y renderiza instantáneamente 25 mesas con 250 sillas perfectamente alineadas sobre el plano, renombrando las mesas de forma secuencial correlativa de la `Mesa 1` a la `Mesa 25`.
  7. El actor prueba la robustez del Canvas aplicando zoom y paneo interactivo sobre los 275 elementos activos.
  8. El actor presiona "Guardar Sandbox" descargando el archivo JSON resultante para validar la integridad geométrica de la estructura.