/**
 * blind-cv — anonymize CVs and resumes for blind hiring.
 *
 * @packageDocumentation
 */
export { anonymize, detect } from './anonymize';
export { anonymizeHtml, type AnonymizeHtmlResult, type HtmlOptions } from './html';
export {
  anonymizeJsonResume,
  type AnonymizeJsonResumeResult,
  type JsonResume,
} from './json-resume';
export { ALL_TYPES as FINDING_TYPES } from './context';
export { COUNTRIES, type CountryRules, type IdentityDocument } from './countries';
export { LANGUAGE_PACKS, type LanguagePack } from './i18n';
export type {
  AnonymizeResult,
  CountryCode,
  Finding,
  FindingType,
  Language,
  Options,
  ReplacementMode,
} from './types';

/** Supported country codes, for identity documents. */
export { ALL_COUNTRIES as SUPPORTED_COUNTRIES } from './countries';

/** Supported languages. */
export { ALL_LANGUAGES as SUPPORTED_LANGUAGES } from './i18n';
