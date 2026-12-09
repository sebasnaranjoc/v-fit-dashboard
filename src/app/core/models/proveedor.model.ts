/**
 * Proveedor: una entrada del directorio.
 *
 * Es información suelta, a propósito. No está enlazada con productos ni con
 * nada más: sirve para tener a mano el teléfono, el correo y las condiciones
 * de cada proveedor. Solo el nombre es obligatorio; de un proveedor a veces
 * solo tienes el WhatsApp y de otro hasta el NIT.
 */
export interface Proveedor {
  id: number;
  nombre: string;
  nit?: string | null;
  /** Persona con la que hablas. */
  contacto?: string | null;
  telefono?: string | null;
  email?: string | null;
  direccion?: string | null;
  ciudad?: string | null;
  /** "Entrega los martes", "descuento desde 10 uds"... */
  notas?: string | null;
  /** Archivado sin borrar: deja de salir en el listado principal. */
  activo: boolean;
  creado_en: string;
}

export interface ProveedorCreate {
  nombre: string;
  nit?: string | null;
  contacto?: string | null;
  telefono?: string | null;
  email?: string | null;
  direccion?: string | null;
  ciudad?: string | null;
  notas?: string | null;
  activo?: boolean;
}

export type ProveedorUpdate = Partial<ProveedorCreate>;
