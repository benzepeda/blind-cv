import { ALL_COUNTRIES, COUNTRIES, type CountryRules } from './countries';
import { ALL_LANGUAGES, LANGUAGE_PACKS, type LanguagePack } from './i18n';
import { alternation, fold, splitLines, splitSegments, type Line, type Segment } from './text';
import type { CountryCode, FindingType, Language, Options, ReplacementMode } from './types';

export const ALL_TYPES: readonly FindingType[] = [
  'name',
  'email',
  'phone',
  'url',
  'social',
  'address',
  'id',
  'birthdate',
  'age',
  'gender',
  'marital-status',
  'nationality',
  'religion',
  'children',
  'photo',
];

/** A possible finding, before overlaps are resolved. */
export interface Candidate {
  type: FindingType;
  start: number;
  end: number;
  /** Start of the field label (`Email:`) when the value came after one; removed in `remove` mode. */
  labelStart?: number;
  detail?: string;
}

/** Options with every default filled in. */
export interface ResolvedOptions {
  languages: Language[];
  countries: CountryCode[];
  types: Set<FindingType>;
  mode: ReplacementMode;
  labelLanguage: Language | undefined;
  mask: string;
  keep: (string | RegExp)[];
  names: string[];
  /** Internal: skip the "first line is the name" rule (used for JSON fields). */
  noHeader: boolean;
}

export function resolveOptions(options: Options = {}, noHeader = false): ResolvedOptions {
  const languages = (options.languages ?? ALL_LANGUAGES).filter((l) => l in LANGUAGE_PACKS);
  const countries = (options.countries ?? ALL_COUNTRIES).map(
    (c) => String(c).toUpperCase() as CountryCode,
  );
  const unknown = countries.filter((c) => !(c in COUNTRIES));
  if (unknown.length) {
    throw new RangeError(
      `blind-cv: unsupported country code(s): ${unknown.join(', ')}. Supported: ${ALL_COUNTRIES.join(', ')}`,
    );
  }
  const mode = options.mode ?? 'redact';
  if (!['redact', 'mask', 'remove'].includes(mode)) {
    throw new RangeError(`blind-cv: unknown mode "${String(mode)}"`);
  }
  return {
    languages: languages.length ? languages : ALL_LANGUAGES,
    countries,
    types: new Set(options.types ?? ALL_TYPES),
    mode,
    labelLanguage: options.labelLanguage,
    mask: options.mask ?? '████',
    keep: options.keep ?? [],
    names: options.names ?? [],
    noHeader,
  };
}

export interface Context {
  text: string;
  /** Same length as `text`: lower case, no accents. */
  folded: string;
  lines: Line[];
  segments: Segment[];
  packs: LanguagePack[];
  countries: CountryRules[];
  options: ResolvedOptions;
  /** Indexes of lines that are section headings. */
  headings: Set<number>;
  /** True if the offset is in the CV header or in a personal-data section. */
  isPersonal: (offset: number) => boolean;
  /** Names of the candidate collected so far (from options, labels and the header). */
  names: string[];
  /** Union of all packs' lists, compiled once per context. */
  lists: {
    sections: RegExp;
    personalSections: RegExp;
    documentTitles: RegExp;
    jobWords: RegExp;
  };
}

/** Strips bullets, numbering and trailing colons from a possible heading. */
export function headingText(line: string): string {
  return fold(line)
    .replace(/^[\s\W\d_]+/u, '')
    .replace(/[\s:.\-–—_]+$/u, '')
    .replace(/\s+/g, ' ');
}

export function buildContext(text: string, options: ResolvedOptions): Context {
  const packs = options.languages.map((l) => LANGUAGE_PACKS[l]);
  const lines = splitLines(text);
  const segments = splitSegments(lines);
  const union = (pick: (p: LanguagePack) => string[]) => alternation(packs.flatMap((p) => pick(p)));
  const join = '(?:\\s+(?:and|y|e|et|&)\\s+[\\p{L} ]{1,30})?';
  const lists = {
    sections: new RegExp(`^(?:${union((p) => p.sections)})${join}$`, 'u'),
    personalSections: new RegExp(`^(?:${union((p) => p.personalSections)})$`, 'u'),
    documentTitles: new RegExp(`^(?:${union((p) => p.documentTitles)})$`, 'u'),
    jobWords: new RegExp(`^(?:${union((p) => p.jobWords)})$`, 'u'),
  };

  const headings = new Set<number>();
  const personalRanges: [number, number][] = [];
  let headerEnd = -1;
  let openPersonal = -1;
  let contentLines = 0;
  for (const line of lines) {
    const trimmed = line.text.trim();
    if (!trimmed) continue;
    contentLines++;
    const h = trimmed.length <= 50 ? headingText(trimmed) : '';
    if (h && lists.sections.test(h)) {
      headings.add(line.index);
      if (openPersonal >= 0) {
        personalRanges.push([openPersonal, line.start]);
        openPersonal = -1;
      }
      if (lists.personalSections.test(h)) openPersonal = line.start;
      else if (headerEnd < 0) headerEnd = line.start;
    } else if (headerEnd < 0 && headings.size === 0 && contentLines > 12) {
      // No heading in the first lines: treat only the top of the text as the header.
      headerEnd = line.start;
    }
  }
  if (openPersonal >= 0) personalRanges.push([openPersonal, text.length]);
  if (headerEnd < 0) headerEnd = text.length;
  // The header ends at the first non-personal section heading.
  const isPersonal = (offset: number) =>
    offset < headerEnd || personalRanges.some(([s, e]) => offset >= s && offset < e);

  return {
    text,
    folded: fold(text),
    lines,
    segments,
    packs,
    countries: options.countries.map((c) => COUNTRIES[c]),
    options,
    headings,
    isPersonal,
    names: [...options.names],
    lists,
  };
}

/** Guesses the language of a text among the given ones (for replacement labels). */
const LETTERS: Partial<Record<Language, RegExp>> = {
  es: /[ñ¿¡]/giu,
  pt: /[ãõ]/giu,
  fr: /[èëîïûùœ]/giu,
};

export function guessLanguage(folded: string, languages: Language[], raw = ''): Language {
  // Emails and links are not prose ("com" is also Portuguese for "with").
  const prose = folded.replace(
    /\S+@\S+|\S*(?:https?:\/\/|www\.)\S*|\S+\.[a-z]{2,}(?:\/\S*)?/g,
    ' ',
  );
  const words = prose.match(/\p{L}+/gu) ?? [];
  const counts = new Map<string, number>();
  for (const w of words) counts.set(w, (counts.get(w) ?? 0) + 1);
  let best: Language | undefined;
  let bestScore = 0;
  for (const lang of languages) {
    const letters = LETTERS[lang] ? (raw.match(LETTERS[lang] as RegExp) ?? []).length : 0;
    const score =
      LANGUAGE_PACKS[lang].stopwords.reduce((n, w) => n + (counts.get(w) ?? 0), 0) + 2 * letters;
    if (score > bestScore) {
      best = lang;
      bestScore = score;
    }
  }
  return best ?? (languages.includes('en') ? 'en' : (languages[0] ?? 'en'));
}
