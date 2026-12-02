import { useState } from 'react';
import { api, mensajeDeError } from '../../../api/cliente';
import {
  etiquetaDolor,
  severidadDolor,
  type MolestiaAlumno,
} from '../../../dominio/modelos';
import SelectorNivelDolor from './SelectorNivelDolor';

interface Props {
  molestia: MolestiaAlumno;
  ejercicioNombre: string;
  sesionId: number;
  onGuardado: () => void;
}

/**
 * Seguimiento obligatorio: al terminar la última serie de un ejercicio con
 * molestia, el alumno registra cómo está el dolor para ver la evolución.
 */
export default function ModalNivelMolestia({
  molestia,
  ejercicioNombre,
  sesionId,
  onGuardado,
}: Props) {
  const [nivel, setNivel] = useState(molestia.nivel ?? 5);
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);

  async function guardar() {
    setError('');
    setGuardando(true);
    try {
      await api(`/molestias/${molestia.id}/seguimiento`, {
        method: 'POST',
        body: { nivel, sesionId },
      });
      onGuardado();
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="fondo" role="dialog" aria-modal="true">
      <div className="hoja">
        <div className="mu">Seguimiento de molestia</div>
        <h1>¿Cómo sigue el dolor?</h1>
        <p className="mu">
          Terminaste las series de <b>{ejercicioNombre}</b>. Registrá cómo está tu molestia de{' '}
          {molestia.zona} para que puedas ver cómo evoluciona.
        </p>

        <div className="card">
          <span className="mu">Reporte original</span>
          <div className="fila" style={{ justifyContent: 'flex-start', marginTop: 6 }}>
            <span className={`nivel-badge ${severidadDolor(molestia.nivel)}`}>
              {molestia.nivel}/10 · {etiquetaDolor(molestia.nivel)}
            </span>
            <span className="mu">“{molestia.observacion}”</span>
          </div>
        </div>

        <SelectorNivelDolor nivel={nivel} onChange={setNivel} ayuda="Nivel de dolor ahora" />

        {error && <div className="aviso">⚑ {error}</div>}

        <button className="btn" onClick={guardar} disabled={guardando} type="button">
          {guardando ? 'Guardando…' : 'Guardar nivel de molestia'}
        </button>
      </div>
    </div>
  );
}
