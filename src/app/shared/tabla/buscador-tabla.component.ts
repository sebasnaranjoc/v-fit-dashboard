import { Component, Input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { Tabla } from './tabla';

/** Buscador que va encima de una tabla, con el conteo de lo encontrado. */
@Component({
  selector: 'app-buscador-tabla',
  standalone: true,
  imports: [MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule],
  template: `
    @if (tabla.total() > 0) {
      <div class="barra">
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-icon matPrefix>search</mat-icon>
          <mat-label>Buscar</mat-label>
          <input
            #campo
            matInput
            type="text"
            autocomplete="off"
            [placeholder]="placeholder"
            [value]="tabla.busqueda()"
            (input)="tabla.busqueda.set(campo.value)"
            (keydown.escape)="tabla.busqueda.set('')"
          />
          @if (tabla.busqueda()) {
            <button
              matSuffix
              mat-icon-button
              type="button"
              aria-label="Borrar búsqueda"
              (click)="tabla.busqueda.set(''); campo.focus()"
            >
              <mat-icon>close</mat-icon>
            </button>
          }
        </mat-form-field>
        <span class="conteo" aria-live="polite">
          @if (tabla.busqueda().trim()) {
            {{ tabla.filas().length }} de {{ tabla.total() }}
          } @else {
            {{ tabla.total() }} en total
          }
        </span>
      </div>
    }
  `,
  styles: [
    `
      .barra {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 8px 16px;
        margin-bottom: 16px;
      }
      mat-form-field {
        flex: 1 1 200px;
        max-width: 420px;
      }
      .conteo {
        margin-left: auto;
        color: var(--muted);
        font-size: 0.85rem;
      }
    `,
  ],
})
export class BuscadorTablaComponent {
  @Input({ required: true }) tabla!: Tabla<any>;
  /** Pista de en qué campos busca. */
  @Input() placeholder = '';
}
