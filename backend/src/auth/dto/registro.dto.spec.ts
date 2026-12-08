import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { RegistroDto } from './registro.dto';

const payloadValido = {
  email: 'ana@test.local',
  password: '1234',
  nombre: 'Ana',
  apellido: 'Perez',
  dni: '12345678',
  telefono: '3535000000',
};

async function validar(payload: Record<string, unknown>) {
  const dto = plainToInstance(RegistroDto, payload);
  const errores = await validate(dto, { whitelist: true });
  const mensajes = errores.flatMap((error) => Object.values(error.constraints ?? {}));
  return { dto, errores, mensajes };
}

describe('RegistroDto (TC-04)', () => {
  it('acepta un payload completo y válido', async () => {
    const { errores } = await validar(payloadValido);
    expect(errores).toHaveLength(0);
  });

  it('rechaza un email con formato inválido', async () => {
    const { mensajes } = await validar({ ...payloadValido, email: 'no-es-email' });
    expect(mensajes).toContain('El email no tiene un formato válido');
  });

  it('rechaza una contraseña de menos de 4 caracteres', async () => {
    const { mensajes } = await validar({ ...payloadValido, password: '123' });
    expect(mensajes).toContain('La contraseña debe tener al menos 4 caracteres');
  });

  it('rechaza un DNI fuera del rango de 7 a 9 dígitos', async () => {
    const { mensajes } = await validar({ ...payloadValido, dni: '123456' });
    expect(mensajes).toContain('El DNI debe tener entre 7 y 9 números');
  });

  it('exige nombre, apellido y teléfono', async () => {
    const { mensajes } = await validar({
      email: payloadValido.email,
      password: payloadValido.password,
      dni: payloadValido.dni,
    });
    expect(mensajes).toEqual(
      expect.arrayContaining([
        'El nombre es obligatorio',
        'El apellido es obligatorio',
        'El teléfono es obligatorio',
      ]),
    );
  });

  it('no permite que el cliente fije el rol (se descarta con whitelist)', async () => {
    const { dto, errores } = await validar({ ...payloadValido, rol: 'admin' });
    expect(errores).toHaveLength(0);
    expect((dto as any).rol).toBeUndefined();
  });

  it('[DEFECTO TC-04] rechaza nombre formado solo por espacios', async () => {
    const { mensajes } = await validar({ ...payloadValido, nombre: '   ' });
    expect(mensajes).toContain('El nombre es obligatorio');
  });
});
