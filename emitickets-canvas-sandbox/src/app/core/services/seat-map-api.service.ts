import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, throwError } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import type {
  ApiErrorResponse,
  ApiSuccessResponse,
  SeatMapBootstrap,
} from '../models/seat-map-bootstrap.model';

/**
 * Bootstrap HTTP: layout estático + snapshot de estados.
 * GET /api/v1/tenants/:tenantId/events/:eventoId/seat-map
 */
@Injectable({ providedIn: 'root' })
export class SeatMapApiService {
  constructor(private readonly http: HttpClient) {}

  loadSeatMap(tenantId: string, eventoId: string): Observable<SeatMapBootstrap> {
    const baseUrl = environment.realtime?.apiUrl ?? 'http://localhost:4000';
    const url = `${baseUrl}/api/v1/tenants/${tenantId}/events/${eventoId}/seat-map`;

    return this.http.get<ApiSuccessResponse<SeatMapBootstrap> | ApiErrorResponse>(url).pipe(
      map((response) => {
        if (!response.success) {
          const err = response as ApiErrorResponse;
          throw new Error(`${err.code}: ${err.error}`);
        }
        return (response as ApiSuccessResponse<SeatMapBootstrap>).data;
      }),
    );
  }
}
