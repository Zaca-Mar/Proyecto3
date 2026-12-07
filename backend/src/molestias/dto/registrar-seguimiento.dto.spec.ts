import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { RegistrarSeguimientoDto } from './registrar-seguimiento.dto';

async function validar(payload: Record<string, unknown>) {
  const dto = plainToInstance(RegistrarSeguimientoDto, payload);
  const errores = await validate(dto);
  const mensajes = errores.flatMap((error) => Object.values(error.constraints ?? {}));
  return { errores, mensajes };
}

describe('RegistrarSeguimientoDto (TC-68 soporte)', () => {
  it('TC-68 (soporte): acepta un seguimiento válido', async () => {
    const { errores } = await validar({ sesionId: 9, nivel: 6 });
    expect(errores).toHaveLength(0);
  });

  it('TC-68 (soporte): rechaza un nivel menor a 1', async () => {
    const { mensajes } = await validar({ sesionId: 9, nivel: 0 });
    expect(mensajes).toContain('El nivel de dolor va de 1 a 10');
  });

  it('TC-68 (soporte): rechaza un nivel mayor a 10', async () => {
    const { mensajes } = await validar({ sesionId: 9, nivel: 11 });
    expect(mensajes).toContain('El nivel de dolor va de 1 a 10');
  });

  it('TC-68 (soporte): exige el id de sesión', async () => {
    const { errores } = await validar({ nivel: 6 });
    expect(errores.some((e) => e.property === 'sesionId')).toBe(true);
  });
});
