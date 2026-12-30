import { signal } from '@angular/core';
import { Tabla } from './tabla';

interface Fila {
  nombre: string;
  precio: string | null;
}

describe('Tabla', () => {
  const origen = signal<Fila[]>([]);
  let tabla: Tabla<Fila>;
  const nombres = () => tabla.filas().map((f) => f.nombre);

  beforeEach(() => {
    origen.set([
      { nombre: 'Proteína Whey', precio: '10000' },
      { nombre: 'Ácido fólico', precio: '9000' },
      { nombre: 'creatina', precio: null },
      { nombre: 'Barra de proteina', precio: '120000' },
    ]);
    tabla = new Tabla(origen, {
      buscar: (f) => [f.nombre],
      orden: {
        nombre: (f) => f.nombre,
        precio: (f) => (f.precio === null ? null : Number(f.precio)),
      },
    });
  });

  it('busca sin importar tildes, mayúsculas ni el orden de las palabras', () => {
    tabla.busqueda.set('PROTEINA');
    expect(nombres()).toEqual(['Proteína Whey', 'Barra de proteina']);
    tabla.busqueda.set(' whey prote ');
    expect(nombres()).toEqual(['Proteína Whey']);
  });

  it('ordena los precios como números y deja los vacíos al final', () => {
    tabla.ordenar({ active: 'precio', direction: 'asc' });
    expect(nombres()).toEqual(['Ácido fólico', 'Proteína Whey', 'Barra de proteina', 'creatina']);
    tabla.ordenar({ active: 'precio', direction: 'desc' });
    expect(nombres()).toEqual(['Barra de proteina', 'Proteína Whey', 'Ácido fólico', 'creatina']);
  });

  it('ordena los textos sin separar tildes ni mayúsculas', () => {
    tabla.ordenar({ active: 'nombre', direction: 'asc' });
    expect(nombres()).toEqual(['Ácido fólico', 'Barra de proteina', 'creatina', 'Proteína Whey']);
  });

  it('sin orden vuelve a como llegaron, y no altera la lista original', () => {
    const antes = [...origen()];
    tabla.ordenar({ active: 'nombre', direction: 'asc' });
    tabla.filas();
    tabla.ordenar({ active: 'nombre', direction: '' });
    expect(tabla.filas()).toEqual(antes);
    expect(origen()).toEqual(antes);
  });

  it('mantiene búsqueda y orden cuando se recargan los datos', () => {
    tabla.busqueda.set('proteina');
    tabla.ordenar({ active: 'precio', direction: 'desc' });
    origen.update((f) => [...f, { nombre: 'Proteína vegana', precio: '50000' }]);
    expect(nombres()).toEqual(['Barra de proteina', 'Proteína vegana', 'Proteína Whey']);
  });
});
