/**
 * Sesión y usuarios.
 *
 * Dos roles:
 *  - admin    : todo, incluida la gestión de usuarios
 *  - empleado : mostrador. Registra ventas y maneja inventario, pero solo ve
 *               las ventas del día y no ve costos ni ganancias.
 *
 * El rol que llega aquí sirve para pintar el menú. Las decisiones de permiso
 * las toma el backend: ocultar un botón no es seguridad.
 */

export type Rol = 'admin' | 'empleado';

export const ROL_META: Record<Rol, { label: string; icon: string }> = {
  admin: { label: 'Administrador', icon: 'shield_person' },
  empleado: { label: 'Empleado', icon: 'badge' },
};

export interface Usuario {
  id: number;
  nombre: string;
  /** Hace de nombre de usuario para entrar. */
  email: string;
  rol: Rol;
  activo: boolean;
  creado_en: string;
}

export interface Credenciales {
  email: string;
  password: string;
}

/** Lo que devuelve POST /auth/login. */
export interface TokenResponse {
  access_token: string;
  token_type: string;
  usuario: Usuario;
}

export interface UsuarioCreate {
  nombre: string;
  email: string;
  rol: Rol;
  activo?: boolean;
  password: string;
}

export interface UsuarioUpdate {
  nombre?: string;
  email?: string;
  rol?: Rol;
  activo?: boolean;
}

export interface CambioPassword {
  password_actual: string;
  password_nueva: string;
}
