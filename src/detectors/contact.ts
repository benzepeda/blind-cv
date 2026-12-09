import type { Candidate, Context } from '../context';

// ── Email ────────────────────────────────────────────────────────────────────

const EMAIL =
  /(?<![\p{L}\p{N}._%+-])[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)*\.\p{L}{2,}(?![\p{L}\p{N}-])/gu;
const EMAIL_SPELLED =
  /(?<![\p{L}\p{N}._%+-])[\p{L}\p{N}._%+-]+\s*[[({]\s*(?:at|arroba|arobase)\s*[\])}]\s*[\p{L}\p{N}-]+(?:\s*[[({]\s*(?:dot|punto|ponto|point)\s*[\])}]\s*[\p{L}\p{N}-]+)+/giu;

export function detectEmails(ctx: Context): Candidate[] {
  const out: Candidate[] = [];
  for (const re of [EMAIL, EMAIL_SPELLED]) {
    for (const m of ctx.text.matchAll(re)) {
      out.push({ type: 'email', start: m.index, end: m.index + m[0].length });
    }
  }
  return out;
}

// ── URLs and social profiles ─────────────────────────────────────────────────

/** Host suffix → network name. */
export const SOCIAL_NETWORKS: Record<string, string> = {
  'linkedin.com': 'LinkedIn',
  'lnkd.in': 'LinkedIn',
  'github.com': 'GitHub',
  'github.io': 'GitHub',
  'gitlab.com': 'GitLab',
  'facebook.com': 'Facebook',
  'fb.com': 'Facebook',
  'fb.me': 'Facebook',
  'm.me': 'Facebook',
  'instagram.com': 'Instagram',
  'instagr.am': 'Instagram',
  'twitter.com': 'X/Twitter',
  'x.com': 'X/Twitter',
  'tiktok.com': 'TikTok',
  'threads.net': 'Threads',
  'bsky.app': 'Bluesky',
  'youtube.com': 'YouTube',
  'youtu.be': 'YouTube',
  't.me': 'Telegram',
  'wa.me': 'WhatsApp',
  'behance.net': 'Behance',
  'dribbble.com': 'Dribbble',
  'medium.com': 'Medium',
  'stackoverflow.com': 'Stack Overflow',
  'xing.com': 'XING',
  'kaggle.com': 'Kaggle',
  'linktr.ee': 'Linktree',
};

const DOMAINS = Object.keys(SOCIAL_NETWORKS)
  .sort((a, b) => b.length - a.length)
  .map((d) => d.replace(/\./g, '\\.'))
  .join('|');

const URL_WITH_SCHEME = /(?<![\p{L}\p{N}_@./-])(?:https?:\/\/|www\.)[^\s<>"'()[\]{}|]+/giu;
const BARE_SOCIAL = new RegExp(
  `(?<![\\p{L}\\p{N}_@./-])((?:[a-z0-9-]+\\.)*)(${DOMAINS})(/[^\\s<>"'()[\\]{}|]*)?(?![\\p{L}\\p{N}_-])`,
  'giu',
);
const HANDLE =
  /(?<![\p{L}\p{N}_@./])@[A-Za-z0-9_](?:[A-Za-z0-9_.]{0,28}[A-Za-z0-9_])?(?![\p{L}\p{N}_@])/gu;
const SOCIAL_WORD =
  /(?:linked ?in|git ?hub|gitlab|twitter|instagram|insta|ig|tik ?tok|telegram|threads|bluesky|facebook|youtube|redes|social|reseaux|x)\s*[:：]?\s*$/u;

/** The social network a URL belongs to, if any. */
export function socialNetwork(url: string): string | undefined {
  const host = url
    .replace(/^[a-z]+:\/\//i, '')
    .split(/[/?#]/)[0]
    ?.toLowerCase();
  if (!host) return undefined;
  for (const [domain, name] of Object.entries(SOCIAL_NETWORKS)) {
    if (host === domain || host.endsWith(`.${domain}`)) return name;
  }
  return undefined;
}

/** Drops punctuation that belongs to the sentence, not to the URL. */
function urlEnd(text: string, start: number, end: number): number {
  while (end > start) {
    const c = text[end - 1] as string;
    if ('.,;:!?'.includes(c)) end--;
    else break;
  }
  return end;
}

export function detectUrls(ctx: Context): Candidate[] {
  const out: Candidate[] = [];
  for (const m of ctx.text.matchAll(URL_WITH_SCHEME)) {
    const end = urlEnd(ctx.text, m.index, m.index + m[0].length);
    const network = socialNetwork(ctx.text.slice(m.index, end).replace(/^www\./i, ''));
    out.push(
      network
        ? { type: 'social', start: m.index, end, detail: network }
        : { type: 'url', start: m.index, end },
    );
  }
  for (const m of ctx.text.matchAll(BARE_SOCIAL)) {
    const sub = (m[1] ?? '').toLowerCase();
    const path = m[3] ?? '';
    // "GitHub.com" mentioned as a tool is not a profile; a path or a user subdomain is.
    if (path.length <= 1 && (sub === '' || sub === 'www.')) continue;
    const end = urlEnd(ctx.text, m.index, m.index + m[0].length);
    out.push({
      type: 'social',
      start: m.index,
      end,
      detail: SOCIAL_NETWORKS[(m[2] ?? '').toLowerCase()] as string,
    });
  }
  for (const m of ctx.text.matchAll(HANDLE)) {
    const lineStart = ctx.text.lastIndexOf('\n', m.index) + 1;
    const before = ctx.folded.slice(lineStart, m.index);
    // "Engineer @Acme" in a job line is a company, so handles only count in the
    // header / personal section or right after a network name.
    if (ctx.isPersonal(m.index) || SOCIAL_WORD.test(before)) {
      out.push({ type: 'social', start: m.index, end: m.index + m[0].length });
    }
  }
  return out;
}

// ── Phone numbers ────────────────────────────────────────────────────────────

const PHONE =
  /(?<![\p{L}\p{N}_+/.,@#-])(?:\+[ \t\u00a0]?|00[ \t\u00a0]?|\(\+?)?\d[\d \t\u00a0().-]{5,24}\d(?![\p{L}\p{N}_/@]|[.,]\d)/gu;
const CURRENCY_BEFORE =
  /(?:[$€£¥₡₱₹₦₲₩]|R\$|S\/|\b(?:USD|EUR|MXN|COP|PEN|CLP|ARS|BRL|GBP|CAD|GTQ|HNL|CRC|DOP|UYU|BOB|PAB|VES|Bs|Q))\.?\s*$/i;
const UNIT_AFTER =
  /^\s*(?:%|[$€£]|(?:USD|EUR|MXN|COP|PEN|CLP|ARS|BRL|GBP|CAD|k|m|mm|bn|km|kg|mb|gb|tb|hrs?|horas|hours|heures|users|usuarios|usuários|utilisateurs|millones|million|millions|milhões|mil|d[oó]lares|dollars|euros|pesos|reais|soles|quetzales|lempiras|colones|bolivianos|francs|libras|pounds)\b)/iu;

const POSTAL_BEFORE = /(?:C\.?P\.?|CEP|ZIP|postal|post ?code|NPA)\s*:?\s*$/i;

const isYear = (g: string) => /^(?:19|20)\d{2}$/.test(g);

/** True if a run of digits looks like a phone number and not like a date, amount or range. */
export function looksLikePhone(raw: string, before = '', after = ''): boolean {
  const digits = raw.replace(/\D/g, '');
  const plus = /^\s*(?:\+|00|\(\+)/.test(raw);
  if (digits.length > 15 || digits.length < (plus ? 7 : 8)) return false;
  const groups = raw.match(/\d+/g) ?? [];
  const seps = raw.replace(/[\d+]/g, '');
  // Dates and ranges: every group is a year or a day/month, with at least one year.
  if (groups.some(isYear) && groups.every((g) => isYear(g) || (g.length <= 2 && Number(g) <= 31))) {
    return false;
  }
  // An IPv4 address: four groups of up to three digits, separated by dots.
  if (groups.length === 4 && /^\.{3}$/.test(seps) && groups.every((g) => Number(g) <= 255)) {
    return false;
  }
  // Shaped like a document number: 123.456.789-09, 12.345.678-K.
  if (/^\d{1,3}(?:\.\d{3}){1,3}-[\dKk]{1,2}$/.test(raw)) return false;
  // 3.14159265 or 1,234567
  if (/^[.,]$/.test(seps)) return false;
  // 1.200.000 / 1,200,000 / 1 200 000
  if (/^\d{1,3}([.,])\d{3}(?:\1\d{3})*$/.test(raw) || /^\d{1,2}(?: \d{3})+$/.test(raw))
    return false;
  if (CURRENCY_BEFORE.test(before) || UNIT_AFTER.test(after) || POSTAL_BEFORE.test(before)) {
    return false;
  }
  return true;
}

export function detectPhones(ctx: Context): Candidate[] {
  const out: Candidate[] = [];
  for (const m of ctx.text.matchAll(PHONE)) {
    let start = m.index;
    let raw = m[0];
    // An opening parenthesis without its closing one is not part of the number.
    if (raw.startsWith('(') && !raw.includes(')')) {
      raw = raw.slice(1);
      start++;
    }
    const end = start + raw.length;
    const before = ctx.text.slice(Math.max(0, start - 12), start);
    const after = ctx.text.slice(end, end + 14);
    if (looksLikePhone(raw, before, after)) out.push({ type: 'phone', start, end });
  }
  return out;
}
