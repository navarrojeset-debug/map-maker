/** Tipos mínimos del SDK embebido Seats.io (chart.js CDN). */

export type SeatsIoRegion = 'eu' | 'na' | 'sa' | 'oc';

export interface SeatsIoBookableObject {
  label: string;
  status: 'free' | 'booked' | 'reservedByToken' | string;
  category?: { key: string; label: string; color?: string };
  selectable: boolean;
  objectType: string;
}

export interface SeatsIoExtraConfig {
  /** Mapa asiento_id → status Emitickets (lookup O(1) para objectColor). */
  statusMap: Record<string, string>;
  /** Holds de la sesión actual. */
  myHolds: Record<string, boolean>;
}

export interface SeatsIoCategoryConfig {
  key: string;
  label: string;
  color: string;
  price: number;
}

export interface SeatsIoChartConfig {
  divId: string;
  workspacePublicKey: string;
  chartKey: string;
  eventKey: string;
  region: SeatsIoRegion;
  tenantId: string;
  eventoId: string;
  accessToken: string;
  enableCategoryPricing: boolean;
}

export interface SeatsIoSeatingChartInstance {
  render(): SeatsIoSeatingChartInstance;
  destroy(): void;
  deselectObjects(labels: string[]): Promise<void>;
  changeConfig(config: Record<string, unknown>): Promise<void>;
  selectedObjects: string[];
}

declare global {
  interface Window {
    seatsio?: {
      SeatingChart: new (config: Record<string, unknown>) => SeatsIoSeatingChartInstance;
    };
  }
}

export {};
