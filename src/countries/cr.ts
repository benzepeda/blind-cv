import { digitsOf } from './checksum';
import type { CountryRules } from './types';

/** Costa Rica — cédula de identidad: 9 digits, `P-TTTT-AAAA` (province 1–9). */
export function isValidCrCedula(value: string): boolean {
  const d = digitsOf(value);
  return d.length === 9 && d[0] !== '0';
}

export const CR: CountryRules = {
  code: 'CR',
  name: 'Costa Rica',
  documents: [
    {
      name: 'Cédula',
      labels: [],
      wordLabels: ['c[eé]dula(?: de identidad)?', 'c[eé]d\\.'],
      format: '[1-9]-?\\d{4}-?\\d{4}',
      validate: isValidCrCedula,
      standalone: '[1-9]-\\d{4}-\\d{4}',
    },
  ],
};
