import { Component, Input } from '@angular/core';
import { BuscadorComponent } from '../buscador/buscador.component';
import { Tabla } from './tabla';

/**
 * Cabecera de una tarjeta de tabla: el buscador y cuántas filas hay.
 *
 * Va DENTRO de .table-card, encima del <table>: así se lee como parte de la
 * tabla que filtra y no como un bloque suelto de la página.
 */
@Component({
  selector: 'app-buscador-tabla',
  standalone: true,
  imports: [BuscadorComponent],
  template: `
    @if (tabla.total() > 0) {
      <div class="barra">
        <app-buscador
          [valor]="tabla.busqueda()"
          (valorChange)="tabla.busqueda.set($event)"
          [placeholder]="placeholder"
        />
        <span class="conteo" [class.filtrando]="tabla.busqueda().trim()" aria-live="polite">
          @if (tabla.busqueda().trim()) {
            <strong>{{ tabla.filas().length }}</strong> de {{ tabla.total() }}
          } @else {
            <strong>{{ tabla.total() }}</strong> en total
          }
        </span>
      </div>
    }
  `,
  styles: [
    `
      /* Se queda quieta aunque la tabla se deslice de lado, como el paginador. */
      :host {
        position: sticky;
        left: 0;
        display: block;
      }
      .barra {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        padding: 12px 16px;
        border-bottom: 1px solid var(--line);
      }
      .conteo {
        flex: none;
        color: var(--muted);
        font-size: 0.85rem;
        white-space: nowrap;
      }
      .conteo strong {
        color: var(--ink-2);
      }
      @media (max-width: 700px) {
        .barra {
          gap: 12px;
          padding: 10px;
        }
        /* El total solo estorba al campo: aquí se muestra al buscar. */
        .conteo:not(.filtrando) {
          display: none;
        }
      }
    `,
  ],
})
export class BuscadorTablaComponent {
  @Input({ required: true }) tabla!: Tabla<any>;
  /** Pista de en qué campos busca. */
  @Input() placeholder = 'Buscar';
}
