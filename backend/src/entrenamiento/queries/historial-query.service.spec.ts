import { HistorialQueryService } from './historial-query.service';

function crearCaso() {
  const sesiones = { find: jest.fn() };
  const ejercicios = { find: jest.fn() };
  const caso = new HistorialQueryService(sesiones as any, ejercicios as any);
  return { caso, sesiones, ejercicios };
}

const sesionesCerradas = [
  {
    id: 1,
    fecha: '2026-01-05',
    series: [
      { ejercicioId: 7, numero: 2, carga: 40, repeticiones: 10, rpe: 7 },
      { ejercicioId: 7, numero: 1, carga: 40, repeticiones: 12, rpe: 7 },
      { ejercicioId: 8, numero: 1, carga: 0, repeticiones: 12, rpe: 6 },
    ],
  },
  {
    id: 2,
    fecha: '2026-01-12',
    series: [{ ejercicioId: 7, numero: 1, carga: 50, repeticiones: 8, rpe: 8 }],
  },
];

describe('HistorialQueryService', () => {
  it('TC-42: calcula el récord por carga y repeticiones del ejercicio', async () => {
    const { caso, sesiones } = crearCaso();
    sesiones.find.mockResolvedValue(sesionesCerradas);

    const resultado = await caso.porEjercicio(1, 7);

    expect(resultado.record).toEqual({ carga: 50, repeticiones: 8 });
    expect(resultado.historial).toHaveLength(2);
    expect(resultado.historial[0].series.map((s) => s.numero)).toEqual([1, 2]);
  });

  it('TC-43: responde un mensaje cuando no hay sesiones del ejercicio', async () => {
    const { caso, sesiones } = crearCaso();
    sesiones.find.mockResolvedValue([]);

    const resultado = await caso.porEjercicio(1, 7);

    expect(resultado).toMatchObject({ historial: [], record: null });
    expect(resultado.mensaje).toMatch(/no tenés sesiones de este ejercicio/i);
  });

  it('TC-42: el historial completo incluye récord con fecha y agrupa por ejercicio', async () => {
    const { caso, sesiones, ejercicios } = crearCaso();
    sesiones.find.mockResolvedValue(sesionesCerradas);
    ejercicios.find.mockResolvedValue([
      { id: 7, nombre: 'Sentadilla', grupoMuscular: 'Piernas', zonas: ['rodilla'], videoUrl: 'u' },
      { id: 8, nombre: 'Plancha', grupoMuscular: 'Zona media', zonas: [], videoUrl: null },
    ]);

    const resultado = await caso.todos(1);

    expect(resultado.mensaje).toBeNull();
    const sentadilla = resultado.ejercicios.find((e) => e.ejercicio.id === 7)!;
    expect(sentadilla.record).toEqual({ carga: 50, repeticiones: 8, fecha: '2026-01-12' });
    expect(sentadilla.series).toBe(3);
    expect(sentadilla.historial).toHaveLength(2);
  });

  it('TC-43: sin sesiones registradas devuelve una lista vacía y un mensaje', async () => {
    const { caso, sesiones, ejercicios } = crearCaso();
    sesiones.find.mockResolvedValue([]);
    ejercicios.find.mockResolvedValue([]);

    const resultado = await caso.todos(1);

    expect(resultado.ejercicios).toEqual([]);
    expect(resultado.mensaje).toMatch(/no tenés sesiones registradas/i);
  });
});
