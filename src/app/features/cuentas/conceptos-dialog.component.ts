import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatTooltipModule } from '@angular/material/tooltip';
import { forkJoin } from 'rxjs';

import { ConceptoGasto, Periodicidad } from '../../core/models';
import { CuentaService } from '../../core/services/cuenta.service';
import { NotificationService } from '../../core/services/notification.service';
import {
  ConfirmDialogComponent,
  ConfirmDialogData,
} from '../../shared/confirm-dialog/confirm-dialog.component';

/**
 * Catálogo de conceptos de un tipo de cierre (diario, semanal o mensual).
 *
 * Aquí el dueño decide qué casillas salen en el cierre: renombrar
 * "Sueldo" a "Sueldo Laura", agregar "Domicilios", marcar algo como ahorro...
 * Se cierra devolviendo true si cambió algo, para que la pantalla recargue.
 */
@Component({
  selector: 'app-conceptos-dialog',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatCheckboxModule,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
  ],
  template: `
    <h2 mat-dialog-title>Conceptos del cierre {{ periodicidad }}</h2>
    <mat-dialog-content>
      <p class="ayuda">
        Son las casillas que aparecen en cada cierre {{ periodicidad }}. Los valores se escriben en
        cada cierre; aquí solo se define la lista.
      </p>

      <ul class="lista">
        @for (c of conceptos(); track c.id; let i = $index; let ultimo = $last) {
          <li [class.inactivo]="!c.activo">
            <div class="orden">
              <button mat-icon-button type="button" [disabled]="i === 0" (click)="mover(i, -1)" matTooltip="Subir">
                <mat-icon>arrow_upward</mat-icon>
              </button>
              <button mat-icon-button type="button" [disabled]="ultimo" (click)="mover(i, 1)" matTooltip="Bajar">
                <mat-icon>arrow_downward</mat-icon>
              </button>
            </div>

            @if (editandoId() === c.id) {
              <form class="edicion" [formGroup]="edicion" (ngSubmit)="guardarEdicion(c)">
                <mat-form-field appearance="outline" subscriptSizing="dynamic">
                  <mat-label>Nombre</mat-label>
                  <input matInput formControlName="nombre" maxlength="80" />
                </mat-form-field>
                <mat-checkbox formControlName="es_ahorro">Es ahorro</mat-checkbox>
                <mat-checkbox formControlName="recurrente">Sugerir valor anterior</mat-checkbox>
                <div class="edicion-acciones">
                  <button mat-button type="button" (click)="editandoId.set(null)">Cancelar</button>
                  <button mat-flat-button color="primary" type="submit" [disabled]="edicion.invalid">
                    Guardar
                  </button>
                </div>
              </form>
            } @else {
              <div class="info">
                <span class="nombre">{{ c.nombre }}</span>
                <span class="tags">
                  @if (c.es_ahorro) {
                    <span class="tag tag-ahorro">Ahorro</span>
                  }
                  @if (c.recurrente) {
                    <span class="tag" matTooltip="Al abrir un periodo nuevo se copia el valor del anterior">Se repite</span>
                  }
                  @if (!c.activo) {
                    <span class="tag">Inactivo</span>
                  }
                </span>
              </div>
              <div class="acciones">
                <button mat-icon-button type="button" matTooltip="Editar" (click)="editar(c)">
                  <mat-icon>edit</mat-icon>
                </button>
                <button mat-icon-button type="button" [matTooltip]="c.activo ? 'Desactivar' : 'Activar'" (click)="alternarActivo(c)">
                  <mat-icon>{{ c.activo ? 'toggle_on' : 'toggle_off' }}</mat-icon>
                </button>
                <button mat-icon-button type="button" color="warn" matTooltip="Eliminar" (click)="eliminar(c)">
                  <mat-icon>delete</mat-icon>
                </button>
              </div>
            }
          </li>
        }
      </ul>

      <form class="nuevo" [formGroup]="nuevo" (ngSubmit)="crear()">
        <h3>Agregar concepto</h3>
        <mat-form-field appearance="outline" subscriptSizing="dynamic" class="nuevo-nombre">
          <mat-label>Nombre</mat-label>
          <input matInput formControlName="nombre" maxlength="80" placeholder="Ej: Domicilios" />
        </mat-form-field>
        <div class="nuevo-opciones">
          <mat-checkbox formControlName="es_ahorro">Es ahorro (no se resta como gasto)</mat-checkbox>
          <mat-checkbox formControlName="recurrente">Sugerir el valor del periodo anterior</mat-checkbox>
        </div>
        <button mat-stroked-button color="primary" type="submit" [disabled]="nuevo.invalid">
          <mat-icon>add</mat-icon> Agregar
        </button>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-flat-button color="primary" type="button" (click)="cerrar()">Listo</button>
    </mat-dialog-actions>
  `,
  styles: [
    `
      .ayuda {
        margin: 0 0 12px;
        color: var(--muted);
        font-size: 0.85rem;
      }
      .lista {
        list-style: none;
        margin: 0 0 16px;
        padding: 0;
        border: 1px solid var(--line);
        border-radius: 12px;
      }
      .lista li {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 6px 8px;
        border-bottom: 1px solid var(--line);
      }
      .lista li:last-child {
        border-bottom: none;
      }
      .lista li.inactivo .nombre {
        color: var(--muted-2);
        text-decoration: line-through;
      }
      .orden {
        display: flex;
        flex-direction: column;
      }
      .orden button {
        width: 28px;
        height: 28px;
        padding: 2px;
        line-height: 1;
      }
      .orden mat-icon {
        font-size: 16px;
        width: 16px;
        height: 16px;
      }
      .info {
        flex: 1;
        min-width: 0;
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }
      .nombre {
        font-weight: 600;
      }
      .tags {
        display: flex;
        gap: 4px;
      }
      .tag {
        padding: 1px 8px;
        border-radius: 999px;
        font-size: 0.7rem;
        font-weight: 700;
        white-space: nowrap;
        background: var(--line-soft);
        color: var(--muted);
      }
      .tag-ahorro {
        background: #e7f6ec;
        color: #1e7e34;
      }
      .acciones {
        white-space: nowrap;
      }
      .edicion {
        flex: 1;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px 16px;
        padding: 8px 0;
      }
      .edicion mat-form-field {
        flex: 1 1 100%;
      }
      .edicion-acciones {
        margin-left: auto;
      }
      .nuevo {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 8px;
        padding: 14px;
        border-radius: 12px;
        background: var(--bg);
      }
      .nuevo h3 {
        margin: 0;
        font-size: 0.95rem;
      }
      .nuevo-nombre {
        width: 100%;
      }
      .nuevo-opciones {
        display: flex;
        flex-direction: column;
      }
      /* Teléfono: las acciones bajan a su propia fila. Al lado del nombre lo
         dejaban en una columna tan angosta que se partía palabra por palabra. */
      @media (max-width: 600px) {
        .lista li {
          flex-wrap: wrap;
          gap: 0 4px;
          padding: 6px 4px;
        }
        .info,
        .edicion {
          flex: 1 1 calc(100% - 32px);
          max-width: calc(100% - 32px);
        }
        .acciones {
          margin-left: auto;
        }
        .acciones .mat-mdc-icon-button {
          width: 40px;
          height: 40px;
          padding: 8px;
        }
        .nuevo {
          padding: 12px;
        }
      }
    `,
  ],
})
export class ConceptosDialogComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(CuentaService);
  private readonly notifier = inject(NotificationService);
  private readonly dialog = inject(MatDialog);
  private readonly dialogRef = inject(MatDialogRef<ConceptosDialogComponent>);
  readonly periodicidad = inject<Periodicidad>(MAT_DIALOG_DATA);

  readonly conceptos = signal<ConceptoGasto[]>([]);
  readonly editandoId = signal<number | null>(null);
  /** Si cambió algo, la pantalla de cuentas tiene que recargar. */
  private cambio = false;

  readonly nuevo = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(80)]],
    es_ahorro: [false],
    recurrente: [true],
  });

  readonly edicion = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(80)]],
    es_ahorro: [false],
    recurrente: [true],
  });

  constructor() {
    // Cerrar con Esc o clic fuera también tiene que avisar si hubo cambios;
    // por defecto esos cierres devuelven undefined y la pantalla no recargaría.
    this.dialogRef.disableClose = true;
    this.dialogRef.backdropClick().subscribe(() => this.cerrar());
    this.dialogRef.keydownEvents().subscribe((e) => {
      if (e.key === 'Escape') this.cerrar();
    });
  }

  ngOnInit(): void {
    this.cargar();
  }

  private cargar(): void {
    this.service.conceptos(this.periodicidad).subscribe((c) => this.conceptos.set(c));
  }

  private hecho(mensaje: string): void {
    this.cambio = true;
    this.notifier.success(mensaje);
    this.cargar();
  }

  crear(): void {
    if (this.nuevo.invalid) return;
    const valores = this.nuevo.getRawValue();
    const orden = Math.max(0, ...this.conceptos().map((c) => c.orden)) + 1;
    this.service
      .crearConcepto({
        ...valores,
        nombre: valores.nombre.trim(),
        periodicidad: this.periodicidad,
        orden,
        activo: true,
      })
      .subscribe(() => {
        this.nuevo.reset({ nombre: '', es_ahorro: false, recurrente: true });
        this.hecho('Concepto agregado');
      });
  }

  editar(c: ConceptoGasto): void {
    this.edicion.reset({ nombre: c.nombre, es_ahorro: c.es_ahorro, recurrente: c.recurrente });
    this.editandoId.set(c.id);
  }

  guardarEdicion(c: ConceptoGasto): void {
    if (this.edicion.invalid) return;
    const valores = this.edicion.getRawValue();
    this.service
      .actualizarConcepto(c.id, { ...valores, nombre: valores.nombre.trim() })
      .subscribe(() => {
        this.editandoId.set(null);
        this.hecho('Concepto actualizado');
      });
  }

  alternarActivo(c: ConceptoGasto): void {
    this.service.actualizarConcepto(c.id, { activo: !c.activo }).subscribe(() => {
      this.hecho(`"${c.nombre}" ${c.activo ? 'desactivado' : 'activado'}`);
    });
  }

  /**
   * Sube o baja un concepto. Se renumera toda la lista (0, 1, 2...) para que
   * dos conceptos con el mismo 'orden' no se queden pegados.
   */
  mover(indice: number, paso: -1 | 1): void {
    const lista = [...this.conceptos()];
    [lista[indice], lista[indice + paso]] = [lista[indice + paso], lista[indice]];
    const cambios = lista
      .map((c, i) => ({ c, i }))
      .filter(({ c, i }) => c.orden !== i)
      .map(({ c, i }) => this.service.actualizarConcepto(c.id, { orden: i }));
    this.conceptos.set(lista);
    if (!cambios.length) return;
    forkJoin(cambios).subscribe(() => {
      this.cambio = true;
      this.cargar();
    });
  }

  eliminar(c: ConceptoGasto): void {
    const data: ConfirmDialogData = {
      title: 'Eliminar concepto',
      message:
        `¿Eliminar "${c.nombre}"? Si ya se usó en algún cierre no se podrá borrar; ` +
        'en ese caso desactívalo y dejará de salir en los cierres nuevos.',
      danger: true,
      confirmText: 'Eliminar',
    };
    this.dialog
      .open(ConfirmDialogComponent, { data })
      .afterClosed()
      .subscribe((ok) => {
        if (!ok) return;
        this.service.eliminarConcepto(c.id).subscribe(() => this.hecho('Concepto eliminado'));
      });
  }

  cerrar(): void {
    this.dialogRef.close(this.cambio);
  }
}
