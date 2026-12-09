import { headingText, type Candidate, type Context } from '../context';
import { alternation, escapeRegExp, fold, WB_END, WB_START } from '../text';

/** Lower-case words inside names ("María de la Cruz", "Ludwig van Beethoven"). */
const PARTICLES = new Set([
  'de',
  'del',
  'la',
  'las',
  'los',
  'y',
  'e',
  'da',
  'das',
  'do',
  'dos',
  'van',
  'von',
  'der',
  'den',
  'di',
  'du',
  'le',
  'el',
  'bin',
  'al',
]);

/**
 * Name parts that are also places or everyday words. Alone they are left
 * alone ("El Salvador", "La Paz", "Mercedes-Benz", "Will"); next to another
 * part of the name they are redacted.
 */
const COMMON = new Set(
  (
    'salvador san santa santo cruz paz luz sol mar rosa flor rosario mercedes victoria trinidad dolores ' +
    'angeles reyes santos jesus maria jose gloria esperanza pilar carmen leon monte blanco franco bravo ' +
    'lima paris france florence georgia chelsea india jordan israel austin dallas grace hope joy faith ' +
    'may june april august summer will mark bill ray rich king young price green white black brown gray ' +
    'grey long little page wood hill park lee dean wise hall ford rose iris olive ruby amber jade sky ' +
    'river nice sun star java swift ruby go rust'
  ).split(' '),
);

const NAME_TOKEN = /^[\p{Lu}][\p{L}'’.-]*$/u;

function isNameLike(ctx: Context, piece: string): boolean {
  if (piece.length < 4 || piece.length > 60 || /[\d@/\\]/.test(piece)) return false;
  const tokens = piece.split(/\s+/);
  if (tokens.length < 2 || tokens.length > 6) return false;
  let words = 0;
  for (const t of tokens) {
    const f = fold(t).replace(/[.,]+$/, '');
    if (PARTICLES.has(f)) continue;
    if (!NAME_TOKEN.test(t) || ctx.lists.jobWords.test(f)) return false;
    words++;
  }
  return words >= 2 && !ctx.lists.sections.test(fold(piece));
}

/** The candidate's name from the first line of the CV, after a "Curriculum Vitae" title if any. */
export function findHeaderName(ctx: Context): string | undefined {
  for (const line of ctx.lines) {
    const text = line.text.trim();
    if (!text) continue;
    if (ctx.headings.has(line.index)) return undefined;
    const pieces = text
      .split(/\s*(?:[|•·▪,:]|\s[-–—]\s|\t)\s*/u)
      .map((p) => p.trim())
      .filter(Boolean);
    let titles = 0;
    for (const piece of pieces) {
      if (ctx.lists.documentTitles.test(fold(piece).replace(/[.\s]+$/, ''))) {
        titles++;
        continue;
      }
      return isNameLike(ctx, piece) ? piece : undefined;
    }
    if (titles === 0) return undefined;
  }
  return undefined;
}

function tokensOf(name: string): string[] {
  return name
    .split(/\s+/)
    .map((t) => t.replace(/^[^\p{L}]+|[^\p{L}.]+$/gu, ''))
    .filter(Boolean);
}

const PARTICLE_GAP = `(?:(?:${[...PARTICLES].join('|')})[ \\t]+)*`;
const GAP = new RegExp(`^[ \\t,\\-]*${PARTICLE_GAP}$`, 'u');

/** Name tokens long enough to look for alone (also used for personal domains). */
export function nameTokens(ctx: Context): { plain: string[]; common: string[] } {
  const plain = new Set<string>();
  const common = new Set<string>();
  for (const name of ctx.names) {
    for (const token of tokensOf(name)) {
      const f = fold(token).replace(/\.$/, '');
      if ((f.match(/\p{L}/gu) ?? []).length < 3 || PARTICLES.has(f)) continue;
      (COMMON.has(f) ? common : plain).add(f);
    }
  }
  return { plain: [...plain], common: [...common] };
}

export function detectNames(ctx: Context): Candidate[] {
  const names = [...new Set(ctx.names.map((n) => n.trim()).filter(Boolean))];
  if (!names.length) return [];
  const { folded } = ctx;
  const spans: [number, number][] = [];
  const find = (source: string) => {
    const re = new RegExp(`${WB_START}${source}${WB_END}`, 'gu');
    for (const m of folded.matchAll(re)) spans.push([m.index, m.index + m[0].length]);
  };

  // Whole names, also as "Surname, First name".
  for (const name of names) {
    const tokens = tokensOf(name).map((t) => escapeRegExp(fold(t)));
    const orders = [tokens];
    for (let k = 1; k <= Math.min(2, tokens.length - 1); k++) {
      orders.push([...tokens.slice(tokens.length - k), ...tokens.slice(0, tokens.length - k)]);
    }
    for (const order of orders) if (order.length) find(order.join('[ \\t\\u00a0,.\\-]+'));
    // Two or more consecutive parts: "Paz Salvador" from "María Paz Salvador".
    const words = tokensOf(name);
    for (let i = 0; i < words.length; i++) {
      for (let j = i + 2; j <= words.length; j++) {
        const part = words.slice(i, j);
        if (part.filter((w) => !PARTICLES.has(fold(w))).length < 2) continue;
        find(part.map((w) => escapeRegExp(fold(w))).join('[ \\t\\u00a0]+'));
      }
    }
  }

  // Single parts.
  const { plain, common } = nameTokens(ctx);
  for (const t of plain) find(escapeRegExp(t));
  const commonSpans: [number, number][] = [];
  for (const t of common) {
    const re = new RegExp(`${WB_START}${escapeRegExp(t)}${WB_END}`, 'gu');
    for (const m of folded.matchAll(re)) commonSpans.push([m.index, m.index + m[0].length]);
  }
  const touches = (a: [number, number], b: [number, number]) => {
    const [s, e] = a[1] <= b[0] ? [a[1], b[0]] : [b[1], a[0]];
    return e >= s && GAP.test(folded.slice(s, e));
  };
  for (let pass = 0; pass < 2; pass++) {
    for (const c of commonSpans) {
      if (!spans.some((s) => s[0] === c[0]) && spans.some((s) => touches(s, c))) spans.push(c);
    }
  }

  // Initials right before a name part: "A. López", "J. P. Smith".
  const initials = new Set(names.flatMap((n) => tokensOf(n).map((t) => fold(t)[0])));
  for (const span of spans) {
    for (let i = 0; i < 3; i++) {
      const m = /(?<![\p{L}\p{N}])(\p{L})\.[ \t]*$/u.exec(
        folded.slice(Math.max(0, span[0] - 6), span[0]),
      );
      if (!m || !initials.has(m[1])) break;
      span[0] -= m[0].length;
    }
  }

  // Merge overlapping and adjacent parts into one finding per occurrence.
  spans.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  const merged: [number, number][] = [];
  for (const span of spans) {
    const last = merged[merged.length - 1];
    if (last && (span[0] <= last[1] || touches(last, span))) last[1] = Math.max(last[1], span[1]);
    else merged.push([...span]);
  }
  return merged.map(([start, end]) => ({ type: 'name' as const, start, end }));
}

const TITLE =
  /^[ \t]*(?:[-•*·▪][ \t]*)?(?:(?:lic|licda?|ing|inga|dr|dra|sr|sra|srta|mr|mrs|ms|prof|profa|mme|mlle|me|arq|abg|eng)\.?[ \t]+)?/iu;

/** Names of referees: lines in a References section that start with a name. */
export function detectReferenceNames(ctx: Context): Candidate[] {
  const heading = new RegExp(
    `^(?:${alternation(ctx.packs.flatMap((p) => p.referenceSections))})$`,
    'u',
  );
  const out: Candidate[] = [];
  let inside = false;
  for (const line of ctx.lines) {
    if (ctx.headings.has(line.index)) {
      inside = heading.test(headingText(line.text));
      continue;
    }
    if (!inside || !line.text.trim()) continue;
    const title = (TITLE.exec(line.text) as RegExpExecArray)[0];
    const rest = line.text.slice(title.length);
    const piece = (rest.split(/\s*(?:[|•·,:(]|\s[-–—]\s|\t)/u)[0] ?? '').trim();
    if (isNameLike(ctx, piece)) {
      const start = line.start + title.length + rest.indexOf(piece);
      out.push({ type: 'name', start, end: start + piece.length, detail: 'reference' });
    }
  }
  return out;
}

const DOMAIN =
  /(?<![\p{L}\p{N}_@./-])(?:[a-z0-9-]+\.)+[a-z]{2,12}(?:\/[^\s<>"'()[\]{}|]*)?(?![\p{L}\p{N}_-])/giu;

/** Bare personal domains that contain the candidate's name: `analopez.dev`. */
export function detectPersonalDomains(ctx: Context): Candidate[] {
  const tokens = nameTokens(ctx).plain.filter((t) => t.length >= 4);
  if (!tokens.length) return [];
  const out: Candidate[] = [];
  for (const m of ctx.text.matchAll(DOMAIN)) {
    const host = fold((m[0].split('/')[0] ?? '').replace(/[.-]/g, ''));
    if (tokens.some((t) => host.includes(t))) {
      const end = m.index + m[0].replace(/[.,;:!?)]+$/, '').length;
      out.push({ type: 'url', start: m.index, end });
    }
  }
  return out;
}
