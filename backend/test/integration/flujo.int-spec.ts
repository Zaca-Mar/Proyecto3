import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { autorizacion, crearAlumnoVinculado, crearApp, limpiarBase, servidor } from './helpers';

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

  it('TC-13/TC-16: el entrenador crea un ejercicio y aparece en el catálogo', async () => {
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
    expect(creado.body).toMatchObject({ nombre: 'Sentadilla Test', incremento: 2.5 });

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

  it('TC-29/TC-51: lista planes y alumnos del entrenador', async () => {
    const planes = await request(servidor(app))
      .get('/planes')
      .set(autorizacion(tokenEntrenador))
      .expect(200);
    expect(planes.body.map((p: { id: number }) => p.id)).toContain(planId);

    const alumnos = await request(servidor(app))
      .get('/alumnos')
      .set(autorizacion(tokenEntrenador))
      .expect(200);
    expect(alumnos.body.map((a: { id: number }) => a.id)).toContain(alumnoId);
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

  it('TC-37/US19: cierra la sesión y el entrenador aprueba la sugerencia', async () => {
    const cierre = await request(servidor(app))
      .post(`/sesiones/${sesionId}/cerrar`)
      .set(autorizacion(tokenAlumno))
      .expect(201);

    expect(cierre.body.sesionId).toBe(sesionId);
    expect(cierre.body.sugerencias).toHaveLength(1);
    expect(cierre.body.sugerencias[0]).toMatchObject({ accion: 'subir', carga: 44.5 });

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

  it('TC-63: el resumen del alumno incluye récords y la última sesión', async () => {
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
  });
});
