import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSortModule } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { forkJoin } from 'rxjs';

import { Categoria, Producto } from '../../core/models';
import { CategoriaService } from '../../core/services/categoria.service';
import { ProductoService } from '../../core/services/producto.service';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import {
  ConfirmDialogComponent,
  ConfirmDialogData,
} from '../../shared/confirm-dialog/confirm-dialog.component';
import { BuscadorTablaComponent } from '../../shared/tabla/buscador-tabla.component';
import { PaginadorTablaComponent } from '../../shared/tabla/paginador-tabla.component';
import { Tabla } from '../../shared/tabla/tabla';
import { ProductoFormComponent } from './producto-form.component';

@Component({
  selector: 'app-producto-list',
  standalone: true,
  imports: [
    CurrencyPipe,
    MatTableModule,
    MatSortModule,
    BuscadorTablaComponent,
    PaginadorTablaComponent,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
    MatProgressBarModule,
  ],
  templateUrl: './producto-list.component.html',
  styleUrls: ['../shared-list.scss', './producto-list.component.scss'],
})
export class ProductoListComponent implements OnInit {
  private readonly service = inject(ProductoService);
  private readonly categoriaService = inject(CategoriaService);
  private readonly dialog = inject(MatDialog);
  private readonly notifier = inject(NotificationService);
  private readonly auth = inject(AuthService);

  /** Solo el administrador ve el precio de compra y la ganancia. */
  readonly verCostos = this.auth.esAdmin;

  readonly productos = signal<Producto[]>([]);

  /** Búsqueda y orden de la tabla. */
  readonly tabla = new Tabla(this.productos, {
    buscar: (p) => [p.nombre, p.descripcion, this.nombreCategoria(p.categoria_id)],
    orden: {
      nombre: (p) => p.nombre,
      categoria: (p) => this.nombreCategoria(p.categoria_id),
      compra: (p) => Number(p.precio_compra ?? 0),
      venta: (p) => Number(p.precio_venta),
      ganancia: (p) => this.ganancia(p),
      stock: (p) => p.stock,
      activo: (p) => (p.activo ? 'Activo' : 'Inactivo'),
    },
  });

  readonly categorias = signal<Categoria[]>([]);
  readonly loading = signal(false);
  /**
   * Las columnas dependen del rol: sin precio de compra no hay ganancia que
   * mostrar. Es un computed porque mat-table necesita saber la estructura
   * antes de tener datos.
   */
  readonly columns = computed(() =>
    this.verCostos()
      ? ['nombre', 'categoria', 'compra', 'venta', 'ganancia', 'stock', 'activo', 'acciones']
      : ['nombre', 'categoria', 'venta', 'stock', 'activo', 'acciones']
  );

  ganancia(p: Producto): number {
    return Number(p.precio_venta) - Number(p.precio_compra ?? 0);
  }

  private readonly categoriaMap = computed(() => {
    const map = new Map<number, string>();
    this.categorias().forEach((c) => map.set(c.id, c.nombre));
    return map;
  });

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.loading.set(true);
    forkJoin({
      productos: this.service.listarTodos(),
      categorias: this.categoriaService.listar(),
    }).subscribe({
      next: ({ productos, categorias }) => {
        this.productos.set(productos);
        this.categorias.set(categorias);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  nombreCategoria(id: number): string {
    return this.categoriaMap().get(id) ?? `#${id}`;
  }

  nuevo(): void {
    this.abrirForm(null);
  }

  /**
   * Activa o desactiva el producto sin borrarlo.
   *
   * Un producto que ya se vendió NO se puede eliminar: sus líneas de venta
   * guardan el precio y el costo históricos, y el backend responde 409.
   * Desactivarlo es la forma correcta de sacarlo del catálogo.
   */
  alternarActivo(producto: Producto): void {
    this.service
      .actualizar(producto.id, { activo: !producto.activo })
      .subscribe(() => {
        this.notifier.success(
          `"${producto.nombre}" ${producto.activo ? 'desactivado' : 'activado'}`
        );
        this.cargar();
      });
  }

  editar(producto: Producto): void {
    this.abrirForm(producto);
  }

  private abrirForm(producto: Producto | null): void {
    if (this.categorias().length === 0) {
      this.notifier.error('Primero crea al menos una categoría.');
      return;
    }
    this.dialog
      .open(ProductoFormComponent, {
        data: { producto, categorias: this.categorias() },
      })
      .afterClosed()
      .subscribe((result) => {
        if (!result) return;
        const req = producto
          ? this.service.actualizar(producto.id, result)
          : this.service.crear(result);
        req.subscribe((guardado) => {
          if (!producto) this.tabla.irA((f) => f.id === guardado.id);
          this.notifier.success(producto ? 'Producto actualizado' : 'Producto creado');
          this.cargar();
        });
      });
  }

  eliminar(producto: Producto): void {
    const data: ConfirmDialogData = {
      title: 'Eliminar producto',
      message:
        `¿Eliminar "${producto.nombre}"? Si ya aparece en alguna venta no se ` +
        'podrá borrar (se perdería el histórico de precios); en ese caso ' +
        'desactívalo.',
      danger: true,
      confirmText: 'Eliminar',
    };
    this.dialog
      .open(ConfirmDialogComponent, { data })
      .afterClosed()
      .subscribe((ok) => {
        if (!ok) return;
        this.service.eliminar(producto.id).subscribe(() => {
          this.notifier.success('Producto eliminado');
          this.cargar();
        });
      });
  }
}
