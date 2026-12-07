import { etiquetaDolor, severidadDolor } from './modelos';

describe('severidadDolor (TC-73)', () => {
  it.each([
    [1, 'leve'],
    [4, 'leve'],
    [5, 'moderado'],
    [7, 'moderado'],
    [8, 'severo'],
    [10, 'severo'],
  ] as const)('clasifica un dolor %i como %s', (nivel, esperado) => {
    expect(severidadDolor(nivel)).toBe(esperado);
  });

  it.each([
    [3, 'Leve'],
    [6, 'Moderado'],
    [9, 'Severo'],
  ] as const)('muestra la etiqueta %s para el nivel %i', (nivel, esperado) => {
    expect(etiquetaDolor(nivel)).toBe(esperado);
  });
});
