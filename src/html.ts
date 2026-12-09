import { collect, labelLanguage, replacementFor, toFindings } from './anonymize';
import { resolveOptions } from './context';
import { socialNetwork } from './detectors/contact';
import type { Finding, Options } from './types';

export interface HtmlOptions extends Options {
  /**
   * Which `<img>` elements to remove: `photo` (default) removes images that
   * look like a portrait (`photo`, `avatar`, `profile`, `foto`... in `src`,
   * `alt`, `class` or `id`); `all` removes every image.
   */
  images?: 'photo' | 'all';
  /** Keep the `href` of ordinary links. Default `false`: links become plain text. */
  keepLinks?: boolean;
}

export interface AnonymizeHtmlResult {
  /** The anonymized HTML. */
  html: string;
  /** What was replaced. Positions refer to the input HTML. */
  findings: Finding[];
}

const TOKEN =
  /<!--[\s\S]*?-->|<(script|style|template|textarea)\b[^>]*>[\s\S]*?<\/\1\s*>|<\/?[a-zA-Z][^>]*>|<![^>]*>/g;
const BLOCK =
  /^(?:address|article|aside|blockquote|br|dd|div|dl|dt|fieldset|figcaption|figure|footer|form|h[1-6]|header|hr|li|main|nav|ol|p|pre|section|table|tbody|td|tfoot|th|thead|title|tr|ul)$/i;
const PHOTO_HINT =
  /(?:photo|foto|avatar|profile|profil|perfil|headshot|portrait|retrato|picture|selfie|candidate|candidat)/i;
const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: '\u00a0',
  aacute: 'á',
  eacute: 'é',
  iacute: 'í',
  oacute: 'ó',
  uacute: 'ú',
  Aacute: 'Á',
  Eacute: 'É',
  Iacute: 'Í',
  Oacute: 'Ó',
  Uacute: 'Ú',
  ntilde: 'ñ',
  Ntilde: 'Ñ',
  ccedil: 'ç',
  Ccedil: 'Ç',
  atilde: 'ã',
  otilde: 'õ',
  acirc: 'â',
  ecirc: 'ê',
  ocirc: 'ô',
  agrave: 'à',
  egrave: 'è',
  uuml: 'ü',
  ordm: 'º',
  deg: '°',
};

function decodeEntity(entity: string): string | undefined {
  const m = /^&(?:#(\d+)|#x([0-9a-f]+)|([a-z]+));$/i.exec(entity);
  if (!m) return undefined;
  if (m[1] || m[2]) {
    const code = m[1] ? Number(m[1]) : parseInt(m[2] as string, 16);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : undefined;
  }
  return ENTITIES[m[3] as string];
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function attr(tag: string, name: string): string | undefined {
  const m = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(tag);
  return m ? (m[1] ?? m[2] ?? m[3]) : undefined;
}

interface Edit {
  start: number;
  end: number;
  text: string;
}

/** A text view of the HTML, with the HTML offsets of every character. */
class TextView {
  text = '';
  from: number[] = [];
  to: number[] = [];

  add(char: string, from: number, to: number): void {
    this.text += char;
    for (let i = 0; i < char.length; i++) {
      this.from.push(from);
      this.to.push(to);
    }
  }

  /** Contiguous HTML ranges covered by view characters [start, end). */
  runs(start: number, end: number): [number, number][] {
    const runs: [number, number][] = [];
    for (let i = start; i < end; i++) {
      const s = this.from[i] as number;
      const e = this.to[i] as number;
      if (s === e) continue; // a line break added for a block element
      const last = runs[runs.length - 1];
      if (last && last[1] === s) last[1] = e;
      else if (!last || last[1] !== e) runs.push([s, e]);
    }
    return runs;
  }
}

/**
 * Anonymizes an HTML CV: removes the photo and links to social profiles,
 * turns other links into plain text, and anonymizes the visible text.
 */
export function anonymizeHtml(html: string, options: HtmlOptions = {}): AnonymizeHtmlResult {
  if (typeof html !== 'string') throw new TypeError('blind-cv: expected an HTML string');
  const resolved = resolveOptions(options);
  const edits: Edit[] = [];
  const findings: Finding[] = [];
  const view = new TextView();
  const pending: { start: number; end: number; type: 'photo' | 'social'; detail?: string }[] = [];
  let skipUntil = -1;
  let unwrapClose = false;
  let pos = 0;

  const addText = (from: number, to: number) => {
    const re = /&(?:#\d+|#x[0-9a-f]+|[a-z]+);/gi;
    let i = from;
    for (const m of html.slice(from, to).matchAll(re)) {
      const at = from + m.index;
      for (; i < at; i++) view.add(html[i] as string, i, i + 1);
      const decoded = decodeEntity(m[0]);
      if (decoded) view.add(decoded, at, at + m[0].length);
      else
        for (let j = 0; j < m[0].length; j++) view.add(html[at + j] as string, at + j, at + j + 1);
      i = at + m[0].length;
    }
    for (; i < to; i++) view.add(html[i] as string, i, i + 1);
  };

  for (const m of html.matchAll(TOKEN)) {
    const start = m.index;
    const end = start + m[0].length;
    if (start < skipUntil) continue;
    if (start > pos) addText(pos, start);
    pos = end;
    const tag = m[0];
    const name = /^<\/?([a-zA-Z][\w-]*)/.exec(tag)?.[1]?.toLowerCase() ?? '';

    if (tag.startsWith('<!--')) {
      edits.push({ start, end, text: '' });
    } else if (m[1]) {
      // script/style/template/textarea: no visible text; structured data may hold the profile.
      if (/application\/ld\+json/i.test(tag)) edits.push({ start, end, text: '' });
    } else if (name === 'img') {
      const hints = ['src', 'alt', 'class', 'id', 'title'].map((a) => attr(tag, a) ?? '').join(' ');
      if (options.images === 'all' || PHOTO_HINT.test(hints)) {
        pending.push({ start, end, type: 'photo' });
      }
    } else if (name === 'a' && !tag.startsWith('</')) {
      const href = attr(tag, 'href') ?? '';
      const network = href ? socialNetwork(href) : undefined;
      if (network) {
        const close = html.slice(end).search(/<\/a\s*>/i);
        const stop =
          close < 0
            ? end
            : end + close + (/<\/a\s*>/i.exec(html.slice(end + close))?.[0].length ?? 0);
        pending.push({ start, end: stop, type: 'social', detail: network });
        skipUntil = stop;
        pos = stop;
      } else if (href && !href.startsWith('#') && !options.keepLinks) {
        edits.push({ start, end, text: '' });
        unwrapClose = true;
      }
    } else if (name === 'a' && unwrapClose) {
      edits.push({ start, end, text: '' });
      unwrapClose = false;
    }
    if (BLOCK.test(name)) view.add('\n', end, end);
  }
  if (pos < html.length) addText(pos, html.length);

  const { ctx, found } = collect(view.text, resolved);
  const language = labelLanguage(ctx);

  for (const p of pending) {
    if (!resolved.types.has(p.type)) continue;
    const replacement = p.type === 'photo' ? '' : replacementFor(p.type, resolved, language);
    edits.push({ start: p.start, end: p.end, text: escapeHtml(replacement) });
    const f: Finding = {
      type: p.type,
      value: html.slice(p.start, p.end),
      start: p.start,
      end: p.end,
      replacement,
    };
    if (p.detail) f.detail = p.detail;
    findings.push(f);
  }

  for (const f of toFindings(ctx, found, language)) {
    const runs = view.runs(f.start, f.end);
    if (!runs.length) continue;
    runs.forEach(([s, e], i) =>
      edits.push({ start: s, end: e, text: i === 0 ? escapeHtml(f.replacement) : '' }),
    );
    const first = runs[0] as [number, number];
    const last = runs[runs.length - 1] as [number, number];
    const finding: Finding = {
      ...f,
      start: first[0],
      end: last[1],
      value: html.slice(first[0], last[1]),
    };
    findings.push(finding);
  }

  // Attributes that repeat personal data: <meta content="Ana López">, title="ana@example.com".
  const attrOptions = resolveOptions({ ...options, names: ctx.names }, true);
  for (const m of html.matchAll(/<[a-zA-Z][^>]*>/g)) {
    if (edits.some((e) => m.index >= e.start && m.index < e.end && e.end > e.start)) continue;
    const attrs = /\s(title|alt|aria-label|content|value|data-[\w-]+)\s*=\s*("[^"]*"|'[^']*')/gi;
    for (const a of m[0].matchAll(attrs)) {
      const value = (a[2] as string).slice(1, -1);
      if (!value.trim() || !collect(value, attrOptions).found.length) continue;
      const start = m.index + a.index;
      edits.push({ start, end: start + a[0].length, text: '' });
    }
  }

  edits.sort((a, b) => a.start - b.start || a.end - b.end);
  let out = '';
  let at = 0;
  for (const e of edits) {
    if (e.start < at) continue;
    out += html.slice(at, e.start) + e.text;
    at = e.end;
  }
  out += html.slice(at);
  findings.sort((a, b) => a.start - b.start);
  return { html: out, findings };
}
