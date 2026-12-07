import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Ejercicio, MolestiaAlumno, Prescripto } from '../../../dominio/modelos';
import TarjetaEjercicioHoy from './TarjetaEjercicioHoy';

const ejercicio: Ejercicio = {
  id: 7,
  nombre: 'Sentadilla',
  grupoMuscular: 'Piernas',
  videoUrl: 'https://www.youtube.com/watch?v=abc',
  zonas: ['rodilla'],
  incremento: 2.5,
};

const prescripto: Prescripto = {
  id: 1,
  bloque: 'musculacion',
  series: 3,
  repMin: 8,
  repMax: 12,
  cargaObjetivo: 50,
  descanso: 90,
  ejercicioId: 7,
  ejercicio,
};

const molestia: MolestiaAlumno = {
  id: 1,
  alumnoId: 1,
  ejercicioId: 7,
  zona: 'rodilla',
  observacion: 'duele al bajar',
  nivel: 9,
  leida: false,
  creada: '2026-01-01T00:00:00Z',
  ejercicio,
};

function props(extra: Partial<React.ComponentProps<typeof TarjetaEjercicioHoy>> = {}) {
  return {
    prescripto,
    molestia: undefined,
    hecho: false,
    asistio: true,
    onAbrirMolestia: jest.fn(),
    onAlternarHecho: jest.fn(),
    ...extra,
  } as React.ComponentProps<typeof TarjetaEjercicioHoy>;
}

describe('TarjetaEjercicioHoy (TC-75)', () => {
  it('muestra el ejercicio, la prescripción y el link de video', () => {
    render(<TarjetaEjercicioHoy {...props()} />);

    expect(screen.getByRole('heading', { name: 'Sentadilla' })).toBeInTheDocument();
    expect(screen.getByText('3 series')).toBeInTheDocument();
    expect(screen.getByText(/3 × 8–12 reps · 50 kg · descanso 90 s/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /video/i })).toHaveAttribute(
      'href',
      'https://www.youtube.com/watch?v=abc',
    );
    expect(screen.getByRole('link', { name: /video/i })).toHaveAttribute('target', '_blank');
  });

  it('sin link de video no renderiza el botón de video', () => {
    render(
      <TarjetaEjercicioHoy
        {...props({
          prescripto: {
            ...prescripto,
            ejercicio: { ...ejercicio, videoUrl: null },
          },
        })}
      />,
    );

    expect(screen.queryByRole('link', { name: /video/i })).not.toBeInTheDocument();
  });

  it('muestra la molestia con su severidad y si fue leída', () => {
    render(<TarjetaEjercicioHoy {...props({ molestia })} />);

    expect(screen.getByText(/Molestia · rodilla/)).toBeInTheDocument();
    expect(screen.getByText('9/10')).toHaveClass('nivel-badge', 'severo');
    expect(screen.getByText('duele al bajar')).toBeInTheDocument();
    expect(screen.getByText('Sin leer por tu entrenador')).toBeInTheDocument();
  });

  it('en musculación no ofrece marcar hecho y permite reportar molestia', async () => {
    const onAbrirMolestia = jest.fn();
    render(<TarjetaEjercicioHoy {...props({ onAbrirMolestia })} />);

    expect(screen.queryByRole('button', { name: /marcar hecho/i })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /reportar molestia/i }));
    expect(onAbrirMolestia).toHaveBeenCalledTimes(1);
  });

  it('en movilidad permite marcar hecho solo con asistencia', async () => {
    const onAlternarHecho = jest.fn();
    const movilidad: Prescripto = { ...prescripto, bloque: 'movilidad' };
    const { rerender } = render(
      <TarjetaEjercicioHoy {...props({ prescripto: movilidad, asistio: false, onAlternarHecho })} />,
    );

    expect(screen.getByRole('button', { name: /marcar hecho/i })).toBeDisabled();

    rerender(
      <TarjetaEjercicioHoy {...props({ prescripto: movilidad, asistio: true, onAlternarHecho })} />,
    );
    await userEvent.click(screen.getByRole('button', { name: /marcar hecho/i }));
    expect(onAlternarHecho).toHaveBeenCalledTimes(1);
  });
});
