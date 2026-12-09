import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Usuario, UsuarioCreate, UsuarioUpdate } from '../models';

/**
 * Gestión de usuarios. Todos estos endpoints exigen rol de administrador;
 * el backend responde 403 a cualquier otro.
 */
@Injectable({ providedIn: 'root' })
export class UsuarioService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/usuarios`;

  listar(): Observable<Usuario[]> {
    return this.http.get<Usuario[]>(this.baseUrl);
  }

  crear(data: UsuarioCreate): Observable<Usuario> {
    return this.http.post<Usuario>(this.baseUrl, data);
  }

  actualizar(id: number, data: UsuarioUpdate): Observable<Usuario> {
    return this.http.put<Usuario>(`${this.baseUrl}/${id}`, data);
  }

  /** El admin le pone una contraseña nueva a alguien que la olvidó. */
  resetearPassword(id: number, password: string): Observable<Usuario> {
    return this.http.patch<Usuario>(`${this.baseUrl}/${id}/password`, { password });
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }
}
