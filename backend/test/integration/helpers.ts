import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../../src/app.module';
import { Rol, Usuario } from '../../src/usuarios/entities/usuario.entity';

export async function crearApp(): Promise<INestApplication> {
  const modulo = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = modulo.createNestApplication();
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  await app.init();
  return app;
}

export async function limpiarBase(app: INestApplication): Promise<void> {
  await app.get(DataSource).synchronize(true);
}

export function servidor(app: INestApplication) {
  return app.getHttpServer();
}

export function autorizacion(token: string) {
  return { Authorization: `Bearer ${token}` };
}

export async function crearUsuario(
  app: INestApplication,
  datos: {
    email: string;
    dni: string;
    rol: Rol;
    nombre?: string;
    apellido?: string;
    telefono?: string;
    password?: string;
  },
): Promise<Usuario> {
  const repo = app.get(DataSource).getRepository(Usuario);
  return repo.save(
    repo.create({
      email: datos.email,
      dni: datos.dni,
      rol: datos.rol,
      nombre: datos.nombre ?? 'Nombre',
      apellido: datos.apellido ?? 'Apellido',
      telefono: datos.telefono ?? '3535000000',
      passwordHash: await bcrypt.hash(datos.password ?? '1234', 4),
    }),
  );
}

export async function iniciarSesion(
  app: INestApplication,
  email: string,
  password = '1234',
): Promise<string> {
  const res = await request(servidor(app))
    .post('/auth/login')
    .send({ email, password })
    .expect(201);
  return res.body.token;
}

export async function crearAlumnoVinculado(app: INestApplication) {
  const entrenador = await crearUsuario(app, {
    email: 'entrenador@test.com',
    dni: '20000001',
    rol: 'entrenador',
    nombre: 'Eva',
    apellido: 'Coach',
  });
  const alumno = await crearUsuario(app, {
    email: 'alumno@test.com',
    dni: '30000001',
    rol: 'alumno',
    nombre: 'Ana',
    apellido: 'Alumna',
  });
  const tokenEntrenador = await iniciarSesion(app, entrenador.email);
  const tokenAlumno = await iniciarSesion(app, alumno.email);
  await request(servidor(app))
    .post('/vinculos')
    .set(autorizacion(tokenEntrenador))
    .send({ dni: alumno.dni })
    .expect(201);
  return { entrenador, alumno, tokenEntrenador, tokenAlumno };
}
