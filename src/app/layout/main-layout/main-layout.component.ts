import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BreakpointObserver } from '@angular/cdk/layout';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatListModule } from '@angular/material/list';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';
import { MatDialog } from '@angular/material/dialog';

import { ROL_META } from '../../core/models';
import { AuthService } from '../../core/services/auth.service';
import {
  ConfirmDialogComponent,
  ConfirmDialogData,
} from '../../shared/confirm-dialog/confirm-dialog.component';

interface NavItem {
  label: string;
  icon: string;
  route: string;
  /** Si es true, solo lo ve un administrador. */
  soloAdmin?: boolean;
}

/** Por debajo de este ancho el menú lateral se superpone en vez de empujar. */
const PANTALLA_ANGOSTA = '(max-width: 959.98px)';

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatToolbarModule,
    MatSidenavModule,
    MatListModule,
    MatIconModule,
    MatButtonModule,
    MatMenuModule,
  ],
  templateUrl: './main-layout.component.html',
  styleUrl: './main-layout.component.scss',
})
export class MainLayoutComponent {
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);

  private readonly breakpoints = inject(BreakpointObserver);

  /**
   * Pantalla angosta (teléfono o tablet en vertical): el menú no cabe al lado
   * del contenido, así que pasa a abrirse por encima y arranca cerrado.
   */
  readonly esAngosta = signal(false);
  readonly opened = signal(true);

  constructor() {
    this.breakpoints
      .observe(PANTALLA_ANGOSTA)
      .pipe(takeUntilDestroyed())
      .subscribe(({ matches }) => {
        this.esAngosta.set(matches);
        // Al cruzar el corte se vuelve al estado natural de cada tamaño:
        // cerrado en angosto, abierto en ancho.
        this.opened.set(!matches);
      });
  }

  /** El usuario de la sesión. El guard garantiza que exista aquí dentro. */
  readonly usuario = this.auth.usuario;
  readonly esAdmin = this.auth.esAdmin;

  readonly rolLabel = computed(() => {
    const rol = this.usuario()?.rol;
    return rol ? ROL_META[rol].label : '';
  });

  /** "Diego Andrés" -> "DA", para el avatar del toolbar. */
  readonly iniciales = computed(() => {
    const nombre = this.usuario()?.nombre ?? '';
    return (
      nombre
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0].toUpperCase())
        .join('') || '?'
    );
  });

  private readonly todosLosItems: NavItem[] = [
    { label: 'Dashboard', icon: 'dashboard', route: '/dashboard' },
    { label: 'Ventas', icon: 'point_of_sale', route: '/ventas' },
    { label: 'Clientes', icon: 'group', route: '/clientes' },
    { label: 'Categorías', icon: 'category', route: '/categorias' },
    { label: 'Productos', icon: 'inventory_2', route: '/productos' },
    { label: 'Proveedores', icon: 'local_shipping', route: '/proveedores', soloAdmin: true },
    { label: 'Métodos de pago', icon: 'payments', route: '/metodos-pago', soloAdmin: true },
    { label: 'Reportes', icon: 'query_stats', route: '/reportes', soloAdmin: true },
    { label: 'Cuentas', icon: 'account_balance_wallet', route: '/cuentas', soloAdmin: true },
    { label: 'Usuarios', icon: 'manage_accounts', route: '/usuarios', soloAdmin: true },
  ];

  /**
   * El menú que corresponde al rol.
   *
   * Esconder una opción es comodidad, no seguridad: quien escriba la URL a
   * mano se topa con el adminGuard, y aunque lo saltara, el backend responde
   * 403. Aquí solo se evita enseñar puertas que no se pueden abrir.
   */
  readonly navItems = computed(() =>
    this.todosLosItems.filter((item) => !item.soloAdmin || this.esAdmin())
  );

  toggle(): void {
    this.opened.update((v) => !v);
  }

  /** En pantalla angosta el menú tapa el contenido: al elegir, se quita. */
  alNavegar(): void {
    if (this.esAngosta()) this.opened.set(false);
  }

  cerrarSesion(): void {
    const data: ConfirmDialogData = {
      title: 'Cerrar sesión',
      message: '¿Seguro que quieres salir de V-Fit?',
      confirmText: 'Cerrar sesión',
      cancelText: 'Seguir aquí',
    };
    this.dialog
      .open(ConfirmDialogComponent, { data })
      .afterClosed()
      .subscribe((ok) => {
        if (ok) this.auth.logout();
      });
  }
}
