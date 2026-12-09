import { digitsOf } from './checksum';
import type { CountryRules } from './types';

/**
 * Bolivia — cédula de identidad: 5 to 10 digits, often followed by the
 * department where it was issued (`1234567 LP`). No check digit.
 */
export function isValidBoCi(value: string): boolean {
  const d = digitsOf(value);
  return d.length >= 5 && d.length <= 11;
}

export const BO: CountryRules = {
  code: 'BO',
  name: 'Bolivia',
  documents: [
    {
      name: 'CI',
      labels: ['CI', 'C\\.I\\.'],
      wordLabels: ['c[eé]dula(?: de identidad)?', 'carnet de identidad'],
      format: '\\d{5,10}(?:-\\d[A-Z])?(?: ?(?:LP|CB|SC|OR|PT|CH|TJ|BE|PD)\\b)?',
      validate: isValidBoCi,
    },
  ],
};
