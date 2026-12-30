import { Directive, ElementRef, HostListener, inject } from '@angular/core';
import { NgControl } from '@angular/forms';

/**
 * Quita el 0 inicial de un campo numérico al enfocarlo, para poder escribir
 * directamente. Si se sale sin escribir nada, el 0 vuelve.
 *
 * Al enfocar solo se vacía lo que se ve: el control sigue valiendo 0, así que
 * el formulario no pasa a inválido por entrar al campo.
 */
@Directive({
  selector: 'input[appLimpiarCero]',
  standalone: true,
})
export class LimpiarCeroDirective {
  private readonly input = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  private readonly ngControl = inject(NgControl);

  /** Al enfocar había un 0; cualquier otro valor no se toca. */
  private teniaCero = false;

  @HostListener('focus')
  alEnfocar(): void {
    this.teniaCero = this.input.value !== '' && Number(this.input.value) === 0;
    if (this.teniaCero) this.input.value = '';
  }

  @HostListener('blur')
  alSalir(): void {
    if (this.teniaCero && this.input.value === '') {
      this.ngControl.control?.setValue(0);
    }
    this.teniaCero = false;
  }
}
