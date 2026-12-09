import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatSelectModule } from '@angular/material/select';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';

import { SelectSearchComponent } from './select-search.component';

@Component({
  standalone: true,
  imports: [MatSelectModule, ReactiveFormsModule, SelectSearchComponent],
  template: `
    <mat-select [formControl]="control" multiple>
      <app-select-search />
      @for (n of nombres; track n) {
        <mat-option [value]="n">{{ n }}</mat-option>
      }
    </mat-select>
  `,
})
class HostComponent {
  nombres = ['José Pérez', 'Ana Gómez', 'Andrés López'];
  control = new FormControl<string[]>(['Ana Gómez']);
}

describe('SelectSearchComponent', () => {
  let fixture: ComponentFixture<HostComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HostComponent, NoopAnimationsModule],
    }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.mat-mdc-select-trigger') as HTMLElement).click();
    fixture.detectChanges();
  });

  const input = () => document.querySelector('app-select-search input') as HTMLInputElement;
  const visibles = () =>
    Array.from(document.querySelectorAll<HTMLElement>('mat-option'))
      .filter((o) => o.style.display !== 'none')
      .map((o) => o.textContent!.trim());

  function escribir(texto: string): void {
    input().value = texto;
    input().dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  it('filtra sin importar mayúsculas ni tildes', () => {
    escribir('jose');
    expect(visibles()).toEqual(['José Pérez']);

    escribir('AN');
    expect(visibles()).toEqual(['Ana Gómez', 'Andrés López']);
  });

  it('muestra un aviso cuando nada coincide', () => {
    escribir('zzz');
    expect(visibles()).toEqual([]);
    expect(document.querySelector('.sin-resultados')).not.toBeNull();
  });

  it('no pierde la selección de las opciones ocultas', () => {
    escribir('jose');
    (document.querySelector('mat-option') as HTMLElement).click();
    fixture.detectChanges();
    expect(fixture.componentInstance.control.value).toEqual(['José Pérez', 'Ana Gómez']);
  });
});
