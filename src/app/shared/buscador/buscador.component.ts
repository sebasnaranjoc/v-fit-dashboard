import { Component, ElementRef, EventEmitter, Input, Output, ViewChild } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

/**
 * Campo de búsqueda de la app: compacto y de borde suave, para que acompañe a
 * la lista sin competir con el botón principal de la página.
 *
 *   <app-buscador [(valor)]="texto" placeholder="Buscar por nombre…" />
 */
@Component({
  selector: 'app-buscador',
  standalone: true,
  imports: [MatIconModule],
  template: `
    <mat-icon class="lupa">search</mat-icon>
    <input
      #campo
      type="text"
      enterkeyhint="search"
      autocomplete="off"
      [attr.aria-label]="placeholder"
      [placeholder]="placeholder"
      [value]="valor"
      [class.con-texto]="valor"
      (input)="valorChange.emit(campo.value)"
      (keydown.escape)="valorChange.emit('')"
    />
    @if (valor) {
      <button type="button" aria-label="Borrar búsqueda" (click)="borrar()">
        <mat-icon>close</mat-icon>
      </button>
    }
  `,
  styles: [
    `
      :host {
        position: relative;
        display: block;
        flex: 1 1 200px;
        min-width: 0;
        max-width: 400px;
      }
      input {
        box-sizing: border-box;
        width: 100%;
        height: 40px;
        padding: 0 12px 0 38px;
        border: 1.5px solid var(--line);
        border-radius: 11px;
        outline: none;
        background: #fafbfc;
        color: var(--ink);
        font: 14px Manrope, sans-serif;
        text-overflow: ellipsis;
        transition: border-color 0.15s ease, box-shadow 0.15s ease, background 0.15s ease;
      }
      /* Con texto aparece la X: se le deja sitio. */
      input.con-texto {
        padding-right: 40px;
      }
      input::placeholder {
        color: var(--muted);
        opacity: 1;
      }
      input:hover {
        border-color: #d0d5dd;
      }
      input:focus {
        border-color: var(--brand);
        background: #fff;
        box-shadow: 0 0 0 3px rgba(1, 151, 178, 0.1);
      }
      mat-icon {
        font-size: 19px;
        height: 19px;
        width: 19px;
      }
      .lupa {
        position: absolute;
        top: 50%;
        left: 11px;
        transform: translateY(-50%);
        color: var(--muted);
        pointer-events: none;
      }
      button {
        position: absolute;
        top: 0;
        right: 0;
        display: grid;
        place-items: center;
        width: 40px;
        height: 40px;
        padding: 0;
        border: none;
        border-radius: 11px;
        background: transparent;
        color: var(--muted);
        cursor: pointer;
      }
      button:hover {
        color: var(--ink);
      }
      button:focus-visible {
        outline: 2px solid var(--brand);
        outline-offset: -4px;
      }
      /* Dedos: más alto, y 16 px para que el iPhone no haga zoom al tocarlo. */
      @media (max-width: 700px) {
        :host {
          flex-basis: 100%;
        }
        input,
        button {
          height: 44px;
        }
        input {
          font-size: 16px;
        }
      }
    `,
  ],
})
export class BuscadorComponent {
  @Input({ required: true }) valor!: string;
  @Output() readonly valorChange = new EventEmitter<string>();
  /** Dice en qué campos busca; también es el nombre para lectores de pantalla. */
  @Input() placeholder = 'Buscar';

  @ViewChild('campo') private readonly campo!: ElementRef<HTMLInputElement>;

  borrar(): void {
    this.valorChange.emit('');
    this.campo.nativeElement.focus();
  }
}
