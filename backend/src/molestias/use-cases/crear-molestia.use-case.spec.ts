import { NotFoundException } from '@nestjs/common';
import { CrearMolestiaUseCase } from './crear-molestia.use-case';

function crearCaso() {
  const molestias = {
    create: jest.fn((datos: unknown) => datos),
    save: jest.fn(async (datos: any) => ({ id: 1, ...datos })),
  };
  const ejercicios = { findOneBy: jest.fn() };
  const caso = new CrearMolestiaUseCase(molestias as any, ejercicios as any);
  return { caso, molestias, ejercicios };
}

const dto = { ejercicioId: 7, zona: 'rodilla', observacion: 'duele al bajar', nivel: 6 };

describe('CrearMolestiaUseCase', () => {
  it.each([1, 5, 10])(
    'TC-55: registra una molestia válida con nivel %i, asociada al ejercicio y sin leer',
    async (nivel) => {
      const { caso, molestias, ejercicios } = crearCaso();
      ejercicios.findOneBy.mockResolvedValue({ id: 7, nombre: 'Sentadilla' });

      const resultado = await caso.ejecutar(1, { ...dto, nivel });

      expect(ejercicios.findOneBy).toHaveBeenCalledWith({ id: 7 });
      expect(molestias.create).toHaveBeenCalledWith({
        ...dto,
        nivel,
        alumnoId: 1,
        leida: false,
      });
      expect(resultado).toMatchObject({ id: 1, alumnoId: 1, nivel, leida: false });
    },
  );

  it('responde 404 si el ejercicio no existe', async () => {
    const { caso, ejercicios } = crearCaso();
    ejercicios.findOneBy.mockResolvedValue(null);

    await expect(caso.ejecutar(1, dto)).rejects.toBeInstanceOf(NotFoundException);
  });
});
