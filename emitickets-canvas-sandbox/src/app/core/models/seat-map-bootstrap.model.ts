/**
 * Respuesta REST de bootstrap para la vista de compra.
 * Combina geometría estática (recintos_layouts) + estados en vivo.
 */

import type { RecintoLayout } from './recinto-layout.model';
import type { SeatStatusMap } from './evento-asientos-status.model';

export interface SeatMapBootstrap {
  layout: RecintoLayout;
  status: {
    evento_id: string;
    layout_id: string;
    asientos: SeatStatusMap;
  };
}

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
}

export interface ApiErrorResponse {
  success: false;
  error: string;
  code: string;
  details?: unknown;
}
