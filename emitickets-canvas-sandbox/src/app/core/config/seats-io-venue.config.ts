/**
 * Descripción semántica de zonas del mapa (referencia visual).
 * La geometría real vive en el chart/event de Seats.io; esto documenta
 * la distribución para configuración en el backoffice de Seats.io.
 */
export const SEATS_IO_VENUE_ZONES = {
  stage: {
    id: 'escenario',
    label: 'Escenario',
    color: '#9CA3AF',
    bookable: false,
    position: 'inferior-centro',
  },
  vip: {
    id: 'vip',
    categoryKey: 'vip',
    label: 'Categoría VIP',
    color: '#4A90D9',
    blocks: 3,
    description: 'Tres bloques inferiores en arco frente al escenario (centro + laterales)',
  },
  plata: {
    id: 'plata',
    categoryKey: 'plata',
    label: 'Categoría Plata',
    color: '#EAB308',
    blocks: 3,
    description: 'Tres bloques medios detrás de VIP, alineados radialmente',
  },
  bronce: {
    id: 'bronce',
    categoryKey: 'bronce',
    label: 'Categoría Bronce',
    color: '#E879A9',
    blocks: 1,
    description: 'Bloque superior continuo en arco (gradería alta)',
  },
} as const;
