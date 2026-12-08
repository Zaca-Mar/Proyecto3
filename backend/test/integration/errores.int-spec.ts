import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { Ejercicio } from '../../src/catalogo/entities/ejercicio.entity';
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
  let alumnoSinVinculoDni: string;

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
    alumnoSinVinculoDni = otro.dni;
    tokenAlumnoSinAsistencia = await iniciarSesion(app, otro.email);
  });

  afterAll(async () => {
    await app.close();
  });

  it('TC-08: todos los endpoints protegidos exigen autenticación (401)', async () => {
    const protegidos: Array<['get' | 'post' | 'patch', string]> = [
      ['get', '/auth/yo'],
      ['get', '/auth/entrenadores'],
      ['post', '/auth/entrenadores'],
      ['get', '/ejercicios'],
      ['post', '/ejercicios'],
      ['get', '/asistencias/hoy'],
      ['post', '/asistencias'],
      ['get', '/estadisticas'],
      ['get', '/historial'],
      ['get', '/historial/1'],
      ['patch', '/series/1'],
      ['post', '/sesiones/iniciar'],
      ['get', '/sesiones/actual'],
      ['post', '/sesiones/1/series'],
      ['post', '/sesiones/1/cerrar'],
      ['get', '/sugerencias'],
      ['get', '/sugerencias/pendientes'],
      ['patch', '/sugerencias/1'],
      ['post', '/molestias'],
      ['post', '/molestias/1/seguimiento'],
      ['get', '/molestias/mias'],
      ['get', '/molestias'],
      ['patch', '/molestias/1/leida'],
      ['get', '/planes'],
      ['get', '/planes/activo'],
      ['get', '/planes/1'],
      ['post', '/planes'],
      ['post', '/planes/1/asignar'],
      ['post', '/vinculos'],
      ['get', '/alumnos'],
      ['get', '/alumnos/1/resumen'],
    ];

    for (const [metodo, ruta] of protegidos) {
      await request(servidor(app))[metodo](ruta).expect(401);
    }
  });

  it('TC-66: sin asistencia no se puede iniciar la sesión', async () => {
    const res = await request(servidor(app))
      .post('/sesiones/iniciar')
      .set(autorizacion(tokenAlumnoSinAsistencia))
      .expect(403);
    expect(res.body.message).toMatch(/asistencia/i);
  });

  it('TC-16: solo el entrenador crea ejercicios (403) y la tabla no cambia', async () => {
    const repo = app.get(DataSource).getRepository(Ejercicio);
    const antes = await repo.count();

    await request(servidor(app))
      .post('/ejercicios')
      .set(autorizacion(tokenAlumno))
      .send({ nombre: 'X', grupoMuscular: 'Y' })
      .expect(403);

    const despues = await repo.count();
    expect(despues).toBe(antes);
  });

  it('respeta los roles de cada ruta', async () => {
    await request(servidor(app))
      .get('/planes')
      .set(autorizacion(tokenAlumno))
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

  it('TC-14: rechaza un link de video inválido', async () => {
    await request(servidor(app))
      .post('/ejercicios')
      .set(autorizacion(tokenEntrenador))
      .send({ nombre: 'Remo Test', grupoMuscular: 'Espalda', videoUrl: 'no-es-url' })
      .expect(400);
  });

  it('TC-17: consulta y busca en el catálogo por texto parcial, grupo muscular y sin coincidencias', async () => {
    const catalogo = [
      { nombre: 'Press Banca', grupoMuscular: 'Pecho' },
      { nombre: 'Prensa 45', grupoMuscular: 'Piernas' },
      { nombre: 'Sentadilla Frontal', grupoMuscular: 'Piernas' },
    ];
    for (const ejercicio of catalogo) {
      await request(servidor(app))
        .post('/ejercicios')
        .set(autorizacion(tokenEntrenador))
        .send(ejercicio)
        .expect(201);
    }

    for (const token of [tokenEntrenador, tokenAlumno]) {
      const porTexto = await request(servidor(app))
        .get('/ejercicios')
        .query({ q: 'pre' })
        .set(autorizacion(token))
        .expect(200);
      expect(porTexto.body.map((e: { nombre: string }) => e.nombre)).toEqual([
        'Press Banca',
        'Prensa 45',
      ]);

      const porGrupo = await request(servidor(app))
        .get('/ejercicios')
        .query({ grupoMuscular: 'Piernas' })
        .set(autorizacion(token))
        .expect(200);
      expect(porGrupo.body.map((e: { nombre: string }) => e.nombre)).toEqual([
        'Prensa 45',
        'Sentadilla Frontal',
      ]);

      const vacia = await request(servidor(app))
        .get('/ejercicios')
        .query({ q: 'zzzz-inexistente' })
        .set(autorizacion(token))
        .expect(200);
      expect(vacia.body).toEqual([]);
    }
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

  it('TC-52: aislamiento de datos rol × recurso entre entrenadores y alumnos', async () => {
    const entrenador2 = await crearUsuario(app, {
      email: 'entrenador2@test.com',
      dni: '20000002',
      rol: 'entrenador',
    });
    const tokenE2 = await iniciarSesion(app, entrenador2.email);

    await request(servidor(app))
      .post('/vinculos')
      .set(autorizacion(tokenE2))
      .send({ dni: alumnoSinVinculoDni })
      .expect(201);

    const ejercicios = await request(servidor(app))
      .get('/ejercicios')
      .set(autorizacion(tokenE2))
      .expect(200);
    const ejercicioId = ejercicios.body[0].id;

    const planE2 = await request(servidor(app))
      .post('/planes')
      .set(autorizacion(tokenE2))
      .send({
        nombre: 'Plan Privado E2',
        alumnoId: alumnoSinVinculoId,
        dias: [
          {
            nombre: 'Día 1',
            ejercicios: [
              {
                ejercicioId,
                bloque: 'musculacion',
                series: 3,
                repMin: 8,
                repMax: 12,
                cargaObjetivo: 30,
                descanso: 60,
              },
            ],
          },
        ],
      })
      .expect(201);

    await request(servidor(app))
      .post(`/planes/${planE2.body.plan.id}/asignar`)
      .set(autorizacion(tokenE2))
      .send({ alumnoId: alumnoSinVinculoId })
      .expect(201);

    // Entrenador E1 no puede ver ni operar sobre alumno B ni plan de E2
    await request(servidor(app))
      .get(`/alumnos/${alumnoSinVinculoId}/resumen`)
      .set(autorizacion(tokenEntrenador))
      .expect(403);

    await request(servidor(app))
      .get(`/planes/${planE2.body.plan.id}`)
      .set(autorizacion(tokenEntrenador))
      .expect(404);

    await request(servidor(app))
      .post(`/planes/${planE2.body.plan.id}/asignar`)
      .set(autorizacion(tokenEntrenador))
      .send({ alumnoId: alumnoSinVinculoId })
      .expect(403);

    // Alumno A no puede consultar recursos de entrenador ni datos del alumno B
    await request(servidor(app))
      .get('/planes')
      .set(autorizacion(tokenAlumno))
      .expect(403);

    await request(servidor(app))
      .get(`/alumnos/${alumnoSinVinculoId}/resumen`)
      .set(autorizacion(tokenAlumno))
      .expect(403);

    const activoA = await request(servidor(app))
      .get('/planes/activo')
      .set(autorizacion(tokenAlumno))
      .expect(200);
    expect(activoA.body).toEqual({ plan: null, dia: null });

    const historialA = await request(servidor(app))
      .get('/historial')
      .set(autorizacion(tokenAlumno))
      .expect(200);
    expect(historialA.body.ejercicios).toEqual([]);
  });
});
