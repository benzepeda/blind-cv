import { digitsOf } from './checksum';
import type { CountryRules } from './types';

/** Venezuela — cédula de identidad: `V-12.345.678` (V for citizens, E for foreigners). */
export function isValidVeCedula(value: string): boolean {
  const d = digitsOf(value);
  return /^[VE]/i.test(value.trim()) && d.length >= 6 && d.length <= 9;
}

export const VE: CountryRules = {
  code: 'VE',
  name: 'Venezuela',
  documents: [
    {
      name: 'CI',
      labels: ['CI', 'C\\.I\\.'],
      wordLabels: ['c[eé]dula(?: de identidad)?'],
      format: '[VEve]-? ?\\d{1,2}\\.?\\d{3}\\.?\\d{3}',
      validate: isValidVeCedula,
      standalone: '[VE]-\\d{1,2}\\.?\\d{3}\\.?\\d{3}',
    },
  ],
};
