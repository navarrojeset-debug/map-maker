# Requisitos Técnicos Angular: Diseñador de Mapas (Sandbox → Producción)

**Alcance:** Hito 1 — Motor gráfico aislado (`emitickets-canvas-sandbox`)  
**Referencias:** `01_PLAN_ARQUITECTURA_REALTIME_SAAS.md`, `02_HITO_1_MOTOR_GRAFICO_SANDBOX.md`  
**Actor:** Diseñador del Inquilino SaaS (tenant)

Este documento traduce las historias de usuario del diseñador en especificaciones de ingeniería Angular, alineadas con el modelo de datos `recintos_layouts` y preparadas para la evolución hacia Admin/Cliente en producción.

---

## 0. Contexto arquitectónico (vínculo con el plan global)

| Capa | Rol en Hito 1 | Evolución post-sandbox |
|------|---------------|------------------------|
| **Angular Sandbox** | Editor geométrico; export/import JSON local | Módulo embebido en Admin Emitickets |
| **Laravel API** | No se consume | CRUD de layouts, `tenant_id`, eventos |
| **MongoDB** | Contrato de exportación | Persistencia de `recintos_layouts` |
| **Node + Socket.io** | Fuera de alcance del diseñador | Cliente de compra (holds, colores en vivo) |
| **Redis** | No aplica al editor | Solo runtime de venta |

El diseñador **solo produce geometría estática** compatible con `recintos_layouts`. Los estados (`hold`, `vendido`) pertenecen a `evento_asientos_status` y al flujo WebSocket descrito en el plan — no al sandbox del Hito 1.

---

## 1. Proyecto y stack Angular obligatorio

### 1.1 Bootstrap del sandbox

```bash
ng new emitickets-canvas-sandbox --routing --style=scss --standalone
cd emitickets-canvas-sandbox
npm install konva ng2-konva
# Alternativa evaluada: fabric + ng2-fabricjs (decisión única por proyecto)
```

**Versión mínima:** Angular 18+, TypeScript strict, standalone components por defecto.

### 1.2 Librería de canvas (decisión recomendada: Konva.js)

| Criterio | Konva | Fabric |
|----------|-------|--------|
| Capas nativas (`Layer`) | Sí | Grupos manuales |
| Bezier / Path editing | `Konva.Path`, anchors | Bueno |
| Rendimiento 1k+ nodos | Stage + batchDraw | Aceptable |
| Integración Angular | `ng2-konva` | Wrappers menos maduros |

**Requisito:** Una sola librería por proyecto; no mezclar Konva y Fabric.

### 1.3 Estructura de carpetas sugerida

```
src/app/
├── core/
│   ├── models/           # DTOs alineados a MongoDB
│   ├── services/
│   │   ├── scale.service.ts
│   │   ├── layout-persistence.service.ts
│   │   └── seat-naming.service.ts
│   └── utils/            # bezier, polar, meters-to-px
├── features/
│   └── map-designer/
│       ├── pages/
│       │   └── designer-page.component.ts
│       ├── components/
│       │   ├── canvas-stage/      # wrapper Konva Stage
│       │   ├── toolbar/
│       │   ├── properties-panel/
│       │   ├── calibration-overlay/
│       │   └── opacity-control/
│       └── state/
│           └── designer.store.ts  # signals o NgRx lite
└── shared/
    └── ui/               # sliders, prompts, file input
```

### 1.4 Estado de la aplicación

- **Preferencia Hito 1:** Angular Signals (`signal`, `computed`, `effect`) + servicios inyectables; sin NgRx salvo que el equipo ya lo use en Admin.
- **Fuente de verdad:** modelo inmutable `RecintoLayout` en memoria; el Stage de Konva es vista derivada.
- **Persistencia Hito 1:** `LayoutPersistenceService` — `exportToJson()` / `importFromJson(File)` vía `Blob` + `<input type="file">`; sin `HttpClient` a Laravel.

---

## 2. Modelo de dominio (contrato JSON ↔ MongoDB)

El export del diseñador debe serializarse al esquema de `recintos_layouts`:

```typescript
// core/models/recinto-layout.model.ts

export interface CanvasMeta {
  width: number;
  height: number;
  pixels_per_meter: number;
  background?: {
    dataUrl?: string;      // sandbox: base64 embebido o omitido en prod (URL S3)
    opacity: number;       // 0..1
    calibrationLine?: { x1: number; y1: number; x2: number; y2: number };
  };
}

export interface AsientoNode {
  asiento_id: string;      // ej. "B-3", "M15-S4"
  x: number;
  y: number;
  tipo: 'silla' | 'mesa_asiento';
  meta?: { mesa_id?: string; fila_label?: string };
}

export interface FilaNode {
  fila_label: string;
  asientos: AsientoNode[];
  guia?: BezierGuide;      // opcional para re-edición
}

export interface ZonaNode {
  id: string;
  nombre: string;
  tipo: 'asignado' | 'general' | 'mesa';
  filas?: FilaNode[];
  mesas?: MesaNode[];
  estructura?: EstructuraNode[];  // polígonos no vendibles
}

export interface RecintoLayout {
  _id?: string;
  tenant_id: string;       // mock fijo en sandbox: "tenant_sandbox_01"
  nombre: string;
  canvas_meta: CanvasMeta;
  zonas: ZonaNode[];
}
```

**Regla:** Todo cálculo interno usa metros; la persistencia guarda coordenadas en **píxeles del lienzo de diseño** (1920×1080 por defecto) más `pixels_per_meter` para trazabilidad.

---

## 3. Motor de capas Konva

### 3.1 Stage y capas

```typescript
// Tres Konva.Layer fijos, orden z-index:
backgroundLayer   // Konva.Image — plano guía
structureLayer    // Konva.Line, Konva.Path — no selectable en modo venta
interactiveLayer  // Konva.Group por asiento/mesa/fila
overlayLayer      // guías, bbox selección, calibración (no exportar)
```

| Capa | `listening` | Export |
|------|-------------|--------|
| Fondo | false en modo calibración parcial | meta en JSON |
| Estructura | false si `locked: true` | `estructura[]` bajo zona |
| Interactiva | true | `asientos` / `filas` / `mesas` |
| Overlay | true | excluido |

### 3.2 Viewport responsive

- Contenedor DOM: `ResizeObserver` → recalcula `scale = min(containerW/canvasW, containerH/canvasH)`.
- Aplicar `stage.scale({ x: scale, y: scale })` y centrar con offset; **no** mutar coordenadas guardadas en el modelo.
- Pinch-zoom y paneo: `Konva` draggable Stage o capa contenedora con límites al bounding del layout.

---

## 4. Historia de Usuario 1 — Plano guía, calibración y opacidad

### 4.1 Requisitos funcionales → técnicos

| Criterio Gherkin | Implementación Angular |
|------------------|------------------------|
| Carga `.jpg`/`.png` | `BackgroundImportComponent`: `FileReader.readAsDataURL` → `HTMLImageElement` → `Konva.Image` en `backgroundLayer` |
| Selector opacidad 0–100% | `opacity` signal 0..1 → `image.opacity(value)`; binding a `<input type="range">` |
| Herramienta calibración A→B | Modo `ToolMode.CALIBRATE`: `CalibrationOverlayComponent` captura `mousedown/mousemove/mouseup` en overlay |
| Prompt metros | `MatDialog` o panel flotante; validación `distanceMeters > 0` |
| Bloqueo lienzo + guardar escala | `ScaleService.lock()` deshabilita otras herramientas hasta confirmar |

### 4.2 Algoritmo `pixelsPerMeter`

```typescript
// scale.service.ts
setCalibration(linePx: number, meters: number): void {
  const ppm = linePx / meters;
  this.pixelsPerMeter.set(ppm);
  this.isCalibrated.set(true);
  this.canvasMeta.update(m => ({ ...m, pixels_per_meter: ppm }));
}

metersToPx(m: number): number {
  return m * this.pixelsPerMeter();
}
```

**Fórmula:** `pixelsPerMeter = distanciaPixeles / distanciaMetros` donde `distanciaPixeles = hypot(x2-x1, y2-y1)`.

### 4.3 Flujo de estados

```
EMPTY → IMAGE_LOADED → CALIBRATION_REQUIRED → CALIBRATED → EDITING
```

- Tras primera imagen: transición obligatoria a `CALIBRATION_REQUIRED` (no se permiten herramientas de asiento hasta `CALIBRATED`).
- `canvas_meta.background.calibrationLine` se persiste en export.

### 4.4 Criterios de aceptación técnicos

- [ ] Rechazar archivos no imagen y > 10 MB (configurable).
- [ ] Opacidad persiste en JSON `canvas_meta.background.opacity`.
- [ ] Sin calibración: toolbar de filas/mesas deshabilitado con tooltip explicativo.

---

## 5. Historia de Usuario 2 — Filas paramétricas (rectas y Bézier)

### 5.1 Herramienta "Crear Fila"

**Componentes:** `RowToolService`, `BezierGuide` (tres puntos: `P0`, `P1`, `P2` para cuadrática).

| Fase | Comportamiento |
|------|----------------|
| Pointer down | Fija `P0` |
| Pointer move | Preview: recta `P0→cursor` o arco si `P1` ya existe |
| Pointer up (2º clic) | Fija `P2`; entra modo edición con handles |
| Panel props | `seatCount`, `seatSpacingMeters` (default 0.55 m), `prefix`, `startNumber`, `numbering: 'consecutive' \| 'odd' \| 'even'` |

### 5.2 Distribución de asientos sobre Bézier cuadrática

Para `n` asientos, parámetro uniforme `t_i = i / (n - 1)` (o espaciado por **longitud de arco** si `seatSpacingMeters` está definido):

```
B(t) = (1-t)²P0 + 2(1-t)tP1 + t²P2
```

**Servicio:** `SeatDistributionService.distributeOnQuadraticBezier(guide, count, spacingM?)`.

- Radio visual del asiento: `metersToPx(0.45)` (diámetro ~0.45 m, configurable).
- Cada asiento: `Konva.Circle` + `attrs.asiento_id` en `interactiveLayer`.

### 5.3 Nombrado masivo

```typescript
// seat-naming.service.ts
buildSeatIds(prefix: string, start: number, count: number, mode: NumberingMode): string[] {
  // "Fila B" + start 1 → B-1, B-2, B-3
  // odd: 1,3,5 — even: 2,4,6
}
```

Al confirmar fila: push a `ZonaNode.filas[]` y destruir guía del overlay.

### 5.4 Herramientas avanzadas (casos de uso)

| Herramienta | Requisito técnico |
|-------------|------------------|
| Clonación desplazada | `duplicateRowAlongNormal(row, offsetMeters, count, prefixIncrement)` — desplaza `P0,P1,P2` en normal a la curva |
| Handles curvatura | `Konva.Circle` anchors draggable → `effect` recalcula posiciones en tiempo real (`batchDraw`) |

### 5.5 Criterios de aceptación técnicos

- [ ] Preview ≥ 30 FPS con 24 asientos en fila (throttle `requestAnimationFrame`).
- [ ] Recalcular posiciones al mover cualquier handle sin perder IDs hasta confirmar.
- [ ] Confirmación escribe `fila_label` y `asientos[]` en modelo.

---

## 6. Historia de Usuario 3 — Mesas y sillas perimetrales

### 6.1 Entidad `MesaNode`

```typescript
interface MesaNode {
  mesa_id: string;           // "M15" → display "Mesa 15"
  x: number;
  y: number;
  radio_m: number;           // default 0.5 m (1 m diámetro)
  seat_count: number;
  asientos: AsientoNode[];   // M15-S1 .. M15-Sn
}
```

### 6.2 Distribución radial

```typescript
for (let i = 0; i < seatCount; i++) {
  const angle = (2 * Math.PI * i) / seatCount;
  const cx = mesaX + metersToPx(radio_m + seatOffsetM) * Math.cos(angle);
  const cy = mesaY + metersToPx(radio_m + seatOffsetM) * Math.sin(angle);
}
```

- `seatOffsetM`: distancia silla–borde mesa (default 0.25 m).
- Mesa: `Konva.Circle` no vendible o semi-transparente; sillas: hijos seleccionables del `Konva.Group`.

### 6.3 Renombrado en cascada

`PropertiesPanel` observa `mesa_id`:

```typescript
renameMesa(group: MesaNode, newLabel: string): void {
  const code = parseMesaCode(newLabel); // "Mesa 15" → "M15"
  group.mesa_id = code;
  group.asientos.forEach((a, i) => {
    a.asiento_id = `${code}-S${i + 1}`;
    updateKonvaLabel(a);
  });
}
```

### 6.4 Rejilla de mesas (Caso de Uso 2)

`GridArrayTool`:

- Inputs: `columns`, `rows`, `gapHorizontalM`, `gapVerticalM`.
- Instancia `columns × rows` grupos; renumeración secuencial `Mesa 1` … `Mesa N`.
- **Performance:** crear nodos en loop con un solo `layer.batchDraw()` al final; objetivo < 500 ms para 25 mesas × 10 sillas.

### 6.5 Criterios de aceptación técnicos

- [ ] Cambiar `seat_count` re-distribuye sillas preservando `mesa_id`.
- [ ] 275 nodos interactivos: zoom/pan sin congelar UI > 100 ms por frame.

---

## 7. Historia de Usuario 4 — Agrupación jerárquica (Zonas)

### 7.1 Selección múltiple

- **Marquee selection:** rectángulo en `overlayLayer`; intersección AABB con bounding boxes de grupos Konva.
- Atajo: Shift+clic suma/quita de `selectionStore`.

### 7.2 Acción "Agrupar en Sección"

```typescript
createZona(nombre: string, selectedIds: string[]): ZonaNode {
  return {
    id: slugify(nombre),
    nombre,
    tipo: 'asignado',
    filas: collectFilas(selectedIds),
    mesas: collectMesas(selectedIds),
  };
}
```

- Reasignar hijos al `ZonaNode`; eliminar duplicados en zona "sin asignar".
- Panel lateral: árbol jerárquico `Zona → Fila → Asiento` / `Zona → Mesa → Silla`.

### 7.3 Export anidado

El JSON final **debe** reflejar la jerarquía de `recintos_layouts.zonas[]` — no un array plano suelto.

### 7.4 Criterios de aceptación técnicos

- [ ] Agrupar ≥ 2 filas bajo nombre `Platea Alta` produce un solo `ZonaNode` en export.
- [ ] Desagrupar restaura elementos editables sin pérdida de coordenadas.

---

## 8. Servicios transversales

### 8.1 `LayoutPersistenceService`

| Método | Descripción |
|--------|-------------|
| `exportToJson(layout: RecintoLayout): void` | `JSON.stringify` → `Blob` → descarga `layout_{timestamp}.json` |
| `importFromJson(file: File): Observable<RecintoLayout>` | Validación schema (Zod opcional) → hidrata Stage |
| `validateLayout(layout): ValidationResult` | IDs únicos, calibración presente, zonas no vacías |

### 8.2 `DesignerStore` (signals)

```typescript
toolMode = signal<ToolMode>('select');
selectedIds = signal<string[]>([]);
activeZonaId = signal<string | null>(null);
layout = signal<RecintoLayout>(initialLayout);
isCalibrated = computed(() => layout().canvas_meta.pixels_per_meter > 0);
```

### 8.3 Herramientas de estructura (capa intermedia)

- Polígono libre: clicks sucesivos + cierre; `listening: false`, `locked: true`.
- Export en `zona.estructura[]` con `{ type: 'polygon', points: number[] }`.

---

## 9. UI del diseñador (mínimo viable)

| Zona pantalla | Contenido |
|---------------|-----------|
| Top | Logo sandbox, nombre layout, Export / Import JSON |
| Izquierda | Toolbar iconos: Seleccionar, Calibrar, Fila, Mesa, Polígono, Duplicar, Rejilla |
| Centro | `CanvasStageComponent` 100% altura |
| Derecha | `PropertiesPanel`: contexto según selección |
| Bottom (opcional) | Opacidad fondo, coordenadas cursor, escala actual |

**Accesibilidad Hito 1:** teclado — `Delete` elimina selección, `Esc` cancela herramienta activa, `Ctrl+Z` undo (stack local 50 niveles recomendado).

---

## 10. Rendimiento y calidad

| Métrica | Objetivo sandbox |
|---------|------------------|
| Nodos interactivos | 1 000+ sin degradación perceptible |
| Frame time | < 16 ms en idle; < 33 ms durante drag masivo |
| Memoria imagen fondo | Downscale si ancho > 4096 px antes de Konva |
| Bundle inicial | Lazy route `/designer`; Konva en chunk separado |

**Técnicas obligatorias:**

- `layer.listening(false)` en capas no activas durante drag.
- `perfectDrawEnabled(false)` en círculos de asiento.
- Debounce 16 ms en recálculo Bézier durante drag de handles.

---

## 11. Seguridad y multi-tenant (preparación producción)

En sandbox: `tenant_id` hardcodeado en `environment.sandboxTenantId`.

En producción (fuera Hito 1, pero diseñar interfaces ya):

```typescript
interface DesignerContext {
  tenantId: string;
  layoutId?: string;
  authToken: string;
}
```

- El módulo diseñador recibirá `tenantId` por DI; el export siempre incluye `tenant_id`.
- No incrustar tokens en JSON exportado.

---

## 12. Matriz de trazabilidad: Historia → Entregable

| HU | Componentes / Servicios | Entregable verificable |
|----|-------------------------|------------------------|
| HU1 | `BackgroundImport`, `CalibrationOverlay`, `ScaleService`, `OpacityControl` | JSON con `pixels_per_meter` y `background.opacity` |
| HU2 | `RowToolService`, `SeatDistributionService`, `SeatNamingService` | Fila Bézier con IDs `B-1…B-n` en JSON |
| HU3 | `TableToolService`, `PolarLayoutUtil`, `GridArrayTool` | Mesa `M15` + sillas `M15-S1…S8` |
| HU4 | `SelectionService`, `ZonaGroupingService`, tree panel | `zonas[].filas` anidadas bajo `Platea Alta` |

---

## 13. Definition of Done — Hito 1 (diseñador Angular)

1. Proyecto `emitickets-canvas-sandbox` compila y arranca sin dependencias de Laravel.
2. Las cuatro historias de usuario pasan sus escenarios Gherkin manualmente documentados (checklist QA).
3. Caso de Uso 1 (teatro arqueado) y Caso de Uso 2 (rejilla 5×5) reproducibles con video o capturas.
4. Export JSON validado contra estructura `recintos_layouts` del plan arquitectónico.
5. Import JSON restaura el lienzo con precisión sub-pixel en posiciones de asiento.
6. README del sandbox con comandos `ng serve` y formato JSON de ejemplo.

---

## 14. Evolución post-sandbox (no implementar en Hito 1)

| Feature | Integración |
|---------|-------------|
| Guardar en API | `POST /api/tenants/{id}/layouts` → MongoDB |
| Imagen fondo en S3 | URL en `canvas_meta.background` en lugar de base64 |
| Vista cliente compra | Otro módulo Angular + Socket.io; colores según `evento_asientos_status` |
| Cola virtual | Validación token JWT en guard de ruta cliente |

El diseñador **no** abre sockets ni pinta estados `hold`/`vendido`; eso es responsabilidad del cliente de venta descrito en `01_PLAN_ARQUITECTURA_REALTIME_SAAS.md` §3–4.
