import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { RegistrarSerieDto } from './registrar-serie.dto';

async function validar(payload: Record<string, unknown>) {
  const dto = plainToInstance(RegistrarSerieDto, payload);
  const errores = await validate(dto);
  const mensajes = errores.flatMap((error) => Object.values(error.constraints ?? {}));
  return { errores, mensajes };
}

const valida = { ejercicioId: 7, carga: 50, repeticiones: 10, rpe: 8 };

describe('RegistrarSerieDto (TC-34 y TC-35)', () => {
  it('TC-34: acepta una serie válida', async () => {
    const { errores } = await validar(valida);
    expect(errores).toHaveLength(0);
  });

  it('TC-34: rechaza un RPE por debajo de 6', async () => {
    const { mensajes } = await validar({ ...valida, rpe: 5 });
    expect(mensajes).toContain('El RPE va de 6 a 10');
  });

  it('TC-34: rechaza un RPE por encima de 10', async () => {
    const { mensajes } = await validar({ ...valida, rpe: 11 });
    expect(mensajes).toContain('El RPE va de 6 a 10');
  });

  it('TC-34: exige el RPE', async () => {
    const { mensajes } = await validar({ ...valida, rpe: undefined });
    expect(mensajes).toContain('El RPE es obligatorio (de 6 a 10)');
  });

  it('TC-35: rechaza una carga negativa', async () => {
    const { errores } = await validar({ ...valida, carga: -1 });
    expect(errores.some((e) => e.property === 'carga')).toBe(true);
  });

  it('TC-35: rechaza repeticiones negativas', async () => {
    const { errores } = await validar({ ...valida, repeticiones: -1 });
    expect(errores.some((e) => e.property === 'repeticiones')).toBe(true);
  });
});
