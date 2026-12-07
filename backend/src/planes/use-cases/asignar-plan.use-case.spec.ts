import { ForbiddenException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { Plan } from '../entities/plan.entity';
import { VinculosService } from '../../common/services/vinculos.service';
import { AsignarPlanUseCase } from './asignar-plan.use-case';

function crearCaso() {
  const planes: Plan[] = [
    { id: 1, nombre: 'A', entrenadorId: 3, alumnoId: null, activo: false } as unknown as Plan,
    { id: 2, nombre: 'B', entrenadorId: 3, alumnoId: null, activo: false } as unknown as Plan,
  ];

  const repo = {
    findOneBy: async (criterio: Partial<Plan>) =>
      planes.find((p) =>
        Object.entries(criterio).every(
          ([clave, valor]) => (p as unknown as Record<string, unknown>)[clave] === valor,
        ),
      ) ?? null,
    update: async (criterio: Partial<Plan>, cambios: Partial<Plan>) => {
      for (const plan of planes) {
        const coincide = Object.entries(criterio).every(
          ([clave, valor]) => (plan as unknown as Record<string, unknown>)[clave] === valor,
        );
        if (coincide) Object.assign(plan, cambios);
      }
    },
    save: async (plan: Plan) => {
      const indice = planes.findIndex((p) => p.id === plan.id);
      planes[indice] = plan;
      return plan;
    },
  } as unknown as Repository<Plan>;

  const vinculos = { exigir: jest.fn().mockResolvedValue(undefined) } as unknown as VinculosService;
  return { caso: new AsignarPlanUseCase(repo, vinculos), planes, vinculos };
}

describe('AsignarPlanUseCase', () => {
  it('desactiva el plan anterior del alumno al asignar uno nuevo', async () => {
    const { caso, planes } = crearCaso();
    await caso.ejecutar(3, 1, 7);

    expect(planes.find((p) => p.id === 1)?.activo).toBe(true);
    expect(planes.find((p) => p.id === 1)?.alumnoId).toBe(7);
  });

  it('deja un solo plan activo ante asignaciones simultáneas', async () => {
    const { caso, planes } = crearCaso();
    await Promise.all([caso.ejecutar(3, 1, 7), caso.ejecutar(3, 2, 7)]);

    expect(planes.filter((p) => p.alumnoId === 7 && p.activo)).toHaveLength(1);
  });

  it('TC-23: al reemplazar el plan avisa que el anterior quedó inactivo', async () => {
    const { caso, planes } = crearCaso();
    await caso.ejecutar(3, 1, 7);
    const resultado = await caso.ejecutar(3, 2, 7);

    expect(planes.find((p) => p.id === 1)?.activo).toBe(false);
    expect(planes.find((p) => p.id === 2)?.activo).toBe(true);
    expect(resultado.mensaje).toMatch(/anterior quedó inactivo/i);
  });

  it('TC-24: rechaza con Forbidden si el alumno no está vinculado al entrenador', async () => {
    const { caso, planes, vinculos } = crearCaso();
    (vinculos.exigir as jest.Mock).mockRejectedValueOnce(
      new ForbiddenException('No estás vinculado con ese alumno'),
    );

    await expect(caso.ejecutar(3, 1, 99)).rejects.toBeInstanceOf(ForbiddenException);
    expect(planes.find((p) => p.id === 1)?.activo).toBe(false);
  });

  it('[DEFECTO TC-24] rechaza con Forbidden un plan de otro entrenador', async () => {
    const { caso } = crearCaso();

    await expect(caso.ejecutar(4, 1, 7)).rejects.toBeInstanceOf(ForbiddenException);
  });
});
