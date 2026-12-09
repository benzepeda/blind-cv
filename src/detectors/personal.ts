import type { Candidate, Context } from '../context';
import { alternation, trimRange, WB_END, WB_START } from '../text';
import type { FindingType } from '../types';

/** RegExp source for a date (numeric or with a month name) or a bare year, on folded text. */
export function dateSource(ctx: Context): string {
  const months = alternation(ctx.packs.flatMap((p) => p.months));
  const M = `(?:${months})${WB_END}\\.?`;
  return [
    '\\d{1,2}[./-]\\d{1,2}[./-](?:\\d{4}|\\d{2})(?!\\d)',
    '\\d{4}[./-]\\d{1,2}[./-]\\d{1,2}(?!\\d)',
    `\\d{1,2}(?:st|nd|rd|th|er|o|º|°)?[ \\t\\u00a0]+(?:de[ \\t\\u00a0]+)?${M},?[ \\t\\u00a0]+(?:de[ \\t\\u00a0]+|del[ \\t\\u00a0]+)?\\d{4}`,
    `${M}[ \\t\\u00a0]+\\d{1,2}(?:st|nd|rd|th)?,?[ \\t\\u00a0]+\\d{4}`,
    `${M}[ \\t\\u00a0]+(?:de[ \\t\\u00a0]+)?\\d{4}`,
    '(?:19|20)\\d{2}(?!\\d)',
  ].join('|');
}

/** Words after "N years" that mean experience, not age. */
const NOT_AGE =
  "(?![ \\t\\u00a0]+(?:de[ \\t\\u00a0]+|d[’'][ \\t\\u00a0]*)?(?:experien|trabaj|work|labor|profesional|professional|in\\b|en\\b|of\\b|on\\b|na\\b|no\\b|em\\b|dans\\b|au\\b|at\\b|como\\b|as\\b|com\\b|con\\b|with\\b|avec\\b|leading|liderando|dirigiendo|managing|gestionando|gerenciando))";

function pieces(ctx: Context, start: number, end: number): [number, number][] {
  const out: [number, number][] = [];
  let pos = start;
  const text = ctx.text;
  for (let i = start; i <= end; i++) {
    if (i === end || text[i] === ',' || text[i] === ';' || text[i] === '\n') {
      const [s, e] = trimRange(text, pos, i, '.');
      if (e > s) out.push([s, e]);
      pos = i + 1;
    }
  }
  return out;
}

export function detectPersonal(ctx: Context): Candidate[] {
  const out: Candidate[] = [];
  const packs = ctx.packs;
  const units = alternation(packs.flatMap((p) => p.ageUnits));
  const suffixes = alternation(packs.flatMap((p) => p.ageSuffixes));
  const intros = alternation(packs.flatMap((p) => p.ageIntros));
  const age = `(?:1[4-9]|[2-9]\\d)[ \\t\\u00a0]*(?:${units})${WB_END}`;
  const add = (type: FindingType, start: number, end: number, detail?: string) => {
    const c: Candidate = { type, start, end };
    if (detail) c.detail = detail;
    out.push(c);
  };
  const scan = (re: RegExp, type: FindingType, where?: (i: number) => boolean) => {
    for (const m of ctx.folded.matchAll(re)) {
      const [s, e] = trimRange(ctx.text, m.index, m.index + m[0].length, ',.');
      if (!where || where(s)) add(type, s, e);
    }
  };

  // ── Age ──────────────────────────────────────────────────────────────────
  // "29 años de edad", "25 years old": always an age.
  scan(new RegExp(`${WB_START}${age}[ \\t\\u00a0]+(?:${suffixes})${WB_END}`, 'gu'), 'age');
  // "tengo 29 años", "aged 25", "j'ai 31 ans": only the age itself is replaced.
  for (const m of ctx.folded.matchAll(
    new RegExp(`${WB_START}(?:${intros})[ \\t\\u00a0]*:?[ \\t\\u00a0]*(${age})${NOT_AGE}`, 'gu'),
  )) {
    const value = m[1] as string;
    const start = m.index + m[0].length - value.length;
    add('age', start, start + value.length);
  }

  // ── Born ─────────────────────────────────────────────────────────────────
  const born = alternation(packs.flatMap((p) => p.born));
  scan(
    new RegExp(`${WB_START}(?:${born})[ \\t\\u00a0]*:?[ \\t\\u00a0]+(?:${dateSource(ctx)})`, 'gu'),
    'birthdate',
  );

  // ── Children ─────────────────────────────────────────────────────────────
  const kids = alternation(packs.flatMap((p) => p.children));
  const numbers = alternation(packs.flatMap((p) => p.numbers));
  const count = `(?:[1-9]|${numbers})`;
  const kidIntros = alternation(packs.flatMap((p) => p.childrenIntros));
  for (const m of ctx.folded.matchAll(
    new RegExp(
      `${WB_START}(?:${kidIntros})[ \\t\\u00a0]+(${count}[ \\t\\u00a0]+(?:${kids}))${WB_END}`,
      'gu',
    ),
  )) {
    const value = m[1] as string;
    const start = m.index + m[0].length - value.length;
    add('children', start, start + value.length);
  }
  scan(
    new RegExp(`${WB_START}(?:${alternation(packs.flatMap((p) => p.noChildren))})${WB_END}`, 'gu'),
    'children',
  );

  // ── Short values in the header or a personal-data section ────────────────
  // "Ana Pérez, 29 años, casada, 2 hijos, mexicana" — each comma piece alone.
  const exact = (src: string) => new RegExp(`^(?:${src})$`, 'u');
  const valueRules: [RegExp, FindingType][] = [
    [exact(age), 'age'],
    [exact(`${count}[ \\t\\u00a0]+(?:${kids})`), 'children'],
    [exact(alternation(packs.flatMap((p) => p.values.gender))), 'gender'],
    [exact(alternation(packs.flatMap((p) => p.values.marital))), 'marital-status'],
    [exact(alternation(packs.flatMap((p) => p.values.religion))), 'religion'],
    [exact(alternation(packs.flatMap((p) => p.values.nationality))), 'nationality'],
  ];
  const maritalLead = new RegExp(
    `^(${alternation(packs.flatMap((p) => p.values.marital))})[ \\t\\u00a0]+(?:with|and|con|y|com|e|avec|et)${WB_END}`,
    'u',
  );
  for (const seg of ctx.segments) {
    if (!ctx.isPersonal(seg.start) || ctx.headings.has(seg.line)) continue;
    for (const [s, e] of pieces(ctx, seg.start, seg.end)) {
      const piece = ctx.folded.slice(s, e).trim();
      if (piece.length > 40) continue;
      const rule = valueRules.find(([re]) => re.test(piece));
      if (rule) add(rule[1], s, e);
      // "Married with two children", "casada y con 2 hijos": the status at the start.
      const lead = maritalLead.exec(piece);
      if (!rule && lead) add('marital-status', s, s + (lead[1] as string).length);
    }
  }

  // "de nacionalidad mexicana", "of French nationality", "nationalité française".
  const nat = alternation(packs.flatMap((p) => p.fields.nationality ?? []));
  scan(
    new RegExp(
      `${WB_START}(?:de|of|da|do)[ \\t\\u00a0]+(?:${nat})[ \\t\\u00a0]+\\p{L}+(?:-\\p{L}+)?`,
      'gu',
    ),
    'nationality',
  );
  scan(
    new RegExp(`${WB_START}of[ \\t\\u00a0]+\\p{L}+[ \\t\\u00a0]+(?:${nat})${WB_END}`, 'gu'),
    'nationality',
  );

  return out;
}
