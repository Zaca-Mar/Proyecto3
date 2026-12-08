import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { Ejercicio } from '../../src/catalogo/entities/ejercicio.entity';
import { Sesion } from '../../src/entrenamiento/entities/sesion.entity';
import { crearApp, crearUsuario, iniciarSesion, limpiarBase, servidor } from './helpers';

jest.setTimeout(180000);

function percentil(valores: number[], p: number): number {
  const ordenados = [...valores].sort((a, b) => a - b);
  return ordenados[Math.ceil((p / 100) * ordenados.length) - 1];
}

describe('Rendimiento (TC-53, integración)', () => {
  const SESIONES = 2500;
  const SERIES_POR_SESION = 4;
  const MUESTRAS = 100;
  const LIMITE_MS = 1500;

  let app: INestApplication;
  let token: string;
  let alumnoId: number;
  let ejercicioId: number;

  beforeAll(async () => {
    app = await crearApp();
    await limpiarBase(app);
    const ds = app.get(DataSource);

    const alumno = await crearUsuario(app, {
      email: 'perf@test.com',
      dni: '40000001',
      rol: 'alumno',
    });
    alumnoId = alumno.id;
    token = await iniciarSesion(app, alumno.email);

    const ejercicios = ds.getRepository(Ejercicio);
    const ejercicio = await ejercicios.save(
      ejercicios.create({
        nombre: 'Ejercicio Perf',
        grupoMuscular: 'Piernas',
        zonas: ['rodilla'],
        incremento: 2.5,
      }),
    );
    ejercicioId = ejercicio.id;

    const sesiones = ds.getRepository(Sesion);
    const seriesPorSesion: Array<[number, number, number, number, number, number]> = [];

    for (let bloque = 0; bloque < SESIONES; bloque += 250) {
      const lote: Partial<Sesion>[] = [];
      for (let i = bloque; i < Math.min(bloque + 250, SESIONES); i += 1) {
        lote.push({
          alumnoId,
          planId: 1,
          diaId: 1,
          fecha: `20${20 + (i % 6)}-${String((i % 12) + 1).padStart(2, '0')}-${String(
            (i % 28) + 1,
          ).padStart(2, '0')}`,
          estado: 'cerrada',
          prescripto: [],
        });
      }
      const guardadas = await sesiones.save(sesiones.create(lote));
      for (const sesion of guardadas) {
        for (let n = 1; n <= SERIES_POR_SESION; n += 1) {
          seriesPorSesion.push([
            sesion.id,
            ejercicioId,
            n,
            40 + (sesion.id % 20),
            8 + (n % 5),
            7,
          ]);
        }
      }
    }

    for (let bloque = 0; bloque < seriesPorSesion.length; bloque += 1000) {
      await ds.query(
        'INSERT INTO serie (sesionId, ejercicioId, numero, carga, repeticiones, rpe) VALUES ?',
        [seriesPorSesion.slice(bloque, bloque + 1000)],
      );
    }
  });

  afterAll(async () => {
    await app.close();
  });

  it(`TC-53: estadísticas con ${SESIONES * SERIES_POR_SESION} series mantienen p95 < ${LIMITE_MS} ms en ${MUESTRAS} consultas`, async () => {
    const tiempos: number[] = [];
    let res: any;

    for (let i = 0; i < MUESTRAS; i += 1) {
      const inicio = Date.now();
      res = await request(servidor(app))
        .get('/estadisticas')
        .set({ Authorization: `Bearer ${token}` })
        .expect(200);
      tiempos.push(Date.now() - inicio);
    }

    const p95 = percentil(tiempos, 95);
    expect(res?.body.sesiones).toBe(SESIONES);
    expect(res?.body.series).toBe(SESIONES * SERIES_POR_SESION);
    expect(p95).toBeLessThan(LIMITE_MS);
    console.log(`TC-53 estadísticas: p95 ${p95} ms, máx ${Math.max(...tiempos)} ms`);
  });

  it(`TC-53: historial con ${SESIONES * SERIES_POR_SESION} series mantiene p95 < ${LIMITE_MS} ms en ${MUESTRAS} consultas`, async () => {
    const tiempos: number[] = [];
    let res: any;

    for (let i = 0; i < MUESTRAS; i += 1) {
      const inicio = Date.now();
      res = await request(servidor(app))
        .get(`/historial/${ejercicioId}`)
        .set({ Authorization: `Bearer ${token}` })
        .expect(200);
      tiempos.push(Date.now() - inicio);
    }

    const p95 = percentil(tiempos, 95);
    expect(res?.body.historial).toHaveLength(SESIONES);
    expect(p95).toBeLessThan(LIMITE_MS);
    console.log(`TC-53 historial: p95 ${p95} ms, máx ${Math.max(...tiempos)} ms`);
  });
});
