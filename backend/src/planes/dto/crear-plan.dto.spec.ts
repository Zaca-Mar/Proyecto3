import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate, ValidationError } from 'class-validator';
import { CrearPlanDto } from './crear-plan.dto';

function camposConError(errores: ValidationError[]): string[] {
  return errores.flatMap((error) => [error.property, ...camposConError(error.children ?? [])]);
}

async function validar(payload: Record<string, unknown>) {
  const dto = plainToInstance(CrearPlanDto, payload);
  const errores = await validate(dto, { whitelist: true });
  return { dto, errores, campos: camposConError(errores) };
}

const ejercicioValido = {
  ejercicioId: 7,
  bloque: 'musculacion',
  series: 3,
  repMin: 8,
  repMax: 10,
  cargaObjetivo: 50,
  descanso: 90,
};

function planCon(ejercicio: Record<string, unknown>) {
  return { nombre: 'Fuerza', dias: [{ nombre: 'Día 1', ejercicios: [ejercicio] }] };
}

describe('CrearPlanDto', () => {
  it('TC-18: acepta un plan válido', async () => {
    const { errores } = await validar(planCon(ejercicioValido));
    expect(errores).toHaveLength(0);
  });

  it('TC-22: exige un nombre de plan', async () => {
    const { campos } = await validar({ dias: [{ nombre: 'Día 1', ejercicios: [ejercicioValido] }] });
    expect(campos).toContain('nombre');
  });

  it('TC-22: exige al menos un día', async () => {
    const { campos } = await validar({ nombre: 'Vacío', dias: [] });
    expect(campos).toContain('dias');
  });

  it('TC-22: exige el nombre de cada día', async () => {
    const { campos } = await validar({ nombre: 'Plan', dias: [{ ejercicios: [ejercicioValido] }] });
    expect(campos).toContain('nombre');
  });

  it('TC-22: rechaza un bloque desconocido', async () => {
    const { campos } = await validar(planCon({ ...ejercicioValido, bloque: 'cardio' }));
    expect(campos).toContain('bloque');
  });

  it('TC-22: rechaza series menores a 1', async () => {
    const { campos } = await validar(planCon({ ...ejercicioValido, series: 0 }));
    expect(campos).toContain('series');
  });

  it('TC-22: rechaza una carga objetivo negativa', async () => {
    const { campos } = await validar(planCon({ ...ejercicioValido, cargaObjetivo: -1 }));
    expect(campos).toContain('cargaObjetivo');
  });

  it('TC-22: rechaza un descanso negativo', async () => {
    const { campos } = await validar(planCon({ ...ejercicioValido, descanso: -5 }));
    expect(campos).toContain('descanso');
  });

  it('[DEFECTO TC-19] rechaza repMin mayor que repMax', async () => {
    const { errores } = await validar(planCon({ ...ejercicioValido, repMin: 12, repMax: 5 }));
    expect(errores.length).toBeGreaterThan(0);
  });

  it('[DEFECTO TC-20] rechaza un día sin ejercicios', async () => {
    const { campos } = await validar({ nombre: 'Plan', dias: [{ nombre: 'Día 1', ejercicios: [] }] });
    expect(campos).toContain('ejercicios');
  });
});
