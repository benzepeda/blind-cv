/** Languages with built-in keyword lists and replacement labels. */
export type Language = 'en' | 'es' | 'pt' | 'fr';

/** Kinds of personal data blind-cv can find. */
export type FindingType =
  | 'name'
  | 'email'
  | 'phone'
  | 'url'
  | 'social'
  | 'address'
  | 'id'
  | 'birthdate'
  | 'age'
  | 'gender'
  | 'marital-status'
  | 'nationality'
  | 'religion'
  | 'children'
  | 'photo';

/**
 * How each finding is replaced.
 * - `redact`: a readable label in brackets, e.g. `[NAME]` or `[NOMBRE]`.
 * - `mask`: a block of `█` characters.
 * - `remove`: the finding (and its field label, when there is one) is deleted.
 */
export type ReplacementMode = 'redact' | 'mask' | 'remove';

/** ISO 3166-1 alpha-2 codes of the countries with identity-document rules. */
export type CountryCode =
  | 'AR'
  | 'BO'
  | 'BR'
  | 'CA'
  | 'CL'
  | 'CO'
  | 'CR'
  | 'DO'
  | 'EC'
  | 'ES'
  | 'FR'
  | 'GB'
  | 'GT'
  | 'HN'
  | 'MX'
  | 'PA'
  | 'PE'
  | 'SV'
  | 'US'
  | 'UY'
  | 'VE';

/** One piece of personal data found in the input. */
export interface Finding {
  /** What kind of data it is. */
  type: FindingType;
  /** The original text, exactly as it appears in the input (`input.slice(start, end)`). */
  value: string;
  /** Start offset in the input (UTF-16 code units, like `String.prototype.slice`). */
  start: number;
  /** End offset in the input (exclusive). */
  end: number;
  /** The text that replaces it in the output. */
  replacement: string;
  /** Extra detail when available, e.g. `"BR CPF"` or `"LinkedIn"`. */
  detail?: string;
  /** For JSON Resume input: the property path the finding belongs to, e.g. `"basics.email"`. */
  path?: string;
}

export interface Options {
  /** Languages whose keywords are used for detection. Default: all (`en`, `es`, `pt`, `fr`). */
  languages?: Language[];
  /** Countries whose identity documents are detected. Default: all supported countries. */
  countries?: CountryCode[];
  /** Kinds of data to find. Default: all. */
  types?: FindingType[];
  /** How findings are replaced. Default: `redact`. */
  mode?: ReplacementMode;
  /** Language of the `[LABELS]` in `redact` mode. Default: guessed from the text. */
  labelLanguage?: Language;
  /** Text used in `mask` mode. Default: `████`. */
  mask?: string;
  /**
   * Terms that must never be changed (company names, products, places...).
   * Strings are matched case- and accent-insensitively as whole words; RegExps are used as given.
   */
  keep?: (string | RegExp)[];
  /** Extra names of the candidate you already know (for example from your ATS). */
  names?: string[];
}

export interface AnonymizeResult {
  /** The anonymized text. */
  text: string;
  /** Everything that was replaced, in order of appearance. */
  findings: Finding[];
}
