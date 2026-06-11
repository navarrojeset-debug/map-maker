# Blueprint Arquitectónico: Motor de Mapas de Asientos SaaS Multi-Tenant
**Infraestructura de Tiempo Real y Alta Demanda para Emitickets**

Este documento define la arquitectura global de servidores, el flujo de datos transaccional y la estrategia de mitigación de crisis por alta demanda para el nuevo motor integrado de mapas de asientos de la plataforma Emitickets.

---

## 1. Stack Tecnológico de la Infraestructura

El sistema opera bajo un modelo distribuido para evitar que la alta demanda colapse el core transaccional:

* **Frontend (Angular Sandbox -> Producción Admin/Client):** Renderizado vectorial interactivo basado en **Canvas 2D** mediante **Konva.js** o **Fabric.js**. Alto rendimiento de refresco para miles de elementos simultáneos.
* **Backend de Configuración (Laravel API Global):** Gestiona los datos maestros (Inquilinos, Eventos, Precios por Zona, Canales de Venta y Facturación).
* **Base de Datos NoSQL (MongoDB):** Almacenamiento desacoplado de layouts geométricos y estados dinámicos por evento de forma eficiente mediante documentos anidados.
* **Microservicio de Tiempo Real (Node.js + Express + Socket.io):** Un **único servicio centralizado global** (SaaS Shared Service) que atiende a todos los inquilinos aislando el tráfico mediante namespaces y salas.
* **Capa de Caché en Memoria (Redis):** Motor ultrarrápido encargado de gestionar los *holds* (bloqueos temporales) de asientos y el procesamiento de colas virtuales antes de impactar a las bases de datos duras.

---

## 2. Estrategia de Datos Desacoplada (MongoDB)

Para garantizar que cualquier modificación estructural en el mapa de un recinto (ej. corregir el nombre de una fila) se propague automáticamente a todos los eventos que compartan dicho diseño físico, la información se divide en dos colecciones:

### A. Colección: `recintos_layouts` (Geometría Estática)
```json
{
  "_id": "rec_teatro_peon_contreras",
  "tenant_id": "tenant_moviro_01",
  "nombre": "Teatro Peón Contreras - Concierto Acústico",
  "canvas_meta": { "width": 1920, "height": 1080, "pixels_per_meter": 45.0 },
  "zonas": [
    {
      "id": "zona_vip",
      "nombre": "VIP Central",
      "tipo": "asignado",
      "filas": [
        {
          "fila_label": "Fila A",
          "asientos": [
            { "asiento_id": "A-1", "x": 500, "y": 600 },
            { "asiento_id": "A-2", "x": 525, "y": 600 }
          ]
        }
      ]
    }
  ]
}

```

### B. Colección: `evento_asientos_status` (Estados en Vivo por Evento)

```json
{
  "_id": "status_evento_concierto_2026",
  "tenant_id": "tenant_moviro_01",
  "evento_id": "laravel_ev_883",
  "layout_id": "rec_teatro_peon_contreras",
  "asientos": {
    "A-1": { "status": "vendido", "canal": "taquilla_fisica", "ticket_id": "tk_8839" },
    "A-2": { "status": "hold", "expires_at": "2026-05-20T23:15:00Z", "session_id": "sess_node_991" }
  }
}

```

---

## 3. Lógica de Negocio y Flujo del Sistema de Bloqueos (Holds)

Para mitigar condiciones de carrera (dos personas dando clic al mismo asiento al mismo tiempo), el servicio en Node.js valida la petición directo en memoria empleando **Redis** con identificadores compuestos multi-tenant:

1. **Intención de Selección:** El cliente selecciona el asiento `A-2` en Angular. Se despacha un mensaje WebSocket con la estructura: `{ tenant_id: 'X', evento_id: 'Y', asiento_id: 'A-2' }`.
2. **Escritura Atómica en Redis:** El servicio Node.js ejecuta un comando `SETNX` (Set if Not Exists) con la llave compuesta: `hold:{tenant_id}:{evento_id}:asiento:{asiento_id}`.
3. **Resolución en Milisegundos:**
* **Si tiene éxito:** Se fija un TTL (Time-To-Live) estricto de **10 minutos (600 segundos)** en Redis. Node.js emite un broadcast a todos los sockets conectados exclusivamente a la sala de ese evento (`room:{tenant_id}:{evento_id}`), pintando el asiento de color amarillo (Bloqueado temporalmente).
* **Si falla:** Significa que la llave ya existía (otro usuario le ganó por milisegundos). El sistema rechaza la petición enviando una alerta instantánea de "Asiento No Disponible" al segundo usuario.


4. **Finalización del Flujo:**
* Si el usuario procesa el pago exitosamente en Laravel, la API de Laravel le ordena a Node.js eliminar la llave de Redis y asentar el registro como `vendido` (Color Rojo) en MongoDB.
* Si el cronómetro de 10 minutos de Redis expira sin completarse la transacción, la llave se autodestruye y Node.js notifica vía WebSocket que el asiento vuelve a estar disponible (Color Verde).



---

## 4. Mitigación de Crisis: Sistema de Cola Virtual Compartida

El microservicio único de Node.js monitorea el número de conexiones por sala en tiempo real. Si un evento explota en tráfico, activa la contención perimetral de forma quirúrgica:

* **Activación de Emergencia:** Si las conexiones a `room:{tenant_id}:{evento_id}` superan el límite (ej. 1,500 usuarios simultáneos), el servidor desvía automáticamente los nuevos flujos entrantes de *ese evento específico* hacia una sala de espera controlada (`waitroom:{tenant_id}:{evento_id}`).
* **Control de Admisión:** Mediante un algoritmo de paso continuo en Node.js, se emiten tokens de acceso temporales firmados criptográficamente (ej. habilitando bloques de 50 usuarios por minuto). El frontend de Angular valida el token y renderiza el lienzo permitiendo la compra.
* **Inmunidad SaaS:** El resto de los inquilinos del SaaS operando eventos de aforo normal no experimentan latencia ni degradación en el servicio gráfico de sus propios mapas.

```
