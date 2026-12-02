import { etiquetaDolor, severidadDolor } from '../../../dominio/modelos';

interface Props {
  nivel: number;
  onChange: (nivel: number) => void;
  ayuda?: string;
}

/** Deslizador 1-10 con color según la gravedad: amarillo, naranja o rojo. */
export default function SelectorNivelDolor({ nivel, onChange, ayuda }: Props) {
  const severidad = severidadDolor(nivel);

  return (
    <div className={`selector-dolor ${severidad}`}>
      <div className="fila">
        <span className="mu">{ayuda ?? 'Nivel de dolor'}</span>
        <span className={`nivel-badge ${severidad}`}>
          <b>{nivel}</b>/10 · {etiquetaDolor(nivel)}
        </span>
      </div>

      <input
        type="range"
        min={1}
        max={10}
        step={1}
        value={nivel}
        onChange={(e) => onChange(Number(e.target.value))}
        className={`slider-dolor ${severidad}`}
        aria-label="Nivel de dolor de 1 a 10"
      />

      <div className="escala-dolor mu" aria-hidden="true">
        <span>1</span>
        <span>4</span>
        <span>5</span>
        <span>7</span>
        <span>8</span>
        <span>10</span>
      </div>

      <div className="leyenda-dolor" aria-hidden="true">
        <span className="leve">1–4 Leve</span>
        <span className="moderado">5–7 Moderado</span>
        <span className="severo">8–10 Severo</span>
      </div>
    </div>
  );
}
