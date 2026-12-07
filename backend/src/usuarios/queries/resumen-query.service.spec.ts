import { ResumenQueryService } from './resumen-query.service';

function crearCaso() {
  const getCount = jest.fn().mockResolvedValue(2);
  const usuarios = {
    findOneByOrFail: jest.fn().mockResolvedValue({
      id: 5,
      nombre: 'Ana',
      apellido: 'Perez',
      dni: '12345678',
      email: 'ana@mail.com',
      telefono: '555',
    }),
  };
  const planes = { findOne: jest.fn() };
  const sesiones = { find: jest.fn() };
  const asistencias = {
    countBy: jest.fn().mockResolvedValue(10),
    createQueryBuilder: jest.fn(() => ({ where: () => ({ getCount }) })),
  };
  const molestias = { find: jest.fn() };
  const ejercicios = { find: jest.fn() };
  const vinculos = { exigir: jest.fn().mockResolvedValue(undefined) };
  const caso = new ResumenQueryService(
    usuarios as any,
    planes as any,
    sesiones as any,
    asistencias as any,
    molestias as any,
    ejercicios as any,
    vinculos as any,
  );
  return { caso, usuarios, planes, sesiones, asistencias, molestias, ejercicios, vinculos };
}

describe('ResumenQueryService', () => {
  it('TC-26: arma el resumen del alumno con récords, cargas y asistencia', async () => {
    const { caso, planes, sesiones, molestias, ejercicios, vinculos } = crearCaso();
    planes.findOne.mockResolvedValue({ id: 2, nombre: 'Fuerza' });
    sesiones.find.mockResolvedValue([
      {
        id: 2,
        fecha: '2026-01-12',
        diaId: 10,
        series: [
          { ejercicioId: 7, carga: 50, repeticiones: 8 },
          { ejercicioId: 7, carga: 40, repeticiones: 10 },
        ],
      },
      {
        id: 1,
        fecha: '2026-01-05',
        diaId: 9,
        series: [{ ejercicioId: 7, carga: 45, repeticiones: 9 }],
      },
    ]);
    ejercicios.find.mockResolvedValue([
      { id: 7, nombre: 'Sentadilla', grupoMuscular: 'Piernas' },
    ]);
    molestias.find.mockResolvedValue([
      {
        id: 1,
        ejercicioId: 7,
        zona: 'rodilla',
        observacion: 'duele',
        nivel: 6,
        leida: false,
        creada: new Date('2026-01-01T00:00:00Z'),
        ejercicio: { nombre: 'Sentadilla' },
      },
    ]);

    const resultado = await caso.paraEntrenador(2, 5);

    expect(vinculos.exigir).toHaveBeenCalledWith(2, 5);
    expect(resultado.esNuevo).toBe(false);
    expect(resultado.planActivo).toEqual({ id: 2, nombre: 'Fuerza' });
    expect(resultado.asistenciaSemana).toBe(2);
    expect(resultado.asistenciaTotal).toBe(10);
    expect(resultado.records.Sentadilla).toEqual({ carga: 50, repeticiones: 8, fecha: '2026-01-12' });
    expect(resultado.cargasPorEjercicio[0]).toMatchObject({
      ejercicio: 'Sentadilla',
      ultimaCarga: 50,
      mejorCarga: 50,
      series: 3,
    });
    expect(resultado.ultimaSesion).toMatchObject({ id: 2, series: 2 });
    expect(resultado.molestias).toHaveLength(1);
  });

  it('TC-26: un alumno sin sesiones queda marcado como nuevo', async () => {
    const { caso, planes, sesiones, molestias, ejercicios } = crearCaso();
    planes.findOne.mockResolvedValue(null);
    sesiones.find.mockResolvedValue([]);
    ejercicios.find.mockResolvedValue([]);
    molestias.find.mockResolvedValue([]);

    const resultado = await caso.paraEntrenador(2, 5);

    expect(resultado.esNuevo).toBe(true);
    expect(resultado.planActivo).toBeNull();
    expect(resultado.ultimaSesion).toBeNull();
  });

  it('[DEFECTO TC-26] un alumno nuevo incluye un mensaje legible', async () => {
    const { caso, planes, sesiones, molestias, ejercicios } = crearCaso();
    planes.findOne.mockResolvedValue(null);
    sesiones.find.mockResolvedValue([]);
    ejercicios.find.mockResolvedValue([]);
    molestias.find.mockResolvedValue([]);

    const resultado = await caso.paraEntrenador(2, 5);

    expect(resultado).toHaveProperty('mensaje');
  });
});
