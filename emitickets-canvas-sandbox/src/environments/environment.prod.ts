export const environment = {
  production: true,
  sandboxTenantId: 'tenant_sandbox_01',
  defaultCanvasWidth: 1920,
  defaultCanvasHeight: 1080,
  maxBackgroundImageBytes: 10 * 1024 * 1024,

  realtime: {
    apiUrl: 'https://realtime.emitickets.com',
    wsUrl: 'https://realtime.emitickets.com',
    eventoId: '',
    accessToken: '',
  },

  seatsIo: {
    region: 'eu' as const,
    workspacePublicKey: '',
    chartKey: '',
    eventKey: '',
    enableCategoryPricing: true,
  },
};
