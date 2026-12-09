import { readFile, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { version } from '../../package.json';
import { anonymize } from '../anonymize';
import { ALL_TYPES } from '../context';
import { anonymizeHtml } from '../html';
import { anonymizeJsonResume } from '../json-resume';
import type {
  CountryCode,
  Finding,
  FindingType,
  Language,
  Options,
  ReplacementMode,
} from '../types';

export const HELP = `Usage: blind-cv [file] [options]

Anonymizes a CV for blind hiring. Reads plain text, HTML or JSON Resume from
a file (or from stdin when no file is given) and prints the result.

Options:
  -o, --output <file>      Write the result to a file instead of stdout
      --json               Print the findings as JSON instead of the text
      --mode <mode>        redact (default) | mask | remove
      --lang <list>        Detection languages: en,es,pt,fr (default: all)
      --label-lang <lang>  Language of the [LABELS] (default: guessed from the text)
      --countries <list>   Identity documents to look for, e.g. MX,BR,ES (default: all)
      --types <list>       Kinds of data to remove (default: all)
      --keep <list>        Comma-separated terms that must never change
      --names <list>       Comma-separated names of the candidate, if you know them
      --format <format>    text | html | json-resume (default: from the file extension)
      --mask <text>        Replacement used in mask mode (default: ████)
  -h, --help               Show this help
  -v, --version            Show the version

Examples:
  npx blind-cv cv.txt > cv-blind.txt
  npx blind-cv cv.txt --json
  cat cv.html | npx blind-cv --format html --mode mask

blind-cv finds most personal data, not all of it: always review the result.
`;

export interface Io {
  stdout: (text: string) => void;
  stderr: (text: string) => void;
  readStdin: () => Promise<string>;
  readFile: (path: string) => Promise<string>;
  writeFile: (path: string, text: string) => Promise<void>;
}

const nodeIo: Io = {
  stdout: (t) => process.stdout.write(t),
  stderr: (t) => process.stderr.write(t),
  readStdin: async () => {
    const chunks: Buffer[] = [];
    for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
    return Buffer.concat(chunks).toString('utf8');
  },
  readFile: (path) => readFile(path, 'utf8'),
  writeFile: (path, text) => writeFile(path, text, 'utf8'),
};

const list = (value: string | undefined) =>
  value
    ?.split(',')
    .map((s) => s.trim())
    .filter(Boolean);

function formatOf(explicit: string | undefined, file: string | undefined, input: string): string {
  if (explicit) return explicit;
  if (file && /\.html?$/i.test(file)) return 'html';
  if (file && /\.json$/i.test(file)) return 'json-resume';
  const start = input.trimStart();
  if (start.startsWith('{')) return 'json-resume';
  if (/^<(?:!doctype|html|body|div|section|article|main|p|h1)\b/i.test(start)) return 'html';
  return 'text';
}

/** Runs the CLI. Returns the exit code. */
export async function main(argv: string[], io: Io = nodeIo): Promise<number> {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        output: { type: 'string', short: 'o' },
        json: { type: 'boolean' },
        mode: { type: 'string' },
        lang: { type: 'string' },
        'label-lang': { type: 'string' },
        countries: { type: 'string' },
        types: { type: 'string' },
        keep: { type: 'string' },
        names: { type: 'string' },
        format: { type: 'string' },
        mask: { type: 'string' },
        help: { type: 'boolean', short: 'h' },
        version: { type: 'boolean', short: 'v' },
      },
    });
  } catch (error) {
    io.stderr(`blind-cv: ${(error as Error).message}\n\n${HELP}`);
    return 2;
  }
  const { values, positionals } = parsed;
  if (values.help) {
    io.stdout(HELP);
    return 0;
  }
  if (values.version) {
    io.stdout(`${version}\n`);
    return 0;
  }

  try {
    const types = list(values.types);
    const badType = types?.find((t) => !ALL_TYPES.includes(t as FindingType));
    if (badType) throw new Error(`unknown type "${badType}". Types: ${ALL_TYPES.join(', ')}`);
    const options: Options = {};
    if (values.mode) options.mode = values.mode as ReplacementMode;
    if (values.lang) options.languages = list(values.lang) as Language[];
    if (values['label-lang']) options.labelLanguage = values['label-lang'] as Language;
    if (values.countries) options.countries = list(values.countries) as CountryCode[];
    if (types) options.types = types as FindingType[];
    if (values.keep) options.keep = list(values.keep) as string[];
    if (values.names) options.names = list(values.names) as string[];
    if (values.mask) options.mask = values.mask;

    const file = positionals[0];
    const input = file && file !== '-' ? await io.readFile(file) : await io.readStdin();
    const format = formatOf(values.format, file, input);
    let output: string;
    let findings: Finding[];
    if (format === 'html') {
      const r = anonymizeHtml(input, options);
      output = r.html;
      findings = r.findings;
    } else if (format === 'json-resume') {
      const r = anonymizeJsonResume(JSON.parse(input) as object, options);
      output = `${JSON.stringify(r.resume, null, 2)}\n`;
      findings = r.findings;
    } else if (format === 'text') {
      const r = anonymize(input, options);
      output = r.text;
      findings = r.findings;
    } else {
      throw new Error(`unknown format "${format}". Formats: text, html, json-resume`);
    }

    const result = values.json ? `${JSON.stringify(findings, null, 2)}\n` : output;
    if (values.output) await io.writeFile(values.output, result);
    else io.stdout(result);
    if (!values.json) {
      io.stderr(
        `blind-cv: ${findings.length} item(s) replaced. Review the result before sharing it.\n`,
      );
    }
    return 0;
  } catch (error) {
    io.stderr(`blind-cv: ${(error as Error).message}\n`);
    return 1;
  }
}
