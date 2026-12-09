import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { debounceTime, forkJoin, switchMap } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { Cliente, FilaAgrupada, MetodoPago, ResumenReporte } from '../../core/models';
import { ClienteService } from '../../core/services/cliente.service';
import { MetodoPagoService } from '../../core/services/metodo-pago.service';
import { ReporteService } from '../../core/services/reporte.service';
import { AuthService } from '../../core/services/auth.service';
import { SelectSearchComponent } from '../../shared/select-search/select-search.component';

/**
 * Pantalla de Reportes.
 *
 * Los filtros ya no recortan un arreglo en memoria: viajan como query string
 * a /reportes/resumen y PostgreSQL devuelve los totales con GROUP BY. Este
 * componente solo mantiene el formulario y pinta la respuesta.
 *
 * Las ventas canceladas quedan fuera de todos estos números (lo decide el
 * backend, para que dashboard y reportes cuenten siempre igual).
 */
@Component({
  selector: 'app-reportes',
  standalone: true,
  imports: [
    CurrencyPipe,
    DecimalPipe,
    ReactiveFormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    SelectSearchComponent,
  ],
  templateUrl: './reportes.component.html',
  styleUrl: './reportes.component.scss',
})
export class ReportesComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly clienteService = inject(ClienteService);
  private readonly metodoService = inject(MetodoPagoService);
  private readonly reporteService = inject(ReporteService);
  private readonly auth = inject(AuthService);

  /**
   * ¿Se pintan costos y ganancias?
   *
   * Se mira el rol para decidir la ESTRUCTURA de la tabla (cuántas columnas),
   * que hay que saber antes de recibir datos. Los importes en sí llegan en
   * null del backend, que es quien decide de verdad.
   */
  readonly verGanancias = this.auth.esAdmin;

  readonly loading = signal(false);
  readonly resumen = signal<ResumenReporte | null>(null);

  /** Solo para poblar los desplegables de filtro. */
  readonly clientes = signal<Cliente[]>([]);
  readonly metodosPago = signal<MetodoPago[]>([]);

  readonly filtros = this.fb.nonNullable.group({
    desde: [''],
    hasta: [''],
    metodos: [[] as number[]],
    clienteId: [null as number | null],
  });

  /** Ancho de las barras: relativo al mayor ingreso de cada panel. */
  readonly maxMetodo = computed(() =>
    Math.max(1, ...(this.resumen()?.por_metodo ?? []).map((m) => Number(m.ingresos)))
  );

  /**
   * Ventas sin costo registrado: la ganancia sale igual a los ingresos, o sea
   * un margen del 100% que no es real. Suele pasar con lo importado del Excel
   * sin columna COSTO.
   */
  readonly sinCostoRegistrado = computed(() => {
    const r = this.resumen();
    return !!r && r.n_ventas > 0 && Number(r.costos) === 0;
  });

  readonly maxCategoria = computed(() =>
    Math.max(1, ...(this.resumen()?.por_categoria ?? []).map((c) => Number(c.ingresos)))
  );

  constructor() {
    // Cada cambio de filtro dispara una consulta nueva. El debounce evita
    // pedir cinco veces mientras se escribe una fecha, y switchMap descarta
    // las respuestas de consultas que ya quedaron obsoletas.
    this.filtros.valueChanges
      .pipe(
        debounceTime(250),
        switchMap(() => {
          this.loading.set(true);
          return this.reporteService.resumen(this.filtrosParaApi());
        }),
        takeUntilDestroyed()
      )
      .subscribe({
        next: (datos) => {
          this.resumen.set(datos);
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });
  }

  /** Traduce el formulario al formato que espera la API. */
  private filtrosParaApi() {
    const { desde, hasta, metodos, clienteId } = this.filtros.getRawValue();
    return {
      desde: desde || null,
      hasta: hasta || null,
      metodo_pago_id: metodos,
      cliente_id: clienteId,
    };
  }

  pct(fila: FilaAgrupada, max: number): number {
    return Math.round((Number(fila.ingresos) / max) * 100);
  }

  // ---------- Atajos de fecha ----------
  private toStr(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
  }

  rango(tipo: 'hoy' | '7d' | 'mes' | 'anio' | 'todo'): void {
    const hoy = new Date();
    if (tipo === 'todo') {
      this.filtros.patchValue({ desde: '', hasta: '' });
      return;
    }
    let desde = new Date(hoy);
    if (tipo === '7d') desde.setDate(hoy.getDate() - 6);
    else if (tipo === 'mes') desde = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
    else if (tipo === 'anio') desde = new Date(hoy.getFullYear(), 0, 1);
    this.filtros.patchValue({ desde: this.toStr(desde), hasta: this.toStr(hoy) });
  }

  limpiar(): void {
    this.filtros.reset({ desde: '', hasta: '', metodos: [], clienteId: null });
  }

  ngOnInit(): void {
    this.loading.set(true);
    // Catálogos para los filtros + el primer resumen, sin filtrar.
    forkJoin({
      clientes: this.clienteService.listar(),
      metodosPago: this.metodoService.listar(),
      resumen: this.reporteService.resumen(),
    }).subscribe({
      next: ({ clientes, metodosPago, resumen }) => {
        this.clientes.set(clientes);
        this.metodosPago.set(metodosPago);
        this.resumen.set(resumen);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }
}
