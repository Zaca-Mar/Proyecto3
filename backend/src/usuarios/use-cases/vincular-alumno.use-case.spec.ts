import { ConflictException, NotFoundException } from '@nestjs/common';
import { VincularAlumnoUseCase } from './vincular-alumno.use-case';

function crearRepositorios() {
  return {
    usuarios: { findOneBy: jest.fn() },
    vinculos: { findOneBy: jest.fn(), save: jest.fn(async (datos: unknown) => datos) },
  };
}

describe('VincularAlumnoUseCase', () => {
  let repos: ReturnType<typeof crearRepositorios>;
  let casoDeUso: VincularAlumnoUseCase;

  beforeEach(() => {
    jest.clearAllMocks();
    repos = crearRepositorios();
    casoDeUso = new VincularAlumnoUseCase(repos.usuarios as any, repos.vinculos as any);
  });

  it('TC-09: vincula al alumno con el entrenador', async () => {
    repos.usuarios.findOneBy.mockResolvedValue({ id: 5, nombre: 'Ana', apellido: 'Perez' });
    repos.vinculos.findOneBy.mockResolvedValue(null);

    const resultado = await casoDeUso.ejecutar(2, '12345678');

    expect(repos.usuarios.findOneBy).toHaveBeenCalledWith({ dni: '12345678', rol: 'alumno' });
    expect(repos.vinculos.save).toHaveBeenCalledWith({ entrenadorId: 2, alumnoId: 5 });
    expect(resultado).toEqual({ alumnoId: 5, nombre: 'Ana Perez' });
  });

  it('[DEFECTO TC-09] el vínculo devuelto incluye una fecha de creación', async () => {
    repos.usuarios.findOneBy.mockResolvedValue({ id: 5, nombre: 'Ana', apellido: 'Perez' });
    repos.vinculos.findOneBy.mockResolvedValue(null);

    const resultado = await casoDeUso.ejecutar(2, '12345678');
    const tieneFecha = (Object.values(resultado) as unknown[]).some(
      (valor) => valor instanceof Date || (typeof valor === 'string' && !Number.isNaN(Date.parse(valor))),
    );

    expect(tieneFecha).toBe(true);
  });

  it('TC-10: rechaza un DNI que no corresponde a un alumno registrado', async () => {
    repos.usuarios.findOneBy.mockResolvedValue(null);

    const ejecucion = casoDeUso.ejecutar(2, '99999999');

    await expect(ejecucion).rejects.toBeInstanceOf(NotFoundException);
    await expect(ejecucion).rejects.toThrow(/DNI/i);
    expect(repos.vinculos.save).not.toHaveBeenCalled();
  });

  it('TC-11: rechaza vincular un alumno que ya tiene entrenador', async () => {
    repos.usuarios.findOneBy.mockResolvedValue({ id: 5, nombre: 'Ana', apellido: 'Perez' });
    repos.vinculos.findOneBy.mockResolvedValue({ id: 1, entrenadorId: 3, alumnoId: 5 });

    const ejecucion = casoDeUso.ejecutar(2, '12345678');

    await expect(ejecucion).rejects.toBeInstanceOf(ConflictException);
    await expect(ejecucion).rejects.toThrow(/entrenador|vinculado/i);
    expect(repos.vinculos.save).not.toHaveBeenCalled();
  });
});
