import { useMemo, useState } from 'react';
import type { Ejercicio } from '../../../dominio/modelos';
import { normalizarZona, severidadDolor } from '../../../dominio/modelos';
import { maxMagnitud } from '../../../dominio/magnitud';
import { zonasQueAfecta } from '../../../dominio/lesiones';
import type { MolestiaResumen } from './editor-plan/useEditorPlan';

const bonita = (zona: string) => (zona === 'muneca' ? 'muñeca' : zona);

interface Props {
  ejercicios: Ejercicio[];
  molestias: MolestiaResumen[];
  idsConMolestia: Set<number>;
  zonasMolestia: Set<string>;
  onAgregar: (ejercicio: Ejercicio) => void;
}

export default function SelectorEjercicios({
  ejercicios,
  molestias,
  idsConMolestia,
  zonasMolestia,
  onAgregar,
}: Props) {
  const [busqueda, setBusqueda] = useState('');
  const [grupo, setGrupo] = useState('');

  const grupos = useMemo(
    () => [...new Set(ejercicios.map((e) => e.grupoMuscular))].sort(),
    [ejercicios],
  );

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return ejercicios.filter((e) => {
      const coincideTexto = !q || e.nombre.toLowerCase().includes(q);
      const coincideGrupo = !grupo || e.grupoMuscular === grupo;
      return coincideTexto && coincideGrupo;
    });
  }, [ejercicios, busqueda, grupo]);

  return (
    <div className="card selector-ejercicios">
      <div className="fila">
        <h2>Biblioteca de ejercicios</h2>
        <span className="pill">{filtrados.length} disponibles</span>
      </div>
      <p className="mu">
        Buscá y tocá un ejercicio para sumarlo al día activo. Se resaltan con el color de la
        molestia más intensa que puedan afectar.
      </p>

      <div className="buscador">
        <input
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar por nombre… (press banca, sentadilla…)"
        />
        <select value={grupo} onChange={(e) => setGrupo(e.target.value)}>
          <option value="">Todos los grupos</option>
          {grupos.map((g) => (
            <option key={g} value={g}>{g}</option>
          ))}
        </select>
      </div>

      <div className="lista-ejercicios">
        {filtrados.map((e) => {
          const zonas = zonasQueAfecta(e);
          const alertaExacta = idsConMolestia.has(e.id);
          const zonasCoincidentes = [...zonas].filter((z) => zonasMolestia.has(z));
          const alertaZona = zonasCoincidentes.length > 0;
          const alerta = alertaExacta || alertaZona;
          const nivelMaximo = maxMagnitud(
            molestias
              .filter((m) => m.ejercicioId === e.id || zonas.has(normalizarZona(m.zona)))
              .map((m) => m.nivel),
          );
          const severidad = nivelMaximo === null ? '' : severidadDolor(nivelMaximo);
          return (
            <button
              className={`ejercicio-opcion ${alerta ? `con-alerta ${severidad}` : ''}`}
              key={e.id}
              onClick={() => onAgregar(e)}
              title={alertaZona ? `Puede afectar: ${zonasCoincidentes.map(bonita).join(', ')}` : undefined}
              type="button"
            >
              <span className="crece">
                <b>{e.nombre}</b>
                <span className="mu">{e.grupoMuscular}</span>
                {alertaZona ? (
                  <span className="zonas">
                    {zonasCoincidentes.map((z) => (
                      <span className="pill mini-pill a" key={z}>⚑ {bonita(z)}</span>
                    ))}
                  </span>
                ) : (
                  (e.zonas ?? []).length > 0 && (
                    <span className="zonas">
                      {(e.zonas ?? []).map((z) => (
                        <span className="pill mini-pill" key={z}>{z}</span>
                      ))}
                    </span>
                  )
                )}
              </span>
              {alerta && nivelMaximo !== null && (
                <span className={`nivel-badge ${severidad}`}>{nivelMaximo}/10</span>
              )}
              {alertaExacta ? (
                <span className="pill a">⚑ Molestia</span>
              ) : alertaZona ? (
                <span className="pill a">⚠ Afecta zona</span>
              ) : null}
              <span className="mas">＋</span>
            </button>
          );
        })}
        {filtrados.length === 0 && <p className="mu">No hay ejercicios con ese filtro.</p>}
      </div>
    </div>
  );
}
