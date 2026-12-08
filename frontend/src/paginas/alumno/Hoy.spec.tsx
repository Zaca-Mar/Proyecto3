import '@testing-library/jest-dom';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { api } from '../../api/cliente';
import type { Ejercicio, PlanDelDia, Sesion, Sugerencia } from '../../dominio/modelos';
import Hoy from './Hoy';

jest.mock('../../api/cliente', () => ({
  api: jest.fn(),
  mensajeDeError: (error: unknown) =>
    error instanceof Error ? error.message : 'Algo salió mal. Probá de nuevo.',
}));

jest.mock('../../auth', () => ({
  useAuth: () => ({
    usuario: {
      id: 1,
      nombre: 'Lucas',
      apellido: 'Fernandez',
      email: 'lucas@fit.com',
      dni: '40000001',
      telefono: null,
      rol: 'alumno',
    },
  }),
}));

const apiMock = api as unknown as jest.Mock;

const ejercicio: Ejercicio = {
  id: 7,
  nombre: 'Sentadilla',
  grupoMuscular: 'Piernas',
  videoUrl: null,
  zonas: ['rodilla'],
  incremento: 2.5,
};

const planActivo: PlanDelDia = {
  plan: { id: 10, nombre: 'Fuerza 3 días', totalDias: 3 },
  dia: {
    id: 20,
    nombre: 'Día Piernas',
    orden: 0,
    ejercicios: [
      {
        id: 1,
        bloque: 'musculacion',
        series: 3,
        repMin: 8,
        repMax: 12,
        cargaObjetivo: 60,
        descanso: 90,
        ejercicioId: 7,
        ejercicio,
      },
    ],
  },
};

const sugerencias: Sugerencia[] = [
  {
    id: 1,
    ejercicioNombre: 'Sentadilla',
    accion: 'subir',
    carga: 62.5,
    repsObjetivo: 8,
    explicacion: 'Subir por RPE bajo',
    aviso: null,
    estado: 'aprobada',
    alumnoId: 1,
  },
  {
    id: 2,
    ejercicioNombre: 'Press Banca',
    accion: 'mantener',
    carga: 50,
    repsObjetivo: 10,
    explicacion: 'Pendiente de revisión',
    aviso: null,
    estado: 'pendiente',
    alumnoId: 1,
  },
  {
    id: 3,
    ejercicioNombre: 'Remo Barra',
    accion: 'subir',
    carga: 70,
    repsObjetivo: 8,
    explicacion: 'Rechazada por el entrenador',
    aviso: null,
    estado: 'rechazada',
    alumnoId: 1,
  },
];

describe('Hoy (TC-84 y TC-85)', () => {
  beforeEach(() => {
    apiMock.mockReset();
  });

  it('TC-84: centraliza rutina, sugerencias aprobadas/pendientes (oculta rechazadas), asistencia manual y reporte rápido de molestia', async () => {
    const user = userEvent.setup();
    const sesionIniciada: Sesion = {
      id: 55,
      estado: 'abierta',
      creada: '2026-12-08T10:00:00Z',
      prescripto: [],
      series: [],
      seguimientos: [],
    };
    apiMock.mockImplementation(async (ruta: string) => {
      if (ruta === '/planes/activo') return planActivo;
      if (ruta === '/asistencias/hoy') return { registrada: false };
      if (ruta === '/sesiones/actual') return null;
      if (ruta === '/sugerencias') return sugerencias;
      if (ruta === '/molestias/mias') return [];
      if (ruta === '/ejercicios') return [ejercicio];
      if (ruta === '/asistencias') return { ok: true };
      if (ruta === '/sesiones/iniciar') return sesionIniciada;
      return undefined;
    });

    const onEntrar = jest.fn();
    render(<Hoy onEntrar={onEntrar} />);

    await waitFor(() => expect(screen.getByText('Fuerza 3 días')).toBeInTheDocument());
    expect(screen.getByText('Día Piernas')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Registrá tu asistencia para empezar' })).toBeDisabled();

    // Sugerencias visibles: aprobada y pendiente; rechazada oculta
    expect(screen.getByText('Aprobada')).toBeInTheDocument();
    expect(screen.getByText('Pendiente')).toBeInTheDocument();
    expect(screen.queryByText('Remo Barra')).not.toBeInTheDocument();

    // Acción rápida: abrir modal de molestia sin iniciar sesión
    await user.click(screen.getByRole('button', { name: /reportar molestia/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));

    // Registrar asistencia manual habilita el inicio de musculación
    await user.click(screen.getByRole('button', { name: 'Registrar asistencia' }));
    expect(apiMock).toHaveBeenCalledWith('/asistencias', { method: 'POST' });
    expect(screen.getByText('Asistencia registrada')).toBeInTheDocument();

    const btnEmpezar = screen.getByRole('button', { name: 'Empezar musculación' });
    expect(btnEmpezar).toBeEnabled();
    await user.click(btnEmpezar);
    expect(apiMock).toHaveBeenCalledWith('/sesiones/iniciar', { method: 'POST' });
    expect(onEntrar).toHaveBeenCalledWith(sesionIniciada);
  });

  it('TC-84: si ya existe una sesión abierta ofrece Continuar entrenamiento sin iniciar otra', async () => {
    const user = userEvent.setup();
    const sesionAbierta: Sesion = {
      id: 77,
      estado: 'abierta',
      creada: '2026-12-08T09:00:00Z',
      prescripto: [],
      series: [],
      seguimientos: [],
    };
    apiMock.mockImplementation(async (ruta: string) => {
      if (ruta === '/planes/activo') return planActivo;
      if (ruta === '/asistencias/hoy') return { registrada: true };
      if (ruta === '/sesiones/actual') return sesionAbierta;
      if (ruta === '/sugerencias') return [];
      if (ruta === '/molestias/mias') return [];
      if (ruta === '/ejercicios') return [ejercicio];
      return undefined;
    });

    const onEntrar = jest.fn();
    render(<Hoy onEntrar={onEntrar} />);

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Continuar entrenamiento' })).toBeInTheDocument(),
    );
    await user.click(screen.getByRole('button', { name: 'Continuar entrenamiento' }));
    expect(onEntrar).toHaveBeenCalledWith(sesionAbierta);
    expect(apiMock).not.toHaveBeenCalledWith('/sesiones/iniciar', expect.anything());
  });

  it('TC-85: sin plan activo muestra mensaje informativo y no ofrece iniciar rutina', async () => {
    apiMock.mockImplementation(async (ruta: string) => {
      if (ruta === '/planes/activo') return { plan: null, dia: null };
      if (ruta === '/asistencias/hoy') return { registrada: false };
      if (ruta === '/sesiones/actual') return null;
      if (ruta === '/sugerencias') return [];
      if (ruta === '/molestias/mias') return [];
      if (ruta === '/ejercicios') return [];
      return undefined;
    });

    render(<Hoy onEntrar={jest.fn()} />);

    await waitFor(() => expect(screen.getByText('Todavía no tenés plan')).toBeInTheDocument());
    expect(screen.queryByRole('button', { name: /empezar musculación/i })).not.toBeInTheDocument();
  });
});
