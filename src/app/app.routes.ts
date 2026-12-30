import { Routes } from '@angular/router';
import { MainLayoutComponent } from './layout/main-layout/main-layout.component';
import { adminGuard, authGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    // El login va FUERA del layout (no hay menú antes de saber quién eres) y
    // antes del comodín '**', que si no lo absorbería en un bucle.
    path: 'login',
    title: 'Entrar · V-Fit',
    loadComponent: () =>
      import('./features/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: '',
    component: MainLayoutComponent,
    // Un solo guard en el padre protege todas las pantallas de dentro.
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        title: 'Dashboard · V-Fit',
        loadComponent: () =>
          import('./features/dashboard/dashboard.component').then(
            (m) => m.DashboardComponent
          ),
      },
      {
        path: 'categorias',
        title: 'Categorías · V-Fit',
        loadComponent: () =>
          import('./features/categorias/categoria-list.component').then(
            (m) => m.CategoriaListComponent
          ),
      },
      {
        path: 'clientes',
        title: 'Clientes · V-Fit',
        loadComponent: () =>
          import('./features/clientes/cliente-list.component').then(
            (m) => m.ClienteListComponent
          ),
      },
      {
        path: 'productos',
        title: 'Productos · V-Fit',
        loadComponent: () =>
          import('./features/productos/producto-list.component').then(
            (m) => m.ProductoListComponent
          ),
      },
      {
        path: 'reportes',
        title: 'Reportes · V-Fit',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/reportes/reportes.component').then(
            (m) => m.ReportesComponent
          ),
      },
      {
        path: 'ventas',
        title: 'Ventas · V-Fit',
        loadComponent: () =>
          import('./features/ventas/venta-list.component').then(
            (m) => m.VentaListComponent
          ),
      },
      {
        path: 'ventas/:id',
        title: 'Detalle de venta · V-Fit',
        loadComponent: () =>
          import('./features/ventas/venta-detail.component').then(
            (m) => m.VentaDetailComponent
          ),
      },
      // Las rutas viejas /compras seguían en marcadores y enlaces guardados.
      { path: 'compras', redirectTo: 'ventas', pathMatch: 'full' },
      { path: 'compras/:id', redirectTo: 'ventas/:id' },
      {
        path: 'usuarios',
        title: 'Usuarios · V-Fit',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/usuarios/usuario-list.component').then(
            (m) => m.UsuarioListComponent
          ),
      },
      {
        path: 'proveedores',
        title: 'Proveedores · V-Fit',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/proveedores/proveedor-list.component').then(
            (m) => m.ProveedorListComponent
          ),
      },
      {
        path: 'cuentas',
        title: 'Cuentas · V-Fit',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/cuentas/cuentas.component').then(
            (m) => m.CuentasComponent
          ),
      },
      {
        path: 'metodos-pago',
        title: 'Métodos de pago · V-Fit',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/metodos-pago/metodo-pago-list.component').then(
            (m) => m.MetodoPagoListComponent
          ),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
