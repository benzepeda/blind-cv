import { digitsOf } from './checksum';
import type { CountryRules } from './types';

/**
 * Guatemala — DPI / CUI: 13 digits, usually written `NNNN NNNNN NNNN`:
 * an 8-digit serial, a check digit, a 2-digit department (01–22) and a
 * 2-digit municipality.
 */
export function isValidCui(value: string): boolean {
  const d = digitsOf(value);
  if (d.length !== 13) return false;
  const dept = Number(d.slice(9, 11));
  const muni = Number(d.slice(11, 13));
  if (dept < 1 || dept > 22 || muni < 1) return false;
  let sum = 0;
  for (let i = 0; i < 8; i++) sum += Number(d[i]) * (i + 2);
  return sum % 11 === Number(d[8]);
}

export const GT: CountryRules = {
  code: 'GT',
  name: 'Guatemala',
  documents: [
    {
      name: 'DPI',
      labels: ['DPI', 'CUI'],
      wordLabels: [
        'documento personal de identificaci[oó]n',
        'c[oó]digo [uú]nico de identificaci[oó]n',
      ],
      format: '\\d{4}[ -]?\\d{5}[ -]?\\d{4}',
      validate: isValidCui,
      standalone: '\\d{4}[ -]\\d{5}[ -]\\d{4}',
    },
  ],
};
