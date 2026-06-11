# Backend y WebSockets — Flujo de Estados de Asientos

**Referencias:** `01_PLAN_ARQUITECTURA_REALTIME_SAAS.md`, `03_REQUISITOS_TECNICOS_ANGULAR_DISEÑADOR.md`  
**Implementación:** `services/realtime-seat-service/`

---

## 1. División de responsabilidades

| Capa | Rol en tiempo real |
|------|-------------------|
| **Laravel API** | Datos maestros, checkout, emite JWT de acceso, llama API interna Node tras pago |
| **Node + Socket.io** | Holds atómicos (Redis), broadcasts, cola virtual |
| **MongoDB** | `recintos_layouts` (geometría) + `evento_asientos_status` (vendido/bloqueado) |
| **Redis** | Holds temporales TTL 600s |
| **Angular diseñador** | Solo exporta `asiento_id` — **no** abre sockets |
| **Angular compra** | Consume REST bootstrap + WebSocket |

---

## 2. Endpoints Laravel (a implementar en API global)

### Públicos (cliente Angular)

| Método | Ruta | Descripción |
|--------|------|-------------|
| `GET` | `/api/tenants/{tenant}/events/{event}/access-token` | JWT con `tenant_id`, `evento_id`, `session_id` |
| `POST` | `/api/tenants/{tenant}/events/{event}/checkout` | Procesa pago; al éxito llama Node interno |

### Internos (Laravel → Node)

Proxy o llamada directa al microservicio:

```http
POST {NODE_URL}/internal/v1/events/{eventoId}/seats/sold
X-Internal-Api-Key: {INTERNAL_API_KEY}
```

---

## 3. Endpoints Node (implementados)

Ver `services/realtime-seat-service/README.md`.

---

## 4. Flujo completo

```mermaid
sequenceDiagram
  participant A as Angular Compra
  participant L as Laravel API
  participant N as Node Realtime
  participant R as Redis
  participant M as MongoDB

  A->>L: GET access-token
  L-->>A: JWT
  A->>N: GET seat-map (layout + status)
  N->>M: recintos_layouts + evento_asientos_status
  N-->>A: SeatMapBootstrap
  A->>N: WS room:join
  N-->>A: room:joined (snapshot)

  A->>N: WS seat:hold {asiento_id}
  N->>R: SETNX hold:tenant:evento:asiento:id
  alt éxito
    N-->>A: ack ok
    N-->>A: seat:status_changed (hold)
  else carrera
    N-->>A: seat:hold_rejected
  end

  A->>L: POST checkout
  L->>N: POST internal/seats/sold
  N->>R: DEL hold
  N->>M: status vendido
  N-->>A: seat:status_changed (vendido)
```

---

## 5. Contrato Angular (doc 03)

- **Geometría:** reutilizar `RecintoLayout` / `AsientoNode` (`core/models/recinto-layout.model.ts`)
- **Estados:** `EventoAsientosStatus` (`core/models/evento-asientos-status.model.ts`)
- **WebSocket:** `core/models/seat-realtime.types.ts`
- **Servicios compra:** `SeatMapApiService`, `SeatRealtimeService`, `SeatStatusStore`
- **Colores:** `core/config/seat-status-colors.ts`

El diseñador **no importa** estos servicios (§14 doc 03).

---

## 6. Seguridad

1. **JWT** en `room:join` — validado por Node; `tenant_id`/`evento_id` deben coincidir con claims.
2. **API interna** protegida con `X-Internal-Api-Key` — solo Laravel.
3. **seat:release** — solo el `session_id` dueño del hold puede liberar.
4. **seat:hold** — `SETNX` atómico evita condiciones de carrera.
5. **Multi-tenant** — salas `room:{tenant_id}:{evento_id}` aislan broadcasts.

---

## 7. Arranque local

```bash
# Terminal 1 — microservicio
cd services/realtime-seat-service
cp .env.example .env
npm install
npm run dev

# Terminal 2 — Angular (cuando integres módulo compra)
cd emitickets-canvas-sandbox
npm install socket.io-client
# Añadir HttpClientModule en AppModule
ng serve
```
