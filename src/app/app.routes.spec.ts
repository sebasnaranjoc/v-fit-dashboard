import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { Router, provideRouter } from '@angular/router';

import { routes } from './app.routes';
import { Rol } from './core/models';
import { MainLayoutComponent } from './layout/main-layout/main-layout.component';

/** Reportes es solo del administrador: ni en el menú ni escribiendo la URL. */
describe('acceso a Reportes según el rol', () => {
  function entrarComo(rol: Rol) {
    sessionStorage.setItem('vfit_token', 'token-de-prueba');
    sessionStorage.setItem(
      'vfit_usuario',
      JSON.stringify({ id: 1, nombre: 'Ana', email: 'a@test.com', rol, activo: true, creado_en: '' })
    );
    TestBed.configureTestingModule({
      imports: [NoopAnimationsModule],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter(routes)],
    });
  }

  const menu = () =>
    TestBed.createComponent(MainLayoutComponent).componentInstance.navItems().map((i) => i.route);

  beforeEach(() => sessionStorage.clear());
  afterEach(() => sessionStorage.clear());

  it('un empleado no lo ve en el menú y la URL lo devuelve al inicio', async () => {
    entrarComo('empleado');
    expect(menu()).not.toContain('/reportes');
    expect(menu()).toContain('/ventas');

    const router = TestBed.inject(Router);
    await router.navigateByUrl('/reportes');
    expect(router.url).toBe('/dashboard');
  });

  it('un administrador entra normalmente', async () => {
    entrarComo('admin');
    expect(menu()).toContain('/reportes');

    const router = TestBed.inject(Router);
    await router.navigateByUrl('/reportes');
    expect(router.url).toBe('/reportes');
  });
});
