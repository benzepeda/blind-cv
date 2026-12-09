/** Check-digit helpers shared by the country rules. */

/** Only the ASCII digits of a string. */
export function digitsOf(value: string): string {
  return value.replace(/\D/g, '');
}

/** Only the ASCII letters and digits of a string, upper-cased. */
export function alnumOf(value: string): string {
  return value.toUpperCase().replace(/[^0-9A-ZÑ&]/g, '');
}

/** Luhn (mod 10) check, used by Canada's SIN and the Dominican cédula. */
export function luhn(digits: string): boolean {
  if (!/^\d+$/.test(digits)) return false;
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = Number(digits[i]);
    if (double) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    double = !double;
  }
  return sum % 10 === 0;
}

/** Weighted sum of the digits with the given weights (left to right). */
export function weightedSum(digits: string, weights: readonly number[]): number {
  let sum = 0;
  for (let i = 0; i < weights.length; i++) sum += Number(digits[i] ?? 0) * (weights[i] ?? 0);
  return sum;
}

/** True when every digit is the same (`111.111.111-11`): never a real number. */
export function allSame(digits: string): boolean {
  return /^(\d)\1*$/.test(digits);
}

/** True when `yy`/`mm`/`dd` (strings of digits) form a plausible calendar date. */
export function plausibleDate(mm: string, dd: string): boolean {
  const m = Number(mm);
  const d = Number(dd);
  return m >= 1 && m <= 12 && d >= 1 && d <= 31;
}
