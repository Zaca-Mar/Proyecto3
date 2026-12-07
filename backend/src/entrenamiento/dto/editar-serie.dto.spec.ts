import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { EditarSerieDto } from './editar-serie.dto';

async function validar(payload: Record<string, unknown>) {
  const dto = plainToInstance(EditarSerieDto, payload);
  const errores = await validate(dto);
  const mensajes = errores.flatMap((error) => Object.values(error.constraints ?? {}));
  return { errores, mensajes };
}

describe('EditarSerieDto (TC-38 soporte)', () => {
  it('TC-38: acepta una edición válida', async () => {
    const { errores } = await validar({ carga: 45, repeticiones: 9, rpe: 8 });
    expect(errores).toHaveLength(0);
  });

  it('TC-38: rechaza un RPE fuera de 6 a 10', async () => {
    const { mensajes } = await validar({ carga: 45, repeticiones: 9, rpe: 4 });
    expect(mensajes).toContain('El RPE va de 6 a 10');
  });

  it('TC-38: rechaza una carga negativa', async () => {
    const { errores } = await validar({ carga: -5, repeticiones: 9, rpe: 8 });
    expect(errores.some((e) => e.property === 'carga')).toBe(true);
  });
});
