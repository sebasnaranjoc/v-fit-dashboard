import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { EMPTY, Observable, expand, reduce } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Producto, ProductoCreate, ProductoUpdate } from '../models';

/** Cuántos productos se piden por petición en listarTodos(). */
const LOTE = 500;

@Injectable({ providedIn: 'root' })
export class ProductoService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/productos`;

  listar(skip = 0, limit = 100): Observable<Producto[]> {
    const params = new HttpParams()
      .set('skip', skip)
      .set('limit', limit);
    return this.http.get<Producto[]>(this.baseUrl, { params });
  }

  /**
   * El catálogo completo, pedido por lotes. Con un tope fijo, los productos
   * que lo pasaran desaparecían de las pantallas sin ningún aviso.
   */
  listarTodos(): Observable<Producto[]> {
    return this.listar(0, LOTE).pipe(
      // Un lote lleno indica que puede haber más; uno incompleto es el último.
      expand((lote, i) => (lote.length === LOTE ? this.listar((i + 1) * LOTE, LOTE) : EMPTY)),
      reduce((todos, lote) => todos.concat(lote), [] as Producto[])
    );
  }

  obtener(id: number): Observable<Producto> {
    return this.http.get<Producto>(`${this.baseUrl}/${id}`);
  }

  crear(data: ProductoCreate): Observable<Producto> {
    return this.http.post<Producto>(this.baseUrl, data);
  }

  actualizar(id: number, data: ProductoUpdate): Observable<Producto> {
    return this.http.put<Producto>(`${this.baseUrl}/${id}`, data);
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }
}
