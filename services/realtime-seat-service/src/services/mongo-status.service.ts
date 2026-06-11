import { Collection, Db, MongoClient } from 'mongodb';
import { env } from '../config/env';
import type {
  EventoAsientosStatusDoc,
  SeatStatusRecord,
} from '../types/seat-status.types';

const STATUS_COLLECTION = 'evento_asientos_status';
const LAYOUT_COLLECTION = 'recintos_layouts';

/**
 * Persistencia de estados duraderos (vendido, bloqueado admin).
 * Los holds viven en Redis; Mongo refleja ventas confirmadas.
 */
export class MongoStatusService {
  private client: MongoClient | null = null;
  private db: Db | null = null;

  async connect(): Promise<void> {
    this.client = new MongoClient(env.mongodbUri);
    await this.client.connect();
    this.db = this.client.db(env.mongodbDb);
  }

  private statusCol(): Collection<EventoAsientosStatusDoc> {
    if (!this.db) throw new Error('MongoDB no conectado');
    return this.db.collection<EventoAsientosStatusDoc>(STATUS_COLLECTION);
  }

  private layoutCol(): Collection<Record<string, unknown>> {
    if (!this.db) throw new Error('MongoDB no conectado');
    return this.db.collection(LAYOUT_COLLECTION);
  }

  async getStatusDoc(tenantId: string, eventoId: string): Promise<EventoAsientosStatusDoc | null> {
    return this.statusCol().findOne({ tenant_id: tenantId, evento_id: eventoId });
  }

  async getLayout(layoutId: string, tenantId: string): Promise<Record<string, unknown> | null> {
    return this.layoutCol().findOne({ _id: layoutId, tenant_id: tenantId } as never);
  }

  async markSold(
    tenantId: string,
    eventoId: string,
    asientoId: string,
    record: Pick<SeatStatusRecord, 'canal' | 'ticket_id'>,
  ): Promise<SeatStatusRecord> {
    const now = new Date().toISOString();
    const seatRecord: SeatStatusRecord = {
      status: 'vendido',
      canal: record.canal,
      ticket_id: record.ticket_id,
      updated_at: now,
    };

    await this.statusCol().updateOne(
      { tenant_id: tenantId, evento_id: eventoId },
      {
        $set: {
          [`asientos.${asientoId}`]: seatRecord,
          tenant_id: tenantId,
          evento_id: eventoId,
        },
      },
      { upsert: true },
    );

    return seatRecord;
  }

  async getPersistedSeat(
    tenantId: string,
    eventoId: string,
    asientoId: string,
  ): Promise<SeatStatusRecord | null> {
    const doc = await this.getStatusDoc(tenantId, eventoId);
    return doc?.asientos[asientoId] ?? null;
  }

  async disconnect(): Promise<void> {
    await this.client?.close();
    this.client = null;
    this.db = null;
  }
}
