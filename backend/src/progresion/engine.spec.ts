import { sugerirCarga } from './engine';

const base = { repMin: 8, repMax: 12, incremento: 2.5 };
const s = (reps: number[], carga = 40, rpe = 7) =>
  reps.map((repeticiones) => ({ carga, repeticiones, rpe }));

describe('motor de doble progresión', () => {
  it('TC-44: con todas las series en el tope y RPE ≤ 8 sube la carga y vuelve al piso', () => {
    const r = sugerirCarga({ ...base, series: s([12, 12, 12]) });

    expect(r).toMatchObject({ accion: 'subir', carga: 42.5, repsObjetivo: 8 });
  });

  it('TC-45: dentro del rango mantiene la carga y busca una repetición más', () => {
    const r = sugerirCarga({ ...base, series: s([10, 9, 9], 40, 8) });

    expect(r).toMatchObject({ accion: 'mantener', carga: 40, repsObjetivo: 11 });
  });

  it('TC-46: una serie bajo el piso mantiene la carga', () => {
    const r = sugerirCarga({ ...base, series: s([10, 10, 6]) });

    expect(r).toMatchObject({ accion: 'mantener', carga: 40 });
  });

  it('TC-46: todas en el tope pero con RPE 10 nunca aumenta la carga', () => {
    const r = sugerirCarga({ ...base, series: s([12, 12, 12], 40, 10) });

    expect(r.accion).not.toBe('subir');
    expect(r.carga).toBe(40);
  });

  it('TC-71a: dos o más series bajo el mínimo reducen un incremento', () => {
    const r = sugerirCarga({ ...base, series: s([6, 6, 8]) });

    expect(r).toMatchObject({ accion: 'reducir', carga: 37.5 });
  });

  it('TC-71b: una sola serie bajo el mínimo no aplica la reducción', () => {
    const r = sugerirCarga({ ...base, series: s([6, 8, 8]) });

    expect(r).toMatchObject({ accion: 'mantener', carga: 40 });
  });

  it('sin historial mantiene la carga objetivo en 0', () => {
    const r = sugerirCarga({ ...base, series: [] });

    expect(r).toMatchObject({ accion: 'mantener', carga: 0 });
  });

  it('la explicación cita los datos (ejemplo del documento)', () => {
    expect(sugerirCarga({ ...base, series: s([12, 12, 12]) }).explicacion).toBe(
      'Hiciste 3 × 12 con 40 kg y RPE 7, por eso proponemos 42,5 kg y volver a 8 repeticiones.',
    );
  });

  it('con molestia agrega aviso y bloquea la subida', () => {
    const r = sugerirCarga({
      ...base,
      series: s([12, 12, 12]),
      molestiaReciente: true,
    });

    expect(r).toMatchObject({ accion: 'mantener', carga: 40 });
    expect(r.aviso).toBeDefined();
  });

  it('[DEFECTO TC-71c] un ejercicio de peso corporal no debe sugerir subir carga', () => {
    const r = sugerirCarga({ ...base, series: s([12, 12, 12], 0, 7) });

    expect(r.carga).toBe(0);
  });
});
