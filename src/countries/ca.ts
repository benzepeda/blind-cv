import { digitsOf, luhn } from './checksum';
import type { CountryRules } from './types';

/** Canada — SIN / NAS: 9 digits (`123-456-782`) with a Luhn check digit. */
export function isValidSin(value: string): boolean {
  const d = digitsOf(value);
  return d.length === 9 && d[0] !== '0' && d[0] !== '8' && luhn(d);
}

export const CA: CountryRules = {
  code: 'CA',
  name: 'Canada',
  documents: [
    {
      name: 'SIN',
      labels: ['SIN', 'NAS'],
      wordLabels: ['social insurance(?: number| no\\.?)?', "num[eé]ro d['’]assurance sociale"],
      format: '\\d{3}[ -]?\\d{3}[ -]?\\d{3}',
      validate: isValidSin,
      // Hyphens only: `612 345 678` written with spaces is usually a phone number.
      standalone: '\\d{3}-\\d{3}-\\d{3}',
    },
  ],
};
