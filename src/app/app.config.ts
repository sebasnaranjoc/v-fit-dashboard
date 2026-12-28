import {
  ApplicationConfig,
  DEFAULT_CURRENCY_CODE,
  LOCALE_ID,
} from '@angular/core';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { registerLocaleData } from '@angular/common';
import localeEsCO from '@angular/common/locales/es-CO';
import { MAT_DIALOG_DEFAULT_OPTIONS, MatDialogConfig } from '@angular/material/dialog';
import { MatPaginatorIntl } from '@angular/material/paginator';

import { routes } from './app.routes';
import { authInterceptor } from './core/interceptors/auth.interceptor';
import { errorInterceptor } from './core/interceptors/error.interceptor';

registerLocaleData(localeEsCO);

/** Textos del paginador en español (Material los trae en inglés). */
function paginadorEnEspanol(): MatPaginatorIntl {
  const intl = new MatPaginatorIntl();
  intl.itemsPerPageLabel = 'Filas por página';
  intl.nextPageLabel = 'Página siguiente';
  intl.previousPageLabel = 'Página anterior';
  intl.firstPageLabel = 'Primera página';
  intl.lastPageLabel = 'Última página';
  intl.getRangeLabel = (pagina, tamano, total) => {
    if (total === 0 || tamano === 0) return `0 de ${total}`;
    const inicio = pagina * tamano;
    const fin = Math.min(inicio + tamano, total);
    return `${inicio + 1} – ${fin} de ${total}`;
  };
  return intl;
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideAnimationsAsync(),
    // El orden importa: authInterceptor primero, para añadir el token antes
    // de que salga la petición y ser el primero en ver un 401 al volver.
    provideHttpClient(withInterceptors([authInterceptor, errorInterceptor])),
    provideRouter(routes, withComponentInputBinding()),
    // Locale colombiano: miles con '.', decimales con ','
    { provide: LOCALE_ID, useValue: 'es-CO' },
    // Moneda por defecto para el pipe currency
    { provide: DEFAULT_CURRENCY_CODE, useValue: 'COP' },
    { provide: MatPaginatorIntl, useFactory: paginadorEnEspanol },
    // Material limita los diálogos al 80% del ancho de la pantalla: en un
    // teléfono eso son 300 px y los formularios no caben. Se deja solo un
    // margen de 12 px por lado; en pantallas grandes no cambia nada, porque
    // cada diálogo sigue midiendo lo que mide su contenido.
    {
      provide: MAT_DIALOG_DEFAULT_OPTIONS,
      useValue: { ...new MatDialogConfig(), maxWidth: 'calc(100vw - 24px)' },
    },
  ],
};
