import type { CountryRules } from './types';

const PANAMA = /^(?:(?:[1-9]|1[0-3])(?:AV|PI)?|PE|E|N)-\d{1,4}-\d{1,6}$/i;

/**
 * Panama — cédula: province or prefix, book and entry, separated by hyphens
 * (`8-123-4567`, `PE-12-345`, `E-8-123456`). No check digit.
 */
export function isValidPaCedula(value: string): boolean {
  return PANAMA.test(value.replace(/\s/g, ''));
}

export const PA: CountryRules = {
  code: 'PA',
  name: 'Panama',
  documents: [
    {
      name: 'Cédula',
      labels: [],
      wordLabels: ['c[eé]dula(?: de identidad personal)?', 'c[eé]d\\.'],
      format: '(?:(?:1[0-3]|[1-9])(?:AV|PI)?|PE|E|N)-\\d{1,4}-\\d{1,6}',
      validate: isValidPaCedula,
      // Only the lettered prefixes: `8-123-4567` alone looks too much like other numbers.
      standalone: '(?:PE|E|N)-\\d{1,4}-\\d{1,6}',
    },
  ],
};
