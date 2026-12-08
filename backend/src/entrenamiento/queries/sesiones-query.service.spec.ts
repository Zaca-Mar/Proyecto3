import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { SesionesQueryService } from './sesiones-query.service';

function crearCaso() {
  const sesiones = { findOne: jest.fn() };
  const seguimientos = { findBy: jest.fn().mockResolvedValue([]) };
  const caso = new SesionesQueryService(sesiones as any, seguimientos as any);
  return { caso, sesiones, seguimientos };
}

describe('SesionesQueryService', () => {
  it('devuelve la sesión abierta del alumno', async () => {
    const { caso, sesiones } = crearCaso();
    sesiones.findOne.mockResolvedValue({ id: 9, alumnoId: 1, estado: 'abierta', series: [] });

    await expect(caso.exigirAbierta(1, 9)).resolves.toMatchObject({ id: 9 });
  });

  it('responde 404 si la sesión no existe o no es del alumno', async () => {
    const { caso, sesiones } = crearCaso();
    sesiones.findOne.mockResolvedValue(null);

    await expect(caso.exigirAbierta(1, 404)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('[DEFECTO TC-41] rechaza una sesión cerrada con 409 Conflict', async () => {
    const { caso, sesiones } = crearCaso();
    sesiones.findOne.mockResolvedValue({ id: 9, alumnoId: 1, estado: 'cerrada', series: [] });

    await expect(caso.exigirAbierta(1, 9)).rejects.toBeInstanceOf(ConflictException);
  });
});
