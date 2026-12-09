import { digitsOf } from './checksum';
import type { CountryRules } from './types';

/**
 * Ecuador — cédula de identidad: 10 digits. Province 01–24 (or 30), third
 * digit below 6, and a mod-10 check digit with coefficients 2-1-2-1...
 */
export function isValidEcCedula(value: string): boolean {
  const d = digitsOf(value);
  if (d.length !== 10) return false;
  const province = Number(d.slice(0, 2));
  if (!((province >= 1 && province <= 24) || province === 30) || Number(d[2]) >= 6) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    let p = Number(d[i]) * (i % 2 === 0 ? 2 : 1);
    if (p > 9) p -= 9;
    sum += p;
  }
  return (10 - (sum % 10)) % 10 === Number(d[9]);
}

export const EC: CountryRules = {
  code: 'EC',
  name: 'Ecuador',
  documents: [
    {
      name: 'CI',
      labels: ['CI', 'C\\.I\\.'],
      wordLabels: ['c[eé]dula(?: de (?:identidad|ciudadan[ií]a))?'],
      format: '\\d{9}-?\\d',
      validate: isValidEcCedula,
      standalone: '\\d{10}',
    },
  ],
};
