import { colorMagnitud, etiquetaMagnitud, MAGNITUD_MAX } from '../../../dominio/magnitud';

export interface PuntoMolestia {
  /** Fecha ISO (o cualquier string que Date entienda). */
  fecha: string;
  magnitud: number | null;
}

interface Props {
  puntos: PuntoMolestia[];
  alto?: number;
  className?: string;
}

const ANCHO = 320;
const MARGEN = { izq: 24, der: 12, arriba: 10, abajo: 22 };
const TEXTO = '#8a918c';
const GRILLA = 'rgba(255,255,255,0.08)';

function fechaCorta(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' });
}

/**
 * Evolución de la magnitud de una molestia. Cada punto toma el color de su
 * magnitud y cada tramo el del punto al que llega. Los puntos van equiespaciados.
 */
export default function GraficoMolestia({ puntos, alto = 110, className }: Props) {
  const datos = puntos
    .filter((p): p is { fecha: string; magnitud: number } => typeof p.magnitud === 'number')
    .sort((a, b) => new Date(a.fecha).getTime() - new Date(b.fecha).getTime());

  if (datos.length === 0) {
    return <div className={className}>Sin mediciones de magnitud todavía.</div>;
  }

  const anchoUtil = ANCHO - MARGEN.izq - MARGEN.der;
  const altoUtil = alto - MARGEN.arriba - MARGEN.abajo;
  const x = (i: number) =>
    MARGEN.izq + (datos.length === 1 ? anchoUtil / 2 : (i / (datos.length - 1)) * anchoUtil);
  const y = (m: number) => MARGEN.arriba + altoUtil - (m / MAGNITUD_MAX) * altoUtil;

  return (
    <svg
      className={className}
      viewBox={`0 0 ${ANCHO} ${alto}`}
      width="100%"
      role="img"
      aria-label="Evolución de la magnitud de la molestia"
    >
      {[0, 5, 10].map((v) => (
        <g key={v}>
          <line x1={MARGEN.izq} x2={ANCHO - MARGEN.der} y1={y(v)} y2={y(v)} stroke={GRILLA} />
          <text x={MARGEN.izq - 6} y={y(v) + 3} fontSize="9" textAnchor="end" fill={TEXTO}>
            {v}
          </text>
        </g>
      ))}

      {datos.slice(1).map((p, i) => (
        <line
          key={`t${i}`}
          x1={x(i)}
          y1={y(datos[i].magnitud)}
          x2={x(i + 1)}
          y2={y(p.magnitud)}
          stroke={colorMagnitud(p.magnitud)}
          strokeWidth={2.5}
          strokeLinecap="round"
        />
      ))}

      {datos.map((p, i) => (
        <circle key={`p${i}`} cx={x(i)} cy={y(p.magnitud)} r={4.5} fill={colorMagnitud(p.magnitud)}>
          <title>{`${fechaCorta(p.fecha)} · ${p.magnitud}/10 · ${etiquetaMagnitud(p.magnitud)}`}</title>
        </circle>
      ))}

      <text x={x(0)} y={alto - 6} fontSize="9" textAnchor={datos.length === 1 ? 'middle' : 'start'} fill={TEXTO}>
        {fechaCorta(datos[0].fecha)}
      </text>
      {datos.length > 1 && (
        <text x={x(datos.length - 1)} y={alto - 6} fontSize="9" textAnchor="end" fill={TEXTO}>
          {fechaCorta(datos[datos.length - 1].fecha)}
        </text>
      )}
    </svg>
  );
}
