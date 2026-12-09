import {
  buildContext,
  guessLanguage,
  resolveOptions,
  type Candidate,
  type Context,
  type ResolvedOptions,
} from './context';
import { detectAddresses } from './detectors/address';
import { detectEmails, detectPhones, detectUrls } from './detectors/contact';
import { detectFields } from './detectors/fields';
import { detectIds } from './detectors/ids';
import {
  detectNames,
  detectPersonalDomains,
  detectReferenceNames,
  findHeaderName,
} from './detectors/names';
import { detectPersonal } from './detectors/personal';
import { LANGUAGE_PACKS } from './i18n';
import { resolve } from './resolve';
import type { AnonymizeResult, Finding, FindingType, Language, Options } from './types';

function assertText(text: unknown): asserts text is string {
  if (typeof text !== 'string') {
    throw new TypeError(`blind-cv: expected a string, got ${text === null ? 'null' : typeof text}`);
  }
}

/** Runs every detector and returns the context and the resolved candidates. */
export function collect(
  text: string,
  options: ResolvedOptions,
): { ctx: Context; found: Candidate[] } {
  const ctx = buildContext(text, options);
  const candidates = detectFields(ctx);
  if (!options.noHeader && !candidates.some((c) => c.type === 'name')) {
    const header = findHeaderName(ctx);
    if (header) ctx.names.push(header);
  }
  candidates.push(
    ...detectEmails(ctx),
    ...detectUrls(ctx),
    ...detectPhones(ctx),
    ...detectIds(ctx),
    ...detectPersonal(ctx),
    ...detectAddresses(ctx),
    ...detectNames(ctx),
    ...detectReferenceNames(ctx),
    ...detectPersonalDomains(ctx),
  );
  return { ctx, found: resolve(ctx, candidates) };
}

/** The text that replaces a finding of the given type. */
export function replacementFor(
  type: FindingType,
  options: Pick<ResolvedOptions, 'mode' | 'mask'>,
  language: Language,
): string {
  if (options.mode === 'mask') return options.mask;
  if (options.mode === 'remove') return '';
  return `[${LANGUAGE_PACKS[language].labels[type]}]`;
}

export function labelLanguage(ctx: Context): Language {
  return ctx.options.labelLanguage ?? guessLanguage(ctx.folded, ctx.options.languages, ctx.text);
}

/** Converts resolved candidates into public findings (positions refer to the input). */
export function toFindings(
  ctx: Context,
  found: Candidate[],
  language = labelLanguage(ctx),
): Finding[] {
  const remove = ctx.options.mode === 'remove';
  return found.map((c) => {
    const start = remove && c.labelStart !== undefined ? c.labelStart : c.start;
    const f: Finding = {
      type: c.type,
      value: ctx.text.slice(start, c.end),
      start,
      end: c.end,
      replacement: replacementFor(c.type, ctx.options, language),
    };
    if (c.detail) f.detail = c.detail;
    return f;
  });
}

const MARK = '';

/** In `remove` mode, cleans the separators and empty lines a removal leaves behind. */
function tidy(text: string): string {
  const lines = text.split('\n').flatMap((line) => {
    if (!line.includes(MARK)) return [line];
    const indent = /^[ \t]*/.exec(line)?.[0] ?? '';
    const l = line
      .slice(indent.length)
      .replace(new RegExp(MARK, 'g'), '')
      .replace(/[ \t]*([|•·,;/])(?:[ \t]*[|•·,;/])+[ \t]*/g, (_, s: string) =>
        s === ',' || s === ';' ? `${s} ` : ` ${s} `,
      )
      .replace(/^[ \t]*[|•·,;/:–—-][ \t]*/, '')
      .replace(/[ \t]*[|•·,;/:–—-][ \t]*$/, '')
      .replace(/\(\s*\)|\[\s*\]/g, '')
      .replace(/(\S)[ \t]{2,}(?=\S)/g, '$1 ')
      .trimEnd();
    return /[\p{L}\p{N}]/u.test(l) ? [indent + l] : [MARK];
  });
  const out: string[] = [];
  let dropped = false;
  for (const line of lines) {
    if (line === MARK) {
      dropped = true;
      continue;
    }
    // A removed block between two blank lines would leave a double gap.
    if (dropped && !line.trim() && out.length && !out[out.length - 1]?.trim()) continue;
    dropped = false;
    out.push(line);
  }
  return out.join('\n');
}

/** Builds the output text from non-overlapping findings. */
export function render(text: string, findings: Finding[], remove: boolean): string {
  let out = '';
  let pos = 0;
  for (const f of findings) {
    out += text.slice(pos, f.start) + (remove ? MARK : f.replacement);
    pos = f.end;
  }
  out += text.slice(pos);
  return remove ? tidy(out) : out;
}

/**
 * Finds personal data in a CV without changing it.
 *
 * @example
 * detect('Ana López — ana@example.com')
 * // [{ type: 'name', value: 'Ana López', ... }, { type: 'email', ... }]
 */
export function detect(text: string, options?: Options): Finding[] {
  assertText(text);
  const { ctx, found } = collect(text, resolveOptions(options));
  return toFindings(ctx, found);
}

/**
 * Anonymizes a CV: returns the text with personal data replaced, and the list
 * of everything that was replaced.
 *
 * @example
 * anonymize('Ana López\nEmail: ana@example.com').text
 * // '[NAME]\nEmail: [EMAIL]'
 */
export function anonymize(text: string, options?: Options): AnonymizeResult {
  assertText(text);
  const resolved = resolveOptions(options);
  const { ctx, found } = collect(text, resolved);
  const findings = toFindings(ctx, found);
  return { text: render(text, findings, resolved.mode === 'remove'), findings };
}
