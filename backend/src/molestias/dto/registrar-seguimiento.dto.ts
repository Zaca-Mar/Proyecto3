import { IsInt, Max, Min } from 'class-validator';

export class RegistrarSeguimientoDto {
  @IsInt()
  sesionId: number;

  @IsInt({ message: 'Indicá cuánto te duele del 1 al 10' })
  @Min(1, { message: 'El nivel de dolor va de 1 a 10' })
  @Max(10, { message: 'El nivel de dolor va de 1 a 10' })
  nivel: number;
}
