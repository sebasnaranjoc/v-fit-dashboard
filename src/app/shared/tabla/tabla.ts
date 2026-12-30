import { Signal, computed, signal } from '@angular/core';
import { Sort } from '@angular/material/sort';
import { normalizar } from '../texto';

type Valor = string | number | null | undefined;

export interface OpcionesTabla<T> {
  /** Textos de la fila en los que mira el buscador. */
  buscar: (fila: T) => Valor[];
  /**
   * Por qué valor se ordena cada columna (la clave es su matColumnDef). Los
   * precios llegan como texto desde la API: hay que devolverlos con Number(),
   * o "9000" quedaría después de "10000".
   */
  orden: Record<string, (fila: T) => Valor>;
}

/** 'base' ignora tildes y mayúsculas; 'numeric' pone "Caja 2" antes de "Caja 10". */
const comparador = new Intl.Collator('es', { sensitivity: 'base', numeric: true });

/**
 * Búsqueda y orden de una tabla, en el navegador.
 *
 *   readonly tabla = new Tabla(this.clientes, { buscar: ..., orden: ... });
 *
 *   <app-buscador-tabla [tabla]="tabla" />
 *   <table mat-table [dataSource]="tabla.filas()" matSort (matSortChange)="tabla.ordenar($event)">
 *
 * Sin columna elegida, las filas salen en el orden en que llegaron.
 */
export class Tabla<T> {
  readonly busqueda = signal('');
  readonly orden = signal<Sort>({ active: '', direction: '' });

  readonly total = computed(() => this.origen().length);

  /** El texto de cada fila se prepara una vez, no en cada tecla. */
  private readonly indice = computed(() =>
    this.origen().map((fila) => ({
      fila,
      texto: normalizar(this.opciones.buscar(fila).filter((v) => v != null).join(' ')),
    }))
  );

  /** Todas las palabras escritas deben aparecer, en cualquier orden. */
  private readonly filtradas = computed(() => {
    const palabras = normalizar(this.busqueda()).split(/\s+/).filter(Boolean);
    return this.indice()
      .filter(({ texto }) => palabras.every((p) => texto.includes(p)))
      .map(({ fila }) => fila);
  });

  /** Lo que se muestra: filtrado y ordenado. */
  readonly filas = computed(() => {
    const filas = this.filtradas();
    const { active, direction } = this.orden();
    const valor = this.opciones.orden[active];
    if (!valor || !direction) return filas;
    const signo = direction === 'asc' ? 1 : -1;
    return filas
      .map((fila) => ({ fila, v: valor(fila) }))
      .sort((a, b) => {
        // Lo vacío va al final en los dos sentidos: no es ni mayor ni menor.
        const vacioA = a.v == null || a.v === '';
        const vacioB = b.v == null || b.v === '';
        if (vacioA || vacioB) return Number(vacioA) - Number(vacioB);
        return signo * comparar(a.v as string | number, b.v as string | number);
      })
      .map(({ fila }) => fila);
  });

  constructor(
    private readonly origen: Signal<T[]>,
    private readonly opciones: OpcionesTabla<T>
  ) {}

  ordenar(orden: Sort): void {
    this.orden.set(orden);
  }
}

function comparar(a: string | number, b: string | number): number {
  return typeof a === 'number' && typeof b === 'number'
    ? a - b
    : comparador.compare(String(a), String(b));
}
