import { digitsOf, luhn } from './checksum';
import type { CountryRules } from './types';

/** Dominican Republic — cédula: 11 digits, `001-1234567-8`, Luhn check digit. */
export function isValidDoCedula(value: string): boolean {
  const d = digitsOf(value);
  return d.length === 11 && luhn(d);
}

export const DO: CountryRules = {
  code: 'DO',
  name: 'Dominican Republic',
  documents: [
    {
      name: 'Cédula',
      labels: [],
      wordLabels: ['c[eé]dula(?: de identidad(?: y electoral)?)?', 'c[eé]d\\.'],
      format: '\\d{3}-?\\d{7}-?\\d',
      validate: isValidDoCedula,
      standalone: '\\d{3}-\\d{7}-\\d',
    },
  ],
};
