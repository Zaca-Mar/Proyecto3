import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { Serie } from '../../src/entrenamiento/entities/serie.entity';
import { Molestia } from '../../src/molestias/entities/molestia.entity';
import {
  autorizacion,
  crearAlumnoVinculado,
  crearApp,
  crearUsuario,
  iniciarSesion,
  limpiarBase,
  servidor,
} from './helpers';

describe('Nuevas US 26–28 (integración)', () => {
  let app: INestApplication;
  let tokenEntrenador: string;
  let tokenAlumno: string;
  let alumnoId: number;
  let ej1Id: number;
  let ej2Id: number;

  beforeAll(async () => {
    app = await crearApp();
    await limpiarBase(app);
    const base = await crearAlumnoVinculado(app);
    tokenEntrenador = base.tokenEntrenador;
    tokenAlumno = base.tokenAlumno;
    alumnoId = base.alumno.id;

    const e1 = await request(servidor(app))
      .post('/ejercicios')
      .set(autorizacion(tokenEntrenador))
      .send({
        nombre: 'Press Banca Integración',
        grupoMuscular: 'Pecho',
        zonas: ['hombro'],
        incremento: 2.5,
      })
      .expect(201);
    ej1Id = e1.body.id;

    const e2 = await request(servidor(app))
      .post('/ejercicios')
      .set(autorizacion(tokenEntrenador))
      .send({
        nombre: 'Remo Barra Integración',
        grupoMuscular: 'Espalda',
        zonas: ['lumbar'],
        incremento: 2.5,
      })
      .expect(201);
    ej2Id = e2.body.id;
  });

  afterAll(async () => {
    await app.close();
  });

  it('TC-78 (US26): el entrenador consulta molestias con seguimientos cronológicos solo de sus alumnos', async () => {
    const entrenadorB = await crearUsuario(app, {
      email: 'coach.b.n26@test.com',
      dni: '20000091',
      rol: 'entrenador',
    });
    const alumnoB = await crearUsuario(app, {
      email: 'alumno.b.n26@test.com',
      dni: '30000091',
      rol: 'alumno',
    });
    const tokenEntrenadorB = await iniciarSesion(app, entrenadorB.email);
    const tokenAlumnoB = await iniciarSesion(app, alumnoB.email);
    await request(servidor(app))
      .post('/vinculos')
      .set(autorizacion(tokenEntrenadorB))
      .send({ dni: alumnoB.dni })
      .expect(201);

    const mPropia = await request(servidor(app))
      .post('/molestias')
      .set(autorizacion(tokenAlumno))
      .send({ ejercicioId: ej1Id, zona: 'hombro', observacion: 'Tensión al bajar', nivel: 8 })
      .expect(201);

    await request(servidor(app))
      .post('/molestias')
      .set(autorizacion(tokenAlumnoB))
      .send({ ejercicioId: ej1Id, zona: 'hombro', observacion: 'Molestia ajena', nivel: 9 })
      .expect(201);

    const ds = app.get(DataSource);
    await ds
      .getRepository(Molestia)
      .update(mPropia.body.id, { creada: new Date(Date.now() - 10 * 60_000) });

    const plan = await request(servidor(app))
      .post('/planes')
      .set(autorizacion(tokenEntrenador))
      .send({
        nombre: 'Plan US26',
        alumnoId,
        dias: [
          {
            nombre: 'Día 1',
            ejercicios: [
              {
                ejercicioId: ej1Id,
                bloque: 'musculacion',
                series: 1,
                repMin: 8,
                repMax: 12,
                cargaObjetivo: 40,
                descanso: 60,
              },
            ],
          },
        ],
      })
      .expect(201);
    await request(servidor(app))
      .post(`/planes/${plan.body.plan.id}/asignar`)
      .set(autorizacion(tokenEntrenador))
      .send({ alumnoId })
      .expect(201);

    await request(servidor(app)).post('/asistencias').set(autorizacion(tokenAlumno)).expect(201);
    const s1 = await request(servidor(app))
      .post('/sesiones/iniciar')
      .set(autorizacion(tokenAlumno))
      .expect(201);
    await request(servidor(app))
      .post(`/sesiones/${s1.body.id}/series`)
      .set(autorizacion(tokenAlumno))
      .send({ ejercicioId: ej1Id, carga: 40, repeticiones: 10, rpe: 7 })
      .expect(201);
    await request(servidor(app))
      .post(`/molestias/${mPropia.body.id}/seguimiento`)
      .set(autorizacion(tokenAlumno))
      .send({ sesionId: s1.body.id, nivel: 7 })
      .expect(201);
    await request(servidor(app))
      .post(`/sesiones/${s1.body.id}/cerrar`)
      .set(autorizacion(tokenAlumno))
      .expect(201);

    // Segunda sesión para tener 2 puntos cronológicos en seguimientos
    const s2 = await request(servidor(app))
      .post('/sesiones/iniciar')
      .set(autorizacion(tokenAlumno))
      .expect(201);
    await request(servidor(app))
      .post(`/sesiones/${s2.body.id}/series`)
      .set(autorizacion(tokenAlumno))
      .send({ ejercicioId: ej1Id, carga: 40, repeticiones: 10, rpe: 7 })
      .expect(201);
    await request(servidor(app))
      .post(`/molestias/${mPropia.body.id}/seguimiento`)
      .set(autorizacion(tokenAlumno))
      .send({ sesionId: s2.body.id, nivel: 4 })
      .expect(201);
    await request(servidor(app))
      .post(`/sesiones/${s2.body.id}/cerrar`)
      .set(autorizacion(tokenAlumno))
      .expect(201);

    const res = await request(servidor(app))
      .get('/molestias')
      .set(autorizacion(tokenEntrenador))
      .expect(200);

    expect(res.body).toHaveLength(1);
    expect(res.body[0]).toMatchObject({
      id: mPropia.body.id,
      alumnoId,
      nivel: 8,
      leida: false,
    });
    expect(res.body[0].seguimientos.map((s: { nivel: number }) => s.nivel)).toEqual([7, 4]);

    await request(servidor(app))
      .get('/molestias')
      .set(autorizacion(tokenAlumno))
      .expect(403);
  });

  it('TC-79 (US27) y TC-82 (US28): cierre inmutable de sesión, historial preservado y revisión de sugerencias', async () => {
    const alumno2 = await crearUsuario(app, {
      email: 'alumno.n27@test.com',
      dni: '30000092',
      rol: 'alumno',
    });
    const tokenAlumno2 = await iniciarSesion(app, alumno2.email);
    await request(servidor(app))
      .post('/vinculos')
      .set(autorizacion(tokenEntrenador))
      .send({ dni: alumno2.dni })
      .expect(201);

    const coachAjeno = await crearUsuario(app, {
      email: 'coach.ajeno.n28@test.com',
      dni: '20000092',
      rol: 'entrenador',
    });
    const tokenCoachAjeno = await iniciarSesion(app, coachAjeno.email);

    const plan1 = await request(servidor(app))
      .post('/planes')
      .set(autorizacion(tokenEntrenador))
      .send({
        nombre: 'Plan Base US27/28',
        alumnoId: alumno2.id,
        dias: [
          {
            nombre: 'Día A',
            ejercicios: [
              {
                ejercicioId: ej1Id,
                bloque: 'musculacion',
                series: 2,
                repMin: 8,
                repMax: 12,
                cargaObjetivo: 40,
                descanso: 90,
              },
              {
                ejercicioId: ej2Id,
                bloque: 'musculacion',
                series: 2,
                repMin: 8,
                repMax: 12,
                cargaObjetivo: 50,
                descanso: 90,
              },
            ],
          },
        ],
      })
      .expect(201);

    await request(servidor(app))
      .post(`/planes/${plan1.body.plan.id}/asignar`)
      .set(autorizacion(tokenEntrenador))
      .send({ alumnoId: alumno2.id })
      .expect(201);

    await request(servidor(app)).post('/asistencias').set(autorizacion(tokenAlumno2)).expect(201);
    const sesion = await request(servidor(app))
      .post('/sesiones/iniciar')
      .set(autorizacion(tokenAlumno2))
      .expect(201);
    const sesionId = sesion.body.id;

    const s1 = await request(servidor(app))
      .post(`/sesiones/${sesionId}/series`)
      .set(autorizacion(tokenAlumno2))
      .send({ ejercicioId: ej1Id, carga: 40, repeticiones: 12, rpe: 7 })
      .expect(201);
    await request(servidor(app))
      .post(`/sesiones/${sesionId}/series`)
      .set(autorizacion(tokenAlumno2))
      .send({ ejercicioId: ej1Id, carga: 40, repeticiones: 12, rpe: 7 })
      .expect(201);

    await request(servidor(app))
      .post(`/sesiones/${sesionId}/series`)
      .set(autorizacion(tokenAlumno2))
      .send({ ejercicioId: ej2Id, carga: 50, repeticiones: 12, rpe: 8 })
      .expect(201);
    await request(servidor(app))
      .post(`/sesiones/${sesionId}/series`)
      .set(autorizacion(tokenAlumno2))
      .send({ ejercicioId: ej2Id, carga: 50, repeticiones: 12, rpe: 8 })
      .expect(201);

    const cierre = await request(servidor(app))
      .post(`/sesiones/${sesionId}/cerrar`)
      .set(autorizacion(tokenAlumno2))
      .expect(201);

    expect(cierre.body.sugerencias).toHaveLength(2);
    expect(cierre.body.sugerencias.every((s: { estado: string }) => s.estado === 'pendiente')).toBe(
      true,
    );

    // TC-79: inmutabilidad total al cerrar sesión
    await request(servidor(app))
      .post(`/sesiones/${sesionId}/series`)
      .set(autorizacion(tokenAlumno2))
      .send({ ejercicioId: ej1Id, carga: 45, repeticiones: 10, rpe: 8 })
      .expect(403);

    await request(servidor(app))
      .patch(`/series/${s1.body.id}`)
      .set(autorizacion(tokenAlumno2))
      .send({ carga: 99, repeticiones: 20, rpe: 9 })
      .expect(403);

    await request(servidor(app))
      .post(`/sesiones/${sesionId}/cerrar`)
      .set(autorizacion(tokenAlumno2))
      .expect(403);

    const serieEnBd = await app.get(DataSource).getRepository(Serie).findOneByOrFail({ id: s1.body.id });
    expect(serieEnBd).toMatchObject({ carga: 40, repeticiones: 12, rpe: 7 });

    // Reemplazo posterior de plan no altera el historial de la sesión cerrada
    const planNuevo = await request(servidor(app))
      .post('/planes')
      .set(autorizacion(tokenEntrenador))
      .send({
        nombre: 'Plan Nuevo 80kg',
        alumnoId: alumno2.id,
        dias: [
          {
            nombre: 'Día A',
            ejercicios: [
              {
                ejercicioId: ej1Id,
                bloque: 'musculacion',
                series: 3,
                repMin: 6,
                repMax: 8,
                cargaObjetivo: 80,
                descanso: 120,
              },
            ],
          },
        ],
      })
      .expect(201);
    await request(servidor(app))
      .post(`/planes/${planNuevo.body.plan.id}/asignar`)
      .set(autorizacion(tokenEntrenador))
      .send({ alumnoId: alumno2.id })
      .expect(201);

    const hist = await request(servidor(app))
      .get(`/historial/${ej1Id}`)
      .set(autorizacion(tokenAlumno2))
      .expect(200);
    expect(hist.body.historial[0].series[0]).toMatchObject({
      carga: 40,
      repeticiones: 12,
      rpe: 7,
    });

    // TC-82: revisión y aprobación/rechazo de sugerencias por el entrenador
    const pendientes = await request(servidor(app))
      .get('/sugerencias/pendientes')
      .set(autorizacion(tokenEntrenador))
      .expect(200);
    const delAlumno2 = pendientes.body.filter(
      (s: { alumnoId: number }) => s.alumnoId === alumno2.id,
    );
    expect(delAlumno2).toHaveLength(2);

    const pendientesAjeno = await request(servidor(app))
      .get('/sugerencias/pendientes')
      .set(autorizacion(tokenCoachAjeno))
      .expect(200);
    expect(pendientesAjeno.body).toEqual([]);

    await request(servidor(app))
      .get('/sugerencias/pendientes')
      .set(autorizacion(tokenAlumno2))
      .expect(403);

    const sug1Id = delAlumno2[0].id;
    const sug2Id = delAlumno2[1].id;

    const aprobada = await request(servidor(app))
      .patch(`/sugerencias/${sug1Id}`)
      .set(autorizacion(tokenEntrenador))
      .send({ estado: 'aprobada' })
      .expect(200);
    expect(aprobada.body.estado).toBe('aprobada');

    const rechazada = await request(servidor(app))
      .patch(`/sugerencias/${sug2Id}`)
      .set(autorizacion(tokenEntrenador))
      .send({ estado: 'rechazada' })
      .expect(200);
    expect(rechazada.body.estado).toBe('rechazada');

    const pendientesDespues = await request(servidor(app))
      .get('/sugerencias/pendientes')
      .set(autorizacion(tokenEntrenador))
      .expect(200);
    expect(pendientesDespues.body.some((s: { id: number }) => s.id === sug1Id || s.id === sug2Id)).toBe(
      false,
    );

    const miasAlumno = await request(servidor(app))
      .get('/sugerencias')
      .set(autorizacion(tokenAlumno2))
      .expect(200);
    expect(miasAlumno.body.find((s: { id: number }) => s.id === sug1Id)?.estado).toBe('aprobada');
    expect(miasAlumno.body.find((s: { id: number }) => s.id === sug2Id)?.estado).toBe('rechazada');

    // Validación de estado inválido y control de acceso por rol/vínculo
    await request(servidor(app))
      .patch(`/sugerencias/${sug1Id}`)
      .set(autorizacion(tokenEntrenador))
      .send({ estado: 'invalido' })
      .expect(400);

    await request(servidor(app))
      .patch(`/sugerencias/${sug1Id}`)
      .set(autorizacion(tokenCoachAjeno))
      .send({ estado: 'aprobada' })
      .expect(403);

    await request(servidor(app))
      .patch(`/sugerencias/${sug1Id}`)
      .set(autorizacion(tokenAlumno2))
      .send({ estado: 'aprobada' })
      .expect(403);
  });
});
