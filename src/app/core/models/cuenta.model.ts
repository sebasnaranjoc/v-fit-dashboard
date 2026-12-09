/**
 * Formas que devuelven los endpoints de /cuentas (cierre semanal y mensual).
 *
 * Igual que en reportes, los importes llegan como string (Decimal en el
 * backend); se convierten con Number() donde se necesitan como número.
 *
 * Cómo se lee un cierre:
 *   Ventas − costo de la mercancía = ganancia en ventas
 *   − gastos (arriendo, sueldo, extras...) = utilidad
 *   − ahorros (se aparta, no se gasta)     = disponible
 */

export type Periodicidad = 'semanal' | 'mensual';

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

export interface SemanaDelMes {
  fecha_inicio: string;
  fecha_fin: string;
  estado: EstadoCierre;
  ingresos: string;
  ganancia_bruta: string;
  gastos: string;
  ahorro: string;
  /** Lo que quedó libre en esa semana. */
  disponible: string;
}

export interface GastoSemanalDelMes {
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
   * semana al domingo de la última: el mes es la suma de sus semanas.
   */
  ventas_desde: string;
  ventas_hasta: string;
  ventas: VentasPeriodo;
  /** Cerrado, pero las ventas en vivo ya no coinciden con la foto del cierre. */
  ventas_cambiaron: boolean;
  grupos: GrupoGasto[];
  /** Solo en el mensual. */
  semanas: SemanaDelMes[];
  gastos_semanales: GastoSemanalDelMes[];
  totales: TotalesCierre;
  /** Por qué no se puede cerrar todavía (null = se puede). */
  bloqueo_cierre: string | null;
  /** Por qué no se puede reabrir (null = se puede). */
  bloqueo_reapertura: string | null;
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
