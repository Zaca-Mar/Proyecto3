import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { EditarSerieUseCase } from './editar-serie.use-case';

function crearCaso() {
  const series = {
    findOne: jest.fn(),
    save: jest.fn(async (datos: any) => datos),
  };
  const sesiones = { exigirAbierta: jest.fn().mockResolvedValue(undefined) };
  const caso = new EditarSerieUseCase(series as any, sesiones as any);
  return { caso, series, sesiones };
}

describe('EditarSerieUseCase', () => {
  it('TC-38: edita carga, repeticiones y RPE de una serie abierta', async () => {
    const { caso, series, sesiones } = crearCaso();
    series.findOne.mockResolvedValue({
      id: 3,
      ejercicioId: 7,
      numero: 2,
      carga: 40,
      repeticiones: 8,
      rpe: 7,
      sesion: { id: 9 },
    });

    const resultado = await caso.ejecutar(1, 3, { carga: 45, repeticiones: 9, rpe: 8 });

    expect(sesiones.exigirAbierta).toHaveBeenCalledWith(1, 9);
    expect(resultado).toEqual({
      id: 3,
      ejercicioId: 7,
      numero: 2,
      carga: 45,
      repeticiones: 9,
      rpe: 8,
    });
  });

  it('responde 404 si la serie no existe', async () => {
    const { caso, series, sesiones } = crearCaso();
    series.findOne.mockResolvedValue(null);

    await expect(caso.ejecutar(1, 404, { carga: 45, repeticiones: 9, rpe: 8 })).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(sesiones.exigirAbierta).not.toHaveBeenCalled();
    expect(series.save).not.toHaveBeenCalled();
  });

  it('TC-37: no edita una serie cuando la sesión ya fue finalizada', async () => {
    const { caso, series, sesiones } = crearCaso();
    series.findOne.mockResolvedValue({ id: 3, sesion: { id: 9 } });
    sesiones.exigirAbierta.mockRejectedValue(new ForbiddenException('La sesión está cerrada'));

    await expect(
      caso.ejecutar(1, 3, { carga: 45, repeticiones: 9, rpe: 8 }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(series.save).not.toHaveBeenCalled();
  });
});
