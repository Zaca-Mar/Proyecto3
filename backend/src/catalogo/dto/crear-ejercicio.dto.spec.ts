import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CrearEjercicioDto } from './crear-ejercicio.dto';

async function validar(payload: Record<string, unknown>) {
  const dto = plainToInstance(CrearEjercicioDto, payload);
  const errores = await validate(dto, { whitelist: true });
  const mensajes = errores.flatMap((error) => Object.values(error.constraints ?? {}));
  return { dto, errores, mensajes };
}

describe('CrearEjercicioDto (TC-14 y TC-15)', () => {
  it('TC-14: rechaza un link de video que no es una URL válida', async () => {
    const { mensajes } = await validar({
      nombre: 'Sentadilla',
      grupoMuscular: 'Piernas',
      videoUrl: 'esto-no-es-una-url',
    });
    expect(mensajes).toContain('El link del video no es una URL válida');
  });

  it('TC-14: acepta una URL de video válida', async () => {
    const { errores } = await validar({
      nombre: 'Sentadilla',
      grupoMuscular: 'Piernas',
      videoUrl: 'https://www.youtube.com/watch?v=abc123',
    });
    expect(errores).toHaveLength(0);
  });

  it('TC-13: el video es opcional', async () => {
    const { dto, errores } = await validar({ nombre: 'Plancha', grupoMuscular: 'Zona media' });
    expect(errores).toHaveLength(0);
    expect(dto.videoUrl).toBeUndefined();
  });

  it('TC-15: exige nombre y grupo muscular', async () => {
    const { mensajes } = await validar({});
    expect(mensajes).toEqual(
      expect.arrayContaining(['El nombre es obligatorio', 'El grupo muscular es obligatorio']),
    );
  });

  it('[DEFECTO TC-15] rechaza un nombre formado solo por espacios', async () => {
    const { mensajes } = await validar({ nombre: '   ', grupoMuscular: 'Piernas' });
    expect(mensajes).toContain('El nombre es obligatorio');
  });
});
