import { CrearEjercicioUseCase } from './crear-ejercicio.use-case';

function crearRepositorio() {
  return {
    findOneBy: jest.fn(),
    create: jest.fn((datos: unknown) => datos),
    save: jest.fn(async (datos: any) => ({ id: 1, ...datos })),
  };
}

describe('CrearEjercicioUseCase (TC-13)', () => {
  let repositorio: ReturnType<typeof crearRepositorio>;
  let casoDeUso: CrearEjercicioUseCase;

  beforeEach(() => {
    jest.clearAllMocks();
    repositorio = crearRepositorio();
    casoDeUso = new CrearEjercicioUseCase(repositorio as any);
  });

  it('TC-13: crea un ejercicio con nombre, grupo muscular y link de video válido', async () => {
    repositorio.findOneBy.mockResolvedValue(null);

    const resultado = await casoDeUso.ejecutar({
      nombre: 'Sentadilla',
      grupoMuscular: 'Piernas',
      videoUrl: 'https://www.youtube.com/watch?v=abc123',
    });

    expect(repositorio.create).toHaveBeenCalledWith(
      expect.objectContaining({
        nombre: 'Sentadilla',
        grupoMuscular: 'Piernas',
        videoUrl: 'https://www.youtube.com/watch?v=abc123',
        zonas: [],
        incremento: 2.5,
      }),
    );
    expect(resultado).toMatchObject({ id: 1, nombre: 'Sentadilla' });
  });

  it('TC-13: crea un ejercicio sin link de video (video opcional)', async () => {
    repositorio.findOneBy.mockResolvedValue(null);

    const resultado = await casoDeUso.ejecutar({ nombre: 'Plancha', grupoMuscular: 'Zona media' });

    expect(resultado).not.toHaveProperty('videoUrl');
  });

  it('rechaza un nombre duplicado', async () => {
    repositorio.findOneBy.mockResolvedValue({ id: 1, nombre: 'Sentadilla' });

    await expect(casoDeUso.ejecutar({ nombre: 'Sentadilla', grupoMuscular: 'Piernas' })).rejects.toThrow(
      /existe un ejercicio/i,
    );
  });
});
