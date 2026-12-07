import { BadRequestException } from '@nestjs/common';
import { CerrarSesionUseCase } from './cerrar-sesion.use-case';

const sesionAbierta = {
  id: 9,
  creada: new Date('2026-01-10T10:00:00Z'),
  prescripto: [
    {
      ejercicioId: 7,
      nombre: 'Sentadilla',
      bloque: 'musculacion',
      series: 3,
      repMin: 8,
      repMax: 10,
      incremento: 2.5,
    },
  ],
  series: [
    { ejercicioId: 7, carga: 40, repeticiones: 12, rpe: 7 },
    { ejercicioId: 7, carga: 40, repeticiones: 12, rpe: 7 },
    { ejercicioId: 7, carga: 40, repeticiones: 12, rpe: 7 },
  ],
};

function crearCaso() {
  const sesiones = { save: jest.fn().mockResolvedValue(undefined) };
  const molestias = { findBy: jest.fn().mockResolvedValue([]) };
  const seguimientos = { findBy: jest.fn().mockResolvedValue([]) };
  let siguienteId = 1;
  const sugerencias = {
    create: jest.fn((datos: unknown) => datos),
    save: jest.fn(async (datos: any) => ({ id: siguienteId++, ...datos })),
  };
  const sesionesQuery = { exigirAbierta: jest.fn().mockResolvedValue(sesionAbierta) };
  const caso = new CerrarSesionUseCase(
    sesiones as any,
    molestias as any,
    seguimientos as any,
    sugerencias as any,
    sesionesQuery as any,
  );
  return { caso, sesiones, molestias, seguimientos, sugerencias, sesionesQuery };
}

describe('CerrarSesionUseCase', () => {
  it('TC-37: finaliza la sesión y genera una sugerencia por ejercicio', async () => {
    const { caso, sesiones, sugerencias } = crearCaso();

    const resultado = await caso.ejecutar(1, 9);

    expect(sesiones.save).toHaveBeenCalledWith({ id: 9, estado: 'cerrada' });
    expect(sugerencias.save).toHaveBeenCalledTimes(1);
    expect(resultado.sesionId).toBe(9);
    expect(resultado.sugerencias[0]).toMatchObject({
      ejercicioId: 7,
      accion: 'subir',
      carga: 42.5,
    });
  });

  const molestiaPrevia = {
    id: 5,
    alumnoId: 1,
    ejercicioId: 7,
    zona: 'rodilla',
    observacion: 'duele',
    leida: false,
    creada: new Date('2026-01-01T00:00:00Z'),
  };

  it('TC-68: exige la revaluación si hay una molestia previa y se completó la última serie', async () => {
    const { caso, molestias, seguimientos, sesiones } = crearCaso();
    molestias.findBy.mockResolvedValue([molestiaPrevia]);
    seguimientos.findBy.mockResolvedValue([]);

    await expect(caso.ejecutar(1, 9)).rejects.toBeInstanceOf(BadRequestException);
    await expect(caso.ejecutar(1, 9)).rejects.toThrow(/nivel de molestia/i);
    expect(sesiones.save).not.toHaveBeenCalled();
  });

  it('TC-68: una molestia reportada durante la sesión se evalúa en la próxima', async () => {
    const { caso, molestias, seguimientos } = crearCaso();
    molestias.findBy.mockResolvedValue([
      { ...molestiaPrevia, creada: new Date('2026-01-10T11:00:00Z') },
    ]);
    seguimientos.findBy.mockResolvedValue([]);

    await expect(caso.ejecutar(1, 9)).resolves.toMatchObject({ sesionId: 9 });
  });

  it('TC-68: no exige revaluación si todavía no completó la última serie', async () => {
    const { caso, molestias, seguimientos, sesionesQuery } = crearCaso();
    sesionesQuery.exigirAbierta.mockResolvedValue({
      ...sesionAbierta,
      series: sesionAbierta.series.slice(0, 2),
    });
    molestias.findBy.mockResolvedValue([molestiaPrevia]);
    seguimientos.findBy.mockResolvedValue([]);

    await expect(caso.ejecutar(1, 9)).resolves.toMatchObject({ sesionId: 9 });
  });

  it('TC-68: sin molestias no exige revaluación', async () => {
    const { caso } = crearCaso();

    await expect(caso.ejecutar(1, 9)).resolves.toMatchObject({ sesionId: 9 });
  });
});
