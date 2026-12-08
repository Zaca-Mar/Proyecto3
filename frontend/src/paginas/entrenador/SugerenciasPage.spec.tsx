import '@testing-library/jest-dom';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { api } from '../../api/cliente';
import type { Sugerencia } from '../../dominio/modelos';
import SugerenciasPage from './SugerenciasPage';

jest.mock('../../api/cliente', () => ({
  api: jest.fn(),
  mensajeDeError: (error: unknown) =>
    error instanceof Error ? error.message : 'Algo salió mal. Probá de nuevo.',
}));

const apiMock = api as unknown as jest.Mock;

const sugerencias: Sugerencia[] = [
  {
    id: 11,
    ejercicioNombre: 'Press Banca',
    accion: 'subir',
    carga: 62.5,
    repsObjetivo: 8,
    explicacion: 'Completaste el tope con RPE 7.',
    aviso: null,
    estado: 'pendiente',
    alumnoId: 5,
  },
  {
    id: 12,
    ejercicioNombre: 'Sentadilla',
    accion: 'mantener',
    carga: 80,
    repsObjetivo: 10,
    explicacion: 'Hay molestia reciente asociada.',
    aviso: 'Molestia reportada en rodilla',
    estado: 'pendiente',
    alumnoId: 7,
  },
];

describe('SugerenciasPage (TC-83)', () => {
  beforeEach(() => {
    apiMock.mockReset();
    apiMock.mockResolvedValue({});
  });

  it('muestra estado vacío cuando no hay sugerencias pendientes', () => {
    render(<SugerenciasPage sugerencias={[]} onRecargar={jest.fn()} />);

    expect(screen.getByText('No hay sugerencias pendientes')).toBeInTheDocument();
  });

  it('renderiza detalles y permite aprobar o rechazar cada sugerencia', async () => {
    const user = userEvent.setup();
    const onRecargar = jest.fn();

    render(<SugerenciasPage sugerencias={sugerencias} onRecargar={onRecargar} />);

    expect(screen.getByText('Press Banca')).toBeInTheDocument();
    expect(screen.getByText('62,5 kg')).toBeInTheDocument();
    expect(screen.getByText(/Molestia reportada en rodilla/)).toBeInTheDocument();

    const cardPress = screen.getByText('Press Banca').closest('article')!;
    await user.click(within(cardPress).getByRole('button', { name: 'Aprobar' }));
    expect(apiMock).toHaveBeenCalledWith('/sugerencias/11', {
      method: 'PATCH',
      body: { estado: 'aprobada' },
    });

    const cardSentadilla = screen.getByText('Sentadilla').closest('article')!;
    await user.click(within(cardSentadilla).getByRole('button', { name: 'Rechazar' }));
    expect(apiMock).toHaveBeenCalledWith('/sugerencias/12', {
      method: 'PATCH',
      body: { estado: 'rechazada' },
    });
    expect(onRecargar).toHaveBeenCalledTimes(2);
  });

  it('muestra error si falla el envío al backend', async () => {
    const user = userEvent.setup();
    apiMock.mockRejectedValueOnce(new Error('No autorizado'));

    render(<SugerenciasPage sugerencias={[sugerencias[0]]} onRecargar={jest.fn()} />);
    await user.click(screen.getByRole('button', { name: 'Aprobar' }));

    expect(screen.getByText(/No autorizado/)).toBeInTheDocument();
  });
});
