import type { FindingType, Language } from '../types';

/**
 * Field labels a CV uses before a value (`Email: ...`, `Nacionalidad: ...`).
 * `location` only counts in the header / personal-data part of a CV, so a
 * `Location: Madrid` under a job is left alone.
 */
export type FieldKind =
  | 'name'
  | 'email'
  | 'phone'
  | 'address'
  | 'location'
  | 'birthdate'
  | 'birthplace'
  | 'age'
  | 'gender'
  | 'marital-status'
  | 'nationality'
  | 'religion'
  | 'children'
  | 'id'
  | 'social'
  | 'website';

/**
 * Everything blind-cv knows about one language.
 *
 * All word lists are RegExp sources written in *folded* form: lower case and
 * without accents (`telefono`, not `Teléfono`), because they are matched
 * against a folded copy of the text. Use `['’]` for apostrophes.
 */
export interface LanguagePack {
  code: Language;
  /** Replacement labels for `redact` mode, without brackets. */
  labels: Record<FindingType, string>;
  /** Field labels, by kind. */
  fields: Partial<Record<FieldKind, string[]>>;
  /** Values recognised without a label, in the header or a personal-data section. */
  values: {
    gender: string[];
    marital: string[];
    religion: string[];
    /** Demonyms. Leave out the ones that are also language names (`english`, `espanol`...). */
    nationality: string[];
  };
  /** Words for "years" after an age: `anos`, `years`, `ans`. */
  ageUnits: string[];
  /** Words that make "NN years" unambiguous: `de edad`, `old`. */
  ageSuffixes: string[];
  /** Words right before an age: `tengo`, `aged`, `j['’]ai`. */
  ageIntros: string[];
  /** "born" followed by a date or a year: `nacid[oa] (?:el|en)`. */
  born: string[];
  /** Words for children: `hij[oa]s?`. */
  children: string[];
  /** Small numbers written as words (1 to 6 is enough). */
  numbers: string[];
  /** Words before a number of children: `con`, `padre de`. */
  childrenIntros: string[];
  /** "no children": `sin hijos`. */
  noChildren: string[];
  /** Month names and abbreviations. */
  months: string[];
  /** Section headings (`experiencia laboral`). */
  sections: string[];
  /** Headings of a references section (`referencias`): names there are redacted. */
  referenceSections: string[];
  /** Headings of a personal-data section (`datos personales`). */
  personalSections: string[];
  /** Document titles that are not a name (`curriculum vitae`). */
  documentTitles: string[];
  /** Words that mean a line is a job title, not a person's name. */
  jobWords: string[];
  /** Very common words, used only to guess the language of the text. */
  stopwords: string[];
}
