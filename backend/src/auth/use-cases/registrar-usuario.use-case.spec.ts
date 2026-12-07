import { ConflictException } from '@nestjs/common';
import { RegistrarUsuarioUseCase } from './registrar-usuario.use-case';
import { RegistroDto } from '../dto/registro.dto';
import * as bcrypt from 'bcryptjs';

jest.mock('bcryptjs', () => ({
  hash: jest.fn(async () => 'hash-de-prueba'),
  compare: jest.fn(),
}));

const dtoValido: RegistroDto = {
  email: 'ana@test.local',
  password: '1234',
  nombre: 'Ana',
  apellido: 'Perez',
  dni: '12345678',
  telefono: '3535000000',
};

function crearRepositorio() {
  return {
    findOneBy: jest.fn(),
    create: jest.fn((datos: unknown) => datos),
    save: jest.fn(async (datos: any) => ({ id: 1, ...datos })),
  };
}

describe('RegistrarUsuarioUseCase', () => {
  let repositorio: ReturnType<typeof crearRepositorio>;
  let casoDeUso: RegistrarUsuarioUseCase;

  beforeEach(() => {
    jest.clearAllMocks();
    repositorio = crearRepositorio();
    casoDeUso = new RegistrarUsuarioUseCase(repositorio as any);
  });

  it('TC-01: registra un alumno y devuelve el usuario sin el hash de la contraseña', async () => {
    repositorio.findOneBy.mockResolvedValue(null);

    const resultado = await casoDeUso.ejecutar(dtoValido, 'alumno');

    expect(repositorio.create).toHaveBeenCalledWith(
      expect.objectContaining({
        email: dtoValido.email,
        dni: dtoValido.dni,
        rol: 'alumno',
        passwordHash: 'hash-de-prueba',
      }),
    );
    expect(repositorio.create.mock.calls[0][0]).not.toHaveProperty('password');
    expect(bcrypt.hash).toHaveBeenCalledWith('1234', 10);
    expect(resultado).not.toHaveProperty('passwordHash');
    expect(resultado).toMatchObject({ id: 1, email: dtoValido.email, rol: 'alumno' });
  });

  it('TC-02: rechaza el registro si el email ya existe', async () => {
    repositorio.findOneBy.mockResolvedValueOnce({ id: 9, email: dtoValido.email });

    const ejecucion = casoDeUso.ejecutar(dtoValido, 'alumno');
    await expect(ejecucion).rejects.toBeInstanceOf(ConflictException);
    await expect(ejecucion).rejects.toThrow(/email/i);
    expect(repositorio.save).not.toHaveBeenCalled();
  });

  it('TC-03: rechaza el registro si el DNI ya existe', async () => {
    repositorio.findOneBy.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 10, dni: dtoValido.dni });

    const ejecucion = casoDeUso.ejecutar(dtoValido, 'alumno');
    await expect(ejecucion).rejects.toBeInstanceOf(ConflictException);
    await expect(ejecucion).rejects.toThrow(/DNI/i);
    expect(repositorio.save).not.toHaveBeenCalled();
  });

  it('TC-01b: da de alta entrenadores con el rol recibido', async () => {
    repositorio.findOneBy.mockResolvedValue(null);

    const resultado = await casoDeUso.ejecutar(dtoValido, 'entrenador');

    expect(resultado).toMatchObject({ rol: 'entrenador' });
  });
});
