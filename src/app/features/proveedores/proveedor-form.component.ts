import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import {
  MAT_DIALOG_DATA,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Proveedor } from '../../core/models';

/**
 * Alta y edición de un proveedor.
 *
 * Solo el nombre es obligatorio. El resto se llena con lo que se tenga: de un
 * proveedor a veces solo sabes el WhatsApp, y no tiene sentido bloquear el
 * guardado por eso. El email se valida de forma suave (avisa si está mal
 * escrito) pero tampoco es obligatorio.
 */
@Component({
  selector: 'app-proveedor-form',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatCheckboxModule,
    MatButtonModule,
  ],
  template: `
    <h2 mat-dialog-title>{{ data ? 'Editar proveedor' : 'Nuevo proveedor' }}</h2>
    <form [formGroup]="form" (ngSubmit)="submit()">
      <mat-dialog-content class="form-grid">
        <mat-form-field appearance="outline" class="ancho-completo">
          <mat-label>Nombre o razón social</mat-label>
          <input matInput formControlName="nombre" maxlength="150" />
          @if (form.controls.nombre.hasError('required')) {
            <mat-error>El nombre es obligatorio</mat-error>
          }
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>NIT (opcional)</mat-label>
          <input matInput formControlName="nit" maxlength="30" />
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Persona de contacto (opcional)</mat-label>
          <input matInput formControlName="contacto" maxlength="150" />
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Teléfono / WhatsApp (opcional)</mat-label>
          <input matInput formControlName="telefono" maxlength="30" />
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Email (opcional)</mat-label>
          <input matInput type="email" formControlName="email" maxlength="150" />
          @if (form.controls.email.hasError('email')) {
            <mat-error>Ese correo no parece válido</mat-error>
          }
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Ciudad (opcional)</mat-label>
          <input matInput formControlName="ciudad" maxlength="100" />
        </mat-form-field>

        <mat-form-field appearance="outline" class="ancho-completo">
          <mat-label>Dirección (opcional)</mat-label>
          <input matInput formControlName="direccion" maxlength="200" />
        </mat-form-field>

        <mat-form-field appearance="outline" class="ancho-completo">
          <mat-label>Notas (opcional)</mat-label>
          <textarea
            matInput
            formControlName="notas"
            rows="3"
            placeholder="Entrega los martes · descuento desde 10 unidades · pedido mínimo..."
          ></textarea>
        </mat-form-field>

        <mat-checkbox formControlName="activo" class="ancho-completo">
          Proveedor activo
          <span class="ayuda-check">
            — desmárcalo para archivarlo sin borrarlo
          </span>
        </mat-checkbox>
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
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0 12px;
        /* Da cuerpo al diálogo, pero nunca más ancho que la pantalla. */
        min-width: min(560px, calc(100vw - 72px));
        max-width: 620px;
      }
      mat-form-field {
        width: 100%;
      }
      .ancho-completo {
        grid-column: 1 / -1;
      }
      mat-checkbox {
        margin-bottom: 8px;
      }
      .ayuda-check {
        color: rgba(0, 0, 0, 0.5);
        font-size: 0.85rem;
      }
      @media (max-width: 620px) {
        .form-grid {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class ProveedorFormComponent {
  private readonly fb = inject(FormBuilder);
  private readonly dialogRef = inject(MatDialogRef<ProveedorFormComponent>);
  readonly data = inject<Proveedor | null>(MAT_DIALOG_DATA);

  readonly form = this.fb.nonNullable.group({
    nombre: [
      this.data?.nombre ?? '',
      [Validators.required, Validators.maxLength(150)],
    ],
    nit: [this.data?.nit ?? ''],
    contacto: [this.data?.contacto ?? ''],
    telefono: [this.data?.telefono ?? ''],
    email: [this.data?.email ?? '', [Validators.email]],
    direccion: [this.data?.direccion ?? ''],
    ciudad: [this.data?.ciudad ?? ''],
    notas: [this.data?.notas ?? ''],
    activo: [this.data?.activo ?? true],
  });

  submit(): void {
    if (this.form.invalid) return;
    const v = this.form.getRawValue();

    // Los campos vacíos se mandan como null, no como "": así la base guarda
    // NULL de verdad y en el listado se puede preguntar simplemente por el
    // valor en vez de comparar con cadenas vacías.
    const limpio = (texto: string) => (texto.trim() ? texto.trim() : null);

    this.dialogRef.close({
      nombre: v.nombre.trim(),
      nit: limpio(v.nit),
      contacto: limpio(v.contacto),
      telefono: limpio(v.telefono),
      email: limpio(v.email),
      direccion: limpio(v.direccion),
      ciudad: limpio(v.ciudad),
      notas: limpio(v.notas),
      activo: v.activo,
    });
  }
}
