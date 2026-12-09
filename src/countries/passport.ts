import type { IdentityDocument } from './types';

/**
 * Passports of any country, only when labelled ("Passport No. X1234567",
 * "Pasaporte: G12345678", "N° de passeport : 12AB34567"). Passport numbers
 * have no common format, so they are never detected without a label.
 */
export const PASSPORT: IdentityDocument = {
  name: 'Passport',
  labels: [],
  wordLabels: [
    'passport(?: number| no\\.?| #)?',
    'pasaporte',
    'passaporte',
    'passeport',
    'n(?:[°º]|o\\.?|[uú]mero|um[eé]ro)? ?(?:de |do )?pas(?:s)?(?:aporte|eport)',
  ],
  format: '[A-Za-z]{0,3}\\d{5,9}[A-Za-z]?|[A-Za-z0-9]{2}[A-Za-z]{2}\\d{5}',
};
