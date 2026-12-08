import { SugerenciasQueryService } from './sugerencias-query.service';

function crearCaso() {
  const sugerencias = { find: jest.fn() };
  const vinculos = { alumnosDe: jest.fn() };
  const caso = new SugerenciasQueryService(sugerencias as any, vinculos as any);
  return { caso, sugerencias, vinculos };
}

describe('SugerenciasQueryService (TC-80)', () => {
  it('TC-80: pendientes devuelve solo sugerencias pendientes de alumnos vinculados en orden DESC', async () => {
    const { caso, sugerencias, vinculos } = crearCaso();
    vinculos.alumnosDe.mockResolvedValue([5, 9]);
    const filas = [{ id: 12, alumnoId: 9, estado: 'pendiente' }];
    sugerencias.find.mockResolvedValue(filas);

    const resultado = await caso.pendientes(2);

    expect(resultado).toEqual(filas);
    expect(sugerencias.find).toHaveBeenCalledWith({
      where: { alumnoId: expect.anything(), estado: 'pendiente' },
      order: { id: 'DESC' },
    });
  });

  it('TC-80: pendientes devuelve [] sin consultar la tabla si no hay alumnos vinculados', async () => {
    const { caso, sugerencias, vinculos } = crearCaso();
    vinculos.alumnosDe.mockResolvedValue([]);

    await expect(caso.pendientes(2)).resolves.toEqual([]);
    expect(sugerencias.find).not.toHaveBeenCalled();
  });

  it('TC-80: misSugerencias consulta las últimas 20 del alumno ordenadas por id DESC', async () => {
    const { caso, sugerencias } = crearCaso();
    const filas = [{ id: 3, alumnoId: 5, estado: 'aprobada' }];
    sugerencias.find.mockResolvedValue(filas);

    const resultado = await caso.misSugerencias(5);

    expect(resultado).toEqual(filas);
    expect(sugerencias.find).toHaveBeenCalledWith({
      where: { alumnoId: 5 },
      order: { id: 'DESC' },
      take: 20,
    });
  });
});
