import type { Request, Response } from 'express';
import type { MongoStatusService } from '../services/mongo-status.service';
import type { RedisHoldService } from '../services/redis-hold.service';
import type { SeatStatusMergeService } from '../services/seat-status-merge.service';
import { extractSeatIdsFromLayout } from '../utils/layout-seats';
import { fail, ok } from '../utils/api-response';
import type { SeatMapBootstrapResponse } from '../types/seat-status.types';

/**
 * REST público para bootstrap del cliente Angular (vista compra).
 * Combina geometría (recintos_layouts) + estados efectivos.
 */
export class PublicApiController {
  constructor(
    private readonly mongo: MongoStatusService,
    private readonly merge: SeatStatusMergeService,
  ) {}

  getSeatMap = async (req: Request, res: Response): Promise<void> => {
    const { tenantId, eventoId } = req.params;

    const statusDoc = await this.mongo.getStatusDoc(tenantId, eventoId);
    if (!statusDoc) {
      fail(res, 404, 'EVENT_NOT_FOUND', 'Evento sin documento de estado');
      return;
    }

    const layout = await this.mongo.getLayout(statusDoc.layout_id, tenantId);
    if (!layout) {
      fail(res, 404, 'LAYOUT_NOT_FOUND', 'Layout no encontrado para el evento');
      return;
    }

    const seatIds = extractSeatIdsFromLayout(layout);
    const asientos = await this.merge.buildEffectiveMap(tenantId, eventoId, seatIds);

    const response: SeatMapBootstrapResponse = {
      layout: {
        _id: String(layout._id),
        tenant_id: String(layout.tenant_id),
        nombre: String(layout.nombre),
        canvas_meta: layout.canvas_meta as SeatMapBootstrapResponse['layout']['canvas_meta'],
        zonas: (layout.zonas as unknown[]) ?? [],
      },
      status: {
        evento_id: eventoId,
        layout_id: statusDoc.layout_id,
        asientos,
      },
    };

    ok(res, response);
  };

  health = (_req: Request, res: Response): void => {
    ok(res, { status: 'ok', service: 'realtime-seat-service' });
  };
}
