import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSortModule } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';

import { ROL_META, Rol, Usuario } from '../../core/models';
import { AuthService } from '../../core/services/auth.service';
import { UsuarioService } from '../../core/services/usuario.service';
import { NotificationService } from '../../core/services/notification.service';
import {
  ConfirmDialogComponent,
  ConfirmDialogData,
} from '../../shared/confirm-dialog/confirm-dialog.component';
import { BuscadorTablaComponent } from '../../shared/tabla/buscador-tabla.component';
import { PaginadorTablaComponent } from '../../shared/tabla/paginador-tabla.component';
import { Tabla } from '../../shared/tabla/tabla';
import { UsuarioFormComponent } from './usuario-form.component';

/**
 * Quién puede entrar a la aplicación. Solo lo ve un administrador.
 *
 * El backend impide quedarse sin acceso (nadie se desactiva ni se degrada a
 * sí mismo, y siempre queda un administrador activo). Aquí se refleja eso en
 * la interfaz para que el error no llegue por sorpresa.
 */
@Component({
  selector: 'app-usuario-list',
  standalone: true,
  imports: [
    DatePipe,
    MatTableModule,
    MatSortModule,
    BuscadorTablaComponent,
    PaginadorTablaComponent,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
    MatProgressBarModule,
  ],
  templateUrl: './usuario-list.component.html',
  styleUrls: ['../shared-list.scss', './usuario-list.component.scss'],
})
export class UsuarioListComponent implements OnInit {
  private readonly service = inject(UsuarioService);
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly notifier = inject(NotificationService);

  readonly usuarios = signal<Usuario[]>([]);

  /** Búsqueda y orden de la tabla. */
  readonly tabla = new Tabla(this.usuarios, {
    buscar: (u) => [u.nombre, u.email, ROL_META[u.rol].label],
    orden: {
      nombre: (u) => u.nombre,
      email: (u) => u.email,
      rol: (u) => ROL_META[u.rol].label,
      activo: (u) => (u.activo ? 'Activo' : 'Inactivo'),
      creado_en: (u) => Date.parse(u.creado_en),
    },
  });

  readonly loading = signal(false);
  readonly columns = ['nombre', 'email', 'rol', 'activo', 'creado_en', 'acciones'];

  /** Con un solo administrador activo, no se le puede tocar el rol ni el estado. */
  readonly adminsActivos = computed(
    () => this.usuarios().filter((u) => u.rol === 'admin' && u.activo).length
  );

  rolMeta(rol: Rol) {
    return ROL_META[rol];
  }

  esYoMismo(usuario: Usuario): boolean {
    return this.auth.usuario()?.id === usuario.id;
  }

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.loading.set(true);
    this.service.listar().subscribe({
      next: (data) => {
        this.usuarios.set(data);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  nuevo(): void {
    this.abrirForm(null);
  }

  editar(usuario: Usuario): void {
    this.abrirForm(usuario);
  }

  private abrirForm(usuario: Usuario | null): void {
    this.dialog
      .open(UsuarioFormComponent, {
        data: { usuario, esYoMismo: usuario ? this.esYoMismo(usuario) : false },
      })
      .afterClosed()
      .subscribe((result) => {
        if (!result) return;
        const req = usuario
          ? this.service.actualizar(usuario.id, result)
          : this.service.crear(result);
        req.subscribe((guardado) => {
          if (!usuario) this.tabla.irA((f) => f.id === guardado.id);
          this.notifier.success(usuario ? 'Usuario actualizado' : 'Usuario creado');
          this.cargar();
        });
      });
  }

  /**
   * Activa o desactiva a alguien.
   *
   * Desactivar no es cosmético: le cierra la sesión al instante, aunque tenga
   * la aplicación abierta en ese momento. Es la vía para dar de baja a un
   * empleado sin borrar su registro.
   */
  alternarActivo(usuario: Usuario): void {
    const desactivando = usuario.activo;
    const aplicar = () =>
      this.service.actualizar(usuario.id, { activo: !usuario.activo }).subscribe(() => {
        this.notifier.success(
          `"${usuario.nombre}" ${desactivando ? 'desactivado' : 'reactivado'}`
        );
        this.cargar();
      });

    if (!desactivando) {
      aplicar();
      return;
    }

    const data: ConfirmDialogData = {
      title: 'Desactivar usuario',
      message:
        `"${usuario.nombre}" dejará de poder entrar de inmediato, incluso si ` +
        'tiene la aplicación abierta ahora mismo. Su historial se conserva y ' +
        'puedes reactivarlo cuando quieras.',
      danger: true,
      confirmText: 'Desactivar',
    };
    this.dialog
      .open(ConfirmDialogComponent, { data })
      .afterClosed()
      .subscribe((ok) => {
        if (ok) aplicar();
      });
  }

  /** Le asigna una contraseña nueva a quien la olvidó. */
  resetearPassword(usuario: Usuario): void {
    const nueva = prompt(
      `Contraseña nueva para "${usuario.nombre}" (mínimo 8 caracteres).\n` +
        'Anótala: tendrás que dársela a la persona.'
    );
    if (nueva === null) return;
    if (nueva.length < 8) {
      this.notifier.error('La contraseña debe tener al menos 8 caracteres.');
      return;
    }
    this.service.resetearPassword(usuario.id, nueva).subscribe(() => {
      this.notifier.success(`Contraseña de "${usuario.nombre}" cambiada.`);
    });
  }

  eliminar(usuario: Usuario): void {
    const data: ConfirmDialogData = {
      title: 'Eliminar usuario',
      message:
        `¿Eliminar a "${usuario.nombre}"? Normalmente es mejor DESACTIVARLO: ` +
        'queda el registro de quién trabajó aquí y puedes reactivarlo si vuelve.',
      danger: true,
      confirmText: 'Eliminar',
    };
    this.dialog
      .open(ConfirmDialogComponent, { data })
      .afterClosed()
      .subscribe((ok) => {
        if (!ok) return;
        this.service.eliminar(usuario.id).subscribe(() => {
          this.notifier.success('Usuario eliminado');
          this.cargar();
        });
      });
  }
}
