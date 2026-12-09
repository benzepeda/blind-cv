import { digitsOf } from './checksum';
import type { CountryRules } from './types';

/** Colombia — cédula de ciudadanía: 6 to 10 digits, often with dots (`79.123.456`). */
export function isValidCoCedula(value: string): boolean {
  const d = digitsOf(value);
  return d.length >= 6 && d.length <= 10;
}

export const CO: CountryRules = {
  code: 'CO',
  name: 'Colombia',
  documents: [
    {
      name: 'CC',
      labels: ['CC', 'C\\.C\\.'],
      wordLabels: ['c[eé]dula(?: de ciudadan[ií]a)?'],
      format: '\\d{1,3}(?:\\.?\\d{3}){1,3}',
      validate: isValidCoCedula,
    },
  ],
};
