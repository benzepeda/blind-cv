/** Small text utilities shared by the detectors. */

const COMBINING_MARKS = /\p{M}+/gu;

/**
 * Lower-cases a string and strips accents **one character at a time**, so the
 * result always has the same length as the input and offsets can be reused.
 */
export function fold(text: string): string {
  let out = '';
  for (const ch of text) {
    const base = ch.normalize('NFD').replace(COMBINING_MARKS, '').toLowerCase();
    // Keep the original width (surrogate pairs stay 2 units, odd expansions are dropped).
    if (base.length === ch.length) out += base;
    else out += ch.length === 2 ? ch : (base[0] ?? ch);
  }
  return out;
}

/** Escapes a string for use inside a RegExp. */
export function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\/-]/g, '\\$&');
}

/** Lookbehind / lookahead that act as Unicode-aware word boundaries. */
export const WB_START = '(?<![\\p{L}\\p{N}_])';
export const WB_END = '(?![\\p{L}\\p{N}_])';

/** Separators that split a line into independent fields: `a | b`, `a • b`, tabs, wide gaps. */
export const FIELD_SEPARATOR = /[ \t]*[|•·▪●◆][ \t]*|\t+| {3,}/g;

export interface Segment {
  text: string;
  start: number;
  end: number;
  /** Index of the line the segment belongs to. */
  line: number;
}

export interface Line {
  text: string;
  start: number;
  end: number;
  index: number;
}

/** Splits text into lines, keeping offsets. Handles `\n`, `\r\n` and `\r`. */
export function splitLines(text: string): Line[] {
  const lines: Line[] = [];
  const re = /\r\n|\r|\n/g;
  let pos = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    lines.push({ text: text.slice(pos, m.index), start: pos, end: m.index, index: lines.length });
    pos = m.index + m[0].length;
  }
  lines.push({ text: text.slice(pos), start: pos, end: text.length, index: lines.length });
  return lines;
}

/** Splits every line into fields (see {@link FIELD_SEPARATOR}), trimmed, with offsets. */
export function splitSegments(lines: Line[]): Segment[] {
  const out: Segment[] = [];
  for (const line of lines) {
    const sep = new RegExp(FIELD_SEPARATOR.source, 'g');
    let pos = 0;
    let m: RegExpExecArray | null;
    const push = (from: number, to: number) => {
      const raw = line.text.slice(from, to);
      const lead = raw.length - raw.trimStart().length;
      const trimmed = raw.trim();
      if (trimmed) {
        const start = line.start + from + lead;
        out.push({ text: trimmed, start, end: start + trimmed.length, line: line.index });
      }
    };
    while ((m = sep.exec(line.text))) {
      if (m[0].length === 0) {
        sep.lastIndex++;
        continue;
      }
      push(pos, m.index);
      pos = m.index + m[0].length;
    }
    push(pos, line.text.length);
  }
  return out;
}

/** Trims a [start, end) range so it does not begin or end with whitespace or the given chars. */
export function trimRange(text: string, start: number, end: number, extra = ''): [number, number] {
  const isTrim = (c: string | undefined) => c !== undefined && (/\s/.test(c) || extra.includes(c));
  while (start < end && isTrim(text[start])) start++;
  while (end > start && isTrim(text[end - 1])) end--;
  return [start, end];
}

/** Builds a case- and accent-insensitive RegExp source for a word list, longest first. */
export function alternation(words: readonly string[]): string {
  return [...new Set(words)].sort((a, b) => b.length - a.length).join('|');
}
