import {
  Component,
  DestroyRef,
  ElementRef,
  Input,
  OnInit,
  ViewChild,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { MatSelect } from '@angular/material/select';

/**
 * Buscador para cualquier `mat-select`: se pone DENTRO del select y filtra
 * las opciones mientras se escribe.
 *
 *   <mat-select formControlName="cliente_id">
 *     <app-select-search />
 *     @for (...) { <mat-option ...> }
 *   </mat-select>
 *
 * Filtra por el texto visible de cada opción (sin importar mayúsculas ni
 * tildes), así que no hay que tocar las listas ni pasarle datos.
 *
 * Las opciones que no coinciden se OCULTAN, no se quitan del DOM: si se
 * quitaran, el select perdería la selección de las que quedaron fuera (en
 * los selects múltiples, al elegir otra se borraban las ocultas).
 */
@Component({
  selector: 'app-select-search',
  standalone: true,
  imports: [MatIconModule],
  template: `
    <div class="select-search">
      <mat-icon>search</mat-icon>
      <input
        #input
        type="text"
        autocomplete="off"
        [placeholder]="placeholder"
        [value]="termino()"
        (input)="buscar(input.value)"
        (keydown)="onKeydown($event)"
      />
      @if (termino()) {
        <button type="button" class="limpiar" (click)="limpiar(); input.focus()" aria-label="Borrar búsqueda">
          <mat-icon>close</mat-icon>
        </button>
      }
    </div>
    @if (sinResultados()) {
      <div class="sin-resultados">Sin resultados para "{{ termino() }}"</div>
    }
  `,
  styles: [
    `
      :host {
        display: block;
        position: sticky;
        top: 0;
        z-index: 2;
        background: inherit;
        margin-top: -8px;
        padding-top: 8px;
      }
      .select-search {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 0 12px 0 16px;
        height: 44px;
        border-bottom: 1px solid rgba(0, 0, 0, 0.12);
      }
      .select-search mat-icon {
        color: rgba(0, 0, 0, 0.54);
        flex-shrink: 0;
      }
      input {
        flex: 1;
        min-width: 0;
        border: none;
        outline: none;
        background: transparent;
        font: inherit;
        color: inherit;
      }
      .limpiar {
        display: flex;
        border: none;
        background: transparent;
        padding: 0;
        cursor: pointer;
      }
      .limpiar mat-icon {
        font-size: 18px;
        width: 18px;
        height: 18px;
      }
      .sin-resultados {
        padding: 12px 16px;
        color: rgba(0, 0, 0, 0.54);
        font-style: italic;
      }
    `,
  ],
})
export class SelectSearchComponent implements OnInit {
  @Input() placeholder = 'Buscar...';

  @ViewChild('input', { static: true }) input!: ElementRef<HTMLInputElement>;

  private readonly select = inject(MatSelect);
  private readonly destroyRef = inject(DestroyRef);

  readonly termino = signal('');
  readonly sinResultados = signal(false);

  ngOnInit(): void {
    this.select.openedChange
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((abierto) => {
        if (abierto) {
          this.input.nativeElement.focus();
        } else {
          // Al cerrar se limpia: la próxima vez se ve la lista completa.
          this.limpiar();
        }
      });
  }

  buscar(valor: string): void {
    this.termino.set(valor);
    this.aplicarFiltro();
  }

  limpiar(): void {
    this.buscar('');
  }

  /**
   * El select escucha las teclas para su propia búsqueda por inicial y para
   * marcar con espacio; si les llegan, no se puede escribir. Se cortan aquí,
   * menos Escape (cerrar) y Tab (salir), que deben seguir funcionando.
   */
  onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape' || event.key === 'Tab') return;
    event.stopPropagation();

    // Enter elige la primera opción que coincida.
    if (event.key === 'Enter') {
      event.preventDefault();
      const primera = this.select.options.find((o) => !o.disabled && this.coincide(o.viewValue));
      primera?._selectViaInteraction();
    }
  }

  private aplicarFiltro(): void {
    let visibles = 0;
    this.select.options?.forEach((opcion) => {
      const visible = this.coincide(opcion.viewValue);
      opcion._getHostElement().style.display = visible ? '' : 'none';
      if (visible) visibles++;
    });
    this.sinResultados.set(!!this.termino() && visibles === 0);
  }

  /** Todas las palabras buscadas deben aparecer en el texto de la opción. */
  private coincide(texto: string): boolean {
    const palabras = normalizar(this.termino()).split(/\s+/).filter(Boolean);
    const objetivo = normalizar(texto);
    return palabras.every((p) => objetivo.includes(p));
  }
}

/** Minúsculas y sin tildes: "José" encuentra "jose" y al revés. */
function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}
