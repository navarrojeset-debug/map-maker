import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  ViewChild,
} from '@angular/core';
import { Subscription } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { SEATS_IO_CATEGORIES } from '../../../../core/config/seats-io-categories.config';
import { SEATS_IO_VENUE_ZONES } from '../../../../core/config/seats-io-venue.config';
import type { SeatsIoChartConfig } from '../../../../core/models/seats-io.model';
import { SeatRealtimeService } from '../../../../core/services/seat-realtime.service';
import { SeatsIoService } from '../../../../core/services/seats-io.service';
import { SeatStatusStore } from '../../../../core/services/seat-status.store';

/**
 * Vista embebida Seats.io + Realtime.
 * Configuración centralizada en src/environments/environment.ts
 */
@Component({
  selector: 'app-seats-io-chart',
  templateUrl: './seats-io-chart.component.html',
  styleUrls: ['./seats-io-chart.component.scss'],
})
export class SeatsIoChartComponent implements AfterViewInit, OnDestroy {
  @ViewChild('chartContainer', { static: true })
  chartContainer!: ElementRef<HTMLDivElement>;

  readonly categories = SEATS_IO_CATEGORIES;
  readonly venueZones = SEATS_IO_VENUE_ZONES;

  loading = true;
  error: string | null = null;
  isConnected = false;
  realtimeLabel = 'Realtime desconectado';

  private readonly containerId = 'emitickets-seats-io-chart';
  private readonly subs = new Subscription();

  constructor(
    public readonly statusStore: SeatStatusStore,
    private readonly seatsIo: SeatsIoService,
    private readonly realtime: SeatRealtimeService,
  ) {}

  ngAfterViewInit(): void {
    this.chartContainer.nativeElement.id = this.containerId;

    this.subs.add(
      this.statusStore.isConnected.subscribe((v) => {
        this.isConnected = v;
        this.updateRealtimeLabel();
      }),
    );
    this.subs.add(
      this.realtime.connectionError$.subscribe((msg) => {
        this.realtimeLabel = msg;
      }),
    );

    void this.initChart();
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
    this.seatsIo.destroyChart();
  }

  private updateRealtimeLabel(): void {
    const token = environment.realtime?.accessToken?.trim();
    if (!token) {
      this.realtimeLabel = 'Realtime: falta accessToken en environment.realtime';
      return;
    }
    this.realtimeLabel = this.isConnected
      ? 'Realtime conectado'
      : 'Realtime desconectado — verifica que Node corra en ' +
        (environment.realtime?.wsUrl ?? 'http://localhost:4000');
  }

  private async initChart(): Promise<void> {
    this.loading = true;
    this.error = null;

    const seats = environment.seatsIo;
    const rt = environment.realtime;

    if (!seats.workspacePublicKey?.trim()) {
      this.loading = false;
      this.error =
        'Falta seatsIo.workspacePublicKey en environment.ts (Dashboard → Settings → Public workspace key).';
      this.updateRealtimeLabel();
      return;
    }

    if (!seats.eventKey?.trim()) {
      this.loading = false;
      this.error =
        'Falta seatsIo.eventKey en environment.ts (Dashboard → Events → Key del evento vinculado a tu chart).';
      this.updateRealtimeLabel();
      return;
    }

    const config: SeatsIoChartConfig = {
      divId: this.containerId,
      workspacePublicKey: seats.workspacePublicKey.trim(),
      chartKey: seats.chartKey.trim(),
      eventKey: seats.eventKey.trim(),
      region: seats.region,
      enableCategoryPricing: seats.enableCategoryPricing,
      tenantId: environment.sandboxTenantId,
      eventoId: rt.eventoId,
      accessToken: rt.accessToken?.trim() ?? '',
    };

    try {
      await this.seatsIo.initChart(config);
    } catch (err) {
      this.error =
        err instanceof Error ? err.message : 'Error al cargar el mapa Seats.io';
    } finally {
      this.loading = false;
      this.updateRealtimeLabel();
    }
  }
}
