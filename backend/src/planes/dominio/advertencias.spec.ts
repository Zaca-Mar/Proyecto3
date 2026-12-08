import { advertenciasDeMolestias } from './advertencias';

describe('advertenciasDeMolestias', () => {
  it('TC-64: sin molestias no genera advertencias', () => {
    expect(advertenciasDeMolestias([], [{ id: 1, nombre: 'Sentadilla' }], [1])).toEqual([]);
  });

  it('TC-64: advierte cuando se elige el mismo ejercicio reportado', () => {
    const resultado = advertenciasDeMolestias(
      [{ ejercicioId: 1, zona: 'rodilla', observacion: 'duele al bajar' }],
      [{ id: 1, nombre: 'Sentadilla' }],
      [1],
    );

    expect(resultado).toHaveLength(1);
    expect(resultado[0]).toContain('Elegiste “Sentadilla”');
    expect(resultado[0]).toContain('duele al bajar');
  });

  it('TC-64: advierte cuando el ejercicio carga la zona afectada por grupo muscular', () => {
    const resultado = advertenciasDeMolestias(
      [{ ejercicioId: 99, zona: 'rodilla', observacion: '' }],
      [{ id: 2, nombre: 'Prensa', grupoMuscular: 'Cuádriceps' }],
      [2],
    );

    expect(resultado).toHaveLength(1);
    expect(resultado[0]).toContain('“Prensa” puede afectar la zona rodilla');
  });

  it('TC-64: no advierte por molestias de zonas ajenas', () => {
    const resultado = advertenciasDeMolestias(
      [{ ejercicioId: 99, zona: 'hombro', observacion: '' }],
      [{ id: 2, nombre: 'Prensa', grupoMuscular: 'Cuádriceps' }],
      [2],
    );

    expect(resultado).toEqual([]);
  });

  it('TC-64: incluye la zona y la observación en cada advertencia', () => {
    const resultado = advertenciasDeMolestias(
      [
        { ejercicioId: 1, zona: 'rodilla', observacion: 'duele al bajar' },
        { ejercicioId: 99, zona: 'hombro', observacion: 'molestia al empujar' },
      ],
      [
        { id: 1, nombre: 'Sentadilla' },
        { id: 2, nombre: 'Press militar', grupoMuscular: 'Hombros' },
      ],
      [1, 2],
    );

    expect(resultado).toHaveLength(2);
    expect(resultado[0]).toContain('rodilla');
    expect(resultado[0]).toContain('duele al bajar');
    expect(resultado[1]).toContain('hombro');
    expect(resultado[1]).toContain('molestia al empujar');
  });
});
