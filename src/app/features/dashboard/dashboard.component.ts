import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatButtonModule } from '@angular/material/button';

import { ESTADO_META, ResumenDashboard } from '../../core/models';
import { ReporteService } from '../../core/services/reporte.service';
import { AuthService } from '../../core/services/auth.service';

/**
 * Pantalla de inicio.
 *
 * Antes este componente descargaba TODAS las ventas, TODOS los clientes y
 * TODOS los productos, y recorría las ventas cuatro veces en JavaScript para
 * sacar los KPIs, el gráfico, el top y las recientes.
 *
 * Ahora hace UNA petición a /reportes/dashboard y PostgreSQL devuelve los
 * totales ya agregados. Aquí solo queda la parte visual: escalar las barras
 * del gráfico al alto del contenedor.
 */
@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CurrencyPipe,
    DatePipe,
    RouterLink,
    MatCardModule,
    MatIconModule,
    MatButtonModule,
    MatProgressBarModule,
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent implements OnInit {
  private readonly reporteService = inject(ReporteService);
  private readonly auth = inject(AuthService);

  readonly loading = signal(false);
  readonly datos = signal<ResumenDashboard | null>(null);

  readonly estadoMeta = ESTADO_META;
  readonly hoy = new Date();

  /**
   * Días que cubre el gráfico de barras.
   *
   * Un empleado solo ve el día de hoy: el backend recorta el rango de todas
   * formas, así que se pide 1 para no enseñar seis barras vacías.
   */
  readonly DIAS = this.auth.esAdmin() ? 7 : 1;

  /**
   * Barras del gráfico: el backend ya trae un punto por día (incluidos los
   * días sin ventas). Aquí solo calculamos la altura en píxeles y la etiqueta.
   */
  readonly ventasPorDia = computed(() => {
    const dias = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    const puntos = this.datos()?.ventas_por_dia ?? [];
    const montos = puntos.map((p) => Number(p.monto));
    const max = Math.max(1, ...montos);

    return puntos.map((p, i) => {
      const monto = montos[i];
      // 'yyyy-mm-dd' -> Date local (con new Date(str) se interpretaría UTC
      // y el día podría correrse uno hacia atrás).
      const [anio, mes, dia] = p.fecha.split('-').map(Number);
      const fecha = new Date(anio, mes - 1, dia);
      return {
        key: p.fecha,
        label: dias[fecha.getDay()],
        monto,
        h: Math.max(6, Math.round((monto / max) * 150)),
        destacado: monto === max && monto > 0,
      };
    });
  });

  ngOnInit(): void {
    this.loading.set(true);
    this.reporteService.dashboard(this.DIAS).subscribe({
      next: (datos) => {
        this.datos.set(datos);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }
}
