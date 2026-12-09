import type { Candidate, Context } from '../context';
import { PASSPORT, type IdentityDocument } from '../countries';
import type { CountryCode } from '../types';

/** "No.", "Nº", "N°", "Nr.", "Número", "#", ":" between a label and the number. */
const CONNECTOR =
  '[ \\t.:#º°–-]*(?:(?:[Nn](?:[º°oO]|[rR]|[uú]m(?:ero)?|[uU]mber)\\.?|#)[ \\t:#–-]*)?';
const BEFORE = '(?<![\\p{L}\\p{N}])';
const AFTER = '(?![\\p{L}\\p{N}])';

interface Hit extends Candidate {
  valid: boolean;
  country?: CountryCode;
  doc: string;
}

function labelled(ctx: Context, doc: IdentityDocument, country?: CountryCode): Hit[] {
  const hits: Hit[] = [];
  const groups: [string[], string][] = [
    [doc.labels, 'gu'],
    [doc.wordLabels ?? [], 'giu'],
  ];
  for (const [labels, flags] of groups) {
    if (!labels.length) continue;
    const re = new RegExp(
      `${BEFORE}(?:${labels.join('|')})(?![\\p{L}])${CONNECTOR}(${doc.format})${AFTER}`,
      flags,
    );
    for (const m of ctx.text.matchAll(re)) {
      const value = m[1] as string;
      const start = m.index + m[0].length - value.length;
      const hit: Hit = {
        type: 'id',
        start,
        end: start + value.length,
        labelStart: m.index,
        valid: doc.validate ? doc.validate(value) : true,
        doc: doc.name,
      };
      if (country) hit.country = country;
      hits.push(hit);
    }
  }
  return hits;
}

function standalone(ctx: Context, doc: IdentityDocument, country: CountryCode): Hit[] {
  if (!doc.standalone || !doc.validate) return [];
  const re = new RegExp(`${BEFORE}(?<![./-])(?:${doc.standalone})${AFTER}(?![./-]\\d)`, 'gu');
  const hits: Hit[] = [];
  for (const m of ctx.text.matchAll(re)) {
    if (doc.validate(m[0])) {
      hits.push({
        type: 'id',
        start: m.index,
        end: m.index + m[0].length,
        valid: true,
        country,
        doc: doc.name,
      });
    }
  }
  return hits;
}

/**
 * Identity documents of the enabled countries, plus labelled passports.
 * When the same number fits several countries (a "Cédula" can be from many),
 * the detail lists every country whose check digit matches.
 */
export function detectIds(ctx: Context): Candidate[] {
  const hits: Hit[] = labelled(ctx, PASSPORT);
  for (const rules of ctx.countries) {
    for (const doc of rules.documents) {
      hits.push(...labelled(ctx, doc, rules.code), ...standalone(ctx, doc, rules.code));
    }
  }
  const bySpan = new Map<string, Hit[]>();
  for (const h of hits) {
    const key = `${h.start}:${h.end}`;
    bySpan.set(key, [...(bySpan.get(key) ?? []), h]);
  }
  const out: Candidate[] = [];
  for (const group of bySpan.values()) {
    const valid = group.filter((h) => h.valid);
    const chosen = valid.length ? valid : group;
    const first = chosen[0] as Hit;
    const countries = [...new Set(chosen.map((h) => h.country).filter(Boolean))];
    const docs = [...new Set(chosen.map((h) => h.doc))].join('/');
    const labelStart = group.find((h) => h.labelStart !== undefined)?.labelStart;
    const c: Candidate = {
      type: 'id',
      start: first.start,
      end: first.end,
      detail: countries.length ? `${docs} (${countries.join('/')})` : docs,
    };
    if (labelStart !== undefined) c.labelStart = labelStart;
    out.push(c);
  }
  return out;
}
