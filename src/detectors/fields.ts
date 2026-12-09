import type { Candidate, Context } from '../context';
import type { FieldKind } from '../i18n';
import { alternation, trimRange, WB_END, type Segment } from '../text';
import type { FindingType } from '../types';

const KIND_TYPE: Record<FieldKind, FindingType> = {
  name: 'name',
  email: 'email',
  phone: 'phone',
  address: 'address',
  location: 'address',
  birthdate: 'birthdate',
  birthplace: 'nationality',
  age: 'age',
  gender: 'gender',
  'marital-status': 'marital-status',
  nationality: 'nationality',
  religion: 'religion',
  children: 'children',
  id: 'id',
  social: 'social',
  website: 'url',
};

/** Fields whose value ends at the first comma ("Edad: 29, casado"). */
const STOPS_AT_COMMA = new Set<FieldKind>([
  'age',
  'gender',
  'marital-status',
  'religion',
  'nationality',
  'children',
  'id',
  'email',
  'social',
  'website',
]);

/** Fields that may come without a colon when the value is clear: "Edad 29", "Nacionalidad mexicana". */
const NO_COLON: Partial<Record<FieldKind, 'digit' | 'value'>> = {
  age: 'digit',
  children: 'digit',
  gender: 'value',
  'marital-status': 'value',
  religion: 'value',
  nationality: 'value',
};

const BULLET = '^[\\s\\-–•*>·▪]*';

interface FieldRules {
  kinds: { kind: FieldKind; withSep: RegExp; alone: RegExp; noColon?: RegExp }[];
  inline: RegExp;
}

function compile(ctx: Context): FieldRules {
  const byKind = new Map<FieldKind, string[]>();
  for (const pack of ctx.packs) {
    for (const [kind, labels] of Object.entries(pack.fields) as [FieldKind, string[]][]) {
      byKind.set(kind, [...(byKind.get(kind) ?? []), ...labels]);
    }
  }
  const values = (pick: 'gender' | 'marital' | 'religion' | 'nationality') =>
    alternation(ctx.packs.flatMap((p) => p.values[pick]));
  const valueOf: Partial<Record<FieldKind, string>> = {
    gender: values('gender'),
    'marital-status': values('marital'),
    religion: values('religion'),
    nationality: values('nationality'),
  };
  const kinds: FieldRules['kinds'] = [];
  for (const [kind, labels] of byKind) {
    const alt = alternation(labels);
    const label = `${BULLET}(?:${alt})\\.?`;
    const rule: FieldRules['kinds'][number] = {
      kind,
      withSep: new RegExp(`${label}\\s*(?:\\([^)]{0,25}\\))?\\s*(?:[:：=]|[-–—](?=\\s))\\s*`, 'u'),
      alone: new RegExp(`${label}\\s*(?:\\([^)]{0,25}\\))?\\s*[:：]?$`, 'u'),
    };
    const nc = NO_COLON[kind];
    if (nc === 'digit') rule.noColon = new RegExp(`${label}\\s+(?=\\d)`, 'u');
    else if (nc === 'value') {
      rule.noColon = new RegExp(`${label}\\s+(?=(?:${valueOf[kind]})${WB_END})`, 'u');
    }
    kinds.push(rule);
  }
  const all = alternation([...byKind.values()].flat());
  return { kinds, inline: new RegExp(`(?<=\\s)(?:${all})\\.?\\s*[:：]`, 'gu') };
}

/** Splits a segment where another label starts inside it: "Tel: 555 1234 Email: a@b.c". */
function subSegments(ctx: Context, seg: Segment, rules: FieldRules): Segment[] {
  const local = ctx.folded.slice(seg.start, seg.end);
  // Never cut inside the label the segment starts with ("Lugar de nacimiento:").
  const lead = Math.max(0, ...rules.kinds.map((k) => k.withSep.exec(local)?.[0].length ?? 0));
  const cuts = [0];
  const inline = rules.inline;
  inline.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = inline.exec(local))) if (m.index >= lead && m.index > 0) cuts.push(m.index);
  cuts.push(local.length);
  const out: Segment[] = [];
  for (let i = 0; i < cuts.length - 1; i++) {
    const [s, e] = trimRange(ctx.text, seg.start + (cuts[i] ?? 0), seg.start + (cuts[i + 1] ?? 0));
    if (e > s) out.push({ text: ctx.text.slice(s, e), start: s, end: e, line: seg.line });
  }
  return out;
}

function valueIsPlausible(ctx: Context, kind: FieldKind, value: string, at: number): boolean {
  if (!/[\p{L}\p{N}]/u.test(value)) return false;
  switch (kind) {
    case 'id':
      return /\d/.test(value);
    case 'phone':
      return (value.match(/\d/g) ?? []).length >= 5;
    case 'location':
      return ctx.isPersonal(at);
    default:
      return true;
  }
}

function emit(
  ctx: Context,
  out: Candidate[],
  kind: FieldKind,
  labelStart: number,
  valueStart: number,
  valueEnd: number,
): boolean {
  if (STOPS_AT_COMMA.has(kind)) {
    const comma = ctx.text.slice(valueStart, valueEnd).search(/[,;]/);
    if (comma > 0) valueEnd = valueStart + comma;
  }
  const [s, e] = trimRange(ctx.text, valueStart, valueEnd, '.');
  if (e <= s) return false;
  const value = ctx.text.slice(s, e);
  // Already anonymized ("Name: [NAME]", "Tel: ████"): nothing to do.
  if (/^\[[^\]]*\]$/.test(value) || value.includes(ctx.options.mask)) return false;
  if (!valueIsPlausible(ctx, kind, value, s)) return false;
  if (kind === 'name' && !/\d/.test(value) && value.split(/\s+/).length <= 6) {
    ctx.names.push(value);
  }
  out.push({ type: KIND_TYPE[kind], start: s, end: e, labelStart });
  return true;
}

/** Finds values that follow a field label. Also records the candidate's name when labelled. */
export function detectFields(ctx: Context): Candidate[] {
  const rules = compile(ctx);
  const out: Candidate[] = [];
  let pending: { kind: FieldKind; labelStart: number; line: number } | undefined;

  const subs = ctx.segments.flatMap((seg) => subSegments(ctx, seg, rules));
  for (let i = 0; i < subs.length; i++) {
    const seg = subs[i] as Segment;
    const local = ctx.folded.slice(seg.start, seg.end);

    // A label alone in the previous cell or line: this segment is its value.
    if (pending) {
      const p = pending;
      pending = undefined;
      const nearEnough = seg.line === p.line || seg.line === p.line + 1;
      const isLabel = rules.kinds.some((k) => k.alone.test(local) || k.withSep.test(local));
      if (nearEnough && !isLabel && !ctx.headings.has(seg.line) && seg.text.length <= 80) {
        if (emit(ctx, out, p.kind, p.labelStart, seg.start, seg.end)) continue;
      }
    }

    let best: { kind: FieldKind; length: number } | undefined;
    for (const rule of rules.kinds) {
      const m = rule.withSep.exec(local) ?? rule.noColon?.exec(local);
      if (m && (!best || m[0].length > best.length))
        best = { kind: rule.kind, length: m[0].length };
    }
    if (best) {
      if (best.length < local.length) {
        emit(ctx, out, best.kind, seg.start, seg.start + best.length, seg.end);
        continue;
      }
    }
    if (ctx.headings.has(seg.line) && ctx.lines[seg.line]?.text.trim() === seg.text) continue;
    // "Portfolio" or "Social" alone are usually section headings, not labels.
    const alone = rules.kinds.find(
      (k) => k.kind !== 'website' && k.kind !== 'social' && k.alone.test(local),
    );
    if (alone) pending = { kind: alone.kind, labelStart: seg.start, line: seg.line };
  }
  return out;
}

/** Field labels of every enabled language, for other detectors (e.g. phone labels). */
export function fieldLabels(ctx: Context, kind: FieldKind): string {
  return alternation(ctx.packs.flatMap((p) => p.fields[kind] ?? []));
}
