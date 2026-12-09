import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { NotificationService } from '../services/notification.service';

/**
 * Exige sesión iniciada.
 *
 * Se pone en la ruta padre de app.routes.ts, así protege el layout entero de
 * una vez en lugar de repetirse en cada pantalla.
 *
 * Ojo: esto es comodidad, no seguridad. Quien salte el guard se encuentra un
 * 401 en cada petición, porque quien decide de verdad es el backend.
 */
export const authGuard: CanActivateFn = (_ruta, estado) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (auth.autenticado()) return true;

  // Se recuerda a dónde iba para volver ahí después de entrar.
  return router.createUrlTree(['/login'], {
    queryParams: { volverA: estado.url },
  });
};

/** Exige, además, rol de administrador. */
export const adminGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const notifier = inject(NotificationService);

  if (!auth.autenticado()) {
    return router.createUrlTree(['/login']);
  }
  if (auth.esAdmin()) return true;

  notifier.error('Esa sección es solo para administradores.');
  return router.createUrlTree(['/dashboard']);
};
