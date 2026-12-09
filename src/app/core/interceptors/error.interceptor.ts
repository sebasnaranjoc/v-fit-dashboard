import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { NotificationService } from '../services/notification.service';

/**
 * Traduce los errores HTTP (incluidos los 422 de validación de FastAPI)
 * a mensajes legibles y los muestra en un snackbar.
 */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const notifier = inject(NotificationService);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      // Los 401 los gestiona authInterceptor (cierra sesión y va al login).
      // Sin esta excepción saldrían dos avisos por el mismo error, y además
      // al arrancar sin sesión se vería un "Sesión no válida" antes incluso
      // del formulario de login. El 401 del propio login sí se muestra: ahí
      // el mensaje es "Correo o contraseña incorrectos" y hace falta leerlo.
      const esLogin = req.url.includes('/auth/login');
      if (error.status === 401 && !esLogin) {
        return throwError(() => error);
      }
      notifier.error(buildMessage(error));
      return throwError(() => error);
    })
  );
};

function buildMessage(error: HttpErrorResponse): string {
  if (error.status === 0) {
    return 'No se pudo conectar con el servidor. ¿Está el backend en línea?';
  }

  const detail = error.error?.detail;

  // 422: FastAPI devuelve un arreglo de errores de validación.
  if (Array.isArray(detail)) {
    return detail
      .map((d) => {
        const campo = Array.isArray(d.loc) ? d.loc.slice(1).join('.') : '';
        return campo ? `${campo}: ${d.msg}` : d.msg;
      })
      .join(' · ');
  }

  if (typeof detail === 'string') {
    return detail;
  }

  return `Error ${error.status}: ${error.statusText || 'inesperado'}`;
}
