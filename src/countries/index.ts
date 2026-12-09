import type { CountryCode } from '../types';
import { AR } from './ar';
import { BO } from './bo';
import { BR } from './br';
import { CA } from './ca';
import { CL } from './cl';
import { CO } from './co';
import { CR } from './cr';
import { DO } from './do';
import { EC } from './ec';
import { ES } from './es';
import { FR } from './fr';
import { GB } from './gb';
import { GT } from './gt';
import { HN } from './hn';
import { MX } from './mx';
import { PA } from './pa';
import { PE } from './pe';
import { SV } from './sv';
import { US } from './us';
import { UY } from './uy';
import { VE } from './ve';
import type { CountryRules } from './types';

export type { CountryRules, IdentityDocument } from './types';
export { PASSPORT } from './passport';

/**
 * Every supported country. To add one, create `xx.ts` next to this file
 * (see CONTRIBUTING.md) and list it here.
 */
export const COUNTRIES: Record<CountryCode, CountryRules> = {
  AR,
  BO,
  BR,
  CA,
  CL,
  CO,
  CR,
  DO,
  EC,
  ES,
  FR,
  GB,
  GT,
  HN,
  MX,
  PA,
  PE,
  SV,
  US,
  UY,
  VE,
};

export const ALL_COUNTRIES = Object.keys(COUNTRIES) as CountryCode[];
