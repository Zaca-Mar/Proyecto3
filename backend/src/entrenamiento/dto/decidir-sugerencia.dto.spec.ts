import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DecidirSugerenciaDto } from './decidir-sugerencia.dto';

async function validar(payload: Record<string, unknown>) {
  const dto = plainToInstance(DecidirSugerenciaDto, payload);
  return validate(dto);
}

describe('DecidirSugerenciaDto (TC-80)', () => {
  it('TC-80: acepta los estados válidos aprobada y rechazada', async () => {
    await expect(validar({ estado: 'aprobada' })).resolves.toHaveLength(0);
    await expect(validar({ estado: 'rechazada' })).resolves.toHaveLength(0);
  });

  it.each(['pendiente', '', null, 123, 'cancelada'])(
    'TC-80: rechaza el estado inválido %p',
    async (estado) => {
      const errores = await validar({ estado });
      expect(errores.some((e) => e.property === 'estado')).toBe(true);
    },
  );
});
