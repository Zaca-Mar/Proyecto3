import { IsIn, IsInt, IsNotEmpty, Max, MaxLength, Min } from 'class-validator';
import { ZONAS } from '../../common/constants/zonas';

export class CrearMolestiaDto {
  @IsInt()
  ejercicioId: number;

  @IsIn(ZONAS, { message: 'Elegí una zona del cuerpo de la lista' })
  zona: string;

  @IsNotEmpty({ message: 'Escribí una observación breve' })
  @MaxLength(140, { message: 'Máximo 140 caracteres' })
  observacion: string;

  @IsInt({ message: 'Indicá cuánto te duele del 1 al 10' })
  @Min(1, { message: 'El nivel de dolor va de 1 a 10' })
  @Max(10, { message: 'El nivel de dolor va de 1 a 10' })
  nivel: number;
}
