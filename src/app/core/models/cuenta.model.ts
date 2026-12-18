/**
 * Formas que devuelven los endpoints de /cuentas (cierre diario, semanal y
 * mensual). Cada uno suma al de abajo: el día en su semana, la semana en su mes.
 *
 * Igual que en reportes, los importes llegan como string (Decimal en el
 * backend); se convierten con Number() donde se necesitan como número.
 *
 * Cómo se lee un cierre:
 *   Ventas − costo de la mercancía = ganancia en ventas
 *   − gastos (arriendo, sueldo, extras...) = utilidad
 *   − ahorros (se aparta, no se gasta)     = disponible
 */

export type Periodicidad = 'diario' | 'semanal' | 'mensual';

/** sin_registrar: aún no se ha guardado nada de ese periodo. */
export type EstadoCierre = 'sin_registrar' | 'abierto' | 'cerrado';

export const ESTADO_CIERRE_META: Record<EstadoCierre, { label: string; icon: string }> = {
  sin_registrar: { label: 'Sin registrar', icon: 'radio_button_unchecked' },
  abierto: { label: 'Abierto', icon: 'edit_note' },
  cerrado: { label: 'Cerrado', icon: 'lock' },
};

export interface ConceptoGasto {
  id: number;
  nombre: string;
  periodicidad: Periodicidad;
  /** El ahorro no se resta como gasto: se muestra como plata apartada. */
  es_ahorro: boolean;
  /** Al abrir un periodo nuevo se sugiere el valor del anterior. */
  recurrente: boolean;
  orden: number;
  activo: boolean;
}

export type ConceptoGastoCreate = Omit<ConceptoGasto, 'id'>;
export type ConceptoGastoUpdate = Partial<Omit<ConceptoGasto, 'id' | 'periodicidad'>>;

export interface LineaGasto {
  id: number | null;
  descripcion: string | null;
  monto: string;
}

export interface GrupoGasto {
  concepto: ConceptoGasto;
  lineas: LineaGasto[];
  subtotal: string;
  /** Las líneas son una sugerencia del periodo anterior, aún sin guardar. */
  sugerido: boolean;
}

export interface VentasPeriodo {
  n_ventas: number;
  ingresos: string;
  costo: string;
  ganancia_bruta: string;
  /** Líneas vendidas con costo 0: su ganancia sale inflada. */
  lineas_sin_costo: number;
}

export interface TotalesCierre {
  gastos: string;
  utilidad: string;
  ahorro: string;
  disponible: string;
}

/** Un periodo dentro del que lo contiene: una semana del mes o un día de la semana. */
export interface ParteDelCierre {
  fecha_inicio: string;
  fecha_fin: string;
  estado: EstadoCierre;
  n_ventas: number;
  ingresos: string;
  ganancia_bruta: string;
  /** Lo propio y lo de adentro: los de una semana incluyen los de sus días. */
  gastos: string;
  ahorro: string;
  /** Lo que quedó libre en esa semana o ese día. */
  disponible: string;
  /** Cerrado, pero sus ventas ya no coinciden con las del cierre. */
  ventas_cambiaron: boolean;
}

export type AccionCierre = 'guardado' | 'cerrado' | 'reabierto';

/** Un movimiento del cierre: quién hizo qué, cuándo y cómo quedó. */
export interface CierreEvento {
  accion: AccionCierre;
  fecha: string;
  /** null en los cierres anteriores al registro de movimientos. */
  usuario_nombre: string | null;
  ventas_total: string | null;
  gastos: string | null;
  ahorro: string | null;
  /** En 'reabierto' es lo que decía el cierre justo antes de reabrirlo. */
  disponible: string | null;
}

/** Lo que sumaron las partes de un cierre en uno de sus conceptos. */
export interface GastoDePartes {
  concepto_id: number;
  nombre: string;
  es_ahorro: boolean;
  monto: string;
}

export interface CierreDetalle {
  id: number | null;
  periodicidad: Periodicidad;
  fecha_inicio: string;
  fecha_fin: string;
  estado: EstadoCierre;
  notas: string | null;
  cerrado_en: string | null;
  es_actual: boolean;
  terminado: boolean;
  /**
   * De qué días salen las ventas. En el mes van del lunes de su primera
   * semana al domingo de la última: el mes es la suma de sus semanas, y la
   * semana, la de sus días.
   */
  ventas_desde: string;
  ventas_hasta: string;
  ventas: VentasPeriodo;
  /** Cerrado, pero las ventas en vivo ya no coinciden con la foto del cierre. */
  ventas_cambiaron: boolean;
  grupos: GrupoGasto[];
  /** Solo en el mensual: sus semanas, y lo que sumaron por concepto semanal. */
  semanas: ParteDelCierre[];
  gastos_semanales: GastoDePartes[];
  /** Solo en el semanal: sus 7 días. */
  dias: ParteDelCierre[];
  /** En el semanal y el mensual: lo cargado día por día, por concepto diario. */
  gastos_diarios: GastoDePartes[];
  totales: TotalesCierre;
  /** Por qué no se puede cerrar todavía (null = se puede). */
  bloqueo_cierre: string | null;
  /** Por qué no se puede reabrir (null = se puede). */
  bloqueo_reapertura: string | null;
  /**
   * Por qué un periodo abierto no acepta valores (null = se puede): todavía
   * no empieza, o es un día de una semana que ya se cerró.
   */
  bloqueo_edicion: string | null;
  /** Los últimos movimientos, del más reciente al más viejo. */
  eventos: CierreEvento[];
}

export interface LineaGastoIn {
  concepto_id: number;
  descripcion: string | null;
  monto: number;
}

export interface CierreGuardar {
  lineas: LineaGastoIn[];
  notas: string | null;
}

export interface CierreResumen {
  id: number;
  periodicidad: Periodicidad;
  fecha_inicio: string;
  fecha_fin: string;
  estado: EstadoCierre;
  ingresos: string;
  ganancia_bruta: string;
  gastos: string;
  ahorro: string;
  disponible: string;
}
