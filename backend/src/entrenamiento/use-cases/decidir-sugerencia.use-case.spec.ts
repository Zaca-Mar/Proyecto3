import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { DecidirSugerenciaUseCase } from './decidir-sugerencia.use-case';

function crearCaso() {
  const sugerencias = {
    findOneBy: jest.fn(),
    save: jest.fn(async (datos: any) => datos),
  };
  const vinculos = { exigir: jest.fn().mockResolvedValue(undefined) };
  const caso = new DecidirSugerenciaUseCase(sugerencias as any, vinculos as any);
  return { caso, sugerencias, vinculos };
}

describe('DecidirSugerenciaUseCase', () => {
  it('TC-80 (US28): el entrenador aprueba una sugerencia pendiente de su alumno', async () => {
    const { caso, sugerencias, vinculos } = crearCaso();
    sugerencias.findOneBy.mockResolvedValue({ id: 4, alumnoId: 5, estado: 'pendiente' });

    const resultado = await caso.ejecutar(2, 4, 'aprobada');

    expect(vinculos.exigir).toHaveBeenCalledWith(2, 5);
    expect(resultado.estado).toBe('aprobada');
  });

  it('TC-80 (US28): el entrenador rechaza una sugerencia pendiente', async () => {
    const { caso, sugerencias } = crearCaso();
    sugerencias.findOneBy.mockResolvedValue({ id: 4, alumnoId: 5, estado: 'pendiente' });

    const resultado = await caso.ejecutar(2, 4, 'rechazada');

    expect(resultado.estado).toBe('rechazada');
  });

  it('TC-80 (US28): responde 404 si la sugerencia no existe', async () => {
    const { caso, sugerencias } = crearCaso();
    sugerencias.findOneBy.mockResolvedValue(null);

    await expect(caso.ejecutar(2, 404, 'aprobada')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('TC-80 (US28): no permite decidir sobre un alumno no vinculado', async () => {
    const { caso, sugerencias, vinculos } = crearCaso();
    sugerencias.findOneBy.mockResolvedValue({ id: 4, alumnoId: 5, estado: 'pendiente' });
    vinculos.exigir.mockRejectedValue(new ForbiddenException('No vinculado'));

    await expect(caso.ejecutar(2, 4, 'aprobada')).rejects.toBeInstanceOf(ForbiddenException);
    expect(sugerencias.save).not.toHaveBeenCalled();
  });

  it('[DEFECTO TC-81] US28: impide aprobar o rechazar una sugerencia que ya fue resuelta previamente', async () => {
    const { caso, sugerencias } = crearCaso();
    sugerencias.findOneBy.mockResolvedValue({ id: 4, alumnoId: 5, estado: 'aprobada' });

    await expect(caso.ejecutar(2, 4, 'rechazada')).rejects.toThrow();
    expect(sugerencias.save).not.toHaveBeenCalled();
  });
});
