/**
 * Configuración local — sustituye los valores marcados con TODO
 * por los de tu Dashboard Seats.io y el microservicio Node.
 */
export const environment = {
  production: false,
  sandboxTenantId: 'tenant_sandbox_01',
  defaultCanvasWidth: 1920,
  defaultCanvasHeight: 1080,
  maxBackgroundImageBytes: 10 * 1024 * 1024,

  /**
   * Microservicio `services/realtime-seat-service`
   * Puerto por defecto: 4000 (ver PORT en .env del servicio Node).
   */
  realtime: {
    apiUrl: 'http://localhost:4000',
    wsUrl: 'http://localhost:4000',
    /** ID del evento en MongoDB / Laravel (colección evento_asientos_status). */
    eventoId: 'laravel_ev_883',
    /**
     * JWT con tenant_id, evento_id, session_id (firmado con JWT_SECRET del servicio Node).
     * Vacío = el mapa Seats.io carga, pero Realtime queda desconectado.
     */
    accessToken: '',
  },

  /**
   * Seats.io — https://app.seats.io → Workspaces → Settings / Charts / Events
   */
  seatsIo: {
    /** Región de tu cuenta: 'eu' | 'na' | 'sa' | 'oc' (Settings → Region). */
    region: 'eu' as const,

    /**
     * TODO: Settings → Workspace → Public workspace key
     * Formato típico: UUID, ej. '3d4f5a6b-....'
     * Demo global (solo pruebas): 'publicDemoKey'
     */
    workspacePublicKey: '',

    /**
     * TODO: Charts → [tu mapa del teatro] → Key
     * Referencia del plano; el renderer usa eventKey, no chartKey.
     */
    chartKey: '',

    /**
     * TODO: Events → [evento del teatro] → Key
     * Obligatorio para renderizar el mapa embebido.
     * Demo (con publicDemoKey): 'smallTheatreEvent2'
     */
    eventKey: '',

    /**
     * true solo si en Seats.io creaste categorías con keys: vip, plata, bronce.
     * Si es false, no se envía pricing (evita error al cargar el chart).
     */
    enableCategoryPricing: false,
  },
};
