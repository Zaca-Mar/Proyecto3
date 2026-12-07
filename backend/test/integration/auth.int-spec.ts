import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { autorizacion, crearApp, limpiarBase, servidor } from './helpers';

describe('Auth (integración)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await crearApp();
    await limpiarBase(app);
  });

  afterAll(async () => {
    await app.close();
  });

  const alumno = {
    email: 'nuevo@alumno.com',
    password: 'secreto123',
    nombre: 'Nuevo',
    apellido: 'Alumno',
    dni: '35000111',
    telefono: '3535111222',
  };

  it('TC-05: registra un alumno y luego inicia sesión con sus credenciales', async () => {
    const registro = await request(servidor(app))
      .post('/auth/registro')
      .send(alumno)
      .expect(201);

    expect(registro.body).toMatchObject({ email: alumno.email, rol: 'alumno' });
    expect(registro.body).not.toHaveProperty('passwordHash');
    expect(registro.body).not.toHaveProperty('password');

    const login = await request(servidor(app))
      .post('/auth/login')
      .send({ email: alumno.email, password: alumno.password })
      .expect(201);

    expect(login.body.token).toEqual(expect.any(String));
    expect(login.body.usuario).toMatchObject({
      email: alumno.email,
      nombre: alumno.nombre,
      apellido: alumno.apellido,
      dni: alumno.dni,
      rol: 'alumno',
    });
  });

  it('TC-02: rechaza un email ya registrado', async () => {
    await request(servidor(app))
      .post('/auth/registro')
      .send({ ...alumno, dni: '35000222' })
      .expect(409);
  });

  it('TC-03: rechaza un DNI ya registrado', async () => {
    await request(servidor(app))
      .post('/auth/registro')
      .send({ ...alumno, email: 'otro@alumno.com' })
      .expect(409);
  });

  it('TC-04: rechaza un registro con email inválido', async () => {
    await request(servidor(app))
      .post('/auth/registro')
      .send({ ...alumno, email: 'sin-arroba', dni: '35000333' })
      .expect(400);
  });

  it('TC-06: rechaza una contraseña incorrecta', async () => {
    await request(servidor(app))
      .post('/auth/login')
      .send({ email: alumno.email, password: 'incorrecta' })
      .expect(401);
  });

  it('TC-07: rechaza un email inexistente', async () => {
    await request(servidor(app))
      .post('/auth/login')
      .send({ email: 'nadie@test.com', password: '1234' })
      .expect(401);
  });

  it('TC-12: devuelve el usuario autenticado y exige token', async () => {
    const token = await request(servidor(app))
      .post('/auth/login')
      .send({ email: alumno.email, password: alumno.password })
      .expect(201)
      .then((r) => r.body.token as string);

    const yo = await request(servidor(app))
      .get('/auth/yo')
      .set(autorizacion(token))
      .expect(200);
    expect(yo.body).toMatchObject({ email: alumno.email, rol: 'alumno' });

    await request(servidor(app)).get('/auth/yo').expect(401);
  });
});
