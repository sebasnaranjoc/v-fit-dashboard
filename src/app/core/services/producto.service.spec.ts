import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Producto } from '../models';
import { ProductoService } from './producto.service';

describe('ProductoService.listarTodos', () => {
  let service: ProductoService;
  let http: HttpTestingController;

  const lote = (desde: number, cuantos: number) =>
    Array.from({ length: cuantos }, (_, i) => ({ id: desde + i }) as Producto);
  const responder = (skip: number, productos: Producto[]) =>
    http
      .expectOne((r) => r.url.endsWith('/productos') && r.params.get('skip') === String(skip))
      .flush(productos);

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ProductoService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('con pocos productos hace una sola petición', () => {
    let total = -1;
    service.listarTodos().subscribe((p) => (total = p.length));
    responder(0, lote(1, 3));
    expect(total).toBe(3);
  });

  it('pide más páginas hasta traerlos todos', () => {
    let ids: number[] = [];
    service.listarTodos().subscribe((p) => (ids = p.map((x) => x.id)));
    responder(0, lote(1, 500));
    responder(500, lote(501, 500));
    responder(1000, lote(1001, 20));
    expect(ids.length).toBe(1020);
    expect(new Set(ids).size).toBe(1020);
  });
});
