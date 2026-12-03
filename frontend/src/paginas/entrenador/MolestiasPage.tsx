import { useMemo, useState } from 'react';
import { api, mensajeDeError } from '../../api/cliente';
import { fechaHora } from '../../utils/formato';
import type { MolestiaEntrenador } from '../../dominio/modelos';
import { colorMagnitud, etiquetaMagnitud, maxMagnitud } from '../../dominio/magnitud';
import GraficoMolestia, { type PuntoMolestia } from './componentes/GraficoMolestia';

interface Props {
  molestias: MolestiaEntrenador[];
  onVerAlumno: (id: number) => void;
  onRecargar: () => Promise<void> | void;
}

interface Seguimiento {
  nivel: number;
  creada: string;
}
type Molestia = MolestiaEntrenador & { seguimientos?: Seguimiento[] };

interface ResumenAlumno {
  id: number;
  nombre: string;
  molestias: Molestia[];
  sinLeer: number;
  /** Mayor magnitud ACTUAL (la última medición de cada molestia). */
  peor: number | null;
}

const tiempo = (iso: string) => new Date(iso).getTime();

/** Evolución de una molestia: el nivel con el que se reportó + cada seguimiento, por fecha. */
function puntosDe(m: Molestia): PuntoMolestia[] {
  return [
    { fecha: m.creada, magnitud: m.nivel },
    ...(m.seguimientos ?? []).map((s) => ({ fecha: s.creada, magnitud: s.nivel })),
  ].sort((a, b) => tiempo(a.fecha) - tiempo(b.fecha));
}

function actualDe(m: Molestia): number | null {
  const p = puntosDe(m);
  return p[p.length - 1].magnitud;
}

function tendenciaDe(m: Molestia): string {
  const p = puntosDe(m);
  if (p.length < 2) return 'sin seguimientos todavía';
  const ant = p[p.length - 2].magnitud;
  const act = p[p.length - 1].magnitud;
  if (ant === null || act === null || act === ant) return 'estable';
  return act < ant ? 'bajando' : 'subiendo';
}

const iniciales = (nombre: string) =>
  nombre
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('');

function ChipMagnitud({ valor }: { valor: number | null }) {
  return (
    <span className="pill mol-chip">
      <i className="mol-punto" style={{ background: colorMagnitud(valor) }} />
      {valor === null ? 'Sin dato' : `${valor}/10 · ${etiquetaMagnitud(valor)}`}
    </span>
  );
}

export default function MolestiasPage({ molestias, onVerAlumno, onRecargar }: Props) {
  const [alumnoId, setAlumnoId] = useState<number | null>(null);
  const [soloSinLeer, setSoloSinLeer] = useState(true);
  const [busqueda, setBusqueda] = useState('');
  const [error, setError] = useState('');
  const [ocupada, setOcupada] = useState<number | null>(null);

  const sinLeer = molestias.filter((m) => !m.leida).length;
  const alumnosAfectados = new Set(molestias.filter((m) => !m.leida).map((m) => m.alumnoId)).size;

  /** Una entrada por alumno, ordenada por urgencia: más sin leer y mayor dolor actual primero. */
  const alumnos = useMemo<ResumenAlumno[]>(() => {
    const porAlumno = new Map<number, Molestia[]>();
    for (const m of molestias as Molestia[]) {
      porAlumno.set(m.alumnoId, [...(porAlumno.get(m.alumnoId) ?? []), m]);
    }
    return [...porAlumno.entries()]
      .map(([id, lista]) => ({
        id,
        nombre: lista[0].alumno,
        molestias: lista,
        sinLeer: lista.filter((m) => !m.leida).length,
        peor: maxMagnitud(lista.map(actualDe)),
      }))
      .sort((a, b) => b.sinLeer - a.sinLeer || (b.peor ?? -1) - (a.peor ?? -1));
  }, [molestias]);

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return alumnos
      .filter((a) => (soloSinLeer ? a.sinLeer > 0 : true))
      .filter((a) => !q || a.nombre.toLowerCase().includes(q));
  }, [alumnos, soloSinLeer, busqueda]);

  const seleccionado = alumnoId === null ? undefined : alumnos.find((a) => a.id === alumnoId);

  async function marcarLeida(id: number) {
    setError('');
    setOcupada(id);
    try {
      await api(`/molestias/${id}/leida`, { method: 'PATCH' });
      await onRecargar();
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setOcupada(null);
    }
  }

  if (seleccionado) {
    const filas = [...seleccionado.molestias].sort(
      (a, b) =>
        Number(a.leida) - Number(b.leida) ||
        (actualDe(b) ?? -1) - (actualDe(a) ?? -1) ||
        b.creada.localeCompare(a.creada),
    );
    return (
      <div className="pagina">
        <div className="fila" style={{ justifyContent: 'flex-start' }}>
          <button className="btn sec mini" type="button" onClick={() => setAlumnoId(null)}>
            ← Alumnos
          </button>
          <span className="avatar">{iniciales(seleccionado.nombre)}</span>
          <div>
            <h2>{seleccionado.nombre}</h2>
            <div className="mu">
              {seleccionado.molestias.length} {seleccionado.molestias.length === 1 ? 'molestia' : 'molestias'} ·{' '}
              {seleccionado.sinLeer} sin leer
            </div>
          </div>
          <button
            className="btn mini"
            style={{ marginLeft: 'auto' }}
            type="button"
            onClick={() => onVerAlumno(seleccionado.id)}
          >
            Ver alumno y armar plan
          </button>
        </div>

        {error && <div className="aviso">⚑ {error}</div>}

        {filas.map((m) => {
          const puntos = puntosDe(m);
          return (
            <article key={m.id} className={`card mol-fila ${m.leida ? '' : 'mol'}`}>
              <div className="molestia-cuerpo">
                <div className="fila" style={{ justifyContent: 'flex-start', flexWrap: 'wrap' }}>
                  <span className="pill a">{m.zona}</span>
                  <ChipMagnitud valor={actualDe(m)} />
                  <span className={`pill ${m.leida ? '' : 'a'}`}>{m.leida ? 'Leída' : 'Sin leer'}</span>
                </div>
                <h2 className={m.leida ? '' : 'ambar'}>⚑ {m.ejercicio}</h2>
                <p>«{m.observacion}»</p>
                <div className="mu">
                  Reportada {fechaHora(m.creada)} · {tendenciaDe(m)}
                </div>
                {!m.leida && (
                  <div className="acciones-fila">
                    <button
                      className="btn sec mini"
                      type="button"
                      onClick={() => marcarLeida(m.id)}
                      disabled={ocupada === m.id}
                    >
                      {ocupada === m.id ? 'Guardando…' : 'Marcar como leída'}
                    </button>
                  </div>
                )}
              </div>
              <div>
                <div className="mu">
                  Magnitud del dolor · {puntos.length} {puntos.length === 1 ? 'medición' : 'mediciones'}
                </div>
                <GraficoMolestia puntos={puntos} />
              </div>
            </article>
          );
        })}
      </div>
    );
  }

  return (
    <div className="pagina">
      <div className="mini-stats mini-stats-3">
        <div className={sinLeer ? 'stat-alerta' : ''}>
          <b>{sinLeer}</b>
          <span>Sin leer</span>
        </div>
        <div>
          <b>{alumnosAfectados}</b>
          <span>Alumnos afectados</span>
        </div>
        <div>
          <b>{molestias.length}</b>
          <span>Reportes totales</span>
        </div>
      </div>

      <section className="card">
        <div className="fila filtros-fila">
          <div className="buscador crece">
            <input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar alumno…"
              aria-label="Buscar alumno"
            />
          </div>
          <button
            className={`btn sec chico ${soloSinLeer ? 'activo' : ''}`}
            onClick={() => setSoloSinLeer((v) => !v)}
            type="button"
          >
            {soloSinLeer ? 'Con molestias sin leer' : 'Todos los alumnos'}
          </button>
        </div>
      </section>

      {visibles.length === 0 && (
        <section className="card estado-vacio">
          <div className="vacio-icono">✓</div>
          <h2>Todo al día</h2>
          <p className="mu">
            {soloSinLeer
              ? 'No quedan molestias sin leer. Cambiá el filtro para ver a todos los alumnos.'
              : 'Todavía no hay molestias reportadas por tus alumnos.'}
          </p>
        </section>
      )}

      <div className="mol-alumnos">
        {visibles.map((a) => (
          <article key={a.id} className={`card molestia-card ${a.sinLeer ? 'mol' : ''}`}>
            <div className="fila">
              <div className="fila" style={{ justifyContent: 'flex-start' }}>
                <span className="avatar">{iniciales(a.nombre)}</span>
                <div>
                  <b>{a.nombre}</b>
                  <div className="mu">
                    {a.molestias.length} {a.molestias.length === 1 ? 'molestia' : 'molestias'}
                  </div>
                </div>
              </div>
              {a.sinLeer > 0 && <span className="pill a">{a.sinLeer} sin leer</span>}
            </div>
            <div className="fila" style={{ justifyContent: 'flex-start' }}>
              <ChipMagnitud valor={a.peor} />
              <span className="mu">mayor dolor actual</span>
            </div>
            <div className="acciones-fila">
              <button className="btn mini" type="button" onClick={() => setAlumnoId(a.id)}>
                Ver molestias
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}