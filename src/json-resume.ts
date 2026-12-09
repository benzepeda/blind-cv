import { collect, labelLanguage, render, replacementFor, toFindings } from './anonymize';
import { buildContext, resolveOptions, type ResolvedOptions } from './context';
import { socialNetwork } from './detectors/contact';
import { nameTokens } from './detectors/names';
import { fold } from './text';
import type { Finding, FindingType, Language, Options } from './types';

/** The parts of the JSON Resume schema (https://jsonresume.org/schema) blind-cv changes. */
export interface JsonResume {
  basics?: {
    name?: string;
    label?: string;
    image?: string;
    email?: string;
    phone?: string;
    url?: string;
    summary?: string;
    location?: {
      address?: string;
      postalCode?: string;
      city?: string;
      countryCode?: string;
      region?: string;
      [key: string]: unknown;
    };
    profiles?: { network?: string; username?: string; url?: string; [key: string]: unknown }[];
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

export interface AnonymizeJsonResumeResult<T> {
  /** A copy of the resume with personal data replaced (the input is not modified). */
  resume: T;
  /** What was replaced; `path` says where, `start`/`end` are offsets inside that string. */
  findings: Finding[];
}

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

const BASICS_FIELDS: Record<string, FindingType> = {
  name: 'name',
  email: 'email',
  phone: 'phone',
  url: 'url',
  image: 'photo',
};

const isRecord = (v: unknown): v is Record<string, Json> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function allStrings(node: Json, out: string[] = []): string[] {
  if (typeof node === 'string') out.push(node);
  else if (Array.isArray(node)) node.forEach((n) => allStrings(n, out));
  else if (isRecord(node)) Object.values(node).forEach((n) => allStrings(n, out));
  return out;
}

/**
 * Anonymizes a CV in JSON Resume format. Clears `basics.name`, `image`,
 * `email`, `phone`, `url`, `location` and `profiles`, the names of
 * `references`, and anonymizes every other text field (summaries,
 * highlights...). Dates, companies, positions and skills are kept.
 */
export function anonymizeJsonResume<T extends object = JsonResume>(
  resume: T,
  options: Options = {},
): AnonymizeJsonResumeResult<T> {
  if (!isRecord(resume)) throw new TypeError('blind-cv: expected a JSON Resume object');
  const copy = JSON.parse(JSON.stringify(resume)) as Record<string, Json>;
  const basics = isRecord(copy.basics) ? copy.basics : undefined;
  const names = [...(options.names ?? [])];
  if (basics && typeof basics.name === 'string' && basics.name.trim()) names.push(basics.name);
  const resolved: ResolvedOptions = resolveOptions({ ...options, names }, true);
  const probe = buildContext(allStrings(copy).join('\n'), resolved);
  const language: Language = labelLanguage(probe);
  const tokens = nameTokens(probe).plain;
  const findings: Finding[] = [];
  const remove = resolved.mode === 'remove';

  /** Replaces (or, in `remove` mode, deletes) a whole field. */
  const whole = (
    obj: Record<string, Json>,
    key: string,
    type: FindingType,
    path: string,
    detail?: string,
  ) => {
    const value = obj[key];
    if (typeof value !== 'string' || !value || !resolved.types.has(type)) return;
    const replacement = type === 'photo' ? '' : replacementFor(type, resolved, language);
    const f: Finding = { type, value, start: 0, end: value.length, replacement, path };
    if (detail) f.detail = detail;
    findings.push(f);
    if (remove || type === 'photo') delete obj[key];
    else obj[key] = replacement;
  };

  const text = (value: string, path: string): string => {
    const { ctx, found } = collect(value, resolved);
    const fs = toFindings(ctx, found, language);
    for (const f of fs) findings.push({ ...f, path });
    return fs.length ? render(value, fs, remove) : value;
  };

  const walk = (node: Json, path: string): Json => {
    if (typeof node === 'string') {
      const key = path.split('.').pop() ?? '';
      if (/date$/i.test(key)) return node;
      if (/^(?:url|website)$/i.test(key)) {
        // Company and project links stay, unless they point to a profile or a personal domain.
        const host = fold(node.replace(/[.-]/g, ''));
        if (!socialNetwork(node) && !tokens.some((t) => t.length >= 4 && host.includes(t)))
          return node;
        const type: FindingType = socialNetwork(node) ? 'social' : 'url';
        if (!resolved.types.has(type)) return node;
        const replacement = replacementFor(type, resolved, language);
        findings.push({ type, value: node, start: 0, end: node.length, replacement, path });
        return replacement;
      }
      return text(node, path);
    }
    if (Array.isArray(node)) return node.map((n, i) => walk(n, `${path}[${i}]`));
    if (isRecord(node)) {
      for (const [k, v] of Object.entries(node)) node[k] = walk(v, path ? `${path}.${k}` : k);
    }
    return node;
  };

  if (basics) {
    for (const [key, type] of Object.entries(BASICS_FIELDS))
      whole(basics, key, type, `basics.${key}`);
    const location = basics.location;
    if (isRecord(location) && resolved.types.has('address')) {
      for (const key of Object.keys(location))
        whole(location, key, 'address', `basics.location.${key}`);
      if (remove || !Object.keys(location).length) delete basics.location;
    }
    if (Array.isArray(basics.profiles) && resolved.types.has('social')) {
      basics.profiles.forEach((p, i) => {
        if (!isRecord(p)) return;
        const network = typeof p.network === 'string' ? p.network : undefined;
        whole(p, 'username', 'social', `basics.profiles[${i}].username`, network);
        whole(p, 'url', 'social', `basics.profiles[${i}].url`, network);
      });
      if (remove) delete basics.profiles;
    }
  }
  if (Array.isArray(copy.references) && resolved.types.has('name')) {
    copy.references.forEach((r, i) => {
      if (isRecord(r)) whole(r, 'name', 'name', `references[${i}].name`, 'reference');
    });
  }
  const result = walk(copy, '') as T;
  return { resume: result, findings };
}
