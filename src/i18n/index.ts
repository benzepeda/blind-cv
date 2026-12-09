import type { Language } from '../types';
import { en } from './en';
import { es } from './es';
import { fr } from './fr';
import { pt } from './pt';
import type { LanguagePack } from './types';

export type { FieldKind, LanguagePack } from './types';

/** Built-in language packs. Add a new language by adding a file next to this one. */
export const LANGUAGE_PACKS: Record<Language, LanguagePack> = { en, es, pt, fr };

export const ALL_LANGUAGES = Object.keys(LANGUAGE_PACKS) as Language[];
