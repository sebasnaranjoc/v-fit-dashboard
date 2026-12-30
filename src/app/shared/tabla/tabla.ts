import { Signal, computed, signal } from '@angular/core';
import { Sort } from '@angular/material/sort';
import { normalizar } from '../texto';

type Valor = string | number | null | undefined;

/** Tamaños de página que se pueden elegir; una tabla más corta no se pagina. */
export const TAMANOS_PAGINA = [10, 25, 50, 100];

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
 * Búsqueda, orden y páginas de una tabla, en el navegador.
 *
 *   readonly tabla = new Tabla(this.clientes, { buscar: ..., orden: ... });
 *
 *   <app-buscador-tabla [tabla]="tabla" />
 *   <table mat-table [dataSource]="tabla.visibles()" matSort (matSortChange)="tabla.ordenar($event)">
 *   <app-paginador-tabla [tabla]="tabla" />
 *
 * Se busca y ordena sobre TODAS las filas y después se pagina: al revés, solo
 * se buscaría en la página que se está viendo.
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

  /** Todas las filas que coinciden, ya ordenadas (de todas las páginas). */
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

  readonly tamano = signal(25);

  /**
   * Página pedida: un número, o "la página donde esté esta fila". Recuerda con
   * qué búsqueda y orden se pidió, porque al cambiar cualquiera de los dos deja
   * de valer y se vuelve a la primera, que es donde queda lo recién pedido.
   */
  private readonly pedida = signal<{
    donde: number | ((fila: T) => boolean);
    busqueda: string;
    orden: Sort;
  } | null>(null);

  readonly pagina = computed(() => {
    const p = this.pedida();
    if (!p || p.busqueda !== this.busqueda() || p.orden !== this.orden()) return 0;
    const filas = this.filas();
    const tamano = this.tamano();
    const pagina =
      typeof p.donde === 'number' ? p.donde : Math.floor(filas.findIndex(p.donde) / tamano);
    // Si la lista se achicó, la página pedida puede ya no existir.
    const ultima = Math.max(0, Math.ceil(filas.length / tamano) - 1);
    return Math.min(Math.max(0, pagina), ultima);
  });

  /** Lo que se pinta: las filas de la página actual. */
  readonly visibles = computed(() => {
    const inicio = this.pagina() * this.tamano();
    return this.filas().slice(inicio, inicio + this.tamano());
  });

  constructor(
    private readonly origen: Signal<T[]>,
    private readonly opciones: OpcionesTabla<T>
  ) {}

  ordenar(orden: Sort): void {
    this.orden.set(orden);
  }

  /**
   * Va a una página, o a la que contenga una fila. Lo segundo sirve tras crear
   * algo: sin eso quedaría en la última página, como si no se hubiera guardado.
   */
  irA(donde: number | ((fila: T) => boolean)): void {
    this.pedida.set({ donde, busqueda: this.busqueda(), orden: this.orden() });
  }
}

function comparar(a: string | number, b: string | number): number {
  return typeof a === 'number' && typeof b === 'number'
    ? a - b
    : comparador.compare(String(a), String(b));
}
