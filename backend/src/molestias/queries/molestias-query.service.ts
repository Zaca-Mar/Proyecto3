import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Molestia } from '../entities/molestia.entity';
import { SeguimientoMolestia } from '../entities/seguimiento-molestia.entity';
import { Usuario } from '../../usuarios/entities/usuario.entity';
import { VinculosService } from '../../common/services/vinculos.service';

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

  /**
   * US14: molestias de mis alumnos, con las pendientes primero.
   * Cada molestia incluye sus seguimientos (mediciones posteriores del dolor),
   * del más viejo al más nuevo, para dibujar su evolución.
   */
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

    // Solo se leen seguimientos de molestias que ya pasaron el filtro de alumnos del entrenador.
    const seguimientos = lista.length
      ? await this.seguimientos.find({
          where: { molestiaId: In(lista.map((m) => m.id)) },
          order: { creada: 'ASC', id: 'ASC' },
        })
      : [];
    const porMolestia = new Map<number, { nivel: number; creada: Date }[]>();
    for (const s of seguimientos) {
      const delGrupo = porMolestia.get(s.molestiaId) ?? [];
      delGrupo.push({ nivel: s.nivel, creada: s.creada });
      porMolestia.set(s.molestiaId, delGrupo);
    }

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
        seguimientos: porMolestia.get(m.id) ?? [],
      }))
      .sort((a, b) => Number(a.leida) - Number(b.leida));
  }
}