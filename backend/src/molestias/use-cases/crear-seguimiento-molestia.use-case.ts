import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Molestia } from '../entities/molestia.entity';
import { SeguimientoMolestia } from '../entities/seguimiento-molestia.entity';
import { Sesion } from '../../entrenamiento/entities/sesion.entity';
import { RegistrarSeguimientoDto } from '../dto/registrar-seguimiento.dto';

/**
 * Guarda el nivel de dolor al finalizar la última serie de un ejercicio
 * afectado por una molestia. Una evaluación por molestia y sesión.
 */
@Injectable()
export class CrearSeguimientoMolestiaUseCase {
  constructor(
    @InjectRepository(SeguimientoMolestia)
    private readonly seguimientos: Repository<SeguimientoMolestia>,
    @InjectRepository(Molestia)
    private readonly molestias: Repository<Molestia>,
    @InjectRepository(Sesion)
    private readonly sesiones: Repository<Sesion>,
  ) {}

  async ejecutar(alumnoId: number, molestiaId: number, dto: RegistrarSeguimientoDto) {
    const molestia = await this.molestias.findOneBy({ id: molestiaId, alumnoId });
    if (!molestia) throw new NotFoundException('Molestia no encontrada');

    const sesion = await this.sesiones.findOneBy({ id: dto.sesionId, alumnoId });
    if (!sesion) throw new NotFoundException('Sesión no encontrada');
    if (sesion.estado !== 'abierta') {
      throw new BadRequestException('La sesión está cerrada y no admite cambios');
    }
    if (!sesion.prescripto?.some((p) => p.ejercicioId === molestia.ejercicioId)) {
      throw new BadRequestException('Ese ejercicio no forma parte de la sesión');
    }
    if (
      sesion.creada &&
      new Date(molestia.creada).getTime() >= new Date(sesion.creada).getTime()
    ) {
      throw new BadRequestException(
        'Esta molestia se reportó en esta sesión: se evaluará en la próxima.',
      );
    }

    const existente = await this.seguimientos.findOneBy({
      molestiaId,
      sesionId: dto.sesionId,
    });

    if (existente) {
      existente.nivel = dto.nivel;
      return this.seguimientos.save(existente);
    }

    return this.seguimientos.save(
      this.seguimientos.create({
        molestiaId,
        alumnoId,
        ejercicioId: molestia.ejercicioId,
        sesionId: dto.sesionId,
        nivel: dto.nivel,
      }),
    );
  }
}
