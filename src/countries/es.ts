import { alnumOf } from './checksum';
import type { CountryRules } from './types';

const LETTERS = 'TRWAGMYFPDXBNJZSQVHLCKE';

/** Spain — DNI / NIF: 8 digits and a control letter (`12345678Z`). */
export function isValidNif(value: string): boolean {
  const v = alnumOf(value);
  if (!/^\d{8}[A-Z]$/.test(v)) return false;
  return LETTERS[Number(v.slice(0, 8)) % 23] === v[8];
}

/** Spain — NIE (foreigners): X, Y or Z, 7 digits and a control letter. */
export function isValidNie(value: string): boolean {
  const v = alnumOf(value);
  if (!/^[XYZ]\d{7}[A-Z]$/.test(v)) return false;
  const prefix = 'XYZ'.indexOf(v[0] as string);
  return LETTERS[Number(`${prefix}${v.slice(1, 8)}`) % 23] === v[8];
}

export const ES: CountryRules = {
  code: 'ES',
  name: 'Spain',
  documents: [
    {
      name: 'DNI/NIF',
      labels: ['DNI', 'NIF', 'D\\.N\\.I\\.', 'N\\.I\\.F\\.'],
      format: '\\d{8}[ -]?[A-Za-z]',
      validate: isValidNif,
      standalone: '\\d{8}-?[A-Z]',
    },
    {
      name: 'NIE',
      labels: ['NIE', 'N\\.I\\.E\\.'],
      format: '[XYZxyz][ -]?\\d{7}[ -]?[A-Za-z]',
      validate: isValidNie,
      standalone: '[XYZ]-?\\d{7}-?[A-Z]',
    },
  ],
};
