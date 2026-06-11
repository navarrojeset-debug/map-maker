import { Injectable, NgZone, OnDestroy } from '@angular/core';
import { Subscription } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  buildSeatsIoPricing,
  SEATS_IO_STATUS_OVERRIDE_COLORS,
} from '../config/seats-io-categories.config';
import type { SeatStatus } from '../models/evento-asientos-status.model';
import type {
  SeatsIoBookableObject,
  SeatsIoChartConfig,
  SeatsIoExtraConfig,
  SeatsIoRegion,
  SeatsIoSeatingChartInstance,
} from '../models/seats-io.model';
import type { WsSeatHoldRejectedPayload } from '../models/seat-realtime.types';
import { SeatMapApiService } from './seat-map-api.service';
import { SeatRealtimeService } from './seat-realtime.service';
import { SeatStatusStore } from './seat-status.store';

const SCRIPT_ID = 'seats-io-chart-js';

@Injectable({ providedIn: 'root' })
export class SeatsIoService implements OnDestroy {
  private chart: SeatsIoSeatingChartInstance | null = null;
  private scriptLoadPromise: Promise<void> | null = null;
  private subscriptions = new Subscription();
  /** Evita loop releaseHold ↔ deselectObjects. */
  private suppressDeselect = false;
  private activeConfig: SeatsIoChartConfig | null = null;

  constructor(
    private readonly zone: NgZone,
    private readonly realtime: SeatRealtimeService,
    private readonly statusStore: SeatStatusStore,
    private readonly seatMapApi: SeatMapApiService,
  ) {}

  /**
   * Carga el SDK, bootstrap REST, conecta WebSocket y renderiza el chart.
   */
  async initChart(config: SeatsIoChartConfig): Promise<void> {
    this.activeConfig = config;
    await this.loadSdk(config.region);

    await this.bootstrapStatus(config.tenantId, config.eventoId);

    if (config.accessToken?.trim()) {
      this.connectRealtime(config);
    }

    this.subscriptions.unsubscribe();
    this.subscriptions = new Subscription();

    this.subscriptions.add(
      this.statusStore.statuses.subscribe(() => this.refreshChartColors()),
    );
    this.subscriptions.add(
      this.realtime.holdRejected$.subscribe((payload) =>
        this.onHoldRejected(payload),
      ),
    );

    await this.renderChart(config);
  }

  destroyChart(): void {
    this.subscriptions.unsubscribe();
    this.realtime.disconnect();
    if (this.chart) {
      this.chart.destroy();
      this.chart = null;
    }
    this.activeConfig = null;
  }

  ngOnDestroy(): void {
    this.destroyChart();
  }

  // ─── SDK ───────────────────────────────────────────────────────────────────

  private loadSdk(region: SeatsIoRegion): Promise<void> {
    if (window.seatsio?.SeatingChart) {
      return Promise.resolve();
    }
    if (this.scriptLoadPromise) {
      return this.scriptLoadPromise;
    }

    this.scriptLoadPromise = new Promise((resolve, reject) => {
      const existing = document.getElementById(SCRIPT_ID);
      if (existing) {
        existing.addEventListener('load', () => resolve());
        existing.addEventListener('error', () =>
          reject(new Error('No se pudo cargar chart.js de Seats.io')),
        );
        return;
      }

      const script = document.createElement('script');
      script.id = SCRIPT_ID;
      script.src = `https://cdn-${region}.seatsio.net/chart.js`;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () =>
        reject(new Error(`No se pudo cargar chart.js (${region})`));
      document.body.appendChild(script);
    });

    return this.scriptLoadPromise;
  }

  // ─── Render ────────────────────────────────────────────────────────────────

  private async renderChart(config: SeatsIoChartConfig): Promise<void> {
    if (!window.seatsio?.SeatingChart) {
      throw new Error('SDK Seats.io no disponible');
    }

    if (this.chart) {
      this.chart.destroy();
      this.chart = null;
    }

    const extraConfig = this.buildExtraConfig();
    const self = this;
    let renderError: Error | null = null;

    const chartConfig: Record<string, unknown> = {
      divId: config.divId,
      workspaceKey: config.workspacePublicKey,
      event: config.eventKey,
      session: 'none',
      extraConfig,
      objectColor(
        object: SeatsIoBookableObject,
        defaultColor: string,
        ec: SeatsIoExtraConfig,
      ): string {
        return self.resolveObjectColor(object, defaultColor, ec);
      },
      isObjectSelectable(
        object: SeatsIoBookableObject,
        _default: boolean,
        ec: SeatsIoExtraConfig,
      ): boolean {
        return self.isObjectSelectable(object, ec);
      },
      onChartRendered: (chart: SeatsIoSeatingChartInstance) => {
        self.zone.run(() => {
          self.chart = chart;
        });
      },
      onChartRenderingFailed: () => {
        renderError = new Error(
          'The seating chart could not be loaded — verifica workspacePublicKey, eventKey y region en environment.ts',
        );
      },
      onObjectSelected: (object: SeatsIoBookableObject) => {
        void self.zone.run(async () => {
          await self.onSeatSelected(config, object.label);
        });
      },
      onObjectDeselected: (object: SeatsIoBookableObject) => {
        void self.zone.run(async () => {
          await self.onSeatDeselected(config, object.label);
        });
      },
    };

    if (config.enableCategoryPricing) {
      chartConfig['pricing'] = buildSeatsIoPricing();
      chartConfig['priceFormatter'] = (price: number) => `$${price}`;
    }

    this.chart = new window.seatsio.SeatingChart(chartConfig).render();

    await new Promise((r) => setTimeout(r, 1500));
    if (renderError) {
      throw renderError;
    }
  }

  // ─── Realtime bridge ───────────────────────────────────────────────────────

  private connectRealtime(config: SeatsIoChartConfig): void {
    this.realtime.connect({
      tenantId: config.tenantId,
      eventoId: config.eventoId,
      accessToken: config.accessToken,
    });
  }

  private bootstrapStatus(tenantId: string, eventoId: string): Promise<void> {
    return new Promise((resolve) => {
      this.seatMapApi.loadSeatMap(tenantId, eventoId).subscribe({
        next: ({ status }) => {
          this.statusStore.hydrate(status.asientos);
          resolve();
        },
        error: () => resolve(),
      });
    });
  }

  private async onSeatSelected(
    config: SeatsIoChartConfig,
    asientoId: string,
  ): Promise<void> {
    if (!config.accessToken) return;

    const response = await this.realtime.requestHold(
      config.tenantId,
      config.eventoId,
      asientoId,
    );

    if (!response.ok) {
      await this.deselectWithoutRelease(asientoId);
    }
  }

  private async onSeatDeselected(
    config: SeatsIoChartConfig,
    asientoId: string,
  ): Promise<void> {
    if (this.suppressDeselect || !config.accessToken) return;

    await this.realtime.releaseHold(
      config.tenantId,
      config.eventoId,
      asientoId,
    );
  }

  private async onHoldRejected(payload: WsSeatHoldRejectedPayload): Promise<void> {
    await this.deselectWithoutRelease(payload.asiento_id);
  }

  private async deselectWithoutRelease(asientoId: string): Promise<void> {
    if (!this.chart) return;
    this.suppressDeselect = true;
    try {
      await this.chart.deselectObjects([asientoId]);
    } finally {
      this.suppressDeselect = false;
    }
  }

  /** Actualiza colores cuando llega seat:status_changed vía WebSocket. */
  private refreshChartColors(): void {
    if (!this.chart) return;
    void this.chart.changeConfig({ extraConfig: this.buildExtraConfig() });
  }

  // ─── Color / selectability ─────────────────────────────────────────────────

  private buildExtraConfig(): SeatsIoExtraConfig {
    const statusMap: Record<string, string> = {};
    for (const [id, record] of Object.entries(this.statusStore.snapshot)) {
      statusMap[id] = record.status;
    }

    const myHolds: Record<string, boolean> = {};
    for (const id of this.statusStore.myHoldsSnapshot) {
      myHolds[id] = true;
    }

    return { statusMap, myHolds };
  }

  private resolveObjectColor(
    object: SeatsIoBookableObject,
    defaultColor: string,
    extraConfig: SeatsIoExtraConfig,
  ): string {
    const emitStatus = extraConfig.statusMap[object.label] as SeatStatus | undefined;

    if (emitStatus === 'vendido' || emitStatus === 'bloqueado') {
      return SEATS_IO_STATUS_OVERRIDE_COLORS[emitStatus];
    }
    if (emitStatus === 'hold') {
      return extraConfig.myHolds[object.label]
        ? SEATS_IO_STATUS_OVERRIDE_COLORS['hold']
        : '#FDE047';
    }

    return defaultColor;
  }

  private isObjectSelectable(
    object: SeatsIoBookableObject,
    extraConfig: SeatsIoExtraConfig,
  ): boolean {
    if (object.objectType !== 'seat') {
      return false;
    }

    const emitStatus = extraConfig.statusMap[object.label] as SeatStatus | undefined;
    if (!emitStatus || emitStatus === 'disponible') {
      return object.selectable;
    }
    if (emitStatus === 'hold' && extraConfig.myHolds[object.label]) {
      return true;
    }
    return false;
  }
}
