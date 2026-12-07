import { act, renderHook } from '@testing-library/react';
import { api } from '../../../api/cliente';
import type { Sesion } from '../../../dominio/modelos';
import { useGym } from './useGym';

jest.mock('../../../api/cliente', () => ({
  api: jest.fn(),
  mensajeDeError: (error: unknown) =>
    error instanceof Error ? error.message : 'Algo salió mal. Probá de nuevo.',
}));

const apiMock = api as unknown as jest.Mock;

const sesion: Sesion = {
  id: 1,
  estado: 'abierta',
  creada: '2026-01-10T09:00:00Z',
  prescripto: [
    {
      ejercicioId: 7,
      nombre: 'Sentadilla',
      grupoMuscular: 'Piernas',
      bloque: 'musculacion',
      series: 2,
      repMin: 8,
      repMax: 12,
      cargaObjetivo: 50,
      descanso: 60,
      incremento: 2.5,
    },
  ],
  series: [],
  seguimientos: [],
};

describe('useGym (TC-67)', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-01-10T10:00:00Z'));
    apiMock.mockReset();
    apiMock.mockImplementation(async (ruta: string) => {
      if (ruta === '/ejercicios') return [];
      if (ruta === '/molestias/mias') return [];
      if (ruta === '/sesiones/actual') return sesion;
      return undefined;
    });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('arranca el descanso al guardar la serie y lo descuenta cada segundo', async () => {
    const { result } = renderHook(() => useGym({ sesion, terminado: jest.fn() }));
    await act(async () => {});

    act(() => result.current.setRpe(8));
    await act(async () => {
      await result.current.guardar();
    });

    expect(apiMock).toHaveBeenCalledWith(
      '/sesiones/1/series',
      expect.objectContaining({
        method: 'POST',
        body: expect.objectContaining({ ejercicioId: 7, carga: 50, repeticiones: 12, rpe: 8 }),
      }),
    );
    expect(result.current.resta).toBe(60);

    act(() => {
      jest.advanceTimersByTime(10_000);
    });
    expect(result.current.resta).toBe(50);
  });

  it('permite saltar el descanso restante', async () => {
    const { result } = renderHook(() => useGym({ sesion, terminado: jest.fn() }));
    await act(async () => {});

    act(() => result.current.setRpe(7));
    await act(async () => {
      await result.current.guardar();
    });
    expect(result.current.resta).toBeGreaterThan(0);

    act(() => result.current.saltarDescanso());
    expect(result.current.resta).toBe(0);
  });

  it('no guarda la serie sin RPE', async () => {
    const { result } = renderHook(() => useGym({ sesion, terminado: jest.fn() }));
    await act(async () => {});

    await act(async () => {
      await result.current.guardar();
    });

    expect(result.current.error).toMatch(/RPE/i);
    expect(apiMock).not.toHaveBeenCalledWith('/sesiones/1/series', expect.anything());
  });

  it('con descanso 0 el temporizador no inicia', async () => {
    const sesionSinDescanso: Sesion = {
      ...sesion,
      prescripto: [{ ...sesion.prescripto[0], descanso: 0 }],
    };
    apiMock.mockImplementation(async (ruta: string) => {
      if (ruta === '/ejercicios') return [];
      if (ruta === '/molestias/mias') return [];
      if (ruta === '/sesiones/actual') return sesionSinDescanso;
      return undefined;
    });

    const { result } = renderHook(() =>
      useGym({ sesion: sesionSinDescanso, terminado: jest.fn() }),
    );
    await act(async () => {});

    act(() => result.current.setRpe(8));
    await act(async () => {
      await result.current.guardar();
    });

    expect(result.current.resta).toBe(0);
    act(() => {
      jest.advanceTimersByTime(5_000);
    });
    expect(result.current.resta).toBe(0);
  });
});
