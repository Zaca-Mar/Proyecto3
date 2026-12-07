import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { MarcarMolestiaLeidaUseCase } from './marcar-molestia-leida.use-case';

function crearCaso() {
  const molestias = {
    findOneBy: jest.fn(),
    save: jest.fn(async (datos: any) => datos),
  };
  const vinculos = { exigir: jest.fn().mockResolvedValue(undefined) };
  const caso = new MarcarMolestiaLeidaUseCase(molestias as any, vinculos as any);
  return { caso, molestias, vinculos };
}

describe('MarcarMolestiaLeidaUseCase', () => {
  it('TC-56: el entrenador marca la molestia como leída', async () => {
    const { caso, molestias, vinculos } = crearCaso();
    molestias.findOneBy.mockResolvedValue({ id: 3, alumnoId: 5, leida: false });

    const resultado = await caso.ejecutar(2, 3);

    expect(vinculos.exigir).toHaveBeenCalledWith(2, 5);
    expect(resultado.leida).toBe(true);
  });

  it('TC-56: responde 404 si la molestia no existe', async () => {
    const { caso, molestias } = crearCaso();
    molestias.findOneBy.mockResolvedValue(null);

    await expect(caso.ejecutar(2, 404)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('TC-56: no permite marcar molestias de alumnos no vinculados', async () => {
    const { caso, molestias, vinculos } = crearCaso();
    molestias.findOneBy.mockResolvedValue({ id: 3, alumnoId: 5, leida: false });
    vinculos.exigir.mockRejectedValue(new ForbiddenException('No vinculado'));

    await expect(caso.ejecutar(2, 3)).rejects.toBeInstanceOf(ForbiddenException);
    expect(molestias.save).not.toHaveBeenCalled();
  });
});
