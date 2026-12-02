import { z } from 'zod';

export const molestiaSchema = z.object({
  zona: z.string().min(1, 'Elegí la zona del cuerpo donde sentiste la molestia.'),
  observacion: z
    .string()
    .trim()
    .min(1, 'Contanos brevemente qué sentiste.')
    .max(140, 'La observación no puede superar los 140 caracteres.'),
  nivel: z
    .number()
    .int('El nivel de dolor va de 1 a 10.')
    .min(1, 'El nivel de dolor va de 1 a 10.')
    .max(10, 'El nivel de dolor va de 1 a 10.'),
});

export type MolestiaFormulario = z.infer<typeof molestiaSchema>;
