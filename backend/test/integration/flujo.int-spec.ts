import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { Asistencia } from '../../src/entrenamiento/entities/asistencia.entity';
import { Serie } from '../../src/entrenamiento/entities/serie.entity';
import { Sesion } from '../../src/entrenamiento/entities/sesion.entity';
import { Sugerencia } from '../../src/entrenamiento/entities/sugerencia.entity';
import { Molestia } from '../../src/molestias/entities/molestia.entity';
import { SeguimientoMolestia } from '../../src/molestias/entities/seguimiento-molestia.entity';
import {
  autorizacion,
  crearAlumnoVinculado,
  crearApp,
  crearUsuario,
  iniciarSesion,
  limpiarBase,
  servidor,
} from './helpers';

describe('Flujo entrenamiento (integración)', () => {
  let app: INestApplication;
  let tokenEntrenador: string;
  let tokenAlumno: string;
  let alumnoId: number;
  let ejercicioId: number;
  let planId: number;
  let sesionId: number;
  let prescriptoMusculacion: { ejercicioId: number; nombre: string; series: number };

  beforeAll(async () => {
    app = await crearApp();
    await limpiarBase(app);
    const base = await crearAlumnoVinculado(app);
    tokenEntrenador = base.tokenEntrenador;
    tokenAlumno = base.tokenAlumno;
    alumnoId = base.alumno.id;
  });

  afterAll(async () => {
    await app.close();
  });

  it('TC-13: el entrenador crea un ejercicio y aparece en el catálogo', async () => {
    const creado = await request(servidor(app))
      .post('/ejercicios')
      .set(autorizacion(tokenEntrenador))
      .send({
        nombre: 'Sentadilla Test',
        grupoMuscular: 'Piernas',
        videoUrl: 'https://www.youtube.com/watch?v=abc123',
      })
      .expect(201);

    ejercicioId = creado.body.id;
    expect(creado.body).toMatchObject({
      nombre: 'Sentadilla Test',
      incremento: 2.5,
      videoUrl: 'https://www.youtube.com/watch?v=abc123',
    });

    const lista = await request(servidor(app))
      .get('/ejercicios')
      .query({ q: 'sentadilla' })
      .set(autorizacion(tokenAlumno))
      .expect(200);
    expect(lista.body.some((e: { id: number }) => e.id === ejercicioId)).toBe(true);
  });

  it('TC-22/TC-23: crea un plan y lo asigna al alumno', async () => {
    const plan = await request(servidor(app))
      .post('/planes')
      .set(autorizacion(tokenEntrenador))
      .send({
        nombre: 'Plan Test',
        alumnoId,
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
                cargaObjetivo: 40,
                descanso: 90,
              },
            ],
          },
        ],
      })
      .expect(201);

    planId = plan.body.plan.id;
    expect(plan.body.advertencias).toEqual([]);

    const asignado = await request(servidor(app))
      .post(`/planes/${planId}/asignar`)
      .set(autorizacion(tokenEntrenador))
      .send({ alumnoId })
      .expect(201);
    expect(asignado.body.mensaje).toMatch(/anterior quedó inactivo/i);

    const resumen = await request(servidor(app))
      .get(`/alumnos/${alumnoId}/resumen`)
      .set(autorizacion(tokenEntrenador))
      .expect(200);
    expect(resumen.body.planActivo).toEqual({ id: planId, nombre: 'Plan Test' });
  });

  it('TC-29: alumno consulta plan vigente / plan del día (con y sin plan activo)', async () => {
    const activo = await request(servidor(app))
      .get('/planes/activo')
      .set(autorizacion(tokenAlumno))
      .expect(200);

    expect(activo.body.plan).toMatchObject({ id: planId, nombre: 'Plan Test' });
    expect(activo.body.dia.ejercicios).toHaveLength(1);
    expect(activo.body.dia.ejercicios[0]).toMatchObject({
      ejercicioId,
      series: 3,
      repMin: 8,
      repMax: 12,
      cargaObjetivo: 40,
    });

    const sinPlan = await crearUsuario(app, {
      email: 'sin.plan@test.com',
      dni: '30000099',
      rol: 'alumno',
    });
    const tokenSinPlan = await iniciarSesion(app, sinPlan.email);
    const vacio = await request(servidor(app))
      .get('/planes/activo')
      .set(autorizacion(tokenSinPlan))
      .expect(200);
    expect(vacio.body).toEqual({ plan: null, dia: null });
  });

  it('TC-63: lista planes y solo los alumnos vinculados del entrenador', async () => {
    const planes = await request(servidor(app))
      .get('/planes')
      .set(autorizacion(tokenEntrenador))
      .expect(200);
    expect(planes.body.map((p: { id: number }) => p.id)).toContain(planId);

    const alumnos = await request(servidor(app))
      .get('/alumnos')
      .set(autorizacion(tokenEntrenador))
      .expect(200);
    expect(alumnos.body.map((a: { id: number }) => a.id)).toEqual([alumnoId]);
  });

  it('TC-32/TC-66: registra la asistencia del día una sola vez', async () => {
    await request(servidor(app))
      .post('/asistencias')
      .set(autorizacion(tokenAlumno))
      .expect(201);

    const hoy = await request(servidor(app))
      .get('/asistencias/hoy')
      .set(autorizacion(tokenAlumno))
      .expect(200);
    expect(hoy.body).toEqual({ registrada: true });

    await request(servidor(app))
      .post('/asistencias')
      .set(autorizacion(tokenAlumno))
      .expect(409);
  });

  it('TC-31/TC-39: inicia sesión con el día del plan y reutiliza la abierta', async () => {
    const sesion = await request(servidor(app))
      .post('/sesiones/iniciar')
      .set(autorizacion(tokenAlumno))
      .expect(201);

    sesionId = sesion.body.id;
    expect(sesion.body.estado).toBe('abierta');
    expect(sesion.body.diaId).toEqual(expect.any(Number));
    prescriptoMusculacion = sesion.body.prescripto.find(
      (p: { bloque: string }) => p.bloque === 'musculacion',
    );
    expect(prescriptoMusculacion).toBeDefined();

    const otra = await request(servidor(app))
      .post('/sesiones/iniciar')
      .set(autorizacion(tokenAlumno))
      .expect(201);
    expect(otra.body.id).toBe(sesionId);
  });

  it('TC-33/TC-38: registra y edita series mientras la sesión está abierta', async () => {
    const creadas = [];
    for (let i = 0; i < 3; i += 1) {
      const serie = await request(servidor(app))
        .post(`/sesiones/${sesionId}/series`)
        .set(autorizacion(tokenAlumno))
        .send({
          ejercicioId: prescriptoMusculacion.ejercicioId,
          carga: 40,
          repeticiones: 12,
          rpe: 7,
        })
        .expect(201);
      creadas.push(serie.body);
    }
    expect(creadas.map((s) => s.numero)).toEqual([1, 2, 3]);

    const editada = await request(servidor(app))
      .patch(`/series/${creadas[0].id}`)
      .set(autorizacion(tokenAlumno))
      .send({ carga: 42, repeticiones: 12, rpe: 8 })
      .expect(200);
    expect(editada.body).toMatchObject({ id: creadas[0].id, carga: 42, rpe: 8 });
  });

  it('TC-37/TC-72/US19: cierra la sesión, genera sugerencias visibles y el entrenador las aprueba', async () => {
    const cierre = await request(servidor(app))
      .post(`/sesiones/${sesionId}/cerrar`)
      .set(autorizacion(tokenAlumno))
      .expect(201);

    expect(cierre.body.sesionId).toBe(sesionId);
    expect(cierre.body.sugerencias).toHaveLength(1);
    expect(cierre.body.sugerencias[0]).toMatchObject({ accion: 'subir', carga: 44.5 });

    const sugerenciasAlumno = await request(servidor(app))
      .get('/sugerencias')
      .set(autorizacion(tokenAlumno))
      .expect(200);
    expect(sugerenciasAlumno.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          sesionId,
          ejercicioId,
          accion: 'subir',
          carga: 44.5,
        }),
      ]),
    );

    const pendientes = await request(servidor(app))
      .get('/sugerencias/pendientes')
      .set(autorizacion(tokenEntrenador))
      .expect(200);
    const sugerencia = pendientes.body.find(
      (s: { sesionId: number }) => s.sesionId === sesionId,
    );
    expect(sugerencia).toBeDefined();

    const aprobada = await request(servidor(app))
      .patch(`/sugerencias/${sugerencia.id}`)
      .set(autorizacion(tokenEntrenador))
      .send({ estado: 'aprobada' })
      .expect(200);
    expect(aprobada.body.estado).toBe('aprobada');
  });

  it('US7/TC-47: calcula estadísticas de la sesión cerrada', async () => {
    const stats = await request(servidor(app))
      .get('/estadisticas')
      .set(autorizacion(tokenAlumno))
      .expect(200);

    expect(stats.body.sesiones).toBe(1);
    expect(stats.body.series).toBe(3);
    expect(stats.body.porEjercicio).toHaveLength(1);
    expect(stats.body.porEjercicio[0].puntos[0]).toMatchObject({ cargaMax: 42, series: 3 });
    expect(stats.body.mensaje).toBeNull();
  });

  it('TC-42: el historial devuelve el récord del ejercicio', async () => {
    const historial = await request(servidor(app))
      .get(`/historial/${ejercicioId}`)
      .set(autorizacion(tokenAlumno))
      .expect(200);

    expect(historial.body.record).toEqual({ carga: 42, repeticiones: 12 });
    expect(historial.body.historial).toHaveLength(1);
  });

  it('TC-50: consultar estadísticas e historial no modifica datos y no hay edición manual', async () => {
    const ds = app.get(DataSource);
    const contar = async () => ({
      sesiones: await ds.getRepository(Sesion).count(),
      series: await ds.getRepository(Serie).count(),
      asistencias: await ds.getRepository(Asistencia).count(),
      molestias: await ds.getRepository(Molestia).count(),
      sugerencias: await ds.getRepository(Sugerencia).count(),
    });

    const antes = await contar();

    await request(servidor(app)).get('/estadisticas').set(autorizacion(tokenAlumno)).expect(200);
    await request(servidor(app)).get('/historial').set(autorizacion(tokenAlumno)).expect(200);
    await request(servidor(app))
      .get(`/historial/${ejercicioId}`)
      .set(autorizacion(tokenAlumno))
      .expect(200);
    await request(servidor(app))
      .get(`/alumnos/${alumnoId}/resumen`)
      .set(autorizacion(tokenEntrenador))
      .expect(200);

    const despues = await contar();
    expect(despues).toEqual(antes);

    await request(servidor(app))
      .put('/estadisticas')
      .set(autorizacion(tokenAlumno))
      .send({ sesiones: 99 })
      .expect(404);
    await request(servidor(app))
      .patch(`/historial/${ejercicioId}`)
      .set(autorizacion(tokenAlumno))
      .send({ carga: 999 })
      .expect(404);
  });

  it('TC-51: el resumen semanal del entrenador incluye récords y asistencia (y 0 sin sesiones)', async () => {
    const resumen = await request(servidor(app))
      .get(`/alumnos/${alumnoId}/resumen`)
      .set(autorizacion(tokenEntrenador))
      .expect(200);

    expect(resumen.body).toMatchObject({
      esNuevo: false,
      asistenciaSemana: 1,
      asistenciaTotal: 1,
    });
    expect(resumen.body.ultimaSesion).toMatchObject({ id: sesionId });
    expect(resumen.body.records['Sentadilla Test']).toMatchObject({
      carga: 42,
      repeticiones: 12,
    });

    const nuevo = await crearUsuario(app, {
      email: 'alumno.nuevo.resumen@test.com',
      dni: '30000077',
      rol: 'alumno',
    });
    await request(servidor(app))
      .post('/vinculos')
      .set(autorizacion(tokenEntrenador))
      .send({ dni: nuevo.dni })
      .expect(201);

    const resumenNuevo = await request(servidor(app))
      .get(`/alumnos/${nuevo.id}/resumen`)
      .set(autorizacion(tokenEntrenador))
      .expect(200);
    expect(resumenNuevo.body).toMatchObject({
      esNuevo: true,
      asistenciaSemana: 0,
      asistenciaTotal: 0,
    });
  });

  it('TC-57/TC-58/TC-60: la molestia notifica solo al entrenador vinculado, sin alternativas, y se marca leída', async () => {
    const entrenador2 = await crearUsuario(app, {
      email: 'entrenador.ajeno@test.com',
      dni: '20000055',
      rol: 'entrenador',
    });
    const tokenE2 = await iniciarSesion(app, entrenador2.email);

    const creada = await request(servidor(app))
      .post('/molestias')
      .set(autorizacion(tokenAlumno))
      .send({
        ejercicioId,
        zona: 'rodilla',
        observacion: 'Dolor al bajar',
        nivel: 8,
      })
      .expect(201);

    expect(creada.body).toMatchObject({
      ejercicioId,
      zona: 'rodilla',
      observacion: 'Dolor al bajar',
      nivel: 8,
      leida: false,
    });
    expect(creada.body).not.toHaveProperty('alternativos');
    expect(creada.body).not.toHaveProperty('reemplazos');
    expect(creada.body).not.toHaveProperty('recomendaciones');

    const listaE1 = await request(servidor(app))
      .get('/molestias')
      .set(autorizacion(tokenEntrenador))
      .expect(200);
    expect(listaE1.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: creada.body.id,
          leida: false,
          nivel: 8,
          observacion: 'Dolor al bajar',
        }),
      ]),
    );

    const listaE2 = await request(servidor(app))
      .get('/molestias')
      .set(autorizacion(tokenE2))
      .expect(200);
    expect(listaE2.body).toEqual([]);

    const leida = await request(servidor(app))
      .patch(`/molestias/${creada.body.id}/leida`)
      .set(autorizacion(tokenEntrenador))
      .expect(200);
    expect(leida.body.leida).toBe(true);

    await request(servidor(app))
      .patch(`/molestias/${creada.body.id}/leida`)
      .set(autorizacion(tokenAlumno))
      .expect(403);
  });

  it('TC-69/TC-70: bloquea cierre con molestia previa pendiente y actualiza una sola evaluación por sesión', async () => {
    const alumno2 = await crearUsuario(app, {
      email: 'alumno.dolor@test.com',
      dni: '30000088',
      rol: 'alumno',
    });
    const tokenAlumno2 = await iniciarSesion(app, alumno2.email);

    await request(servidor(app))
      .post('/vinculos')
      .set(autorizacion(tokenEntrenador))
      .send({ dni: alumno2.dni })
      .expect(201);

    const plan2 = await request(servidor(app))
      .post('/planes')
      .set(autorizacion(tokenEntrenador))
      .send({
        nombre: 'Plan Revaluacion',
        alumnoId: alumno2.id,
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
                cargaObjetivo: 40,
                descanso: 60,
              },
            ],
          },
        ],
      })
      .expect(201);

    await request(servidor(app))
      .post(`/planes/${plan2.body.plan.id}/asignar`)
      .set(autorizacion(tokenEntrenador))
      .send({ alumnoId: alumno2.id })
      .expect(201);

    const molestiaPrevia = await request(servidor(app))
      .post('/molestias')
      .set(autorizacion(tokenAlumno2))
      .send({
        ejercicioId,
        zona: 'rodilla',
        observacion: 'Molestia previa',
        nivel: 7,
      })
      .expect(201);

    const ds = app.get(DataSource);
    await ds
      .getRepository(Molestia)
      .update(molestiaPrevia.body.id, { creada: new Date(Date.now() - 5 * 60_000) });

    await request(servidor(app)).post('/asistencias').set(autorizacion(tokenAlumno2)).expect(201);

    const sesion2 = await request(servidor(app))
      .post('/sesiones/iniciar')
      .set(autorizacion(tokenAlumno2))
      .expect(201);
    const s2Id = sesion2.body.id;

    for (let i = 0; i < 3; i += 1) {
      await request(servidor(app))
        .post(`/sesiones/${s2Id}/series`)
        .set(autorizacion(tokenAlumno2))
        .send({ ejercicioId, carga: 40, repeticiones: 10, rpe: 8 })
        .expect(201);
    }

    const bloqueo = await request(servidor(app))
      .post(`/sesiones/${s2Id}/cerrar`)
      .set(autorizacion(tokenAlumno2))
      .expect(400);
    expect(bloqueo.body.message).toMatch(/nivel de molestia/i);

    const sigueAbierta = await request(servidor(app))
      .get('/sesiones/actual')
      .set(autorizacion(tokenAlumno2))
      .expect(200);
    expect(sigueAbierta.body.estado).toBe('abierta');

    await request(servidor(app))
      .post(`/molestias/${molestiaPrevia.body.id}/seguimiento`)
      .set(autorizacion(tokenAlumno2))
      .send({ sesionId: s2Id, nivel: 0 })
      .expect(400);

    await request(servidor(app))
      .post(`/molestias/${molestiaPrevia.body.id}/seguimiento`)
      .set(autorizacion(tokenAlumno2))
      .send({ sesionId: s2Id, nivel: 11 })
      .expect(400);

    await request(servidor(app))
      .post(`/molestias/${molestiaPrevia.body.id}/seguimiento`)
      .set(autorizacion(tokenAlumno2))
      .send({ sesionId: s2Id, nivel: 6 })
      .expect(201);

    await request(servidor(app))
      .post(`/molestias/${molestiaPrevia.body.id}/seguimiento`)
      .set(autorizacion(tokenAlumno2))
      .send({ sesionId: s2Id, nivel: 4 })
      .expect(201);

    const seguimientos = await ds.getRepository(SeguimientoMolestia).findBy({
      molestiaId: molestiaPrevia.body.id,
      sesionId: s2Id,
    });
    expect(seguimientos).toHaveLength(1);
    expect(seguimientos[0].nivel).toBe(4);

    const cierreOk = await request(servidor(app))
      .post(`/sesiones/${s2Id}/cerrar`)
      .set(autorizacion(tokenAlumno2))
      .expect(201);
    expect(cierreOk.body.sesionId).toBe(s2Id);
  });
});
