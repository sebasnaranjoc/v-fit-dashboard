/**
 * Formas que devuelven los endpoints de /reportes.
 *
 * Estos números YA vienen sumados por PostgreSQL (GROUP BY). El navegador
 * solo los pinta: no recorre ventas ni acumula nada.
 *
 * Los importes llegan como string porque el backend usa Decimal; conviértelos
 * con Number() justo donde los necesites como número.
 */

import { EstadoVenta } from './venta.model';

/** Una fila de un desglose: por método de pago, categoría o producto. */
export interface FilaAgrupada {
  id: number | null;
  nombre: string;
  n_ventas: number;
  unidades: number;
  ingresos: string;
  /** null para un EMPLEADO: no ve ganancias. */
  ganancia: string | null;
}

/** Solo para administradores: a un EMPLEADO el backend le responde 403. */
export interface ResumenReporte {
  ingresos: string;
  costos: string;
  ganancia: string;
  /** Porcentaje ya calculado: ganancia / ingresos * 100. */
  margen: number;
  n_ventas: number;
  unidades: number;
  ticket_promedio: string;
  por_metodo: FilaAgrupada[];
  por_categoria: FilaAgrupada[];
  top_productos: FilaAgrupada[];
}

/** Filtros de la pantalla de Reportes, tal como viajan en el query string. */
export interface FiltrosReporte {
  desde?: string | null;
  hasta?: string | null;
  metodo_pago_id?: number[];
  cliente_id?: number | null;
}

export interface PuntoDia {
  /** 'yyyy-mm-dd' */
  fecha: string;
  monto: string;
}

export interface ProductoStockBajo {
  id: number;
  nombre: string;
  stock: number;
}

export interface VentaReciente {
  id: number;
  fecha: string;
  total: string;
  estado: EstadoVenta;
  /** null = venta sin cliente. */
  cliente_nombre: string | null;
}

export interface ResumenDashboard {
  ingresos: string;
  /** null para un EMPLEADO. */
  ganancia: string | null;
  n_ventas: number;
  n_clientes: number;
  ventas_por_dia: PuntoDia[];
  top_productos: FilaAgrupada[];
  stock_bajo: ProductoStockBajo[];
  ultimas_ventas: VentaReciente[];
}
