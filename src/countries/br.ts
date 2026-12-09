import { allSame, digitsOf } from './checksum';
import type { CountryRules } from './types';

/** Brazil — CPF: 11 digits (`123.456.789-09`) with two mod-11 check digits. */
export function isValidCpf(value: string): boolean {
  const d = digitsOf(value);
  if (d.length !== 11 || allSame(d)) return false;
  const check = (len: number) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(d[i]) * (len + 1 - i);
    const r = (sum * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return check(9) === Number(d[9]) && check(10) === Number(d[10]);
}

/** Brazil — RG: format varies by state; 7 to 9 characters, last one may be X. */
export function isValidRg(value: string): boolean {
  const v = value.replace(/[^0-9Xx]/g, '');
  return v.length >= 7 && v.length <= 10;
}

export const BR: CountryRules = {
  code: 'BR',
  name: 'Brazil',
  documents: [
    {
      name: 'CPF',
      labels: ['CPF', 'C\\.P\\.F\\.'],
      format: '\\d{3}\\.?\\d{3}\\.?\\d{3}-?\\d{2}',
      validate: isValidCpf,
      standalone: '\\d{3}\\.\\d{3}\\.\\d{3}-\\d{2}|\\d{11}',
    },
    {
      name: 'RG',
      labels: ['RG', 'R\\.G\\.'],
      wordLabels: ['registro geral'],
      format: '\\d{1,2}\\.?\\d{3}\\.?\\d{3}-?[\\dXx]',
      validate: isValidRg,
    },
  ],
};
