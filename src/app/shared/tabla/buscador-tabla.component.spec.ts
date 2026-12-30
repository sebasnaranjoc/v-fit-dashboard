import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { BuscadorTablaComponent } from './buscador-tabla.component';
import { Tabla } from './tabla';

describe('BuscadorTablaComponent', () => {
  let fixture: ComponentFixture<BuscadorTablaComponent>;
  let tabla: Tabla<string>;

  const html = () => fixture.nativeElement as HTMLElement;
  const campo = () => html().querySelector('input')!;
  const conteo = () => html().querySelector('.conteo')!.textContent!.replace(/\s+/g, ' ').trim();

  function escribir(texto: string): void {
    campo().value = texto;
    campo().dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  beforeEach(() => {
    tabla = TestBed.runInInjectionContext(
      () => new Tabla(signal(['Creatina', 'Proteína', 'Shaker']), { buscar: (t) => [t], orden: {} })
    );
    fixture = TestBed.createComponent(BuscadorTablaComponent);
    fixture.componentInstance.tabla = tabla;
    fixture.detectChanges();
  });

  it('filtra al escribir y dice cuántas coinciden', () => {
    expect(conteo()).toBe('3 en total');
    escribir('protei');
    expect(tabla.filas()).toEqual(['Proteína']);
    expect(conteo()).toBe('1 de 3');
  });

  it('la X borra la búsqueda y devuelve el foco al campo', () => {
    document.body.appendChild(html());
    escribir('shaker');
    html().querySelector('button')!.click();
    fixture.detectChanges();

    expect(campo().value).toBe('');
    expect(tabla.filas().length).toBe(3);
    expect(document.activeElement).toBe(campo());
    expect(html().querySelector('button')).toBeNull();
  });

  it('Escape también la borra', () => {
    escribir('shaker');
    campo().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(campo().value).toBe('');
    expect(conteo()).toBe('3 en total');
  });
});
