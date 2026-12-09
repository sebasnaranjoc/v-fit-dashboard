import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { Usuario } from '../../core/models';

export interface UsuarioFormData {
  usuario: Usuario | null;
  /** True si el usuario que se edita es uno mismo. */
  esYoMismo: boolean;
}

/**
 * Alta y edición de un usuario.
 *
 * Al crear se pide contraseña; al editar no aparece, porque cambiarla tiene
 * su propia acción (el administrador no necesita saber la anterior).
 */
@Component({
  selector: 'app-usuario-form',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
    MatButtonModule,
    MatIconModule,
  ],
  template: `
    <h2 mat-dialog-title>{{ data.usuario ? 'Editar usuario' : 'Nuevo usuario' }}</h2>
    <form [formGroup]="form" (ngSubmit)="submit()">
      <mat-dialog-content class="form-grid">
        <mat-form-field appearance="outline">
          <mat-label>Nombre</mat-label>
          <input matInput formControlName="nombre" maxlength="150" />
          @if (form.controls.nombre.hasError('required')) {
            <mat-error>El nombre es obligatorio</mat-error>
          }
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Correo (con el que entra)</mat-label>
          <input matInput type="email" formControlName="email" maxlength="150" />
          @if (form.controls.email.hasError('required')) {
            <mat-error>El correo es obligatorio</mat-error>
          }
          @if (form.controls.email.hasError('email')) {
            <mat-error>Ese correo no parece válido</mat-error>
          }
        </mat-form-field>

        @if (!data.usuario) {
          <mat-form-field appearance="outline">
            <mat-label>Contraseña</mat-label>
            <input
              matInput
              type="text"
              formControlName="password"
              autocomplete="new-password"
            />
            <mat-hint>Mínimo 8 caracteres. Se la das a la persona para que entre.</mat-hint>
            @if (form.controls.password.hasError('required')) {
              <mat-error>La contraseña es obligatoria</mat-error>
            }
            @if (form.controls.password.hasError('minlength')) {
              <mat-error>Debe tener al menos 8 caracteres</mat-error>
            }
          </mat-form-field>
        }

        <mat-form-field appearance="outline">
          <mat-label>Rol</mat-label>
          <mat-select formControlName="rol">
            <mat-option value="empleado">Empleado</mat-option>
            <mat-option value="admin">Administrador</mat-option>
          </mat-select>
          <mat-hint>
            El empleado registra ventas y maneja inventario; solo ve las ventas
            del día y no ve ganancias.
          </mat-hint>
        </mat-form-field>

        <mat-slide-toggle formControlName="activo" class="toggle">
          Usuario activo
        </mat-slide-toggle>

        @if (data.esYoMismo) {
          <p class="aviso">
            <mat-icon>info</mat-icon>
            Es tu propia cuenta: no puedes quitarte el rol de administrador ni
            desactivarte, para no quedarte fuera de la aplicación.
          </p>
        }
      </mat-dialog-content>

      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancelar</button>
        <button mat-flat-button color="primary" type="submit" [disabled]="form.invalid">
          Guardar
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: [
    `
      .form-grid {
        display: flex;
        flex-direction: column;
        min-width: 420px;
      }
      mat-form-field {
        width: 100%;
      }
      .toggle {
        margin: 8px 0 4px;
      }
      .aviso {
        display: flex;
        align-items: flex-start;
        gap: 8px;
        margin: 12px 0 0;
        padding: 10px 12px;
        border-radius: 12px;
        background: var(--brand-soft, #e9f7fa);
        color: var(--brand-dark, #016e85);
        font-size: 0.82rem;
        line-height: 1.45;
      }
      .aviso mat-icon {
        flex: none;
        font-size: 18px;
        height: 18px;
        width: 18px;
      }
      @media (max-width: 520px) {
        .form-grid {
          min-width: 260px;
        }
      }
    `,
  ],
})
export class UsuarioFormComponent {
  private readonly fb = inject(FormBuilder);
  private readonly dialogRef = inject(MatDialogRef<UsuarioFormComponent>);
  readonly data = inject<UsuarioFormData>(MAT_DIALOG_DATA);

  readonly form = this.fb.nonNullable.group({
    nombre: [this.data.usuario?.nombre ?? '', [Validators.required]],
    email: [this.data.usuario?.email ?? '', [Validators.required, Validators.email]],
    password: ['', this.data.usuario ? [] : [Validators.required, Validators.minLength(8)]],
    rol: [this.data.usuario?.rol ?? 'empleado'],
    activo: [this.data.usuario?.activo ?? true],
  });

  constructor() {
    // Sobre la propia cuenta, el backend rechaza degradarse o desactivarse.
    // Se bloquean los campos aquí para que el error no llegue por sorpresa.
    if (this.data.esYoMismo) {
      this.form.controls.rol.disable();
      this.form.controls.activo.disable();
    }
  }

  submit(): void {
    if (this.form.invalid) return;
    const v = this.form.getRawValue();

    if (this.data.usuario) {
      // En la edición no viaja la contraseña: tiene su propia acción.
      this.dialogRef.close({
        nombre: v.nombre.trim(),
        email: v.email.trim().toLowerCase(),
        ...(this.data.esYoMismo ? {} : { rol: v.rol, activo: v.activo }),
      });
      return;
    }

    this.dialogRef.close({
      nombre: v.nombre.trim(),
      email: v.email.trim().toLowerCase(),
      password: v.password,
      rol: v.rol,
      activo: v.activo,
    });
  }
}
