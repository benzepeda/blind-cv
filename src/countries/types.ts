import type { CountryCode } from '../types';

/**
 * One identity document of one country.
 *
 * `labels` are matched case-sensitively (acronyms such as `DNI` or `CPF` only
 * count in upper case, so the Spanish word "sin" is not a Canadian SIN), and
 * `wordLabels` case-insensitively. A label is followed by an optional "No.",
 * "Nº", "#" or ":" and then by a number in `format`.
 */
export interface IdentityDocument {
  /** Short name shown in findings, e.g. `CPF`. */
  name: string;
  /** Case-sensitive labels (RegExp sources). */
  labels: string[];
  /** Case-insensitive labels (RegExp sources, write accents as classes: `c[eé]dula`). */
  wordLabels?: string[];
  /** The number after a label (RegExp source, no anchors, no capture groups). */
  format: string;
  /** Validates a candidate (check digit, valid ranges). Receives the raw matched text. */
  validate?: (value: string) => boolean;
  /**
   * A format distinctive enough to be found without a label (RegExp source).
   * Only used together with `validate`, which must pass.
   */
  standalone?: string;
}

export interface CountryRules {
  code: CountryCode;
  /** English name of the country. */
  name: string;
  documents: IdentityDocument[];
}
