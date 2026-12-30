import { Component, Input, OnInit, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatTableModule } from '@angular/material/table';
import { forkJoin } from 'rxjs';

import {
  Cliente,
  ESTADO_META,
  MetodoPago,
  Producto,
  SIN_CLIENTE,
  Venta,
} from '../../core/models';
import { ClienteService } from '../../core/services/cliente.service';
import { VentaService } from '../../core/services/venta.service';
import { MetodoPagoService } from '../../core/services/metodo-pago.service';
import { ProductoService } from '../../core/services/producto.service';
import { NotificationService } from '../../core/services/notification.service';

@Component({
  selector: 'app-venta-detail',
  standalone: true,
  imports: [
    CurrencyPipe,
    DatePipe,
    RouterLink,
    MatCardModule,
    MatTableModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    MatTooltipModule,
  ],
  templateUrl: './venta-detail.component.html',
  styleUrl: './venta-detail.component.scss',
})
export class VentaDetailComponent implements OnInit {
  /** Enlazado desde la ruta gracias a withComponentInputBinding(). */
  @Input() id!: string;

  private readonly service = inject(VentaService);
  private readonly clienteService = inject(ClienteService);
  private readonly productoService = inject(ProductoService);
  private readonly metodoService = inject(MetodoPagoService);
  private readonly notifier = inject(NotificationService);
  private readonly router = inject(Router);

  readonly venta = signal<Venta | null>(null);

  /** Etiqueta e icono de cada estado, compartidos con el listado. */
  readonly estadoMeta = ESTADO_META;

  readonly cliente = signal<Cliente | null>(null);

  readonly nombreCliente = computed(() => {
    const id = this.venta()?.cliente_id ?? null;
    return id === null ? SIN_CLIENTE : this.cliente()?.nombre ?? `Cliente #${id}`;
  });

  /** Nombre de cada método de pago, para resolver los pagos de la venta. */
  private readonly metodoMap = signal(new Map<number, string>());
  readonly loading = signal(false);
  readonly enviando = signal(false);
  readonly columns = ['producto', 'cantidad', 'precio_unitario', 'subtotal'];

  private readonly productoMap = signal(new Map<number, Producto>());

  readonly totalItems = computed(
    () => this.venta()?.detalles.reduce((a, d) => a + d.cantidad, 0) ?? 0
  );

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    const ventaId = Number(this.id);
    this.loading.set(true);
    forkJoin({
      venta: this.service.obtener(ventaId),
      productos: this.productoService.listarTodos(),
      metodos: this.metodoService.listar(),
    }).subscribe({
      next: ({ venta, productos, metodos }) => {
        this.venta.set(venta);
        this.productoMap.set(new Map(productos.map((p) => [p.id, p])));
        this.metodoMap.set(new Map(metodos.map((m: MetodoPago) => [m.id, m.nombre])));
        this.loading.set(false);
        if (venta.cliente_id === null) return;
        this.clienteService.obtener(venta.cliente_id).subscribe({
          next: (c) => this.cliente.set(c),
          error: () => {},
        });
      },
      error: () => {
        this.loading.set(false);
        this.router.navigate(['/ventas']);
      },
    });
  }

  /** Formas de pago con el nombre del método ya resuelto. */
  readonly pagos = computed(() =>
    (this.venta()?.pagos ?? []).map((pago) => ({
      nombre: this.metodoMap().get(pago.metodo_pago_id) ?? `Método #${pago.metodo_pago_id}`,
      monto: Number(pago.monto),
    }))
  );

  // ------------------------------ Factura -----------------------------

  /** Abre el PDF de la factura en una pestaña nueva. */
  verFactura(): void {
    const v = this.venta();
    if (v) window.open(this.service.urlFactura(v.id), '_blank');
  }

  /**
   * Manda la factura al correo del cliente.
   *
   * Mientras el SMTP no esté configurado, el backend responde 503 y el
   * interceptor muestra qué falta poner en el .env.
   */
  enviarFactura(): void {
    const v = this.venta();
    if (!v) return;
    this.enviando.set(true);
    this.service.enviarFactura(v.id).subscribe({
      next: (r) => {
        this.enviando.set(false);
        this.notifier.success(r.mensaje);
      },
      error: () => this.enviando.set(false),
    });
  }

  nombreProducto(id: number): string {
    return this.productoMap().get(id)?.nombre ?? `Producto #${id}`;
  }

  subtotal(precioUnitario: string, cantidad: number): number {
    return Number(precioUnitario) * cantidad;
  }
}
