import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { LimpiarCeroDirective } from './limpiar-cero.directive';

@Component({
  standalone: true,
  imports: [ReactiveFormsModule, LimpiarCeroDirective],
  template: `<input type="number" appLimpiarCero [formControl]="control" />`,
})
class HostComponent {
  control = new FormControl<number | null>(0, Validators.required);
}

describe('LimpiarCeroDirective', () => {
  let fixture: ComponentFixture<HostComponent>;
  let input: HTMLInputElement;
  let control: FormControl<number | null>;

  const evento = (tipo: string) => {
    input.dispatchEvent(new Event(tipo));
    fixture.detectChanges();
  };
  const escribir = (valor: string) => {
    input.value = valor;
    evento('input');
  };

  beforeEach(() => {
    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    input = fixture.nativeElement.querySelector('input');
    control = fixture.componentInstance.control;
  });

  it('quita el 0 al enfocar sin invalidar el control', () => {
    expect(input.value).toBe('0');
    evento('focus');
    expect(input.value).toBe('');
    expect(control.value).toBe(0);
    expect(control.valid).toBeTrue();
  });

  it('devuelve el 0 si se sale sin escribir', () => {
    evento('focus');
    evento('blur');
    expect(input.value).toBe('0');
    expect(control.value).toBe(0);
  });

  it('devuelve el 0 si se escribe y se borra', () => {
    evento('focus');
    escribir('5');
    escribir('');
    expect(control.value).toBeNull();
    evento('blur');
    expect(input.value).toBe('0');
    expect(control.value).toBe(0);
  });

  it('conserva lo escrito', () => {
    evento('focus');
    escribir('2500');
    evento('blur');
    expect(input.value).toBe('2500');
    expect(control.value).toBe(2500);
  });

  it('no toca un valor distinto de 0', () => {
    control.setValue(100);
    evento('focus');
    expect(input.value).toBe('100');
  });
});
