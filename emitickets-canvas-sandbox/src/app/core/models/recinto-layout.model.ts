/** Contrato de exportación alineado a MongoDB `recintos_layouts`. */

export interface CalibrationLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface CanvasBackgroundMeta {
  dataUrl?: string;
  opacity: number;
  calibrationLine?: CalibrationLine;
}

export interface CanvasMeta {
  width: number;
  height: number;
  pixels_per_meter: number;
  background?: CanvasBackgroundMeta;
}

export interface BezierGuide {
  p0: { x: number; y: number };
  p1: { x: number; y: number };
  p2: { x: number; y: number };
}

export interface AsientoNode {
  asiento_id: string;
  x: number;
  y: number;
  tipo: 'silla' | 'mesa_asiento';
  meta?: { mesa_id?: string; fila_label?: string };
}

export interface FilaNode {
  fila_label: string;
  asientos: AsientoNode[];
  guia?: BezierGuide;
}

export interface EstructuraNode {
  type: 'polygon' | 'line';
  points: number[];
  locked?: boolean;
}

export interface MesaNode {
  mesa_id: string;
  x: number;
  y: number;
  radio_m: number;
  seat_count: number;
  asientos: AsientoNode[];
}

export interface ZonaNode {
  id: string;
  nombre: string;
  tipo: 'asignado' | 'general' | 'mesa';
  filas?: FilaNode[];
  mesas?: MesaNode[];
  estructura?: EstructuraNode[];
}

export interface RecintoLayout {
  _id?: string;
  tenant_id: string;
  nombre: string;
  canvas_meta: CanvasMeta;
  zonas: ZonaNode[];
}
