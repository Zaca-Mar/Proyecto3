import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Molestia } from '../entities/molestia.entity';
import { SeguimientoMolestia } from '../entities/seguimiento-molestia.entity';
import { Usuario } from '../../usuarios/entities/usuario.entity';
import { VinculosService } from '../../common/services/vinculos.service';

interface PuntoEvolucion {
  fecha: Date;
  nivel: number;
  tipo: 'reporte' | 'seguimiento';
}

interface EvolucionEjercicio {
  ejercicioId: number;
  ejercicio: string;
  zona: string;
  puntos: PuntoEvolucion[];
}

@Injectable()
export class MolestiasQueryService {
  constructor(
    @InjectRepository(Molestia)
    private readonly molestias: Repository<Molestia>,
    @InjectRepository(SeguimientoMolestia)
    private readonly seguimientos: Repository<SeguimientoMolestia>,
    @InjectRepository(Usuario)
    private readonly usuarios: Repository<Usuario>,
    private readonly vinculos: VinculosService,
  ) {}

  mias(alumnoId: number) {
    return this.molestias.find({
      where: { alumnoId },
      relations: { ejercicio: true },
      order: { id: 'DESC' },
    });
  }

  /** US14: molestias de mis alumnos, con las pendientes primero. */
  async delEntrenador(entrenadorId: number) {
    const ids = await this.vinculos.alumnosDe(entrenadorId);
    if (!ids.length) return [];

    const alumnos = new Map(
      (await this.usuarios.findBy({ id: In(ids) })).map((a) => [a.id, a]),
    );
    const lista = await this.molestias.find({
      where: { alumnoId: In(ids) },
      relations: { ejercicio: true },
      order: { id: 'DESC' },
    });

    return lista
      .map((m) => ({
        id: m.id,
        alumno: `${alumnos.get(m.alumnoId)!.nombre} ${alumnos.get(m.alumnoId)!.apellido}`,
        alumnoId: m.alumnoId,
        ejercicio: m.ejercicio.nombre,
        ejercicioId: m.ejercicioId,
        zona: m.zona,
        observacion: m.observacion,
        nivel: m.nivel,
        leida: m.leida,
        creada: m.creada,
      }))
      .sort((a, b) => Number(a.leida) - Number(b.leida));
  }

  /** Línea de tiempo del dolor por ejercicio: reporte inicial + seguimientos. */
  async evolucion(alumnoId: number) {
    const [reportes, seguimientos] = await Promise.all([
      this.molestias.find({
        where: { alumnoId },
        relations: { ejercicio: true },
        order: { id: 'ASC' },
      }),
      this.seguimientos.find({
        where: { alumnoId },
        order: { id: 'ASC' },
      }),
    ]);

    const porEjercicio = new Map<number, EvolucionEjercicio>();
    for (const m of reportes) {
      const item = porEjercicio.get(m.ejercicioId) ?? {
        ejercicioId: m.ejercicioId,
        ejercicio: m.ejercicio.nombre,
        zona: m.zona,
        puntos: [],
      };
      item.zona = m.zona;
      item.puntos.push({ fecha: m.creada, nivel: m.nivel, tipo: 'reporte' });
      porEjercicio.set(m.ejercicioId, item);
    }

    for (const s of seguimientos) {
      const item = porEjercicio.get(s.ejercicioId);
      if (!item) continue;
      item.puntos.push({ fecha: s.creada, nivel: s.nivel, tipo: 'seguimiento' });
    }

    return [...porEjercicio.values()]
      .map((item) => {
        const puntos = [...item.puntos].sort(
          (a, b) => new Date(a.fecha).getTime() - new Date(b.fecha).getTime(),
        );
        return { ...item, puntos, ultimoNivel: puntos[puntos.length - 1]?.nivel ?? 0 };
      })
      .sort((a, b) => a.ejercicio.localeCompare(b.ejercicio));
  }
}
