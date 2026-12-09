import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  EnvioFacturaResultado,
  EstadoVenta,
  ImportacionResultado,
  Venta,
  VentaCreate,
} from '../models';

@Injectable({ providedIn: 'root' })
export class VentaService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/ventas`;

  listar(): Observable<Venta[]> {
    return this.http.get<Venta[]>(this.baseUrl);
  }

  obtener(id: number): Observable<Venta> {
    return this.http.get<Venta>(`${this.baseUrl}/${id}`);
  }

  crear(data: VentaCreate): Observable<Venta> {
    return this.http.post<Venta>(this.baseUrl, data);
  }

  /**
   * Cambia el estado de la venta. Ojo: no es solo una etiqueta.
   * Cancelar devuelve el stock al inventario y saca la venta de los reportes;
   * revivir una cancelada lo vuelve a descontar (y falla si ya no alcanza).
   */
  cambiarEstado(id: number, estado: EstadoVenta): Observable<Venta> {
    return this.http.patch<Venta>(`${this.baseUrl}/${id}/estado`, { estado });
  }

  /**
   * URL del PDF de la factura.
   *
   * Se abre directamente en una pestaña (window.open) en vez de descargarla
   * con HttpClient: así el navegador usa su propio visor de PDF y el usuario
   * decide si imprimir o guardar, sin que tengamos que manejar blobs.
   */
  urlFactura(id: number): string {
    return `${this.baseUrl}/${id}/factura`;
  }

  /**
   * Envía la factura al correo del cliente.
   *
   * Responde 503 mientras el SMTP no esté configurado en el .env del backend;
   * el interceptor de errores muestra ese mensaje tal cual, que ya explica
   * qué variable falta.
   */
  enviarFactura(id: number): Observable<EnvioFacturaResultado> {
    return this.http.post<EnvioFacturaResultado>(
      `${this.baseUrl}/${id}/factura/enviar`,
      {}
    );
  }

  /** Carga masiva de ventas desde un Excel (Registro.xlsx). */
  importarExcel(archivo: File): Observable<ImportacionResultado> {
    const form = new FormData();
    form.append('archivo', archivo, archivo.name);
    return this.http.post<ImportacionResultado>(`${this.baseUrl}/importar`, form);
  }
}
