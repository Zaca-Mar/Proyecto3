import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import GraficoMolestia from './GraficoMolestia';

describe('GraficoMolestia (TC-77)', () => {
  it('muestra aviso cuando no hay mediciones válidas', () => {
    render(<GraficoMolestia puntos={[{ fecha: '2026-01-01T10:00:00Z', magnitud: null }]} />);

    expect(screen.getByText('Sin mediciones de magnitud todavía.')).toBeInTheDocument();
  });

  it('ordena cronológicamente los puntos y colorea cada círculo según gravedad', () => {
    const { container } = render(
      <GraficoMolestia
        puntos={[
          { fecha: '2026-01-10T10:00:00Z', magnitud: 3 },
          { fecha: '2026-01-01T10:00:00Z', magnitud: 8 },
          { fecha: '2026-01-05T10:00:00Z', magnitud: 6 },
        ]}
      />,
    );

    expect(
      screen.getByRole('img', { name: 'Evolución de la magnitud de la molestia' }),
    ).toBeInTheDocument();

    const circulos = [...container.querySelectorAll('circle')];
    expect(circulos).toHaveLength(3);
    expect(circulos[0]).toHaveAttribute('fill', '#eb5757'); // 8 Severa
    expect(circulos[1]).toHaveAttribute('fill', '#f2994a'); // 6 Moderada
    expect(circulos[2]).toHaveAttribute('fill', '#f2c94c'); // 3 Leve
    expect(circulos[0].querySelector('title')?.textContent).toMatch(/8\/10 · Severa/);
    expect(circulos[1].querySelector('title')?.textContent).toMatch(/6\/10 · Moderada/);
    expect(circulos[2].querySelector('title')?.textContent).toMatch(/3\/10 · Leve/);
  });
});
