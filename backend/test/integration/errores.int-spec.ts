import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  autorizacion,
  crearAlumnoVinculado,
  crearApp,
  crearUsuario,
  iniciarSesion,
  limpiarBase,
  servidor,
} from './helpers';

describe('Errores y permisos (integración)', () => {
  let app: INestApplication;
  let tokenEntrenador: string;
  let tokenAlumno: string;
  let tokenAlumnoSinAsistencia: string;
  let alumnoSinVinculoId: number;

  beforeAll(async () => {
    app = await crearApp();
    await limpiarBase(app);
    const base = await crearAlumnoVinculado(app);
    tokenEntrenador = base.tokenEntrenador;
    tokenAlumno = base.tokenAlumno;

    const otro = await crearUsuario(app, {
      email: 'sin.asistencia@test.com',
      dni: '30000002',
      rol: 'alumno',
    });
    alumnoSinVinculoId = otro.id;
    tokenAlumnoSinAsistencia = await iniciarSesion(app, otro.email);
  });

  afterAll(async () => {
    await app.close();
  });

  it('exige autenticación en las rutas protegidas', async () => {
    await request(servidor(app)).get('/alumnos').expect(401);
  });

  it('TC-66: sin asistencia no se puede iniciar la sesión', async () => {
    const res = await request(servidor(app))
      .post('/sesiones/iniciar')
      .set(autorizacion(tokenAlumnoSinAsistencia))
      .expect(403);
    expect(res.body.message).toMatch(/asistencia/i);
  });

  it('respeta los roles de cada ruta', async () => {
    await request(servidor(app))
      .get('/planes')
      .set(autorizacion(tokenAlumno))
      .expect(403);

    await request(servidor(app))
      .post('/ejercicios')
      .set(autorizacion(tokenAlumno))
      .send({ nombre: 'X', grupoMuscular: 'Y' })
      .expect(403);

    await request(servidor(app))
      .post('/planes')
      .set(autorizacion(tokenAlumno))
      .send({ nombre: 'X', dias: [] })
      .expect(403);

    await request(servidor(app))
      .post('/sesiones/iniciar')
      .set(autorizacion(tokenEntrenador))
      .expect(403);
  });

  it('TC-17: rechaza un link de video inválido', async () => {
    await request(servidor(app))
      .post('/ejercicios')
      .set(autorizacion(tokenEntrenador))
      .send({ nombre: 'Remo Test', grupoMuscular: 'Espalda', videoUrl: 'no-es-url' })
      .expect(400);
  });

  it('TC-22: rechaza un plan sin días', async () => {
    await request(servidor(app))
      .post('/planes')
      .set(autorizacion(tokenEntrenador))
      .send({ nombre: 'Plan vacío', dias: [] })
      .expect(400);
  });

  it('responde 404 para un plan inexistente', async () => {
    await request(servidor(app))
      .get('/planes/999999')
      .set(autorizacion(tokenEntrenador))
      .expect(404);
  });

  it('no permite ver el resumen de un alumno sin vínculo', async () => {
    await request(servidor(app))
      .get(`/alumnos/${alumnoSinVinculoId}/resumen`)
      .set(autorizacion(tokenEntrenador))
      .expect(403);
  });
});
