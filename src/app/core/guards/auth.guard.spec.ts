import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { provideRouter } from '@angular/router';

import { adminGuard, authGuard } from './auth.guard';
import { AuthService } from '../services/auth.service';
import { NotificationService } from '../services/notification.service';
import { Usuario } from '../models';

/**
 * Los guards son la primera línea de la interfaz, no de la seguridad (de eso
 * se encarga el backend). Lo que se comprueba aquí es que no dejen pasar sin
 * sesión y que recuerden a dónde iba el usuario.
 */
describe('guards de autenticación', () => {
  const ADMIN: Usuario = {
    id: 1, nombre: 'Dueño', email: 'admin@vfit.co',
    rol: 'admin', activo: true, creado_en: '',
  };
  const EMPLEADO: Usuario = { ...ADMIN, id: 2, rol: 'empleado', email: 'e@vfit.co' };

  let avisos: string[];

  function configurar() {
    avisos = [];
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        // Con /login y /dashboard declaradas, las navegaciones reales del
        // logout resuelven y no ensucian la salida con NG04002.
        provideRouter([
          { path: 'login', children: [] },
          { path: 'dashboard', children: [] },
        ]),
        {
          provide: NotificationService,
          useValue: { error: (m: string) => avisos.push(m), success: () => {} },
        },
      ],
    });
  }

  /** Mete una sesión en sessionStorage antes de crear el servicio. */
  function conSesion(usuario: Usuario) {
    sessionStorage.setItem('vfit_token', 'token-de-prueba');
    sessionStorage.setItem('vfit_usuario', JSON.stringify(usuario));
  }

  const estado = (url: string) => ({ url }) as RouterStateSnapshot;
  const correr = (guard: typeof authGuard, url = '/ventas') =>
    TestBed.runInInjectionContext(() => guard({} as never, estado(url)));

  beforeEach(() => sessionStorage.clear());
  afterEach(() => sessionStorage.clear());

  describe('authGuard', () => {
    it('deja pasar con sesión iniciada', () => {
      conSesion(EMPLEADO);
      configurar();
      expect(correr(authGuard)).toBe(true);
    });

    it('sin sesión redirige al login recordando a dónde iba', () => {
      configurar();
      const resultado = correr(authGuard, '/ventas/42');
      expect(resultado instanceof UrlTree).toBe(true);
      const url = TestBed.inject(Router).serializeUrl(resultado as UrlTree);
      expect(url).toContain('/login');
      expect(url).toContain('volverA=%2Fventas%2F42');
    });
  });

  describe('adminGuard', () => {
    it('deja pasar a un administrador', () => {
      conSesion(ADMIN);
      configurar();
      expect(correr(adminGuard)).toBe(true);
    });

    it('a un empleado lo devuelve al dashboard y le explica por qué', () => {
      conSesion(EMPLEADO);
      configurar();
      const resultado = correr(adminGuard, '/usuarios');
      expect(resultado instanceof UrlTree).toBe(true);
      expect(TestBed.inject(Router).serializeUrl(resultado as UrlTree)).toContain('/dashboard');
      expect(avisos.length).toBe(1);
    });

    it('sin sesión manda al login, no al dashboard', () => {
      configurar();
      const resultado = correr(adminGuard, '/usuarios');
      expect(TestBed.inject(Router).serializeUrl(resultado as UrlTree)).toContain('/login');
    });
  });

  describe('AuthService', () => {
    it('restaura la sesión de sessionStorage al arrancar', () => {
      conSesion(ADMIN);
      configurar();
      const auth = TestBed.inject(AuthService);
      expect(auth.autenticado()).toBe(true);
      expect(auth.esAdmin()).toBe(true);
      expect(auth.usuario()?.email).toBe('admin@vfit.co');
    });

    it('arranca sin sesión si el almacenamiento tiene basura', () => {
      sessionStorage.setItem('vfit_token', 'x');
      sessionStorage.setItem('vfit_usuario', 'esto-no-es-json');
      configurar();
      expect(TestBed.inject(AuthService).autenticado()).toBe(false);
    });

    it('esAdmin es falso para un empleado', () => {
      conSesion(EMPLEADO);
      configurar();
      expect(TestBed.inject(AuthService).esAdmin()).toBe(false);
    });

    it('logout borra el token del almacenamiento', () => {
      conSesion(ADMIN);
      configurar();
      const auth = TestBed.inject(AuthService);
      auth.logout();
      expect(auth.autenticado()).toBe(false);
      expect(sessionStorage.getItem('vfit_token')).toBeNull();
    });
  });
});
