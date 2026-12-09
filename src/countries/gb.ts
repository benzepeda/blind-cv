import type { CountryRules } from './types';

const BAD_PREFIXES = new Set(['BG', 'GB', 'KN', 'NK', 'NT', 'TN', 'ZZ']);

/**
 * United Kingdom — National Insurance number: two letters, six digits and
 * A–D (`AB 12 34 56 C`). Some letters and prefixes are never used.
 */
export function isValidNino(value: string): boolean {
  const v = value.toUpperCase().replace(/\s/g, '');
  if (!/^[A-CEGHJ-PR-TW-Z][A-CEGHJ-NPR-TW-Z]\d{6}[A-D]$/.test(v)) return false;
  return !BAD_PREFIXES.has(v.slice(0, 2));
}

export const GB: CountryRules = {
  code: 'GB',
  name: 'United Kingdom',
  documents: [
    {
      name: 'NIN',
      labels: ['NIN', 'NINO', 'NI No\\.?', 'NI number'],
      wordLabels: ['national insurance(?: number| no\\.?)?'],
      format: '[A-Za-z]{2} ?\\d{2} ?\\d{2} ?\\d{2} ?[A-Da-d]',
      validate: isValidNino,
      standalone: '[A-Z]{2} ?\\d{2} ?\\d{2} ?\\d{2} ?[A-D]',
    },
  ],
};
