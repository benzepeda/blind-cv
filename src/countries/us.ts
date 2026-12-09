import { digitsOf } from './checksum';
import type { CountryRules } from './types';

/**
 * United States — SSN: `AAA-GG-SSSS`. Area 000, 666 and 900–999, group 00
 * and serial 0000 are never issued.
 */
export function isValidSsn(value: string): boolean {
  const d = digitsOf(value);
  if (d.length !== 9) return false;
  const area = Number(d.slice(0, 3));
  return (
    area !== 0 && area !== 666 && area < 900 && d.slice(3, 5) !== '00' && d.slice(5) !== '0000'
  );
}

export const US: CountryRules = {
  code: 'US',
  name: 'United States',
  documents: [
    {
      name: 'SSN',
      labels: ['SSN', 'SS#', 'S\\.S\\.N\\.'],
      wordLabels: ['social security(?: number| no\\.?| #)?'],
      format: '\\d{3}-?\\d{2}-?\\d{4}',
      validate: isValidSsn,
      standalone: '\\d{3}-\\d{2}-\\d{4}',
    },
  ],
};
