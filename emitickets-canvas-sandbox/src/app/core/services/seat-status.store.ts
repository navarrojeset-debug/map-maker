import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import type { SeatStatusMap, SeatStatusRecord } from '../models/evento-asientos-status.model';

/**
 * Estado reactivo de asientos para la vista de compra.
 * Fuente de verdad separada del DesignerStore (doc 03 §14).
 */
@Injectable({ providedIn: 'root' })
export class SeatStatusStore {
  private readonly statusMap$ = new BehaviorSubject<SeatStatusMap>({});
  private readonly myHolds$ = new BehaviorSubject<readonly string[]>([]);
  private readonly connected$ = new BehaviorSubject<boolean>(false);

  readonly statuses: Observable<SeatStatusMap> = this.statusMap$.asObservable();
  readonly myHolds: Observable<readonly string[]> = this.myHolds$.asObservable();
  readonly isConnected: Observable<boolean> = this.connected$.asObservable();

  /** Snapshot síncrono para pintar Konva sin async pipe. */
  get snapshot(): SeatStatusMap {
    return this.statusMap$.value;
  }

  get myHoldsSnapshot(): readonly string[] {
    return this.myHolds$.value;
  }

  setConnected(value: boolean): void {
    this.connected$.next(value);
  }

  hydrate(asientos: SeatStatusMap, myHolds: string[] = []): void {
    this.statusMap$.next({ ...asientos });
    this.myHolds$.next([...myHolds]);
  }

  /** Actualiza estado visual de un asiento (broadcast o snapshot). */
  patchSeat(asientoId: string, record: SeatStatusRecord): void {
    const next = { ...this.statusMap$.value, [asientoId]: record };
    this.statusMap$.next(next);
  }

  addMyHold(asientoId: string): void {
    const holds = new Set(this.myHolds$.value);
    holds.add(asientoId);
    this.myHolds$.next([...holds]);
  }

  removeMyHold(asientoId: string): void {
    this.myHolds$.next(this.myHolds$.value.filter((id) => id !== asientoId));
  }

  statusOf(asientoId: string): Observable<SeatStatusRecord | undefined> {
    return this.statuses.pipe(map((m) => m[asientoId]));
  }

  isMyHold(asientoId: string): Observable<boolean> {
    return this.myHolds.pipe(map((holds) => holds.includes(asientoId)));
  }

  reset(): void {
    this.statusMap$.next({});
    this.myHolds$.next([]);
    this.connected$.next(false);
  }
}
