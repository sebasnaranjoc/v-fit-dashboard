import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { MatSelectHarness } from '@angular/material/select/testing';
import { provideHttpClient } from '@angular/common/http';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

import { VentaFormComponent, VentaFormData } from './venta-form.component';
import { Cliente, MetodoPago, Producto } from '../../core/models';

/**
 * Estas pruebas cubren el bug que dejaba el botón "Registrar venta"
 * deshabilitado aunque el formulario estuviera bien lleno.
 *
 * La causa era de señales: `puedeGuardar` leía `form.valid` (que NO es una
 * señal) antes que las señales, el && cortaba la evaluación y el computed
 * quedaba sin dependencias, cacheando `false` para siempre.
 */
describe('VentaFormComponent', () => {
  const clientes: Cliente[] = [
    { id: 1, nombre: 'Ana', email: 'ana@test.com', telefono: null, creado_en: '' },
  ];

  const productos: Producto[] = [
    {
      id: 10, nombre: 'Proteína', descripcion: null,
      precio_compra: '45000', precio_venta: '60000',
      stock: 8, activo: true, categoria_id: 1, creado_en: '',
    },
    {
      id: 11, nombre: 'Creatina', descripcion: null,
      precio_compra: '30000', precio_venta: '70000',
      stock: 5, activo: true, categoria_id: 1, creado_en: '',
    },
  ];

  const metodosPago: MetodoPago[] = [
    { id: 1, nombre: 'Efectivo', activo: true },
    { id: 2, nombre: 'Nequi', activo: true },
  ];

  let fixture: ComponentFixture<VentaFormComponent>;
  let componente: VentaFormComponent;
  let cerrado: unknown;

  beforeEach(async () => {
    cerrado = undefined;
    const data: VentaFormData = { clientes, productos, metodosPago };

    await TestBed.configureTestingModule({
      imports: [VentaFormComponent, NoopAnimationsModule],
      providers: [
        provideHttpClient(),
        { provide: MAT_DIALOG_DATA, useValue: data },
        {
          provide: MatDialogRef,
          useValue: { close: (r: unknown) => (cerrado = r) },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(VentaFormComponent);
    componente = fixture.componentInstance;
  });

  it('arranca deshabilitado: falta todo por llenar', () => {
    expect(componente.puedeGuardar()).toBe(false);
    expect(componente.total()).toBe(0);
  });

  it('se habilita al llenar el formulario con un solo método de pago', () => {
    componente.form.controls.cliente_id.setValue(1);
    componente.detalles.at(0).patchValue({ producto_id: 10, cantidad: 2 });

    // El monto se autocompleta con el total: no hay que teclearlo.
    expect(componente.total()).toBe(120000);
    expect(componente.pagos.at(0).get('monto')!.value).toBe(120000);

    // Todavía falta elegir el método.
    expect(componente.puedeGuardar()).toBe(false);

    componente.pagos.at(0).patchValue({ metodo_pago_id: 1 });

    expect(componente.pagosCuadran()).toBe(true);
    expect(componente.puedeGuardar()).toBe(true);
  });

  it('el cliente es opcional: sin él se guarda con null', () => {
    componente.detalles.at(0).patchValue({ producto_id: 10, cantidad: 1 });
    componente.pagos.at(0).patchValue({ metodo_pago_id: 1 });

    expect(componente.puedeGuardar()).toBe(true);
    componente.submit();

    expect(cerrado).toEqual({
      cliente_id: null,
      detalles: [{ producto_id: 10, cantidad: 1 }],
      pagos: [{ metodo_pago_id: 1, monto: 60000 }],
    });
  });

  it('"Sin cliente" quita el cliente ya elegido', async () => {
    const select = await TestbedHarnessEnvironment.loader(fixture).getHarness(
      MatSelectHarness.with({ ancestor: '.cliente-field' })
    );

    await select.open();
    expect((await select.getOptions({ text: 'Sin cliente' })).length).toBe(0);
    await select.clickOptions({ text: /Ana/ });
    expect(componente.form.controls.cliente_id.value).toBe(1);

    await select.open();
    await select.clickOptions({ text: 'Sin cliente' });
    expect(componente.form.controls.cliente_id.value).toBeNull();

    await select.open();
    expect((await select.getOptions({ text: 'Sin cliente' })).length).toBe(0);
  });

  it('se habilita con el pago dividido entre dos métodos', () => {
    componente.form.controls.cliente_id.setValue(1);
    componente.detalles.at(0).patchValue({ producto_id: 10, cantidad: 2 });
    componente.pagos.at(0).patchValue({ metodo_pago_id: 1, monto: 70000 });

    // Repartido a medias: falta la otra parte, así que aún no se puede guardar.
    expect(componente.diferencia()).toBe(50000);
    expect(componente.puedeGuardar()).toBe(false);

    // El botón "Dividir el pago" precarga lo que falta.
    componente.agregarPago();
    expect(componente.pagos.at(1).get('monto')!.value).toBe(50000);

    componente.pagos.at(1).patchValue({ metodo_pago_id: 2 });

    expect(componente.totalPagado()).toBe(120000);
    expect(componente.puedeGuardar()).toBe(true);
  });

  it('no se habilita si los montos no suman el total', () => {
    componente.form.controls.cliente_id.setValue(1);
    componente.detalles.at(0).patchValue({ producto_id: 10, cantidad: 2 });
    componente.pagos.at(0).patchValue({ metodo_pago_id: 1, monto: 70000 });
    componente.agregarPago();
    componente.pagos.at(1).patchValue({ metodo_pago_id: 2, monto: 10000 });

    expect(componente.totalPagado()).toBe(80000);
    expect(componente.diferencia()).toBe(40000);
    expect(componente.puedeGuardar()).toBe(false);
  });

  it('no se habilita si se repite el método de pago', () => {
    componente.form.controls.cliente_id.setValue(1);
    componente.detalles.at(0).patchValue({ producto_id: 10, cantidad: 2 });
    componente.pagos.at(0).patchValue({ metodo_pago_id: 1, monto: 60000 });
    componente.agregarPago();
    componente.pagos.at(1).patchValue({ metodo_pago_id: 1, monto: 60000 });

    expect(componente.pagosCuadran()).toBe(true);
    expect(componente.metodosRepetidos()).toBe(true);
    expect(componente.puedeGuardar()).toBe(false);
  });

  it('vuelve a deshabilitarse si se cambia el total después de cuadrar', () => {
    componente.form.controls.cliente_id.setValue(1);
    componente.detalles.at(0).patchValue({ producto_id: 10, cantidad: 1 });
    componente.pagos.at(0).patchValue({ metodo_pago_id: 1 });
    expect(componente.puedeGuardar()).toBe(true);

    // Con dos formas de pago los montos ya no se autocompletan: al subir la
    // cantidad, el cuadre se rompe y el botón se tiene que apagar.
    componente.agregarPago();
    componente.pagos.at(1).patchValue({ metodo_pago_id: 2, monto: 0.01 });
    componente.pagos.at(0).patchValue({ monto: 59999.99 });
    expect(componente.puedeGuardar()).toBe(true);

    componente.detalles.at(0).patchValue({ cantidad: 3 });
    expect(componente.total()).toBe(180000);
    expect(componente.puedeGuardar()).toBe(false);
  });

  it('envía el payload con las formas de pago', () => {
    componente.form.controls.cliente_id.setValue(1);
    componente.detalles.at(0).patchValue({ producto_id: 10, cantidad: 2 });
    componente.pagos.at(0).patchValue({ metodo_pago_id: 1, monto: 72000 });
    componente.agregarPago();
    componente.pagos.at(1).patchValue({ metodo_pago_id: 2 });

    expect(componente.puedeGuardar()).toBe(true);
    componente.submit();

    expect(cerrado).toEqual({
      cliente_id: 1,
      detalles: [{ producto_id: 10, cantidad: 2 }],
      pagos: [
        { metodo_pago_id: 1, monto: 72000 },
        { metodo_pago_id: 2, monto: 48000 },
      ],
    });
  });

  describe('descuento', () => {
    function llenarVenta(): void {
      componente.form.controls.cliente_id.setValue(1);
      componente.detalles.at(0).patchValue({ producto_id: 10, cantidad: 2 });
      componente.pagos.at(0).patchValue({ metodo_pago_id: 1 });
    }

    it('un porcentaje baja el total y el pago único lo sigue', () => {
      llenarVenta();
      componente.activarDescuento();
      componente.form.controls.descuento.patchValue({ tipo: 'porcentaje', valor: 10 });

      expect(componente.subtotal()).toBe(120000);
      expect(componente.montoDescuento()).toBe(12000);
      expect(componente.total()).toBe(108000);
      expect(componente.pagos.at(0).get('monto')!.value).toBe(108000);
      expect(componente.puedeGuardar()).toBe(true);
    });

    it('un valor fijo se resta tal cual', () => {
      llenarVenta();
      componente.activarDescuento();
      componente.form.controls.descuento.patchValue({ tipo: 'valor', valor: 5000 });

      expect(componente.total()).toBe(115000);
      expect(componente.puedeGuardar()).toBe(true);
    });

    it('no deja guardar un descuento igual o mayor al subtotal', () => {
      llenarVenta();
      componente.activarDescuento();
      componente.form.controls.descuento.patchValue({ tipo: 'valor', valor: 120000 });
      expect(componente.errorDescuento()).not.toBeNull();
      expect(componente.puedeGuardar()).toBe(false);

      componente.form.controls.descuento.patchValue({ tipo: 'porcentaje', valor: 100 });
      expect(componente.errorDescuento()).toContain('100%');
      expect(componente.puedeGuardar()).toBe(false);
    });

    it('al quitarlo el total vuelve al subtotal', () => {
      llenarVenta();
      componente.activarDescuento();
      componente.form.controls.descuento.patchValue({ tipo: 'porcentaje', valor: 10 });
      componente.quitarDescuento();

      expect(componente.total()).toBe(120000);
      expect(componente.pagos.at(0).get('monto')!.value).toBe(120000);
    });

    it('envía el descuento en el payload', () => {
      llenarVenta();
      componente.activarDescuento();
      componente.form.controls.descuento.patchValue({
        tipo: 'porcentaje',
        valor: 10,
        motivo: '  Cliente frecuente ',
      });
      componente.submit();

      expect(cerrado).toEqual({
        cliente_id: 1,
        detalles: [{ producto_id: 10, cantidad: 2 }],
        pagos: [{ metodo_pago_id: 1, monto: 108000 }],
        descuento: { tipo: 'porcentaje', valor: 10, motivo: 'Cliente frecuente' },
      });
    });
  });

  it('oculta los métodos ya usados en las otras líneas', () => {
    componente.pagos.at(0).patchValue({ metodo_pago_id: 1 });
    componente.agregarPago();

    expect(componente.metodosPara(1).map((m) => m.id)).toEqual([2]);
    expect(componente.metodosPara(0).map((m) => m.id)).toEqual([1, 2]);
  });
});
