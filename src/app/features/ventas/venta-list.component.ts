import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe, formatDate } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSortModule } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { forkJoin } from 'rxjs';

import {
  Cliente,
  ESTADO_META,
  ESTADOS_VENTA,
  EstadoVenta,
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
import {
  ConfirmDialogComponent,
  ConfirmDialogData,
} from '../../shared/confirm-dialog/confirm-dialog.component';
import { BuscadorTablaComponent } from '../../shared/tabla/buscador-tabla.component';
import { Tabla } from '../../shared/tabla/tabla';
import { VentaFormComponent } from './venta-form.component';

@Component({
  selector: 'app-venta-list',
  standalone: true,
  imports: [
    CurrencyPipe,
    DatePipe,
    RouterLink,
    MatTableModule,
    MatSortModule,
    BuscadorTablaComponent,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatPaginatorModule,
    MatTooltipModule,
    MatProgressBarModule,
  ],
  templateUrl: './venta-list.component.html',
  styleUrls: ['../shared-list.scss', './venta-list.component.scss'],
})
export class VentaListComponent implements OnInit {
  private readonly service = inject(VentaService);
  private readonly clienteService = inject(ClienteService);
  private readonly productoService = inject(ProductoService);
  private readonly metodoService = inject(MetodoPagoService);
  private readonly dialog = inject(MatDialog);
  private readonly notifier = inject(NotificationService);

  readonly ventas = signal<Venta[]>([]);
  readonly clientes = signal<Cliente[]>([]);
  readonly productos = signal<Producto[]>([]);
  readonly metodosPago = signal<MetodoPago[]>([]);
  readonly loading = signal(false);
  readonly importando = signal(false);
  /** Id de la venta cuya factura se está enviando (null si ninguna). */
  readonly enviando = signal<number | null>(null);
  readonly columns = [
    'id',
    'fecha',
    'cliente',
    'metodo',
    'items',
    'descuento',
    'total',
    'estado',
    'acciones',
  ];

  /**
   * Paginación en el navegador: la lista llega completa del backend, pero
   * pintar cientos de filas de golpe hace la página eterna (sobre todo en el
   * teléfono). Se muestra una página a la vez.
   */
  readonly tamanos = [10, 25, 50, 100];
  readonly tamano = signal(25);
  readonly pagina = signal(0);

  /**
   * De la más reciente a la más antigua. El backend las manda al revés, y con
   * páginas eso dejaría las ventas de hoy en la última.
   */
  private readonly ventasRecientes = computed(() =>
    [...this.ventas()].sort(
      (a, b) => b.fecha.localeCompare(a.fecha) || b.id - a.id
    )
  );

  /**
   * Búsqueda y orden. Actúan sobre TODAS las ventas y después se pagina: si
   * fuera al revés, solo se buscaría en la página que se está viendo.
   */
  readonly tabla = new Tabla(this.ventasRecientes, {
    buscar: (v) => [
      `#${v.id}`,
      formatDate(v.fecha, 'dd/MM/yyyy', 'es-CO'),
      this.nombreCliente(v.cliente_id),
      ...v.pagos.map((p) => this.nombreMetodo(p.metodo_pago_id)),
      ESTADO_META[v.estado].label,
    ],
    orden: {
      id: (v) => v.id,
      fecha: (v) => Date.parse(v.fecha),
      // null: las ventas sin cliente van al final, no en la "S".
      cliente: (v) => (v.cliente_id === null ? null : this.nombreCliente(v.cliente_id)),
      metodo: (v) => v.pagos.map((p) => this.nombreMetodo(p.metodo_pago_id)).join(', '),
      items: (v) => this.totalItems(v),
      descuento: (v) => Number(v.descuento),
      total: (v) => Number(v.total),
      // En el orden del proceso (pendiente → entregado), no alfabético.
      estado: (v) => ESTADOS_VENTA.indexOf(v.estado),
    },
  });

  /** Si la lista se achicó, la página elegida puede ya no existir. */
  readonly paginaActual = computed(() => {
    const ultima = Math.max(0, Math.ceil(this.tabla.filas().length / this.tamano()) - 1);
    return Math.min(this.pagina(), ultima);
  });

  readonly ventasPagina = computed(() => {
    const inicio = this.paginaActual() * this.tamano();
    return this.tabla.filas().slice(inicio, inicio + this.tamano());
  });

  constructor() {
    // Al buscar u ordenar se vuelve a la primera página, que es donde queda
    // lo que se acaba de pedir.
    effect(
      () => {
        this.tabla.busqueda();
        this.tabla.orden();
        this.pagina.set(0);
      },
      { allowSignalWrites: true }
    );
  }

  /** Los 5 estados, para el menú de cambio de estado. */
  readonly estados = ESTADOS_VENTA;

  /**
   * Etiqueta e icono de un estado.
   *
   * Es un método y no el objeto directo porque en las plantillas de mat-table
   * la fila llega tipada como 'any', y TypeScript no deja indexar un Record
   * con una clave 'any'.
   */
  meta(estado: EstadoVenta): { label: string; icon: string } {
    return ESTADO_META[estado];
  }

  private readonly clienteMap = computed(() => {
    const map = new Map<number, string>();
    this.clientes().forEach((c) => map.set(c.id, c.nombre));
    return map;
  });

  private readonly metodoMap = computed(() => {
    const map = new Map<number, string>();
    this.metodosPago().forEach((m) => map.set(m.id, m.nombre));
    return map;
  });

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.loading.set(true);
    forkJoin({
      ventas: this.service.listar(),
      clientes: this.clienteService.listar(),
      productos: this.productoService.listarTodos(),
      metodosPago: this.metodoService.listar(),
    }).subscribe({
      next: ({ ventas, clientes, productos, metodosPago }) => {
        this.ventas.set(ventas);
        this.clientes.set(clientes);
        this.productos.set(productos);
        this.metodosPago.set(metodosPago);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  cambiarPagina(evento: PageEvent): void {
    this.tamano.set(evento.pageSize);
    this.pagina.set(evento.pageIndex);
  }

  nombreCliente(id: number | null): string {
    if (id === null) return SIN_CLIENTE;
    return this.clienteMap().get(id) ?? `Cliente #${id}`;
  }

  nombreMetodo(id: number): string {
    return this.metodoMap().get(id) ?? '—';
  }

  /**
   * Formas de pago de la venta, ya con el nombre resuelto.
   *
   * Normalmente es una sola, pero puede ser "Efectivo $60.000 + Nequi $40.000".
   */
  pagosDe(venta: Venta): { nombre: string; monto: number }[] {
    return venta.pagos.map((pago) => ({
      nombre: this.nombreMetodo(pago.metodo_pago_id),
      monto: Number(pago.monto),
    }));
  }

  tieneDescuento(venta: Venta): boolean {
    return Number(venta.descuento) > 0;
  }

  totalItems(venta: Venta): number {
    return venta.detalles.reduce((acc, d) => acc + d.cantidad, 0);
  }

  // ------------------------------ Estado ------------------------------

  /**
   * Cambia el estado de la venta.
   *
   * Cancelar no es cosmético: el backend devuelve el stock al inventario y la
   * venta deja de contar en los reportes. Por eso se pide confirmación.
   */
  cambiarEstado(venta: Venta, estado: EstadoVenta): void {
    if (venta.estado === estado) return;

    const aplicar = () =>
      this.service.cambiarEstado(venta.id, estado).subscribe((actualizada) => {
        // Reemplazamos solo la fila tocada; no hace falta recargar todo.
        this.ventas.update((lista) =>
          lista.map((v) => (v.id === actualizada.id ? actualizada : v))
        );
        this.notifier.success(
          `Venta #${venta.id} marcada como ${ESTADO_META[estado].label.toLowerCase()}`
        );
        // El stock cambió: refrescamos el catálogo para el formulario de venta.
        this.productoService
          .listarTodos()
          .subscribe((productos) => this.productos.set(productos));
      });

    const esCancelacion = estado === 'cancelado';
    const esReactivacion = venta.estado === 'cancelado';

    if (!esCancelacion && !esReactivacion) {
      aplicar();
      return;
    }

    const data: ConfirmDialogData = esCancelacion
      ? {
          title: 'Cancelar venta',
          message:
            `Se devolverán ${this.totalItems(venta)} unidad(es) al inventario y ` +
            `la venta #${venta.id} dejará de contar en los reportes.`,
          danger: true,
          confirmText: 'Cancelar venta',
          cancelText: 'Volver',
        }
      : {
          title: 'Reactivar venta',
          message:
            `La venta #${venta.id} volverá a descontar ` +
            `${this.totalItems(venta)} unidad(es) del inventario. ` +
            'Si ya no hay stock suficiente, la operación fallará.',
          confirmText: 'Reactivar',
        };

    this.dialog
      .open(ConfirmDialogComponent, { data })
      .afterClosed()
      .subscribe((ok) => {
        if (ok) aplicar();
      });
  }

  // ---------------------------- Importación ---------------------------

  // ------------------------------ Factura -----------------------------

  /**
   * Abre el PDF de la factura en una pestaña nueva.
   *
   * Es un GET público del backend, así que basta con la URL: no hace falta
   * descargar el blob ni manejarlo desde Angular.
   */
  verFactura(venta: Venta): void {
    window.open(this.service.urlFactura(venta.id), '_blank');
  }

  /**
   * Manda la factura al correo del cliente.
   *
   * Si el SMTP no está configurado, el backend responde 503 y el interceptor
   * muestra el mensaje explicando qué variable falta en el .env.
   */
  enviarFactura(venta: Venta): void {
    this.enviando.set(venta.id);
    this.service.enviarFactura(venta.id).subscribe({
      next: (r) => {
        this.enviando.set(null);
        this.notifier.success(r.mensaje);
      },
      error: () => this.enviando.set(null),
    });
  }

  /** Dispara el input de archivo oculto para cargar el Excel. */
  seleccionarExcel(input: HTMLInputElement): void {
    input.value = ''; // permite volver a elegir el mismo archivo
    input.click();
  }

  importarExcel(event: Event): void {
    const input = event.target as HTMLInputElement;
    const archivo = input.files?.[0];
    if (!archivo) return;

    this.importando.set(true);
    this.service.importarExcel(archivo).subscribe({
      next: (r) => {
        this.importando.set(false);
        const detalles: string[] = [];
        if (r.clientes_creados) detalles.push(`${r.clientes_creados} clientes`);
        if (r.productos_creados) detalles.push(`${r.productos_creados} productos`);
        if (r.metodos_creados) detalles.push(`${r.metodos_creados} métodos`);
        const extra = detalles.length ? ` (+ ${detalles.join(', ')})` : '';
        this.notifier.success(
          `${r.ventas_creadas} de ${r.filas} ventas importadas${extra}.`
        );

        // Sin costo, esas ventas figuran como 100% ganancia: hay que decirlo.
        if (r.sin_costo) {
          this.notifier.error(
            `${r.sin_costo} venta(s) quedaron con costo 0 y se verán como ` +
              'ganancia del 100%. Agrega una columna COSTO al Excel, o edita ' +
              'el precio de compra de esos productos.'
          );
        }
        if (r.errores.length) {
          this.notifier.error(
            `${r.errores.length} fila(s) con error. Ej: ${r.errores[0]}`
          );
        }
        this.cargar();
      },
      error: () => this.importando.set(false),
    });
  }

  nueva(): void {
    if (this.metodosPago().filter((m) => m.activo).length === 0) {
      this.notifier.error('Crea al menos un método de pago activo.');
      return;
    }
    this.dialog
      .open(VentaFormComponent, {
        data: {
          clientes: this.clientes(),
          productos: this.productos(),
          metodosPago: this.metodosPago(),
        },
      })
      .afterClosed()
      .subscribe((result) => {
        if (!result) {
          // Aunque se cancele la venta, pudo haberse registrado un cliente
          // nuevo desde el formulario: refrescamos la lista para la próxima.
          this.clienteService.listar().subscribe((c) => this.clientes.set(c));
          return;
        }
        this.service.crear(result).subscribe((venta) => {
          // La factura se ofrece justo al registrar la venta, que es cuando
          // hace falta: el snackbar trae el botón para abrirla.
          this.notifier.successConAccion(
            `Venta #${venta.id} registrada`,
            'Ver factura',
            () => this.verFactura(venta)
          );
          // La venta nueva sale de primera: se vuelve a la página 1 para verla.
          this.pagina.set(0);
          this.cargar();
        });
      });
  }
}
