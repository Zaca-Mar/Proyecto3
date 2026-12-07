import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { Vinculo } from '../../src/usuarios/entities/vinculo.entity';
import { autorizacion, crearApp, crearUsuario, iniciarSesion, limpiarBase, servidor } from './helpers';

describe('Auth (integración)', () => {
  let app: INestApplication;
  let tokenAlumno: string;
  let tokenEntrenador: string;
  let tokenAdmin: string;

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
    tokenAlumno = login.body.token;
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

  it('TC-06: rechaza contraseña errónea y email inexistente con mensaje idéntico', async () => {
    const claveErronea = await request(servidor(app))
      .post('/auth/login')
      .send({ email: alumno.email, password: 'incorrecta' })
      .expect(401);

    const emailInexistente = await request(servidor(app))
      .post('/auth/login')
      .send({ email: 'nadie@test.com', password: '1234' })
      .expect(401);

    expect(claveErronea.body.message).toBe('Alguna o ambas de las credenciales son inválidas');
    expect(emailInexistente.body.message).toBe(claveErronea.body.message);
  });

  it('TC-07: rechaza login con datos omitidos (400)', async () => {
    await request(servidor(app))
      .post('/auth/login')
      .send({ password: alumno.password })
      .expect(400);

    await request(servidor(app))
      .post('/auth/login')
      .send({ email: alumno.email })
      .expect(400);
  });

  it('devuelve el usuario autenticado en /auth/yo y exige token', async () => {
    const yo = await request(servidor(app))
      .get('/auth/yo')
      .set(autorizacion(tokenAlumno))
      .expect(200);
    expect(yo.body).toMatchObject({ email: alumno.email, rol: 'alumno' });

    await request(servidor(app)).get('/auth/yo').expect(401);
  });

  it('TC-12: un alumno no puede vincular (403) y no se crea ningún vínculo', async () => {
    const vinculosAntes = await app.get(DataSource).getRepository(Vinculo).count();

    await request(servidor(app))
      .post('/vinculos')
      .set(autorizacion(tokenAlumno))
      .send({ dni: alumno.dni })
      .expect(403);

    const vinculosDespues = await app.get(DataSource).getRepository(Vinculo).count();
    expect(vinculosDespues).toBe(vinculosAntes);
  });

  it('TC-61/TC-05: el administrador registra un entrenador y otros roles reciben 403', async () => {
    await crearUsuario(app, {
      email: 'admin@test.com',
      dni: '10000001',
      rol: 'admin',
      nombre: 'Admin',
      apellido: 'Sistema',
    });
    tokenAdmin = await iniciarSesion(app, 'admin@test.com');

    const nuevoEntrenador = {
      email: 'coach.zeta@test.com',
      password: '32000111',
      nombre: 'Bruno',
      apellido: 'Zeta',
      dni: '32000111',
      telefono: '3535999001',
    };

    const creado = await request(servidor(app))
      .post('/auth/entrenadores')
      .set(autorizacion(tokenAdmin))
      .send(nuevoEntrenador)
      .expect(201);

    expect(creado.body).toMatchObject({
      email: nuevoEntrenador.email,
      nombre: nuevoEntrenador.nombre,
      apellido: nuevoEntrenador.apellido,
      dni: nuevoEntrenador.dni,
      rol: 'entrenador',
    });
    expect(creado.body).not.toHaveProperty('passwordHash');
    expect(creado.body).not.toHaveProperty('password');

    tokenEntrenador = await iniciarSesion(app, nuevoEntrenador.email, nuevoEntrenador.password);
    expect(tokenEntrenador).toEqual(expect.any(String));

    await request(servidor(app))
      .post('/auth/entrenadores')
      .set(autorizacion(tokenEntrenador))
      .send({ ...nuevoEntrenador, email: 'otro.coach@test.com', dni: '32000222' })
      .expect(403);

    await request(servidor(app))
      .post('/auth/entrenadores')
      .set(autorizacion(tokenAlumno))
      .send({ ...nuevoEntrenador, email: 'otro.coach2@test.com', dni: '32000333' })
      .expect(403);
  });

  it('TC-62: el administrador consulta el listado ordenado de entrenadores y otros roles reciben 403', async () => {
    await request(servidor(app))
      .post('/auth/entrenadores')
      .set(autorizacion(tokenAdmin))
      .send({
        email: 'coach.alfa@test.com',
        password: '32000444',
        nombre: 'Ana',
        apellido: 'Alfa',
        dni: '32000444',
        telefono: '3535999002',
      })
      .expect(201);

    const listado = await request(servidor(app))
      .get('/auth/entrenadores')
      .set(autorizacion(tokenAdmin))
      .expect(200);

    expect(listado.body).toHaveLength(2);
    expect(listado.body.map((e: { apellido: string }) => e.apellido)).toEqual(['Alfa', 'Zeta']);
    for (const item of listado.body) {
      expect(item).toMatchObject({ rol: 'entrenador' });
      expect(item).toHaveProperty('nombre');
      expect(item).toHaveProperty('email');
      expect(item).toHaveProperty('dni');
      expect(item).not.toHaveProperty('passwordHash');
      expect(item).not.toHaveProperty('password');
    }

    await request(servidor(app))
      .get('/auth/entrenadores')
      .set(autorizacion(tokenEntrenador))
      .expect(403);

    await request(servidor(app))
      .get('/auth/entrenadores')
      .set(autorizacion(tokenAlumno))
      .expect(403);
  });
});
