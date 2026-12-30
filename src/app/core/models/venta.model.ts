/**
 * Una VENTA es lo que se le vende a un cliente: descuenta stock y genera
 * ingresos. (Hasta la migración 03 esto se llamaba "compra", lo que confundía:
 * una compra sería a un proveedor y sumaría inventario en vez de restarlo.)
 */

export interface DetalleVenta {
  id: number;
  producto_id: number;
  cantidad: number;
  /** Precio de venta de la línea (Decimal como string). */
  precio_unitario: string;
  /**
   * Costo de la línea al momento de la venta (para ganancias).
   * Llega en null para un EMPLEADO.
   */
  costo_unitario: string | null;
}

/** Cómo se muestra una venta que se registró sin cliente. */
export const SIN_CLIENTE = 'Sin cliente';

/** Los cinco estados por los que puede pasar una venta. */
export const ESTADOS_VENTA = [
  'pendiente',
  'pagado',
  'enviado',
  'entregado',
  'cancelado',
] as const;

export type EstadoVenta = (typeof ESTADOS_VENTA)[number];

/** Etiqueta e icono de cada estado, para pintarlos igual en toda la app. */
export const ESTADO_META: Record<EstadoVenta, { label: string; icon: string }> = {
  pendiente: { label: 'Pendiente', icon: 'schedule' },
  pagado: { label: 'Pagado', icon: 'paid' },
  enviado: { label: 'Enviado', icon: 'local_shipping' },
  entregado: { label: 'Entregado', icon: 'task_alt' },
  cancelado: { label: 'Cancelado', icon: 'cancel' },
};

/**
 * Una forma de pago usada en la venta, con su monto.
 *
 * Desde la migración 04 una venta puede pagarse con varias: por ejemplo
 * $60.000 en efectivo y $40.000 por Nequi. Los montos SIEMPRE suman el total.
 */
export interface PagoVenta {
  id: number;
  metodo_pago_id: number;
  /** Decimal como string. */
  monto: string;
}

export interface Venta {
  id: number;
  fecha: string;
  /** Lo que pagó el cliente: YA tiene el descuento restado. */
  total: string;
  /** Total a precios de lista, antes del descuento (total + descuento). */
  subtotal: string;
  /** Descuento en pesos; "0.00" si no hubo (migración 08). */
  descuento: string;
  /** Solo si el descuento se pidió como porcentaje, para mostrar "10%". */
  descuento_porcentaje: string | null;
  descuento_motivo: string | null;
  estado: EstadoVenta;
  /** null = venta sin cliente. */
  cliente_id: number | null;
  detalles: DetalleVenta[];
  pagos: PagoVenta[];
}

export interface DetalleVentaCreate {
  producto_id: number;
  cantidad: number;
}

export interface PagoVentaCreate {
  metodo_pago_id: number;
  monto: number;
}

export type TipoDescuento = 'porcentaje' | 'valor';

/**
 * Descuento al registrar la venta: un porcentaje del subtotal o un valor fijo
 * en pesos. El backend calcula el monto (redondeado a centavos igual que aquí).
 */
export interface DescuentoCreate {
  tipo: TipoDescuento;
  valor: number;
  motivo?: string | null;
}

export interface VentaCreate {
  /** Opcional: null registra la venta sin cliente. */
  cliente_id: number | null;
  detalles: DetalleVentaCreate[];
  /**
   * Formas de pago. El backend rechaza la venta con un 400 si los montos no
   * suman exactamente el total calculado a partir de los productos, o si se
   * repite un método.
   */
  pagos: PagoVentaCreate[];
  /** Opcional. Los pagos deben sumar el total YA con el descuento. */
  descuento?: DescuentoCreate;
}

/** Resumen que devuelve el backend al importar el Excel de registro. */
export interface ImportacionResultado {
  filas: number;
  ventas_creadas: number;
  clientes_creados: number;
  productos_creados: number;
  metodos_creados: number;
  /** Filas que traían columna COSTO y se pudo usar. */
  costos_aplicados: number;
  /** Filas importadas con costo 0: su ganancia sale inflada al 100%. */
  sin_costo: number;
  errores: string[];
}

/** Respuesta de POST /ventas/{id}/factura/enviar. */
export interface EnvioFacturaResultado {
  enviado: boolean;
  destinatario: string;
  numero_factura: string;
  mensaje: string;
}
