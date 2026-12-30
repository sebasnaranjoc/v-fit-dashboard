import { Component, OnInit, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSortModule } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';

import { MetodoPago } from '../../core/models';
import { MetodoPagoService } from '../../core/services/metodo-pago.service';
import { NotificationService } from '../../core/services/notification.service';
import {
  ConfirmDialogComponent,
  ConfirmDialogData,
} from '../../shared/confirm-dialog/confirm-dialog.component';
import { BuscadorTablaComponent } from '../../shared/tabla/buscador-tabla.component';
import { PaginadorTablaComponent } from '../../shared/tabla/paginador-tabla.component';
import { Tabla } from '../../shared/tabla/tabla';
import { MetodoPagoFormComponent } from './metodo-pago-form.component';

@Component({
  selector: 'app-metodo-pago-list',
  standalone: true,
  imports: [
    MatTableModule,
    MatSortModule,
    BuscadorTablaComponent,
    PaginadorTablaComponent,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
    MatProgressBarModule,
  ],
  templateUrl: './metodo-pago-list.component.html',
  styleUrls: ['../shared-list.scss', './metodo-pago-list.component.scss'],
})
export class MetodoPagoListComponent implements OnInit {
  private readonly service = inject(MetodoPagoService);
  private readonly dialog = inject(MatDialog);
  private readonly notifier = inject(NotificationService);

  readonly metodos = signal<MetodoPago[]>([]);

  /** Búsqueda y orden de la tabla. */
  readonly tabla = new Tabla(this.metodos, {
    buscar: (m) => [`#${m.id}`, m.nombre],
    orden: {
      id: (m) => m.id,
      nombre: (m) => m.nombre,
      activo: (m) => (m.activo ? 'Activo' : 'Inactivo'),
    },
  });

  readonly loading = signal(false);
  readonly columns = ['id', 'nombre', 'activo', 'acciones'];

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.loading.set(true);
    this.service.listar().subscribe({
      next: (data) => {
        this.metodos.set(data);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  nuevo(): void {
    this.dialog
      .open(MetodoPagoFormComponent, { data: null })
      .afterClosed()
      .subscribe((result) => {
        if (!result) return;
        this.service.crear(result).subscribe((creado) => {
          this.tabla.irA((f) => f.id === creado.id);
          this.notifier.success('Método de pago creado');
          this.cargar();
        });
      });
  }

  /**
   * Activa o desactiva el método sin borrarlo.
   *
   * Es la alternativa a eliminar cuando ya tiene ventas: desaparece del
   * formulario de nueva venta, pero el histórico sigue cuadrando.
   */
  alternarActivo(metodo: MetodoPago): void {
    this.service.actualizar(metodo.id, { activo: !metodo.activo }).subscribe(() => {
      this.notifier.success(
        `"${metodo.nombre}" ${metodo.activo ? 'desactivado' : 'activado'}`
      );
      this.cargar();
    });
  }

  editar(metodo: MetodoPago): void {
    this.dialog
      .open(MetodoPagoFormComponent, { data: metodo })
      .afterClosed()
      .subscribe((result) => {
        if (!result) return;
        this.service.actualizar(metodo.id, result).subscribe(() => {
          this.notifier.success('Método de pago actualizado');
          this.cargar();
        });
      });
  }

  eliminar(metodo: MetodoPago): void {
    const data: ConfirmDialogData = {
      title: 'Eliminar método de pago',
      message:
        `¿Eliminar "${metodo.nombre}"? Si ya tiene ventas asociadas no se ` +
        'podrá borrar; en ese caso desactívalo.',
      danger: true,
      confirmText: 'Eliminar',
    };
    this.dialog
      .open(ConfirmDialogComponent, { data })
      .afterClosed()
      .subscribe((ok) => {
        if (!ok) return;
        this.service.eliminar(metodo.id).subscribe(() => {
          this.notifier.success('Método de pago eliminado');
          this.cargar();
        });
      });
  }
}
