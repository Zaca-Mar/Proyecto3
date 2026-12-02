import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

/**
 * Nivel de molestia declarado al terminar la última serie de un ejercicio
 * afectado. Permite ver la evolución del dolor sesión a sesión.
 */
@Entity()
export class SeguimientoMolestia {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  molestiaId: number;

  @Column()
  alumnoId: number;

  @Column()
  ejercicioId: number;

  @Column()
  sesionId: number;

  /** Nivel de dolor (1 a 10). */
  @Column('int')
  nivel: number;

  @CreateDateColumn()
  creada: Date;
}
