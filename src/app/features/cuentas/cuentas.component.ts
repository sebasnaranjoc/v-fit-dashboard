import { Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Observable, of, switchMap } from 'rxjs';

import {
  CierreDetalle,
  CierreGuardar,
  CierreResumen,
  ConceptoGasto,
  ESTADO_CIERRE_META,
  EstadoCierre,
  Periodicidad,
} from '../../core/models';
import { CuentaService } from '../../core/services/cuenta.service';
import { NotificationService } from '../../core/services/notification.service';
import {
  ConfirmDialogComponent,
  ConfirmDialogData,
} from '../../shared/confirm-dialog/confirm-dialog.component';
import { ConceptosDialogComponent } from './conceptos-dialog.component';

/** Una casilla del formulario. 'monto' es null mientras está vacía. */
interface LineaEditable {
  descripcion: string;
  monto: number | null;
}

interface GrupoEditable {
  concepto: ConceptoGasto;
  lineas: LineaEditable[];
  sugerido: boolean;
}

/** Un renglón del resumen "de arriba abajo". */
interface RenglonResumen {
  label: string;
  monto: number;
  tipo: 'suma' | 'resta' | 'total';
  nota?: string;
}

const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

/** 'YYYY-MM-DD' -> Date local (sin el corrimiento de zona de new Date(str)). */
function aFecha(iso: string): Date {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(a, m - 1, d);
}

function aIso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

/**
 * Pantalla de Cuentas: el cierre de cada semana y de cada mes.
 *
 * Se lee de arriba abajo como una hoja de cuentas: lo que entró (ventas del
 * sistema), lo que se pagó (arriendo, sueldo, extras...), lo que se apartó
 * (ahorros) y lo que queda libre. El resumen de la derecha se recalcula
 * mientras se escribe, antes de guardar.
 *
 * El periodo que se ve vive en la URL (?vista=semanal&fecha=2026-10-26),
 * así el botón "atrás" del navegador y los enlaces funcionan.
 */
@Component({
  selector: 'app-cuentas',
  standalone: true,
  imports: [
    CurrencyPipe,
    DatePipe,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    MatTooltipModule,
  ],
  templateUrl: './cuentas.component.html',
  styleUrl: './cuentas.component.scss',
})
export class CuentasComponent {
  private readonly service = inject(CuentaService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly notifier = inject(NotificationService);

  readonly estadoMeta = ESTADO_CIERRE_META;

  readonly vista = signal<Periodicidad>('semanal');
  readonly loading = signal(false);
  readonly guardando = signal(false);
  readonly detalle = signal<CierreDetalle | null>(null);
  readonly historial = signal<CierreResumen[]>([]);

  /** Lo que se está escribiendo; se manda completo al guardar. */
  readonly borrador = signal<GrupoEditable[]>([]);
  readonly notas = signal('');
  /** Hay cambios en pantalla que no se han guardado. */
  readonly sucio = signal(false);

  readonly editable = computed(() => this.detalle()?.estado !== 'cerrado');
  readonly esSemanal = computed(() => this.vista() === 'semanal');
  readonly palabraPeriodo = computed(() => (this.esSemanal() ? 'semana' : 'mes'));

  readonly titulo = computed(() => {
    const d = this.detalle();
    return d ? this.textoPeriodo(d.periodicidad, d.fecha_inicio, d.fecha_fin) : '';
  });

  /** Conceptos cuyo valor viene copiado del periodo anterior. */
  readonly conceptosSugeridos = computed(() =>
    this.borrador()
      .filter((g) => g.sugerido)
      .map((g) => g.concepto.nombre)
  );

  // ---------- Totales en vivo (lo que se ve mientras se escribe) ----------
  private subtotal(g: GrupoEditable): number {
    return g.lineas.reduce((s, l) => s + (l.monto ?? 0), 0);
  }

  readonly subtotales = computed(
    () => new Map(this.borrador().map((g) => [g.concepto.id, this.subtotal(g)]))
  );

  readonly totales = computed(() => {
    const d = this.detalle();
    if (!d) return null;
    const ventas = Number(d.ventas.ingresos);
    const costo = Number(d.ventas.costo);
    const ganancia = Number(d.ventas.ganancia_bruta);

    let gastos = 0;
    let ahorro = 0;
    for (const g of this.borrador()) {
      if (g.concepto.es_ahorro) ahorro += this.subtotal(g);
      else gastos += this.subtotal(g);
    }
    // En el mes también cuentan los gastos de sus semanas.
    for (const s of d.gastos_semanales) {
      if (s.es_ahorro) ahorro += Number(s.monto);
      else gastos += Number(s.monto);
    }
    const utilidad = ganancia - gastos;
    return { ventas, costo, ganancia, gastos, utilidad, ahorro, disponible: utilidad - ahorro };
  });

  /** El resumen "de arriba abajo" del panel derecho. */
  readonly renglones = computed<RenglonResumen[]>(() => {
    const d = this.detalle();
    const t = this.totales();
    if (!d || !t) return [];

    // En el mes, lo pagado en las semanas lleva la etiqueta "semanas" y lo
    // propio del mes "mensual", para que no se confunda un Arriendo con otro.
    const notaPropia = d.periodicidad === 'mensual' ? 'mensual' : undefined;
    const filas: RenglonResumen[] = [
      {
        label: `${d.periodicidad === 'mensual' ? 'Ventas de las semanas' : 'Ventas'} (${d.ventas.n_ventas})`,
        monto: t.ventas,
        tipo: 'suma',
      },
      { label: 'Costo de la mercancía', monto: t.costo, tipo: 'resta' },
      { label: 'Ganancia en ventas', monto: t.ganancia, tipo: 'total' },
    ];
    for (const s of d.gastos_semanales.filter((x) => !x.es_ahorro)) {
      filas.push({ label: s.nombre, monto: Number(s.monto), tipo: 'resta', nota: 'semanas' });
    }
    for (const g of this.borrador().filter((x) => !x.concepto.es_ahorro)) {
      const monto = this.subtotal(g);
      if (monto) filas.push({ label: g.concepto.nombre, monto, tipo: 'resta', nota: notaPropia });
    }
    filas.push({ label: 'Utilidad', monto: t.utilidad, tipo: 'total' });
    for (const s of d.gastos_semanales.filter((x) => x.es_ahorro)) {
      filas.push({ label: s.nombre, monto: Number(s.monto), tipo: 'resta', nota: 'semanas' });
    }
    for (const g of this.borrador().filter((x) => x.concepto.es_ahorro)) {
      const monto = this.subtotal(g);
      if (monto) filas.push({ label: g.concepto.nombre, monto, tipo: 'resta', nota: notaPropia });
    }
    return filas;
  });

  /** Fila de totales de la tabla de semanas del mes. */
  readonly totalSemanas = computed(() => {
    const semanas = this.detalle()?.semanas ?? [];
    const sumar = (campo: 'ingresos' | 'ganancia_bruta' | 'gastos' | 'ahorro' | 'disponible') =>
      semanas.reduce((s, x) => s + Number(x[campo]), 0);
    return {
      ingresos: sumar('ingresos'),
      ganancia: sumar('ganancia_bruta'),
      gastos: sumar('gastos'),
      ahorro: sumar('ahorro'),
      disponible: sumar('disponible'),
    };
  });

  constructor() {
    // La URL manda: cada cambio de ?vista o ?fecha carga ese periodo.
    this.route.queryParamMap
      .pipe(
        switchMap((params) => {
          const vista = params.get('vista') === 'mensual' ? 'mensual' : 'semanal';
          const fecha = params.get('fecha') || aIso(new Date());
          const cambioVista = vista !== this.vista() || this.historial().length === 0;
          this.vista.set(vista);
          this.loading.set(true);
          if (cambioVista) this.cargarHistorial();
          return this.service.obtener(vista, fecha);
        }),
        takeUntilDestroyed()
      )
      .subscribe({
        next: (d) => {
          this.aplicar(d);
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });
  }

  /** Pone en pantalla un periodo recién llegado del backend. */
  private aplicar(d: CierreDetalle, conservarBorrador = false): void {
    const previo = conservarBorrador
      ? new Map(this.borrador().map((g) => [g.concepto.id, g.lineas]))
      : null;

    this.detalle.set(d);
    this.borrador.set(
      d.grupos.map((g) => {
        const lineas: LineaEditable[] =
          previo?.get(g.concepto.id) ??
          g.lineas.map((l) => ({ descripcion: l.descripcion ?? '', monto: Number(l.monto) }));
        // Siempre al menos una casilla, para no obligar a pulsar "agregar".
        return {
          concepto: g.concepto,
          lineas: lineas.length ? lineas : [{ descripcion: '', monto: null }],
          sugerido: g.sugerido,
        };
      })
    );
    if (!conservarBorrador) {
      this.notas.set(d.notas ?? '');
      // Una sugerencia sin guardar cuenta como cambio pendiente.
      this.sucio.set(d.grupos.some((g) => g.sugerido));
    }
  }

  private cargarHistorial(): void {
    this.service.historial(this.vista()).subscribe((h) => this.historial.set(h));
  }

  // ---------- Navegación ----------
  private irA(vista: Periodicidad, fecha: string | null): void {
    this.confirmarDescarte().subscribe((ok) => {
      if (!ok) return;
      this.sucio.set(false);
      this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { vista, fecha },
      });
    });
  }

  cambiarVista(vista: Periodicidad): void {
    if (vista !== this.vista()) this.irA(vista, null);
  }

  mover(paso: -1 | 1): void {
    const d = this.detalle();
    if (!d) return;
    const inicio = aFecha(d.fecha_inicio);
    if (d.periodicidad === 'semanal') inicio.setDate(inicio.getDate() + 7 * paso);
    else inicio.setMonth(inicio.getMonth() + paso);
    this.irA(d.periodicidad, aIso(inicio));
  }

  irAHoy(): void {
    this.irA(this.vista(), null);
  }

  abrirSemana(fecha: string): void {
    this.irA('semanal', fecha);
  }

  abrirDelHistorial(fila: CierreResumen): void {
    this.irA(fila.periodicidad, fila.fecha_inicio);
  }

  private confirmarDescarte(): Observable<boolean> {
    if (!this.sucio() || !this.editable()) return of(true);
    const data: ConfirmDialogData = {
      title: 'Cambios sin guardar',
      message: `Escribiste valores en esta ${this.palabraPeriodo()} que no se han guardado. ¿Salir sin guardarlos?`,
      confirmText: 'Salir sin guardar',
      cancelText: 'Quedarme',
      danger: true,
    };
    return this.dialog.open(ConfirmDialogComponent, { data }).afterClosed();
  }

  // ---------- Edición ----------
  private editar(conceptoId: number, cambio: (lineas: LineaEditable[]) => LineaEditable[]): void {
    this.borrador.update((grupos) =>
      grupos.map((g) =>
        g.concepto.id === conceptoId ? { ...g, lineas: cambio([...g.lineas]), sugerido: false } : g
      )
    );
    this.sucio.set(true);
  }

  cambiarMonto(conceptoId: number, indice: number, valor: string): void {
    // Se aceptan puntos de miles ("250.000"): se quitan antes de convertir.
    const limpio = valor.replace(/[^\d]/g, '');
    const monto = limpio === '' ? null : Number(limpio);
    this.editar(conceptoId, (l) => {
      l[indice] = { ...l[indice], monto };
      return l;
    });
  }

  cambiarDescripcion(conceptoId: number, indice: number, valor: string): void {
    this.editar(conceptoId, (l) => {
      l[indice] = { ...l[indice], descripcion: valor };
      return l;
    });
  }

  agregarLinea(conceptoId: number): void {
    this.editar(conceptoId, (l) => [...l, { descripcion: '', monto: null }]);
  }

  quitarLinea(conceptoId: number, indice: number): void {
    this.editar(conceptoId, (l) => {
      l.splice(indice, 1);
      return l.length ? l : [{ descripcion: '', monto: null }];
    });
  }

  cambiarNotas(valor: string): void {
    this.notas.set(valor);
    this.sucio.set(true);
  }

  /** Muestra "250.000" en la casilla en vez de "250000". */
  formatoMonto(monto: number | null): string {
    return monto === null ? '' : monto.toLocaleString('es-CO');
  }

  // ---------- Acciones ----------
  private payload(): CierreGuardar {
    return {
      lineas: this.borrador().flatMap((g) =>
        g.lineas
          .filter((l) => (l.monto ?? 0) > 0)
          .map((l) => ({
            concepto_id: g.concepto.id,
            descripcion: l.descripcion.trim() || null,
            monto: l.monto as number,
          }))
      ),
      notas: this.notas().trim() || null,
    };
  }

  private trasGuardar(d: CierreDetalle, mensaje: string): void {
    this.aplicar(d);
    this.sucio.set(false);
    this.guardando.set(false);
    this.notifier.success(mensaje);
    this.cargarHistorial();
  }

  guardar(): void {
    const d = this.detalle();
    if (!d) return;
    this.guardando.set(true);
    this.service.guardar(d.periodicidad, d.fecha_inicio, this.payload()).subscribe({
      next: (nuevo) => this.trasGuardar(nuevo, 'Borrador guardado'),
      error: () => this.guardando.set(false),
    });
  }

  cerrar(): void {
    const d = this.detalle();
    const t = this.totales();
    if (!d || !t) return;
    const libre = new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      maximumFractionDigits: 0,
    }).format(t.disponible);
    const aviso = d.terminado
      ? ''
      : ` Ojo: la ${this.palabraPeriodo()} todavía no termina; las ventas que entren después no quedarán en este cierre.`;
    const data: ConfirmDialogData = {
      title: `Cerrar ${this.titulo().toLowerCase()}`,
      message:
        `El resultado queda fijo: te quedan libres ${libre}. ` +
        `Si después hay que corregir algo, se puede reabrir.${aviso}`,
      confirmText: `Cerrar ${this.palabraPeriodo()}`,
    };
    this.dialog
      .open(ConfirmDialogComponent, { data })
      .afterClosed()
      .subscribe((ok) => {
        if (!ok) return;
        this.guardando.set(true);
        this.service.cerrar(d.periodicidad, d.fecha_inicio, this.payload()).subscribe({
          next: (nuevo) =>
            this.trasGuardar(nuevo, `${this.esSemanal() ? 'Semana cerrada' : 'Mes cerrado'} ✓`),
          error: () => this.guardando.set(false),
        });
      });
  }

  reabrir(): void {
    const d = this.detalle();
    if (!d) return;
    const data: ConfirmDialogData = {
      title: `Reabrir ${this.titulo().toLowerCase()}`,
      message:
        `Vas a poder editar los valores otra vez, y las ventas se recalculan ` +
        `con lo que hay hoy en el sistema. Recuerda cerrarla de nuevo al terminar.`,
      confirmText: 'Reabrir',
    };
    this.dialog
      .open(ConfirmDialogComponent, { data })
      .afterClosed()
      .subscribe((ok) => {
        if (!ok) return;
        this.guardando.set(true);
        this.service.reabrir(d.periodicidad, d.fecha_inicio).subscribe({
          next: (nuevo) => this.trasGuardar(nuevo, 'Cierre reabierto'),
          error: () => this.guardando.set(false),
        });
      });
  }

  configurarConceptos(): void {
    this.dialog
      .open(ConceptosDialogComponent, { data: this.vista(), width: '640px' })
      .afterClosed()
      .subscribe((cambio) => {
        const d = this.detalle();
        if (!cambio || !d) return;
        // Se recarga para ver los conceptos nuevos, sin perder lo escrito.
        this.service.obtener(d.periodicidad, d.fecha_inicio).subscribe((nuevo) => {
          this.aplicar(nuevo, d.estado !== 'cerrado');
        });
      });
  }

  // ---------- Textos ----------
  textoPeriodo(periodicidad: Periodicidad, inicio: string, fin: string): string {
    const a = aFecha(inicio);
    const b = aFecha(fin);
    if (periodicidad === 'mensual') {
      const mes = MESES[a.getMonth()];
      return `${mes[0].toUpperCase()}${mes.slice(1)} ${a.getFullYear()}`;
    }
    const corto = (d: Date) => MESES[d.getMonth()].slice(0, 3);
    const desde = a.getMonth() === b.getMonth() ? `${a.getDate()}` : `${a.getDate()} ${corto(a)}`;
    return `Semana del ${desde} al ${b.getDate()} ${corto(b)} ${b.getFullYear()}`;
  }

  textoSemanaCorta(inicio: string, fin: string): string {
    const a = aFecha(inicio);
    const b = aFecha(fin);
    const corto = (d: Date) => MESES[d.getMonth()].slice(0, 3);
    return a.getMonth() === b.getMonth()
      ? `${a.getDate()}–${b.getDate()} ${corto(b)}`
      : `${a.getDate()} ${corto(a)}–${b.getDate()} ${corto(b)}`;
  }

  chipEstado(estado: EstadoCierre): string {
    return `estado estado-${estado}`;
  }

  num(valor: string): number {
    return Number(valor);
  }
}
