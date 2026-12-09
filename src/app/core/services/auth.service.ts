import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  CambioPassword,
  Credenciales,
  Rol,
  TokenResponse,
  Usuario,
} from '../models';

/** Claves de sessionStorage. */
const CLAVE_TOKEN = 'vfit_token';
const CLAVE_USUARIO = 'vfit_usuario';

/**
 * La sesión: quién está dentro y con qué token.
 *
 * El token vive en sessionStorage, no en localStorage: al cerrar la pestaña
 * la sesión muere. En un computador de mostrador compartido entre turnos eso
 * es justo lo que se quiere.
 *
 * Se lee de forma SÍNCRONA al construir el servicio, así que cuando el guard
 * pregunta ya está resuelto y no hace falta un APP_INITIALIZER.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly baseUrl = `${environment.apiUrl}/auth`;

  private readonly _token = signal<string | null>(null);
  private readonly _usuario = signal<Usuario | null>(null);

  readonly usuario = this._usuario.asReadonly();
  readonly autenticado = computed(() => this._token() !== null);
  readonly esAdmin = computed(() => this._usuario()?.rol === 'admin');
  readonly rol = computed<Rol | null>(() => this._usuario()?.rol ?? null);

  constructor() {
    this.restaurarSesion();
  }

  /** El token para el interceptor. */
  token(): string | null {
    return this._token();
  }

  /**
   * Recupera la sesión de sessionStorage al arrancar.
   *
   * No valida el token contra el servidor: eso lo hace la primera petición
   * real, y si ya no sirve el interceptor recibe un 401 y cierra la sesión.
   * Adelantar una llamada aquí solo retrasaría la carga de la aplicación.
   */
  private restaurarSesion(): void {
    try {
      const token = sessionStorage.getItem(CLAVE_TOKEN);
      const usuario = sessionStorage.getItem(CLAVE_USUARIO);
      if (token && usuario) {
        this._token.set(token);
        this._usuario.set(JSON.parse(usuario) as Usuario);
      }
    } catch {
      // sessionStorage bloqueado o con basura: se arranca sin sesión.
      this.limpiar();
    }
  }

  login(credenciales: Credenciales): Observable<TokenResponse> {
    // El backend espera un formulario con 'username' y 'password', no JSON:
    // es el estándar OAuth2 que usa FastAPI. Aquí 'username' es el correo.
    const cuerpo = new URLSearchParams();
    cuerpo.set('username', credenciales.email);
    cuerpo.set('password', credenciales.password);

    return this.http
      .post<TokenResponse>(`${this.baseUrl}/login`, cuerpo.toString(), {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      })
      .pipe(tap((respuesta) => this.guardarSesion(respuesta)));
  }

  private guardarSesion(respuesta: TokenResponse): void {
    this._token.set(respuesta.access_token);
    this._usuario.set(respuesta.usuario);
    try {
      sessionStorage.setItem(CLAVE_TOKEN, respuesta.access_token);
      sessionStorage.setItem(CLAVE_USUARIO, JSON.stringify(respuesta.usuario));
    } catch {
      // Sin almacenamiento la sesión funciona igual, solo que no sobrevive
      // a recargar la página. No es motivo para impedir entrar.
    }
  }

  private limpiar(): void {
    this._token.set(null);
    this._usuario.set(null);
    try {
      sessionStorage.removeItem(CLAVE_TOKEN);
      sessionStorage.removeItem(CLAVE_USUARIO);
    } catch {
      /* nada que hacer */
    }
  }

  /**
   * Cierra la sesión y vuelve al login.
   *
   * 'volverA' guarda la página en la que estaba para regresar tras entrar de
   * nuevo: si a alguien se le caduca la sesión a media pantalla, retoma donde
   * lo dejó en vez de aterrizar siempre en el dashboard.
   */
  logout(volverA?: string): void {
    this.limpiar();
    this.router.navigate(['/login'], {
      queryParams: volverA ? { volverA } : undefined,
    });
  }

  /** Refresca los datos del usuario (por si le cambiaron el rol o el nombre). */
  recargarUsuario(): Observable<Usuario> {
    return this.http
      .get<Usuario>(`${this.baseUrl}/yo`)
      .pipe(tap((usuario) => this.actualizarUsuario(usuario)));
  }

  cambiarPassword(data: CambioPassword): Observable<Usuario> {
    return this.http
      .post<Usuario>(`${this.baseUrl}/cambiar-password`, data)
      .pipe(tap((usuario) => this.actualizarUsuario(usuario)));
  }

  private actualizarUsuario(usuario: Usuario): void {
    this._usuario.set(usuario);
    try {
      sessionStorage.setItem(CLAVE_USUARIO, JSON.stringify(usuario));
    } catch {
      /* nada que hacer */
    }
  }
}
