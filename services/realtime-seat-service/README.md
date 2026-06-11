# Realtime Seat Service

Microservicio Node.js + Socket.io para holds y estados de asientos en tiempo real (Emitickets SaaS multi-tenant).

## Arranque local

```bash
cd services/realtime-seat-service
cp .env.example .env
npm install
npm run dev
```

## Endpoints REST

| Método | Ruta | Autenticación | Descripción |
|--------|------|---------------|-------------|
| `GET` | `/health` | — | Health check |
| `GET` | `/api/v1/tenants/:tenantId/events/:eventoId/seat-map` | — | Bootstrap: layout + estados efectivos |
| `POST` | `/internal/v1/events/:eventoId/seats/sold` | `X-Internal-Api-Key` | Marca asiento vendido (Laravel) |
| `POST` | `/internal/v1/events/:eventoId/seats/bulk-sold` | `X-Internal-Api-Key` | Venta múltiple |
| `DELETE` | `/internal/v1/events/:eventoId/holds/:asientoId` | `X-Internal-Api-Key` | Libera hold forzado |

## Eventos WebSocket (`path: /realtime`)

### Cliente → Servidor

| Evento | Payload |
|--------|---------|
| `room:join` | `{ tenant_id, evento_id, access_token }` |
| `seat:hold` | `{ tenant_id, evento_id, asiento_id }` |
| `seat:release` | `{ tenant_id, evento_id, asiento_id }` |

### Servidor → Cliente

| Evento | Payload |
|--------|---------|
| `room:joined` | Snapshot inicial (`asientos`, `my_holds`) |
| `seat:status_changed` | Cambio incremental por asiento |
| `seat:hold_rejected` | Hold rechazado (carrera / vendido) |
| `waitroom:queued` | Usuario en cola virtual |
| `waitroom:admitted` | Token para reintentar `room:join` |

## Integración Laravel

Tras checkout exitoso, Laravel debe llamar:

```http
POST /internal/v1/events/{eventoId}/seats/sold
X-Internal-Api-Key: {INTERNAL_API_KEY}
Content-Type: application/json

{
  "tenant_id": "tenant_moviro_01",
  "asiento_id": "A-2",
  "canal": "web",
  "ticket_id": "tk_8839"
}
```
