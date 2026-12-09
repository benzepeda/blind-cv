import type { Candidate, Context } from '../context';
import { trimRange, WB_START } from '../text';
import { fieldLabels } from './fields';

/**
 * Street words that start an address. Capitalised on purpose: "Calle 5 #12"
 * is an address, "la calle" in a sentence is not.
 */
const STRONG =
  'Calle|C/|Avenida|Av\\.|Avda\\.?|Pasaje|Psje\\.?|Pje\\.|Col\\.|(?:Carrera|Transversal|Diagonal)(?=[ \\t\\u00a0]+\\d)|Cra\\.|Kra\\.|Jir[oó]n|Jr\\.|Bulevar|Boulevard|Blvd\\.?|Rua|Travessa|Tv\\.|Rodovia|Apartamento|Apto\\.?|Apt\\.?|P\\.?[ \\t\\u00a0]?O\\.?[ \\t\\u00a0]?Box|Casilla';
/** Words that are also common in company or place names: only in the header or personal data. */
const WEAK =
  'Colonia|Barrio|B[º°]|Bairro|Urbanizaci[oó]n|Urb\\.|Residencial|Reparto|Plaza|Pza\\.|Edificio|Edif\\.|Manzana|Mz\\.|Lote|Carretera|Camino|Paseo|Ronda|Glorieta|Alameda|Estrada|Largo|Pra[cç]a|Quadra|Condominio|Suite|Flat';
/** Neighbourhood words that are an address even without a number. */
const AREA = /^(?:Colonia|Col\.|Barrio|B[º°]|Bairro|Urbanizaci[oó]n|Urb\.|Residencial|Reparto)/u;

const EN_STREET =
  "\\d{1,6}[A-Za-z]?[ \\t\\u00a0]+(?:[NSEW]\\.?[ \\t\\u00a0]+)?(?:[\\p{Lu}\\d][\\p{L}\\d'’.-]*[ \\t\\u00a0]+){1,4}(?:Street|St|Avenue|Ave|Road|Rd|Lane|Ln|Drive|Dr|Boulevard|Blvd|Court|Ct|Place|Pl|Terrace|Way|Close|Crescent|Square|Parkway|Pkwy|Highway|Hwy)\\.?(?![\\p{L}])";
const FR_STREET =
  '\\d{1,4}(?:[ \\t\\u00a0]?(?:bis|ter))?,?[ \\t\\u00a0]+(?:rue|avenue|av\\.|boulevard|bd|all[ée]e|chemin|impasse|place|quai|route|cours|square|r[ée]sidence|lotissement)[ \\t\\u00a0]+\\S';
const POSTAL =
  /(?<![\p{L}\p{N}])(?:C\.P\.|CP|CEP|Código Postal|Code postal)\s?:?\s?\d{4,5}(?:-\d{3})?(?!\d)/gu;
const POSTAL_LINE =
  /^(?:(?:[A-Z]{1,2}-?)?\d{4,5}(?:-\d{3,4})?\s+[\p{Lu}][\p{L}' -]+|[\p{Lu}][\p{L} .'-]+,\s*[A-Z]{2}\s+\d{5}(?:-\d{4})?)$/u;

/** A house number: any digits that are not a year (so "Plaza Futura 2019" is not an address). */
const HOUSE_NUMBER = /(?<!\d)(?!(?:19[5-9]\d|20[0-3]\d)(?!\d))\d{1,5}(?!\d)/u;

/** Where an address that starts at `start` ends: the end of its segment, a new label or a sentence. */
function addressEnd(ctx: Context, start: number, stopLabel: RegExp): number {
  const seg = ctx.segments.find((s) => start >= s.start && start < s.end);
  let end = seg ? seg.end : start;
  const rest = ctx.folded.slice(start, end);
  const label = stopLabel.exec(rest);
  if (label) end = start + label.index;
  const sentence = /(?<=\p{Ll}{4})\.\s+(?=\p{Lu})/u.exec(ctx.text.slice(start, end));
  if (sentence && sentence.index > 3) end = start + sentence.index;
  return Math.min(end, start + 140);
}

export function detectAddresses(ctx: Context): Candidate[] {
  const out: Candidate[] = [];
  const other = ['phone', 'email', 'id', 'birthdate', 'age', 'nationality'] as const;
  const stopLabel = new RegExp(
    `[ \\t\\u00a0](?:${other.map((k) => fieldLabels(ctx, k)).join('|')})\\.?[ \\t\\u00a0]*[:：]`,
    'u',
  );
  const push = (start: number, end: number) => {
    const [s, e] = trimRange(ctx.text, start, end, ',;-–');
    if (e > s) out.push({ type: 'address', start: s, end: e });
  };

  const keyword = new RegExp(
    // An ordinal may come first: "6a. Avenida 12-34", "3ª Calle".
    `${WB_START}(?:\\d{1,2}(?:a|ª|o|º)?\\.?[ \\t\\u00a0]+)?(?:(${STRONG})|(${WEAK}))(?=[\\s.,:#Nº°\\d])`,
    'gu',
  );
  for (const m of ctx.text.matchAll(keyword)) {
    if (m[2] && !ctx.isPersonal(m.index)) continue;
    const end = addressEnd(ctx, m.index, stopLabel);
    const value = ctx.text.slice(m.index, end);
    if (HOUSE_NUMBER.test(value) || (AREA.test(value) && ctx.isPersonal(m.index))) {
      push(m.index, end);
    }
  }
  for (const re of [
    new RegExp(`${WB_START}${EN_STREET}`, 'gu'),
    new RegExp(`${WB_START}${FR_STREET}`, 'giu'),
  ]) {
    for (const m of ctx.text.matchAll(re)) push(m.index, addressEnd(ctx, m.index, stopLabel));
  }
  for (const m of ctx.text.matchAll(POSTAL)) push(m.index, m.index + m[0].length);

  // "75011 Paris" or "Springfield, IL 62704" on the line right after an address.
  for (const c of [...out]) {
    const line = ctx.lines.find((l) => c.start >= l.start && c.start <= l.end);
    const next = line && ctx.lines[line.index + 1];
    if (next && POSTAL_LINE.test(next.text.trim())) {
      const [s, e] = trimRange(ctx.text, next.start, next.end);
      out.push({ type: 'address', start: s, end: e });
    }
  }
  return out;
}
