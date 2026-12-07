import { EstadisticasQueryService } from './estadisticas-query.service';

function crearCaso() {
  const getCount = jest.fn().mockResolvedValueOnce(2).mockResolvedValueOnce(5);
  const asistencias = {
    countBy: jest.fn().mockResolvedValue(10),
    createQueryBuilder: jest.fn(() => ({ where: () => ({ getCount }) })),
  };
  const sesiones = { find: jest.fn() };
  const ejercicios = { find: jest.fn() };
  const caso = new EstadisticasQueryService(sesiones as any, asistencias as any, ejercicios as any);
  return { caso, sesiones, ejercicios, asistencias, getCount };
}

const ejercicios = [
  { id: 7, nombre: 'Sentadilla', grupoMuscular: 'Piernas' },
  { id: 8, nombre: 'Plancha', grupoMuscular: 'Zona media' },
];

const sesiones = [
  {
    id: 1,
    fecha: '2026-01-05',
    series: [
      { ejercicioId: 7, carga: 40, repeticiones: 10 },
      { ejercicioId: 7, carga: 50, repeticiones: 8 },
      { ejercicioId: 8, carga: 0, repeticiones: 12 },
    ],
  },
  {
    id: 2,
    fecha: '2026-01-12',
    series: [{ ejercicioId: 7, carga: 55, repeticiones: 6 }],
  },
];

describe('EstadisticasQueryService', () => {
  it('US7: calcula la evolución de carga y volumen por ejercicio', async () => {
    const { caso, sesiones: repo, ejercicios: repoEjercicios } = crearCaso();
    repo.find.mockResolvedValue(sesiones);
    repoEjercicios.find.mockResolvedValue(ejercicios);

    const resultado = await caso.calcular(1);

    const sentadilla = resultado.porEjercicio.find((e) => e.ejercicioId === 7)!;
    expect(sentadilla.puntos).toEqual([
      { sesionId: 1, fecha: '2026-01-05', cargaMax: 50, volumen: 800, series: 2 },
      { sesionId: 2, fecha: '2026-01-12', cargaMax: 55, volumen: 330, series: 1 },
    ]);
  });

  it('TC-47: agrupa el volumen semanal por grupo muscular', async () => {
    const { caso, sesiones: repo, ejercicios: repoEjercicios } = crearCaso();
    repo.find.mockResolvedValue(sesiones);
    repoEjercicios.find.mockResolvedValue(ejercicios);

    const resultado = await caso.calcular(1);

    expect(resultado.volumenSemanal).toEqual([
      { semana: '2026-01-05', totalSeries: 3, grupos: { Piernas: 2, 'Zona media': 1 } },
      { semana: '2026-01-12', totalSeries: 1, grupos: { Piernas: 1 } },
    ]);
  });

  it('TC-47: suma el volumen semanal del mismo grupo muscular (3 + 2 = 5)', async () => {
    const { caso, sesiones: repo, ejercicios: repoEjercicios } = crearCaso();
    repo.find.mockResolvedValue([
      {
        id: 1,
        fecha: '2026-01-05',
        series: [
          { ejercicioId: 10, carga: 60, repeticiones: 8 },
          { ejercicioId: 10, carga: 60, repeticiones: 8 },
          { ejercicioId: 10, carga: 60, repeticiones: 8 },
          { ejercicioId: 11, carga: 40, repeticiones: 10 },
          { ejercicioId: 11, carga: 40, repeticiones: 10 },
        ],
      },
    ]);
    repoEjercicios.find.mockResolvedValue([
      { id: 10, nombre: 'Press banca', grupoMuscular: 'Pecho' },
      { id: 11, nombre: 'Press inclinado', grupoMuscular: 'Pecho' },
    ]);

    const resultado = await caso.calcular(1);

    expect(resultado.volumenSemanal).toEqual([
      { semana: '2026-01-05', totalSeries: 5, grupos: { Pecho: 5 } },
    ]);
  });

  it('US7: informa sesiones, series y asistencia agregada', async () => {
    const { caso, sesiones: repo, ejercicios: repoEjercicios } = crearCaso();
    repo.find.mockResolvedValue(sesiones);
    repoEjercicios.find.mockResolvedValue(ejercicios);

    const resultado = await caso.calcular(1);

    expect(resultado.sesiones).toBe(2);
    expect(resultado.series).toBe(4);
    expect(resultado.asistencia).toEqual({ total: 10, semana: 2, ultimos30: 5 });
    expect(resultado.mensaje).toBeNull();
  });

  it('TC-48: sin sesiones cerradas muestra el mensaje de datos insuficientes', async () => {
    const { caso, sesiones: repo, ejercicios: repoEjercicios } = crearCaso();
    repo.find.mockResolvedValue([]);
    repoEjercicios.find.mockResolvedValue(ejercicios);

    const resultado = await caso.calcular(1);

    expect(resultado.sesiones).toBe(0);
    expect(resultado.porEjercicio).toEqual([]);
    expect(resultado.volumenSemanal).toEqual([]);
    expect(resultado.mensaje).toMatch(/no hay datos suficientes/i);
  });
});
