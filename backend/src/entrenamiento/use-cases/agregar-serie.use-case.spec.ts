import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { AgregarSerieUseCase } from './agregar-serie.use-case';

function crearCaso() {
  const series = {
    create: jest.fn((datos: unknown) => datos),
    save: jest.fn(async (datos: any) => ({ id: 3, ...datos })),
  };
  const sesiones = { exigirAbierta: jest.fn() };
  const caso = new AgregarSerieUseCase(series as any, sesiones as any);
  return { caso, series, sesiones };
}

const dto = { ejercicioId: 7, carga: 50, repeticiones: 10, rpe: 8 };

describe('AgregarSerieUseCase', () => {
  it('TC-33: registra una serie válida con el número correlativo del ejercicio', async () => {
    const { caso, series, sesiones } = crearCaso();
    sesiones.exigirAbierta.mockResolvedValue({
      id: 9,
      prescripto: [{ ejercicioId: 7 }],
      series: [{ ejercicioId: 7 }, { ejercicioId: 7 }],
    });

    const resultado = await caso.ejecutar(1, 9, dto);

    expect(sesiones.exigirAbierta).toHaveBeenCalledWith(1, 9);
    expect(series.create).toHaveBeenCalledWith(
      expect.objectContaining({ ...dto, numero: 3, sesion: { id: 9 } }),
    );
    expect(resultado).toMatchObject({ id: 3, numero: 3, carga: 50 });
  });

  it('rechaza una serie de un ejercicio que no está en la sesión', async () => {
    const { caso, series, sesiones } = crearCaso();
    sesiones.exigirAbierta.mockResolvedValue({ id: 9, prescripto: [{ ejercicioId: 7 }], series: [] });

    await expect(caso.ejecutar(1, 9, { ...dto, ejercicioId: 8 })).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(series.save).not.toHaveBeenCalled();
  });

  it('TC-36: rechaza registrar una serie en una sesión finalizada', async () => {
    const { caso, series, sesiones } = crearCaso();
    sesiones.exigirAbierta.mockRejectedValue(new ForbiddenException('La sesión está cerrada'));

    await expect(caso.ejecutar(1, 9, dto)).rejects.toBeInstanceOf(ForbiddenException);
    expect(series.create).not.toHaveBeenCalled();
    expect(series.save).not.toHaveBeenCalled();
  });

  it('[DEFECTO TC-40] reintentar el envío de la misma serie con clave de idempotencia no debe duplicar la persistencia', async () => {
    const { caso, series, sesiones } = crearCaso();
    sesiones.exigirAbierta.mockResolvedValue({
      id: 9,
      prescripto: [{ ejercicioId: 7 }],
      series: [],
    });
    const payload = { ...dto, claveIdempotencia: 'retry-key-1' } as never;

    await caso.ejecutar(1, 9, payload);
    await caso.ejecutar(1, 9, payload);

    expect(series.save).toHaveBeenCalledTimes(1);
  });
});
