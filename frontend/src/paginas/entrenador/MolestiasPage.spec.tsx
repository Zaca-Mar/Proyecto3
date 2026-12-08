import '@testing-library/jest-dom';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { api } from '../../api/cliente';
import type { MolestiaEntrenador } from '../../dominio/modelos';
import MolestiasPage from './MolestiasPage';

jest.mock('../../api/cliente', () => ({
  api: jest.fn(),
  mensajeDeError: (error: unknown) =>
    error instanceof Error ? error.message : 'Algo salió mal. Probá de nuevo.',
}));

const apiMock = api as unknown as jest.Mock;

type MolestiaConSeguimientos = MolestiaEntrenador & {
  seguimientos?: { nivel: number; creada: string }[];
};

const molestias: MolestiaConSeguimientos[] = [
  // Bruno: 1 sin leer, mayor dolor actual 9 (por seguimiento)
  {
    id: 1,
    alumno: 'Bruno Diaz',
    alumnoId: 10,
    ejercicio: 'Sentadilla',
    ejercicioId: 101,
    zona: 'rodilla',
    observacion: 'Molestia al bajar profundo',
    nivel: 6,
    leida: false,
    creada: '2026-01-05T10:00:00Z',
    seguimientos: [{ nivel: 9, creada: '2026-01-06T10:00:00Z' }],
  },
  // Ana: 2 sin leer, mayor dolor actual 6 (va primera por tener más sin leer)
  {
    id: 2,
    alumno: 'Ana Perez',
    alumnoId: 20,
    ejercicio: 'Press banca',
    ejercicioId: 102,
    zona: 'hombro',
    observacion: 'Tirón al despegar',
    nivel: 8,
    leida: false,
    creada: '2026-01-01T10:00:00Z',
    seguimientos: [{ nivel: 5, creada: '2026-01-04T10:00:00Z' }],
  },
  {
    id: 3,
    alumno: 'Ana Perez',
    alumnoId: 20,
    ejercicio: 'Remo',
    ejercicioId: 103,
    zona: 'lumbar',
    observacion: 'Sobrecarga leve',
    nivel: 6,
    leida: false,
    creada: '2026-01-02T10:00:00Z',
    seguimientos: [],
  },
  // Carla: 1 sin leer, dolor 4 (va tercera, detrás de Bruno)
  {
    id: 4,
    alumno: 'Carla Gomez',
    alumnoId: 30,
    ejercicio: 'Curl bíceps',
    ejercicioId: 104,
    zona: 'codo',
    observacion: 'Molestia leve',
    nivel: 4,
    leida: false,
    creada: '2026-01-03T10:00:00Z',
    seguimientos: [],
  },
  // Diego: 0 sin leer (oculto en el filtro por defecto)
  {
    id: 5,
    alumno: 'Diego Sosa',
    alumnoId: 40,
    ejercicio: 'Estocadas',
    ejercicioId: 105,
    zona: 'cadera',
    observacion: 'Ya resuelto',
    nivel: 5,
    leida: true,
    creada: '2026-01-01T10:00:00Z',
    seguimientos: [],
  },
];

describe('MolestiasPage (TC-76 y TC-77)', () => {
  beforeEach(() => {
    apiMock.mockReset();
    apiMock.mockResolvedValue({});
  });

  it('TC-76: agrupa por alumno ordenado por sin leer y mayor dolor actual, filtra y busca por nombre', async () => {
    const user = userEvent.setup();
    render(<MolestiasPage molestias={molestias} onVerAlumno={jest.fn()} onRecargar={jest.fn()} />);

    const tarjetas = document.querySelectorAll('article.molestia-card');
    expect(tarjetas).toHaveLength(3);
    expect(within(tarjetas[0] as HTMLElement).getByText('Ana Perez')).toBeInTheDocument();
    expect(within(tarjetas[1] as HTMLElement).getByText('Bruno Diaz')).toBeInTheDocument();
    expect(within(tarjetas[2] as HTMLElement).getByText('Carla Gomez')).toBeInTheDocument();
    expect(screen.queryByText('Diego Sosa')).not.toBeInTheDocument();

    // Cambiar filtro a todos los alumnos
    await user.click(screen.getByRole('button', { name: 'Con molestias sin leer' }));
    expect(screen.getByRole('button', { name: 'Todos los alumnos' })).toBeInTheDocument();
    expect(screen.getByText('Diego Sosa')).toBeInTheDocument();

    // Buscar por nombre
    await user.type(screen.getByRole('textbox', { name: 'Buscar alumno' }), 'diego');
    expect(document.querySelectorAll('article.molestia-card')).toHaveLength(1);
    expect(screen.getByText('Diego Sosa')).toBeInTheDocument();
  });

  it('TC-77: muestra detalle con gráfico de evolución, tendencia, marca como leída y redirige al planificador', async () => {
    const user = userEvent.setup();
    const onVerAlumno = jest.fn();
    const onRecargar = jest.fn();

    render(<MolestiasPage molestias={molestias} onVerAlumno={onVerAlumno} onRecargar={onRecargar} />);

    const cardBruno = screen.getByText('Bruno Diaz').closest('article')!;
    await user.click(within(cardBruno).getByRole('button', { name: 'Ver molestias' }));

    expect(screen.getByText('rodilla')).toBeInTheDocument();
    expect(screen.getByText('9/10 · Severa')).toBeInTheDocument();
    expect(screen.getByText('Sin leer')).toBeInTheDocument();
    expect(screen.getByText(/Sentadilla/)).toBeInTheDocument();
    expect(screen.getByText(/Molestia al bajar profundo/)).toBeInTheDocument();
    expect(screen.getByText(/subiendo/)).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: 'Evolución de la magnitud de la molestia' }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/reemplazar por/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Marcar como leída' }));
    expect(apiMock).toHaveBeenCalledWith('/molestias/1/leida', { method: 'PATCH' });
    expect(onRecargar).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Ver alumno y armar plan' }));
    expect(onVerAlumno).toHaveBeenCalledWith(10);
  });
});
