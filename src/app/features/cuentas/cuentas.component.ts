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
  AccionCierre,
  CierreDetalle,
  CierreGuardar,
  CierreResumen,
  ConceptoGasto,
  ESTADO_CIERRE_META,
  EstadoCierre,
  ParteDelCierre,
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

/** Cómo se dice cada cosa según el cierre que se esté viendo. */
interface TextosVista {
  /** 'día', 'semana', 'mes'. */
  nombre: string;
  articulo: 'el' | 'la';
  /** 'este día', 'esta semana', 'este mes'. */
  este: string;
  pestana: string;
  /** La pestaña en una palabra, para el teléfono. */
  pestanaCorta: string;
  icono: string;
  anterior: string;
  siguiente: string;
  /** La etiqueta del periodo que contiene el día de hoy. */
  actual: string;
  irActual: string;
  conceptos: string;
  gastos: string;
  /** De dónde se copian los valores sugeridos. */
  sugeridos: string;
  resumen: string;
  cerrado: string;
  anteriores: string;
  columna: string;
}

const TEXTOS: Record<Periodicidad, TextosVista> = {
  diario: {
    nombre: 'día', articulo: 'el', este: 'este día', pestana: 'Cierre diario', pestanaCorta: 'Diario',
    icono: 'today', anterior: 'Día anterior', siguiente: 'Día siguiente', actual: 'Hoy', irActual: 'Ir a hoy',
    conceptos: 'diarios', gastos: 'Gastos del día', sugeridos: 'del último día guardado',
    resumen: 'del día', cerrado: 'Día cerrado', anteriores: 'Días anteriores', columna: 'Día',
  },
  semanal: {
    nombre: 'semana', articulo: 'la', este: 'esta semana', pestana: 'Cierre semanal', pestanaCorta: 'Semanal',
    icono: 'date_range',
    anterior: 'Semana anterior', siguiente: 'Semana siguiente', actual: 'Esta semana', irActual: 'Ir a esta semana',
    conceptos: 'semanales', gastos: 'Gastos de la semana', sugeridos: 'de la semana anterior',
    resumen: 'de la semana', cerrado: 'Semana cerrada', anteriores: 'Semanas anteriores', columna: 'Semana',
  },
  mensual: {
    nombre: 'mes', articulo: 'el', este: 'este mes', pestana: 'Cierre mensual', pestanaCorta: 'Mensual',
    icono: 'calendar_month',
    anterior: 'Mes anterior', siguiente: 'Mes siguiente', actual: 'Este mes', irActual: 'Ir a este mes',
    conceptos: 'mensuales', gastos: 'Pagos mensuales', sugeridos: 'del mes anterior',
    resumen: 'del mes', cerrado: 'Mes cerrado', anteriores: 'Meses anteriores', columna: 'Mes',
  },
};

/** De qué está hecho cada cierre: la semana de días y el mes de semanas. */
const PARTE: Partial<Record<Periodicidad, Periodicidad>> = { semanal: 'diario', mensual: 'semanal' };

const VISTAS: Periodicidad[] = ['diario', 'semanal', 'mensual'];

/** Cuántas filas trae el historial: dos semanas de días, o doce semanas o meses. */
const FILAS_HISTORIAL: Record<Periodicidad, number> = { diario: 14, semanal: 12, mensual: 12 };

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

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
 * Lo escrito en una casilla de monto -> pesos enteros (null si está vacía).
 *
 * Formato colombiano: el punto separa miles y la coma, decimales. Las casillas
 * son en pesos, así que los centavos se redondean:
 *   "250.000" -> 250000     "89.900,50" -> 89901     "$ 1.200" -> 1200
 *
 * Antes se borraba todo lo que no fuera dígito, coma incluida, y pegar
 * "89.900,50" guardaba 8.990.050: cien veces el valor.
 *
 * El punto NO se toma nunca como decimal ("250.5" es 2505). No se puede
 * adivinar: la casilla se reescribe con puntos de miles mientras se teclea, y
 * al borrar el último dígito de "2.500" queda "2.50", que tiene que seguir
 * siendo 250 y no 2,50.
 */
export function aPesos(valor: string): number | null {
  const coma = valor.indexOf(',');
  const enteros = (coma === -1 ? valor : valor.slice(0, coma)).replace(/\D/g, '');
  const decimales = coma === -1 ? '' : valor.slice(coma + 1).replace(/\D/g, '');
  if (enteros === '' && decimales === '') return null;
  return Math.round(Number(`${enteros || '0'}.${decimales || '0'}`));
}

/**
 * Pantalla de Cuentas: el cierre de cada día, de cada semana y de cada mes.
 *
 * Los tres son la misma hoja, y cada uno suma al de abajo: lo que se carga en
 * un día cuenta en su semana, y lo de la semana, en su mes.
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

  readonly cerrado = computed(() => this.detalle()?.estado === 'cerrado');
  /** Abierto y, además, ya empezó: a un periodo futuro no se le cargan valores. */
  readonly editable = computed(() => !this.cerrado() && !this.detalle()?.bloqueo_edicion);

  readonly textoAccion: Record<AccionCierre, string> = {
    guardado: 'Guardó el borrador',
    cerrado: 'Cerró',
    reabierto: 'Reabrió',
  };
  readonly vistas = VISTAS;
  readonly textos = TEXTOS;
  readonly esDiario = computed(() => this.vista() === 'diario');
  readonly esSemanal = computed(() => this.vista() === 'semanal');
  readonly esMensual = computed(() => this.vista() === 'mensual');
  /** Los textos del cierre que se está viendo. */
  readonly tx = computed(() => TEXTOS[this.vista()]);

  /** Las filas de adentro: las semanas del mes o los días de la semana. */
  readonly partes = computed<ParteDelCierre[]>(() => {
    const d = this.detalle();
    if (!d) return [];
    return d.periodicidad === 'mensual' ? d.semanas : d.dias;
  });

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
    // También cuenta lo de adentro: en la semana, lo cargado en sus días; en
    // el mes, lo de sus semanas y lo de los días de esas semanas.
    for (const s of [...d.gastos_diarios, ...d.gastos_semanales]) {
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

    // Lo que viene de adentro lleva su etiqueta ("días", "semanas") y, cuando
    // lo hay, lo propio también ("semanal", "mensual"): así no se confunden
    // los "Gastos extra" de un día con los de la semana.
    const deAdentro = [
      ...d.gastos_diarios.map((g) => ({ ...g, nota: 'días' })),
      ...d.gastos_semanales.map((g) => ({ ...g, nota: 'semanas' })),
    ];
    const notaPropia =
      d.periodicidad === 'mensual' || deAdentro.length ? d.periodicidad : undefined;
    const filas: RenglonResumen[] = [
      {
        label: `${d.periodicidad === 'mensual' ? 'Ventas de las semanas' : 'Ventas'} (${d.ventas.n_ventas})`,
        monto: t.ventas,
        tipo: 'suma',
      },
      { label: 'Costo de la mercancía', monto: t.costo, tipo: 'resta' },
      { label: 'Ganancia en ventas', monto: t.ganancia, tipo: 'total' },
    ];
    for (const s of deAdentro.filter((x) => !x.es_ahorro)) {
      filas.push({ label: s.nombre, monto: Number(s.monto), tipo: 'resta', nota: s.nota });
    }
    for (const g of this.borrador().filter((x) => !x.concepto.es_ahorro)) {
      const monto = this.subtotal(g);
      if (monto) filas.push({ label: g.concepto.nombre, monto, tipo: 'resta', nota: notaPropia });
    }
    filas.push({ label: 'Utilidad', monto: t.utilidad, tipo: 'total' });
    for (const s of deAdentro.filter((x) => x.es_ahorro)) {
      filas.push({ label: s.nombre, monto: Number(s.monto), tipo: 'resta', nota: s.nota });
    }
    for (const g of this.borrador().filter((x) => x.concepto.es_ahorro)) {
      const monto = this.subtotal(g);
      if (monto) filas.push({ label: g.concepto.nombre, monto, tipo: 'resta', nota: notaPropia });
    }
    return filas;
  });

  /** Fila de totales de la tabla de semanas del mes (o de días de la semana). */
  readonly totalPartes = computed(() => {
    const partes = this.partes();
    const sumar = (campo: 'ingresos' | 'ganancia_bruta' | 'gastos' | 'ahorro' | 'disponible') =>
      partes.reduce((s, x) => s + Number(x[campo]), 0);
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
          const pedida = params.get('vista') as Periodicidad;
          const vista: Periodicidad = VISTAS.includes(pedida) ? pedida : 'semanal';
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
    const vista = this.vista();
    this.service.historial(vista, FILAS_HISTORIAL[vista]).subscribe((h) => this.historial.set(h));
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
    if (d.periodicidad === 'diario') inicio.setDate(inicio.getDate() + paso);
    else if (d.periodicidad === 'semanal') inicio.setDate(inicio.getDate() + 7 * paso);
    else inicio.setMonth(inicio.getMonth() + paso);
    this.irA(d.periodicidad, aIso(inicio));
  }

  irAHoy(): void {
    this.irA(this.vista(), null);
  }

  /** Abre una fila de adentro: una semana del mes o un día de la semana. */
  abrirParte(fecha: string): void {
    const parte = PARTE[this.vista()];
    if (parte) this.irA(parte, fecha);
  }

  abrirDelHistorial(fila: CierreResumen): void {
    this.irA(fila.periodicidad, fila.fecha_inicio);
  }

  private confirmarDescarte(): Observable<boolean> {
    if (!this.sucio() || !this.editable()) return of(true);
    const data: ConfirmDialogData = {
      title: 'Cambios sin guardar',
      message: `Escribiste valores en ${this.tx().este} que no se han guardado. ¿Salir sin guardarlos?`,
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
    const monto = aPesos(valor);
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
      : ` Ojo: ${this.tx().articulo} ${this.tx().nombre} todavía no termina; las ventas que entren después no quedarán en este cierre.`;
    const data: ConfirmDialogData = {
      title: `Cerrar ${this.titulo().toLowerCase()}`,
      message:
        `El resultado queda fijo: te quedan libres ${libre}. ` +
        `Si después hay que corregir algo, se puede reabrir.${aviso}`,
      confirmText: `Cerrar ${this.tx().nombre}`,
    };
    this.dialog
      .open(ConfirmDialogComponent, { data })
      .afterClosed()
      .subscribe((ok) => {
        if (!ok) return;
        this.guardando.set(true);
        this.service.cerrar(d.periodicidad, d.fecha_inicio, this.payload()).subscribe({
          next: (nuevo) =>
            this.trasGuardar(nuevo, `${TEXTOS[d.periodicidad].cerrado} ✓`),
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
        `con lo que hay hoy en el sistema. Recuerda volver a cerrar al terminar.`,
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
    if (periodicidad === 'diario') {
      const dia = DIAS[a.getDay()];
      return `${dia[0].toUpperCase()}${dia.slice(1)} ${a.getDate()} de ${MESES[a.getMonth()]} de ${a.getFullYear()}`;
    }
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

  /** 'lun 7 dic'. */
  textoDiaCorto(iso: string): string {
    const d = aFecha(iso);
    return `${DIAS[d.getDay()].slice(0, 3)} ${d.getDate()} ${MESES[d.getMonth()].slice(0, 3)}`;
  }

  /** Cómo se nombra un periodo en una fila de tabla. */
  textoFila(periodicidad: Periodicidad, inicio: string, fin: string): string {
    if (periodicidad === 'diario') return this.textoDiaCorto(inicio);
    if (periodicidad === 'semanal') return this.textoSemanaCorta(inicio, fin);
    return this.textoPeriodo('mensual', inicio, fin);
  }

  chipEstado(estado: EstadoCierre): string {
    return `estado estado-${estado}`;
  }

  num(valor: string): number {
    return Number(valor);
  }
}
