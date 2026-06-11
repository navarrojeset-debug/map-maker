import { Injectable, NgZone, OnDestroy } from '@angular/core';
import { Observable, Subject } from 'rxjs';
import { io, Socket } from 'socket.io-client';
import { environment } from '../../../environments/environment';
import type { SeatStatusRecord } from '../models/evento-asientos-status.model';
import type {
  WsRoomJoinPayload,
  WsSeatActionPayload,
  WsSeatHoldRejectedPayload,
  WsSeatStatusChangedPayload,
  WsWaitroomAdmittedPayload,
  WsWaitroomQueuedPayload,
  WsAckResponse,
} from '../models/seat-realtime.types';
import { SeatStatusStore } from './seat-status.store';

export interface PurchaseContext {
  tenantId: string;
  eventoId: string;
  accessToken: string;
}

/** URL del microservicio Node (realtime-seat-service, puerto 4000 por defecto). */
function resolveRealtimeWsUrl(): string {
  return environment.realtime?.wsUrl ?? 'http://localhost:4000';
}

@Injectable({ providedIn: 'root' })
export class SeatRealtimeService implements OnDestroy {
  private socket: Socket | null = null;

  private readonly holdRejectedSubject = new Subject<WsSeatHoldRejectedPayload>();
  private readonly waitroomQueuedSubject = new Subject<WsWaitroomQueuedPayload>();
  private readonly waitroomAdmittedSubject = new Subject<WsWaitroomAdmittedPayload>();
  private readonly connectionErrorSubject = new Subject<string>();

  readonly holdRejected$ = this.holdRejectedSubject.asObservable();
  readonly waitroomQueued$ = this.waitroomQueuedSubject.asObservable();
  readonly waitroomAdmitted$ = this.waitroomAdmittedSubject.asObservable();
  readonly connectionError$ = this.connectionErrorSubject.asObservable();

  constructor(
    private readonly store: SeatStatusStore,
    private readonly zone: NgZone,
  ) {}

  connect(ctx: PurchaseContext): void {
    this.disconnect();

    const wsUrl = resolveRealtimeWsUrl();
    console.info('[SeatRealtime] Conectando a', wsUrl, 'path=/realtime');

    this.socket = io(wsUrl, {
      path: '/realtime',
      transports: ['websocket', 'polling'],
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: 5,
    });

    this.socket.on('connect', () => {
      console.info('[SeatRealtime] Socket conectado', this.socket?.id);
      this.zone.run(() => this.store.setConnected(true));
      this.joinRoom(ctx);
    });

    this.socket.on('disconnect', (reason) => {
      console.warn('[SeatRealtime] Desconectado:', reason);
      this.zone.run(() => this.store.setConnected(false));
    });

    this.socket.on('connect_error', (err: Error) => {
      const msg = `No se pudo conectar a ${wsUrl} — ¿está corriendo realtime-seat-service? (${err.message})`;
      console.error('[SeatRealtime]', msg);
      this.zone.run(() => {
        this.store.setConnected(false);
        this.connectionErrorSubject.next(msg);
      });
    });

    this.socket.on('room:joined', (payload) => {
      this.zone.run(() => {
        this.store.hydrate(payload.asientos, payload.my_holds);
      });
    });

    this.socket.on('seat:status_changed', (payload: WsSeatStatusChangedPayload) => {
      this.zone.run(() => {
        this.store.patchSeat(payload.asiento_id, payload.record);
      });
    });

    this.socket.on('seat:hold_rejected', (payload: WsSeatHoldRejectedPayload) => {
      this.zone.run(() => this.holdRejectedSubject.next(payload));
    });

    this.socket.on('waitroom:queued', (payload: WsWaitroomQueuedPayload) => {
      this.zone.run(() => this.waitroomQueuedSubject.next(payload));
    });

    this.socket.on('waitroom:admitted', (payload: WsWaitroomAdmittedPayload) => {
      this.zone.run(() => {
        this.waitroomAdmittedSubject.next(payload);
        this.joinRoom({
          tenantId: payload.tenant_id,
          eventoId: payload.evento_id,
          accessToken: payload.access_token,
        });
      });
    });
  }

  async requestHold(
    tenantId: string,
    eventoId: string,
    asientoId: string,
  ): Promise<WsAckResponse<SeatStatusRecord>> {
    const response = await this.emitWithAck<WsAckResponse<SeatStatusRecord>>('seat:hold', {
      tenant_id: tenantId,
      evento_id: eventoId,
      asiento_id: asientoId,
    });
    if (response.ok) {
      this.store.addMyHold(asientoId);
    }
    return response;
  }

  async releaseHold(
    tenantId: string,
    eventoId: string,
    asientoId: string,
  ): Promise<WsAckResponse> {
    const response = await this.emitWithAck<WsAckResponse>('seat:release', {
      tenant_id: tenantId,
      evento_id: eventoId,
      asiento_id: asientoId,
    });
    if (response.ok) {
      this.store.removeMyHold(asientoId);
    }
    return response;
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }
    this.store.reset();
  }

  ngOnDestroy(): void {
    this.disconnect();
    this.holdRejectedSubject.complete();
    this.waitroomQueuedSubject.complete();
    this.waitroomAdmittedSubject.complete();
    this.connectionErrorSubject.complete();
  }

  private joinRoom(ctx: PurchaseContext): void {
    const payload: WsRoomJoinPayload = {
      tenant_id: ctx.tenantId,
      evento_id: ctx.eventoId,
      access_token: ctx.accessToken,
    };
    this.emitWithAck('room:join', payload).catch((err) => {
      console.warn('[SeatRealtime] room:join falló:', err);
    });
  }

  private emitWithAck<T>(event: string, payload: WsSeatActionPayload | WsRoomJoinPayload): Promise<T> {
    return new Promise((resolve, reject) => {
      if (!this.socket?.connected) {
        reject(new Error('Socket no conectado'));
        return;
      }
      this.socket.emit(event, payload, (response: T) => resolve(response));
    });
  }
}
