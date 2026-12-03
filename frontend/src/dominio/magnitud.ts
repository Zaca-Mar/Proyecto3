/**
 * Escala de dolor y su color. Una sola fuente de verdad para todo el frontend.
 *   1-4  amarillo (leve)
 *   5-7  naranja  (moderada)
 *   8-10 rojo     (severa)
 * Colores: los mismos de .nivel-badge / .slider-dolor de estilos.css.
 * Un 0 (sin dolor) se muestra en verde; si la escala de la app arranca en 1, nunca aparece.
 */
export const MAGNITUD_MIN = 0;
export const MAGNITUD_MAX = 10;

export type NivelMagnitud = 'sin-dato' | 'sin-dolor' | 'leve' | 'moderada' | 'severa';

export function nivelMagnitud(m: number | null | undefined): NivelMagnitud {
  if (m === null || m === undefined || Number.isNaN(m)) return 'sin-dato';
  if (m < 1) return 'sin-dolor';
  if (m <= 4) return 'leve';
  if (m <= 7) return 'moderada';
  return 'severa';
}

const COLORES: Record<NivelMagnitud, string> = {
  'sin-dato': '#6b7280',
  'sin-dolor': '#6fcf97',
  leve: '#f2c94c',
  moderada: '#f2994a',
  severa: '#eb5757',
};

const ETIQUETAS: Record<NivelMagnitud, string> = {
  'sin-dato': 'Sin dato',
  'sin-dolor': 'Sin dolor',
  leve: 'Leve',
  moderada: 'Moderada',
  severa: 'Severa',
};

export function colorMagnitud(m: number | null | undefined): string {
  return COLORES[nivelMagnitud(m)];
}

export function etiquetaMagnitud(m: number | null | undefined): string {
  return ETIQUETAS[nivelMagnitud(m)];
}

/** Mayor magnitud de una lista (ignora los valores sin dato). Devuelve null si no hay ninguno. */
export function maxMagnitud(valores: Array<number | null | undefined>): number | null {
  let max: number | null = null;
  for (const v of valores) {
    if (typeof v === 'number' && !Number.isNaN(v) && (max === null || v > max)) max = v;
  }
  return max;
}