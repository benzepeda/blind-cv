import { digitsOf, weightedSum } from './checksum';
import type { CountryRules } from './types';

/** Argentina — DNI: 7 or 8 digits, often with dots (`12.345.678`). */
export function isValidArDni(value: string): boolean {
  const d = digitsOf(value);
  return d.length >= 7 && d.length <= 8;
}

/** Argentina — CUIL / CUIT: `XX-XXXXXXXX-X`, mod-11 check digit. */
export function isValidCuil(value: string): boolean {
  const d = digitsOf(value);
  if (d.length !== 11 || !['20', '23', '24', '27', '30', '33', '34'].includes(d.slice(0, 2))) {
    return false;
  }
  const rest = 11 - (weightedSum(d, [5, 4, 3, 2, 7, 6, 5, 4, 3, 2]) % 11);
  const check = rest === 11 ? 0 : rest === 10 ? 9 : rest;
  return check === Number(d[10]);
}

export const AR: CountryRules = {
  code: 'AR',
  name: 'Argentina',
  documents: [
    {
      name: 'DNI',
      labels: ['DNI', 'D\\.N\\.I\\.'],
      format: '\\d{1,2}\\.?\\d{3}\\.?\\d{3}',
      validate: isValidArDni,
    },
    {
      name: 'CUIL/CUIT',
      labels: ['CUIL', 'CUIT', 'C\\.U\\.I\\.[LT]\\.'],
      format: '\\d{2}-?\\d{8}-?\\d',
      validate: isValidCuil,
      standalone: '(?:20|23|24|27|30|33|34)-\\d{8}-\\d',
    },
  ],
};
