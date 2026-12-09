import { alnumOf } from './checksum';
import type { CountryRules } from './types';

/** Chile — RUT / RUN: `12.345.678-5`, mod-11 check digit (0–9 or K). */
export function isValidRut(value: string): boolean {
  const v = alnumOf(value);
  if (!/^\d{7,8}[0-9K]$/.test(v)) return false;
  const body = v.slice(0, -1);
  let sum = 0;
  let factor = 2;
  for (let i = body.length - 1; i >= 0; i--) {
    sum += Number(body[i]) * factor;
    factor = factor === 7 ? 2 : factor + 1;
  }
  const rest = 11 - (sum % 11);
  const check = rest === 11 ? '0' : rest === 10 ? 'K' : String(rest);
  return check === v[v.length - 1];
}

export const CL: CountryRules = {
  code: 'CL',
  name: 'Chile',
  documents: [
    {
      name: 'RUT',
      labels: ['RUT', 'RUN', 'R\\.U\\.[TN]\\.'],
      format: '\\d{1,2}\\.?\\d{3}\\.?\\d{3}-?[0-9kK]',
      validate: isValidRut,
      standalone: '\\d{1,2}\\.\\d{3}\\.\\d{3}-[0-9kK]|\\d{7,8}-[0-9kK]',
    },
  ],
};
