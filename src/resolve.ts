import type { Candidate, Context } from './context';
import { escapeRegExp, fold, trimRange, WB_END, WB_START } from './text';
import type { FindingType } from './types';

/** Which finding wins when two overlap. */
const PRIORITY: Record<FindingType, number> = {
  photo: 100,
  id: 95,
  email: 90,
  social: 85,
  url: 80,
  phone: 75,
  birthdate: 70,
  age: 65,
  address: 60,
  nationality: 55,
  gender: 55,
  'marital-status': 55,
  religion: 55,
  children: 55,
  name: 50,
};

/** Ranges of the text covered by `keep` terms. */
function keepRanges(ctx: Context): [number, number][] {
  const out: [number, number][] = [];
  for (const term of ctx.options.keep) {
    if (typeof term === 'string') {
      const f = fold(term.trim());
      if (!f) continue;
      const re = new RegExp(`${WB_START}${escapeRegExp(f).replace(/\s+/g, '\\s+')}${WB_END}`, 'gu');
      for (const m of ctx.folded.matchAll(re)) out.push([m.index, m.index + m[0].length]);
    } else {
      const flags = term.flags.includes('g') ? term.flags : `${term.flags}g`;
      for (const m of ctx.text.matchAll(new RegExp(term.source, flags))) {
        if (m[0]) out.push([m.index, m.index + m[0].length]);
      }
    }
  }
  return out;
}

/** Parts of [start, end) not covered by any of the blocked ranges. */
function carve(start: number, end: number, blocked: [number, number][]): [number, number][] {
  let parts: [number, number][] = [[start, end]];
  for (const [bs, be] of blocked) {
    if (be <= start || bs >= end) continue;
    parts = parts.flatMap(([s, e]): [number, number][] => {
      if (be <= s || bs >= e) return [[s, e]];
      const left: [number, number][] = bs > s ? [[s, bs]] : [];
      const right: [number, number][] = be < e ? [[be, e]] : [];
      return [...left, ...right];
    });
  }
  return parts;
}

/**
 * Turns overlapping candidates into a sorted list without overlaps.
 * Stronger findings (an email inside an address) win; the weaker one keeps
 * only the parts that are left, so nothing it covered is lost.
 */
export function resolve(ctx: Context, candidates: Candidate[]): Candidate[] {
  const wanted = candidates.filter((c) => ctx.options.types.has(c.type) && c.end > c.start);
  wanted.sort(
    (a, b) =>
      PRIORITY[b.type] - PRIORITY[a.type] ||
      b.end - b.start - (a.end - a.start) ||
      Number(Boolean(b.detail)) - Number(Boolean(a.detail)) ||
      a.start - b.start,
  );
  const blocked = keepRanges(ctx);
  const keepCount = blocked.length;
  const accepted: Candidate[] = [];
  for (const c of wanted) {
    for (const [ps, pe] of carve(c.start, c.end, blocked)) {
      const [s, e] = trimRange(ctx.text, ps, pe, ',;:|');
      if (e <= s || !/[\p{L}\p{N}]/u.test(ctx.text.slice(s, e))) continue;
      const part: Candidate = { type: c.type, start: s, end: e };
      if (c.detail) part.detail = c.detail;
      // The field label is only removed with the first part of the value.
      if (c.labelStart !== undefined && ps === c.start) part.labelStart = c.labelStart;
      accepted.push(part);
      blocked.push([s, e]);
    }
  }
  // A label must not swallow another finding in `remove` mode.
  const own = blocked.slice(keepCount);
  for (const c of accepted) {
    if (c.labelStart === undefined) continue;
    const ls = c.labelStart;
    if (own.some(([s, e]) => s < c.start && e > ls && !(s === c.start))) delete c.labelStart;
  }
  return accepted.sort((a, b) => a.start - b.start);
}
