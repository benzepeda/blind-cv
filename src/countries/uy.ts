import { digitsOf, weightedSum } from './checksum';
import type { CountryRules } from './types';

/** Uruguay — cédula de identidad: up to 7 digits and a check digit (`1.234.567-2`). */
export function isValidUyCi(value: string): boolean {
  const d = digitsOf(value);
  if (d.length < 7 || d.length > 8) return false;
  const body = d.slice(0, -1).padStart(7, '0');
  const check = (10 - (weightedSum(body, [2, 9, 8, 7, 6, 3, 4]) % 10)) % 10;
  return check === Number(d[d.length - 1]);
}

export const UY: CountryRules = {
  code: 'UY',
  name: 'Uruguay',
  documents: [
    {
      name: 'CI',
      labels: ['CI', 'C\\.I\\.'],
      wordLabels: ['c[eé]dula(?: de identidad)?'],
      format: '\\d\\.?\\d{3}\\.?\\d{3}-?\\d',
      validate: isValidUyCi,
      standalone: '\\d\\.\\d{3}\\.\\d{3}-\\d',
    },
  ],
};
