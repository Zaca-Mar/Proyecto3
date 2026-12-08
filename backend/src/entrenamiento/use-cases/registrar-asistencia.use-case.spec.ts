import { ConflictException } from '@nestjs/common';
import { RegistrarAsistenciaUseCase } from './registrar-asistencia.use-case';

function crearCaso() {
  const asistencias = {
    findOneBy: jest.fn(),
    save: jest.fn().mockResolvedValue(undefined),
  };
  const caso = new RegistrarAsistenciaUseCase(asistencias as any);
  return { caso, asistencias };
}

describe('RegistrarAsistenciaUseCase', () => {
  it('TC-32: registra la asistencia manual del día', async () => {
    const { caso, asistencias } = crearCaso();
    asistencias.findOneBy.mockResolvedValue(null);

    const resultado = await caso.ejecutar(1);

    expect(resultado).toEqual({ registrada: true, mensaje: 'Asistencia registrada' });
    expect(asistencias.save).toHaveBeenCalledWith(
      expect.objectContaining({ alumnoId: 1, fecha: expect.any(String) }),
    );
  });

  it('TC-32: rechaza con 409 una segunda asistencia el mismo día', async () => {
    const { caso, asistencias } = crearCaso();
    asistencias.findOneBy.mockResolvedValue({ id: 1, alumnoId: 1, fecha: '2026-01-10' });

    await expect(caso.ejecutar(1)).rejects.toBeInstanceOf(ConflictException);
    expect(asistencias.save).not.toHaveBeenCalled();
  });
});
