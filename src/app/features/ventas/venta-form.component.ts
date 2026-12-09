import { Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import {
  FormArray,
  FormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import {
  Cliente,
  ClienteCreate,
  MetodoPago,
  Producto,
  TipoDescuento,
  VentaCreate,
} from '../../core/models';
import { ClienteService } from '../../core/services/cliente.service';
import { NotificationService } from '../../core/services/notification.service';
import { ClienteFormComponent } from '../clientes/cliente-form.component';
import { SelectSearchComponent } from '../../shared/select-search/select-search.component';

export interface VentaFormData {
  clientes: Cliente[];
  productos: Producto[];
  metodosPago: MetodoPago[];
}

@Component({
  selector: 'app-venta-form',
  standalone: true,
  imports: [
    CurrencyPipe,
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatIconModule,
    MatTooltipModule,
    SelectSearchComponent,
  ],
  templateUrl: './venta-form.component.html',
  styleUrl: './venta-form.component.scss',
})
export class VentaFormComponent {
  private readonly fb = inject(FormBuilder);
  private readonly dialogRef = inject(MatDialogRef<VentaFormComponent>);
  private readonly dialog = inject(MatDialog);
  private readonly clienteService = inject(ClienteService);
  private readonly notifier = inject(NotificationService);
  readonly data = inject<VentaFormData>(MAT_DIALOG_DATA);

  /**
   * Clientes del selector. Arranca con los que llegan del listado y crece si
   * se registra uno nuevo desde aquí mismo.
   */
  readonly clientes = signal<Cliente[]>([...this.data.clientes]);

  /** Evita registrar dos veces el mismo cliente por doble clic. */
  readonly creandoCliente = signal(false);

  /** Solo productos activos con stock son seleccionables. */
  readonly productosDisponibles = this.data.productos.filter(
    (p) => p.activo && p.stock > 0
  );

  /** Solo métodos de pago activos. */
  readonly metodosDisponibles = this.data.metodosPago.filter((m) => m.activo);

  private readonly precioMap = new Map(
    this.data.productos.map((p) => [p.id, Number(p.precio_venta)])
  );

  readonly form = this.fb.nonNullable.group({
    cliente_id: [null as number | null, [Validators.required]],
    detalles: this.fb.array([this.crearLinea()]),
    pagos: this.fb.array([this.crearPago()]),
    descuento: this.fb.nonNullable.group({
      tipo: ['porcentaje' as TipoDescuento],
      valor: [null as number | null],
      motivo: [''],
    }),
  });

  /** La sección de descuento está abierta. Cerrada, no cuenta nada. */
  readonly conDescuento = signal(false);

  /** Señal que refleja los cambios del form para recalcular los totales. */
  private readonly formValue = signal(this.form.getRawValue());

  /**
   * Validez del formulario, como SEÑAL.
   *
   * `form.valid` es una propiedad normal, no una señal: leerla dentro de un
   * computed() no crea ninguna dependencia, así que el cálculo no se volvería
   * a evaluar al cambiar el formulario. La reflejamos aquí a mano.
   */
  private readonly formularioValido = signal(this.form.valid);

  /** Suma de los productos a precio de lista: no se escribe a mano. */
  readonly subtotal = computed(() =>
    this.formValue().detalles.reduce((acc, d) => {
      const precio = d.producto_id ? this.precioMap.get(d.producto_id) ?? 0 : 0;
      return acc + precio * (d.cantidad ?? 0);
    }, 0)
  );

  readonly esPorcentaje = computed(() => this.formValue().descuento.tipo === 'porcentaje');

  /** Lo escrito en el campo del descuento (0 si está vacío o la sección cerrada). */
  readonly valorDescuento = computed(() => {
    const abierto = this.conDescuento();
    const valor = Number(this.formValue().descuento.valor) || 0;
    return abierto && valor > 0 ? valor : 0;
  });

  /**
   * Descuento en pesos. Un porcentaje se redondea a centavos igual que en el
   * backend (mitad hacia arriba), para que el total cuadre con el que guarda.
   */
  readonly montoDescuento = computed(() => {
    const subtotal = this.subtotal();
    const valor = this.valorDescuento();
    const porcentaje = this.esPorcentaje();
    return porcentaje ? Math.round(subtotal * valor) / 100 : valor;
  });

  /** Qué está mal en el descuento, o null si está bien (o no hay). */
  readonly errorDescuento = computed(() => {
    const valor = this.valorDescuento();
    const subtotal = this.subtotal();
    const monto = this.montoDescuento();
    const porcentaje = this.esPorcentaje();
    if (valor === 0) return null;
    if (porcentaje && valor >= 100) return 'El porcentaje debe ser menor al 100%';
    if (subtotal > 0 && monto >= subtotal) {
      return 'El descuento no puede ser igual o mayor al subtotal';
    }
    return null;
  });

  /** Total de la venta: lo que paga el cliente, ya con el descuento. */
  readonly total = computed(() => {
    const subtotal = this.subtotal();
    const descuento = this.montoDescuento();
    return Math.max(0, Number((subtotal - descuento).toFixed(2)));
  });

  /** Suma de las formas de pago registradas. */
  readonly totalPagado = computed(() =>
    this.formValue().pagos.reduce((acc, p) => acc + (Number(p.monto) || 0), 0)
  );

  /** Lo que falta (positivo) o sobra (negativo) por repartir entre los pagos. */
  readonly diferencia = computed(() => this.total() - this.totalPagado());

  /** Los montos cuadran exactamente con el total. */
  readonly pagosCuadran = computed(() => {
    // Las señales se leen SIEMPRE, antes de combinarlas: si se dejaran dentro
    // de un && , un valor falso cortaría la evaluación y el computed se
    // quedaría sin registrar esa dependencia.
    const total = this.total();
    const diferencia = this.diferencia();
    return total > 0 && Math.abs(diferencia) < 0.005;
  });

  /** Un mismo método no se puede usar dos veces en la misma venta. */
  readonly metodosRepetidos = computed(() => {
    const usados = this.formValue()
      .pagos.map((p) => p.metodo_pago_id)
      .filter((id): id is number => id != null);
    return new Set(usados).size !== usados.length;
  });

  readonly puedeGuardar = computed(() => {
    const valido = this.formularioValido();
    const cuadran = this.pagosCuadran();
    const repetidos = this.metodosRepetidos();
    const descuentoMal = this.errorDescuento() !== null;
    return valido && cuadran && !repetidos && !descuentoMal;
  });

  constructor() {
    this.form.valueChanges.subscribe(() => {
      this.sincronizar();
      this.autocompletarPagoUnico();
    });
  }

  /**
   * Copia el estado del formulario a las señales.
   *
   * Hay que llamarla tras CUALQUIER cambio, incluidos los que se hacen con
   * `emitEvent: false` (que no disparan valueChanges).
   */
  private sincronizar(): void {
    this.formValue.set(this.form.getRawValue());
    this.formularioValido.set(this.form.valid);
  }

  // ------------------------------ Cliente ------------------------------

  /**
   * Registra un cliente sin salir de la venta: abre el formulario de cliente
   * encima, lo guarda y lo deja seleccionado.
   */
  nuevoCliente(): void {
    this.dialog
      .open(ClienteFormComponent, { data: null })
      .afterClosed()
      .subscribe((result: ClienteCreate | undefined) => {
        if (!result) return;
        this.creandoCliente.set(true);
        this.clienteService.crear(result).subscribe({
          next: (cliente) => {
            this.clientes.update((lista) => [...lista, cliente]);
            this.form.controls.cliente_id.setValue(cliente.id);
            this.creandoCliente.set(false);
            this.notifier.success('Cliente creado');
          },
          error: () => this.creandoCliente.set(false),
        });
      });
  }

  // ----------------------------- Descuento -----------------------------

  activarDescuento(): void {
    this.conDescuento.set(true);
  }

  /** Cierra la sección y borra lo escrito: la venta queda sin descuento. */
  quitarDescuento(): void {
    this.conDescuento.set(false);
    // El reset dispara valueChanges, que recalcula el total y el pago único.
    this.form.controls.descuento.reset();
  }

  // ----------------------------- Productos -----------------------------

  get detalles(): FormArray {
    return this.form.get('detalles') as FormArray;
  }

  private crearLinea() {
    return this.fb.nonNullable.group({
      producto_id: [null as number | null, [Validators.required]],
      cantidad: [1, [Validators.required, Validators.min(1)]],
    });
  }

  agregarLinea(): void {
    this.detalles.push(this.crearLinea());
  }

  quitarLinea(index: number): void {
    if (this.detalles.length > 1) {
      this.detalles.removeAt(index);
    }
  }

  precioProducto(id: number | null): number {
    return id ? this.precioMap.get(id) ?? 0 : 0;
  }

  // ---------------------------- Formas de pago -------------------------

  get pagos(): FormArray {
    return this.form.get('pagos') as FormArray;
  }

  private crearPago(monto: number | null = null) {
    return this.fb.nonNullable.group({
      metodo_pago_id: [null as number | null, [Validators.required]],
      monto: [monto, [Validators.required, Validators.min(0.01)]],
    });
  }

  /**
   * Último monto que escribimos nosotros en la línea única de pago.
   *
   * Sirve para distinguir "este valor lo puso el autocompletado" de "lo
   * escribió el usuario". Sin esto, el autocompletado pisaba lo tecleado en
   * cada pulsación y era imposible escribir un monto parcial.
   */
  private montoAutocompletado: number | null = null;

  /**
   * Mientras haya UNA sola forma de pago, su monto sigue al total.
   *
   * Es el caso normal (se paga todo con un método) y así no hay que teclear
   * la cifra. Dos excepciones, para no estorbar:
   *  - Si el usuario cambió el monto a mano, se respeta: quizá va a dividir
   *    el pago escribiendo primero la parte en efectivo.
   *  - Con dos o más líneas no tocamos nada: los reparte el usuario.
   * Si vacía el campo, volvemos a hacernos cargo y lo rellenamos.
   */
  private autocompletarPagoUnico(): void {
    if (this.pagos.length !== 1) {
      this.montoAutocompletado = null;
      return;
    }

    const control = this.pagos.at(0).get('monto');
    if (!control) return;

    const actual = control.value === null || control.value === '' ? null : Number(control.value);
    const esNuestro = actual === null || actual === this.montoAutocompletado;
    if (!esNuestro) return;

    const nuevo = this.total() || null;
    if (actual !== nuevo) {
      control.setValue(nuevo, { emitEvent: false });
      this.montoAutocompletado = nuevo;
      this.sincronizar();
    }
  }

  /**
   * Agrega una forma de pago con lo que falte por cubrir.
   *
   * Ejemplo: venta de $100.000 con $60.000 en efectivo -> el nuevo pago
   * aparece con $40.000 ya puestos, que es lo que uno quiere el 90% de las veces.
   */
  agregarPago(): void {
    const restante = this.diferencia();
    this.pagos.push(this.crearPago(restante > 0 ? Number(restante.toFixed(2)) : null));
  }

  quitarPago(index: number): void {
    if (this.pagos.length > 1) {
      this.pagos.removeAt(index);
    }
  }

  /**
   * Métodos que puede elegir ESTA línea: los activos menos los ya usados en
   * las otras (el actual sí se mantiene, para que no desaparezca su selección).
   */
  metodosPara(index: number): MetodoPago[] {
    const usados = new Set(
      this.formValue()
        .pagos.filter((_, i) => i !== index)
        .map((p) => p.metodo_pago_id)
        .filter((id): id is number => id != null)
    );
    return this.metodosDisponibles.filter((m) => !usados.has(m.id));
  }

  /** Reparte lo que falta en la línea indicada. */
  completarPago(index: number): void {
    const control = this.pagos.at(index).get('monto');
    if (!control) return;
    const objetivo = (Number(control.value) || 0) + this.diferencia();
    control.setValue(objetivo > 0 ? Number(objetivo.toFixed(2)) : null);
  }

  // -------------------------------- Envío ------------------------------

  submit(): void {
    if (!this.puedeGuardar()) return;
    const v = this.form.getRawValue();
    const payload: VentaCreate = {
      cliente_id: v.cliente_id as number,
      detalles: v.detalles.map((d) => ({
        producto_id: d.producto_id as number,
        cantidad: d.cantidad,
      })),
      pagos: v.pagos.map((p) => ({
        metodo_pago_id: p.metodo_pago_id as number,
        monto: Number(p.monto),
      })),
    };
    if (this.valorDescuento() > 0) {
      payload.descuento = {
        tipo: v.descuento.tipo,
        valor: this.valorDescuento(),
        motivo: v.descuento.motivo.trim() || null,
      };
    }
    this.dialogRef.close(payload);
  }
}
