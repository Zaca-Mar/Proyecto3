export type Rol = 'alumno' | 'entrenador' | 'admin';
export type Bloque = 'movilidad' | 'zona_media' | 'musculacion';

export interface Usuario {
  id: number;
  nombre: string;
  apellido: string;
  email: string;
  dni: string;
  telefono: string | null;
  rol: Rol;
}

export interface RegistroDatos {
  nombre: string;
  apellido: string;
  email: string;
  dni: string;
  telefono: string;
  password: string;
}

export interface Ejercicio {
  id: number;
  nombre: string;
  grupoMuscular: string;
  grupoSecundario?: string | null;
  patron?: string | null;
  videoUrl: string | null;
  zonas: string[];
  incremento: number;
}

export interface Prescripto {
  id: number;
  bloque: Bloque;
  series: number;
  repMin: number;
  repMax: number;
  cargaObjetivo: number;
  descanso: number;
  ejercicioId: number;
  ejercicio: Ejercicio;
}

export interface PlanDelDia {
  plan: { id: number; nombre: string; totalDias: number } | null;
  dia: { id: number; nombre: string; orden: number; ejercicios: Prescripto[] } | null;
}

export interface Snapshot {
  ejercicioId: number;
  nombre: string;
  grupoMuscular: string;
  bloque: Bloque;
  series: number;
  repMin: number;
  repMax: number;
  cargaObjetivo: number;
  descanso: number;
  incremento: number;
}

export interface Serie {
  id: number;
  ejercicioId: number;
  numero: number;
  carga: number;
  repeticiones: number;
  rpe: number;
}

export interface SeguimientoMolestia {
  id: number;
  molestiaId: number;
  alumnoId: number;
  ejercicioId: number;
  sesionId: number;
  nivel: number;
  creada: string;
}

export interface Sesion {
  id: number;
  estado: 'abierta' | 'cerrada';
  creada: string;
  prescripto: Snapshot[];
  series: Serie[];
  seguimientos: SeguimientoMolestia[];
}

export interface Sugerencia {
  id: number;
  ejercicioNombre: string;
  accion: string;
  carga: number;
  repsObjetivo: number;
  explicacion: string;
  aviso: string | null;
  estado: 'pendiente' | 'aprobada' | 'rechazada';
  alumnoId: number;
}

export interface MolestiaEntrenador {
  id: number;
  alumno: string;
  alumnoId: number;
  ejercicio: string;
  ejercicioId: number;
  zona: string;
  observacion: string;
  nivel: number;
  leida: boolean;
  creada: string;
}

export interface MolestiaAlumno {
  id: number;
  alumnoId: number;
  ejercicioId: number;
  zona: string;
  observacion: string;
  nivel: number;
  leida: boolean;
  creada: string;
  ejercicio: Ejercicio;
}

export interface PuntoEvolucionMolestia {
  fecha: string;
  nivel: number;
  tipo: 'reporte' | 'seguimiento';
}

export interface EvolucionMolestia {
  ejercicioId: number;
  ejercicio: string;
  zona: string;
  ultimoNivel: number;
  puntos: PuntoEvolucionMolestia[];
}

export interface Alumno {
  id: number;
  nombre: string;
  apellido: string;
  dni: string;
  email: string;
  telefono: string | null;
}

export interface CargaEjercicio {
  ejercicioId: number;
  ejercicio: string;
  grupoMuscular: string;
  ultimaCarga: number;
  mejorCarga: number;
  series: number;
  ultimaFecha: string;
}

export interface RecordPersonal {
  carga: number;
  repeticiones: number;
  fecha: string;
}

export interface Resumen {
  alumno: Alumno;
  esNuevo: boolean;
  planActivo: { id: number; nombre: string } | null;
  asistenciaSemana: number;
  asistenciaTotal: number;
  ultimaSesion: { id: number; fecha: string; series: number; diaId: number } | null;
  ultimasSesiones: { id: number; fecha: string; series: number; diaId: number }[];
  records: Record<string, RecordPersonal>;
  cargasPorEjercicio: CargaEjercicio[];
  volumenSemanal: Record<string, number>;
  molestias: {
    id: number;
    ejercicioId: number;
    ejercicio: string;
    zona: string;
    observacion: string;
    nivel: number;
    leida: boolean;
    creada: string;
  }[];
}

export interface PlanResumen {
  id: number;
  nombre: string;
  alumnoId: number | null;
  activo: boolean;
  creado: string;
  dias: number;
  ejercicios: number;
}

export interface PlanDetalleEjercicio {
  id: number;
  orden: number;
  bloque: Bloque;
  series: number;
  repMin: number;
  repMax: number;
  cargaObjetivo: number;
  descanso: number;
  ejercicioId: number;
  ejercicio: Ejercicio;
}

export interface PlanDetalleDia {
  id: number;
  orden: number;
  nombre: string;
  ejercicios: PlanDetalleEjercicio[];
}

export interface PlanDetalle {
  id: number;
  nombre: string;
  entrenadorId: number;
  alumnoId: number | null;
  activo: boolean;
  creado: string;
  dias: PlanDetalleDia[];
}

export interface HistorialSerie {
  id: number;
  ejercicioId: number;
  numero: number;
  carga: number;
  repeticiones: number;
  rpe: number;
}

export interface HistorialEjercicio {
  ejercicio: {
    id: number;
    nombre: string;
    grupoMuscular: string;
    zonas: string[];
    videoUrl: string | null;
  };
  historial: { sesionId: number; fecha: string; series: HistorialSerie[] }[];
  record: { carga: number; repeticiones: number; fecha: string } | null;
  series: number;
}

export interface HistorialCompleto {
  ejercicios: HistorialEjercicio[];
  mensaje: string | null;
}

export interface PuntoCarga {
  sesionId: number;
  fecha: string;
  cargaMax: number;
  volumen: number;
  series: number;
}

export interface ProgresoEjercicio {
  ejercicioId: number;
  ejercicio: string;
  grupoMuscular: string;
  puntos: PuntoCarga[];
}

export interface Estadisticas {
  sesiones: number;
  series: number;
  porEjercicio: ProgresoEjercicio[];
  volumenSemanal: {
    semana: string;
    totalSeries: number;
    grupos: Record<string, number>;
  }[];
  asistencia: { total: number; semana: number; ultimos30: number };
  mensaje: string | null;
}

export interface EjercicioDraft {
  key: string;
  ejercicioId: number;
  nombre: string;
  grupoMuscular: string;
  zonas: string[];
  bloque: Bloque;
  series: number;
  repMin: number;
  repMax: number;
  cargaObjetivo: number;
  descanso: number;
}

export interface DiaDraft {
  key: string;
  nombre: string;
  ejercicios: EjercicioDraft[];
}

export const ZONAS = [
  'rodilla',
  'hombro',
  'lumbar',
  'cadera',
  'codo',
  'muñeca',
  'cuello',
  'tobillo',
];

export const BLOQUES: { valor: Bloque; titulo: string }[] = [
  { valor: 'movilidad', titulo: 'Movilidad' },
  { valor: 'zona_media', titulo: 'Zona media' },
  { valor: 'musculacion', titulo: 'Musculación' },
];

export type SeveridadDolor = 'leve' | 'moderado' | 'severo';

/** 1-4 leve (amarillo), 5-7 moderado (naranja), 8-10 severo (rojo). */
export function severidadDolor(nivel: number): SeveridadDolor {
  if (nivel <= 4) return 'leve';
  if (nivel <= 7) return 'moderado';
  return 'severo';
}

export function etiquetaDolor(nivel: number): string {
  return { leve: 'Leve', moderado: 'Moderado', severo: 'Severo' }[severidadDolor(nivel)];
}

/** Compara zonas sin importar mayúsculas ni tildes ("Muñeca" === "muneca"). */
export const normalizarZona = (zona: string) =>
  zona
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

export const fmt = (n: number) => String(n).replace('.', ',');
