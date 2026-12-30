import { Component, ElementRef, Input, inject } from '@angular/core';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { TAMANOS_PAGINA, Tabla } from './tabla';

/**
 * Pie de una tarjeta de tabla: las páginas. Va DENTRO de .table-card, al final.
 * Si todo cabe en la página más pequeña, no se muestra.
 */
@Component({
  selector: 'app-paginador-tabla',
  standalone: true,
  imports: [MatPaginatorModule],
  template: `
    @if (tabla.filas().length > tamanos[0]) {
      <mat-paginator
        [length]="tabla.filas().length"
        [pageSize]="tabla.tamano()"
        [pageIndex]="tabla.pagina()"
        [pageSizeOptions]="tamanos"
        [showFirstLastButtons]="true"
        aria-label="Páginas de la tabla"
        (page)="cambiar($event)"
      />
    }
  `,
  styles: [
    `
      /* Se queda quieto aunque la tabla se deslice de lado. */
      :host {
        position: sticky;
        left: 0;
        display: block;
      }
      mat-paginator {
        border-top: 1px solid var(--line);
        background: transparent;
      }
      :host ::ng-deep .mat-mdc-paginator-range-label {
        white-space: nowrap;
      }
      /* Teléfono: una sola fila, con el rango a la izquierda y las flechas a
         la derecha. El tamaño de página no cabe y ahí poco se cambia. */
      @media (max-width: 700px) {
        :host ::ng-deep .mat-mdc-paginator-page-size {
          display: none;
        }
        :host ::ng-deep .mat-mdc-paginator-range-actions {
          width: 100%;
        }
        :host ::ng-deep .mat-mdc-paginator-range-label {
          margin: 0 auto 0 8px;
        }
      }
    `,
  ],
})
export class PaginadorTablaComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  @Input({ required: true }) tabla!: Tabla<any>;
  readonly tamanos = TAMANOS_PAGINA;

  cambiar(evento: PageEvent): void {
    this.tabla.tamano.set(evento.pageSize);
    this.tabla.irA(evento.pageIndex);
    // Se pagina desde el final de la lista: si su comienzo quedó fuera de la
    // vista, se sube hasta él para leer la página nueva desde la primera fila.
    const tarjeta = this.host.nativeElement.closest('.table-card');
    const pantalla = tarjeta?.closest('mat-sidenav-content');
    if (!tarjeta || !pantalla) return;
    if (tarjeta.getBoundingClientRect().top < pantalla.getBoundingClientRect().top) {
      tarjeta.scrollIntoView({ block: 'start' });
    }
  }
}
