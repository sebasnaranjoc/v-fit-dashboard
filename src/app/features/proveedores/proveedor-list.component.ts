import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTooltipModule } from '@angular/material/tooltip';

import { Proveedor } from '../../core/models';
import { ProveedorService } from '../../core/services/proveedor.service';
import { NotificationService } from '../../core/services/notification.service';
import {
  ConfirmDialogComponent,
  ConfirmDialogData,
} from '../../shared/confirm-dialog/confirm-dialog.component';
import { ProveedorFormComponent } from './proveedor-form.component';

/**
 * Directorio de proveedores.
 *
 * A diferencia del resto de listados, aquí se usan tarjetas en vez de tabla:
 * esto es una agenda de contactos, no un libro de cuentas. Lo que se busca es
 * el teléfono o el correo de un proveedor concreto, así que van grandes y
 * pulsables (tel: y mailto:) en lugar de apretados en una columna.
 */
@Component({
  selector: 'app-proveedor-list',
  standalone: true,
  imports: [
    FormsModule,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
    MatProgressBarModule,
    MatFormFieldModule,
    MatInputModule,
    MatSlideToggleModule,
  ],
  templateUrl: './proveedor-list.component.html',
  styleUrls: ['../shared-list.scss', './proveedor-list.component.scss'],
})
export class ProveedorListComponent implements OnInit {
  private readonly service = inject(ProveedorService);
  private readonly dialog = inject(MatDialog);
  private readonly notifier = inject(NotificationService);

  readonly proveedores = signal<Proveedor[]>([]);
  readonly loading = signal(false);

  /** Texto del buscador. */
  readonly busqueda = signal('');

  /** Si está activo, también se muestran los archivados. */
  readonly incluirArchivados = signal(false);

  readonly activos = computed(
    () => this.proveedores().filter((p) => p.activo).length
  );

  readonly archivados = computed(
    () => this.proveedores().filter((p) => !p.activo).length
  );

  /**
   * Proveedores que se muestran.
   *
   * El buscador mira todos los campos de texto a la vez: así funciona igual
   * escribiendo el nombre, la ciudad o un trozo de las notas.
   */
  readonly visibles = computed(() => {
    const termino = this.busqueda().trim().toLowerCase();
    const conArchivados = this.incluirArchivados();

    return this.proveedores().filter((p) => {
      if (!conArchivados && !p.activo) return false;
      if (!termino) return true;
      return [p.nombre, p.nit, p.contacto, p.telefono, p.email, p.ciudad, p.direccion, p.notas]
        .some((campo) => (campo ?? '').toLowerCase().includes(termino));
    });
  });

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.loading.set(true);
    this.service.listar().subscribe({
      next: (data) => {
        this.proveedores.set(data);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  /** Iniciales para el avatar de la tarjeta: "Nutrición Andina" -> "NA". */
  iniciales(nombre: string): string {
    return nombre
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((palabra) => palabra[0].toUpperCase())
      .join('');
  }

  /** Para el enlace tel:, sin espacios ni guiones. */
  telefonoLimpio(telefono: string): string {
    return telefono.replace(/[^\d+]/g, '');
  }

  nuevo(): void {
    this.abrirForm(null);
  }

  editar(proveedor: Proveedor): void {
    this.abrirForm(proveedor);
  }

  private abrirForm(proveedor: Proveedor | null): void {
    this.dialog
      .open(ProveedorFormComponent, { data: proveedor })
      .afterClosed()
      .subscribe((result) => {
        if (!result) return;
        const req = proveedor
          ? this.service.actualizar(proveedor.id, result)
          : this.service.crear(result);
        req.subscribe(() => {
          this.notifier.success(
            proveedor ? 'Proveedor actualizado' : 'Proveedor creado'
          );
          this.cargar();
        });
      });
  }

  /**
   * Archiva o reactiva el proveedor.
   *
   * Es la vía recomendada para dejar de usar uno: no se pierde el contacto
   * por si más adelante vuelves a comprarle.
   */
  alternarActivo(proveedor: Proveedor): void {
    this.service
      .actualizar(proveedor.id, { activo: !proveedor.activo })
      .subscribe(() => {
        this.notifier.success(
          `"${proveedor.nombre}" ${proveedor.activo ? 'archivado' : 'reactivado'}`
        );
        this.cargar();
      });
  }

  eliminar(proveedor: Proveedor): void {
    const data: ConfirmDialogData = {
      title: 'Eliminar proveedor',
      message:
        `¿Eliminar "${proveedor.nombre}" del directorio? Se pierde su ` +
        'información de contacto. Si solo quieres dejar de verlo, archívalo.',
      danger: true,
      confirmText: 'Eliminar',
    };
    this.dialog
      .open(ConfirmDialogComponent, { data })
      .afterClosed()
      .subscribe((ok) => {
        if (!ok) return;
        this.service.eliminar(proveedor.id).subscribe(() => {
          this.notifier.success('Proveedor eliminado');
          this.cargar();
        });
      });
  }
}
