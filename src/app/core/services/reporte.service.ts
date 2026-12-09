import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { FiltrosReporte, ResumenDashboard, ResumenReporte } from '../models';

/**
 * Acceso a los reportes ya agregados por PostgreSQL.
 *
 * La versión anterior del dashboard descargaba todas las ventas con sus
 * detalles y sumaba en JavaScript. Ahora cada pantalla hace UNA petición y
 * recibe los totales listos para pintar.
 */
@Injectable({ providedIn: 'root' })
export class ReporteService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/reportes`;

  /** Todo lo que necesita la pantalla de inicio, en una sola llamada. */
  dashboard(dias = 7): Observable<ResumenDashboard> {
    const params = new HttpParams().set('dias', dias);
    return this.http.get<ResumenDashboard>(`${this.baseUrl}/dashboard`, { params });
  }

  /** KPIs y desgloses de la pantalla de Reportes, filtrados en el servidor. */
  resumen(filtros: FiltrosReporte = {}): Observable<ResumenReporte> {
    let params = new HttpParams();
    if (filtros.desde) params = params.set('desde', filtros.desde);
    if (filtros.hasta) params = params.set('hasta', filtros.hasta);
    if (filtros.cliente_id != null) {
      params = params.set('cliente_id', filtros.cliente_id);
    }
    // Un parámetro repetido por cada método: ?metodo_pago_id=1&metodo_pago_id=3
    for (const id of filtros.metodo_pago_id ?? []) {
      params = params.append('metodo_pago_id', id);
    }
    return this.http.get<ResumenReporte>(`${this.baseUrl}/resumen`, { params });
  }
}
