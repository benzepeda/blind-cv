import { digitsOf } from './checksum';
import type { CountryRules } from './types';

/**
 * Peru — DNI: 8 digits, sometimes followed by a verification character
 * (`12345678-9`). The number alone is too common to detect without a label.
 */
export function isValidPeDni(value: string): boolean {
  return /^\d{8}$/.test(digitsOf(value).slice(0, 8));
}

export const PE: CountryRules = {
  code: 'PE',
  name: 'Peru',
  documents: [
    {
      name: 'DNI',
      labels: ['DNI', 'D\\.N\\.I\\.'],
      format: '\\d{8}(?:-[0-9K])?',
      validate: isValidPeDni,
    },
  ],
};
