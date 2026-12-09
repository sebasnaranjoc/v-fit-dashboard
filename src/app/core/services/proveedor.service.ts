import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Proveedor, ProveedorCreate, ProveedorUpdate } from '../models';

@Injectable({ providedIn: 'root' })
export class ProveedorService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/proveedores`;

  /** Vienen ya ordenados por nombre desde el backend. */
  listar(): Observable<Proveedor[]> {
    return this.http.get<Proveedor[]>(this.baseUrl);
  }

  obtener(id: number): Observable<Proveedor> {
    return this.http.get<Proveedor>(`${this.baseUrl}/${id}`);
  }

  crear(data: ProveedorCreate): Observable<Proveedor> {
    return this.http.post<Proveedor>(this.baseUrl, data);
  }

  actualizar(id: number, data: ProveedorUpdate): Observable<Proveedor> {
    return this.http.put<Proveedor>(`${this.baseUrl}/${id}`, data);
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }
}
