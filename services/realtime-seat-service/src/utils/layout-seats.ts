/**
 * Extrae todos los asiento_id del layout (recintos_layouts)
 * para validar holds y construir snapshots.
 */
export function extractSeatIdsFromLayout(layout: Record<string, unknown>): string[] {
  const ids = new Set<string>();
  const zonas = layout.zonas as Array<Record<string, unknown>> | undefined;
  if (!zonas) return [];

  for (const zona of zonas) {
    const filas = zona.filas as Array<Record<string, unknown>> | undefined;
    if (filas) {
      for (const fila of filas) {
        const asientos = fila.asientos as Array<{ asiento_id: string }> | undefined;
        asientos?.forEach((a) => ids.add(a.asiento_id));
      }
    }

    const mesas = zona.mesas as Array<Record<string, unknown>> | undefined;
    if (mesas) {
      for (const mesa of mesas) {
        const asientos = mesa.asientos as Array<{ asiento_id: string }> | undefined;
        asientos?.forEach((a) => ids.add(a.asiento_id));
      }
    }
  }

  return [...ids];
}
