import { alnumOf, plausibleDate } from './checksum';
import type { CountryRules } from './types';

const CURP_CHARS = '0123456789ABCDEFGHIJKLMNÑOPQRSTUVWXYZ';
const RFC_CHARS = '0123456789ABCDEFGHIJKLMN&OPQRSTUVWXYZ Ñ';
const STATES = new Set(
  'AS BC BS CC CL CM CS CH DF DG GT GR HG JC MC MN MS NT NL OC PL QT QR SP SL SR TC TS TL VZ YN ZS NE'.split(
    ' ',
  ),
);

/** Mexico — CURP: 18 characters with a birth date, sex, state and a check digit. */
export function isValidCurp(value: string): boolean {
  const v = alnumOf(value);
  if (!/^[A-Z]{4}\d{6}[HMX][A-Z]{2}[A-Z]{3}[A-Z0-9]\d$/.test(v)) return false;
  if (!plausibleDate(v.slice(6, 8), v.slice(8, 10)) || !STATES.has(v.slice(11, 13))) return false;
  let sum = 0;
  for (let i = 0; i < 17; i++) sum += CURP_CHARS.indexOf(v[i] as string) * (18 - i);
  return (10 - (sum % 10)) % 10 === Number(v[17]);
}

/** Mexico — RFC: 12 (companies) or 13 (people) characters ending in a check character. */
export function isValidRfc(value: string): boolean {
  const v = alnumOf(value);
  if (!/^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{2}[0-9A]$/.test(v)) return false;
  const date = v.slice(-9, -3);
  if (!plausibleDate(date.slice(2, 4), date.slice(4, 6))) return false;
  const padded = v.length === 12 ? ` ${v}` : v;
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += RFC_CHARS.indexOf(padded[i] as string) * (13 - i);
  const rest = 11 - (sum % 11);
  const check = rest === 11 ? '0' : rest === 10 ? 'A' : String(rest);
  return check === padded[12];
}

export const MX: CountryRules = {
  code: 'MX',
  name: 'Mexico',
  documents: [
    {
      name: 'CURP',
      labels: ['CURP'],
      format: '[A-Za-z]{4}\\d{6}[HMXhmx][A-Za-z]{5}[A-Za-z0-9]\\d',
      validate: isValidCurp,
      standalone: '[A-Z]{4}\\d{6}[HMX][A-Z]{5}[A-Z0-9]\\d',
    },
    {
      name: 'RFC',
      labels: ['RFC', 'R\\.F\\.C\\.'],
      format: '[A-Za-zÑñ&]{3,4}-?\\d{6}-?[A-Za-z0-9]{3}',
      validate: isValidRfc,
      // People's RFC (13 characters); the 12-character company RFC is not personal data.
      standalone: '[A-ZÑ&]{4}\\d{6}[A-Z0-9]{2}[0-9A]',
    },
  ],
};
