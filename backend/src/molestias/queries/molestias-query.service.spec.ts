import { MolestiasQueryService } from './molestias-query.service';

const fecha = (d: string) => new Date(`${d}T00:00:00Z`);

function crearCaso() {
  const molestias = { find: jest.fn() };
  const seguimientos = { find: jest.fn() };
  const usuarios = { findBy: jest.fn() };
  const vinculos = { alumnosDe: jest.fn() };
  const caso = new MolestiasQueryService(
    molestias as any,
    seguimientos as any,
    usuarios as any,
    vinculos as any,
  );
  return { caso, molestias, seguimientos, usuarios, vinculos };
}

describe('MolestiasQueryService', () => {
  it('TC-58: devuelve las molestias de los alumnos con sus seguimientos', async () => {
    const { caso, molestias, seguimientos, usuarios, vinculos } = crearCaso();
    vinculos.alumnosDe.mockResolvedValue([5]);
    usuarios.findBy.mockResolvedValue([{ id: 5, nombre: 'Ana', apellido: 'Perez' }]);
    molestias.find.mockResolvedValue([
      {
        id: 1,
        alumnoId: 5,
        ejercicioId: 7,
        zona: 'rodilla',
        observacion: 'duele',
        nivel: 6,
        leida: true,
        creada: fecha('2026-01-01'),
        ejercicio: { nombre: 'Sentadilla' },
      },
      {
        id: 2,
        alumnoId: 5,
        ejercicioId: 8,
        zona: 'hombro',
        observacion: 'molestia',
        nivel: 4,
        leida: false,
        creada: fecha('2026-01-02'),
        ejercicio: { nombre: 'Press' },
      },
    ]);
    seguimientos.find.mockResolvedValue([
      { molestiaId: 1, nivel: 6, creada: fecha('2026-01-03') },
      { molestiaId: 1, nivel: 4, creada: fecha('2026-01-02') },
    ]);

    const resultado = await caso.delEntrenador(2);

    expect(resultado).toHaveLength(2);
    expect(resultado[0]).toMatchObject({ id: 2, leida: false, alumno: 'Ana Perez' });
    const primera = resultado.find((m) => m.id === 1)!;
    expect(primera.seguimientos.map((s) => s.nivel)).toEqual([6, 4]);
  });

  it('TC-58: sin alumnos vinculados devuelve una lista vacía', async () => {
    const { caso, molestias, vinculos } = crearCaso();
    vinculos.alumnosDe.mockResolvedValue([]);

    await expect(caso.delEntrenador(2)).resolves.toEqual([]);
    expect(molestias.find).not.toHaveBeenCalled();
  });
});
