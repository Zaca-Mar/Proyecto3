import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { IniciarSesionUseCase } from './iniciar-sesion.use-case';

const planActivo = {
  id: 3,
  dias: [
    {
      id: 10,
      orden: 0,
      nombre: 'Día 1',
      ejercicios: [
        {
          ejercicioId: 7,
          orden: 1,
          bloque: 'musculacion',
          series: 3,
          repMin: 8,
          repMax: 10,
          cargaObjetivo: 50,
          descanso: 90,
          ejercicio: { nombre: 'Sentadilla', grupoMuscular: 'Cuádriceps', incremento: 2.5 },
        },
        {
          ejercicioId: 8,
          orden: 0,
          bloque: 'movilidad',
          series: 2,
          repMin: 10,
          repMax: 12,
          cargaObjetivo: 0,
          descanso: 30,
          ejercicio: { nombre: 'Movilidad', grupoMuscular: 'General', incremento: 0 },
        },
      ],
    },
  ],
};

function crearCaso() {
  const sesiones = {
    findOne: jest.fn(),
    countBy: jest.fn().mockResolvedValue(0),
    create: jest.fn((datos: unknown) => datos),
    save: jest.fn(async (datos: any) => ({ id: 1, ...datos })),
    findOneOrFail: jest.fn(),
  };
  const planes = { findOne: jest.fn() };
  const seguimientos = { findBy: jest.fn().mockResolvedValue([]) };
  const asistencias = { exigirHoy: jest.fn().mockResolvedValue(undefined) };
  const caso = new IniciarSesionUseCase(
    sesiones as any,
    planes as any,
    seguimientos as any,
    asistencias as any,
  );
  return { caso, sesiones, planes, seguimientos, asistencias };
}

describe('IniciarSesionUseCase', () => {
  it('TC-31: con asistencia registrada inicia la sesión con una copia estática ordenada', async () => {
    const { caso, sesiones, planes, asistencias } = crearCaso();
    asistencias.exigirHoy.mockResolvedValue(undefined);
    sesiones.findOne.mockResolvedValue(null);
    planes.findOne.mockResolvedValue(planActivo);
    sesiones.findOneOrFail.mockResolvedValue({
      id: 1,
      alumnoId: 1,
      planId: 3,
      diaId: 10,
      estado: 'abierta',
      prescripto: [],
    });

    const resultado = await caso.ejecutar(1);

    expect(asistencias.exigirHoy).toHaveBeenCalledWith(1);
    expect(sesiones.create).toHaveBeenCalledWith(
      expect.objectContaining({ alumnoId: 1, planId: 3, diaId: 10, estado: 'abierta' }),
    );
    const guardada = sesiones.create.mock.calls[0][0] as any;
    expect(guardada.prescripto.map((p: any) => p.ejercicioId)).toEqual([8, 7]);
    expect(resultado).toMatchObject({ id: 1, estado: 'abierta', series: [], seguimientos: [] });
  });

  it('TC-66 (soporte): no inicia la sesión si falta la asistencia manual del día', async () => {
    const { caso, sesiones, planes, asistencias } = crearCaso();
    asistencias.exigirHoy.mockRejectedValue(new ForbiddenException('Asistencia no registrada'));

    await expect(caso.ejecutar(1)).rejects.toBeInstanceOf(ForbiddenException);
    expect(planes.findOne).not.toHaveBeenCalled();
    expect(sesiones.save).not.toHaveBeenCalled();
  });

  it('TC-39 (soporte): devuelve la sesión abierta existente sin crear otra', async () => {
    const { caso, sesiones, planes, seguimientos } = crearCaso();
    sesiones.findOne.mockResolvedValue({ id: 9, estado: 'abierta', series: [{ id: 1 }] });
    seguimientos.findBy.mockResolvedValue([{ id: 2, sesionId: 9 }]);

    const resultado = await caso.ejecutar(1);

    expect(resultado.id).toBe(9);
    expect(resultado.series).toHaveLength(1);
    expect(resultado.seguimientos).toHaveLength(1);
    expect(planes.findOne).not.toHaveBeenCalled();
    expect(sesiones.save).not.toHaveBeenCalled();
  });

  it('TC-30: sin plan activo rechaza el inicio y no crea sesión', async () => {
    const { caso, sesiones, planes } = crearCaso();
    sesiones.findOne.mockResolvedValue(null);
    planes.findOne.mockResolvedValue(null);

    await expect(caso.ejecutar(1)).rejects.toBeInstanceOf(NotFoundException);
    await expect(caso.ejecutar(1)).rejects.toThrow(/plan activo/i);
    expect(sesiones.save).not.toHaveBeenCalled();
  });
});
