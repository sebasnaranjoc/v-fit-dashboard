import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';

import { AuthService } from '../../core/services/auth.service';

/**
 * Pantalla de acceso.
 *
 * Es la única ruta fuera del layout: no tiene menú ni barra superior, porque
 * todavía no se sabe quién está entrando.
 */
@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
  ],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly ruta = inject(ActivatedRoute);

  readonly entrando = signal(false);
  readonly verPassword = signal(false);

  /**
   * Mensaje de error propio.
   *
   * El interceptor de errores no muestra snackbar en los 401 de sesión, así
   * que el fallo de credenciales se pinta aquí, junto al formulario, que es
   * donde el usuario está mirando.
   */
  readonly error = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  entrar(): void {
    if (this.form.invalid || this.entrando()) {
      this.form.markAllAsTouched();
      return;
    }

    this.entrando.set(true);
    this.error.set(null);

    this.auth.login(this.form.getRawValue()).subscribe({
      next: () => {
        // Si llegó aquí redirigido desde otra pantalla, vuelve a ella.
        const volverA = this.ruta.snapshot.queryParamMap.get('volverA');
        this.router.navigateByUrl(volverA && volverA !== '/login' ? volverA : '/dashboard');
      },
      error: (respuesta) => {
        this.entrando.set(false);
        this.error.set(
          respuesta?.error?.detail ??
            (respuesta?.status === 0
              ? 'No se pudo conectar con el servidor. ¿Está el backend en línea?'
              : 'No se pudo iniciar sesión. Inténtalo de nuevo.')
        );
      },
    });
  }
}
