import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Ejercicio } from '../../catalogo/entities/ejercicio.entity';

@Entity()
export class Molestia {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  alumnoId: number;

  @Column()
  ejercicioId: number;

  @ManyToOne(() => Ejercicio, (e) => e.molestias)
  @JoinColumn({ name: 'ejercicioId' })
  ejercicio: Ejercicio;

  @Column()
  zona: string;

  @Column()
  observacion: string;

  /** Nivel de dolor declarado por el alumno (1 a 10). */
  @Column({ type: 'int', default: 5 })
  nivel: number;

  @Column({ default: false })
  leida: boolean;

  @CreateDateColumn()
  creada: Date;
}
