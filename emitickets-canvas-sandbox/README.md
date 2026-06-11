# emitickets-canvas-sandbox

Motor gráfico aislado (Hito 1) para diseño de mapas de asientos Emitickets. **Sin integración con Laravel** — export/import JSON local.

## Requisitos

- Node.js 16.x o 18.x (recomendado)
- npm 8+

## Stack

| Paquete | Versión |
|---------|---------|
| Angular | **14.3.0** |
| TypeScript | ~4.7 (strict) |
| Konva | 9.x (wrapper imperativo; `ng2-konva` requiere Angular ≥16) |

## Comandos

```bash
cd emitickets-canvas-sandbox
npm install
npm start          # http://localhost:4200 → /designer
npm run build      # dist/emitickets-canvas-sandbox
```

## Estructura (`src/app`)

```
core/           # modelos MongoDB, servicios (escala, persistencia, nombres)
features/
  map-designer/ # página diseñador, Konva stage, toolbar, paneles
shared/ui/      # controles reutilizables
```

## Flujo sandbox

1. **Cargar plano** (.jpg/.png) → capa fondo + modo calibración obligatorio.
2. **Calibrar** → línea A–B + metros → `pixels_per_meter`.
3. Dibujar filas, mesas, estructura (en desarrollo por HU).
4. **Exportar JSON** → contrato `recintos_layouts`.
5. **Importar JSON** → restaurar lienzo.

Ejemplo mínimo: `src/assets/examples/layout-empty.example.json`.

## Variables de entorno

`src/environments/environment.ts`:

- `sandboxTenantId`: `tenant_sandbox_01`
- `defaultCanvasWidth` / `defaultCanvasHeight`: 1920×1080

## Referencias

- `../docs/01_PLAN_ARQUITECTURA_REALTIME_SAAS.md`
- `../docs/02_HITO_1_MOTOR_GRAFICO_SANDBOX.md`
- `../docs/03_REQUISITOS_TECNICOS_ANGULAR_DISEÑADOR.md`
