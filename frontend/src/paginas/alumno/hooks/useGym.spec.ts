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

  it('TC-79 (US27): terminar() bloquea el cierre si hay una molestia previa sin revaluar al completar las series', async () => {
    const terminado = jest.fn();
    const sesionCompleta: Sesion = {
      ...sesion,
      series: [
        { id: 10, ejercicioId: 7, numero: 1, carga: 50, repeticiones: 10, rpe: 8 },
        { id: 11, ejercicioId: 7, numero: 2, carga: 50, repeticiones: 10, rpe: 8 },
      ],
      seguimientos: [],
    };
    const molestiaPrevia = {
      id: 99,
      alumnoId: 1,
      ejercicioId: 7,
      zona: 'rodilla',
      observacion: 'dolor previo',
      nivel: 6,
      leida: false,
      creada: '2026-01-05T09:00:00Z',
      ejercicio: {
        id: 7,
        nombre: 'Sentadilla',
        grupoMuscular: 'Piernas',
        videoUrl: null,
        zonas: ['rodilla'],
        incremento: 2.5,
      },
    };
    apiMock.mockImplementation(async (ruta: string) => {
      if (ruta === '/ejercicios') return [];
      if (ruta === '/molestias/mias') return [molestiaPrevia];
      if (ruta === '/sesiones/actual') return sesionCompleta;
      return undefined;
    });

    const { result } = renderHook(() => useGym({ sesion: sesionCompleta, terminado }));
    await act(async () => {});

    await act(async () => {
      await result.current.terminar();
    });

    expect(apiMock).not.toHaveBeenCalledWith('/sesiones/1/cerrar', expect.anything());
    expect(terminado).not.toHaveBeenCalled();
    expect(result.current.evaluacion?.molestia.id).toBe(99);
    expect(result.current.error).toMatch(/Antes de cerrar/i);
  });

  it('TC-79 (US27): terminar() cierra la sesión cuando las molestias previas ya están evaluadas', async () => {
    const terminado = jest.fn();
    const sesionLista: Sesion = {
      ...sesion,
      series: [
        { id: 10, ejercicioId: 7, numero: 1, carga: 50, repeticiones: 10, rpe: 8 },
        { id: 11, ejercicioId: 7, numero: 2, carga: 50, repeticiones: 10, rpe: 8 },
      ],
      seguimientos: [
        {
          id: 50,
          molestiaId: 99,
          alumnoId: 1,
          ejercicioId: 7,
          sesionId: 1,
          nivel: 4,
          creada: '2026-01-10T09:30:00Z',
        },
      ],
    };

    const { result } = renderHook(() => useGym({ sesion: sesionLista, terminado }));
    await act(async () => {});

    await act(async () => {
      await result.current.terminar();
    });

    expect(apiMock).toHaveBeenCalledWith('/sesiones/1/cerrar', { method: 'POST' });
    expect(terminado).toHaveBeenCalledTimes(1);
  });
});
