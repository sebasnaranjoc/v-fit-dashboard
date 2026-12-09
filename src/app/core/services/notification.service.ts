import { Injectable, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly snackBar = inject(MatSnackBar);

  success(message: string): void {
    this.snackBar.open(message, 'Cerrar', {
      duration: 3000,
      panelClass: ['snack-success'],
      horizontalPosition: 'end',
      verticalPosition: 'top',
    });
  }

  /**
   * Aviso de éxito con un botón que hace algo.
   *
   * Se usa al registrar una venta para ofrecer la factura en el momento,
   * sin obligar a ir a buscarla al listado.
   */
  successConAccion(message: string, accion: string, alPulsar: () => void): void {
    this.snackBar
      .open(message, accion, {
        duration: 8000,
        panelClass: ['snack-success'],
        horizontalPosition: 'end',
        verticalPosition: 'top',
      })
      .onAction()
      .subscribe(alPulsar);
  }

  error(message: string): void {
    this.snackBar.open(message, 'Cerrar', {
      duration: 5000,
      panelClass: ['snack-error'],
      horizontalPosition: 'end',
      verticalPosition: 'top',
    });
  }
}
