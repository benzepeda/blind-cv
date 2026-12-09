import { digitsOf } from './checksum';
import type { CountryRules } from './types';

/**
 * Honduras — DNI (Documento Nacional de Identificación): 13 digits,
 * `DDMM-YYYY-NNNNN` (department 01–18, municipality, year of registration,
 * serial). It has no check digit, so only the structure is validated.
 */
export function isValidHnDni(value: string): boolean {
  const d = digitsOf(value);
  if (d.length !== 13) return false;
  const dept = Number(d.slice(0, 2));
  const year = Number(d.slice(4, 8));
  return dept >= 1 && dept <= 18 && year >= 1900 && year <= 2099;
}

export const HN: CountryRules = {
  code: 'HN',
  name: 'Honduras',
  documents: [
    {
      name: 'DNI',
      labels: ['DNI'],
      wordLabels: ['tarjeta de identidad', 'documento nacional de identificaci[oó]n'],
      format: '\\d{4}-?\\d{4}-?\\d{5}',
      validate: isValidHnDni,
      standalone: '\\d{4}-\\d{4}-\\d{5}',
    },
  ],
};
