import { BadRequestException, NotFoundException } from '@nestjs/common';
import { CrearSeguimientoMolestiaUseCase } from './crear-seguimiento-molestia.use-case';

const molestia = {
  id: 5,
  alumnoId: 1,
  ejercicioId: 7,
  creada: new Date('2026-01-01T00:00:00Z'),
};

function crearCaso() {
  const seguimientos = {
    findOneBy: jest.fn().mockResolvedValue(null),
    create: jest.fn((datos: unknown) => datos),
    save: jest.fn(async (datos: any) => ({ id: 1, ...datos })),
  };
  const molestias = { findOneBy: jest.fn().mockResolvedValue(molestia) };
  const sesiones = {
    findOneBy: jest.fn().mockResolvedValue({
      id: 9,
      alumnoId: 1,
      estado: 'abierta',
      creada: new Date('2026-01-10T00:00:00Z'),
      prescripto: [{ ejercicioId: 7 }],
    }),
  };
  const caso = new CrearSeguimientoMolestiaUseCase(
    seguimientos as any,
    molestias as any,
    sesiones as any,
  );
  return { caso, seguimientos, molestias, sesiones };
}

describe('CrearSeguimientoMolestiaUseCase', () => {
  it('TC-68 (soporte): registra el nivel de dolor al finalizar la sesión', async () => {
    const { caso, seguimientos } = crearCaso();

    const resultado = await caso.ejecutar(1, 5, { sesionId: 9, nivel: 6 });

    expect(seguimientos.create).toHaveBeenCalledWith(
      expect.objectContaining({ molestiaId: 5, alumnoId: 1, ejercicioId: 7, sesionId: 9, nivel: 6 }),
    );
    expect(resultado).toMatchObject({ id: 1, nivel: 6 });
  });

  it('TC-69: actualiza la evaluación existente en lugar de duplicarla', async () => {
    const { caso, seguimientos } = crearCaso();
    seguimientos.findOneBy.mockResolvedValue({ id: 3, molestiaId: 5, sesionId: 9, nivel: 4 });

    const resultado = await caso.ejecutar(1, 5, { sesionId: 9, nivel: 7 });

    expect(seguimientos.create).not.toHaveBeenCalled();
    expect(resultado).toMatchObject({ id: 3, nivel: 7 });
  });

  it('TC-68 (soporte): responde 404 si la molestia no es del alumno', async () => {
    const { caso, molestias } = crearCaso();
    molestias.findOneBy.mockResolvedValue(null);

    await expect(caso.ejecutar(1, 404, { sesionId: 9, nivel: 6 })).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('TC-68 (soporte): no acepta evaluaciones sobre una sesión cerrada', async () => {
    const { caso, sesiones } = crearCaso();
    sesiones.findOneBy.mockResolvedValue({
      id: 9,
      alumnoId: 1,
      estado: 'cerrada',
      creada: new Date('2026-01-10T00:00:00Z'),
      prescripto: [{ ejercicioId: 7 }],
    });

    await expect(caso.ejecutar(1, 5, { sesionId: 9, nivel: 6 })).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('TC-68 (soporte): una molestia reportada en la sesión se evalúa en la próxima', async () => {
    const { caso, molestias } = crearCaso();
    molestias.findOneBy.mockResolvedValue({
      ...molestia,
      creada: new Date('2026-01-11T00:00:00Z'),
    });

    await expect(caso.ejecutar(1, 5, { sesionId: 9, nivel: 6 })).rejects.toThrow(/próxima/i);
  });

  it('TC-68 (soporte): el ejercicio debe formar parte de la sesión', async () => {
    const { caso, sesiones } = crearCaso();
    sesiones.findOneBy.mockResolvedValue({
      id: 9,
      alumnoId: 1,
      estado: 'abierta',
      creada: new Date('2026-01-10T00:00:00Z'),
      prescripto: [{ ejercicioId: 8 }],
    });

    await expect(caso.ejecutar(1, 5, { sesionId: 9, nivel: 6 })).rejects.toThrow(/forma parte/i);
  });
});
