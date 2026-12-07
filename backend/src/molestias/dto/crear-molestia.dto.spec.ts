import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CrearMolestiaDto } from './crear-molestia.dto';

async function validar(payload: Record<string, unknown>) {
  const dto = plainToInstance(CrearMolestiaDto, payload);
  const errores = await validate(dto);
  const mensajes = errores.flatMap((error) => Object.values(error.constraints ?? {}));
  return { errores, mensajes };
}

const valida = { ejercicioId: 7, zona: 'rodilla', observacion: 'duele al bajar', nivel: 6 };

describe('CrearMolestiaDto (TC-54)', () => {
  it('acepta una molestia válida', async () => {
    const { errores } = await validar(valida);
    expect(errores).toHaveLength(0);
  });

  it('rechaza una zona fuera de la lista', async () => {
    const { mensajes } = await validar({ ...valida, zona: 'codo_de_otro_mundo' });
    expect(mensajes).toContain('Elegí una zona del cuerpo de la lista');
  });

  it('rechaza un nivel de dolor fuera de 1 a 10', async () => {
    const { mensajes } = await validar({ ...valida, nivel: 11 });
    expect(mensajes).toContain('El nivel de dolor va de 1 a 10');
  });

  it('exige una observación breve', async () => {
    const { mensajes } = await validar({ ...valida, observacion: undefined });
    expect(mensajes).toContain('Escribí una observación breve');
  });

  it('rechaza una observación de más de 140 caracteres', async () => {
    const { mensajes } = await validar({ ...valida, observacion: 'x'.repeat(141) });
    expect(mensajes).toContain('Máximo 140 caracteres');
  });

  it('[DEFECTO TC-54] rechaza una observación formada solo por espacios', async () => {
    const { mensajes } = await validar({ ...valida, observacion: '   ' });
    expect(mensajes).toContain('Escribí una observación breve');
  });
});
