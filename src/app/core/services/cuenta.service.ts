import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  CierreDetalle,
  CierreGuardar,
  CierreResumen,
  ConceptoGasto,
  ConceptoGastoCreate,
  ConceptoGastoUpdate,
  Periodicidad,
} from '../models';

/**
 * Cierres diarios, semanales y mensuales.
 *
 * Los periodos se piden con cualquier día que caiga dentro ('fecha'); el
 * backend calcula el día, el lunes–domingo o el mes completo.
 */
@Injectable({ providedIn: 'root' })
export class CuentaService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/cuentas`;

  private params(fecha: string): HttpParams {
    return new HttpParams().set('fecha', fecha);
  }

  obtener(periodicidad: Periodicidad, fecha: string): Observable<CierreDetalle> {
    return this.http.get<CierreDetalle>(`${this.baseUrl}/${periodicidad}`, {
      params: this.params(fecha),
    });
  }

  /** Guarda como borrador: el periodo sigue abierto. */
  guardar(periodicidad: Periodicidad, fecha: string, data: CierreGuardar): Observable<CierreDetalle> {
    return this.http.put<CierreDetalle>(`${this.baseUrl}/${periodicidad}`, data, {
      params: this.params(fecha),
    });
  }

  /** Guarda lo que hay en pantalla y cierra, en un solo paso. */
  cerrar(periodicidad: Periodicidad, fecha: string, data: CierreGuardar): Observable<CierreDetalle> {
    return this.http.post<CierreDetalle>(`${this.baseUrl}/${periodicidad}/cerrar`, data, {
      params: this.params(fecha),
    });
  }

  reabrir(periodicidad: Periodicidad, fecha: string): Observable<CierreDetalle> {
    return this.http.post<CierreDetalle>(`${this.baseUrl}/${periodicidad}/reabrir`, null, {
      params: this.params(fecha),
    });
  }

  historial(periodicidad: Periodicidad, limite = 12): Observable<CierreResumen[]> {
    const params = new HttpParams().set('limite', limite);
    return this.http.get<CierreResumen[]>(`${this.baseUrl}/${periodicidad}/historial`, { params });
  }

  // ---------- Conceptos ----------
  conceptos(periodicidad: Periodicidad): Observable<ConceptoGasto[]> {
    const params = new HttpParams().set('periodicidad', periodicidad);
    return this.http.get<ConceptoGasto[]>(`${this.baseUrl}/conceptos`, { params });
  }

  crearConcepto(data: ConceptoGastoCreate): Observable<ConceptoGasto> {
    return this.http.post<ConceptoGasto>(`${this.baseUrl}/conceptos`, data);
  }

  actualizarConcepto(id: number, data: ConceptoGastoUpdate): Observable<ConceptoGasto> {
    return this.http.put<ConceptoGasto>(`${this.baseUrl}/conceptos/${id}`, data);
  }

  eliminarConcepto(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/conceptos/${id}`);
  }
}
