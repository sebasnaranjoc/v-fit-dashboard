import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

/**
 * Pega el token en cada petición y reacciona a la sesión caducada.
 *
 * Va ANTES que errorInterceptor en app.config.ts: así añade la cabecera antes
 * de que la petición salga, y en la respuesta es el primero en ver un 401.
 *
 * El 401 puede llegar por tres motivos (token caducado, manipulado o usuario
 * desactivado) y los tres se resuelven igual: fuera la sesión y al login.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const token = auth.token();

  const peticion = token
    ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : req;

  return next(peticion).pipe(
    catchError((error: HttpErrorResponse) => {
      // Un 401 en el propio login NO es sesión caducada: es que la contraseña
      // está mal. Ahí no hay nada que cerrar ni a dónde redirigir.
      const esLogin = req.url.includes('/auth/login');

      if (error.status === 401 && !esLogin && auth.autenticado()) {
        auth.logout(router.url);
      }
      return throwError(() => error);
    })
  );
};
