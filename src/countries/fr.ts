import type { CountryRules } from './types';

/**
 * France — NIR (numéro de sécurité sociale): 13 characters and a 2-digit key,
 * key = 97 − (number mod 97). Corsica uses 2A / 2B for the department.
 */
export function isValidNir(value: string): boolean {
  const v = value.toUpperCase().replace(/\s/g, '');
  if (!/^[12]\d{4}(?:\d{2}|2[AB])\d{8}$/.test(v)) return false;
  const body = v.slice(0, 13).replace('2A', '19').replace('2B', '18');
  const key = 97 - (Number(body) % 97);
  return key === Number(v.slice(13));
}

const NIR = '[12] ?\\d{2} ?\\d{2} ?(?:\\d{2}|2[ABab]) ?\\d{3} ?\\d{3} ?\\d{2}';

export const FR: CountryRules = {
  code: 'FR',
  name: 'France',
  documents: [
    {
      name: 'NIR',
      labels: ['NIR', 'INSEE'],
      wordLabels: [
        'num[eé]ro de s[eé]curit[eé] sociale',
        'n[°º]\\.? ?de s[eé]curit[eé] sociale',
        's[eé]curit[eé] sociale',
      ],
      format: NIR,
      validate: isValidNir,
      standalone: NIR,
    },
  ],
};
