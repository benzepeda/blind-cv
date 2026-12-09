import { digitsOf, weightedSum } from './checksum';
import type { CountryRules } from './types';

/** El Salvador — DUI: 8 digits, a hyphen and a check digit (`01234567-8`). */
export function isValidDui(value: string): boolean {
  const d = digitsOf(value);
  if (d.length !== 9 || d === '000000000') return false;
  const check = (10 - (weightedSum(d, [9, 8, 7, 6, 5, 4, 3, 2]) % 10)) % 10;
  return check === Number(d[8]);
}

export const SV: CountryRules = {
  code: 'SV',
  name: 'El Salvador',
  documents: [
    {
      name: 'DUI',
      labels: ['DUI'],
      wordLabels: ['documento [uú]nico de identidad'],
      format: '\\d{8}-?\\d',
      validate: isValidDui,
      standalone: '\\d{8}-\\d',
    },
  ],
};
